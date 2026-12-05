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
    const n = Number(id);
    if (!table) return { id: n, en: `class ${n}`, es: `clase ${n}` };
    const row = table[n] || { en: `class ${n}`, es: `clase ${n}` };
    return { id: n, en: row.en, es: row.es || row.en };
  }

  function pctText(p) {
    return `${(p * 100).toFixed(2).replace(".", ",")} %`;
  }

  /** Panel top-5: español grande, inglés en segunda línea, % a la derecha. */
  function drawTop5(ctx, top5, prog, box, opts) {
    const { x, y, w, h, title } = box;
    const pad = 10;
    const titleH = title ? 26 : 6;
    ctx.save();
    ctx.fillStyle = "rgba(11,16,32,0.88)";
    ctx.fillRect(x, y, w, h);

    if (title) {
      ctx.font = `${Math.round(13 + w * 0.01)}px "CN Grotesk", sans-serif`;
      ctx.fillStyle = "#F4F1EA";
      ctx.fillText(title, x + pad, y + 20);
    }

    const rows = top5.slice(0, 5);
    const raw = rows.map((e) => e.prob ?? e.score ?? e.probability ?? 0);
    let probs = raw.slice();
    if (opts && opts.normalizeScores) {
      const sum = probs.reduce((a, b) => a + b, 0) || 1;
      probs = probs.map((p) => p / sum);
    }

    const rowH = (h - titleH - pad) / rows.length;
    const esPx = Math.round(Math.min(22, Math.max(14, 11 + w * 0.016)));
    const enPx = Math.round(Math.min(12, Math.max(9, 8 + w * 0.005)));
    const pctPx = Math.round(Math.min(14, Math.max(11, 9 + w * 0.007)));

    rows.forEach((entry, i) => {
      const reveal = Math.min(1, Math.max(0, prog * (rows.length + 1) - i));
      if (reveal <= 0) return;
      const lab = byId(entry.id ?? entry.idx ?? entry.class);
      const p = probs[i] * reveal;
      const ry = y + titleH + i * rowH;
      const barY = ry + rowH * 0.62;
      const barH = Math.max(6, rowH * 0.22);
      const barW = (w - pad * 2) * Math.min(1, probs[i]) * reveal;

      ctx.fillStyle = i === 0 ? "rgba(0,229,199,0.32)" : "rgba(138,147,166,0.2)";
      ctx.fillRect(x + pad, barY, barW, barH);

      const pct = pctText(probs[i]);
      ctx.font = `600 ${esPx}px "CN Inter", sans-serif`;
      ctx.fillStyle = "#F4F1EA";
      const es = lab.es;
      const esMax = w - pad * 2 - ctx.measureText(pct).width - 8;
      let esDraw = es;
      while (esDraw.length > 2 && ctx.measureText(esDraw + "…").width > esMax) {
        esDraw = esDraw.slice(0, -1);
      }
      if (esDraw !== es) esDraw += "…";
      ctx.fillText(esDraw, x + pad, ry + esPx + 2);

      ctx.font = `${pctPx}px "CN Mono", monospace`;
      ctx.fillStyle = i === 0 ? "#00E5C7" : "#8A93A6";
      ctx.textAlign = "right";
      ctx.fillText(pct, x + w - pad, ry + esPx + 2);
      ctx.textAlign = "left";

      ctx.font = `${enPx}px "CN Inter", sans-serif`;
      ctx.fillStyle = "#8A93A6";
      let en = lab.en;
      const enMax = w - pad * 2;
      while (en.length > 4 && ctx.measureText(en + "…").width > enMax) {
        en = en.slice(0, -1);
      }
      if (en !== lab.en) en += "…";
      ctx.fillText(en, x + pad, ry + esPx + enPx + 6);
    });
    ctx.restore();
  }

  global.ImageNetLabels = { load, byId, drawTop5 };
})(window);