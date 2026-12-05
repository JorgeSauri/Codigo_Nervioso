/* FGSM · ResNet50. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    fgsm_01_concepto: { dur: 5.9, cite: "FGSM · Goodfellow, Shlens y Szegedy (2015)" },
    fgsm_02_nuestro_modelo: { dur: 6.0, cite: "resnet50 · torchvision" },
    fgsm_03_ruido_amplificado: { dur: 5.8, cite: "Perturbación L∞" },
    fgsm_04_barrido_epsilon: { dur: 6.0, cite: "Barrido de ε" },
  };

  let data = null;
  const imgs = {};

  function loadFgsm(opts) {
    if (!opts.capture && data) return Promise.resolve(data);
    return fetch("../precompute/out/fgsm.json").then((r) => r.json()).then((j) => {
      data = j;
      const keys = ["image_clean_b64", "image_adv_b64", "noise_b64"];
      return Promise.all(
        keys.map(
          (k) =>
            new Promise((res) => {
              const im = new Image();
              im.onload = () => {
                imgs[k] = im;
                res();
              };
              im.src = `data:image/png;base64,${j[k]}`;
            })
        )
      ).then(() => j);
    });
  }

  function drawPair(ctx, opts, left, right, title, sub) {
    const { w: W, h: H } = opts;
    ctx.fillStyle = CN.navy;
    ctx.fillRect(0, 0, W, H);
    const pad = W * 0.05;
    const iw = (W - pad * 3) / 2;
    const ih = opts.formato === "9x16" ? H * 0.38 : H * 0.52;
    const y = H * 0.2;
    if (imgs[left]) ctx.drawImage(imgs[left], pad, y, iw, ih);
    if (imgs[right]) ctx.drawImage(imgs[right], pad * 2 + iw, y, iw, ih);
    drawOverlay(ctx, {
      w: W,
      h: H,
      formato: opts.formato,
      lines: [{ text: title }, { text: sub || "" }],
      counters: [
        { text: `limpio → clase ${data.pred_clean}` },
        { text: `adv → clase ${data.pred_adv}` },
      ],
      cite: SCENES[opts.scene].cite,
    });
    vignette(ctx, W, H, 0.04);
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx) {
      return {
        load: () => loadFgsm(opts),
        render(st) {
          if (!data) return;
          const u = st.content;
          const s = opts.scene;
          if (s === "fgsm_01_concepto") {
            drawPair(ctx, opts, "image_clean_b64", "image_adv_b64", data.labels_es.fgsm_01_concepto, "+ ruido imperceptible");
          } else if (s === "fgsm_02_nuestro_modelo") {
            drawPair(ctx, opts, "image_clean_b64", "image_adv_b64", data.labels_es.fgsm_02_nuestro_modelo, data.model);
          } else if (s === "fgsm_03_ruido_amplificado") {
            const { w: W, h: H } = opts;
            ctx.fillStyle = CN.navy;
            ctx.fillRect(0, 0, W, H);
            const pad = W * 0.1;
            const iw = W - pad * 2;
            const ih = H * 0.5;
            if (imgs.noise_b64) ctx.drawImage(imgs.noise_b64, pad, H * 0.18, iw, ih);
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: data.labels_es.fgsm_03_ruido_amplificado }],
              counters: [{ text: `ε = ${data.epsilon_default}` }],
              cite: SCENES.fgsm_03_ruido_amplificado.cite,
            });
            vignette(ctx, W, H, 0.05);
          } else {
            const { w: W, h: H } = opts;
            const sweep = data.sweep;
            const i = Math.min(sweep.length - 1, Math.floor(u * sweep.length));
            const row = sweep[i];
            ctx.fillStyle = CN.navy;
            ctx.fillRect(0, 0, W, H);
            ctx.font = `${Math.round(W * 0.04)}px "CN Mono", monospace`;
            ctx.fillStyle = CN.cian;
            sweep.forEach((r, j) => {
              const y = H * 0.25 + j * 36;
              const mark = j === i ? "▸" : " ";
              ctx.fillText(`${mark} ε=${r.epsilon.toFixed(3)} → clase ${r.pred_class}`, W * 0.12, y);
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: data.labels_es.fgsm_04_barrido_epsilon }],
              cite: SCENES.fgsm_04_barrido_epsilon.cite,
            });
            vignette(ctx, W, H, 0.04);
          }
        },
      };
    },
  });
})();