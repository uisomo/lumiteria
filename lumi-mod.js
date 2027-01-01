// ルミテリア：🧩 MODメーカー（じぶんで すきな ものを つくって、せかいに だす。この たんまつに しまう）
import { initAiMods } from "./lumi-aimod.js";   // ✨ AIに たのむ（いちばん うえの らん）
const KEY = "lumiteria-mods", N = 8, MAX_MOD = 30, MAX_PUT = 30, UNIT = .2;
const PAL = ["#ffffff","#a9b0bd","#2b2b38","#8a5a33","#ffcf9e","#e5342f","#ff8a1f","#ffd92e","#7ddb3c","#1f9d4c","#35d0d6","#2f86ff","#2a3fb0","#9a4dff","#ff79c0","#ffb000"];
const CH = "abcdefghijklmnop", EMPTY = ".".repeat(N*N*N);
const SIZES = [[.5,"ちいさい"],[1,"ふつう"],[2,"おおきい"],[4,"でっかい"],[8,"きょだい"]];
const MOVES = [["stay","🧱 とまる"],["spin","🌀 くるくる"],["hop","🐰 ぴょんぴょん"],["walk","🚶 あるきまわる"],["fly","🕊️ そらを とぶ"],["follow","🐾 ついてくる"]];
const ACTS = [["none","なにも しない"],["ride","🏇 のれる"],["jump","🤸 トランポリン"],["fast","💨 はやくなる"],["big","🦖 おおきくなる"],["heal","💖 げんきになる"],["party","🎉 はなふぶき"]];
const SKIES = [["","ふつう"],["#ff8fc8","ピンク"],["#8a4dff","むらさき"],["#ff7a2a","オレンジ"],["#3ee08a","みどり"],["#10183a","よる"],["rainbow","🌈 にじいろ"]];
const RULES = [["spd","🏃 はしる はやさ",.5,3,.25],["jump","🦘 ジャンプの ちから",.5,4,.25],["grav","🌍 じゅうりょく",.2,2,.1],["size","📏 からだの おおきさ",.3,3,.1]];
// ⛏️ ほるMOD：なにを ほったら（きったら）なにが でるか
const DIGS = [["g1","🟫 じめん（あさい）","🟫つち・🪨石"],["g2","🕳️ じめん（3m より ふかい）","🪨石・🔩てつ"],["g3","⛏️ じめん（6m より ふかい）","🪨石・🔩てつ・🥇きん"],["g4","💎 じめん（10m より ふかい）","🥇きん・💎ダイヤ・💚エメラルド・♦️ルビー"],["tree","🌳 き","🪵木・🍎りんご"],["rock","🪨 いわ","🪨石"],["ore","🔩 てつこうせき","🔩てつ"],["bush","🍓 いちごの しげみ","🍓いちご"],["mush","🍄 きのこ","🍄きのこ"],["crop","🥕 そだった やさい","🥕やさい・🌱たね"],["bld","🏠 こわした たてもの","🪵たてものの ざいりょう"],["enemy","👾 たおした てき","🍓いちご"]];
const DSP = [["@rand","🎲","ランダム"],["@coin","🪙","コイン"],["@animal","🐾","どうぶつ"],["@mod","🧩","じぶんの MOD"],["@party","🎉","はなふぶき"],["@none","💨","なにも でない"]], DNUM = [[1,"1こ"],[3,"3こ"],[10,"10こ"],[50,"50こ"]], DPR = [[.2,"🍀 たまに"],[.5,"🌗 はんぶん"],[1,"💯 かならず"]];
function cleanDigs(o) { const r = { on:o?.on !== false, map:{} }; for (const [k] of DIGS) { const q = o?.map?.[k]; if (q && typeof q === "object" && typeof q.k === "string" && /^@?[A-Za-z0-9]{1,20}$/.test(q.k)) r.map[k] = { k:q.k, n:pick(DNUM, q.n, 1), p:pick(DPR, q.p, 1) }; } return r; }
const RDEF = { on:true, spd:1, jump:1, grav:1, size:1, sky:"", trail:false };
// ---------- 🌍 せかいMOD（col：じめんの いろ　tree・tuft：きと くさの いろ　sea：うみ） ----------
export const WTHEMES = {
  sakura:{ n:"🌸 さくら", col:{ grass:[.93,.68,.78], forest:[.84,.52,.68], sand:[.98,.88,.84] }, tree:[.94,.75,.76], tuft:[.93,.6,.7] },
  candy:{ n:"🍭 おかし", col:{ grass:[.62,.93,.80], forest:[1,.70,.82], sand:[1,.94,.72], rock:[.50,.30,.20], dirt:[.42,.24,.15], snow:[1,.97,.92] }, tree:[.9,.75,.66], multi:true, tuft:[.45,.6,.65], sea:0xff9ed2 },
  desert:{ n:"🏜️ さばく", col:{ grass:[.90,.74,.42], forest:[.80,.60,.33], sand:[.95,.85,.60], rock:[.72,.42,.28], snow:[.96,.84,.60], dirt:[.62,.42,.24] }, tree:[.22,.45,.32], tuft:[.12,.45,.42] },
  ice:{ n:"🧊 こおり", col:{ grass:[.86,.94,1], forest:[.68,.84,.95], sand:[.80,.90,.97], rock:[.55,.68,.84], dirt:[.60,.74,.88] }, tree:[.55,.5,.76], tuft:[.55,.4,.78], sea:0x8fd6f2 },
  magic:{ n:"🔮 まほう", col:{ grass:[.50,.33,.76], forest:[.32,.19,.58], sand:[.80,.70,.96], rock:[.30,.26,.46], dirt:[.26,.16,.36], snow:[.86,.78,1] }, tree:[.8,.7,.58], tuft:[.5,.8,.48], sea:0x6a35d8 },
  fire:{ n:"🔥 ひの ほし", col:{ grass:[.62,.27,.17], forest:[.45,.18,.12], sand:[.78,.44,.26], rock:[.28,.17,.16], dirt:[.34,.14,.10], snow:[.90,.60,.44] }, tree:[.05,.7,.4], tuft:[.04,.7,.4], sea:0xff5412 },
  rainbow:{ n:"🌈 にじいろ", col:{}, tree:[0,.75,.6], multi:true, tuft:[.3,.6,.5] },
};
export const WSEAS = { blue:["💧 あお", 0x2a74b8], pink:["🌸 ピンク", 0xff8fc8], green:["🍵 みどり", 0x2fb26a], purple:["🍇 むらさき", 0x6a35d8], lava:["🌋 ようがん", 0xff5412], milk:["🥛 ミルク", 0xf2f4ff], black:["🌑 まっくろ", 0x161a2c] };
const WTIMES = [["","🕐 ほんとうの じかん"],["asa","🌅 あさ"],["hiru","☀️ ひる"],["yuu","🌇 ゆうがた"],["yoru","🌙 よる"]], WSEASON = [["auto","🗓️ ほんとうの きせつ"],["haru","🌸 はる"],["natsu","🌻 なつ"],["aki","🍁 あき"],["fuyu","⛄ ふゆ"]], WEN = [[0,"🕊️ なし"],[1,"👾 ふつう"],[2,"👾👾 いっぱい"],[3,"👾👾👾 すごく いっぱい"]], WDIG = [["","🧩 ほるMODの とおり"],["rand","🎲 ぜんぶ ランダム"],["off","🟫 ふつう"]];
const WTH = [["normal","🌳 ふつう"], ...Object.entries(WTHEMES).map(([k, q]) => [k, q.n])], WSEA = [["","じめんに あわせる"], ...Object.entries(WSEAS).map(([k, q]) => [k, q[0]])];
const WSL = [["hill","⛰️ でこぼこ",0,2,.25],["mnt","🏔️ やまの たかさ",0,1.5,.25],["trees","🌳 きの かず",0,2.5,.25]];
const WDEF = { th:"normal", hill:1, mnt:1, trees:1, volc:false, step:false, sea:"", sky:"", time:"", season:"auto", en:1 };
export function cleanWorld(o) { const w = { ...WDEF, n:"じぶんの せかい", seed:1 }; if (!o || typeof o !== "object") return w; for (const [k,,a,b] of WSL) if (Number.isFinite(o[k])) w[k] = Math.max(a, Math.min(b, o[k]));
  w.n = text(o.n, 12, w.n); w.seed = Number.isFinite(o.seed) ? Math.abs(Math.floor(o.seed)) % 1e9 : 1; w.th = pick(WTH, o.th, "normal"); w.volc = o.volc === true; w.step = o.step === true; w.sea = pick(WSEA, o.sea, ""); w.sky = pick(SKIES, o.sky, ""); w.time = pick(WTIMES, o.time, ""); w.season = pick(WSEASON, o.season, "auto"); w.en = pick(WEN, o.en, 1); w.dig = pick(WDIG, o.dig, "");
  if (typeof o.id === "string" && /^m[a-z0-9]{1,24}$/.test(o.id)) w.id = o.id; return w; }
export const WPRESETS = [
  ["🟩","まったいら","たてものを つくりやすい", { hill:0, mnt:0, trees:.5 }],
  ["🏔️","やまやまの くに","たかい やまが いっぱい", { hill:2, mnt:1.5 }],
  ["🧱","だんだんの くに","ブロックみたいな だんだんの じめん", { step:true, hill:1.5 }],
  ["🌋","かざんの しま","ようがんの かざんが ある", { volc:true, th:"fire", trees:.5, sky:"#ff7a2a", time:"yuu" }],
  ["🌸","さくらの くに","ピンクの きと くさ", { th:"sakura", trees:1.75, season:"haru" }],
  ["🍭","おかしの くに","カラフルな きと ピンクの うみ", { th:"candy", time:"hiru", en:0 }],
  ["🏜️","さばくの くに","すなだらけ。きは すこし", { th:"desert", trees:.25, hill:1.5, season:"natsu" }],
  ["🧊","こおりの くに","まっしろな こおりの せかい", { th:"ice", trees:.75, season:"fuyu" }],
  ["🔮","まほうの もり","むらさきの ふかい もり", { th:"magic", trees:2.5, sky:"#8a4dff", time:"yuu" }],
  ["🌈","にじの せかい","じめんも そらも にじいろ", { th:"rainbow", sky:"rainbow", time:"hiru" }],
];
const toWCode = w => "LWORLD1:" + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ ...w, id:undefined }))));
function fromWCode(s) { try { const m = String(s).replace(/\s+/g, "").match(/LWORLD1:([A-Za-z0-9+/=]{8,2000})/); if (!m) return null; const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), c => c.charCodeAt(0)))); if (!o || typeof o !== "object" || !Number.isFinite(o.seed)) return null; const w = cleanWorld(o); w.id = uid(); return w; } catch (e) { return null; } }

const at = (x,y,z) => z*64 + y*8 + x;

// ---------- かたちの おてほん（x：ひだり→みぎ　y：した→うえ　z：まえ→うしろ） ----------
function boxes(list) { const v = EMPTY.split(""); for (const [x0,x1,y0,y1,z0,z1,c] of list) for (let z=z0;z<=z1;z++) for (let y=y0;y<=y1;y++) for (let x=x0;x<=x1;x++) v[at(x,y,z)] = c < 0 ? "." : CH[c]; return v.join(""); }
const TEMPL = [
  ["⬜ からっぽ", "じぶんの MOD", EMPTY, "stay", "none"],
  ["🐱 ネコ", "ネコちゃん", boxes([[2,5,1,3,2,6,6],[2,2,0,0,2,2,0],[5,5,0,0,2,2,0],[2,2,0,0,6,6,0],[5,5,0,0,6,6,0],[1,6,3,6,0,2,6],[1,1,7,7,1,1,6],[6,6,7,7,1,1,6],[2,2,5,5,0,0,2],[5,5,5,5,0,0,2],[3,4,4,4,0,0,14],[4,4,4,6,7,7,6]]), "follow", "none"],
  ["🚗 くるま", "スーパーカー", boxes([[1,6,1,3,0,7,5],[2,5,4,5,2,5,10],[2,5,5,5,3,5,5],[1,1,0,1,1,2,2],[6,6,0,1,1,2,2],[1,1,0,1,5,6,2],[6,6,0,1,5,6,2],[1,1,2,2,0,0,7],[6,6,2,2,0,0,7]]), "stay", "ride"],
  ["🤖 ロボ", "ロボくん", boxes([[2,2,0,1,3,4,1],[5,5,0,1,3,4,1],[1,6,2,4,2,5,11],[0,0,2,4,3,4,1],[7,7,2,4,3,4,1],[2,5,5,7,2,5,1],[2,2,6,6,2,2,7],[5,5,6,6,2,2,7],[3,4,3,3,2,2,5]]), "walk", "party"],
  ["🐉 りゅう", "ちびドラゴン", boxes([[3,4,2,3,2,6,9],[3,4,1,1,3,5,7],[2,5,3,5,0,2,9],[2,2,4,4,0,0,2],[5,5,4,4,0,0,2],[2,2,6,7,2,2,15],[5,5,6,7,2,2,15],[0,2,4,4,3,5,5],[5,7,4,4,3,5,5],[3,4,3,3,7,7,9]]), "fly", "ride"],
  ["🍄 キノコ", "ぴょんキノコ", boxes([[3,4,0,3,3,4,0],[1,6,4,5,1,6,5],[2,5,6,6,2,5,5],[2,2,5,5,1,1,0],[5,5,4,4,1,1,0],[3,4,6,6,3,4,0]]), "stay", "jump"],
];

// ---------- しまう・よみだす（ともだちの コードも ここで かならず たしかめる） ----------
const pick = (list, v, d) => list.some(q => q[0] === v) ? v : d;
const uid = () => "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const text = (s, n, d) => (typeof s === "string" ? [...s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, "")].slice(0, n).join("").trim() : "") || d;
function cleanMod(o) { if (!o || typeof o !== "object") return null; const v = typeof o.v === "string" && /^[.a-p]{512}$/.test(o.v) ? o.v : null; if (!v) return null;
  return { id:typeof o.id === "string" && /^m[a-z0-9]{1,24}$/.test(o.id) ? o.id : uid(), n:text(o.n, 12, "じぶんの MOD"), v, size:pick(SIZES, o.size, 1), move:pick(MOVES, o.move, "stay"), act:pick(ACTS, o.act, "none"), say:text(o.say, 30, "") }; }
function cleanRules(r) { const o = { ...RDEF }; if (!r || typeof r !== "object") return o; for (const [k,,a,b] of RULES) if (Number.isFinite(r[k])) o[k] = Math.max(a, Math.min(b, r[k])); o.on = r.on !== false; o.trail = r.trail === true; o.sky = pick(SKIES, r.sky, ""); return o; }
function load() { let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} const ids = new Set();
  return { v:1, rules:cleanRules(d?.rules), digs:cleanDigs(d?.digs), list:(Array.isArray(d?.list) ? d.list : []).map(cleanMod).filter(m => m && !ids.has(m.id) && ids.add(m.id)).slice(0, MAX_MOD), worlds:(Array.isArray(d?.worlds) ? d.worlds : []).map(cleanWorld).filter(w => w.id && !ids.has(w.id) && ids.add(w.id)).slice(0, MAX_MOD) }; }
const pack = v => v.replace(/(.)\1+/g, (s, c) => c + s.length);
function unpack(s) { if (typeof s !== "string" || s.length > 1200) return null; let o = ""; for (const m of s.matchAll(/([.a-p])(\d{0,3})/g)) { o += m[1].repeat(m[2] ? +m[2] : 1); if (o.length > 512) return null; } return o.length === 512 ? o : null; }
function toCode(m) { const b = new TextEncoder().encode(JSON.stringify([m.n, pack(m.v), m.size, m.move, m.act, m.say])); return "LMOD1:" + btoa(String.fromCharCode(...b)); }
function fromCode(s) { try { const m = String(s).replace(/\s+/g, "").match(/LMOD1:([A-Za-z0-9+/=]{8,4000})/); if (!m) return null;
  const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), c => c.charCodeAt(0)))); if (!Array.isArray(a)) return null;
  return cleanMod({ n:a[0], v:unpack(a[1]), size:a[2], move:a[3], act:a[4], say:a[5] }); } catch (e) { return null; } }

// ---------- ななめから みた え ----------
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = q => Math.min(255, Math.round(q*k)); return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`; };
function drawIso(cv, v, rot=0) { const g = cv.getContext("2d"), W = cv.width, H = cv.height, a = W/18, h = a*1.05; g.clearRect(0, 0, W, H);
  const src = (rx, rz) => { let x = rx, z = rz; for (let i=0;i<rot;i++) [x, z] = [7-z, x]; return [x, 7-z]; }, get = (rx, y, rz) => { if (rx<0||rz<0||y<0||rx>7||rz>7||y>7) return "."; const [x, z] = src(rx, rz); return v[at(x,y,z)]; };
  const poly = (c, p) => { g.fillStyle = g.strokeStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.lineWidth = .6; g.stroke(); };
  const pt = (x, y, z) => [W/2 + (x-z)*a, H*.5 + h*1.2 + (x+z-8)*a*.5 - (y-3)*h];
  poly("rgba(255,255,255,.10)", [pt(0,0,0), pt(8,0,0), pt(8,0,8), pt(0,0,8)]);
  for (let rx=0;rx<8;rx++) for (let rz=0;rz<8;rz++) for (let y=0;y<8;y++) { const c = get(rx,y,rz); if (c === ".") continue; const col = PAL[CH.indexOf(c)];
    if (get(rx,y,rz+1) === ".") poly(shade(col, .84), [pt(rx,y,rz+1), pt(rx+1,y,rz+1), pt(rx+1,y+1,rz+1), pt(rx,y+1,rz+1)]);
    if (get(rx+1,y,rz) === ".") poly(shade(col, .66), [pt(rx+1,y,rz+1), pt(rx+1,y,rz), pt(rx+1,y+1,rz), pt(rx+1,y+1,rz+1)]);
    if (get(rx,y+1,rz) === ".") poly(col, [pt(rx,y+1,rz), pt(rx+1,y+1,rz), pt(rx+1,y+1,rz+1), pt(rx,y+1,rz+1)]); } }

export function initMods(c) {
  const { THREE, scene, esc, P } = c; let D = load(), objs = [], ride = null, bigT = 0, fastT = 0, trailT = 0, clock = 0, worldOf = null, col = 5, sl = 0, mirror = false, erase = false, rot = 0, tab = "make";
  const geos = new Map(), mat = new THREE.MeshLambertMaterial({ vertexColors:true }), tc = new THREE.Color();
  const gone = new Set();   // この がめんで けした もの
  const store = () => { const cur = load(); for (const k of ["list", "worlds"]) for (const m of cur[k]) if (!gone.has(m.id) && !D[k].some(q => q.id === m.id)) D[k].push(m);   // べつの タブで つくった ものを けさない
    try { localStorage.setItem(KEY, JSON.stringify(D)); return true; } catch (e) { c.toast("😢 ほぞん できなかったよ（たんまつの あきが ないみたい）"); return false; } };
  const S = () => c.S(), byId = id => D.list.find(m => m.id === id), mine = () => S() && !S().guest, live = () => mine() && !S().nomod, rules = () => live() && D.rules.on ? D.rules : RDEF;   // S.nomod：🚫 MODなしで あそぶ せかい
  const puts = () => { const s = S(); if (!Array.isArray(s.mods)) s.mods = []; return s.mods; };
  const AI = initAiMods({ ...c, live });
  const $ = q => document.querySelector("#screen " + q) || c.screen.querySelector(q), $$ = q => c.screen.querySelectorAll(q);

  // ---------- せかいに だす ----------
  function geoOf(m) { const old = geos.get(m.id); if (old && old.v === m.v) return old.g; old?.g.dispose();
    const p = [], nn = [], cc = [], get = (x,y,z) => x<0||y<0||z<0||x>7||y>7||z>7 ? "." : m.v[at(x,y,z)];
    const F = [[1,0,0,[[1,0,1],[1,0,0],[1,1,0],[1,1,1]]],[-1,0,0,[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]],[0,1,0,[[0,1,1],[1,1,1],[1,1,0],[0,1,0]]],[0,-1,0,[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]],[0,0,1,[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]],[0,0,-1,[[1,0,0],[0,0,0],[0,1,0],[1,1,0]]]];
    for (let z=0;z<8;z++) for (let y=0;y<8;y++) for (let x=0;x<8;x++) { const q = get(x,y,z); if (q === ".") continue; tc.set(PAL[CH.indexOf(q)]); const wz = 7-z;   // まえ（z=0）が すすむ むき
      for (const [dx,dy,dz,k] of F) { if (get(x+dx, y+dy, z-dz) !== ".") continue; for (const i of [0,1,2,0,2,3]) { p.push((x+k[i][0]-4)*UNIT, (y+k[i][1])*UNIT, (wz+k[i][2]-4)*UNIT); nn.push(dx,dy,dz); cc.push(tc.r,tc.g,tc.b); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(cc, 3)); geos.set(m.id, { v:m.v, g }); return g; }
  const topOf = m => { for (let y=7;y>=0;y--) for (let z=0;z<8;z++) for (let x=0;x<8;x++) if (m.v[at(x,y,z)] !== ".") return (y+1)*UNIT*m.size; return 0; };
  function spawn(e) { const m = byId(e.m); if (!m) return; const g = new THREE.Group(), q = new THREE.Mesh(geoOf(m), mat); q.castShadow = true; q.scale.setScalar(m.size); g.add(q);
    const lb = c.labelSprite(m.n); lb.position.y = topOf(m) + .45; g.add(lb); scene.add(g); objs.push({ e, m, g, q, lb, x:e.x, z:e.z, y:0, r:e.r||0, t:Math.random()*6, cd:1.5, near:true, tx:e.x, tz:e.z }); }
  function clearObjs() { offRide(true); for (const o of objs) scene.remove(o.g); objs = []; }
  function rebuild() { clearObjs(); if (live() && c.running()) for (const e of puts()) spawn(e); }
  function put(m) { if (!mine()) return c.toast("🧩 MODは じぶんの せかいで だせるよ"); if (S().nomod) return c.toast("🚫 いまは MODなし だよ"); if (c.inside()) return c.toast("🧩 おうちの そとで だしてね"); if (m.v === EMPTY) return c.toast("🧩 まだ からっぽ！ ブロックを ぬってね");
    if (puts().length >= MAX_PUT) return c.toast(`🧩 せかいに だせるのは ${MAX_PUT}こまで。どれか しまってね`);
    const d = 2.2 + m.size*.9, e = { m:m.id, x:P.x + Math.sin(P.face)*d, z:P.z + Math.cos(P.face)*d, r:P.face + Math.PI }; puts().push(e); spawn(e); c.save(); c.closeMenu(); c.bits(e.x, c.groundAt(e.x, e.z) + 1, e.z, 0xffe14a, 14); c.toast(`🧩 「${esc(m.n)}」が せかいに でたよ！`); }
  function takeBack(list) { const s = puts(); for (const o of list) { if (ride === o) offRide(true); scene.remove(o.g); objs.splice(objs.indexOf(o), 1); const i = s.indexOf(o.e); if (i >= 0) s.splice(i, 1); } c.save(); }

  // ---------- のる ----------
  const offB = document.createElement("button"); offB.id = "modOff"; offB.hidden = true; offB.textContent = "🏇 おりる"; offB.style.cssText = "position:fixed;left:50%;" + (innerWidth <= 520 ? "bottom:205px" : "top:12px") + ";transform:translateX(-50%);z-index:40;min-height:46px;padding:8px 20px;font-size:17px;border-radius:999px;pointer-events:auto"; offB.onclick = () => { offRide(); offB.blur(); }; document.body.appendChild(offB);
  function offRide(quiet) { if (!ride) return; const o = ride; ride = null; offB.hidden = true; o.cd = 2; o.near = true; o.x = o.tx = o.e.x = o.x + Math.cos(P.face)*(1 + o.m.size*.8); o.z = o.tz = o.e.z = o.z - Math.sin(P.face)*(1 + o.m.size*.8);   // o.x・o.z は さいごに そとに いた ところ（いえの なかでも だいじょうぶ）
    if (!quiet) { c.toast(`🏇 ${esc(o.m.n)}から おりた`); c.save(); } }
  function touch(o) { const m = o.m; if (m.say) c.toast(`${esc(m.n)}「${esc(m.say)}」`);
    if (m.act === "ride" && !ride && !c.driving()) { ride = o; offB.hidden = false; if (!m.say) c.toast(m.move === "fly" ? `🏇 ${esc(m.n)}に のった！ ジャンプを おしている あいだ そらを とべるよ` : `🏇 ${esc(m.n)}に のった！`); }
    else if (m.act === "jump") { P.vy = 19; P.onGround = false; }
    else if (m.act === "fast") { fastT = 8; c.toast("💨 はやく なった！（8びょう）"); }
    else if (m.act === "big") { bigT = 10; c.toast("🦖 おおきく なった！（10びょう）"); }
    else if (m.act === "heal") { S().hp = c.maxHP(); c.bits(P.x, P.y + 1.4, P.z, 0xff79c0, 14); c.toast("💖 たいりょくが まんたん！"); }
    else if (m.act === "party") for (const k of [5,7,8,11,14]) c.bits(o.g.position.x, o.g.position.y + topOf(m) + .4, o.g.position.z, parseInt(PAL[k].slice(1), 16), 7); }

  // ---------- まいフレーム ----------
  function tick(dt) {
    popTick(dt); AI.tick(dt);
    if (worldOf !== S()) { worldOf = S(); bigT = fastT = 0; rebuild(); } clock += dt; bigT = Math.max(0, bigT - dt); fastT = Math.max(0, fastT - dt); const R = rules(), t = clock;
    const sky = R.sky || (!S()?.nomod && S()?.wmod?.sky); if (sky) { if (sky === "rainbow") tc.setHSL(t*.04 % 1, .8, .6); else tc.set(sky); scene.fog.color.lerp(tc, .6); c.sky.hor.value.lerp(tc, .6); c.sky.top.value.lerp(tc, .6); }
    if (R.trail && !c.inside() && (trailT -= dt) <= 0) { trailT = .16; if (Math.hypot(P.x - (tick.x ?? P.x), P.z - (tick.z ?? P.z)) > .3) c.bits(P.x, P.y + .3, P.z, [0xe5342f,0xff8a1f,0xffd92e,0x7ddb3c,0x2f86ff,0x9a4dff][clock*6 % 6 | 0], 2); tick.x = P.x; tick.z = P.z; }
    if (ride && (c.driving() || c.inside() || P.swim)) offRide(true);
    for (const o of objs) { const m = o.m, s = m.size; o.g.visible = !c.inside(); if (c.inside()) continue; o.t += dt; o.cd -= dt;
      if (o === ride) { o.x = P.x; o.z = P.z; o.g.position.set(P.x, P.y, P.z); o.g.rotation.y = P.face; o.lb.visible = false; if (m.move === "fly" && c.keys.Space && P.y < c.groundAt(P.x, P.z) + 45) { P.vy = Math.min(9, Math.max(P.vy, 0) + 30*dt); P.onGround = false; } c.hero().g.position.y = P.y + topOf(m)*.8; continue; }
      o.lb.visible = true; let hop = 0;
      if (m.move === "spin") o.r += dt*1.8; else if (m.move === "hop") hop = Math.abs(Math.sin(o.t*4))*.7*Math.sqrt(s);
      else if (m.move === "walk" || m.move === "fly") { const dx = o.tx - o.x, dz = o.tz - o.z, d = Math.hypot(dx, dz), v = (m.move === "fly" ? 4 : 1.8)*dt; if (d < .5 || o.t > 9) { o.t = 0; const a = Math.random()*6.283, q = 3 + Math.random()*(m.move === "fly" ? 16 : 8); o.tx = o.e.x + Math.sin(a)*q; o.tz = o.e.z + Math.cos(a)*q; if (m.move === "walk" && c.groundAt(o.tx, o.tz) < .2) { o.tx = o.e.x; o.tz = o.e.z; } } else { o.x += dx/d*Math.min(v, d); o.z += dz/d*Math.min(v, d); o.r = Math.atan2(dx, dz); hop = m.move === "walk" ? Math.abs(Math.sin(clock*7))*.08*s : 0; } }
      else if (m.move === "follow") { const dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz), keep = 1.8 + s*.9; if (d > 40) { o.x = P.x - Math.sin(P.face)*keep; o.z = P.z - Math.cos(P.face)*keep; } else if (d > keep) { const v = Math.min(d - keep, (4 + d)*dt); o.x += dx/d*v; o.z += dz/d*v; hop = Math.abs(Math.sin(clock*9))*.14*s; } if (d > .3) o.r = Math.atan2(dx, dz); o.e.x = o.x; o.e.z = o.z; }
      const air = m.move === "fly" && m.act !== "ride" ? 3 + s + Math.sin(clock*1.6 + o.e.x)*.6 : m.move === "fly" ? .25 + Math.sin(clock*2)*.15 : 0; o.y = Math.max(c.groundAt(o.x, o.z), -.45) + hop + air; o.g.position.set(o.x, o.y, o.z); o.g.rotation.y = o.r;
      const near = Math.hypot(P.x - o.x, P.z - o.z) < .7 + s*.8 && P.y < o.y - air + topOf(m) + 1; if (near && !o.near && o.cd <= 0 && !ride && !c.driving()) { o.cd = 2; touch(o); } o.near = near && !(m.act === "jump" && P.onGround && o.cd <= 0 && c.keys.Space); }
  }

  // ---------- がめん ----------
  const back = () => c.running() ? c.closeMenu() : c.title();
  const seg = (k, list, v) => `<div style="display:flex;flex-wrap:wrap;gap:6px">${list.map(([a, t]) => `<button data-seg="${k}" data-v="${a}" aria-pressed="${a === v}" style="min-height:42px;${a === v ? "background:#ffd34d;color:#2b1c00;border-color:#fff" : ""}">${t}</button>`).join("")}</div>`;
  function open(t) { if (t) tab = t; const n = mine() && c.running() ? puts().length : 0, tabs = [["make","🧩 もの"],["world","🌍 せかい"],["dig","⛏️ ほる・💥 こわす"],["rule","⚡ ルール"],["code","🎁 コード"]]; let body = "";
    if (tab === "make") body = `<p class="note">ブロックで すきな かたちを つくって、うごきと のうりょくを えらぼう！</p><p style="text-align:center"><button class="big" data-new>➕ あたらしく つくる</button></p>
      <div class="opts">${D.list.map(m => `<div class="opt" style="text-align:center"><canvas data-th="${m.id}" width="130" height="130" style="width:100%;height:auto;max-width:130px"></canvas><b>${esc(m.n)}</b><div style="display:flex;flex-wrap:wrap;gap:4px;justify-content:center;margin-top:6px">${c.running() ? `<button data-put="${m.id}">🌍 だす</button>` : ""}<button data-ed="${m.id}">✏️ なおす</button></div></div>`).join("")}</div>
      ${c.running() ? n ? `<p class="stat">🌍 せかいに でている MOD：<b>${n}</b>こ（${MAX_PUT}こまで）</p><p style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button data-near>📦 いちばん ちかいのを しまう</button><button data-all>📦 ぜんぶ しまう</button></p>` : "" : `<p class="note">つくった MODは、せかいに はいって 🧩 MODボタンから だせるよ</p>`}`;
    else if (tab === "world" && c.running()) { if (!mine()) body = `<p class="stat">🌍 せかいの せっていは じぶんの せかいで つかえるよ</p>`; else { const s = S(), w = cleanWorld({ ...s.wmod, season:s.seasonPick || "auto", en:s.enemies ? Math.max(1, s.wmod?.en ?? 1) : 0 });
      body = `<p class="note">いま いる せかいの せってい。いつでも かえたり もどしたり できるよ</p><h3>🎨 じめんと きの いろ</h3>${seg("th", WTH, w.th)}<h3>🌊 うみの いろ</h3>${seg("sea", WSEA, w.sea)}<h3>☁️ そらの いろ</h3>${seg("sky", SKIES, w.sky)}<h3>🕐 じかん</h3>${seg("time", WTIMES, w.time)}<h3>🍃 きせつ</h3>${seg("season", WSEASON, w.season)}<h3>👾 てき</h3>${seg("en", WEN, w.en)}<h3>⛏️ ほったもの・💥 こわしたもの</h3>${seg("dig", WDIG, w.dig)}
      <p class="note">⛰️ やまの たかさや 🌋かざんなどの「かたち」は、あたらしい せかいを つくる ときに えらべるよ（タイトルの 🧩 MODメーカー → 🌍 せかい）</p>`; } }
    else if (tab === "world") body = `<p class="note">やまや うみ、いろ、じかんを えらんで じぶんだけの せかいを つくろう！</p><p style="text-align:center"><button class="big" data-wnew>➕ せかいMODを つくる</button></p>
      <div class="opts">${D.worlds.map(w => `<div class="opt" style="text-align:center"><canvas data-wth="${w.id}" width="96" height="96" style="width:100%;height:auto;max-width:130px;border-radius:12px"></canvas><b>${esc(w.n)}</b><div style="display:flex;flex-wrap:wrap;gap:4px;justify-content:center;margin-top:6px"><button data-wgo="${w.id}">▶ つかう</button><button data-wed="${w.id}">✏️ なおす</button></div></div>`).join("")}</div>`;
    else if (tab === "dig") body = `<p class="note">ほったもの・こわしたものが なにに かわって でてくるか、じぶんで きめよう！（じぶんの せかいで きくよ）</p>${mine() && c.running() && S().wmod?.dig ? `<p class="stat">🌍 この せかいは「${WDIG.find(q => q[0] === S().wmod.dig)[1]}」に なっているよ。ここで きめた ものを つかうには「🌍 せかい」で「🧩 ほるMODの とおり」を えらんでね</p>` : ""}<p style="text-align:center"><button class="big" data-drand>🎲 ぜんぶ ランダムに する</button></p>${DIGS.map(([k, l, d]) => { const q = digOf(k), i = q && info(q.k); return `<div class="row"><div class="grow"><b>${l}</b><small>${q ? `→ ${i[0]} ${esc(i[1])}${numbered(q.k) ? ` ×${q.n}` : ""}（${DPR.find(p => p[0] === q.p)[1]}）` : `ふつう：${d}`}</small></div><button data-dg="${k}" style="${q ? "background:#ffd34d;color:#2b1c00" : ""}">✏️ かえる</button></div>`; }).join("")}
      <h3>⛏️ ほるMOD</h3>${seg("don", [["1","つかう"],["0","やすむ"]], D.digs.on ? "1" : "0")}<p style="text-align:center;margin-top:12px"><button data-dreset>↩️ ぜんぶ ふつうに もどす</button></p>`;
    else if (tab === "rule") { const r = D.rules; body = `<p class="note">ゲームの ルールを すきなように かえよう！（じぶんの せかいの そとを あるく ときに きくよ）</p>${RULES.map(([k, l, a, b, s]) => `<label class="row"><span class="grow">${l}</span><input type="range" data-r="${k}" min="${a}" max="${b}" step="${s}" value="${r[k]}" style="flex:1.2;min-height:40px"><b data-rb="${k}" style="width:3.6em;text-align:right">×${r[k]}</b></label>`).join("")}
      <h3>🎨 そらの いろ</h3>${seg("sky", SKIES, r.sky)}<h3>✨ あるいた あとに</h3>${seg("trail", [["0","なし"],["1","🌈 にじの キラキラ"]], r.trail ? "1" : "0")}<h3>⚡ ルールMOD</h3>${seg("on", [["1","つかう"],["0","やすむ"]], r.on ? "1" : "0")}<p style="text-align:center;margin-top:12px"><button data-reset>↩️ ふつうに もどす</button></p>`; }
    else body = `<p class="note">MODを コードに して、ともだちに あげられるよ。コードを もらったら 下に はりつけてね</p>${D.list.length + D.worlds.length ? `<h3>📤 コードに する</h3><div style="display:flex;flex-wrap:wrap;gap:6px">${D.list.map(m => `<button data-cp="${m.id}">🧩 ${esc(m.n)}</button>`).join("")}${D.worlds.map(w => `<button data-cp="${w.id}">🌍 ${esc(w.n)}</button>`).join("")}</div>` : `<p class="stat">まだ MODが ないよ。🧩 つくる から つくってね</p>`}
      <textarea data-out readonly hidden rows="3" aria-label="コード" style="width:100%;box-sizing:border-box;margin-top:8px;font-size:12px"></textarea><h3>📥 コードを もらう</h3><textarea data-in rows="3" placeholder="LMOD1:… ／ LWORLD1:…" aria-label="もらった コード" style="width:100%;box-sizing:border-box;font-size:14px"></textarea><p style="text-align:center"><button class="big" data-get>📥 MODを もらう</button></p>`;
    const inG = mine() && c.running(), off = inG && S().nomod, big = (v, t, on) => `<button data-use="${v}" aria-pressed="${on}" style="flex:1;min-height:48px;font-weight:bold;${on ? "background:#ffd34d;color:#2b1c00;border-color:#fff" : ""}">${t}</button>`;
    const sw = inG ? `<div style="display:flex;gap:6px;margin-bottom:10px">${big("1", "🧩 MODあり", !off)}${big("0", "🚫 MODなし", off)}</div>` : "";
    if (off) { c.openMenu(`<h2>🧩 MODメーカー</h2>${sw}<p class="stat">🚫 この せかいは いま <b>MODなし</b>。いつもの ルミテリアで あそべるよ</p><p class="note">つくった MODや だした ものは きえていないよ。「🧩 MODあり」を おすと ぜんぶ もどるよ。<br>せかいMODで つくった 山や 火山の かたちは そのままだよ</p><p style="text-align:center;margin-top:14px"><button data-close>とじる</button></p>`, "mod"); $("[data-close]").onclick = back; useBtns(); return; }
    c.openMenu(`<h2>🧩 MODメーカー</h2>${sw}${AI.html(inG)}<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">${tabs.map(([k, l]) => `<button data-tab="${k}" aria-pressed="${k === tab}" style="flex:1 1 88px;white-space:nowrap;min-height:44px;padding:6px 4px;${k === tab ? "background:#ffd34d;color:#2b1c00" : ""}">${l}</button>`).join("")}</div>${body}<p style="text-align:center;margin-top:14px"><button data-close>とじる</button></p>`, "mod");
    AI.bind($, () => { const y = $(".card")?.scrollTop; open(); const k = $(".card"); if (k) k.scrollTop = y; });
    useBtns(); $("[data-close]").onclick = back; $$("[data-tab]").forEach(b => b.onclick = () => open(b.dataset.tab)); $$("[data-th]").forEach(q => drawIso(q, byId(q.dataset.th).v));
    if (tab === "make") { $("[data-new]").onclick = openTempl; $$("[data-put]").forEach(b => b.onclick = () => put(byId(b.dataset.put))); $$("[data-ed]").forEach(b => b.onclick = () => { sl = 0; edit(byId(b.dataset.ed)); });
      if ($("[data-near]")) { $("[data-near]").onclick = () => { const o = [...objs].sort((a, b) => Math.hypot(a.x-P.x, a.z-P.z) - Math.hypot(b.x-P.x, b.z-P.z))[0]; if (o) { takeBack([o]); c.toast(`📦 「${esc(o.m.n)}」を しまった`); } open(); }; $("[data-all]").onclick = () => { takeBack([...objs]); puts().length = 0; c.save(); open(); }; } }
    if (tab === "rule") { $$("[data-r]").forEach(i => { i.oninput = () => { D.rules[i.dataset.r] = +i.value; $(`[data-rb="${i.dataset.r}"]`).textContent = "×" + i.value; }; i.onchange = store; }); segs((k, v) => { D.rules[k] = k === "sky" ? v : v === "1"; store(); open(); }); $("[data-reset]").onclick = () => { D.rules = { ...RDEF }; store(); open(); }; }
    if (tab === "world" && c.running() && mine()) segs((k, v) => { const s = S(), w = s.wmod = cleanWorld({ ...s.wmod, seed:s.wmod?.seed ?? s.seed, season:s.seasonPick || "auto", en:s.enemies ? Math.max(1, s.wmod?.en ?? 1) : 0 }); w[k] = k === "en" ? +v : v; if (k === "season") s.seasonPick = v === "auto" ? null : v; if (k === "en") s.enemies = w.en > 0; c.save(); c.look(); const y = $(".card").scrollTop; open(); $(".card").scrollTop = y; });
    else if (tab === "world" && !c.running()) { $$("[data-wth]").forEach(q => c.preview(q, D.worlds.find(w => w.id === q.dataset.wth))); $("[data-wnew]").onclick = openWTempl; $$("[data-wed]").forEach(b => b.onclick = () => editW(D.worlds.find(w => w.id === b.dataset.wed))); $$("[data-wgo]").forEach(b => b.onclick = () => c.create(D.worlds.find(w => w.id === b.dataset.wgo))); }
    if (tab === "dig") { $$("[data-dg]").forEach(b => b.onclick = () => editDig(b.dataset.dg)); segs((k, v) => { D.digs.on = v === "1"; store(); open(); }); $("[data-drand]").onclick = () => { D.digs = { on:true, map:Object.fromEntries(DIGS.map(d => [d[0], { k:"@rand", n:1, p:1 }])) }; store(); open(); c.toast("🎲 ぜんぶ ランダムに なった！ なにが でるかな？"); }; $("[data-dreset]").onclick = () => { D.digs = { on:true, map:{} }; store(); open(); }; }
    if (tab === "code") { $$("[data-cp]").forEach(b => b.onclick = async () => { const o = $("[data-out]"); o.hidden = false; { const w = D.worlds.find(q => q.id === b.dataset.cp); o.value = w ? toWCode(w) : toCode(byId(b.dataset.cp)); } o.focus(); o.select(); try { await navigator.clipboard.writeText(o.value); c.toast("📋 コードを コピーしたよ！ ともだちに おくってね"); } catch (e) { c.toast("📋 コードを ながおしして コピーしてね"); } });
      $("[data-get]").onclick = () => { const w = fromWCode($("[data-in]").value); if (w) { if (D.worlds.length >= MAX_MOD) return c.toast(`🌍 せかいMODは ${MAX_MOD}こまで。どれか けしてね`); D.worlds.unshift(w); store(); c.toast(`🎁 せかいMOD「${esc(w.n)}」を もらった！${c.running() ? " タイトルの 🧩 MODメーカーから つかえるよ" : ""}`); return c.running() ? open("code") : open("world"); }
        const m = fromCode($("[data-in]").value); if (!m) return c.toast("😢 コードが ちがうみたい。ぜんぶ コピーできているか みてね"); if (D.list.length >= MAX_MOD) return c.toast(`🧩 MODは ${MAX_MOD}こまで。どれか けしてね`); m.id = uid(); D.list.unshift(m); store(); c.toast(`🎁 「${esc(m.n)}」を もらった！`); open("make"); }; }
  }
  const segs = f => $$("[data-seg]").forEach(b => b.onclick = () => f(b.dataset.seg, b.dataset.v));
  function openTempl() { if (D.list.length >= MAX_MOD) return c.toast(`🧩 MODは ${MAX_MOD}こまで。どれか けしてね`);
    c.openMenu(`<h2>➕ なにから つくる？</h2><p class="note">おてほんを えらんで、いろや かたちを かえても いいよ</p><div class="opts">${TEMPL.map((t, i) => `<button class="opt" data-t="${i}" style="text-align:center"><canvas width="130" height="130" style="width:100%;height:auto;max-width:130px"></canvas><b>${t[0]}</b></button>`).join("")}</div><p style="text-align:center;margin-top:12px"><button data-bk>もどる</button></p>`, "mod");
    $("[data-bk]").onclick = () => open("make"); $$("[data-t]").forEach(b => { const t = TEMPL[b.dataset.t]; drawIso(b.querySelector("canvas"), t[2]); b.onclick = () => { const m = cleanMod({ n:t[1], v:t[2], size:1, move:t[3], act:t[4], say:"" }); D.list.unshift(m); store(); sl = 0; edit(m); }; }); }
  function edit(m) { let undo = [];
    c.openMenu(`<h2>✏️ MODを つくる</h2><input type="text" data-nm maxlength="12" value="${esc(m.n)}" aria-label="なまえ" placeholder="なまえ">
      <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:10px"><div style="flex:1 1 240px;max-width:300px"><canvas data-grid width="320" height="320" style="width:100%;height:auto;touch-action:none;border-radius:10px;cursor:crosshair;display:block" aria-label="ぬる ところ"></canvas>
        <div style="display:flex;gap:6px;align-items:center;margin-top:6px"><button data-sl="-1" aria-label="まえの だん">◀</button><b data-sn style="flex:1;text-align:center;font-size:14px"></b><button data-sl="1" aria-label="うしろの だん">▶</button></div></div>
        <div style="flex:1 1 180px;max-width:240px;text-align:center"><canvas data-iso width="240" height="240" style="width:100%;height:auto"></canvas><button data-rot>🔄 まわして みる</button></div></div>
      <div data-pal style="display:grid;grid-template-columns:repeat(8,1fr);gap:5px;margin-top:10px">${PAL.map((q, i) => `<button data-c="${i}" aria-label="いろ ${i+1}" style="background:${q};height:38px;padding:0;border-radius:9px"></button>`).join("")}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px"><button data-er>🧽 けしゴム</button><button data-mi>🦋 さゆう おなじ</button><button data-un>↩️ もどす</button><button data-th>🧊 おくまで おなじに</button><button data-cl>🗑️ この だんを けす</button></div>
      <h3>📏 おおきさ</h3>${seg("size", SIZES, m.size)}<h3>🏃 うごき</h3>${seg("move", MOVES, m.move)}<h3>✨ さわると…</h3>${seg("act", ACTS, m.act)}
      <h3>💬 さわると しゃべる ことば</h3><input type="text" data-say maxlength="30" value="${esc(m.say)}" aria-label="しゃべる ことば" placeholder="（なくても いいよ）">
      <p style="text-align:center;margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;justify-content:center">${c.running() ? `<button class="big" data-go>🌍 せかいに だす</button>` : ""}<button class="big" data-ok>✅ できた</button><button data-del>🗑️ この MODを けす</button></p><p class="note" style="text-align:center">つくった ものは じどうで ほぞん されるよ</p>`, "mod");
    const cv = $("[data-grid]"), g = cv.getContext("2d"), iso = $("[data-iso]"), Q = 40;
    const paint = () => { g.fillStyle = "#14121f"; g.fillRect(0, 0, 320, 320); for (let y=0;y<8;y++) for (let x=0;x<8;x++) { const px = x*Q, py = (7-y)*Q, q = m.v[at(x,y,sl)]; if (q !== ".") { g.fillStyle = PAL[CH.indexOf(q)]; g.fillRect(px, py, Q, Q); } else { let b = null; for (const z of [sl+1, sl-1]) if (!b && z >= 0 && z < 8 && m.v[at(x,y,z)] !== ".") b = m.v[at(x,y,z)]; if (b) { g.globalAlpha = .22; g.fillStyle = PAL[CH.indexOf(b)]; g.fillRect(px, py, Q, Q); g.globalAlpha = 1; } } g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 1; g.strokeRect(px + .5, py + .5, Q - 1, Q - 1); }
      drawIso(iso, m.v, rot); $("[data-sn]").textContent = `${sl === 0 ? "いちばん まえ" : sl === 7 ? "いちばん うしろ" : "まえから " + (sl+1)}（${sl+1}／8）`; $$("[data-c]").forEach(b => { const on = +b.dataset.c === col && !erase; b.style.outline = on ? "4px solid #ffd34d" : ""; b.setAttribute("aria-pressed", on); }); for (const [k, on] of [["er", erase], ["mi", mirror]]) { const b = $(`[data-${k}]`); b.style.background = on ? "#ffd34d" : ""; b.style.color = on ? "#2b1c00" : ""; b.setAttribute("aria-pressed", on); } };
    const keep = () => { undo.push(m.v); if (undo.length > 40) undo.shift(); }, setV = v => { m.v = v; paint(); }, done = () => { store(); refresh(m); };
    let down = false; const dot = e => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left)/r.width*8), y = 7 - Math.floor((e.clientY - r.top)/r.height*8); if (x<0||y<0||x>7||y>7) return; const a = m.v.split(""), k = erase ? "." : CH[col]; a[at(x,y,sl)] = k; if (mirror) a[at(7-x,y,sl)] = k; const v = a.join(""); if (v !== m.v) setV(v); };
    cv.onpointerdown = e => { e.preventDefault(); keep(); down = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} dot(e); }; cv.onpointermove = e => down && dot(e); cv.onpointerup = cv.onpointercancel = () => { if (down) { down = false; done(); } };
    $$("[data-c]").forEach(b => b.onclick = () => { col = +b.dataset.c; erase = false; paint(); }); $("[data-er]").onclick = () => { erase = !erase; paint(); }; $("[data-mi]").onclick = () => { mirror = !mirror; paint(); }; $("[data-rot]").onclick = () => { rot = (rot+1) % 4; paint(); };
    $$("[data-sl]").forEach(b => b.onclick = () => { sl = Math.max(0, Math.min(7, sl + +b.dataset.sl)); paint(); }); $("[data-un]").onclick = () => { if (undo.length) { setV(undo.pop()); done(); } };
    $("[data-th]").onclick = () => { keep(); const f = m.v.slice(sl*64, sl*64+64); setV(m.v.slice(0, sl*64) + f.repeat(8-sl)); done(); }; $("[data-cl]").onclick = () => { keep(); setV(m.v.slice(0, sl*64) + ".".repeat(64) + m.v.slice(sl*64+64)); done(); };
    $("[data-nm]").onchange = e => { m.n = text(e.target.value, 12, "じぶんの MOD"); done(); }; $("[data-say]").onchange = e => { m.say = text(e.target.value, 30, ""); done(); };
    segs((k, v) => { m[k] = k === "size" ? +v : v; done(); $$(`[data-seg="${k}"]`).forEach(b => { const on = b.dataset.v === v; b.setAttribute("aria-pressed", on); b.style.background = on ? "#ffd34d" : ""; b.style.color = on ? "#2b1c00" : ""; b.style.borderColor = on ? "#fff" : ""; }); });
    if ($("[data-go]")) $("[data-go]").onclick = () => put(m); $("[data-ok]").onclick = () => open("make"); let sure = false; $("[data-del]").onclick = e => { if (!sure) { sure = true; e.target.textContent = "⚠️ ほんとうに けす？"; return; } takeAll(m); gone.add(m.id); D.list = D.list.filter(q => q !== m); store(); open("make"); }; paint(); }
  // ---------- ⛏️ ほるMOD ----------
  const has = k => Object.prototype.hasOwnProperty.call(c.ITEMS, k), info = k => { const s = DSP.find(q => q[0] === k); return s ? [s[1], s[2]] : c.ITEMS[k]; }, numbered = k => k[0] !== "@" || k === "@coin" || k === "@rand";
  const loose = Object.keys(c.ITEMS).filter(k => !/たてもの/.test(c.ITEMS[k][1]));   // 🎲 まいかい ちがう ものが でる
  const roll = () => { const u = Math.random(); return u < .08 ? "@coin" : u < .13 ? "@animal" : u < .16 && D.list.some(m => m.v !== EMPTY) ? "@mod" : u < .18 ? "@party" : loose[Math.random()*loose.length | 0]; };
  const digOf = k => { const q = D.digs.map[k]; return q && (q.k[0] === "@" ? DSP.some(s => s[0] === q.k) : has(q.k)) ? q : null; };
  // ✨ ほったもの・こわしたものが、ポンッと べつの ものに かわって とびでる
  const pops = [];
  function pop(a, b, x, y, z) { if (pops.length >= 24) { const o = pops.shift(); scene.remove(o.a, o.b); } const A = c.emojiSprite(a, 1.3), B = c.emojiSprite(b, 1.3); B.visible = false; A.position.set(x, y + .6, z); B.position.set(x, y + .6, z); scene.add(A, B); pops.push({ a:A, b:B, x, y:y + .6, z, t:0 }); }
  function popTick(dt) { for (let i = pops.length; i--;) { const o = pops[i]; o.t += dt; const t = o.t;
    if (t > 2.2 || c.inside()) { scene.remove(o.a, o.b); o.a.material.dispose(); o.b.material.dispose(); pops.splice(i, 1); continue; }
    if (t < .45) { const s = 1.3*(1 + Math.sin(t*40)*.12); o.a.scale.set(s, s, 1); o.a.position.y = o.y + t*1.2; continue; }
    if (!o.b.visible) { o.b.visible = true; o.a.visible = false; c.bits(o.x, o.y + .6, o.z, 0xffe14a, 10); }
    const u = t - .45, s = Math.min(1, u*5)*1.7*(1 + Math.max(0, .35 - u)*.8); o.b.scale.set(s, s, 1); o.b.position.y = o.y + .55 + Math.sin(Math.min(1, u/.7)*Math.PI*.5)*1.5; o.b.material.opacity = Math.min(1, (2.2 - t)*2.5); } }
  function loot(src, x, z, pre = "", icon = "") { if (!live()) return false; const wd = S().wmod?.dig || ""; if (wd === "off" || (!wd && !D.digs.on)) return false; let q = wd === "rand" ? { k:"@rand", n:1, p:1 } : digOf(src); if (!q) return false; if (Math.random() >= q.p) return true; if (q.k === "@rand") q = { ...q, k:roll() }; const y = c.groundAt(x, z) + .8;
    const from = icon || DIGS.find(d => d[0] === src)[1].split(" ")[0]; let to = info(q.k)[0]; pre += `${from} ➡️ `;
    const coin = n => { c.addCoins(n); c.toast(`${pre}🪙 コイン +${c.yen(n)}`); };
    if (q.k === "@none") { pop(from, to, x, y, z); return true; }
    if (q.k === "@coin") coin(q.n*10);
    else if (q.k === "@party") for (const k of [5,7,8,11,14]) c.bits(x, y, z, parseInt(PAL[k].slice(1), 16), 7);
    else if (q.k === "@animal") { const a = c.popAnimal(x, z); if (a) { to = a.icon; c.toast(`${pre}${a.icon} ${a.name}が でてきた！`); } else coin(10); }
    else if (q.k === "@mod") { const L = D.list.filter(m => m.v !== EMPTY); if (L.length && puts().length < MAX_PUT) { const m = L[Math.random()*L.length | 0], e = { m:m.id, x, z, r:P.face + Math.PI }; puts().push(e); spawn(e); c.toast(`${pre}🧩 「${esc(m.n)}」が でてきた！`); } else coin(10); }
    else c.gain(q.k, q.n, pre);
    pop(from, to, x, y, z); return true; }
  function editDig(k) { const src = DIGS.find(d => d[0] === k), q = { ...(digOf(k) || { k:"", n:1, p:1 }) }, L = Object.entries(c.ITEMS).filter(([, v]) => !/たてもの/.test(v[1]));
    const cell = (id, ic, n) => `<button class="opt${q.k === id ? " sel" : ""}" data-it="${id}" style="text-align:center;padding:8px 4px"><span class="ic" style="font-size:26px">${ic}</span><small>${esc(n)}</small></button>`, grid = 'class="opts" style="grid-template-columns:repeat(auto-fill,minmax(82px,1fr))"';
    c.openMenu(`<h2>⛏️ ${src[1]}が…</h2><h3>🎲 どのくらい でる？</h3>${seg("p", DPR, q.p)}<h3>🔢 いくつ でる？</h3>${seg("n", DNUM, q.n)}<p class="note">コインは この かずの 10ばい でるよ。🐾・🧩・🎉は いつも 1つ</p><h3>✨ なにに かわる？</h3><div ${grid}>${cell("", "↩️", "ふつう")}${DSP.map(s => cell(...s)).join("")}</div><h3>🎒 もちもの</h3><div ${grid}>${L.map(([id, v]) => cell(id, v[0], v[1])).join("")}</div><p style="text-align:center;position:sticky;bottom:-20px;background:var(--panel);padding:10px 0;margin-bottom:0"><button class="big" data-ok>✅ きめた</button></p>`, "mod");
    const put = () => { if (q.k) D.digs.map[k] = { ...q }; else delete D.digs.map[k]; store(); };
    segs((g, v) => { q[g] = +v; mark(g, v); put(); }); $$("[data-it]").forEach(b => b.onclick = () => { q.k = b.dataset.it; $$("[data-it]").forEach(x => x.classList.toggle("sel", x === b)); put(); }); $("[data-ok]").onclick = () => open("dig"); }
  const newSeed = () => Math.random()*1e9 | 0;
  function openWTempl() { if (D.worlds.length >= MAX_MOD) return c.toast(`🌍 せかいMODは ${MAX_MOD}こまで。どれか けしてね`); const L = [["🌳","ふつう","いつもの ルミテリア", {}], ...WPRESETS], sd = newSeed();
    c.openMenu(`<h2>🌍 どんな せかいに する？</h2><p class="note">おてほんを えらんで、あとから なんでも かえられるよ</p><div class="opts">${L.map((q, i) => `<button class="opt" data-w="${i}" style="text-align:center"><canvas width="96" height="96" style="width:100%;height:auto;max-width:120px;border-radius:12px"></canvas><b>${q[0]} ${q[1]}</b><small>${q[2]}</small></button>`).join("")}</div><p style="text-align:center;margin-top:12px"><button data-bk>もどる</button></p>`, "mod");
    $("[data-bk]").onclick = () => open("world"); $$("[data-w]").forEach(b => { const q = L[b.dataset.w], w = cleanWorld({ ...q[3], n:q[1], seed:sd, id:uid() }); c.preview(b.querySelector("canvas"), w); b.onclick = () => { D.worlds.unshift(w); store(); editW(w); }; }); }
  function editW(w) {
    const sw = (k, a, b) => seg(k, [["0", a],["1", b]], w[k] ? "1" : "0");
    c.openMenu(`<h2>🌍 せかいMODを つくる</h2><input type="text" data-nm maxlength="12" value="${esc(w.n)}" aria-label="せかいMODの なまえ"><p style="text-align:center;margin:10px 0 0"><canvas data-map width="288" height="288" style="width:100%;height:auto;max-width:288px;border-radius:14px;margin:0 auto 8px" aria-label="うえから みた ちず"></canvas><br><button data-dice>🎲 べつの かたちに する</button></p>
      <h3>⛰️ かたち</h3>${WSL.map(([k, l, a, b, s]) => `<label class="row"><span class="grow">${l}</span><input type="range" data-r="${k}" min="${a}" max="${b}" step="${s}" value="${w[k]}" style="flex:1.2;min-height:40px"><b data-rb="${k}" style="width:3.6em;text-align:right">×${w[k]}</b></label>`).join("")}
      <h3>🌋 かざん</h3>${sw("volc", "なし", "🌋 あり")}<h3>🧱 じめん</h3>${sw("step", "なめらか", "🧱 だんだん")}<h3>🎨 じめんと きの いろ</h3>${seg("th", WTH, w.th)}<h3>🌊 うみの いろ</h3>${seg("sea", WSEA, w.sea)}<h3>☁️ そらの いろ</h3>${seg("sky", SKIES, w.sky)}<h3>🕐 じかん</h3>${seg("time", WTIMES, w.time)}<h3>🍃 きせつ</h3>${seg("season", WSEASON, w.season)}<h3>👾 てき</h3>${seg("en", WEN, w.en)}<h3>⛏️ ほったもの・💥 こわしたもの</h3>${seg("dig", WDIG, w.dig)}
      <p style="text-align:center;margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button class="big" data-go>▶ この せかいを つくる</button><button class="big" data-ok>✅ できた</button><button data-del>🗑️ この せかいMODを けす</button></p><p class="note" style="text-align:center">じどうで ほぞん されるよ。いろ・じかん・てきは、せかいに はいってからも かえられるよ</p>`, "mod");
    const map = () => c.preview($("[data-map]"), w); map(); $("[data-nm]").onchange = e => { w.n = text(e.target.value, 12, "じぶんの せかい"); store(); }; $("[data-dice]").onclick = () => { w.seed = newSeed(); store(); map(); };
    $$("[data-r]").forEach(i => { i.oninput = () => { w[i.dataset.r] = +i.value; $(`[data-rb="${i.dataset.r}"]`).textContent = "×" + i.value; }; i.onchange = () => { store(); map(); }; });
    segs((k, v) => { w[k] = k === "volc" || k === "step" ? v === "1" : k === "en" ? +v : v; store(); map(); mark(k, v); });
    $("[data-go]").onclick = () => c.create(w); $("[data-ok]").onclick = () => open("world"); let sure = false; $("[data-del]").onclick = e => { if (!sure) { sure = true; e.target.textContent = "⚠️ ほんとうに けす？"; return; } gone.add(w.id); D.worlds = D.worlds.filter(q => q !== w); store(); open("world"); }; }
  const useBtns = () => $$("[data-use]").forEach(b => b.onclick = () => { const no = b.dataset.use === "0", s = S(); if (!!s.nomod === no) return; if (no) { offRide(true); s.nomod = true; } else delete s.nomod; bigT = fastT = 0; rebuild(); c.look(); c.save(); open(); c.toast(no ? "🚫 MODなしに したよ" : "🧩 MODありに したよ"); });
  const mark = (k, v) => $$(`[data-seg="${k}"]`).forEach(b => { const on = b.dataset.v === v; b.setAttribute("aria-pressed", on); b.style.background = on ? "#ffd34d" : ""; b.style.color = on ? "#2b1c00" : ""; b.style.borderColor = on ? "#fff" : ""; });
  function takeAll(m) { if (mine() && c.running()) { takeBack(objs.filter(o => o.m === m)); S().mods = puts().filter(e => e.m !== m.id); c.save(); } geos.get(m.id)?.g.dispose(); geos.delete(m.id); }
  function refresh(m) { const l = objs.filter(o => o.m === m); if (l.includes(ride)) offRide(true); for (const o of l) { scene.remove(o.g); objs.splice(objs.indexOf(o), 1); spawn(o.e); } }

  // ✨ AIに たのむ（MODメーカーを ひらかなくても ゲームから すぐ つかえる）
  function openAi() { const inG = mine() && c.running();
    c.openMenu(`<h2>✨ AIに たのむ</h2><p class="note">「こういうのが ほしいな」を かいて <b>✨ やる</b> を おすと、AIが あなたの ゲームに きのうを ふやしてくれるよ</p>${AI.html(inG)}<p style="text-align:center;margin-top:14px"><button data-close>とじる</button></p>`, "mod");
    AI.bind($, () => { const y = $(".card")?.scrollTop; openAi(); const k = $(".card"); if (k) k.scrollTop = y; }); $("[data-close]").onclick = back; }
  return { open, openAi, tick, put, loot, toCode, fromCode, get D() { return D; }, get objs() { return objs; }, get ride() { return ride; }, offRide,
    spd:() => rules().spd * (fastT > 0 ? 2 : 1) * (ride ? 1.9 : 1) * AI.spd(), jump:() => rules().jump * AI.jump(), grav:() => rules().grav * (ride?.m.move === "fly" ? .3 : 1) * AI.grav(), size:() => rules().size * (bigT > 0 ? 2.2 : 1) * AI.size(), AI };
}
