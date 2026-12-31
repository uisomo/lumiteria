// ルミテリア：✨ AI MOD（「こういうのが ほしいな」を かくと、AIが その人の ゲームだけに きのうを つくる）
// できた プログラムは この たんまつに しまい、1こずつ べつの Worker で うごかす（がめんや セーブには さわれない）。
// Worker が つかえる どうぐ（lumi.〜）は chat-worker/aimod.js の せつめいと そろえる
const KEY = "lumi-aimods", MAX = 10, MAX_OBJ = 40, MAX_BTN = 4, TICK = .125, DEAD = 4, MSG_SEC = 400;
const MOVES = ["stay", "spin", "hop", "walk", "fly", "follow", "flee", "orbit", "bounce"], TOUCH = ["none", "jump", "heal", "party", "pickup"];
const SHAPES = ["box", "ball", "cone", "ring", "pillar"];
const FX = { sparkle:[0xffffff, 0xffe066], party:[0xe5342f, 0xff8a1f, 0xffd92e, 0x7ddb3c, 0x2f86ff, 0x9a4dff], hearts:[0xff79c0, 0xff3d8b], stars:[0xffd92e, 0xfff3a0], fire:[0xff5412, 0xff8a1f, 0xffd92e], snow:[0xffffff, 0xdff3ff], bubbles:[0x8fd6f2, 0xd8f4ff] };
const FXE = { hearts:"💖", stars:"⭐", fire:"🔥", snow:"❄️", bubbles:"🫧", party:"🎉", sparkle:"✨" };
const clamp = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
const str = (v, n) => String(v ?? "").slice(0, n);
const uid = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const COLOR = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;
const EMOJI = s => { const t = str(s, 16).trim(); return t && !/[<>&"'`]/.test(t) && [...t].length <= 4 ? t : ""; };

function load() { let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  return (Array.isArray(d) ? d : []).filter(m => m && typeof m.code === "string" && m.code.length <= 12000).slice(0, MAX)
    .map(m => ({ id:typeof m.id === "string" && /^a[a-z0-9]{4,24}$/.test(m.id) ? m.id : uid(), wish:str(m.wish, 200), name:str(m.name, 14) || "✨ AI MOD", say:str(m.say, 80), code:m.code, on:m.on !== false, at:+m.at || Date.now() })); }

// Worker の なかで さいしょに うごく ぶぶん（ネットワークを けして、lumi を よういする）
const RUNTIME = `"use strict";
(() => { for (const k of ["fetch","XMLHttpRequest","WebSocket","WebSocketStream","EventSource","importScripts","indexedDB","caches","Request","Response","Headers","BroadcastChannel","navigator","Worker","SharedWorker","WebTransport","FileReaderSync"]) {
  for (let p = Object.getPrototypeOf(self); p; p = Object.getPrototypeOf(p)) { try { delete p[k]; } catch (e) {} }
  try { Object.defineProperty(self, k, { value:undefined, writable:false, configurable:false }); } catch (e) {} } })();
const __send = postMessage.bind(self), __H = { tick:[], touch:[], key:[] }, __B = {}; let __id = 0, __st = { x:0, y:0, z:0, face:0, ground:0, inside:false, swim:false, time:0, objs:{} };
const __run = (fn, ...a) => { try { fn(...a); } catch (e) { __send(["err", String(e && e.message || e).slice(0, 160)]); } };
const __n = (v, d) => Number.isFinite(+v) ? +v : d;
const lumi = Object.freeze({
  get me() { return __st; },
  say: t => __send(["say", String(t)]),
  spawn: (o = {}) => { const id = ++__id; __send(["spawn", [id, o]]); return id; },
  set: (id, o = {}) => __send(["set", [id, o]]), remove: id => __send(["rm", id]), clear: () => __send(["clear"]),
  button: (label, fn) => { const id = ++__id; if (typeof fn === "function") __B[id] = fn; __send(["btn", [id, String(label)]]); return id; },
  player: (o = {}) => __send(["player", o]), sky: v => __send(["sky", v == null ? "" : String(v)]), effect: (k, o = {}) => __send(["fx", [String(k), o]]),
  heal: () => __send(["heal"]), launch: p => __send(["launch", p]),
  on: (ev, fn) => { if (Array.isArray(__H[ev]) && typeof fn === "function") __H[ev].push(fn); },
  every: (s, fn) => setInterval(() => __run(fn), Math.max(100, __n(s, 1) * 1000)), after: (s, fn) => setTimeout(() => __run(fn), Math.max(100, __n(s, 1) * 1000)),
  dist: id => { const o = __st.objs[id]; return o ? Math.hypot(o.x - __st.x, o.z - __st.z) : Infinity; }, where: id => __st.objs[id] || null,
  random: (a, b) => __n(a, 0) + Math.random() * (__n(b, 1) - __n(a, 0)), pick: l => Array.isArray(l) && l.length ? l[Math.random() * l.length | 0] : undefined,
});
self.addEventListener("message", e => { const [t, d] = e.data || [];
  if (t === "tick") { __st = d; for (const f of __H.tick) __run(f, d); __send(["ack", d.n]); }
  else if (t === "touch") for (const f of __H.touch) __run(f, d); else if (t === "key") for (const f of __H.key) __run(f, d);
  else if (t === "btn" && __B[d]) __run(__B[d]); });
`;

export function initAiMods(c) {
  const { THREE, scene, P, esc } = c; let L = load(), on = false, worldOf = null, clock = 0, tickT = 0, n = 0;
  const run = new Map();   // id → { m, w, objs:Map, btns:Map, pl, sky, ack, errs, msgs, sec }
  const geo = { box:new THREE.BoxGeometry(1, 1, 1), ball:new THREE.SphereGeometry(.5, 20, 14), cone:new THREE.ConeGeometry(.5, 1, 20), ring:new THREE.TorusGeometry(.4, .12, 10, 28), pillar:new THREE.CylinderGeometry(.35, .35, 1, 18) };
  const tc = new THREE.Color(), pops = [];
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(L)); return true; } catch (e) { c.toast("😢 ほぞん できなかったよ（たんまつの あきが ないみたい）"); return false; } };
  const bar = document.createElement("div"); bar.id = "aiBtns"; bar.style.cssText = "position:fixed;left:10px;top:42%;z-index:35;display:flex;flex-direction:column;gap:6px;max-width:44vw"; document.body.appendChild(bar);

  // ---------- うごかす・とめる ----------
  function start(m) {
    if (run.has(m.id)) return;
    let w; try { w = new Worker(URL.createObjectURL(new Blob([RUNTIME, `\n;(() => { try {\n${m.code}\n} catch (e) { __send(["err", String(e && e.message || e).slice(0, 160)]); } })();\n__send(["ready"]);`], { type:"text/javascript" }))); }
    catch (e) { c.toast("😢 この たんまつでは ✨AI MODが うごかせないみたい"); return; }
    const R = { m, w, objs:new Map(), btns:new Map(), pl:{}, sky:"", ack:clock, sent:false, errs:0, msgs:0, sec:Math.floor(clock), said:0 };
    run.set(m.id, R);
    w.onmessage = e => cmd(R, e.data);
    w.onerror = e => { e.preventDefault?.(); oops(R, e.message); };
  }
  function stop(id, why) { const R = run.get(id); if (!R) return; run.delete(id); R.w.terminate();
    for (const o of R.objs.values()) scene.remove(o.g); for (const b of R.btns.values()) b.remove();
    if (why) c.toast(why); }
  const stopAll = () => { for (const id of [...run.keys()]) stop(id); };
  function oops(R, msg) { R.errs++; console.warn("✨ AI MOD", R.m.name, msg);
    if (R.errs === 1) c.toast(`😵 ✨「${esc(R.m.name)}」が うまく うごかない ところが あるよ`);
    if (R.errs >= 20) { off(R.m, `⏸️ ✨「${esc(R.m.name)}」は エラーが おおいから やすませたよ`); } }
  function off(m, why) { m.on = false; store(); stop(m.id, why); }

  // ---------- Worker からの めいれい ----------
  function cmd(R, data) {
    if (!run.has(R.m.id) || !Array.isArray(data)) return;
    const sec = Math.floor(clock); if (sec !== R.sec) { R.sec = sec; R.msgs = 0; }
    if (++R.msgs > MSG_SEC) return off(R.m, `⏸️ ✨「${esc(R.m.name)}」が いそがしすぎるから やすませたよ`);
    const [t, d] = data;
    if (t === "ack") { R.ack = clock; return; }
    if (t === "ready" || t === "err") { if (t === "err") oops(R, d); return; }
    if (t === "say") { if (clock - R.said < .4) return; R.said = clock; const s = str(d, 80).trim(); if (s) c.toast(`✨ ${esc(s)}`); return; }
    if (t === "spawn") { const [id, o] = d || []; if (!Number.isInteger(id) || R.objs.size >= MAX_OBJ) return; make(R, id, o && typeof o === "object" ? o : {}); return; }
    if (t === "set") { const [id, o] = d || []; const q = R.objs.get(id); if (q && o && typeof o === "object") change(R, q, o); return; }
    if (t === "rm") { const q = R.objs.get(d); if (q) { scene.remove(q.g); R.objs.delete(d); } return; }
    if (t === "clear") { for (const q of R.objs.values()) scene.remove(q.g); R.objs.clear(); return; }
    if (t === "btn") { const [id, label] = d || []; if (!Number.isInteger(id) || R.btns.size >= MAX_BTN) return;
      const b = document.createElement("button"); b.textContent = str(label, 14) || "✨"; b.style.cssText = "min-height:44px;padding:6px 12px;border-radius:14px;font-weight:bold;background:linear-gradient(#b98bff,#7a3fe0);color:#fff;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)";
      b.onclick = e => { e.stopPropagation(); if (run.has(R.m.id)) R.w.postMessage(["btn", id]); b.blur(); };
      R.btns.set(id, b); bar.appendChild(b); return; }
    if (t === "player") { const o = d && typeof d === "object" ? d : {}; for (const [k, a, b] of [["speed", .3, 4], ["jump", .3, 5], ["gravity", .1, 3], ["size", .3, 4]]) if (k in o) R.pl[k] = clamp(o[k], a, b, 1); return; }
    if (t === "sky") { const s = str(d, 12).trim(); R.sky = s === "rainbow" || COLOR.test(s) ? s : ""; return; }
    if (t === "fx") { const [k, o] = d || []; fx(R, k, o && typeof o === "object" ? o : {}); return; }
    if (t === "heal") { if (c.S()) { c.S().hp = c.maxHP(); c.bits(P.x, P.y + 1.4, P.z, 0xff79c0, 10); } return; }
    if (t === "launch") { if (c.driving() || c.inside() || P.swim) return; P.vy = clamp(d, 0, 30, 10); P.onGround = false; return; }
  }
  const spot = o => { const x = Number.isFinite(+o.x) ? +o.x : Number.isFinite(+o.dx) || Number.isFinite(+o.dz) ? P.x + clamp(o.dx, -60, 60, 0) : P.x + Math.sin(P.face) * 3,
    z = Number.isFinite(+o.z) ? +o.z : Number.isFinite(+o.dx) || Number.isFinite(+o.dz) ? P.z + clamp(o.dz, -60, 60, 0) : P.z + Math.cos(P.face) * 3; return [x, z]; };
  function body(q) { if (q.mesh) q.g.remove(q.mesh); const s = q.size;
    if (q.emoji) { q.mesh = c.emojiSprite(q.emoji, 1.2 * s); q.mesh.position.y = .6 * s; }
    else { q.mesh = new THREE.Mesh(geo[q.shape], new THREE.MeshStandardMaterial({ color:q.color, roughness:.6 })); q.mesh.castShadow = true; q.mesh.scale.setScalar(s); q.mesh.position.y = .5 * s; if (q.shape === "ring") q.mesh.rotation.x = Math.PI / 2; }
    q.g.add(q.mesh); }
  function make(R, id, o) {
    const [x, z] = spot(o), q = { id, g:new THREE.Group(), x, z, y:0, hy:clamp(o.y, 0, 40, 0), ox:x, oz:z, tx:x, tz:z, t:Math.random() * 9, r:0, cd:0, near:false,
      emoji:EMOJI(o.emoji), shape:SHAPES.includes(o.shape) ? o.shape : "box", color:COLOR.test(o.color) ? o.color : "#ffd92e", size:clamp(o.size, .3, 8, 1),
      move:MOVES.includes(o.move) ? o.move : "stay", speed:clamp(o.speed, .2, 4, 1), touch:TOUCH.includes(o.touch) ? o.touch : "none", say:str(o.say, 40), life:o.life == null ? Infinity : clamp(o.life, .2, 3600, 10) };
    if (!q.emoji && !o.shape && !o.color) q.emoji = "✨";
    body(q); R.objs.set(id, q); scene.add(q.g); place(q, 0);
  }
  function change(R, q, o) { let re = false;
    if ("x" in o || "z" in o || "dx" in o || "dz" in o) { const [x, z] = spot({ x:"x" in o ? o.x : "dx" in o || "dz" in o ? undefined : q.x, z:"z" in o ? o.z : "dx" in o || "dz" in o ? undefined : q.z, dx:o.dx, dz:o.dz }); q.x = q.ox = q.tx = x; q.z = q.oz = q.tz = z; }
    if ("y" in o) q.hy = clamp(o.y, 0, 40, q.hy);
    if ("size" in o) { q.size = clamp(o.size, .3, 8, q.size); re = true; }
    if ("color" in o && COLOR.test(o.color)) { q.color = o.color; q.emoji = ""; re = true; }
    if ("emoji" in o && EMOJI(o.emoji)) { q.emoji = EMOJI(o.emoji); re = true; }
    if ("shape" in o && SHAPES.includes(o.shape)) { q.shape = o.shape; q.emoji = ""; re = true; }
    if (MOVES.includes(o.move)) { q.move = o.move; q.ox = q.x; q.oz = q.z; }
    if ("speed" in o) q.speed = clamp(o.speed, .2, 4, q.speed);
    if (TOUCH.includes(o.touch)) q.touch = o.touch; if ("say" in o) q.say = str(o.say, 40);
    if (re) body(q); place(q, 0); }
  function fx(R, k, o) { const cols = FX[k] || FX.sparkle, q = R.objs.get(o.id), num = clamp(o.n, 1, 30, 10);
    const [x, z] = q ? [q.x, q.z] : "dx" in o || "dz" in o ? spot(o) : [P.x, P.z], y = q ? q.g.position.y + q.size : P.y + 1.2;
    for (const col of cols) c.bits(x, y, z, col, Math.max(1, Math.round(num / cols.length)));
    const e = EMOJI(o.emoji) || (o.emoji == null ? FXE[k] : ""); if (e) for (let i = 0; i < Math.min(6, Math.ceil(num / 5)); i++) pop(e, x + (Math.random() - .5) * 1.6, y, z + (Math.random() - .5) * 1.6); }
  function pop(e, x, y, z) { if (pops.length >= 40) scene.remove(pops.shift().s); const s = c.emojiSprite(e, .7); s.position.set(x, y, z); scene.add(s); pops.push({ s, t:0 }); }

  // ---------- まいフレーム ----------
  function place(q, dt) { const v = q.speed, s = q.size; let hop = 0; q.t += dt; q.cd -= dt;
    if (q.move === "spin") q.r += dt * 2 * v;
    else if (q.move === "hop") hop = Math.abs(Math.sin(q.t * 4 * v)) * .7 * Math.sqrt(s);
    else if (q.move === "bounce") hop = Math.abs(Math.sin(q.t * 2.5 * v)) * 2.5 * Math.sqrt(s);
    else if (q.move === "orbit") { const a = q.t * .8 * v, rr = 2.5 + s; q.x = P.x + Math.sin(a) * rr; q.z = P.z + Math.cos(a) * rr; q.r = a + Math.PI / 2; }
    else if (q.move === "walk" || q.move === "fly") { const dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz), sp = (q.move === "fly" ? 4 : 1.8) * v * dt;
      if (d < .5 || q.t > 9) { q.t = 0; const a = Math.random() * 6.283, r = 3 + Math.random() * (q.move === "fly" ? 16 : 8); q.tx = q.ox + Math.sin(a) * r; q.tz = q.oz + Math.cos(a) * r; }
      else { q.x += dx / d * Math.min(sp, d); q.z += dz / d * Math.min(sp, d); q.r = Math.atan2(dx, dz); } }
    else if (q.move === "follow" || q.move === "flee") { const dx = P.x - q.x, dz = P.z - q.z, d = Math.hypot(dx, dz) || .01, keep = 1.8 + s * .9;
      if (q.move === "follow") { if (d > 40) { q.x = P.x - Math.sin(P.face) * keep; q.z = P.z - Math.cos(P.face) * keep; } else if (d > keep) { const m = Math.min(d - keep, (4 + d) * v * dt); q.x += dx / d * m; q.z += dz / d * m; hop = Math.abs(Math.sin(clock * 9)) * .14 * s; } q.r = Math.atan2(dx, dz); }
      else if (d < 9) { const m = (5 * v) * dt; q.x -= dx / d * m; q.z -= dz / d * m; q.r = Math.atan2(-dx, -dz); hop = Math.abs(Math.sin(clock * 10)) * .15 * s; } }
    const air = q.move === "fly" ? 3 + s + Math.sin(clock * 1.6 + q.ox) * .6 : 0;
    q.y = Math.max(c.groundAt(q.x, q.z), -.45) + q.hy + hop + air; q.g.position.set(q.x, q.y, q.z); if (!q.emoji) q.g.rotation.y = q.r; }
  function touch(R, q) { R.w.postMessage(["touch", q.id]);
    if (q.say) c.toast(`${q.emoji || "✨"}「${esc(q.say)}」`);
    if (q.touch === "jump") { P.vy = 19; P.onGround = false; }
    else if (q.touch === "heal") { if (c.S()) c.S().hp = c.maxHP(); c.bits(P.x, P.y + 1.4, P.z, 0xff79c0, 12); }
    else if (q.touch === "party") for (const col of FX.party) c.bits(q.x, q.y + q.size, q.z, col, 4);
    else if (q.touch === "pickup") { for (const col of FX.sparkle) c.bits(q.x, q.y + .5, q.z, col, 5); scene.remove(q.g); R.objs.delete(q.id); } }

  // じぶんの せかいで「MODあり」の ときだけ うごかす（タイトルでは tick が よばれないので タイマーでも みる）
  function sync() { let want = false, S = null; try { want = !!(c.live() && c.running()); S = c.S(); } catch (e) {}
    if (want && worldOf !== S) { stopAll(); on = false; }
    if (want && !on) { on = true; worldOf = S; for (const m of L) if (m.on) start(m); }
    else if (!want && on) { on = false; worldOf = null; stopAll(); } }
  setInterval(sync, 500);
  function tick(dt) {
    clock += dt;
    for (let i = pops.length; i--;) { const o = pops[i]; o.t += dt; o.s.position.y += dt * 1.6; o.s.material.opacity = Math.max(0, 1 - o.t / 1.4); if (o.t > 1.4) { scene.remove(o.s); pops.splice(i, 1); } }
    sync(); if (!on) return;
    const ins = !!c.inside(); bar.style.display = ins || c.driving() ? "none" : "flex";
    for (const R of run.values()) for (const q of R.objs.values()) { q.g.visible = !ins; if (ins) continue; place(q, dt);
      if ((q.life -= dt) <= 0) { scene.remove(q.g); R.objs.delete(q.id); continue; }
      const near = Math.hypot(P.x - q.x, P.z - q.z) < .7 + q.size * .7 && Math.abs(P.y - q.y) < 1.5 + q.size; if (near && !q.near && q.cd <= 0 && !c.driving()) { q.cd = 1.5; touch(R, q); } q.near = near; }
    let sky = ""; for (const R of run.values()) if (R.sky) sky = R.sky;
    if (sky) { if (sky === "rainbow") tc.setHSL(clock * .04 % 1, .8, .6); else tc.set(sky); scene.fog.color.lerp(tc, .6); c.sky.hor.value.lerp(tc, .6); c.sky.top.value.lerp(tc, .6); }
    if ((tickT -= dt) > 0) return; tickT = TICK; n++;
    const ground = c.groundAt(P.x, P.z);
    for (const R of [...run.values()]) {
      if (R.sent && clock - R.ack > DEAD) { off(R.m, `⏸️ ✨「${esc(R.m.name)}」が うごかなく なったから やすませたよ`); continue; }
      const objs = {}; for (const q of R.objs.values()) objs[q.id] = { x:+q.x.toFixed(2), y:+q.y.toFixed(2), z:+q.z.toFixed(2) };
      R.w.postMessage(["tick", { n, x:+P.x.toFixed(2), y:+P.y.toFixed(2), z:+P.z.toFixed(2), face:+P.face.toFixed(3), ground:+ground.toFixed(2), inside:ins, swim:!!P.swim, time:+clock.toFixed(2), objs }]); R.sent = true; }
  }
  addEventListener("keydown", e => { if (!on || e.repeat || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "")) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; for (const R of run.values()) R.w.postMessage(["key", k]); });
  const mult = k => { let v = 1; for (const R of run.values()) v *= R.pl[k] ?? 1; return Math.max(.2, Math.min(5, v)); };

  // ---------- がめん（MODメーカーの いちばん うえ） ----------
  function html(inG) {
    const list = L.map(m => `<div class="row" style="align-items:center;gap:6px"><div class="grow"><b>${esc(m.name)}</b><small>「${esc(m.wish)}」</small></div>
      <button data-aion="${m.id}" aria-pressed="${m.on}" style="min-height:40px;${m.on ? "background:#7ddb3c;color:#123" : ""}">${m.on ? "🟢 つかう" : "⏸️ やすみ"}</button><button data-aidel="${m.id}" aria-label="けす" style="min-height:40px">🗑️</button></div>`).join("");
    return `<div data-aibox style="border:2px solid #b98bff;border-radius:16px;padding:10px 12px;margin-bottom:12px;background:rgba(122,63,224,.18)">
      <h3 style="margin:0 0 6px">✨ AIに たのむ</h3>
      <textarea data-wish rows="2" maxlength="200" placeholder="こうゆうのが ほしいな っていうのを 入れてね" aria-label="ほしい きのう" style="width:100%;box-sizing:border-box;font-size:16px;border-radius:10px;padding:8px"></textarea>
      <p style="text-align:center;margin:8px 0 4px"><button class="big" data-wishgo>✨ やる</button></p>
      <p class="note" data-wishmsg style="margin:4px 0">かいた きのうが あなたの ゲームだけに ふえるよ（1にち 5かいまで）${inG ? "" : "。じぶんの せかいで うごくよ"}</p>
      ${list ? `<h3 style="margin:10px 0 4px">✨ つくった AI MOD</h3>${list}` : ""}</div>`;
  }
  function bind($, reopen) {
    const go = $("[data-wishgo]"), msg = $("[data-wishmsg]"), ta = $("[data-wish]"); if (!go) return;
    go.onclick = async () => { const text = ta.value.trim(); if (!text) { ta.focus(); return c.toast("✏️ ほしい ものを かいてね"); }
      if (L.length >= MAX) return c.toast(`✨ AI MODは ${MAX}こまで。どれか 🗑️ けしてね`);
      go.disabled = true; ta.disabled = true; go.textContent = "✨ つくっているよ…"; msg.textContent = "AIが かんがえているよ。30びょうくらい まってね";
      let d; try { d = await c.api({ op:"wish", text }); } catch (e) { d = { ok:false, err:e?.message === "noprof" ? "👤 さきに タイトルで プロフィールを つくってね" : "📡 つながらなかったよ。インターネットを たしかめてね" }; }
      if (d?.ok && typeof d.mod?.code !== "string") d = { ok:false, err:"✨ AI MODは いま じゅんびちゅうだよ。もうすこし まってね" };   // サーバーが まだ ふるい とき
      if (!document.contains(go)) { if (d.ok) add(text, d.mod); return; }
      go.disabled = false; ta.disabled = false; go.textContent = "✨ やる";
      if (!d.ok) { msg.textContent = `😢 ${d.err || "うまく いかなかったよ"}`; return; }
      add(text, d.mod); ta.value = ""; reopen();
      if (typeof d.left === "number") c.toast(`✨ きょうは あと ${d.left}かい たのめるよ`); };
    c.screen.querySelectorAll("[data-aion]").forEach(b => b.onclick = () => { const m = L.find(q => q.id === b.dataset.aion); if (!m) return; m.on = !m.on; store(); if (!m.on) stop(m.id); else if (on) start(m); reopen(); });
    c.screen.querySelectorAll("[data-aidel]").forEach(b => b.onclick = () => { const m = L.find(q => q.id === b.dataset.aidel); if (!m || !confirm(`✨「${m.name}」を けす？`)) return; stop(m.id); L = L.filter(q => q !== m); store(); reopen(); });
  }
  function add(wish, mod) { const m = { id:uid(), wish:str(wish, 200), name:str(mod.name, 14) || "✨ AI MOD", say:str(mod.say, 80), code:String(mod.code || ""), on:true, at:Date.now() };
    L.unshift(m); if (!store()) { L.shift(); return; } if (on) start(m);
    c.toast(`✨「${esc(m.name)}」が ふえた！ ${esc(m.say)}`); }

  return { tick, html, bind, stopAll, spd:() => mult("speed"), jump:() => mult("jump"), grav:() => mult("gravity"), size:() => mult("size"), get list() { return L; }, get running() { return run.size; } };
}
