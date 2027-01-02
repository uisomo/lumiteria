// ルミテリア：🎨 えもじを ルミテリアの え（lumi-icons-data.js）に かえる
// ・がめんの もじ：えもじを <span class="lmi"> で つつんで、うしろに えを だす（もじは のこすので textContent は かわらない）
// ・キャンバス（かんばんなど）：fillText / strokeText の なかの えもじを えに して かく
// えが まだ ない えもじは、そのまま えもじで でる
(function () {
  "use strict";
  const DATA = window.LUMI_ICONS || {};
  const RE = /\p{Extended_Pictographic}\uFE0F?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*|[\u2B05-\u2B07\u2194-\u21AA]\uFE0F?/gu;
  const ANY = new RegExp(RE.source, "u");   // g なしで しらべる（lastIndex が ずれないように）
  const key = e => e.replace(/\uFE0F/g, "");
  const has = e => Object.prototype.hasOwnProperty.call(DATA, key(e));
  const url = {}, img = {};
  const src = k => url[k] || (url[k] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(DATA[k]));
  for (const k in DATA) { const i = new Image(); i.src = src(k); img[k] = i; }
  window.LumiIcons = { has, src: e => has(e) ? src(key(e)) : null, count: Object.keys(DATA).length };

  // ---------- がめんの もじ ----------
  const css = document.createElement("style");
  css.textContent = ".lmi{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.22em;background:center/contain no-repeat;overflow:hidden;line-height:1}" +
    ".lmi>i{opacity:0;font-style:normal;font-size:.01px}";
  document.head.appendChild(css);
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|OPTION|SELECT|TITLE|NOSCRIPT|CANVAS|svg|IFRAME)$/;
  function fixText(t) {
    const p = t.parentNode; if (!p || p.nodeType !== 1 || SKIP.test(p.nodeName) || p.classList.contains("lmi") || p.isContentEditable) return;
    const s = t.nodeValue; if (!s || s.length > 20000) return;
    RE.lastIndex = 0; let m, last = 0, frag = null;
    while ((m = RE.exec(s))) {
      if (!has(m[0])) continue;
      frag ||= document.createDocumentFragment();
      if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
      const sp = document.createElement("span"); sp.className = "lmi"; sp.setAttribute("role", "img"); sp.setAttribute("aria-label", m[0]);
      sp.style.backgroundImage = `url("${src(key(m[0]))}")`;
      const i = document.createElement("i"); i.textContent = m[0]; sp.appendChild(i); frag.appendChild(sp);
      last = m.index + m[0].length;
    }
    if (!frag) return;
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    p.replaceChild(frag, t);
  }
  function walk(n) {
    if (n.nodeType === 3) return fixText(n);
    if (n.nodeType !== 1 || SKIP.test(n.nodeName) || n.classList?.contains("lmi")) return;
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), l = [];
    while (w.nextNode()) if (ANY.test(w.currentNode.nodeValue)) l.push(w.currentNode);
    l.forEach(fixText);
  }
  let q = new Set(), sch = false;
  const flush = () => { sch = false; const l = q; q = new Set(); l.forEach(n => n.isConnected && walk(n)); };
  const push = n => { q.add(n); if (!sch) { sch = true; queueMicrotask(flush); } };
  function start() {
    walk(document.body);
    new MutationObserver(ms => { for (const m of ms) { if (m.type === "characterData") push(m.target); else m.addedNodes.forEach(push); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);

  // ---------- キャンバス ----------
  const C = CanvasRenderingContext2D.prototype, F = C.fillText, S = C.strokeText, M = C.measureText;
  const px = ctx => { const m = /(\d+(?:\.\d+)?)px/.exec(ctx.font); return m ? +m[1] : 10; };
  function parts(s) { const out = []; let m, last = 0; RE.lastIndex = 0;
    while ((m = RE.exec(s))) { const k = key(m[0]); if (!img[k]?.complete || !img[k].naturalWidth) continue;
      if (m.index > last) out.push(s.slice(last, m.index)); out.push({ k }); last = m.index + m[0].length; }
    if (!out.length) return null; if (last < s.length) out.push(s.slice(last)); return out; }
  function draw(orig, ctx, text, x, y, maxW) {
    const s = String(text), P = s.length < 400 && parts(s);
    if (!P) return maxW === undefined ? orig.call(ctx, s, x, y) : orig.call(ctx, s, x, y, maxW);
    const z = px(ctx), W = P.map(p => typeof p === "string" ? M.call(ctx, p).width : z * 1.1), tot = W.reduce((a, b) => a + b, 0);
    const sc = maxW !== undefined && tot > maxW ? maxW / tot : 1;
    const al = ctx.textAlign, dir = ctx.direction === "rtl";
    let cx = al === "center" ? x - tot * sc / 2 : (al === "right" || (al === "end" && !dir) || (al === "start" && dir)) ? x - tot * sc : x;
    const bl = ctx.textBaseline, top = bl === "top" || bl === "hanging" ? y : bl === "middle" ? y - z / 2 : bl === "bottom" || bl === "ideographic" ? y - z : y - z * .82;
    ctx.save(); ctx.textAlign = "left";
    P.forEach((p, i) => { const w = W[i] * sc;
      if (typeof p === "string") orig.call(ctx, p, cx, y, w + .5);
      else if (orig === F) ctx.drawImage(img[p.k], cx + (w - z * sc) / 2, top + z * (1 - sc) / 2, z * sc, z * sc);
      cx += w; });
    ctx.restore();
  }
  C.fillText = function (t, x, y, w) { return draw(F, this, t, x, y, w); };
  C.strokeText = function (t, x, y, w) { return draw(S, this, t, x, y, w); };
  C.measureText = function (t) { const s = String(t), P = s.length < 400 && parts(s); if (!P) return M.call(this, s);
    const z = px(this), r = M.call(this, s), w = P.reduce((a, p) => a + (typeof p === "string" ? M.call(this, p).width : z * 1.1), 0);
    return new Proxy(r, { get: (o, k) => k === "width" ? w : (typeof o[k] === "function" ? o[k].bind(o) : o[k]) }); };
})();
