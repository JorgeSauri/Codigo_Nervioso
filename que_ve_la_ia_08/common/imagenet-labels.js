/* ImageNet 1k · nombres legibles. CC0 */
(function (global) {
  "use strict";
  let table = null;
  let loadP = null;

  function load() {
    if (table) return Promise.resolve(table);
    if (loadP) return loadP;
    loadP = fetch("../../common/data/imagenet_1k.json")
      .then((r) => r.json())
      .then((j) => {
        table = j;
        return j;
      });
    return loadP;
  }

  function byId(id) {
    if (!table) return { id, en: `class ${id}`, es: `clase ${id}` };
    const row = table[id] || { en: `class ${id}`, es: `clase ${id}` };
    return { id, en: row.en, es: row.es || row.en };
  }

  /** Panel top-5 con barras animadas (prob 0–1). */
  function drawTop5(ctx, top5, prog, box) {
    const { x, y, w, h, title } = box;
    ctx.save();
    ctx.fillStyle = "rgba(11,16,32,0.82)";
    ctx.fillRect(x, y, w, h);
    ctx.font = `${Math.round(14 + w * 0.012)}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#F4F1EA";
    if (title) ctx.fillText(title, x + 12, y + 22);
    const rows = top5.slice(0, 5);
    const rowH = (h - 36) / 5;
    rows.forEach((entry, i) => {
      const reveal = Math.min(1, Math.max(0, prog * (rows.length + 1) - i));
      if (reveal <= 0) return;
      const lab = byId(entry.id ?? entry.idx ?? entry.class);
      const p = entry.prob ?? entry.score ?? entry.probability ?? 0;
      const ry = y + 32 + i * rowH;
      const barW = (w - 24) * p * reveal;
      ctx.fillStyle = i === 0 ? "rgba(0,229,199,0.35)" : "rgba(138,147,166,0.25)";
      ctx.fillRect(x + 12, ry + 10, barW, rowH - 18);
      ctx.font = `${Math.round(13 + w * 0.008)}px "CN Inter", sans-serif`;
      ctx.fillStyle = "#F4F1EA";
      const es = lab.es;
      ctx.fillText(es.length > 32 ? es.slice(0, 30) + "…" : es, x + 12, ry + 8);
      ctx.font = `${Math.round(10 + w * 0.005)}px "CN Inter", sans-serif`;
      ctx.fillStyle = "#8A93A6";
      ctx.fillText(`${lab.en} · ${(p * 100).toFixed(1)}%`, x + 12, ry + rowH - 6);
    });
    ctx.restore();
  }

  global.ImageNetLabels = { load, byId, drawTop5 };
})(window);