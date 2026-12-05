/* ViT · atención entre parches. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    vit_01_parches: { dur: 8.0, cite: "ViT-B/16 · Dosovitskiy et al. (2021)" },
    vit_02_atencion_entre_parches: { dur: 5.5, cite: "Self-attention · ViT" },
    vit_03_mapa_atencion: { dur: 6.2, cite: "Mapa CLS→parches" },
  };

  let data = null;
  let img = null;

  function loadVit(opts) {
    const loads = [fetch("../precompute/out/vit.json").then((r) => r.json())];
    if (typeof ImageNetLabels !== "undefined") loads.push(ImageNetLabels.load());
    if (!opts.capture && data) return Promise.resolve(data);
    return Promise.all(loads).then(([j]) => {
      data = j;
      return new Promise((res) => {
        img = new Image();
        img.onload = () => res(j);
        img.src = `data:${j.image_mime};base64,${j.image_b64}`;
      });
    });
  }

  function glossEs(en) {
    if (!en) return "—";
    const map = {
      "drilling platform": "plataforma petrolífera",
      "offshore rig": "plataforma petrolífera",
      slug: "babosa marina",
      "sea slug": "babosa marina",
      coral: "formación coralina",
      "brain coral": "coral cerebro",
    };
    const low = en.toLowerCase();
    for (const [k, v] of Object.entries(map)) {
      if (low.includes(k)) return v;
    }
    return en.charAt(0).toUpperCase() + en.slice(1);
  }

  function drawTop5Vit(ctx, preds, prog, box) {
    const { x, y, w, h } = box;
    ctx.fillStyle = "rgba(11,16,32,0.9)";
    ctx.fillRect(x, y, w, h);
    preds.slice(0, 5).forEach((p, i) => {
      const reveal = Math.min(1, prog * 6 - i);
      if (reveal <= 0) return;
      const es = glossEs(p.label);
      const sc = p.score / 20;
      const bar = w * Math.min(1, sc) * reveal;
      const ry = y + 10 + i * 22;
      ctx.fillStyle = i === 0 ? "rgba(0,229,199,0.4)" : "rgba(138,147,166,0.2)";
      ctx.fillRect(x + 8, ry + 12, bar - 8, 8);
      ctx.font = '12px "CN Inter", sans-serif';
      ctx.fillStyle = "#F4F1EA";
      ctx.fillText(es, x + 10, ry + 10);
      ctx.font = '10px "CN Inter", sans-serif';
      ctx.fillStyle = "#8A93A6";
      ctx.fillText(p.label.split(",")[0], x + 10, ry + 26);
    });
  }

  function drawImagePatches(ctx, x, y, w, h, u, showGrid, sep) {
    if (!img) return;
    const g = data.meta.grid;
    const cellW = w / g;
    const cellH = h / g;
    const spread = sep ? CN.easeStd(u) * 18 : 0;
    for (let j = 0; j < g; j++) {
      for (let i = 0; i < g; i++) {
        const dx = sep ? (i - g / 2) * spread * 0.02 : 0;
        const dy = sep ? (j - g / 2) * spread * 0.02 : 0;
        ctx.drawImage(
          img,
          (i / g) * img.width,
          (j / g) * img.height,
          img.width / g,
          img.height / g,
          x + i * cellW + dx,
          y + j * cellH + dy,
          cellW,
          cellH
        );
      }
    }
    if (!showGrid) return;
    ctx.strokeStyle = `rgba(0,229,199,${0.15 + u * 0.45})`;
    ctx.lineWidth = 1;
    for (let i = 0; i <= g; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * cellW, y);
      ctx.lineTo(x + i * cellW, y + h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + i * cellH);
      ctx.lineTo(x + w, y + i * cellH);
      ctx.stroke();
    }
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx, canvas, clock) {
      return {
        load: () => loadVit(opts),
        render(st, clock) {
          const { w: W, h: H } = opts;
          const u = st.content;
          const t = clock.t;
          const s = opts.scene;
          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);

          if (s === "vit_02_atencion_entre_parches") {
            const sweep = EP08Motion.ping(t, 3);
            EP08.fillHeatmap(
              ctx,
              data.patch_matrix.flat().map((v) => v * (0.5 + sweep * 0.5)),
              W * 0.1,
              H * 0.15,
              W * 0.8,
              H * 0.65,
              data.matrix_labels,
              data.matrix_labels
            );
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "Cada parche mira a los demás (atención)" }],
              cite: SCENES.vit_02_atencion_entre_parches.cite,
            });
          } else if (s === "vit_03_mapa_atencion") {
            const pad = W * 0.06;
            const iw = W - pad * 2;
            const ih = opts.formato === "9x16" ? H * 0.42 : H * 0.55;
            const iy = H * 0.14;
            drawImagePatches(ctx, pad, iy, iw, ih, u, false, false);
            const g = data.meta.grid;
            const att = data.cls_attention;
            const cellW = iw / g;
            const cellH = ih / g;
            for (let j = 0; j < g; j++) {
              for (let i = 0; i < g; i++) {
                const v = att[j][i] ?? 0;
                const wave = v * (0.35 + 0.65 * EP08Motion.ping(t + i * 0.05, 2));
                const [r, gb, b] = EP08.heatStops(wave * u);
                ctx.fillStyle = `rgba(${r},${gb},${b},${0.25 + wave * 0.55})`;
                ctx.fillRect(pad + i * cellW, iy + j * cellH, cellW + 0.5, cellH + 0.5);
              }
            }
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "¿A qué parches mira el token CLS?" }],
              cite: SCENES.vit_03_mapa_atencion.cite,
            });
          } else {
            const pad = W * 0.08;
            const iw = W - pad * 2;
            const ih = opts.formato === "9x16" ? H * 0.4 : H * 0.52;
            const iy = H * 0.14;
            drawImagePatches(ctx, pad, iy, iw, ih, u, true, true);
            const preds = data.predictions || [];
            drawTop5Vit(ctx, preds, u, {
              x: pad,
              y: iy + ih + 20,
              w: iw,
              h: opts.formato === "9x16" ? H * 0.22 : H * 0.18,
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "La imagen se trocea en parches fijos" }],
              counters: [{ text: `parches ${data.meta.grid}×${data.meta.grid}` }],
              cite: SCENES.vit_01_parches.cite,
            });
          }
          vignette(ctx, W, H, 0.04);
        },
      };
    },
  });
})();