/* AlexNet 2012 · torchvision. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    alx_01_arquitectura: { dur: 8.6, cite: "AlexNet · Krizhevsky et al. (2012)" },
    alx_02_profundidad: { dur: 2.9, cite: "8 capas aprendibles" },
    alx_03_conv1_parrilla: { dur: 5.3, cite: "Conv1 · 64 filtros torchvision" },
    alx_04_conv1_orientaciones: { dur: 5.5, cite: "Orientación y borde" },
    alx_05_conv1_color: { dur: 5.5, cite: "Color opuesto" },
    alx_06_foto_pisos: { dur: 9.5, cite: "Activaciones en foto real" },
  };

  let meta = null;
  let filters = null;
  let activs = null;
  let photo = null;

  function loadAlx(opts) {
    if (!opts.capture && meta) return Promise.resolve();
    return Promise.all([
      fetch("../precompute/out/meta.json").then((r) => r.json()),
      fetch("../precompute/out/conv1_filters.json").then((r) => r.json()),
      fetch("../precompute/out/activations.json").then((r) => r.json()),
    ]).then(([m, f, a]) => {
      meta = m;
      filters = f;
      activs = a;
      return new Promise((res) => {
        photo = new Image();
        photo.onload = () => res();
        photo.src = "../precompute/out/input.jpg";
      });
    });
  }

  function drawDepthBar(ctx, W, H, u) {
    const layers = ["input", "conv1", "conv2", "conv3", "conv4", "conv5", "fc"];
    const x0 = W * 0.12;
    const y0 = H * 0.35;
    const dy = H * 0.08;
    layers.forEach((lab, i) => {
      const t = Math.min(1, Math.max(0, u * layers.length - i));
      ctx.fillStyle = `rgba(255,107,74,${0.2 + 0.8 * t})`;
      ctx.fillRect(x0, y0 + i * dy, W * 0.5 * t, dy - 8);
      ctx.fillStyle = CN.papel;
      ctx.font = "16px CN Grotesk, sans-serif";
      ctx.fillText(lab, x0 + W * 0.52, y0 + i * dy + 20);
    });
  }

  function drawFilterGrid(ctx, opts, subset, title) {
    const { w: W, h: H } = opts;
    const cols = 8;
    const rows = 8;
    const cell = Math.min((W * 0.9) / cols, (H * 0.55) / rows);
    const ox = (W - cell * cols) / 2;
    const oy = H * 0.16;
    subset.forEach((f, idx) => {
      const i = idx % cols;
      const j = (idx / cols) | 0;
      const ch = f.length;
      const cw = f[0].length;
      const img = ctx.createImageData(cw, ch);
      for (let jj = 0; jj < ch; jj++) {
        for (let ii = 0; ii < cw; ii++) {
          const v = f[jj][ii];
          const o = (jj * cw + ii) * 4;
          img.data[o] = v[0] * 255;
          img.data[o + 1] = v[1] * 255;
          img.data[o + 2] = v[2] * 255;
          img.data[o + 3] = 255;
        }
      }
      const tmp = document.createElement("canvas");
      tmp.width = cw;
      tmp.height = ch;
      tmp.getContext("2d").putImageData(img, 0, 0);
      ctx.drawImage(tmp, ox + i * cell, oy + j * cell, cell - 2, cell - 2);
    });
    drawOverlay(ctx, {
      w: W,
      h: H,
      formato: opts.formato,
      lines: [{ text: title }],
      counters: [{ text: meta?.label || "" }],
      cite: SCENES[opts.scene].cite,
    });
    vignette(ctx, W, H, 0.04);
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx) {
      return {
        load: () => loadAlx(opts),
        render(st) {
          const { w: W, h: H } = opts;
          const u = st.content;
          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);
          const s = opts.scene;
          if (s === "alx_01_arquitectura") {
            drawDepthBar(ctx, W, H, u);
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "CNN profunda: conv → pool → conv… → FC" }],
              counters: [{ text: `${meta.params.toLocaleString()} params` }],
              cite: SCENES.alx_01_arquitectura.cite,
            });
          } else if (s === "alx_02_profundidad") {
            drawDepthBar(ctx, W, H, 1);
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "Profundidad: más capas, más abstracción" }],
              cite: SCENES.alx_02_profundidad.cite,
            });
          } else if (s === "alx_03_conv1_parrilla") {
            drawFilterGrid(ctx, opts, filters, "Parrilla conv1 (11×11)");
          } else if (s === "alx_04_conv1_orientaciones") {
            drawFilterGrid(ctx, opts, filters.slice(0, 32), "Filtros tipo borde/orientación");
          } else if (s === "alx_05_conv1_color") {
            drawFilterGrid(ctx, opts, filters.slice(32), "Filtros de color");
          } else {
            const pad = W * 0.08;
            const iw = W - pad * 2;
            const ih = H * 0.48;
            const y = H * 0.14;
            if (photo) ctx.drawImage(photo, pad, y, iw, ih);
            const maps = activs.conv1 || [];
            const cols = 4;
            const cell = W * 0.17;
            maps.slice(0, 8).forEach((m, idx) => {
              EP08.fillHeatmap(
                ctx,
                m.flat(),
                pad + (idx % cols) * (cell + 6),
                y + ih + 24 + ((idx / cols) | 0) * (cell + 6),
                cell,
                cell,
                m[0].length,
                m.length
              );
            });
            const top = meta.top5?.[0];
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "Activaciones conv1 sobre la foto" }],
              counters: top ? [{ text: `top clase ${top.idx}` }] : [],
              cite: SCENES.alx_06_foto_pisos.cite,
            });
          }
          if (s !== "alx_03_conv1_parrilla" && s !== "alx_04_conv1_orientaciones" && s !== "alx_05_conv1_color") {
            vignette(ctx, W, H, 0.04);
          }
        },
      };
    },
  });
})();