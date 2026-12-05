/* FGSM · ResNet50. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    fgsm_01_concepto: { dur: 5.9, cite: "FGSM · Goodfellow et al. (2015)" },
    fgsm_02_nuestro_modelo: { dur: 6.0, cite: "ResNet-50 · torchvision" },
    fgsm_03_ruido_amplificado: { dur: 5.8, cite: "Perturbación L∞" },
    fgsm_04_barrido_epsilon: { dur: 6.0, cite: "Barrido de ε" },
  };

  let data = null;
  const imgs = {};

  function loadFgsm(opts) {
    return Promise.all([
      fetch("../precompute/out/fgsm.json").then((r) => r.json()),
      ImageNetLabels.load(),
    ]).then(([j]) => {
      data = j;
      return Promise.all(
        ["image_clean_b64", "image_adv_b64", "noise_b64"].map(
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

  function labelPair() {
    const c = ImageNetLabels.byId(data.pred_clean);
    const a = ImageNetLabels.byId(data.pred_adv);
    return { c, a };
  }

  function drawPair(ctx, opts, left, right, title, sub, u, t) {
    const { w: W, h: H } = opts;
    ctx.fillStyle = CN.navy;
    ctx.fillRect(0, 0, W, H);
    const pad = W * 0.05;
    const iw = (W - pad * 3) / 2;
    const ih = opts.formato === "9x16" ? H * 0.34 : H * 0.46;
    const y = H * 0.16;
    const pulse = 0.98 + 0.02 * EP08Motion.ping(t, 2);
    if (imgs[left]) ctx.drawImage(imgs[left], pad, y, iw * pulse, ih * pulse);
    if (imgs[right]) ctx.drawImage(imgs[right], pad * 2 + iw, y, iw * pulse, ih * pulse);
    const { c, a } = labelPair();
    ImageNetLabels.drawTop5(ctx, data.top5_clean, u, {
      x: pad,
      y: y + ih + 12,
      w: iw,
      h: H * 0.22,
      title: "Limpia",
    });
    ImageNetLabels.drawTop5(ctx, data.top5_adv, u, {
      x: pad * 2 + iw,
      y: y + ih + 12,
      w: iw,
      h: H * 0.22,
      title: "Adversaria",
    });
    drawOverlay(ctx, {
      w: W,
      h: H,
      formato: opts.formato,
      lines: [{ text: title }, { text: sub || "" }],
      counters: [{ text: `${c.es} → ${a.es}` }],
      cite: SCENES[opts.scene].cite,
    });
    vignette(ctx, W, H, 0.04);
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx, canvas, clock) {
      return {
        load: () => loadFgsm(opts),
        render(st, clock) {
          if (!data) return;
          const u = st.content;
          const t = clock.t;
          const s = opts.scene;
          const { w: W, h: H } = opts;
          if (s === "fgsm_01_concepto" || s === "fgsm_02_nuestro_modelo") {
            drawPair(
              ctx,
              opts,
              "image_clean_b64",
              "image_adv_b64",
              data.labels_es[s],
              s === "fgsm_02_nuestro_modelo" ? data.model : "+ ruido imperceptible",
              u,
              t
            );
          } else if (s === "fgsm_03_ruido_amplificado") {
            ctx.fillStyle = CN.navy;
            ctx.fillRect(0, 0, W, H);
            const pad = W * 0.1;
            const scan = EP08Motion.scanY(t, H * 0.5, 0.35);
            if (imgs.noise_b64) ctx.drawImage(imgs.noise_b64, pad, H * 0.18, W - pad * 2, H * 0.5);
            ctx.strokeStyle = CN.coral;
            ctx.beginPath();
            ctx.moveTo(pad, H * 0.18 + scan);
            ctx.lineTo(W - pad, H * 0.18 + scan);
            ctx.stroke();
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: data.labels_es.fgsm_03_ruido_amplificado }],
              counters: [{ text: `ε = ${data.epsilon_default} · ruido ×40 en pantalla` }],
              cite: SCENES.fgsm_03_ruido_amplificado.cite,
            });
            vignette(ctx, W, H, 0.05);
          } else {
            const sweep = data.sweep;
            const i = Math.min(sweep.length - 1, Math.floor(u * sweep.length));
            ctx.fillStyle = CN.navy;
            ctx.fillRect(0, 0, W, H);
            ctx.font = `${Math.round(W * 0.028)}px "CN Inter", sans-serif`;
            sweep.forEach((r, j) => {
              const lab = ImageNetLabels.byId(r.pred_class);
              const y = H * 0.22 + j * 38;
              const active = j === i;
              ctx.fillStyle = active ? CN.cian : CN.gris;
              ctx.fillText(
                `${active ? "▸" : " "} ε=${r.epsilon.toFixed(3)} → ${lab.es} (${lab.en}) · ${((r.confidence || 0) * 100).toFixed(1)}%`,
                W * 0.08,
                y
              );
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