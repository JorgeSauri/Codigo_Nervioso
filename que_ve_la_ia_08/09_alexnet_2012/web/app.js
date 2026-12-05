/* AlexNet 2012. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    alx_01_arquitectura: { dur: 8.6, cite: "AlexNet · Krizhevsky et al. (2012)" },
    alx_02_profundidad: { dur: 2.9, cite: "8 capas aprendibles" },
    alx_03_conv1_parrilla: { dur: 5.3, cite: "Conv1 · pesos reales" },
    alx_04_conv1_orientaciones: { dur: 5.5, cite: "FREQUENCY- AND ORIENTATION-SELECTIVE KERNELS" },
    alx_05_conv1_color: { dur: 5.5, cite: "COLORED BLOBS · Krizhevsky et al. (2012)" },
    alx_06_foto_pisos: { dur: 9.5, cite: "Activaciones medidas · foto CC" },
  };

  let meta = null;
  let filters = null;
  let activs = null;
  let photo = null;

  function loadAlx(opts) {
    return Promise.all([
      fetch("../precompute/out/meta.json").then((r) => r.json()),
      fetch("../precompute/out/conv1_filters.json").then((r) => r.json()),
      fetch("../precompute/out/activations.json").then((r) => r.json()),
      ImageNetLabels.load(),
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

  function drawFilterGridAnim(ctx, opts, subset, u, t, title) {
    const { w: W, h: H } = opts;
    const cols = 8;
    const rows = Math.ceil(subset.length / cols);
    const cell = Math.min((W * 0.9) / cols, (H * 0.55) / rows);
    const ox = (W - cell * cols) / 2;
    const oy = H * 0.16;
    const active = Math.floor(u * subset.length) % subset.length;
    subset.forEach((f, idx) => {
      const i = idx % cols;
      const j = (idx / cols) | 0;
      const ch = f.length;
      const cw = f[0].length;
      const img = ctx.createImageData(cw, ch);
      const boost = idx === active ? 1.25 : 0.9 + 0.1 * EP08Motion.ping(t + idx * 0.05, 1.5);
      for (let jj = 0; jj < ch; jj++) {
        for (let ii = 0; ii < cw; ii++) {
          const v = f[jj][ii];
          const o = (jj * cw + ii) * 4;
          img.data[o] = Math.min(255, v[0] * 255 * boost);
          img.data[o + 1] = Math.min(255, v[1] * 255 * boost);
          img.data[o + 2] = Math.min(255, v[2] * 255 * boost);
          img.data[o + 3] = 255;
        }
      }
      const tmp = document.createElement("canvas");
      tmp.width = cw;
      tmp.height = ch;
      tmp.getContext("2d").putImageData(img, 0, 0);
      ctx.drawImage(tmp, ox + i * cell, oy + j * cell, cell - 2, cell - 2);
      if (idx === active) {
        ctx.strokeStyle = CN.cian;
        ctx.strokeRect(ox + i * cell - 1, oy + j * cell - 1, cell, cell);
      }
    });
    drawOverlay(ctx, {
      w: W,
      h: H,
      formato: opts.formato,
      lines: [{ text: title }],
      counters: [{ text: meta?.label || "" }],
      cite: "Krizhevsky, Sutskever y Hinton (2012)",
    });
    vignette(ctx, W, H, 0.04);
  }

  function drawDepthBar(ctx, W, H, u, t) {
    const layers = ["input", "conv1", "conv2", "conv3", "conv4", "conv5", "fc"];
    const x0 = W * 0.12;
    const y0 = H * 0.35;
    const dy = H * 0.08;
    layers.forEach((lab, i) => {
      const t0 = Math.min(1, Math.max(0, u * layers.length - i));
      const pulse = t0 * (0.85 + 0.15 * EP08Motion.ping(t, 1.2 + i * 0.1));
      ctx.fillStyle = `rgba(255,107,74,${0.2 + 0.8 * pulse})`;
      ctx.fillRect(x0, y0 + i * dy, W * 0.5 * pulse, dy - 8);
      ctx.fillStyle = CN.papel;
      ctx.font = "16px CN Grotesk, sans-serif";
      ctx.fillText(lab, x0 + W * 0.52, y0 + i * dy + 20);
    });
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx, canvas, clock) {
      return {
        load: () => loadAlx(opts),
        render(st, clock) {
          const { w: W, h: H } = opts;
          const u = st.content;
          const t = clock.t;
          const s = opts.scene;
          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);

          if (s === "alx_01_arquitectura" || s === "alx_02_profundidad") {
            drawDepthBar(ctx, W, H, s === "alx_02_profundidad" ? 1 : u, t);
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: s === "alx_01_arquitectura" ? "CNN profunda" : "Más capas, más abstracción" }],
              counters: [{ text: `${meta.params.toLocaleString()} parámetros` }],
              cite: SCENES[s].cite,
            });
            vignette(ctx, W, H, 0.04);
            return;
          }

          if (s === "alx_03_conv1_parrilla") {
            drawFilterGridAnim(ctx, opts, filters, u, t, "Parrilla conv1 (11×11)");
            return;
          }
          if (s === "alx_04_conv1_orientaciones") {
            drawFilterGridAnim(ctx, opts, filters.slice(0, Math.min(48, filters.length)), u, t, "Frecuencia y orientación");
            return;
          }
          if (s === "alx_05_conv1_color") {
            const half = (filters.length / 2) | 0;
            drawFilterGridAnim(ctx, opts, filters.slice(half), u, t, "Manchas de color (grupos)");
            return;
          }

          const pad = W * 0.06;
          const iw = W - pad * 2;
          const ih = H * 0.42;
          const y = H * 0.12;
          const zoom = 1 + 0.04 * u;
          if (photo) {
            const zw = iw * zoom;
            const zh = ih * zoom;
            ctx.drawImage(photo, pad - (zw - iw) / 2, y - (zh - ih) / 2, zw, zh);
          }
          const layerNames = ["conv1", "conv2", "conv3", "conv4", "conv5"];
          const stage = Math.min(layerNames.length - 1, Math.floor(u * layerNames.length * 1.2));
          const maps = activs[layerNames[stage]] || activs.conv1 || [];
          const cols = 4;
          const cell = W * 0.16;
          maps.slice(0, 8).forEach((m, idx) => {
            const pulse = 0.6 + 0.4 * EP08Motion.ping(t + idx * 0.15, 1.6);
            EP08.fillHeatmap(
              ctx,
              m.flat().map((v) => v * pulse),
              pad + (idx % cols) * (cell + 6),
              y + ih + 16 + ((idx / cols) | 0) * (cell + 6),
              cell,
              cell,
              m[0].length,
              m.length
            );
          });
          ImageNetLabels.drawTop5(ctx, meta.top5 || [], u, {
            x: W * 0.58,
            y: H * 0.14,
            w: W * 0.36,
            h: H * 0.55,
            title: `Piso ${layerNames[stage]}`,
          });
          drawOverlay(ctx, {
            w: W,
            h: H,
            formato: opts.formato,
            lines: [{ text: "Lo que queda de la imagen en cada piso" }],
            cite: SCENES.alx_06_foto_pisos.cite,
          });
          vignette(ctx, W, H, 0.04);
        },
      };
    },
  });
})();