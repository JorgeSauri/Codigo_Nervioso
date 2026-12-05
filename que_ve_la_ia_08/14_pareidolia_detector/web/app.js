/* Pareidolia vs BlazeFace (MediaPipe). CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    par_01_tablero_intro: { dur: 4.4, cite: "Pareidolia visual" },
    par_02_detector_humano: { dur: 5.1, cite: "MediaPipe BlazeFace" },
    par_03_humano_vs_detector: { dur: 6.0, cite: "Humano vs detector" },
  };

  let data = null;
  const imgs = {};

  function loadPar(opts) {
    if (!opts.capture && data) return Promise.resolve(data);
    return fetch("../precompute/out/pareidolia.json").then((r) => r.json()).then((j) => {
      data = j;
      return Promise.all(
        j.items.map(
          (it) =>
            new Promise((res) => {
              const im = new Image();
              im.onload = () => {
                imgs[it.id] = im;
                res();
              };
              im.src = `data:image/png;base64,${it.image_b64}`;
            })
        )
      ).then(() => j);
    });
  }

  function drawItem(ctx, opts, item, showBoxes, u) {
    const { w: W, h: H } = opts;
    const pad = W * 0.06;
    const iw = W - pad * 2;
    const ih = opts.formato === "9x16" ? H * 0.42 : H * 0.55;
    const y = H * 0.16;
    const im = imgs[item.id];
    if (im) ctx.drawImage(im, pad, y, iw, ih);
    if (showBoxes) {
      item.faces.forEach((f) => {
        const [x0, y0, x1, y1] = f.bbox_px;
        const sx = iw / item.width;
        const sy = ih / item.height;
        ctx.strokeStyle = CN.coral;
        ctx.lineWidth = 3;
        ctx.strokeRect(pad + x0 * sx, y + y0 * sy, (x1 - x0) * sx, (y1 - y0) * sy);
        ctx.fillStyle = CN.papel;
        ctx.font = "14px CN Mono, monospace";
        ctx.fillText(`${f.score}`, pad + x0 * sx, y + y0 * sy - 6);
      });
    }
    return { pad, y, iw, ih };
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx) {
      return {
        load: () => loadPar(opts),
        render(st) {
          if (!data) return;
          const { w: W, h: H } = opts;
          const u = st.content;
          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);
          const s = opts.scene;
          if (s === "par_01_tablero_intro") {
            const gap = W * 0.04;
            const cw = (W - gap * 3) / 2;
            const ch = H * 0.35;
            data.items.forEach((it, idx) => {
              const col = idx % 2;
              const row = (idx / 2) | 0;
              const x = gap + col * (cw + gap);
              const y = H * 0.18 + row * (ch + gap);
              if (imgs[it.id]) ctx.drawImage(imgs[it.id], x, y, cw, ch);
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: data.labels_es.par_01_tablero_intro }],
              cite: SCENES.par_01_tablero_intro.cite,
            });
          } else if (s === "par_02_detector_humano") {
            const it = data.items[1] || data.items[0];
            drawItem(ctx, opts, it, true, u);
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: data.labels_es.par_02_detector_humano }],
              counters: [{ text: `${it.face_count} rostro(s)` }, { text: data.model }],
              cite: SCENES.par_02_detector_humano.cite,
            });
          } else {
            const pare = data.items[0];
            const real = data.items[1] || pare;
            const gap = W * 0.04;
            const cw = (W - gap * 3) / 2;
            const ch = H * 0.4;
            const y0 = H * 0.2;
            if (imgs[pare.id]) ctx.drawImage(imgs[pare.id], gap, y0, cw, ch);
            if (imgs[real.id]) ctx.drawImage(imgs[real.id], gap * 2 + cw, y0, cw, ch);
            real.faces.forEach((f) => {
              const sx = cw / real.width;
              const sy = ch / real.height;
              const [x0, y0b, x1, y1] = f.bbox_px;
              ctx.strokeStyle = CN.cian;
              ctx.strokeRect(gap * 2 + cw + x0 * sx, y0 + y0b * sy, (x1 - x0) * sx, (y1 - y0b) * sy);
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [
                { text: data.labels_es.par_03_humano_vs_detector },
                { text: `${pare.pareidolia_note} · detector: ${pare.face_count}` },
              ],
              counters: [{ text: real.pareidolia_note }],
              cite: SCENES.par_03_humano_vs_detector.cite,
            });
          }
          vignette(ctx, W, H, 0.05);
        },
      };
    },
  });
})();