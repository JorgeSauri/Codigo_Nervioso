/* ViT · atención entre parches. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    vit_01_parches: { dur: 8.0, cite: "Vision Transformer · Dosovitskiy et al. (2021)" },
    vit_02_atencion_entre_parches: { dur: 5.5, cite: "Self-attention · ViT" },
    vit_03_mapa_atencion: { dur: 6.2, cite: "Mapa CLS→parches · google/vit-base-patch16-224" },
  };

  let data = null;
  let img = null;

  function loadVit(opts) {
    if (!opts.capture && data) return Promise.resolve(data);
    return fetch("../precompute/out/vit.json")
      .then((r) => r.json())
      .then((j) => {
        data = j;
        return new Promise((res) => {
          img = new Image();
          img.onload = () => res(j);
          img.src = `data:${j.image_mime};base64,${j.image_b64}`;
        });
      });
  }

  function drawImagePatches(ctx, x, y, w, h, u, showGrid) {
    if (!img) return;
    ctx.drawImage(img, x, y, w, h);
    if (!showGrid) return;
    const g = data.meta.grid;
    const cellW = w / g;
    const cellH = h / g;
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

  function scenePatches(opts, ctx) {
    return {
      load: () => loadVit(opts),
      render(st) {
        const { w: W, h: H } = opts;
        const u = st.content;
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        const pad = W * 0.08;
        const iw = W - pad * 2;
        const ih = opts.formato === "9x16" ? H * 0.45 : H * 0.62;
        const iy = H * 0.18;
        drawImagePatches(ctx, pad, iy, iw, ih, u, true);
        const pred = data.predictions[0];
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [
            { text: "La imagen se trocea en parches fijos" },
            { text: `Predicción: ${pred ? pred.label.split(",")[0] : "—"}` },
          ],
          counters: [{ text: `parches ${data.meta.grid}×${data.meta.grid}` }],
          cite: SCENES.vit_01_parches.cite,
        });
        vignette(ctx, W, H, 0.04);
      },
    };
  }

  function sceneMatrix(opts, ctx) {
    return {
      load: () => loadVit(opts),
      render(st) {
        const { w: W, h: H } = opts;
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        EP08.fillHeatmap(ctx, data.patch_matrix.flat(), W * 0.1, H * 0.15, W * 0.8, H * 0.65, data.matrix_labels, data.matrix_labels);
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: "Cada parche mira a los demás (atención)" }],
          counters: [{ text: "matriz parche↔parche (promedio)" }],
          cite: SCENES.vit_02_atencion_entre_parches.cite,
        });
        vignette(ctx, W, H, 0.05);
      },
    };
  }

  function sceneHeatmap(opts, ctx) {
    return {
      load: () => loadVit(opts),
      render(st) {
        const { w: W, h: H } = opts;
        const u = st.content;
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        const pad = W * 0.06;
        const iw = W - pad * 2;
        const ih = opts.formato === "9x16" ? H * 0.42 : H * 0.55;
        const iy = H * 0.14;
        drawImagePatches(ctx, pad, iy, iw, ih, u, false);
        const g = data.meta.grid;
        const att = data.cls_attention;
        const cellW = iw / g;
        const cellH = ih / g;
        for (let j = 0; j < g; j++) {
          for (let i = 0; i < g; i++) {
            const v = att[j][i] ?? 0;
            const [r, gb, b] = EP08.heatStops(v * (0.35 + u * 0.65));
            ctx.fillStyle = `rgba(${r},${gb},${b},${0.25 + v * 0.55})`;
            ctx.fillRect(pad + i * cellW, iy + j * cellH, cellW + 0.5, cellH + 0.5);
          }
        }
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: "¿A qué parches mira el token CLS?" }],
          counters: [{ text: "última capa · cabezas promedio" }],
          cite: SCENES.vit_03_mapa_atencion.cite,
        });
        vignette(ctx, W, H, 0.04);
      },
    };
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx) {
      if (opts.scene === "vit_02_atencion_entre_parches") return sceneMatrix(opts, ctx);
      if (opts.scene === "vit_03_mapa_atencion") return sceneHeatmap(opts, ctx);
      return scenePatches(opts, ctx);
    },
  });
})();