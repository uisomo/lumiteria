// ルミテリア：📷 ゲームを はじめる まえの がめん（タイトルなど）を しゃしん・どうがに する
// がめんの もじ・ボタン・えを、みえている とおりに キャンバスへ かきうつす（3Dの がめんは world.html が とる）
(function () {
  "use strict";
  const SKIP = /^(SCRIPT|STYLE|IFRAME|VIDEO|NOSCRIPT|TEMPLATE|OPTION)$/, HIDE = new Set(["cv", "hud", "touch", "snapbar"]), imgs = new Map();
  const split = s => { const out = []; let d = 0, b = ""; for (const c of s) { if (c === "(") d++; if (c === ")") d--; if (c === "," && !d) { out.push(b.trim()); b = ""; } else b += c; } if (b.trim()) out.push(b.trim()); return out; };
  const clear = c => !c || c === "transparent" || /^rgba\(.*, 0\)$/.test(c);
  const stop = (s, i, n) => { const m = /^(.*?\)|[a-z]+|#\w+)(?:\s+(-?[\d.]+)%)?/i.exec(s); return m && [m[2] !== undefined ? Math.min(1, Math.max(0, m[2]/100)) : n > 1 ? i/(n - 1) : 0, m[1]]; };
  const load = u => { let i = imgs.get(u); if (!i) { i = new Image(); i.src = u; imgs.set(u, i); } return i; };
  function grad(x, s, r) {   // linear-gradient / radial-gradient → キャンバスの グラデーション
    const m = /^(linear|radial)-gradient\((.*)\)$/s.exec(s); if (!m) return null;
    const a = split(m[2]); let g;
    if (m[1] === "linear") {
      let deg = 180; if (/^-?[\d.]+deg$/.test(a[0])) deg = parseFloat(a.shift()); else if (/^to /.test(a[0])) deg = { "to top":0, "to right":90, "to left":270 }[a.shift()] ?? 180;
      const t = deg*Math.PI/180, sx = Math.sin(t), sy = -Math.cos(t), h = (Math.abs(r.width*sx) + Math.abs(r.height*sy))/2, cx = r.left + r.width/2, cy = r.top + r.height/2;
      g = x.createLinearGradient(cx - sx*h, cy - sy*h, cx + sx*h, cy + sy*h);
    } else {
      let px = .5, py = .5; const at = /at (-?[\d.]+)% (-?[\d.]+)%/.exec(a[0]); if (at) { px = at[1]/100; py = at[2]/100; } if (/\bat\b|circle|ellipse/.test(a[0]) && !/^rgb|^#/.test(a[0])) a.shift();
      const cx = r.left + r.width*px, cy = r.top + r.height*py; g = x.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(Math.max(px, 1 - px)*r.width, Math.max(py, 1 - py)*r.height) || 1);
    }
    a.forEach((c, i) => { const p = stop(c, i, a.length); if (p) try { g.addColorStop(p[0], p[1]); } catch (e) {} });
    return g;
  }
  const box = (x, r, rad) => { x.beginPath(); x.roundRect(r.left, r.top, r.width, r.height, Math.min(rad, r.width/2, r.height/2)); };
  function text(x, n, cs, fill, ang, pr) {
    const raw = n.nodeValue; if (!raw.trim()) return;
    const R = document.createRange(); R.selectNodeContents(n); const rs = R.getClientRects(); if (!rs.length) return;
    x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.textBaseline = "middle"; x.fillStyle = fill || cs.color;
    const put = (s, r) => { if (r.bottom < 0 || r.top > innerHeight) return; x.textAlign = "left"; x.fillText(s, r.left, r.top + r.height/2, r.width + 1); };
    if (ang !== null) { x.save(); x.translate(pr.left + pr.width/2, pr.top + pr.height/2); x.rotate(ang); x.translate(-pr.left - pr.width/2, -pr.top - pr.height/2); x.textAlign = "center"; x.fillText(raw.trim(), pr.left + pr.width/2, pr.top + pr.height/2); x.restore(); return; }
    if (rs.length === 1) { const t = raw.replace(/\s+/g, " ").trimEnd(); return put(x.measureText(t).width <= rs[0].width + 1.5 ? t : t.trim(), rs[0]); }   // まえの すきまも のこす
    let line = "", L = null;   // なんぎょうにも なる とき：1もじずつ ばしょを みて、ぎょうごとに わける
    for (let i = 0; i < raw.length;) { const ch = String.fromCodePoint(raw.codePointAt(i)); R.setStart(n, i); R.setEnd(n, i += ch.length); const r = R.getBoundingClientRect(); if (!r.width) continue;
      if (L && Math.abs(r.top - L.top) > 3) { put(line, L); line = ""; L = null; }
      if (!L) L = { left:r.left, top:r.top, height:r.height, bottom:r.bottom, width:0 }; L.width = r.right - L.left; line += ch; }
    if (L) put(line, L);
  }
  function walk(x, el, al) {
    if (SKIP.test(el.nodeName) || HIDE.has(el.id) || el.dataset?.flash) return;
    const cs = getComputedStyle(el); if (cs.display === "none") return;
    al *= +cs.opacity; if (al < .02) return;
    const r = el.getBoundingClientRect(), off = r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth; if (off && (cs.position === "fixed" || cs.overflowY !== "visible")) return;
    const rad = cs.borderTopLeftRadius.endsWith("%") ? r.width*parseFloat(cs.borderTopLeftRadius)/100 : parseFloat(cs.borderTopLeftRadius) || 0;
    const clipText = (cs.webkitBackgroundClip || cs.backgroundClip) === "text", bw = parseFloat(cs.borderTopWidth) || 0, vis = cs.visibility !== "hidden" && !off && r.width > 0 && r.height > 0;
    let fill = null, ang = null;
    if (cs.transform !== "none" && clipText) { const m = new DOMMatrix(cs.transform); ang = Math.atan2(m.b, m.a); }
    x.save(); x.globalAlpha = al;
    if (vis) {
      const layers = cs.backgroundImage === "none" ? [] : split(cs.backgroundImage);
      if (clipText) fill = layers[0] && grad(x, layers[0], r);
      else {
        if (!clear(cs.backgroundColor)) { const sh = /^(rgba?\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/.exec(cs.boxShadow); x.save(); if (sh) { x.shadowColor = sh[1]; x.shadowBlur = +sh[4]; } x.fillStyle = cs.backgroundColor; box(x, r, rad); x.fill(); x.restore(); }
        for (const l of layers.reverse()) { const u = /^url\("?(.*?)"?\)$/s.exec(l);
          if (u) { const i = load(u[1]); if (i.complete && i.naturalWidth) { const k = Math.min(r.width/i.naturalWidth, r.height/i.naturalHeight), w = i.naturalWidth*k, h = i.naturalHeight*k; x.drawImage(i, r.left + (r.width - w)/2, r.top + (r.height - h)/2, w, h); } }
          else { const g = grad(x, l, r); if (g) { x.fillStyle = g; box(x, r, rad); x.fill(); } } }
      }
      if (bw && cs.borderTopStyle !== "none" && !clear(cs.borderTopColor)) { x.strokeStyle = cs.borderTopColor; x.lineWidth = bw; box(x, { left:r.left + bw/2, top:r.top + bw/2, width:r.width - bw, height:r.height - bw }, Math.max(0, rad - bw/2)); x.stroke(); }
      if ((el.nodeName === "IMG" && el.complete && el.naturalWidth) || el.nodeName === "CANVAS") try { x.drawImage(el, r.left, r.top, r.width, r.height); } catch (e) {}
      if (/^(INPUT|TEXTAREA)$/.test(el.nodeName) && !/checkbox|radio|range|file|hidden/.test(el.type)) { const v = el.type === "password" ? "●".repeat(el.value.length) : el.value || el.placeholder || ""; x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.fillStyle = cs.color; x.textBaseline = "middle"; x.textAlign = "left"; x.fillText(v.slice(0, 60), r.left + 10, r.top + r.height/2, Math.max(1, r.width - 20)); }
    }
    if (!el.classList.contains("lmi")) {
      if (cs.overflowY !== "visible") { box(x, r, rad); x.clip(); }
      for (const n of el.childNodes) { if (n.nodeType === 3) { if (vis) text(x, n, cs, fill, ang, r); } else if (n.nodeType === 1) walk(x, n, al); }
    }
    x.restore();
  }
  function paint(c) {
    const k = Math.min(2, 1600/Math.max(innerWidth, innerHeight)), w = Math.round(innerWidth*k/2)*2, h = Math.round(innerHeight*k/2)*2;
    if (!c.width0) { c.width = w; c.height = h; c.width0 = w; }   // どうがの とちゅうで おおきさが かわらないように
    const x = c.getContext("2d"); x.setTransform(c.width/innerWidth, 0, 0, c.height/innerHeight, 0, 0); x.globalAlpha = 1;
    x.fillStyle = "#0b1230"; x.fillRect(0, 0, innerWidth, innerHeight);
    for (const el of document.body.children) walk(x, el, 1);
    return c;
  }
  window.LumiSnap = {
    shot:() => { const c = document.createElement("canvas"); return paint(c); },
    live:() => { const c = document.createElement("canvas"); paint(c); const iv = setInterval(() => paint(c), 80); return { canvas:c, stop:() => clearInterval(iv) }; },
  };
})();
