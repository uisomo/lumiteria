// ルミテリア 💬 チャット（Cloudflare Worker + Durable Object）
// serve.py の chat_op と おなじ うごき。ちがいは「ばんごう ごとの かぎ（key）」で なりすましを ふせぐ ところ
const NO_RE = /^LM-\d{4}(-\d{4}){1,2}$/;
const MAX_MSGS = 300;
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
    if (req.method !== "POST" || new URL(req.url).pathname !== "/chat") return new Response("ルミテリア チャット", { status: 404, headers: h });
    const body = await req.text();
    if (body.length > 4000) return new Response('{"ok":false}', { status: 400, headers: h });
    const stub = env.CHAT.get(env.CHAT.idFromName("lumiteria"));
    const r = await stub.fetch("https://chat/", { method: "POST", body });
    return new Response(r.body, { status: r.status, headers: { ...h, "Content-Type": "application/json; charset=utf-8" } });
  },
};

const clean = (t, n) => String(t ?? "").replace(/</g, "＜").replace(/>/g, "＞").trim().slice(0, n);

export class Chat {
  constructor(state) {
    this.st = state.storage;
    state.blockConcurrencyWhile(async () => {
      this.c = (await this.st.get("meta")) || {};
      for (const k of ["users", "reqs", "friends", "rooms"]) this.c[k] ||= k === "users" || k === "rooms" ? {} : [];
    });
  }
  async msgs(id) { return (await this.st.get("m:" + id)) || []; }
  save() { return this.st.put("meta", this.c); }

  async fetch(req) {
    let j; try { j = JSON.parse(await req.text()); } catch { return json(400, { ok: false }); }
    const [code, res] = await this.op(j);
    return json(code, res);
  }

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
    const pair = (a, b) => [a, b].sort().join("|");
    const friends = who => c.friends.filter(p => p.split("|").includes(who)).map(p => p.split("|").find(x => x !== who) || who);
    const roomFor = (a, b) => {
      for (const [rid, r] of Object.entries(c.rooms)) if (!r.group && [...r.members].sort().join() === [a, b].sort().join()) return rid;
      const rid = "r" + now + "-" + Object.keys(c.rooms).length;
      c.rooms[rid] = { members: [a, b], group: false, name: "", count: 0, last: null }; return rid;
    };
    const fail = err => [200, { ok: false, err }];
    const res = { ok: true }, op = j.op;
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
      list.push(m); await this.st.put("m:" + j.room, list.slice(-MAX_MSGS));
      r.count = (r.count || 0) + 1; r.last = m;
    } else if (op === "leave") {
      const r = c.rooms[j.room];
      if (r && r.group && r.members.includes(me)) r.members = r.members.filter(x => x !== me);
    } else if (op !== "hello") return [400, { ok: false }];
    if (op !== "hello" || dirty) await this.save();
    const nick = n => ({ no: n, nick: c.users[n]?.nick || "まだ チャットを ひらいていない ひと", icon: c.users[n]?.icon || "🙂" });
    res.friends = friends(me).map(nick);
    res.incoming = c.reqs.filter(r => r.to === me && r.st === "wait").map(r => ({ ...r, who: nick(r.from) }));
    res.outgoing = c.reqs.filter(r => r.from === me && r.st === "wait").map(r => ({ ...r, who: nick(r.to) }));
    res.rooms = Object.entries(c.rooms).filter(([, r]) => r.members.includes(me)).map(([id, r]) => {
      const others = r.members.filter(m => m !== me).map(nick);
      return { id, group: !!r.group, name: r.name || others[0]?.nick || "？", members: others, count: r.count || 0, last: r.last || null };
    });
    const rr = c.rooms[j.room];
    if (rr && rr.members.includes(me)) res.msgs = (await this.msgs(j.room)).slice(-80).map(m => ({ ...m, nick: nick(m.from).nick, icon: nick(m.from).icon, me: m.from === me }));
    return [200, res];
  }
}
const json = (code, o) => new Response(JSON.stringify(o), { status: code, headers: { "Content-Type": "application/json; charset=utf-8" } });
