// ルミテリア：📚 べんきょうゲート
// - 1日 1かい、もんだいに NEED もん せいかいする まで ゲームが ひらかない（world.html・survivor.html・rpg.html で きょうつう）
// - とちゅうで とじても つづきから。まちがえた もんだいは あとで もういちど でる
// - まいかい／1日 1かい／ださない と もんだいの かずは ⚙️ せってい（lumi-settings.js）で かえられる。lumi-settings.js の あとに よみこむ
(() => {
  const set = k => window.LumiSet?.get(k), mode = set("study") || "day", NEED = [3, 5, 10].includes(set("studyN")) ? set("studyN") : 10, EVERY_TIME = mode === "every", KEY = "study-gate", DONE = "study-done";
  if (mode === "off" || new URLSearchParams(location.search).has("embed")) return;
  // まいかい：ルミテリアの なかで ページを うつっただけ（サバイバーへ いく など）なら もう ださない
  const nav = performance.getEntriesByType?.("navigation")[0]?.type, within = document.referrer && new URL(document.referrer).origin === location.origin;
  try { if (EVERY_TIME && sessionStorage.getItem(DONE) && nav !== "reload" && within) return; } catch {}
  const d = new Date(), today = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  let st = null; try { st = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!st || st.day !== today || (EVERY_TIME && st.ok >= NEED)) st = { day:today, lv:0, ok:0 };
  if (st.ok >= NEED) return;
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };

  // ---- もんだい ----
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[R(0, a.length - 1)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const num = (q, a) => { const s = new Set([a]); while (s.size < 4) { const w = a + R(-5, 5); if (w >= 0) s.add(w); } return { q:q + " ＝ ？", a:String(a), ch:[...s].map(String) }; };
  const add = (lo, hi) => { const x = R(lo, hi), y = R(lo, hi); return num(`${x} ＋ ${y}`, x + y); };
  const sub = (lo, hi) => { const x = R(lo + 1, hi), y = R(lo, x - 1); return num(`${x} − ${y}`, x - y); };
  const mul = (a, b) => { const x = R(2, a), y = R(2, b); return num(`${x} × ${y}`, x * y); };
  const div = () => { const x = R(2, 9), y = R(2, 9); return num(`${x * y} ÷ ${y}`, x); };
  const EIGO = [["🍎","apple"],["🐶","dog"],["🐱","cat"],["🚗","car"],["🌙","moon"],["🐟","fish"],["🏠","house"],["🌳","tree"],["⭐","star"],["🍌","banana"],["📚","book"],["🐦","bird"],["🥛","milk"],["🐻","bear"],["🌈","rainbow"]];
  const NAMAE = [["🍎","りんご"],["🐶","いぬ"],["🐱","ねこ"],["🚗","くるま"],["🐟","さかな"],["🌳","き"],["🍌","バナナ"],["🐘","ぞう"],["🦒","きりん"],["🐧","ペンギン"],["✏️","えんぴつ"],["☂️","かさ"],["🚃","でんしゃ"],["🍓","いちご"]];
  const KANJI1 = [["山","やま"],["川","かわ"],["花","はな"],["犬","いぬ"],["空","そら"],["雨","あめ"],["森","もり"],["虫","むし"],["貝","かい"],["石","いし"],["町","まち"],["村","むら"],["糸","いと"],["耳","みみ"]];
  const KANJI2 = [["海","うみ"],["星","ほし"],["雪","ゆき"],["鳥","とり"],["朝","あさ"],["夜","よる"],["春","はる"],["秋","あき"],["駅","えき"],["薬","くすり"],["島","しま"],["湖","みずうみ"],["港","みなと"],["氷","こおり"]];
  const KANJI3 = [["旗","はた"],["芽","め"],["巣","す"],["鏡","かがみ"],["梅","うめ"],["松","まつ"],["岩","いわ"],["幹","みき"],["枝","えだ"],["綿","わた"],["絹","きぬ"],["潮","しお"],["泉","いずみ"],["蚕","かいこ"]];
  const words = (list, ask) => { const w = shuffle([...list]).slice(0, 4); return { q:ask(w[0][0]), a:w[0][1], ch:w.map(x => x[1]) }; };
  const eigo = () => words(EIGO, p => `${p} は えいごで？`), yomi = list => words(list, k => `「${k}」の よみかたは？`);
  const LV = [null,
    { n:"🌱 ようちえん・1ねんせい", make:[() => add(1, 9), () => add(1, 9), () => sub(1, 10), () => words(NAMAE, p => `${p} は なに？`), () => yomi(KANJI1)] },
    { n:"🌿 2・3ねんせい", make:[() => add(10, 50), () => sub(10, 60), () => mul(9, 9), () => yomi(KANJI2), eigo] },
    { n:"🌳 4ねんせい から うえ", make:[() => add(50, 400), () => sub(50, 500), () => mul(30, 9), div, () => yomi(KANJI3), eigo] }];
  const seen = new Set(), again = [];   // again：まちがえた もんだい（2もん あとに もういちど）
  let turn = 0;
  const next = () => {
    turn++; if (again.length && again[0].at <= turn) return again.shift().Q;
    let Q; for (let k = 0; k < 30; k++) { Q = pick(LV[st.lv].make)(); if (!seen.has(Q.q)) break; }
    seen.add(Q.q); return Q;
  };

  // ---- がめん（ゲームの うえに かぶせる） ----
  const box = document.createElement("div"); box.id = "studyGate";
  box.innerHTML = `<style>
    #studyGate { position:fixed; inset:0; z-index:2147483647; overflow:auto; display:flex; padding:16px; touch-action:manipulation; user-select:none; -webkit-user-select:none;
      background:radial-gradient(circle at 50% 20%, #2b3f9a, #0b1230 70%); color:#f4f1fb; text-align:center; font-family:"Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif; }
    #studyGate .in { margin:auto; width:100%; max-width:560px; }
    #studyGate h2 { font-size:26px; margin:0 0 8px; } #studyGate p { margin:8px 0; line-height:1.7; }
    #studyGate .q { font-size:clamp(28px,7vw,42px); font-weight:bold; margin:20px 0; }
    #studyGate .ch { display:grid; grid-template-columns:1fr 1fr; gap:12px; } #studyGate .ch.one { grid-template-columns:1fr; }
    #studyGate button { min-height:64px; padding:10px; font-size:24px; line-height:1.3; font-weight:bold; font-family:inherit; border:0; border-radius:18px; color:#10204a; background:#bfe3ff; cursor:pointer; }
    #studyGate button:focus-visible { outline:4px solid #ffe44d; }
    #studyGate button.good { background:#7dea94; } #studyGate button.bad { background:#ff9aa5; }
    #studyGate button.go { width:100%; background:linear-gradient(#ffe766,#ffb21f); color:#3a2200; }
    #studyGate .bar { height:16px; border-radius:8px; background:#ffffff26; overflow:hidden; } #studyGate .bar i { display:block; height:100%; background:#46e06a; }
    #studyGate .foot { min-height:112px; margin-top:12px; font-size:20px; font-weight:bold; }
  </style><div class="in" aria-live="polite"></div>`;
  const inner = box.querySelector(".in"), all = s => [...inner.querySelectorAll(s)];
  // ゲートが でている あいだは、うしろの ゲームに キーや タッチを とどけない
  const onKey = e => { e.stopImmediatePropagation(); if (e.type !== "keydown" || e.repeat) return;
    const b = /^[1-4]$/.test(e.key) && all(".ch button")[e.key - 1]; if (b) b.click(); };
  for (const t of ["keydown", "keyup", "keypress"]) window.addEventListener(t, onKey, true);
  for (const t of ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "touchend", "mousedown", "mouseup", "click", "wheel"]) box.addEventListener(t, e => e.stopPropagation());

  function askLevel() {
    inner.innerHTML = `<h2>📚 べんきょうしてから あそぼう！</h2><p>${NEED}もん せいかい すると ゲームが ひらくよ。<br>なんねんせい？</p>
      <div class="ch one">${LV.slice(1).map(l => `<button>${l.n}</button>`).join("")}</div>`;
    all("button").forEach((b, i) => b.onclick = () => { st.lv = i + 1; keep(); ask(); });
  }
  function ask() {
    const Q = next(), ch = shuffle([...Q.ch]);
    inner.innerHTML = `<h2>📚 あと ${NEED - st.ok}もん！</h2><div class="bar"><i style="width:${st.ok / NEED * 100}%"></i></div>
      <div class="q">${Q.q}</div><div class="ch">${ch.map(c => `<button>${c}</button>`).join("")}</div><div class="foot"></div>`;
    const bs = all(".ch button"), foot = inner.querySelector(".foot");
    bs.forEach((b, i) => b.onclick = () => {
      const ok = ch[i] === Q.a; bs.forEach(x => x.disabled = true); bs[ch.indexOf(Q.a)].classList.add("good");
      if (ok) { st.ok++; keep(); inner.querySelector(".bar i").style.width = st.ok / NEED * 100 + "%"; foot.textContent = "⭕ せいかい！"; setTimeout(st.ok >= NEED ? clear : ask, 800); return; }
      b.classList.add("bad"); again.push({ at:turn + 3, Q });
      foot.innerHTML = `<p>❌ こたえは「${Q.a}」だよ</p><button class="go">おぼえた！ つぎへ</button>`; foot.querySelector("button").onclick = ask;
    });
  }
  function clear() {
    try { sessionStorage.setItem(DONE, "1"); } catch {}
    inner.innerHTML = `<h2>🎉 ${NEED}もん せいかい！</h2><p>よく がんばったね！ ${EVERY_TIME ? "" : "きょうは もう いつでも あそべるよ。"}</p><button class="go">▶ ゲームを ひらく</button>`;
    inner.querySelector("button").onclick = () => { for (const t of ["keydown", "keyup", "keypress"]) window.removeEventListener(t, onKey, true); box.remove(); };
  }
  document.documentElement.appendChild(box);
  st.lv ? ask() : askLevel();
})();
