// ルミテリア：⚙️ せってい（world.html・survivor.html で きょうつう。この たんまつに しまう）
(() => {
  const KEY = "lumi-settings", DEF = { vol:80, ring:100, voice:100, study:"day", studyN:10, autoCall:true };
  const load = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY))); } catch (e) { return { ...DEF }; } };
  const get = k => load()[k];
  const set = (k, v) => { const s = load(); s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} dispatchEvent(new CustomEvent("lumi-settings", { detail:k })); };
  const pct = k => Math.max(0, Math.min(100, Number(get(k)) || 0)) / 100;
  // おとの おおきさ（0〜1）。"ring"：でんわの おと　"voice"：つうわの こえ　なし：ゲームの おと
  const vol = k => pct("vol") * (k ? pct(k) : 1);
  let ac = null;
  function beep(k) {
    try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = k === "ring" ? 880 : 660;
      g.gain.setValueAtTime(.3 * vol(k === "ring" ? "ring" : ""), t); g.gain.linearRampToValueAtTime(0, t + .25); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .26); } catch (e) {}
  }
  const notifyState = () => !("Notification" in window) ? "no" : Notification.permission;
  function open(done) {
    document.getElementById("lumiSet")?.remove();
    const o = document.createElement("div"); o.id = "lumiSet"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "せってい");
    const s = load(), slide = (k, t) => `<label class="r"><span>${t}</span><input type="range" min="0" max="100" step="5" value="${s[k]}" data-v="${k}"><b>${s[k]}</b></label>`;
    const pick = (k, list) => `<div class="p" data-p="${k}">${list.map(([v, t]) => `<button data-k="${v}" aria-pressed="${String(s[k]) === String(v)}">${t}</button>`).join("")}</div>`;
    o.innerHTML = `<style>
      #lumiSet { position:fixed; inset:0; z-index:2147483000; display:flex; padding:14px; overflow:auto; background:#0a0f28d9; color:#fff; font-family:"Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif; touch-action:auto; text-align:left; }
      #lumiSet .in { margin:auto; width:100%; max-width:520px; box-sizing:border-box; background:#26305f; border:3px solid #9fc0ff; border-radius:22px; padding:18px; }
      #lumiSet h2 { margin:0 0 6px; text-align:center; font-size:24px; } #lumiSet h3 { margin:16px 0 6px; font-size:17px; color:#ffe27a; } #lumiSet p { margin:6px 0; font-size:13px; line-height:1.6; }
      #lumiSet .r { display:grid; grid-template-columns:9.5em 1fr 2.4em; gap:8px; align-items:center; min-height:44px; font-size:15px; } #lumiSet .r b { text-align:right; } #lumiSet input { width:100%; accent-color:#ffd34d; }
      #lumiSet .p { display:flex; flex-wrap:wrap; gap:8px; } #lumiSet button { flex:1 1 auto; min-height:46px; padding:8px 12px; font:bold 15px inherit; font-family:inherit; color:#fff; background:#43508f; border:2px solid #7387cf; border-radius:14px; cursor:pointer; }
      #lumiSet button[aria-pressed=true] { background:#ffd34d; border-color:#fff; color:#2b1c00; } #lumiSet button:focus-visible { outline:3px solid #fff; } #lumiSet .x { width:100%; margin-top:18px; background:#2fae70; border-color:#a6f0c8; }
    </style><div class="in"><h2>⚙️ せってい</h2>
      <h3>🔊 おんりょう</h3>${slide("vol", "🔊 ぜんぶの おと")}${slide("ring", "📞 でんわの おと")}${slide("voice", "🎧 つうわの こえ")}
      <h3>📚 べんきょうの もんだい</h3>${pick("study", [["every", "まいかい（ひらく たび）"], ["day", "1にち 1かい"], ["off", "ださない"]])}<p>もんだいの かず</p>${pick("studyN", [[3, "3もん"], [5, "5もん"], [10, "10もん"]])}
      <h3>👫 ともだちと あそぶ とき</h3>${pick("autoCall", [[true, "📞 じどうで つうわ する"], [false, "しない"]])}
      <h3>🔔 でんわの おしらせ</h3><p data-n></p><button data-nb>🔔 おしらせを ゆるす</button>
      ${window.LumiParent ? `<h3>👪 おやの せってい</h3><p>あそべる じかんなど。🏠 おうちの ひとと いっしょに やってね</p><button data-par>🔑 おやの せっていを ひらく</button>` : ""}
      <button class="x" data-x>とじる</button></div>`;
    for (const t of ["keydown", "keyup", "pointerdown", "pointermove", "touchstart", "touchmove", "mousedown", "wheel", "contextmenu"]) o.addEventListener(t, e => { if (t === "keydown" && e.key === "Escape") close(); e.stopPropagation(); });
    const close = () => { o.remove(); done?.(); };
    o.querySelectorAll("[data-v]").forEach(i => { i.oninput = () => { i.nextElementSibling.textContent = i.value; set(i.dataset.v, +i.value); }; i.onchange = () => beep(i.dataset.v); });
    o.querySelectorAll("[data-p]").forEach(p => p.querySelectorAll("button").forEach(b => b.onclick = ev => { if (ev !== 1 && /^study/.test(p.dataset.p) && window.LumiParent?.studyLocked()) return LumiParent.guard(() => b.onclick(1)); const k = b.dataset.k; set(p.dataset.p, k === "true" ? true : k === "false" ? false : /^\d+$/.test(k) ? +k : k); p.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); }));
    const nt = () => { const st = notifyState(); o.querySelector("[data-nb]").hidden = st !== "default";
      o.querySelector("[data-n]").textContent = st === "granted" ? "✅ ほかの がめんを みていても、でんわの おしらせが でるよ（ルミテリアを ひらいた ままに してね）" : st === "denied" ? "🚫 おしらせが とめられているよ。ブラウザの せっていで ゆるしてね" : st === "no" ? "この ブラウザは おしらせに たいおう していないよ。ルミテリアの がめんの なかには でるよ" : "ゆるすと、ほかの がめんを みている ときも でんわの おしらせが でるよ"; };
    o.querySelector("[data-nb]").onclick = async () => { try { await Notification.requestPermission(); } catch (e) {} window.LumiCall?.ready?.(); nt(); }; nt();
    { const pb = o.querySelector("[data-par]"); if (pb) pb.onclick = () => { close(); LumiParent.open(); }; }
    o.querySelector("[data-x]").onclick = close; document.body.append(o); o.querySelector("[data-x]").focus({ preventScroll:true });
  }
  window.LumiSet = { get, set, vol, open };
})();
