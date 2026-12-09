// ルミテリア：セーブを パソコンの ファイルにも じどうで しまう（serve.py で うごかした ときだけ）
// - ページを ひらいた とき、ブラウザの セーブが からっぽなら、パソコンの セーブから もどす
// - あそんでいる あいだ、セーブが かわったら パソコンにも かく
(() => {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
  const isGame = k => /^(lumi|boken-)/.test(k);
  const gameKeys = () => Object.keys(localStorage).filter(isGame);
  const hasProgress = () => gameKeys().some(k => k === "lumiteria-meta" || k.startsWith("boken-world-"));

  // 1) からっぽなら もどす（ゲームが よみこむ まえに、ここで まつ）
  if (!hasProgress()) {
    try {
      const x = new XMLHttpRequest();
      x.open("GET", "/save?t=" + Date.now(), false);
      x.send();
      if (x.status === 200) {
        const j = JSON.parse(x.responseText);
        if (j && j.app === "lumiteria" && j.data) {
          for (const [k, v] of Object.entries(j.data)) if (isGame(k) && typeof v === "string") localStorage.setItem(k, v);
          window.__lumiRestored = true;
          console.log("💾 パソコンの セーブから もどしたよ", new Date(j.at).toLocaleString());
        }
      }
    } catch (e) { /* serve.py じゃない ときは なにも しない */ }
  }

  // 2) かわったら パソコンにも かく
  let last = "", busy = false;
  const dump = () => { const o = {}; for (const k of gameKeys()) o[k] = localStorage.getItem(k); return o; };
  const push = beacon => {
    if (!hasProgress() || busy) return;
    const data = dump(), s = JSON.stringify(data);
    if (s === last) return;
    const body = JSON.stringify({ app:"lumiteria", data });
    if (beacon && navigator.sendBeacon && body.length < 60000) { if (navigator.sendBeacon("/save", new Blob([body], { type:"application/json" }))) last = s; return; }
    busy = true;
    fetch("/save", { method:"POST", headers:{ "Content-Type":"application/json" }, body })
      .then(r => { if (r.ok) last = s; }).catch(() => {}).finally(() => { busy = false; });
  };
  setTimeout(() => push(false), 3000);
  setInterval(() => push(false), 10000);
  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") push(false); });
  addEventListener("pagehide", () => push(true));
})();
