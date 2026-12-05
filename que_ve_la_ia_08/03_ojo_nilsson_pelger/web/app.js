/* Ojo · Nilsson & Pelger (1994). CC0 */
(function () {
  const { CN, mulberry32, drawOverlay, vignette } = CNCore;
  const STEPS = 1829;
  const GEN_PER_STEP = Math.log(1.01) / Math.log(1.00005);
  const TOTAL_YEARS = Math.floor(STEPS * GEN_PER_STEP);

  const CITE =
    "Un modelo de cámara óptica y selección cuantitativa · Nilsson & Pelger (1994)";

  const SCENES = {
    np_01_parche: { dur: 5.3, label: "Parche plano sensible a la luz" },
    np_02_informacion_espacial: { dur: 6.3, label: "La imagen exige información espacial" },
    np_03_ruta: { dur: 2.4, label: "Ruta: plano → copa → agujero → lente" },
    np_04_copa: { dur: 5.7, label: "La córnea se hunde en copa" },
    np_05_apertura: { dur: 3.2, label: "La apertura se cierra: menos luz, más nitidez" },
    np_06_lente: { dur: 3.4, label: "Índice gradual → lente esférica" },
    np_07_resultado: { dur: 4.7, label: "Imagen más nítida en la retina" },
    np_08_una_generacion: { dur: 7.2, label: "Un paso del 1 % apenas cambia la forma" },
    np_09_mil_ochocientos_pasos: { dur: 11.0, label: "1 829 pasos de refinamiento óptico" },
    np_10_cronometro: { dur: 6.5, label: "De parche plano a cámara con lente" },
    np_11_escena_gradual: { dur: 8.3, label: "De borroso a enfocado (PSF real)" },
  };

  function sceneProgress(id, u) {
    const map = {
      np_01_parche: { flat: 1, cup: 0, hole: 0, lens: 0 },
      np_02_informacion_espacial: { flat: 0.7, cup: 0.15, hole: 0, lens: 0 },
      np_03_ruta: { flat: 1 - u, cup: u * 0.5, hole: u * 0.35, lens: u * 0.2 },
      np_04_copa: { flat: 0.25, cup: 0.25 + u * 0.75, hole: 0, lens: 0 },
      np_05_apertura: { flat: 0.1, cup: 0.85, hole: 0.2 + u * 0.8, lens: 0 },
      np_06_lente: { flat: 0, cup: 0.75, hole: 0.5, lens: 0.15 + u * 0.85 },
      np_07_resultado: { flat: 0, cup: 0.55, hole: 0.35, lens: 0.95 },
      np_08_una_generacion: { flat: 0, cup: 0.5, hole: 0.3, lens: 0.4 + u * 0.35 },
      np_09_mil_ochocientos_pasos: { flat: 0, cup: 0.45, hole: 0.25, lens: 0.35 + u * 0.45 },
      np_10_cronometro: { flat: 0, cup: 0.4, hole: 0.2, lens: 0.5 + u * 0.35 },
      np_11_escena_gradual: { flat: 1 - u, cup: u * 0.75, hole: u * 0.55, lens: u },
    };
    return map[id] || map.np_01_parche;
  }

  function psfSigma(lensAmt) {
    return 12 - lensAmt * 10.2 + (1 - lensAmt) * 2.5;
  }

  function makeKernel(sigma, size) {
    const k = [];
    const c = (size - 1) / 2;
    let sum = 0;
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const dx = i - c;
        const dy = j - c;
        const v = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
        k.push(v);
        sum += v;
      }
    }
    return k.map((v) => v / sum);
  }

  function convolveGray(src, w, h, kernel, ks) {
    const out = new Float32Array(w * h);
    const r = (ks - 1) / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let acc = 0;
        for (let ky = 0; ky < ks; ky++) {
          for (let kx = 0; kx < ks; kx++) {
            const sx = Math.min(w - 1, Math.max(0, x + kx - r));
            const sy = Math.min(h - 1, Math.max(0, y + ky - r));
            acc += src[sy * w + sx] * kernel[ky * ks + kx];
          }
        }
        out[y * w + x] = acc;
      }
    }
    return out;
  }

  function buildGrille(cols, rows) {
    const data = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const stripe = (i % 8 < 4) ^ (j % 6 < 3) ? 1 : 0.12;
        data[j * cols + i] = stripe;
      }
    }
    return data;
  }

  function drawHeatGray(ctx, data, w, h, x, y, rw, rh) {
    const img = ctx.createImageData(Math.ceil(rw), Math.ceil(rh));
    const iw = img.width;
    const ih = img.height;
    for (let j = 0; j < ih; j++) {
      for (let i = 0; i < iw; i++) {
        const si = Math.min(w - 1, Math.floor((i / iw) * w));
        const sj = Math.min(h - 1, Math.floor((j / ih) * h));
        const v = data[sj * w + si];
        const idx = (j * iw + i) * 4;
        const g = Math.round(20 + v * 215);
        img.data[idx] = g;
        img.data[idx + 1] = g + 8;
        img.data[idx + 2] = g + 18;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, x, y, 0, 0, rw, rh);
  }

  function drawEyeSection(ctx, x, y, w, h, morph, uAnim) {
    const { flat, cup, hole, lens } = morph;
  const tissue = CN.papel;
    const retina = CN.coral;
    const fluid = "rgba(0,229,199,0.12)";
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = CN.navy;
    ctx.fillRect(0, 0, w, h);
    const baseY = h * 0.82;
    const rimH = h * (0.22 + flat * 0.06);
    const cupD = cup * h * 0.38;
    const holeW = hole * w * 0.11;

    ctx.fillStyle = tissue;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.lineTo(0, baseY - rimH);
    ctx.bezierCurveTo(w * 0.2, baseY - rimH - cupD * 0.3, w * 0.45, baseY - rimH - cupD, w * 0.5, baseY - rimH - cupD * 1.05);
    ctx.bezierCurveTo(w * 0.55, baseY - rimH - cupD, w * 0.8, baseY - rimH - cupD * 0.3, w, baseY - rimH);
    ctx.lineTo(w, baseY);
    ctx.closePath();
    ctx.fill();

    if (hole > 0.05) {
      ctx.fillStyle = CN.navy;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, baseY - rimH - cupD * 0.55, Math.max(4, holeW), cupD * 0.35 * hole, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (lens > 0.05) {
      const lg = ctx.createRadialGradient(w * 0.5, baseY - rimH - cupD * 0.5, 4, w * 0.5, baseY - rimH - cupD * 0.5, w * 0.14);
      lg.addColorStop(0, `rgba(0,229,199,${0.15 + lens * 0.35})`);
      lg.addColorStop(0.55, `rgba(232,197,71,${0.2 + lens * 0.4})`);
      lg.addColorStop(1, "rgba(11,16,32,0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, baseY - rimH - cupD * 0.52, w * (0.06 + lens * 0.07), cupD * (0.35 + lens * 0.2), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = fluid;
    ctx.fillRect(0, baseY - rimH - cupD * 0.2, w, cupD * 0.85);

    ctx.strokeStyle = retina;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, baseY);
    ctx.quadraticCurveTo(w * 0.5, baseY + 6 + cup * 4, w * 0.92, baseY);
    ctx.stroke();

    const rayN = 5;
    ctx.strokeStyle = "rgba(0,229,199,0.45)";
    ctx.lineWidth = 1.5;
    for (let r = 0; r < rayN; r++) {
      const t = r / (rayN - 1);
      const rx = w * (0.2 + t * 0.6);
      ctx.beginPath();
      ctx.moveTo(rx, 8);
      const focusY = baseY - rimH - cupD * (0.35 + lens * 0.25);
      ctx.lineTo(w * 0.5 + (rx - w * 0.5) * (0.25 - lens * 0.18), focusY);
      ctx.lineTo(w * 0.5 + (rx - w * 0.5) * 0.08, baseY - 2);
      ctx.stroke();
    }

    if (uAnim > 0 && flat > 0.2) {
      ctx.fillStyle = CN.ocre;
      ctx.font = `600 ${Math.round(h * 0.05)}px "CN Grotesk", sans-serif`;
      ctx.fillText("luz", w * 0.04, h * 0.12);
    }
    ctx.restore();
  }

  function drawRouteStrip(ctx, x, y, w, h, u) {
    const stages = ["Plano", "Copa", "Pinhole", "Lente"];
    const gap = w / stages.length;
    stages.forEach((lab, i) => {
      const cx = x + gap * i + gap * 0.5;
      const morph = [
        { flat: 1, cup: 0, hole: 0, lens: 0 },
        { flat: 0.2, cup: 1, hole: 0, lens: 0 },
        { flat: 0.1, cup: 0.85, hole: 1, lens: 0 },
        { flat: 0, cup: 0.55, hole: 0.35, lens: 1 },
      ][i];
      const hi = u * (stages.length - 1);
      const on = hi >= i - 0.3;
      ctx.globalAlpha = on ? 1 : 0.35;
      drawEyeSection(ctx, cx - gap * 0.38, y, gap * 0.76, h, morph, 0);
      ctx.fillStyle = on ? CN.cian : CN.gris;
      ctx.font = `${Math.round(14 + w * 0.004)}px "CN Mono", monospace`;
      ctx.textAlign = "center";
      ctx.fillText(lab, cx, y + h + 28);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    });
  }

  EP08.bootEp08({
    meta: { dur: 6, cite: CITE },
    scenes: SCENES,
    create(opts, ctx, canvas, clock, sceneMeta) {
      const sceneId = SCENES[opts.scene] ? opts.scene : "np_01_parche";
      const grilleCols = 96;
      const grilleRows = 64;
      const grille = buildGrille(grilleCols, grilleRows);
      const kernelSize = 17;
      let cachedSigma = -1;
      let cachedBlur = grille;
      const blurBank = (sig) => {
        const ks = 21;
        return convolveGray(grille, grilleCols, grilleRows, makeKernel(sig, ks), ks);
      };
      const rawFlat = blurBank(22);
      let flatSum = 0;
      for (let k = 0; k < rawFlat.length; k++) flatSum += rawFlat[k];
      const flatMean = flatSum / rawFlat.length;
      const blurFlat = Float32Array.from(rawFlat, (v) => flatMean * 0.86 + v * 0.14);
      const blurSharp = blurBank(0.85);
      const blurLevels = [];
      for (let i = 0; i < 12; i++) blurLevels.push(blurBank(0.9 + ((11 - i) / 11) * 16));

      function blurForLens(lensAmt) {
        const sig = psfSigma(lensAmt);
        if (Math.abs(sig - cachedSigma) < 0.01) return cachedBlur;
        cachedSigma = sig;
        const k = makeKernel(sig, kernelSize);
        cachedBlur = convolveGray(grille, grilleCols, grilleRows, k, kernelSize);
        return cachedBlur;
      }

      return {
        render(st, clock) {
          const { w: W, h: H } = opts;
          const u = CN.easeStd(st.content);
          const morph = sceneProgress(sceneId, u);
          const meta = SCENES[sceneId];
          if (window.EP08Nilsson && EP08Nilsson.handles(sceneId)) {
            EP08Nilsson.bindEye(drawEyeSection);
            EP08Nilsson.render(sceneId, ctx, opts, clock, {
              CN,
              dur: meta.dur,
              blurFlat,
              blurSharp,
              levels: blurLevels,
              cols: grilleCols,
              rows: grilleRows,
              TOTAL_YEARS,
            });
            return;
          }

          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);

          const pad = H * 0.1;
          const panelW = W - pad * 2;
          const panelH = H * 0.42;

          if (sceneId === "np_03_ruta") {
            drawRouteStrip(ctx, pad, pad + H * 0.08, panelW, panelH * 0.85, u);
          } else if (sceneId === "np_02_informacion_espacial") {
            drawEyeSection(ctx, pad, pad, panelW * 0.48, panelH, morph, u);
            const gx = pad + panelW * 0.54;
            const gy = pad + panelH * 0.08;
            const gw = panelW * 0.42;
            const gh = panelH * 0.84;
            const sharp = blurForLens(0.15);
            const blur = blurForLens(0.02);
            drawHeatGray(ctx, blur, grilleCols, grilleRows, gx, gy, gw * 0.48, gh);
            drawHeatGray(ctx, sharp, grilleCols, grilleRows, gx + gw * 0.52, gy, gw * 0.48, gh);
            ctx.fillStyle = CN.gris;
            ctx.font = `${Math.round(13 + W * 0.004)}px "CN Inter", sans-serif`;
            ctx.fillText("borroso", gx, gy + gh + 22);
            ctx.fillText("más detalle espacial", gx + gw * 0.52, gy + gh + 22);
          } else if (
            sceneId === "np_07_resultado" ||
            sceneId === "np_11_escena_gradual"
          ) {
            const lensU = sceneId === "np_11_escena_gradual" ? u : morph.lens;
            const blurred = blurForLens(1 - lensU * 0.92);
            const gx = pad;
            const gy = pad + panelH * 0.55;
            const gw = panelW;
            const gh = H - gy - pad * 1.6;
            drawEyeSection(ctx, pad, pad, panelW, panelH * 0.48, morph, u);
            drawHeatGray(ctx, blurred, grilleCols, grilleRows, gx, gy, gw, gh);
            ctx.strokeStyle = "rgba(138,147,166,0.5)";
            ctx.strokeRect(gx, gy, gw, gh);
            ctx.fillStyle = CN.gris;
            ctx.font = `${Math.round(12 + W * 0.003)}px "CN Mono", monospace`;
            ctx.fillText(`PSF σ=${psfSigma(1 - lensU * 0.92).toFixed(1)} px`, gx, gy + gh + 20);
          } else {
            drawEyeSection(ctx, pad, pad + H * 0.06, panelW, panelH * 1.05, morph, u);
          }

          if (sceneId === "np_08_una_generacion") {
            const barY = H * 0.78;
            ctx.fillStyle = "rgba(138,147,166,0.25)";
            ctx.fillRect(pad, barY, panelW, 18);
            ctx.fillStyle = CN.cian;
            ctx.fillRect(pad, barY, panelW * u, 18);
            ctx.fillStyle = CN.papel;
            ctx.font = `${Math.round(14 + W * 0.004)}px "CN Mono", monospace`;
            ctx.fillText("mejora relativa del enfoque +1 %", pad, barY + 36);
          }

          const stepVal = sceneId === "np_09_mil_ochocientos_pasos" ? Math.floor(u * STEPS) : STEPS;
          const genVal =
            sceneId === "np_08_una_generacion"
              ? Math.floor(GEN_PER_STEP)
              : Math.floor(stepVal * GEN_PER_STEP);
          const yearVal =
            sceneId === "np_10_cronometro" ? Math.floor(u * TOTAL_YEARS) : TOTAL_YEARS;

          const counters = [];
          if (
            sceneId === "np_09_mil_ochocientos_pasos" ||
            sceneId === "np_10_cronometro" ||
            sceneId === "np_08_una_generacion"
          ) {
            counters.push({ text: `pasos ${stepVal}` });
            counters.push({ text: `gen/paso ${GEN_PER_STEP.toFixed(2)}` });
            counters.push({ text: `años ${yearVal}` });
          }

          drawOverlay(ctx, {
            w: W,
            h: H,
            formato: opts.formato,
            lines: [{ text: meta.label }],
            counters,
            cite: CITE,
          });
          vignette(ctx, W, H, 0.045);
        },
      };
    },
  });
})();