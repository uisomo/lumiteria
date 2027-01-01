// ルミテリア：📔 ルミテリアの アルバム（ゲームの なかで とった 📷しゃしん と 🎬どうが を この たんまつに しまう）
// しゃしんも どうがも おなじ アルバムに はいる。📱 カメラの アプリに ほぞん も できる
(function () {
  const DB = "lumi-album", ST = "items", MAX = 300;
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, ng) => { const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains(ST)) d.createObjectStore(ST, { keyPath:"id" }); };
    r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; ng(r.error); }; }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, ng) => { const t = d.transaction(ST, mode), s = t.objectStore(ST), out = fn(s);
    t.oncomplete = () => ok(out && "result" in out ? out.result : out); t.onerror = () => ng(t.error); t.onabort = () => ng(t.error); }); };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);

  async function thumbOf(kind, blob) {   // ちいさい えを つくる（いちらん よう）
    const url = URL.createObjectURL(blob);
    try {
      let src, w, h;
      if (kind === "video") {
        const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
        await new Promise((ok, ng) => { const to = setTimeout(() => ng(new Error("t")), 4000); v.onloadeddata = () => { clearTimeout(to); ok(); }; v.onerror = () => { clearTimeout(to); ng(new Error("e")); }; });
        try { v.currentTime = Math.min(.5, (v.duration || 1)/2); await new Promise(ok => { const to = setTimeout(ok, 1500); v.onseeked = () => { clearTimeout(to); ok(); }; }); } catch (e) {}
        src = v; w = v.videoWidth; h = v.videoHeight;
      } else { const im = new Image(); im.src = url; await im.decode(); src = im; w = im.naturalWidth; h = im.naturalHeight; }
      if (!w || !h) return "";
      const k = 320 / Math.max(w, h), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w*k)); c.height = Math.max(1, Math.round(h*k));
      c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .7);
    } catch (e) { return ""; } finally { URL.revokeObjectURL(url); }
  }
  async function add(o) {
    const it = { id:"al" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind:o.kind === "video" ? "video" : "photo", at:Date.now(), blob:o.blob, mime:o.blob.type, size:o.blob.size, secs:o.secs || 0, where:String(o.where || "").slice(0, 40) };
    it.thumb = await thumbOf(it.kind, o.blob);
    await tx("readwrite", s => s.put(it));
    const all = await list(); if (all.length > MAX) for (const x of all.slice(MAX)) await remove(x.id);   // ふるいのから けす
    return it.id;
  }
  async function list() {   // あたらしい じゅん（blob なし）
    const all = await tx("readonly", s => s.getAll());
    return (all || []).map(({ blob, ...r }) => r).sort((a, b) => b.at - a.at);
  }
  const get = id => tx("readonly", s => s.get(id));
  const blob = async id => (await get(id))?.blob;
  const remove = id => tx("readwrite", s => s.delete(id));

  async function saveToPhone(it) {   // 📱 カメラの アプリ（たんまつ）に ほぞん
    const b = await blob(it.id); if (!b) return;
    const ext = it.kind === "video" ? (/mp4/.test(b.type) ? "mp4" : "webm") : "jpg", name = `lumiteria-${new Date(it.at).toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`;
    const f = new File([b], name, { type:b.type });
    try { if (navigator.canShare?.({ files:[f] })) { await navigator.share({ files:[f], title:"ルミテリア" }); return; } } catch (e) { if (e?.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  // ---------- がめん ----------
  let box = null, tab = "all"; const PICK_MAX = 6;
  function close(opt) { if (box) { box.remove(); box = null; } opt?.onClose?.(); }
  async function open(opt = {}) {
    if (box) box.remove();
    box = document.createElement("div"); box.id = "lumiAlbum";
    box.style.cssText = "position:fixed;inset:0;z-index:10030;background:linear-gradient(#2b3f9a,#0b1230);color:#f4f1fb;overflow:auto;padding:16px 12px 40px;font-family:'Hiragino Maru Gothic ProN','Hiragino Sans',system-ui,sans-serif";
    document.body.appendChild(box);
    let items = []; try { items = await list(); } catch (e) { box.innerHTML = `<p>😢 アルバムが ひらけなかったよ</p><p><button data-x>とじる</button></p>`; box.querySelector("[data-x]").onclick = () => close(opt); return; }
    const sel = opt.pick ? (opt._sel ||= []) : [];
    const show = items.filter(i => tab === "all" || i.kind === tab), B = "min-height:44px;border-radius:12px;border:0;padding:6px 12px;font-size:15px;font-weight:bold;";
    box.innerHTML = `<div style="max-width:760px;margin:0 auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><h2 style="margin:6px 0">📔 ルミテリアの アルバム</h2><button data-x style="${B}">✖ とじる</button></div>
      <p style="margin:4px 0 10px;font-size:14px;opacity:.9">${opt.pick ? `👉 おくりたい しゃしんや どうがを タップして えらんでね（${PICK_MAX}こ まで いっしょに おくれるよ）` : "ゲームの なかで 📷しゃしん・🎥どうがを とると ここに はいるよ（K：しゃしん　J：どうが）"}</p>
      <div style="display:flex;gap:6px;margin-bottom:10px">${[["all","ぜんぶ"],["photo","📷 しゃしん"],["video","🎬 どうが"]].map(([k, n]) => `<button data-tab="${k}" style="${B}flex:1;${tab === k ? "background:#ffd34d;color:#2b1c00" : "background:#ffffff22;color:#fff"}">${n}</button>`).join("")}</div>
      ${show.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px">${show.map(i => `<button data-it="${i.id}" style="position:relative;padding:0;border:${sel.includes(i.id) ? "4px solid #7ddb3c" : "0"};border-radius:12px;overflow:hidden;aspect-ratio:4/3;background:#0006;color:#fff;cursor:pointer">
        ${i.thumb ? `<img src="${i.thumb}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">` : `<span style="font-size:40px">${i.kind === "video" ? "🎬" : "📷"}</span>`}
        ${i.kind === "video" ? `<span style="position:absolute;left:6px;top:6px;background:#000a;border-radius:8px;padding:1px 6px;font-size:13px">🎬 ${i.secs ? i.secs + "びょう" : "どうが"}</span>` : ""}
        ${sel.includes(i.id) ? `<span data-ck style="position:absolute;right:6px;top:6px;background:#7ddb3c;color:#123;border-radius:50%;width:30px;height:30px;line-height:30px;font-size:16px;font-weight:bold">${sel.indexOf(i.id) + 1}</span>` : ""}
        <span style="position:absolute;left:0;right:0;bottom:0;background:#0009;font-size:11px;padding:2px 4px;text-align:left">${new Date(i.at).toLocaleDateString("ja-JP")} ${esc(i.where)}</span></button>`).join("")}</div>`
        : `<p style="text-align:center;margin:40px 0;font-size:17px">まだ なにも ないよ。<br>ゲームの なかで 📷 しゃしん や 🎥 どうが を とってみよう！</p>`}
      <p style="font-size:12px;opacity:.75;margin-top:14px">📦 ${items.length} / ${MAX}（いっぱいに なると ふるいのから きえるよ）。アルバムは この たんまつの なかだけに あるよ</p>
      ${opt.pick ? `<div style="position:sticky;bottom:0;padding:10px 0 4px;background:linear-gradient(#0b123000,#0b1230 40%)"><button data-send ${sel.length ? "" : "disabled"} style="${B}width:100%;min-height:54px;font-size:17px;background:${sel.length ? "#7ddb3c" : "#ffffff33"};color:${sel.length ? "#123" : "#fff9"}">${sel.length ? `✅ えらんだ ${sel.length}こを おくる` : "👆 おくりたい ものを タップしてね"}</button></div>` : ""}</div>`;
    box.querySelector("[data-x]").onclick = () => close(opt);
    box.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; open(opt); });
    if (opt.pick) {   // ✅ えらぶ（なんこでも。${PICK_MAX}こ まで）
      box.querySelectorAll("[data-it]").forEach(b => b.onclick = () => { const id = b.dataset.it, k = sel.indexOf(id);
        if (k >= 0) sel.splice(k, 1); else if (sel.length >= PICK_MAX) return alert(`いっぺんに おくれるのは ${PICK_MAX}こ までだよ`); else sel.push(id);
        mark(); });
      const mark = () => {   // ✅ えらんだ しるしを その ばで かきかえる（がめんを つくりなおさない）
        box.querySelectorAll("[data-it]").forEach(b => { const n = sel.indexOf(b.dataset.it); b.style.border = n >= 0 ? "4px solid #7ddb3c" : "0";
          let c = b.querySelector("[data-ck]"); if (n < 0) { c?.remove(); return; }
          if (!c) { c = document.createElement("span"); c.dataset.ck = ""; c.style.cssText = "position:absolute;right:6px;top:6px;background:#7ddb3c;color:#123;border-radius:50%;width:30px;height:30px;line-height:30px;font-size:16px;font-weight:bold"; b.appendChild(c); }
          c.textContent = n + 1; });
        const sb = box.querySelector("[data-send]"); sb.disabled = !sel.length; sb.style.background = sel.length ? "#7ddb3c" : "#ffffff33"; sb.style.color = sel.length ? "#123" : "#fff9";
        sb.textContent = sel.length ? `✅ えらんだ ${sel.length}こを おくる` : "👆 おくりたい ものを タップしてね"; };
      box.querySelector("[data-send]").onclick = () => { const pick = sel.map(id => items.find(i => i.id === id)).filter(Boolean); opt._sel = []; close(); opt.onPick?.(pick); };
    } else box.querySelectorAll("[data-it]").forEach(b => b.onclick = () => view(items.find(i => i.id === b.dataset.it), opt));
  }
  async function view(it, opt) {
    if (!it || !box) return; const b = await blob(it.id); if (!b) return open(opt);
    const url = URL.createObjectURL(b), B = "min-height:48px;border-radius:12px;border:0;padding:8px 14px;font-size:16px;font-weight:bold;";
    box.innerHTML = `<div style="max-width:760px;margin:0 auto;text-align:center">
      <p style="text-align:left"><button data-bk style="${B}">← アルバムに もどる</button></p>
      ${it.kind === "video" ? `<video src="${url}" controls playsinline autoplay style="max-width:100%;max-height:62vh;border-radius:12px;background:#000"></video>` : `<img src="${url}" alt="しゃしん" style="max-width:100%;max-height:62vh;border-radius:12px">`}
      <p style="font-size:14px">${new Date(it.at).toLocaleString("ja-JP")}　${esc(it.where)}</p>
      <p style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        ${opt.pick ? `<button data-pick style="${B}background:#7ddb3c;color:#123">✅ これを おくる</button>` : `<button data-save style="${B}background:#ffd34d;color:#2b1c00">📱 カメラの アプリに ほぞん</button><button data-del style="${B}background:#ff6b6b;color:#fff">🗑️ けす</button>`}</p></div>`;
    const done = () => URL.revokeObjectURL(url);
    box.querySelector("[data-bk]").onclick = () => { done(); open(opt); };
    box.querySelector("[data-pick]")?.addEventListener("click", () => { done(); close(); opt.onPick?.(it); });
    box.querySelector("[data-save]")?.addEventListener("click", () => saveToPhone(it));
    let sure = false; box.querySelector("[data-del]")?.addEventListener("click", async e => { if (!sure) { sure = true; e.target.textContent = "⚠️ ほんとうに けす？"; return; } await remove(it.id); done(); open(opt); });
  }
  window.LumiAlbum = { add, list, get, blob, remove, open, close:() => close() };
})();
