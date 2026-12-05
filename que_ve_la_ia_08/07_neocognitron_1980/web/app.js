/* Neocognitron · Fukushima (1980). CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    neo_01_desplazamiento: { dur: 5.5, cite: "Capas S/C · Fukushima (1980)" },
    neo_02_sin_maestro: { dur: 4.3, cite: "Aprendizaje sin etiquetas · Neocognitron" },
  };

  let data = null;

  function fetchNeo(opts) {
    if (!opts.capture && data) return Promise.resolve(data);
    return fetch("../precompute/out/neo.json")
      .then((r) => {
        if (!r.ok) throw new Error("neo.json");
        return r.json();
      })
      .then((j) => {
        data = j;
        return j;
      });
  }

  function drawRaster(ctx, pixels, x, y, side) {
    const g = pixels.length;
    const cell = side / g;
    for (let j = 0; j < g; j++) {
      for (let i = 0; i < g; i++) {
        const v = pixels[j][i];
        const c = Math.round(244 * v + 11 * (1 - v));
        ctx.fillStyle = `rgb(${c},${Math.round(c * 0.97)},${Math.round(c * 0.88)})`;
        ctx.fillRect(x + i * cell, y + j * cell, cell + 0.5, cell + 0.5);
      }
    }
    ctx.strokeStyle = "rgba(138,147,166,0.5)";
    ctx.strokeRect(x, y, side, side);
  }

  function drawBar(ctx, x, y, w, h, t, col) {
    ctx.fillStyle = "rgba(138,147,166,0.25)";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col;
    ctx.fillRect(x, y + h * (1 - t), w, h * t);
  }

  function sceneShift(opts, ctx) {
    return {
      async load() {
        await fetchNeo(opts);
      },
      render(st) {
        const { w: W, h: H } = opts;
        const u = st.content;
        const curve = data.shift_curve;
        const idx = Math.min(curve.length - 1, Math.floor(u * (curve.length - 1)));
        const sample = curve[idx];
        const sMax = Math.max(...curve.map((c) => c.s0_energy));
        const cMax = Math.max(...curve.map((c) => c.c0_peak)) || 1;

        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        const side = Math.min(W, H) * 0.38;
        const lx = W * 0.08;
        const ly = H * 0.22;
        drawRaster(ctx, sample.pixels, lx, ly, side);

        const bx = W * 0.52;
        const by = H * 0.25;
        const bw = W * 0.36;
        const bh = H * 0.12;
        drawBar(ctx, bx, by, bw * 0.45, bh, sample.s0_energy / sMax, CN.coral);
        drawBar(ctx, bx + bw * 0.55, by, bw * 0.45, bh, sample.c0_peak / cMax, CN.cian);
        ctx.font = `${Math.round(14 + W * 0.004)}px "CN Mono", monospace`;
        ctx.fillStyle = CN.gris;
        ctx.fillText("S (posición)", bx, by - 10);
        ctx.fillText("C (agrupado)", bx + bw * 0.55, by - 10);

        ctx.strokeStyle = CN.ocre;
        ctx.lineWidth = 2;
        ctx.beginPath();
        curve.forEach((c, i) => {
          const x = lx + (i / (curve.length - 1)) * side;
          const y = ly + side + 40 + (1 - c.c0_peak / cMax) * 60;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: "Desplazar el dígito: S cambia, C se estabiliza" }],
          counters: [{ text: `Δx ${sample.dx}` }, { text: `pico C ${sample.c0_peak.toFixed(2)}` }],
          cite: SCENES.neo_01_desplazamiento.cite,
        });
        vignette(ctx, W, H, 0.05);
      },
    };
  }

  function sceneUnsup(opts, ctx) {
    return {
      async load() {
        await fetchNeo(opts);
      },
      render(st) {
        const { w: W, h: H } = opts;
        const u = st.content;
        const steps = data.unsup_curve;
        const k = Math.min(steps.length - 1, Math.floor(u * steps.length));
        const step = steps[k] || steps[steps.length - 1];
        const kernels = data.kernels_s0[step.winner];

        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        const kSide = Math.min(W, H) * 0.22;
        const kx = W * 0.12;
        const ky = H * 0.28;
        const cell = kSide / kernels.length;
        for (let j = 0; j < kernels.length; j++) {
          for (let i = 0; i < kernels[j].length; i++) {
            const v = (kernels[j][i] + 1) * 0.5;
            const r = Math.round(11 + v * 233);
            const g = Math.round(16 + v * 213);
            const b = Math.round(32 + v * 167);
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.fillRect(kx + i * cell, ky + j * cell, cell + 0.5, cell + 0.5);
          }
        }

        const samp = data.sample_digits[k % data.sample_digits.length];
        drawRaster(ctx, samp.pixels, W * 0.45, H * 0.25, kSide * 1.4);

        ctx.strokeStyle = CN.cian;
        ctx.lineWidth = 2;
        ctx.beginPath();
        steps.slice(0, k + 1).forEach((s, i) => {
          const x = W * 0.12 + (i / (steps.length - 1)) * W * 0.75;
          const y = H * 0.78 - s.activation * H * 0.18;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: "Sin maestro: el mapa S gana por competencia" }],
          counters: [
            { text: `paso ${step.step}` },
            { text: `plano ${step.winner}` },
          ],
          cite: SCENES.neo_02_sin_maestro.cite,
        });
        vignette(ctx, W, H, 0.05);
      },
    };
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx) {
      if (opts.scene === "neo_02_sin_maestro") return sceneUnsup(opts, ctx);
      return sceneShift(opts, ctx);
    },
  });
})();