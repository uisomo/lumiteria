// ルミテリア 💬 チャット（Cloudflare Worker + Durable Object）
// serve.py の chat_op と おなじ うごき。ちがいは「ばんごう ごとの かぎ（key）」で なりすましを ふせぐ ところ
import { makeMod, WISH_MAX } from "./aimod.js";
const NO_RE = /^LM-\d{4}(-\d{4}){1,2}$/;
const MAX_MSGS = 300;
const MAX_PHOTO = 400000, KEEP_PHOTOS = 40;   // 📷 1まいの おおきさ（もじすう）・へや ごとに のこす まいすう
const PHOTO_RE = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;
const MAX_VIDEO = 10000000, CHUNK = 1000000, KEEP_VIDEOS = 8, VIDEO_RE = /^data:video\/(mp4|webm);base64,[A-Za-z0-9+/]+={0,2}$/;   // 🎬 どうが（60びょう くらいまで。おおきいのは CHUNK ずつ わけて しまう。へや ごとに あたらしい KEEP_VIDEOS こ だけ のこす）
const AI_OFF = true;   // ✨ AIに たのむを みんな とめる。また つかう ときは false に する
const WISH_DAY = 5, WISH_DAY_AUTHOR = 30;   // ✨ AI MOD：1にちに たのめる かいすう
const MAX_SDP = 16000, RING_MS = 30000, SEEN_MS = 25000;   // 📞 つうわ：つなぐ ための じょうほうの おおきさ・よびだしの じかん（30びょう）・「いま ひらいている」と みなす じかん
const ORIGINS = [/^https:\/\/uisomo\.github\.io$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];

const cors = origin => ({
  "Access-Control-Allow-Origin": ORIGINS.some(r => r.test(origin || "")) ? origin : "https://uisomo.github.io",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin",
});

export default {
  async fetch(req, env) {
    const h = cors(req.headers.get("Origin"));
    if (req.method === "OPTIONS") return new Response(null, { headers: h });
    const url = new URL(req.url);
    if (url.pathname === "/play") return play(req, env, url);
    if (req.method !== "POST" || url.pathname !== "/chat") return new Response("ルミテリア チャット", { status: 404, headers: h });
    const body = await req.text();
    if (body.length > 4000) {   // おおきいのは 📷 しゃしん だけ
      const op = body.length > MAX_VIDEO + 1000 ? "" : /"op":"(\w+)"/.exec(body.slice(0, 800))?.[1];   // ぜんぶ よまずに、あたまの ところだけ みる（どうがは おおきいので）
      if (op !== "photo" && !(op === "call" && body.length <= MAX_SDP + 2000)) return new Response('{"ok":false}', { status: 400, headers: h });
    }
    const stub = env.CHAT.get(env.CHAT.idFromName("lumiteria"));
    if (body.length < 2000 && body.includes('"wish"')) { let j = null; try { j = JSON.parse(body); } catch {}
      if (j?.op === "wish") return new Response(JSON.stringify(await wish(j, env, stub)), { headers: { ...h, "Content-Type": "application/json; charset=utf-8" } }); }
    const r = await stub.fetch("https://chat/", { method: "POST", body });
    return new Response(r.body, { status: r.status, headers: { ...h, "Content-Type": "application/json; charset=utf-8" } });
  },
};

// ✨ AI MOD：かぎを たしかめて、きょうの かいすうを へらしてから Claude に たのむ。しっぱいしたら かいすうを もどす
async function wish(j, env, stub) {
  if (AI_OFF) return { ok: false, err: "✨ AIに たのむは いま おやすみ ちゅうだよ" };   // さくしゃが とめた（2027-01-02）
  const text = String(j.text ?? "").replace(/[<>]/g, "").trim().slice(0, WISH_MAX);
  if (!text) return { ok: false, err: "ほしい ものを かいてね" };
  if (!env.ANTHROPIC_API_KEY) return { ok: false, err: "✨ AI MODは いま じゅんびちゅうだよ。もうすこし まってね" };
  const call = op => stub.fetch("https://chat/internal", { method: "POST", body: JSON.stringify({ op, me: j.me, key: j.key }) }).then(r => r.json());
  const a = await call("wish"); if (!a.ok) return a;
  const [ok, out, back] = await makeMod(env, text);
  if (back) await call("wishback").catch(() => {});
  return ok ? { ok: true, mod: out, left: a.left } : { ok: false, err: out, left: back ? a.left + 1 : a.left };
}

// 👫 いっしょに あそぶ：/play?me=&key=&host=&mode=world|surv を WebSocket に。ほんにんと、ホストの ともだち だけが はいれる
async function play(req, env, url) {
  if (req.headers.get("Upgrade") !== "websocket") return new Response("websocket だけ", { status: 426 });
  if (!ORIGINS.some(r => r.test(req.headers.get("Origin") || ""))) return new Response("だめ", { status: 403 });
  const q = k => String(url.searchParams.get(k) || ""), me = q("me"), host = q("host"), mode = q("mode");
  if (!NO_RE.test(me) || !NO_RE.test(host) || !["world", "surv"].includes(mode)) return new Response("だめ", { status: 400 });
  const chat = env.CHAT.get(env.CHAT.idFromName("lumiteria"));
  const a = await (await chat.fetch("https://chat/internal", { method: "POST", body: JSON.stringify({ op: "auth", me, key: q("key") }) })).json();
  if (!a.ok) return new Response("かぎが ちがうよ", { status: 403 });
  if (me !== host && !a.friends.includes(host)) return new Response("ともだちじゃないよ", { status: 403 });
  const room = env.ROOM.get(env.ROOM.idFromName(host + ":" + mode));
  const hd = new Headers(req.headers);
  hd.set("X-Me", me); hd.set("X-Host", host); hd.set("X-Mode", mode); hd.set("X-Nick", encodeURIComponent(a.nick || "")); hd.set("X-Icon", encodeURIComponent(a.icon || "🙂"));
  return room.fetch("https://room/", { headers: hd });
}

export class Room {
  constructor(state, env) { this.state = state; this.env = env; }
  socks() { return this.state.getWebSockets().filter(w => w.readyState === 1); }
  info(w) { return w.deserializeAttachment() || {}; }
  send(w, o) { try { w.send(JSON.stringify(o)); } catch {} }
  live(host, mode, on) { return this.env.CHAT.get(this.env.CHAT.idFromName("lumiteria")).fetch("https://chat/internal", { method: "POST", body: JSON.stringify({ op: "live", host, mode, on }) }).catch(() => {}); }
  async fetch(req) {
    const me = req.headers.get("X-Me"), host = req.headers.get("X-Host"), mode = req.headers.get("X-Mode");
    const m = { no: me, nick: decodeURIComponent(req.headers.get("X-Nick") || ""), icon: decodeURIComponent(req.headers.get("X-Icon") || "🙂"), host: me === host, mode };
    const [client, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server); server.serializeAttachment(m);
    const others = this.socks().filter(w => w !== server);
    for (const w of others) if (this.info(w).no === me) { this.send(w, { t: "closed", why: "べつの がめんで はいったよ" }); w.close(1000, "dup"); }
    const rest = this.socks().filter(w => w !== server);
    if (!m.host && !rest.some(w => this.info(w).host)) { this.send(server, { t: "closed", why: "ともだちは もう あそんでいないみたい" }); server.close(1000, "nohost"); return new Response(null, { status: 101, webSocket: client }); }
    if (rest.length >= 4) { this.send(server, { t: "closed", why: "へやが いっぱい（4にんまで）" }); server.close(1000, "full"); return new Response(null, { status: 101, webSocket: client }); }
    this.send(server, { t: "welcome", you: me, host, mode, members: rest.map(w => this.info(w)) });
    for (const w of rest) this.send(w, { t: "join", m });
    if (m.host) await this.live(host, mode, true);
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, msg) {
    if (typeof msg !== "string" || msg.length > 900000) return;
    let d; try { d = JSON.parse(msg); } catch { return; }
    const me = this.info(ws); d.from = me.no;
    if (d.t === "ping") return this.send(ws, { t: "pong" });
    const out = JSON.stringify(d);
    for (const w of this.socks()) { if (w === ws) continue; if (d.to && this.info(w).no !== d.to) continue; try { w.send(out); } catch {} }
  }
  async gone(ws) {
    const me = this.info(ws), rest = this.socks().filter(w => w !== ws);
    if (me.host) { for (const w of rest) { this.send(w, { t: "closed", why: "ホストが ぬけたよ" }); w.close(1000, "host left"); } await this.live(me.no, me.mode, false); }
    else for (const w of rest) this.send(w, { t: "leave", no: me.no });
  }
  async webSocketClose(ws) { await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
}

const clean = (t, n) => String(t ?? "").replace(/</g, "＜").replace(/>/g, "＞").trim().slice(0, n);

export class Chat {
  constructor(state, env) {
    this.st = state.storage; this.author = String(env?.AUTHOR_NO || ""); this.seen = {}; this.born = Date.now();   // author：さくしゃの ばんごう（wrangler secret。コードには かかない）
    state.blockConcurrencyWhile(async () => {
      this.c = (await this.st.get("meta")) || {};
      for (const k of ["users", "reqs", "friends", "rooms"]) this.c[k] ||= k === "users" || k === "rooms" ? {} : [];
    });
  }
  async msgs(id) { return (await this.st.get("m:" + id)) || []; }
  async delP(id) { const p = await this.st.get("p:" + id); if (p?.n) for (let i = 0; i < p.n; i++) await this.st.delete(`p:${id}:${i}`); await this.st.delete("p:" + id); }   // 📷🎬 しゃしん・どうがを けす（わけた ぶんも）
  save() { return this.st.put("meta", this.c); }

  async fetch(req) {
    let j; try { j = JSON.parse(await req.text()); } catch { return json(400, { ok: false }); }
    if (new URL(req.url).pathname === "/internal") return json(200, await this.internal(j));
    const [code, res] = await this.op(j);
    return json(code, res);
  }

  // Worker の なかから だけ よばれる（そとからは /chat しか とどかない）
  async internal(j) {
    const c = this.c;
    if (j.op === "auth") { const u = c.users[j.me]; if (!u || !u.key || u.key !== String(j.key || "") || c.banned?.[j.me]) return { ok: false };
      return { ok: true, nick: u.nick || "", icon: u.icon || "🙂", friends: c.friends.filter(p => p.split("|").includes(j.me)).map(p => p.split("|").find(x => x !== j.me) || j.me) }; }
    if (j.op === "wish" || j.op === "wishback") {   // ✨ AI MOD の かいすう（にほんの ひづけで かぞえる）
      const u = c.users[j.me]; if (!NO_RE.test(String(j.me || "")) || !u || !u.key || u.key !== String(j.key || "")) return { ok: false, err: "👤 さきに 💬チャットを いちど ひらいてね（ばんごうの とうろくが いるよ）" };
      if (c.banned?.[j.me]) return { ok: false, err: "🚫 さくしゃに とめられているので つかえないよ" };
      const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), w = u.wish?.day === day ? u.wish : (u.wish = { day, n: 0 });
      const max = j.me === this.author ? WISH_DAY_AUTHOR : WISH_DAY;
      if (j.op === "wishback") { w.n = Math.max(0, w.n - 1); await this.save(); return { ok: true }; }
      if (w.n >= max) return { ok: false, err: `きょうは もう ${max}かい たのんだよ。また あした たのんでね`, left: 0 };
      w.n++; await this.save(); return { ok: true, left: max - w.n };
    }
    if (j.op === "live") { c.live ||= {}; const L = c.live[j.host] ||= {}; if (j.on) L[j.mode] = Date.now(); else delete L[j.mode]; if (!Object.keys(L).length) delete c.live[j.host]; await this.save(); return { ok: true }; }
    return { ok: false };
  }
  // 📞 つうわ：よびだし・でる・きる を つたえる だけ（こえは たんまつ どうしで ちょくせつ おくる。サーバーは とおらない・のこさない）
  async call(j, me, fr, now) {
    const fail = err => [200, { ok: false, err }], all = (await this.st.get("calls")) || {}, sdp = String(j.sdp || "");
    let ch = false; for (const [id, c] of Object.entries(all)) if (now - c.at > RING_MS) { delete all[id]; ch = true; }
    const done = async r => { if (ch) await this.st.put("calls", all); return r; };
    const okSdp = sdp.length <= MAX_SDP && sdp.startsWith("v=0") && /^m=audio /m.test(sdp) && !/^m=video /m.test(sdp);
    if (j.a === "ring") {
      const to = String(j.to || "");
      if (!fr.includes(to)) return done(fail("ともだちに なってから つうわできるよ"));
      if (!okSdp) return done(fail("つうわを はじめられなかったよ"));
      if (now - (this.seen[to] || 0) > SEEN_MS && now - this.born > SEEN_MS) return done(fail("あいては いま ルミテリアを ひらいていないよ。ひらいている ときに かけてね"));
      if (Object.values(all).some(c => c.from === to && c.to === me && c.st === "ring")) return done(fail("いま その ともだちから でんわが きているよ！"));
      this.rings ||= {}; const L = this.rings[me] = (this.rings[me] || []).filter(t => now - t < 60000);
      if (L.length >= 5) return done(fail("すこし まってから かけてね"));
      L.push(now);
      for (const [id, c] of Object.entries(all)) if (c.from === me) delete all[id];
      const id = crypto.randomUUID(); all[id] = { from: me, to, offer: sdp, st: "ring", at: now }; ch = true;
      return done([200, { ok: true, id }]);
    }
    if (j.a === "poll") {   // かかって きて いるか（ひらいている しるしにも なる）
      this.seen[me] = now;
      const e = Object.entries(all).find(([, c]) => c.to === me && c.st === "ring" && fr.includes(c.from));
      const u = e && this.c.users[e[1].from];
      return done([200, { ok: true, friends: fr.length, in: e ? { id: e[0], from: e[1].from, nick: u?.nick || "ともだち", icon: u?.icon || "🙂", offer: e[1].offer } : null }]);
    }
    const c = all[String(j.id || "")];
    if (!c || (c.from !== me && c.to !== me)) return done([200, { ok: true, st: "end" }]);
    if (j.a === "check") return done([200, { ok: true, st: c.st, sdp: c.from === me ? c.answer : undefined }]);
    if (j.a === "answer") {
      if (c.to !== me || c.st !== "ring" || !okSdp) return done(fail("つうわに でられなかったよ"));
      c.st = "ok"; c.answer = sdp; c.at = now; ch = true; return done([200, { ok: true }]);
    }
    if (j.a === "no" && c.to === me) { c.st = j.busy ? "busy" : "no"; ch = true; return done([200, { ok: true }]); }
    if (j.a === "end") { c.st = "end"; ch = true; return done([200, { ok: true }]); }
    return done([400, { ok: false }]);
  }
  // ✉️ さくしゃとの へや：ひとり ひとつ。さくしゃから みると せかいじゅうの プレイヤー ひとりずつと チャットが ある
  async authorRoom(me, now) {
    const A = this.author, c = this.c, rid = "a:" + me;
    if (!NO_RE.test(A) || me === A || c.rooms[rid]) return false;
    const hi = [{ from: A, t: "ようこそ！ 「こういうふうに してほしいな」と おもったことを ここに おくってね！", at: now }, { from: A, t: "⭐ ほしかけサバイバーも あそんでみてね！", l: "hosikake", at: now }];
    await this.st.put("m:" + rid, hi);
    c.rooms[rid] = { members: [me, A], group: false, author: true, name: "", count: hi.length, last: hi[1] };
    return true;
  }
  liveOf(no) { const L = this.c.live?.[no] || {}; return Object.keys(L).filter(k => Date.now() - L[k] < 6 * 3600e3); }
  async op(j) {
    const c = this.c, me = String(j.me || "");
    if (!NO_RE.test(me)) return [400, { ok: false, err: "プロフィールの ばんごうが ないよ" }];
    const key = String(j.key || "");
    if (key.length < 16 || key.length > 64) return [400, { ok: false, err: "かぎが ないよ" }];
    const u = c.users[me];
    if (u && u.key && u.key !== key) return [200, { ok: false, err: "この ばんごうは ほかの たんまつで つかわれているよ", friends: [], incoming: [], outgoing: [], rooms: [] }];
    let dirty = !u || !u.key;
    const uu = c.users[me] = u || {}; uu.key = key;
    for (const [f, n] of [["nick", 10], ["icon", 8]]) { const v = clean(j[f], n); if (v && uu[f] !== v) { uu[f] = v; dirty = true; } }
    const now = Date.now();
    if (await this.authorRoom(me, now)) dirty = true;   // はじめて きた ひとにも さくしゃとの へやを つくる
    const pair = (a, b) => [a, b].sort().join("|");
    const friends = who => c.friends.filter(p => p.split("|").includes(who)).map(p => p.split("|").find(x => x !== who) || who);
    const roomFor = (a, b) => {
      for (const [rid, r] of Object.entries(c.rooms)) if (!r.group && !r.author && [...r.members].sort().join() === [a, b].sort().join()) return rid;
      const rid = "r" + now + "-" + Object.keys(c.rooms).length;
      c.rooms[rid] = { members: [a, b], group: false, name: "", count: 0, last: null }; return rid;
    };
    const fail = err => [200, { ok: false, err }];
    const res = { ok: true }, op = j.op, ban = !!c.banned?.[me];
    // 🚫 さくしゃに とめられた ひとは、さくしゃとの チャット だけ
    if (ban && !["hello", "author"].includes(op) && !(op === "send" && c.rooms[j.room]?.author)) return fail("🚫 さくしゃに とめられているので つかえないよ。✉️ さくしゃと チャット で おはなし してね");
    if (op === "call") { if (dirty) await this.save(); return this.call(j, me, friends(me), now); }
    if (op === "request") {
      const to = String(j.to || "").trim().toUpperCase();
      if (!NO_RE.test(to)) return fail("ばんごうは LM-0000-0000 の かたちで いれてね");   // まだ チャットを ひらいていない ひとにも しんせい できる（ひらいたら とどく）
      if (to === me) return fail("じぶんの ばんごうだよ");
      if (c.friends.includes(pair(me, to))) return fail("もう ともだちだよ");
      if (c.reqs.some(r => r.from === me && r.to === to && r.st === "wait")) return fail("もう しんせい してあるよ。OK を まってね");
      if (c.reqs.filter(r => r.from === me && r.st === "wait").length >= 20) return fail("しんせいが おおすぎるよ。OK を まってね");
      c.reqs.push({ id: "q" + now + "-" + c.reqs.length, from: me, to, st: "wait", at: now });
    } else if (op === "answer") {
      const r = c.reqs.find(r => r.id === j.id && r.to === me && r.st === "wait");
      if (!r) return fail("しんせいが みつからないよ");
      r.st = j.yes ? "ok" : "no";
      if (j.yes) { if (!c.friends.includes(pair(me, r.from))) c.friends.push(pair(me, r.from)); res.room = roomFor(me, r.from); }
    } else if (op === "cancel") {   // じぶんが おくった しんせいを とりけす
      const r = c.reqs.find(r => r.id === j.id && r.from === me && r.st === "wait");
      if (!r) return fail("しんせいが みつからないよ");
      c.reqs = c.reqs.filter(x => x !== r);
    } else if (op === "open") {
      const to = String(j.to || "");
      if (!c.friends.includes(pair(me, to))) return fail("ともだちに なってから チャットできるよ");
      res.room = roomFor(me, to);
    } else if (op === "author") {   // ✉️ さくしゃとの チャット：ともだち しんせい なしで だれでも（もじ だけ。しゃしん・おくりもの・つうわは なし）
      const A = this.author; if (!NO_RE.test(A)) return fail("さくしゃとの チャットは いま じゅんびちゅうだよ");
      if (me === A) return fail("✏️ あなたが さくしゃだよ！ みんなからの メッセージは したの いちらんに とどくよ");
      await this.authorRoom(me, now); res.room = "a:" + me;
    } else if (op === "aban") {   // さくしゃ だけ：🚫 この ひとを とめる（ルミテリアが できなくなる）／やめる
      const r = c.rooms[j.room]; if (!r || !r.author || me !== this.author) return fail("できないよ");
      const who = r.members.find(m => m !== this.author); if (!who) return fail("できないよ");
      c.banned ||= {}; if (c.banned[who]) delete c.banned[who]; else c.banned[who] = now;
    } else if (op === "alink" || op === "amute") {   // さくしゃ だけ：⭐ ボタンを おくる ／ 🚫 とめる
      const r = c.rooms[j.room]; if (!r || !r.author || me !== this.author) return fail("できないよ");
      if (op === "amute") r.mute = !r.mute;
      else { const m = { from: me, t: "⭐ ほしかけサバイバーを ひらいてみてね！", l: "hosikake", at: now }, list = await this.msgs(j.room); list.push(m); await this.st.put("m:" + j.room, list.slice(-MAX_MSGS)); r.count = (r.count || 0) + 1; r.last = m; }
    } else if (op === "group") {
      const fr = friends(me), mem = [...new Set((j.members || []).map(String))].filter(m => fr.includes(m)).slice(0, 9);
      if (mem.length < 2) return fail("グループには ともだちを 2にん いじょう えらんでね");
      const rid = "g" + now + "-" + Object.keys(c.rooms).length;
      c.rooms[rid] = { members: [me, ...mem], group: true, name: clean(j.name, 16) || "グループ", count: 0, last: null };
      res.room = rid;
    } else if (op === "send") {
      const r = c.rooms[j.room], t = clean(j.text, 200);
      if (!r || !r.members.includes(me) || !t) return fail("おくれなかったよ");
      const m = { from: me, t, at: now }, list = await this.msgs(j.room);
      if (r.author && me !== this.author) {
        if (r.mute) return fail("いまは おくれないよ");
        if (list.filter(x => x.from === me && now - x.at < 60000).length >= 8) return fail("すこし まってから おくってね");
        r.said = true;
      }
      list.push(m); for (const x of list.slice(0, -MAX_MSGS)) if (x.p) await this.delP(x.p);
      await this.st.put("m:" + j.room, list.slice(-MAX_MSGS));
      r.count = (r.count || 0) + 1; r.last = m;
    } else if (op === "photo") {   // 📷 しゃしん。へやの ひと だけが みられる。ふるいのは けす
      const r = c.rooms[j.room], data = String(j.data || "");
      if (!r || r.author || !r.members.includes(me)) return fail("おくれなかったよ");
      const vid = data.startsWith("data:video/");
      if (vid ? data.length > MAX_VIDEO || !VIDEO_RE.test(data) : data.length > MAX_PHOTO || !PHOTO_RE.test(data)) return fail(vid ? "この どうがは おおきすぎるよ（60びょう くらいまで）" : "この しゃしんは おくれないよ");
      const list = await this.msgs(j.room);
      if (list.filter(m => m.p && m.from === me && now - m.at < 60000).length >= 6) return fail("しゃしんは すこし まってから おくってね");
      const id = crypto.randomUUID(), m = { from: me, t: vid ? "🎬 どうが" : "📷 しゃしん", p: id, at: now };
      if (data.length <= CHUNK) await this.st.put("p:" + id, { room: j.room, data });
      else { const n = Math.ceil(data.length / CHUNK); for (let i = 0; i < n; i++) await this.st.put(`p:${id}:${i}`, data.slice(i*CHUNK, (i+1)*CHUNK)); await this.st.put("p:" + id, { room: j.room, n }); }
      list.push(m);
      for (const x of new Set([...list.filter(x => x.p).slice(0, -KEEP_PHOTOS), ...list.filter(x => x.p && x.t.startsWith("🎬")).slice(0, -KEEP_VIDEOS), ...list.slice(0, -MAX_MSGS).filter(x => x.p)])) { await this.delP(x.p); delete x.p; x.t = x.t.startsWith("🎬") ? "🎬 どうが（ふるいので きえたよ）" : "📷 しゃしん（ふるいので きえたよ）"; }
      await this.st.put("m:" + j.room, list.slice(-MAX_MSGS));
      r.count = (r.count || 0) + 1; r.last = m;
    } else if (op === "gift") {   // 🎁 コイン・もちものを おくる（ふたりの チャットだけ）。うけとれるのは あいてが 1かい だけ
      const r = c.rooms[j.room], k = String(j.k || ""), n = Number(j.n);
      if (!r || !r.members.includes(me)) return fail("おくれなかったよ");
      if (r.author) return fail("さくしゃには おくれないよ");
      if (r.group) return fail("おくりものは ふたりの チャットで おくってね");
      if (!/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(k) || !Number.isInteger(n) || n < 1 || n > (k === "coins" ? 1000000 : 99)) return fail("その かずは おくれないよ");
      const list = await this.msgs(j.room);
      if (list.filter(m => m.g && m.from === me && now - m.at < 60000).length >= 10) return fail("おくりものは すこし まってから おくってね");
      const m = { from: me, t: "🎁 おくりもの", g: { id: crypto.randomUUID(), k, n }, at: now };
      list.push(m); for (const x of list.slice(0, -MAX_MSGS)) if (x.p) await this.delP(x.p);
      await this.st.put("m:" + j.room, list.slice(-MAX_MSGS));
      r.count = (r.count || 0) + 1; r.last = { from: me, t: m.t, at: now };
    } else if (op === "claim") {
      const r = c.rooms[j.room]; if (!r || !r.members.includes(me)) return fail("うけとれなかったよ");
      const list = await this.msgs(j.room), m = list.find(m => m.g && m.g.id === j.id);
      if (!m || m.from === me) return fail("うけとれなかったよ");
      if (m.g.got) return fail("もう うけとったよ");
      m.g.got = now; await this.st.put("m:" + j.room, list);
      return [200, { ok: true, k: m.g.k, n: m.g.n }];
    } else if (op === "getphoto") {
      const r = c.rooms[j.room], p = r && r.members.includes(me) && await this.st.get("p:" + String(j.id || ""));
      if (!p || p.room !== j.room) return fail("しゃしんが みつからないよ");
      if (!p.n) return [200, { ok: true, data: p.data }];
      let data = ""; for (let i = 0; i < p.n; i++) { const part = await this.st.get(`p:${j.id}:${i}`); if (typeof part !== "string") return fail("しゃしんが みつからないよ"); data += part; }
      return [200, { ok: true, data }];
    } else if (op === "leave") {
      const r = c.rooms[j.room];
      if (r && r.group && r.members.includes(me)) r.members = r.members.filter(x => x !== me);
    } else if (op !== "hello") return [400, { ok: false }];
    if (op !== "hello" || dirty) await this.save();
    const nick = n => ({ no: n, nick: c.users[n]?.nick || "まだ チャットを ひらいていない ひと", icon: c.users[n]?.icon || "🙂" });
    res.banned = ban;
    res.friends = ban ? [] : friends(me).map(n => ({ ...nick(n), live: this.liveOf(n) }));
    res.incoming = c.reqs.filter(r => r.to === me && r.st === "wait").map(r => ({ ...r, who: nick(r.from) }));
    res.outgoing = c.reqs.filter(r => r.from === me && r.st === "wait").map(r => ({ ...r, who: nick(r.to) }));
    // さくしゃの ほんとうの ばんごうと なまえは、さくしゃとの チャットでは みせない
    const AU = { no: "author", nick: "さくしゃ", icon: "✏️" }, hide = (r, n) => !!r.author && n === this.author && me !== n, who = (r, n) => hide(r, n) ? AU : nick(n);
    const last = r => r.last ? { ...r.last, from: hide(r, r.last.from) ? "author" : r.last.from } : null;
    res.author = !!this.author && me === this.author;
    res.rooms = Object.entries(c.rooms).filter(([, r]) => r.members.includes(me) && (!ban || r.author)).sort(([, a], [, b]) => (b.last?.at || 0) - (a.last?.at || 0)).map(([id, r]) => {
      const others = r.members.filter(m => m !== me).map(n => who(r, n));
      return { id, group: !!r.group, author: !!r.author, mute: !!r.mute && me === this.author, banned: !!r.author && me === this.author && !!c.banned?.[r.members.find(m => m !== me)], name: r.name || others[0]?.nick || "？", members: others, count: r.count || 0, last: last(r) };
    });
    const rr = c.rooms[j.room];
    if (rr && rr.members.includes(me)) res.msgs = (await this.msgs(j.room)).slice(-80).map(m => { const w = who(rr, m.from); return { ...m, from: w.no, nick: w.nick, icon: w.icon, me: m.from === me }; });
    return [200, res];
  }
}
const json = (code, o) => new Response(JSON.stringify(o), { status: code, headers: { "Content-Type": "application/json; charset=utf-8" } });
