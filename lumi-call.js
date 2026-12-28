// ルミテリア：📞 つうわ（world.html・survivor.html で きょうつう）
// - 1たい1：ともだちに かける。30びょう ならして でなければ おわり。ひらいていない ともだちには かけられない
// - いっしょに あそぶ とき：LumiVoice が へやの つながり（WebSocket）を つかって じどうで つなぐ（さいだい 4にん）
// - こえは たんまつ どうしで ちょくせつ おくって、どこにも のこさない
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const vol = k => window.LumiSet ? window.LumiSet.vol(k) : 1;
  const RING = 30000, AGAIN = 3000, ICE = { iceServers:[{ urls:"stun:stun.cloudflare.com:3478" }] };
  let H = { me:() => null, api:async () => { throw new Error("noinit"); }, toast:() => {} };   // init で ゲームから もらう
  let call = null, off = false, busy = false, last = "";   // call: { id, no, nick, icon, st:"out"|"in"|"join"|"on", pc, mic, au, t0, ... }
  const api = b => H.api({ op:"call", ...b });
  const mkBox = (id, label, z) => { const b = document.createElement("div"); b.id = id; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", label); b.hidden = true;
    b.style.cssText = `position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:${z};display:none;background:#14243bf2;color:#fff;border-radius:18px;padding:10px 14px;box-shadow:0 6px 24px #0007;align-items:center;gap:10px;max-width:94vw;box-sizing:border-box;font-family:"Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif;font-size:15px;text-align:left`;
    for (const ev of ["pointerdown", "touchstart", "mousedown", "keydown"]) b.addEventListener(ev, e => e.stopPropagation());
    document.body.append(b); return b; };
  const show = (b, on) => { b.hidden = !on; b.style.display = on ? "flex" : "none"; };
  const btn = (k, t, bg, a = "") => `<button data-cl="${k}" ${a} style="background:${bg};color:#fff;border:0;border-radius:14px;padding:10px 14px;min-height:44px;font:bold 14px inherit;font-family:inherit;white-space:nowrap">${t}</button>`;
  const who = (c, sub) => `<span style="font-size:28px">${esc(c.icon)}</span><div style="min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.nick)}</b><small id="callSt" aria-live="polite">${sub || ""}</small></div>`;
  let box, missBox, voBox;

  // ---- 🔔 おしらせ（ほかの がめんを みている とき） ----
  let reg = null;
  async function ready() { if (!("Notification" in window) || Notification.permission !== "granted" || !("serviceWorker" in navigator)) return; try { reg = await navigator.serviceWorker.register("sw.js"); } catch (e) {} }
  const bell = c => `${c.icon} ${c.nick}から でんわが きたよ！`;
  function notify(c) {   // おなじ tag なので、いつも 1けん だけ。けしても もういちど でる
    if (!document.hidden || !("Notification" in window) || Notification.permission !== "granted") return;
    const o = { body:bell(c), tag:"lumi-call", renotify:true, data:location.href };
    try { if (reg?.active) reg.showNotification("📞 ルミテリア", o).catch(() => {}); else { const n = new Notification("📞 ルミテリア", o); n.onclick = () => { focus(); n.close(); }; } } catch (e) {}
  }
  async function unnotify() { try { for (const n of await reg?.getNotifications({ tag:"lumi-call" }) || []) n.close(); } catch (e) {} }
  function missed(c) {   // 30びょう たった あと：おなじ おしらせを 1けん だけ のこす
    notify(c); missBox.innerHTML = who(c, "📞 でんわが きたよ！") + btn("x", "✖", "#43508f", 'aria-label="けす"'); show(missBox, true); missBox.querySelector("button").onclick = () => show(missBox, false);
  }

  // ---- がめん ----
  function draw() {
    const c = call; show(box, !!c && !c.hide); if (!c) return;
    box.innerHTML = who(c) + (c.st === "in" ? btn("yes", "📞 でる", "#1d9a4b") + btn("no", "ことわる", "#c0392b") + btn("hide", "✖", "#43508f", 'aria-label="おしらせを けす"')
      : (c.st === "on" ? btn("mute", c.mute ? "🔇 オフ" : "🎤 オン", c.mute ? "#8a5a00" : "#33506f") : "") + btn("end", "きる", "#c0392b"));
    box.querySelectorAll("[data-cl]").forEach(b => b.onclick = () => { b.blur(); ({ yes:answer, no:() => { api({ a:"no", id:c.id }).catch(() => {}); stop(); }, end:() => stop("📞 つうわを おわったよ"), hide:() => { c.hide = true; draw(); },
      mute:() => { c.mute = !c.mute; c.mic?.getAudioTracks().forEach(t => t.enabled = !c.mute); draw(); } })[b.dataset.cl](); });
    tick();
  }
  function tick() {
    const c = call, el = c && box.querySelector("#callSt"); if (!el) return;
    const s = c.t0 ? Math.floor((Date.now() - c.t0) / 1000) : 0;
    const t = c.st === "in" ? "📞 でんわが きたよ！" : c.st === "out" ? "よびだしちゅう…" : c.st === "join" ? "つないでいるよ…" : `${c.lost ? "📡 でんぱが よわいよ" : "はなしちゅう"} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    if (el.textContent !== t) el.textContent = t;
  }
  let ac = null;
  function ring(c) {   // 🔔 よびだし おん
    try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); const n = ac.currentTime, v = vol("ring"); if (v <= 0) return;
      for (const [f, d] of c.st === "in" ? [[784, 0], [988, .18], [784, .36], [988, .54], [784, 1], [988, 1.18], [784, 1.36], [988, 1.54]] : [[440, 0]]) { const o = ac.createOscillator(), g = ac.createGain(), L = c.st === "in" ? .16 : .7; o.type = c.st === "in" ? "triangle" : "sine"; o.frequency.value = f;
        g.gain.setValueAtTime((c.st === "in" ? .35 : .12) * v, n + d); g.gain.linearRampToValueAtTime(0, n + d + L); o.connect(g).connect(ac.destination); o.start(n + d); o.stop(n + d + L); }
    } catch (e) {}
  }
  function set(st) { const c = call; if (!c) return; c.st = st; c.hide = false; clearInterval(c.ringIv);
    if (st === "in" || st === "out") { const go = () => { ring(c); if (st === "in") { c.rang = (c.rang || 0) + 1; notify(c); if (c.hide) { c.hide = false; draw(); } } }; go(); c.ringIv = setInterval(go, AGAIN); }
    draw(); }
  function stop(msg, miss) {   // きる・かたづける（マイクも かならず とめる）
    const c = call; call = null; if (!c) return;
    clearInterval(c.iv); clearInterval(c.ringIv); clearInterval(c.tickIv); clearTimeout(c.joinT); clearTimeout(c.outT); c.mic?.getTracks().forEach(t => t.stop());
    if (c.id && c.st !== "in") api({ a:"end", id:c.id }).catch(() => {});
    try { if (c.dc?.readyState === "open") c.dc.send("bye"); } catch (e) {}
    const pc = c.pc; setTimeout(() => { try { pc?.close(); } catch (e) {} }, 300);
    if (c.au) c.au.srcObject = null;
    draw(); if (miss) missed(c); else if (c.rang) unnotify(); if (msg) H.toast(msg);
  }

  // ---- つなぐ ----
  async function getMic() {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw new Error("nomic");
    return navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true } }).catch(() => { throw new Error("nomic"); });
  }
  async function mic(c) { const st = await getMic(); if (call !== c) { st.getTracks().forEach(t => t.stop()); throw new Error("gone"); } c.mic = st; }
  const speaker = (pc, o) => { o.au = new Audio(); o.au.autoplay = true; o.au.volume = vol("voice"); pc.ontrack = e => { o.au.srcObject = e.streams[0] || new MediaStream([e.track]); o.au.play().catch(() => {}); }; };
  const iceDone = pc => pc.iceGatheringState === "complete" ? null : new Promise(r => { const t = setTimeout(r, 2500); pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); r(); } }); });
  function peer(c) {
    const pc = c.pc = new RTCPeerConnection(ICE); c.mic.getTracks().forEach(t => pc.addTrack(t, c.mic)); speaker(pc, c);
    c.dc = pc.createDataChannel("s", { negotiated:true, id:0 }); c.dc.onmessage = e => { if (e.data === "bye" && call === c) stop("📞 つうわが おわったよ"); };
    pc.onconnectionstatechange = () => { if (call !== c) return; const s = pc.connectionState;
      if (s === "connected") { clearTimeout(c.joinT); c.lost = false; if (!c.t0) { c.t0 = Date.now(); c.tickIv = setInterval(tick, 1000); set("on"); } else tick(); }
      else if (s === "disconnected") { c.lost = true; tick(); }
      else if (s === "failed") stop(c.t0 ? "📡 つうわが きれちゃった" : "📡 つながらなかったよ。Wi-Fi を かえて ためしてね"); };
  }
  const join = c => { set("join"); clearTimeout(c.joinT); c.joinT = setTimeout(() => { if (call === c && !c.t0) stop("📡 つながらなかったよ。Wi-Fi を かえて ためしてね"); }, 20000); };
  const err = (c, e) => { if (call === c) stop(e?.message === "nomic" ? "🎤 マイクが つかえないよ。ブラウザの せっていで マイクを ゆるしてね" : e?.message === "http" ? "📞 つうわは いま じゅんびちゅうだよ" : e?.say || "📡 つうわを はじめられなかったよ"); };
  async function start(f) {   // かける
    if (call) return H.toast("📞 いま つうわちゅうだよ");
    if (vo) return H.toast("🎙️ いま ともだちと つながっているよ");
    const c = call = { no:f.no, nick:f.nick, icon:f.icon }; set("out");
    try {
      await mic(c); peer(c); await c.pc.setLocalDescription(await c.pc.createOffer()); await iceDone(c.pc); if (call !== c) return;
      const r = await api({ a:"ring", to:c.no, sdp:c.pc.localDescription.sdp });
      if (!r.ok) throw Object.assign(new Error("say"), { say:esc(r.err || "") });
      c.id = r.id; if (call !== c) return void api({ a:"end", id:c.id }).catch(() => {});
      const noAns = () => stop(`📞 ${esc(c.nick)}は でなかったよ。また あとで かけてね`);
      c.outT = setTimeout(() => { if (call === c && c.st === "out") noAns(); }, RING + 2500);
      c.iv = setInterval(async () => {
        if (c.chk) return; c.chk = true; let k; try { k = await api({ a:"check", id:c.id }); } catch (e) {} c.chk = false;
        if (call !== c || !k || c.st !== "out" || k.st === "ring") return;
        clearInterval(c.iv);
        if (k.st === "ok" && k.sdp) { join(c); return c.pc.setRemoteDescription({ type:"answer", sdp:k.sdp }).catch(e => err(c, e)); }
        if (k.st === "busy") return stop(`📞 ${esc(c.nick)}は ほかの ひとと はなしているよ`); if (k.st === "no") return stop(`📞 ${esc(c.nick)}は いま でられないみたい`); noAns();
      }, 2000);
    } catch (e) { err(c, e); }
  }
  async function answer() {   // でる
    const c = call; if (!c || c.st !== "in") return; clearInterval(c.iv); unnotify(); join(c); clearTimeout(c.joinT);
    try {
      if (vo) LumiVoice.leave();
      await mic(c); peer(c); await c.pc.setRemoteDescription({ type:"offer", sdp:c.offer }); await c.pc.setLocalDescription(await c.pc.createAnswer()); await iceDone(c.pc); if (call !== c) return;
      const r = await api({ a:"answer", id:c.id, sdp:c.pc.localDescription.sdp }); if (call !== c) return;
      if (!r.ok) throw Object.assign(new Error("say"), { say:"📞 つうわは もう きれていたよ" });
      join(c);
    } catch (e) { err(c, e); }
  }
  async function poll() {   // かかって きたか みる（ともだちが いる ひと だけ）。ほかの がめんを みている ときも みる
    if (off || busy || !H.me()?.no) return; busy = true;
    try { const d = await api({ a:"poll" }), i = d.in; if (d.ok && !d.friends) off = "nofriend";
      if (i && i.id !== last) { last = i.id;
        if (call) api({ a:"no", id:i.id, busy:true }).catch(() => {});
        else { show(missBox, false); const c = call = { id:i.id, no:i.from, nick:i.nick, icon:i.icon, offer:i.offer }; set("in");
          c.iv = setInterval(async () => { let k; try { k = await api({ a:"check", id:c.id }); } catch (e) { return; } if (call === c && c.st === "in" && k.st !== "ring") stop("", true); }, 2500);
          c.outT = setTimeout(() => { if (call === c && c.st === "in") stop("", true); }, RING + 1000); } }
    } catch (e) { if (e?.message === "http") off = "server"; }   // サーバーが まだ つうわに たいおう していない
    busy = false;
  }

  // ====== 🎙️ いっしょに あそぶ とき（へやの なかの みんなと） ======
  let vo = null;   // { send, me, peers:Map(no → {pc, au, nick, on}), mic, mute, tap }
  function voDraw() {
    if (!vo) return show(voBox, false); const n = [...vo.peers.values()].filter(p => p.on).length;
    voBox.innerHTML = `<span aria-live="polite">🎙️ ${n ? `つうわちゅう（${n + 1}にん）` : "つうわを まっているよ"}${vo.mic === false ? "<br><small>🎤 マイクなし（きくだけ）</small>" : ""}</span>` + (vo.mic ? btn("mute", vo.mute ? "🔇 オフ" : "🎤 オン", vo.mute ? "#8a5a00" : "#1d9a4b") : "") + btn("end", "きる", "#c0392b");
    show(voBox, true);
    voBox.querySelectorAll("[data-cl]").forEach(b => b.onclick = () => { b.blur(); if (b.dataset.cl === "end") return LumiVoice.leave(); vo.mute = !vo.mute; vo.mic.getAudioTracks().forEach(t => t.enabled = !vo.mute); voDraw(); });
  }
  const voDrop = no => { const p = vo?.peers.get(no); if (!p) return; vo.peers.delete(no); clearTimeout(p.t); try { p.pc.close(); } catch (e) {} if (p.au) p.au.srcObject = null; voDraw(); };
  function voPeer(no) {
    voDrop(no); const v = vo, p = { pc:new RTCPeerConnection(ICE), on:false }; v.peers.set(no, p);
    if (v.mic) v.mic.getTracks().forEach(t => p.pc.addTrack(t, v.mic)); speaker(p.pc, p);
    p.pc.onconnectionstatechange = () => { if (vo !== v || v.peers.get(no) !== p) return; const s = p.pc.connectionState; p.on = s === "connected"; voDraw();
      if (s === "failed") { voDrop(no); if ((v.tries[no] = (v.tries[no] || 0) + 1) < 3) v.send(no, { k:"hi" }); } };
    return p;
  }
  async function voOffer(no) {
    const v = vo, p = voPeer(no); if (!v.mic) p.pc.addTransceiver("audio", { direction:"recvonly" });
    try { await p.pc.setLocalDescription(await p.pc.createOffer()); await iceDone(p.pc); if (vo === v && v.peers.get(no) === p) v.send(no, { k:"offer", sdp:p.pc.localDescription.sdp }); } catch (e) { if (vo === v) voDrop(no); }
  }
  // つなぎかた：じゅんびが できたら "hi"。ばんごうが ちいさい ほうが offer を おくる
  const LumiVoice = {
    async join(o) {   // { me, send(to, data) }。to が null なら へやの みんなへ
      LumiVoice.leave(true); if (window.LumiSet?.get("autoCall") === false || !window.RTCPeerConnection) return;
      if (call) stop(); const v = vo = { ...o, peers:new Map(), tries:{}, mic:null, mute:false }; voDraw();
      let st = false; try { st = await getMic(); } catch (e) {}
      if (vo !== v) { if (st) st.getTracks().forEach(t => t.stop()); return; }
      v.mic = st; v.ready = true; voDraw(); v.send(null, { k:"hi" });
    },
    async on(from, d) {   // へやから とどいた つなぐ ための じょうほう
      const v = vo; if (!v?.ready || !from || from === v.me || !d) return;
      try {
        if (d.k === "hi" || d.k === "hi2") { if (v.me < from) voOffer(from); else if (d.k === "hi") v.send(from, { k:"hi2" }); }
        else if (d.k === "offer" && /^v=0/.test(d.sdp) && !/^m=video /m.test(d.sdp)) { const p = voPeer(from); await p.pc.setRemoteDescription({ type:"offer", sdp:d.sdp }); await p.pc.setLocalDescription(await p.pc.createAnswer()); await iceDone(p.pc); if (vo === v && v.peers.get(from) === p) v.send(from, { k:"answer", sdp:p.pc.localDescription.sdp }); }
        else if (d.k === "answer") { const p = v.peers.get(from); if (p?.pc.signalingState === "have-local-offer") await p.pc.setRemoteDescription({ type:"answer", sdp:d.sdp }); }
        else if (d.k === "bye") voDrop(from);
      } catch (e) { if (vo === v) voDrop(from); }
    },
    drop:no => voDrop(no),
    leave(quiet) { const v = vo; if (!v) return; if (v.ready) v.send(null, { k:"bye" }); for (const no of [...v.peers.keys()]) voDrop(no); if (v.mic) v.mic.getTracks().forEach(t => t.stop()); vo = null; voDraw(); if (!quiet) H.toast("🎙️ つうわを きったよ"); },
    get active() { return !!vo; }
  };
  addEventListener("lumi-settings", () => { if (call?.au) call.au.volume = vol("voice"); if (vo) for (const p of vo.peers.values()) if (p.au) p.au.volume = vol("voice"); });
  addEventListener("pagehide", () => { if (call) stop(); LumiVoice.leave(true); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (call) draw(); poll(); } });
  window.LumiVoice = LumiVoice;
  window.LumiCall = { start, ready, friends:n => { if (n && off === "nofriend") off = false; },
    init(h) { H = { ...H, ...h }; voBox = mkBox("voiceBox", "いっしょに つうわ", 99997); missBox = mkBox("missBox", "でんわの おしらせ", 99998); box = mkBox("callBox", "つうわ", 99999); voBox.style.top = "auto"; voBox.style.bottom = "max(10px,env(safe-area-inset-bottom))"; voBox.style.padding = "6px 10px"; ready(); setInterval(poll, 5000); setTimeout(poll, 2500); } };
})();
