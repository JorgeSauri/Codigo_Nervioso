/* DeepDream · pareidolia. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    dd_00_flash: { dur: 4.1, cite: "DeepDream · Mordvintsev, Olah y Tyka (2015)" },
    dd_01_foto_entrada: { dur: 3.8, cite: "GoogLeNet · torchvision" },
    dd_02_primera_iteracion: { dur: 2.0, cite: "Ascenso de gradiente sobre píxeles" },
    dd_03_iteraciones: { dur: 9.6, cite: "Iteraciones acumuladas" },
    dd_04_octavas: { dur: 6.3, cite: "Pirámide de escalas" },
    dd_05_horizonte: { dur: 7.1, cite: "Crop + dream" },
    dd_06_pareidolia_de_la_red: { dur: 10.3, cite: "Pareidolia inducida" },
    dd_07_neurona_optimizada: { dur: 10.3, cite: "Visualización de canal · estilo Olah/Distill" },
  };

  let meta = null;
  let manifest = null;
  const frameCache = {};
  let inputImg = null;

  function loadImg(url) {
    if (frameCache[url]) return Promise.resolve(frameCache[url]);
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        frameCache[url] = im;
        res(im);
      };
      im.onerror = rej;
      im.src = url;
    });
  }

  function loadData(opts) {
    if (!opts.capture && meta) return Promise.resolve();
    return Promise.all([
      fetch("../precompute/out/meta.json").then((r) => r.json()),
      fetch("../precompute/out/manifest.json").then((r) => r.json()),
    ]).then(([m, man]) => {
      meta = m;
      manifest = man;
      const urls = new Set(["../precompute/out/input_preview.jpg"]);
      Object.values(man.sequences || {}).forEach((seq) =>
        seq.forEach((p) => urls.add(`../precompute/out/${p}`))
      );
      return Promise.all([...urls].map(loadImg));
    }).then(() => {
      inputImg = frameCache["../precompute/out/input_preview.jpg"];
    });
  }

  function seqFor(key) {
    return manifest?.sequences?.[key] || [];
  }

  function pickFrame(seq, u) {
    if (!seq.length) return null;
    const i = Math.min(seq.length - 1, Math.floor(u * seq.length));
    return `../precompute/out/${seq[i]}`;
  }

  function optsH(H, opts) {
    return opts.formato === "9x16" ? H * 0.55 : H * 0.62;
  }

  function sceneFlash(opts, ctx) {
    return {
      load: () => loadData(opts),
      render(st) {
        const { w: W, h: H } = opts;
        const flash = Math.sin(st.content * Math.PI * 6) * 0.5 + 0.5;
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = `rgba(244,241,234,${0.08 + flash * 0.35})`;
        ctx.fillRect(0, 0, W, H);
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: meta?.labels_es?.dd_00_flash || "¿Y si la red soñara?" }],
          cite: SCENES.dd_00_flash.cite,
        });
      },
    };
  }

  function sceneInput(opts, ctx) {
    return {
      load: () => loadData(opts),
      render(st, clock) {
        const { w: W, h: H } = opts;
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        if (inputImg) {
          const pad = W * 0.08;
          const z = 1 + 0.08 * st.content;
          const iw = (W - pad * 2) * z;
          const ih = optsH(H, opts) * z;
          const ox = pad - (iw - (W - pad * 2)) / 2;
          const oy = H * 0.18 - (ih - optsH(H, opts)) / 2;
          ctx.drawImage(inputImg, ox, oy, iw, ih);
        }
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: meta?.labels_es?.dd_01_foto_entrada || "Foto de entrada" }],
          counters: [{ text: meta?.model || "GoogLeNet" }],
          cite: SCENES.dd_01_foto_entrada.cite,
        });
        vignette(ctx, W, H, 0.04);
      },
    };
  }

  function sceneAnim(opts, ctx, seqKey, labelKey, citeKey) {
    return {
      load: () => loadData(opts),
      render(st, clock) {
        const { w: W, h: H } = opts;
        const seq = seqFor(seqKey);
        const frac = st.content + 0.02 * Math.sin(clock.t * 2);
        const url = pickFrame(seq, Math.min(1, frac));
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        const im = url ? frameCache[url] : null;
        if (im) {
          const pad = W * 0.07;
          const iw = W - pad * 2;
          const ih = optsH(H, opts);
          ctx.drawImage(im, pad, H * 0.16, iw, ih);
        }
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: meta?.labels_es?.[labelKey] || "" }],
          counters: [{ text: `paso ${Math.floor(st.content * seq.length)}/${seq.length}` }],
          cite: SCENES[citeKey].cite,
        });
        vignette(ctx, W, H, 0.05);
      },
    };
  }

  function sceneOctaves(opts, ctx) {
    return sceneAnim(opts, ctx, "dd_04", "dd_04_octavas", "dd_04_octavas");
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx) {
      const s = opts.scene;
      if (s === "dd_00_flash") return sceneFlash(opts, ctx);
      if (s === "dd_01_foto_entrada") return sceneInput(opts, ctx);
      if (s === "dd_02_primera_iteracion") return sceneAnim(opts, ctx, "dd_02", "dd_02_primera_iteracion", "dd_02_primera_iteracion");
      if (s === "dd_03_iteraciones") return sceneAnim(opts, ctx, "dd_03", "dd_03_iteraciones", "dd_03_iteraciones");
      if (s === "dd_04_octavas") return sceneOctaves(opts, ctx);
      if (s === "dd_05_horizonte") return sceneAnim(opts, ctx, "dd_05", "dd_05_horizonte", "dd_05_horizonte");
      if (s === "dd_06_pareidolia_de_la_red") return sceneAnim(opts, ctx, "dd_06", "dd_06_pareidolia_de_la_red", "dd_06_pareidolia_de_la_red");
      if (s === "dd_07_neurona_optimizada") return sceneAnim(opts, ctx, "dd_07", "dd_07_neurona_optimizada", "dd_07_neurona_optimizada");
      return sceneInput(opts, ctx);
    },
  });
})();