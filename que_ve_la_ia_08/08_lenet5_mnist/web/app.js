/* LeNet-5 · MNIST. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    len_01_arquitectura: { dur: 7.6, cite: "LeNet-5 · LeCun et al. (1998)" },
    len_02_mnist_mosaico: { dur: 8.2, cite: "MNIST · LeCun, Cortes y Burges (1998)" },
    len_03_curva_error: { dur: 3.0, cite: "Entrenamiento real · test ≈0.99% err" },
    len_04_convolucion: { dur: 5.4, cite: "Convolución C1" },
    len_05_pooling_y_capas: { dur: 4.4, cite: "Pool + capas" },
    len_06_dibujo_en_vivo: { dur: 11.7, cite: "Inferencia en vivo" },
    len_07_jerarquia_de_mapas: { dur: 4.5, cite: "Mapas por capa" },
  };

  let meta = null;
  let weights = null;
  let samples = null;
  let path7 = null;

  function loadAll(opts) {
    if (!opts.capture && weights) return Promise.resolve();
    return Promise.all([
      fetch("../precompute/out/meta.json").then((r) => r.json()),
      fetch("../precompute/out/weights.json").then((r) => r.json()),
      fetch("../precompute/out/samples.json").then((r) => r.json()),
      fetch("../precompute/out/digit7_path.json").then((r) => r.json()),
    ]).then(([m, w, s, p]) => {
      meta = m;
      weights = w;
      samples = s;
      path7 = p;
    });
  }

  function tanh(x) {
    return Math.tanh(x);
  }

  function maxPool2(x) {
    const c = x.length;
    const h = x[0].length;
    const w = x[0][0].length;
    const oh = (h / 2) | 0;
    const ow = (w / 2) | 0;
    const y = Array.from({ length: c }, () => Array(oh).fill(0).map(() => Array(ow).fill(0)));
    for (let ch = 0; ch < c; ch++) {
      for (let j = 0; j < oh; j++) {
        for (let i = 0; i < ow; i++) {
          let m = -1e9;
          for (let dj = 0; dj < 2; dj++) {
            for (let di = 0; di < 2; di++) {
              m = Math.max(m, x[ch][j * 2 + dj][i * 2 + di]);
            }
          }
          y[ch][j][i] = m;
        }
      }
    }
    return y;
  }

  function conv2d(x, wt, bias) {
    const outC = wt.length;
    const inC = wt[0].length;
    const kh = wt[0][0].length;
    const kw = wt[0][0][0].length;
    const inH = x[0].length;
    const inW = x[0][0].length;
    const outH = inH - kh + 1;
    const outW = inW - kw + 1;
    const y = Array.from({ length: outC }, () => Array(outH).fill(0).map(() => Array(outW).fill(0)));
    for (let oc = 0; oc < outC; oc++) {
      for (let oh = 0; oh < outH; oh++) {
        for (let ow = 0; ow < outW; ow++) {
          let s = bias[oc];
          for (let ic = 0; ic < inC; ic++) {
            for (let j = 0; j < kh; j++) {
              for (let i = 0; i < kw; i++) {
                s += wt[oc][ic][j][i] * x[ic][oh + j][ow + i];
              }
            }
          }
          y[oc][oh][ow] = tanh(s);
        }
      }
    }
    return y;
  }

  function forwardLenet(pixels) {
    const x = [pixels];
    const c1 = maxPool2(conv2d(x, weights["c1.weight"], weights["c1.bias"]));
    const c3 = maxPool2(conv2d(c1, weights["c3.weight"], weights["c3.bias"]));
    const c5 = conv2d(c3, weights["c5.weight"], weights["c5.bias"]);
    let vec = [];
    const h = c5;
    for (let ch = 0; ch < h.length; ch++) {
      for (let j = 0; j < h[ch].length; j++) {
        for (let i = 0; i < h[ch][j].length; i++) vec.push(h[ch][j][i]);
      }
    }
    const f6w = weights["f6.weight"];
    const f6b = weights["f6.bias"];
    const f6 = f6b.map((b, j) => {
      let s = b;
      for (let i = 0; i < vec.length; i++) s += f6w[j][i] * vec[i];
      return 1.7159 * tanh((2 * s) / 3);
    });
    const ow = weights["out.weight"];
    const ob = weights["out.bias"];
    const logits = ob.map((b, j) => {
      let s = b;
      for (let i = 0; i < f6.length; i++) s += ow[j][i] * f6[i];
      return s;
    });
    return { logits, c1, c3, c5 };
  }

  function drawArch(ctx, opts, u) {
    const { w: W, h: H } = opts;
    const nodes = ["28×28", "C1", "P2", "C3", "P2", "C5", "F6", "10"];
    const xs = nodes.map((_, i) => W * 0.08 + i * ((W * 0.84) / (nodes.length - 1)));
    const y = H * 0.45;
    ctx.strokeStyle = CN.cian;
    ctx.lineWidth = 2;
    for (let i = 0; i < nodes.length - 1; i++) {
      const t = Math.min(1, Math.max(0, u * nodes.length - i));
      ctx.beginPath();
      ctx.moveTo(xs[i] + 20, y);
      ctx.lineTo(xs[i] + 20 + (xs[i + 1] - xs[i] - 40) * t, y);
      ctx.stroke();
    }
    nodes.forEach((lab, i) => {
      ctx.fillStyle = i / nodes.length <= u ? CN.coral : CN.gris;
      ctx.beginPath();
      ctx.arc(xs[i], y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = CN.papel;
      ctx.font = "13px CN Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText(lab, xs[i], y + 48);
    });
    ctx.textAlign = "left";
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx) {
      return {
        load: () => loadAll(opts),
        render(st, clock) {
          const t = clock.t;
          const { w: W, h: H } = opts;
          const u = st.content;
          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);
          const s = opts.scene;
          if (s === "len_01_arquitectura") {
            drawArch(ctx, opts, u);
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "LeNet-5: convoluciones + pooling + fully-connected" }],
              cite: SCENES.len_01_arquitectura.cite,
            });
          } else if (s === "len_02_mnist_mosaico") {
            const cols = 6;
            const cell = W * 0.11;
            const reveal = Math.min(36, Math.floor(u * 40));
            samples.slice(0, reveal).forEach((sam, idx) => {
              const px = sam.pixels;
              const i = idx % cols;
              const j = (idx / cols) | 0;
              const x = W * 0.1 + i * (cell + 6);
              const y = H * 0.18 + j * (cell + 6);
              EP08.fillHeatmap(ctx, px.flat(), x, y, cell, cell, px[0].length, px.length);
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "MNIST: 60 000 entrenamiento · 10 000 prueba" }],
              cite: SCENES.len_02_mnist_mosaico.cite,
            });
          } else if (s === "len_03_curva_error") {
            const curve = meta.curve;
            const padL = W * 0.14;
            const padB = H * 0.22;
            const gw = W - padL - W * 0.08;
            const gh = H * 0.5;
            const y0 = H * 0.72;
            const x0 = padL;
            const maxE = Math.max(3, curve[0].test_error_pct * 1.1);
            ctx.strokeStyle = CN.gris;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x0, y0 - gh);
            ctx.lineTo(x0, y0);
            ctx.lineTo(x0 + gw, y0);
            ctx.stroke();
            ctx.font = '13px "CN Inter", sans-serif';
            ctx.fillStyle = CN.papel;
            ctx.fillText("Error de prueba (%)", W * 0.38, y0 + 28);
            ctx.fillText("época", x0 + gw * 0.45, y0 + 28);
            ctx.save();
            ctx.translate(x0 - 36, y0 - gh * 0.4);
            ctx.rotate(-Math.PI / 2);
            ctx.fillText("% error test", 0, 0);
            ctx.restore();
            const prog = u;
            ctx.strokeStyle = CN.cian;
            ctx.lineWidth = 3;
            ctx.beginPath();
            curve.forEach((pt, i) => {
              const frac = (i + 1) / curve.length;
              if (frac > prog) return;
              const x = x0 + (i / (curve.length - 1)) * gw;
              const y = y0 - (pt.test_error_pct / maxE) * gh;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            });
            ctx.stroke();
            const dot = curve[Math.min(curve.length - 1, Math.floor(prog * curve.length))];
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "Nuestra reimplementación · medición propia" }],
              counters: [{ text: `${meta.test_error_pct}% error test final` }],
              cite: SCENES.len_03_curva_error.cite,
            });
          } else if (s === "len_04_convolucion" || s === "len_05_pooling_y_capas" || s === "len_07_jerarquia_de_mapas") {
            const px = samples[0].pixels;
            const fw = forwardLenet(px);
            const layerMaps = s === "len_04_convolucion" ? fw.c1 : fw.c3;
            const cols = 4;
            const cell = W * 0.16;
            layerMaps.slice(0, 8).forEach((m, idx) => {
              EP08.fillHeatmap(
                ctx,
                m.flat(),
                W * 0.08 + (idx % cols) * (cell + 10),
                H * 0.22 + ((idx / cols) | 0) * (cell + 10),
                cell,
                cell,
                m[0].length,
                m.length
              );
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: s === "len_04_convolucion" ? "Mapas tras convoluciones" : "Jerarquía de activaciones" }],
              cite: SCENES[s].cite,
            });
          } else {
            const grid = 28;
            const pad = W * 0.35;
            const cell = (W * 0.3) / grid;
            const oy = H * 0.35;
            const im = Array.from({ length: grid }, () => Array(grid).fill(0));
            const upto = Math.floor(u * path7.length);
            for (let t = 0; t < upto; t++) {
              const [rx, ry] = path7[t];
              const gx = (rx * grid) | 0;
              const gy = (ry * grid) | 0;
              for (let dj = -1; dj <= 1; dj++) {
                for (let di = -1; di <= 1; di++) {
                  if (gy + dj >= 0 && gy + dj < grid && gx + di >= 0 && gx + di < grid) im[gy + dj][gx + di] = 1;
                }
              }
            }
            EP08.fillHeatmap(ctx, im.flat(), pad, oy, cell * grid, cell * grid, grid, grid);
            const { logits } = forwardLenet(im);
            let best = 0;
            logits.forEach((v, i) => {
              if (v > logits[best]) best = i;
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "Dibujo en vivo → predicción" }],
              counters: [{ text: `dígito ${best}` }],
              cite: SCENES.len_06_dibujo_en_vivo.cite,
            });
          }
          vignette(ctx, W, H, 0.04);
        },
      };
    },
  });
})();