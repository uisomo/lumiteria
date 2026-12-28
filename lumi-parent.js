// ルミテリア：👪 おやの せってい（world.html・survivor.html・rpg.html で きょうつう。この たんまつに しまう）
// - 1にちに あそべる じかん・よるの おしまい・べんきょうの せっていの ロック。パスワード（4けたの すうじ）が ないと ひらかない
// - じかんが きたら ゲームを とめて「おしまい」の がめんを だす。lumi-settings.js の あと、lumi-study.js の まえに よみこむ
(() => {
  if (new URLSearchParams(location.search).has("embed")) return;
  const KEY = "lumi-parent", TKEY = "lumi-playtime", DEF = { salt:"", pin:"", rec:"", wd:0, we:0, bed:0, wake:6, lockStudy:false, until:0, miss:0, wait:0 };
  const read = (k, d) => { try { return Object.assign({}, d, JSON.parse(localStorage.getItem(k))); } catch (e) { return { ...d }; } };
  const cfg = () => read(KEY, DEF), put = o => { const c = Object.assign(cfg(), o); try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} return c; };
  const dayOf = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const time = () => { const t = read(TKEY, { day:"", sec:0 }); return t.day === dayOf() ? t : { day:dayOf(), sec:0 }; };
  const putTime = t => { try { localStorage.setItem(TKEY, JSON.stringify(t)); } catch (e) {} };
  // パスワードは そのままの すうじでは しまわない
  const hash = (s, salt) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let k = 0; k < 3000; k++) { const q = salt + s + (k & 7); for (let i = 0; i < q.length; i++) { const c = q.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a ^= b >>> 13; b ^= a >>> 16; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const rnd = n => { const u = crypto.getRandomValues(new Uint32Array(n)); return [...u].map(x => x % 10).join(""); };
  const limitMin = c => [0, 6].includes(new Date().getDay()) ? c.we : c.wd;
  const min = s => `${Math.floor(s / 60)}ぷん`;

  // ---- あそんで いいか しらべる ----
  function state() {   // left：あと なんびょう（せいげんが ないときは Infinity）
    const c = cfg(), now = new Date(); if (!c.pin) return { left:Infinity };
    if (c.until > Date.now()) return { left:(c.until - Date.now()) / 1000 };
    let left = Infinity, why = ""; const lim = limitMin(c);
    if (lim) { left = lim * 60 - time().sec; why = "time"; }
    if (c.bed) { const h = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600, b = h >= c.bed || h < c.wake ? 0 : (c.bed - h) * 3600; if (b < left) { left = b; why = "bed"; } }
    return { left, why };
  }
  // ---- ゲームを とめる（requestAnimationFrame を あずかって おく） ----
  const raf = window.requestAnimationFrame.bind(window), held = []; let blocked = false, ui = null, over = null;
  window.requestAnimationFrame = cb => raf(t => { if (blocked) held.push(cb); else cb(t); });
  function block(why) {
    if (blocked) return; try { dispatchEvent(new Event("beforeunload")); } catch (e) {}   // いまの ぼうけんを セーブ
    blocked = true; over = shell(`<div class="big">${why === "bed" ? "🌙" : "⏰"}</div><h2>${why === "bed" ? "もう ねる じかんだよ" : "きょうは おしまい！"}</h2>
      <p>${why === "bed" ? "ゆっくり やすんで、また あした あそぼうね。" : `きょうは ${min(time().sec)} あそんだよ。<br>また あした あそぼうね！`}</p><p class="s">💾 ゲームは そのまま とまっているよ</p><button data-ext>👪 おうちの ひと：じかんを のばす</button>`);
    over.querySelector("[data-ext]").onclick = () => guard(extend);
  }
  function unblock() { if (!blocked) return; blocked = false; over?.remove(); over = null; for (const cb of held.splice(0)) raf(cb); }
  let last = performance.now(), told = 99;
  function tick() {
    const now = performance.now(), dt = Math.min(6, (now - last) / 1000); last = now;
    if (!document.hidden && !blocked && !ui && !document.getElementById("studyGate")) { const t = time(); t.sec += dt; putTime(t); }
    const s = state(); if (s.left <= 0) return block(s.why); unblock();
    const m = s.left <= 60 ? 1 : s.left <= 300 ? 5 : 99; if (m < told) note(`⏰ あと ${m}ぷんで おしまいだよ`); told = m;
  }
  function note(t) { const d = document.createElement("div"); d.setAttribute("role", "status"); d.textContent = t; d.style.cssText = "position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:2147483600;pointer-events:none;background:#ffd34d;color:#2b1c00;font:900 20px 'Hiragino Maru Gothic ProN',sans-serif;padding:12px 22px;border-radius:18px;border:3px solid #fff;white-space:nowrap"; (document.body || document.documentElement).append(d); setTimeout(() => d.remove(), 6000); }

  // ---- がめん ----
  const CSS = `.lumiPar { position:fixed; inset:0; z-index:2147483647; display:flex; padding:14px; overflow:auto; background:radial-gradient(circle at 50% 15%,#24506b,#081522 75%); color:#fff; font-family:"Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif; touch-action:manipulation; text-align:center; user-select:none; -webkit-user-select:none; }
    .lumiPar .in { margin:auto; width:100%; max-width:480px; box-sizing:border-box; background:#17384d; border:3px solid #8fd6e8; border-radius:22px; padding:20px; }
    .lumiPar h2 { margin:0 0 8px; font-size:24px; } .lumiPar h3 { margin:18px 0 6px; font-size:16px; color:#ffe27a; text-align:left; } .lumiPar p { margin:8px 0; line-height:1.7; font-size:15px; } .lumiPar .s { font-size:13px; opacity:.85; } .lumiPar .big { font-size:64px; }
    .lumiPar .note { background:#ffd34d; color:#2b1c00; font-weight:900; border-radius:14px; padding:10px; font-size:17px; }
    .lumiPar button { min-height:48px; padding:8px 14px; font:bold 16px inherit; font-family:inherit; color:#fff; background:#2b617f; border:2px solid #6fb4cc; border-radius:14px; cursor:pointer; } .lumiPar button[aria-pressed=true] { background:#ffd34d; border-color:#fff; color:#2b1c00; } .lumiPar button:focus-visible { outline:3px solid #fff; }
    .lumiPar .p { display:flex; flex-wrap:wrap; gap:8px; } .lumiPar .p button { flex:1 1 auto; white-space:nowrap; } .lumiPar .go { width:100%; margin-top:14px; background:#2fae70; border-color:#a6f0c8; }
    .lumiPar .dots { font-size:34px; letter-spacing:.3em; text-indent:.3em; min-height:48px; } .lumiPar .pad { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; max-width:300px; margin:10px auto; } .lumiPar .pad button { min-height:58px; font-size:24px; } .lumiPar .err { color:#ffb3b3; min-height:24px; font-weight:bold; } .lumiPar .code { font-size:32px; font-weight:900; letter-spacing:.12em; color:#ffe27a; user-select:text; -webkit-user-select:text; }`;
  function shell(html) {
    const o = document.createElement("div"); o.className = "lumiPar"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "おやの せってい"); o.innerHTML = `<style>${CSS}</style><div class="in">${html}</div>`;
    for (const t of ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "touchend", "mousedown", "mouseup", "click", "wheel", "contextmenu"]) o.addEventListener(t, e => e.stopPropagation());
    document.documentElement.append(o); return o;
  }
  let onDigit = null;   // キーボードでも すうじを うてる。うしろの ゲームには とどけない
  for (const t of ["keydown", "keyup", "keypress"]) window.addEventListener(t, e => { if (!ui && !blocked) return; if (["Tab", "Enter", " "].includes(e.key) && !/^\d$/.test(e.key)) { e.stopImmediatePropagation(); return; }
    e.stopImmediatePropagation(); if (t !== "keydown") return; if (/^\d$/.test(e.key)) onDigit?.(e.key); else if (e.key === "Backspace") onDigit?.("←"); else if (e.key === "Escape" && ui) close(); }, true);
  const show = html => { ui?.remove(); onDigit = null; ui = shell(html); return ui; };
  const close = () => { ui?.remove(); ui = null; onDigit = null; last = performance.now(); tick(); };
  const HEAD = `<h2>👪 おやの せってい</h2><p class="note">🏠 おうちの ひとと いっしょに やってね</p>`;
  function pad(title, len, done, extra = "") {
    let v = ""; const o = show(`${HEAD}<p>${title}</p><div class="dots" aria-live="polite"></div><div class="err"></div><div class="pad">${[1,2,3,4,5,6,7,8,9,"←",0,"✕"].map(k => `<button data-k="${k}" ${k === "←" ? 'aria-label="けす"' : k === "✕" ? 'aria-label="やめる"' : ""}>${k}</button>`).join("")}</div>${extra}`);
    const err = o.querySelector(".err"), draw = () => { o.querySelector(".dots").textContent = "●".repeat(v.length) + "○".repeat(len - v.length); }; draw();
    onDigit = k => { if (k === "✕") return close(); if (k === "←") v = v.slice(0, -1); else if (v.length < len) v += k; draw(); if (v.length === len) { const x = v; v = ""; setTimeout(() => { if (ui !== o) return; const m = done(x); if (m && ui === o) { err.textContent = m; draw(); } }, 120); } };
    o.querySelectorAll("[data-k]").forEach(b => b.onclick = () => onDigit?.(b.dataset.k)); return o;
  }
  function tryCode(v, k) {   // 5かい まちがえると 1ぷん まつ
    const c = cfg(); if (c.wait > Date.now()) return `⏳ あと ${Math.ceil((c.wait - Date.now()) / 1000)}びょう まってね`;
    if (hash(v, c.salt) === c[k]) { put({ miss:0, wait:0 }); return ""; }
    const m = c.miss + 1; put(m >= 5 ? { miss:0, wait:Date.now() + 60000 } : { miss:m }); return m >= 5 ? "🔒 5かい まちがえたので 1ぷん まってね" : "❌ パスワードが ちがうよ";
  }
  function guard(ok) {   // パスワードを きいてから ok を よぶ
    if (!cfg().pin) return ok();
    const o = pad("🔑 パスワード（4けた）を いれてね", 4, v => { const e = tryCode(v, "pin"); if (e) return e; ok(); }, `<button data-f>パスワードを わすれた</button>`);
    o.querySelector("[data-f]").onclick = () => pad("🆘 パスワードを つくった ときの「ふっかつ コード」（8けた）を いれてね", 8, v => { const e = tryCode(v, "rec"); if (e) return e.replace("パスワード", "コード"); newPin(); });
  }
  function newPin() {
    pad("🔑 あたらしい パスワード（4けたの すうじ）を きめてね", 4, a => { pad("🔁 たしかめ：もういちど おなじ パスワードを いれてね", 4, b => {
      if (a !== b) { newPin(); ui.querySelector(".err").textContent = "❌ ちがったので、もういちど きめてね"; return; }
      const salt = rnd(12), rec = rnd(8); put({ salt, pin:hash(a, salt), rec:hash(rec, salt), miss:0, wait:0 });
      show(`${HEAD}<p>✅ パスワードが できました</p><p>わすれた ときに つかう<b>「ふっかつ コード」</b>です。<br>かみに かいて、こどもに みえない ところに しまってください。</p><p class="code">${rec.slice(0, 4)} ${rec.slice(4)}</p><p class="s">この コードは もう でません</p><button class="go" data-n>かきました</button>`).querySelector("[data-n]").onclick = panel; }); });
  }
  function extend() { const o = show(`${HEAD}<p>いまから どれだけ のばしますか？</p><div class="p">${[15, 30, 60].map(m => `<button data-m="${m}">＋${m}ぷん</button>`).join("")}</div><button class="go" data-s>⚙️ おやの せっていを ひらく</button><p><button data-x>やめる</button></p>`);
    o.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { put({ until:Date.now() + b.dataset.m * 60000 }); told = 99; close(); }); o.querySelector("[data-s]").onclick = panel; o.querySelector("[data-x]").onclick = close; }
  function panel() {
    const c = cfg(), MIN = [[0, "せいげん なし"], [15, "15ぷん"], [30, "30ぷん"], [45, "45ぷん"], [60, "1じかん"], [90, "1じかん30ぷん"], [120, "2じかん"], [180, "3じかん"]];
    const pick = (k, L) => `<div class="p" data-p="${k}">${L.map(([v, t]) => `<button data-v="${v}" aria-pressed="${String(c[k]) === String(v)}">${t}</button>`).join("")}</div>`;
    const o = show(`${HEAD}<p>⏱️ きょう あそんだ じかん：<b>${min(time().sec)}</b>${c.until > Date.now() ? `<br>＋のばした じかん：あと ${Math.ceil((c.until - Date.now()) / 60000)}ぷん` : ""}</p>
      <h3>📅 へいじつ（げつ〜きん）に あそべる じかん</h3>${pick("wd", MIN)}<h3>🎈 どにちに あそべる じかん</h3>${pick("we", MIN)}
      <h3>🌙 よるの おしまい</h3>${pick("bed", [[0, "なし"], [18, "6じ"], [19, "7じ"], [20, "8じ"], [21, "9じ"], [22, "10じ"]])}<h3>☀️ あさ、あそべる ように なる じかん（よるの おしまいを きめた とき）</h3>${pick("wake", [[5, "5じ"], [6, "6じ"], [7, "7じ"], [8, "8じ"]])}
      <h3>📚 べんきょうの もんだいの せってい</h3>${pick("lockStudy", [[false, "こどもも かえられる"], [true, "🔒 パスワードが いる"]])}
      <h3>⏱️ きょうだけ</h3><div class="p"><button data-e>じかんを のばす</button><button data-r>きょうの じかんを 0に もどす</button></div>
      <h3>🔑 パスワード</h3><button data-c>パスワードを かえる</button><p class="s">この たんまつの この ブラウザだけの せっていです。ブラウザの データを けすと、せっていも ゲームの セーブも きえます。</p><button class="go" data-x>とじる</button>`);
    o.querySelectorAll("[data-p]").forEach(p => p.querySelectorAll("button").forEach(b => b.onclick = () => { const v = b.dataset.v; put({ [p.dataset.p]: v === "true" ? true : v === "false" ? false : +v, ...(["wd", "we", "bed", "wake"].includes(p.dataset.p) ? { until:0 } : {}) }); told = 99; p.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); }));
    o.querySelector("[data-e]").onclick = extend; o.querySelector("[data-r]").onclick = () => { putTime({ day:dayOf(), sec:0 }); panel(); }; o.querySelector("[data-c]").onclick = newPin; o.querySelector("[data-x]").onclick = close;
  }
  function open() {
    if (cfg().pin) return guard(panel);
    const o = show(`${HEAD}<p>1にちに あそべる じかんや、よるの おしまいを きめられます。<br>さいしょに、おうちの ひとが パスワードを きめてください。</p><button class="go" data-n>🔑 パスワードを つくる</button><p><button data-x>とじる</button></p>`);
    o.querySelector("[data-n]").onclick = newPin; o.querySelector("[data-x]").onclick = close;
  }
  window.LumiParent = { open, guard:ok => guard(() => { close(); ok(); }), studyLocked:() => !!(cfg().pin && cfg().lockStudy), tick, state };
  tick(); setInterval(tick, 5000); document.addEventListener("visibilitychange", () => { last = performance.now(); if (!document.hidden) tick(); });
})();
