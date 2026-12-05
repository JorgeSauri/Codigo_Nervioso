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
  let live7 = null;

  function loadAll(opts) {
    if (!opts.capture && weights) return Promise.resolve();
    return Promise.all([
      fetch("../precompute/out/meta.json").then((r) => r.json()),
      fetch("../precompute/out/weights.json").then((r) => r.json()),
      fetch("../precompute/out/samples.json").then((r) => r.json()),
      fetch("../precompute/out/digit7_path.json").then((r) => r.json()),
      fetch("../precompute/out/digit7_live.json").then((r) => r.json()),
    ]).then(([m, w, s, p, live]) => {
      meta = m;
      weights = w;
      samples = s;
      path7 = p;
      live7 = live;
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

  function heatSmall(ctx, map, x, y, side) {
    const rows = map.length;
    const cols = map[0].length;
    let mn = 1e9;
    let mx = -1e9;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        mn = Math.min(mn, map[j][i]);
        mx = Math.max(mx, map[j][i]);
      }
    }
    const c = document.createElement("canvas");
    c.width = cols;
    c.height = rows;
    const g = c.getContext("2d");
    const im = g.createImageData(cols, rows);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const v = (map[j][i] - mn) / (mx - mn + 1e-6);
        const o = (j * cols + i) * 4;
        im.data[o] = Math.round(11 + v * 0);
        im.data[o + 1] = Math.round(16 + v * 213);
        im.data[o + 2] = Math.round(32 + v * 167);
        im.data[o + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, x, y, side, side);
  }

  function drawLiveSeven(ctx, opts, clock, live) {
    if (!live) return;
    const { w: W, h: H } = opts;
    const vert = opts.formato === "9x16";
    const dur = 11.7;
    const p = Math.max(0, Math.min(1, clock.t / (dur + 3)));
    const l = W * 0.05;
    const r = W * 0.95;
    const top = H * 0.05;
    const bot = H * 0.95;
    const esPx = vert ? Math.round(W * 0.042) : Math.round(H * 0.04);
    ctx.textBaseline = "top";
    ctx.font = `600 ${esPx}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#F4F1EA";
    ctx.fillText("Un 7, trazado y leído por LeNet", l, top);
    ctx.font = `${Math.round(esPx * 0.55)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText("A handwritten 7, read by LeNet-5", l, top + esPx * 1.05);

    const grid = 28;
    const src = live.pixels;
    const stamps = live.stamps;
    const nStamp = Math.max(1, Math.floor(Math.min(1, p / 0.42) * stamps.length));
    const shown = src.map((row) => row.slice());
    if (p < 0.98) {
      const on = new Uint8Array(grid * grid);
      for (let k = 0; k < nStamp; k++) {
        const [gy, gx] = stamps[k];
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const x = gx + dx;
            const y = gy + dy;
            if (x >= 0 && y >= 0 && x < grid && y < grid && dx * dx + dy * dy <= 5) on[y * grid + x] = 1;
          }
        }
      }
      for (let y = 0; y < grid; y++) {
        for (let x = 0; x < grid; x++) if (!on[y * grid + x]) shown[y][x] = 0;
      }
    }
    const side = vert ? (r - l) * 0.7 : Math.min((r - l) * 0.36, (bot - top) * 0.62);
    const gx = l;
    const gy = top + esPx * 2.3;
    const cell = side / grid;
    ctx.fillStyle = "#10182e";
    ctx.fillRect(gx, gy, side, side);
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const v = shown[y][x];
        if (v < 0.02) continue;
        ctx.fillStyle = `rgba(244,241,234,${0.25 + v * 0.75})`;
        ctx.fillRect(gx + x * cell, gy + y * cell, cell + 0.4, cell + 0.4);
      }
    }
    ctx.strokeStyle = "rgba(0,229,199,0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(gx, gy, side, side);
    if (nStamp > 0 && p < 0.5) {
      const [py, px] = stamps[Math.min(stamps.length - 1, nStamp - 1)];
      ctx.fillStyle = "#00E5C7";
      ctx.beginPath();
      ctx.arc(gx + (px + 0.5) * cell, gy + (py + 0.5) * cell, cell * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = `${Math.round(esPx * 0.45)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText("cuadrícula 28×28 · MNIST", gx, gy + side + 8);

    const mx = vert ? l : gx + side + W * 0.04;
    const my = vert ? gy + side + esPx * 1.6 : gy;
    const mw = r - mx;
    const stage = p < 0.42 ? 0 : p < 0.72 ? 1 : 2;
    ctx.font = `600 ${Math.round(esPx * 0.7)}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#F4F1EA";
    const stageEs = ["Trazando el 7", "Mapas de activación", "La red dice 7"];
    const stageEn = ["Drawing the 7", "Activation maps", "The network says 7"];
    ctx.fillText(stageEs[stage], mx, my);
    ctx.font = `${Math.round(esPx * 0.42)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText(stageEn[stage], mx, my + esPx * 0.75);

    if (stage >= 1) {
      const maps = stage < 2 || p < 0.82 ? live.c1 : live.c3;
      const n = Math.min(maps.length, vert ? 6 : 6);
      const cellS = Math.min(vert ? W * 0.12 : H * 0.12, (mw - 24) / 6);
      const revealN = Math.max(1, Math.floor(((p - 0.42) / 0.3) * n));
      for (let i = 0; i < n; i++) {
        if (i >= revealN && p < 0.95) continue;
        const pulse = 0.75 + 0.25 * Math.sin(clock.t * 2 + i);
        heatSmall(ctx, maps[i], mx + (i % 6) * (cellS + 6), my + esPx * 1.5, cellS * pulse);
      }
      ctx.fillStyle = "#8A93A6";
      ctx.font = `${Math.round(esPx * 0.4)}px "CN Inter", sans-serif`;
      ctx.fillText(p < 0.82 ? "C1 · 6 mapas (tras pool)" : "C3 · 16 mapas (se ven 6)", mx, my + esPx * 1.5 + cellS + 8);
    }
    if (stage >= 2) {
      const probs = live.probs;
      const by = vert ? bot - H * 0.32 : my + esPx * 3.2;
      const rowH = Math.min(vert ? H * 0.024 : H * 0.032, (bot - by - esPx) / 10);
      const labelW = esPx * 1.1;
      const pctW = esPx * 2.4;
      const barMax = Math.max(40, mw - labelW - pctW - 8);
      const grow = Math.min(1, (p - 0.72) / 0.2);
      for (let d = 0; d < 10; d++) {
        const y = by + d * rowH;
        const bw = barMax * Math.max(0.01, probs[d]) * grow;
        ctx.fillStyle = d === 7 ? "rgba(0,229,199,0.9)" : "rgba(138,147,166,0.4)";
        ctx.fillRect(mx + labelW, y, bw, Math.max(4, rowH * 0.62));
        ctx.font = `600 ${Math.round(rowH * 0.7)}px "CN Mono", monospace`;
        ctx.fillStyle = d === 7 ? "#00E5C7" : "#F4F1EA";
        ctx.textAlign = "left";
        ctx.fillText(String(d), mx, y);
        ctx.textAlign = "right";
        ctx.fillStyle = "#F4F1EA";
        ctx.fillText(`${(probs[d] * 100).toFixed(2)} %`, mx + labelW + barMax + pctW, y);
        ctx.textAlign = "left";
      }
    }
    ctx.font = `${Math.round(esPx * 0.4)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText("LeCun et al. (1998) · MNIST · predicción del modelo del canal", l, bot - esPx * 0.4);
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
            drawLiveSeven(ctx, opts, clock, live7);
          }
          vignette(ctx, W, H, 0.04);
        },
      };
    },
  });
})();