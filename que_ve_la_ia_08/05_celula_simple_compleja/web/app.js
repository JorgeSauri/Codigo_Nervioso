/* Hubel & Wiesel · células simple / compleja. CC0 */
(function () {
  const { CN, mulberry32, drawOverlay, vignette } = CNCore;
  const CITE =
    "Campos receptivos en corteza visual · Hubel & Wiesel (1962)";

  const SCENES = {
    hw_01_celula_simple: { dur: 9.2, label: "Célula simple: ON/OFF en una posición" },
    hw_02_compleja_orientacion: {
      dur: 6.0,
      label: "Compleja: responde a una orientación en cualquier lugar",
    },
    hw_03_compleja_posicion: { dur: 6.1, label: "Traslación parcial · respuesta estable" },
    hw_04_mancha_vs_rendija: { dur: 7.4, label: "Mancha vs rendija" },
    hw_05_el_gato_en_el_conjunto: { dur: 4.3, label: "El patrón en la población" },
    hw_06_gabor_guardalo: { dur: 12.2, label: "Banco de Gabor = buen modelo local" },
  };

  function gaborKernel(size, sigma, theta, lambda, phase) {
    const k = new Float32Array(size * size);
    const c = (size - 1) / 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    let sum = 0;
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const dx = i - c;
        const dy = j - c;
        const xr = dx * cosT + dy * sinT;
        const yr = -dx * sinT + dy * cosT;
        const g = Math.exp(-(xr * xr + yr * yr) / (2 * sigma * sigma));
        const wave = Math.cos((2 * Math.PI * xr) / lambda + phase);
        const v = g * wave;
        k[j * size + i] = v;
        sum += v;
      }
    }
    return k;
  }

  function convolve(src, w, h, kernel, ks) {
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

  function drawField(ctx, data, w, h, x, y, rw, rh, gain) {
    const iw = Math.ceil(rw);
    const ih = Math.ceil(rh);
    const img = ctx.createImageData(iw, ih);
    for (let j = 0; j < ih; j++) {
      for (let i = 0; i < iw; i++) {
        const si = Math.min(w - 1, Math.floor((i / iw) * w));
        const sj = Math.min(h - 1, Math.floor((j / ih) * h));
        const v = data[sj * w + si] * gain;
        const t = Math.max(0, Math.min(1, (v + 0.5) * 0.9));
        const idx = (j * iw + i) * 4;
        img.data[idx] = Math.round(11 + t * 200);
        img.data[idx + 1] = Math.round(16 + t * 213);
        img.data[idx + 2] = Math.round(32 + t * 167);
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, x, y, 0, 0, rw, rh);
  }

  function rasterFromRate(rnd, rate, frames, u) {
    const spikes = [];
    const lambda = rate * (0.4 + u * 0.9);
    let t = 0;
    while (t < frames) {
      const wait = -Math.log(Math.max(1e-6, rnd())) / lambda;
      t += wait;
      if (t < frames) spikes.push(t);
    }
    return spikes;
  }

  function syntheticCat(w, h, ctx2d) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const cx = c.getContext("2d");
    cx.fillStyle = "#0B1020";
    cx.fillRect(0, 0, w, h);
    cx.fillStyle = "#F4F1EA";
    const bodyX = w * 0.42;
    const bodyY = h * 0.55;
    cx.beginPath();
    cx.ellipse(bodyX, bodyY, w * 0.22, h * 0.28, 0, 0, Math.PI * 2);
    cx.fill();
    cx.beginPath();
    cx.arc(bodyX + w * 0.2, bodyY - h * 0.22, w * 0.14, 0, Math.PI * 2);
    cx.fill();
    cx.beginPath();
    cx.moveTo(bodyX + w * 0.26, bodyY - h * 0.32);
    cx.lineTo(bodyX + w * 0.32, bodyY - h * 0.44);
    cx.lineTo(bodyX + w * 0.38, bodyY - h * 0.3);
    cx.fill();
    cx.beginPath();
    cx.moveTo(bodyX + w * 0.12, bodyY - h * 0.3);
    cx.lineTo(bodyX + w * 0.08, bodyY - h * 0.42);
    cx.lineTo(bodyX + w * 0.18, bodyY - h * 0.28);
    cx.fill();
    const id = cx.getImageData(0, 0, w, h);
    const gray = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) gray[i] = id.data[i * 4] / 255;
    return gray;
  }

  function loadPattern(w, h) {
    return new Promise((resolve) => {
      const finish = (gray) => {
        clearTimeout(timer);
        resolve(gray);
      };
      const timer = setTimeout(() => finish(syntheticCat(w, h)), 1200);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const cx = c.getContext("2d");
        cx.fillStyle = CN.navy;
        cx.fillRect(0, 0, w, h);
        const scale = Math.min(w / img.width, h / img.height) * 0.85;
        const iw = img.width * scale;
        const ih = img.height * scale;
        cx.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
        try {
          const id = cx.getImageData(0, 0, w, h);
          const gray = new Float32Array(w * h);
          for (let i = 0; i < w * h; i++) {
            gray[i] = (id.data[i * 4] + id.data[i * 4 + 1] + id.data[i * 4 + 2]) / (3 * 255);
          }
          finish(gray);
        } catch {
          finish(syntheticCat(w, h));
        }
      };
      img.onerror = () => finish(syntheticCat(w, h));
      img.src = "../../assets/png/clay_gato_perfil.png";
    });
  }

  EP08.bootEp08({
    meta: { dur: 8, cite: CITE },
    scenes: SCENES,
    create(opts, ctx, canvas, clock, sceneMeta) {
      const sceneId = SCENES[opts.scene] ? opts.scene : "hw_01_celula_simple";
      const rnd = mulberry32(opts.seed + 1962);
      const pw = 128;
      const ph = 96;
      const ks = 31;
      let pattern = syntheticCat(pw, ph);
      let gaborBank = [];

      function rebuildBank() {
        gaborBank = [];
        const orientations = 8;
        for (let o = 0; o < orientations; o++) {
          const theta = (o / orientations) * Math.PI;
          gaborBank.push(gaborKernel(ks, 4.5, theta, 10, 0));
        }
      }
      rebuildBank();

      const sceneCfg = () => {
        switch (sceneId) {
          case "hw_02_compleja_orientacion":
            return { theta: Math.PI / 4, shift: true, slit: false };
          case "hw_03_compleja_posicion":
            return { theta: 0, shift: true, slit: false };
          case "hw_04_mancha_vs_rendija":
            return { theta: Math.PI / 2, shift: false, slit: true };
          case "hw_06_gabor_guardalo":
            return { theta: -Math.PI / 6, shift: false, slit: false, bank: true };
          default:
            return { theta: 0, shift: false, slit: false };
        }
      };

      return {
        async load() {
          pattern = await loadPattern(pw, ph);
        },
        render(st, clock) {
          const { w: W, h: H } = opts;
          const u = CN.easeStd(st.content);
          const meta = SCENES[sceneId];
          const cfg = sceneCfg();

          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);

          const pad = H * 0.1;
          let stim = pattern.slice();
          if (cfg.shift) {
            const off = Math.floor(u * pw * 0.35);
            for (let y = 0; y < ph; y++) {
              for (let x = 0; x < pw; x++) {
                const sx = (x + off) % pw;
                stim[y * pw + x] = pattern[y * pw + sx];
              }
            }
          }
          if (cfg.slit) {
            stim = pattern.slice();
            const slitW = Math.max(3, Math.floor(pw * (0.08 + u * 0.12)));
            const cx = Math.floor(pw * (0.35 + u * 0.3));
            for (let y = 0; y < ph; y++) {
              for (let x = 0; x < pw; x++) {
                if (x < cx || x > cx + slitW) stim[y * pw + x] *= 0.25;
              }
            }
          }

          const kernel = gaborKernel(ks, 4.2, cfg.theta, 9.5, u * Math.PI * 0.5);
          let resp = convolve(stim, pw, ph, kernel, ks);
          if (cfg.bank) {
            resp = new Float32Array(pw * ph);
            gaborBank.forEach((g) => {
              const r = convolve(stim, pw, ph, g, ks);
              for (let i = 0; i < resp.length; i++) resp[i] += Math.abs(r[i]);
            });
            for (let i = 0; i < resp.length; i++) resp[i] /= gaborBank.length;
          }

          const stimX = pad;
          const stimY = pad + H * 0.06;
          const stimW = W * 0.42;
          const stimH = H * 0.38;
          drawField(ctx, stim, pw, ph, stimX, stimY, stimW, stimH, 1);
          ctx.strokeStyle = "rgba(138,147,166,0.45)";
          ctx.strokeRect(stimX, stimY, stimW, stimH);

          const respX = W - pad - stimW;
          const respY = stimY;
          drawField(ctx, resp, pw, ph, respX, respY, stimW, stimH, 1.4);
          ctx.strokeStyle = CN.cian;
          ctx.strokeRect(respX, respY, stimW, stimH);

          const rate =
            resp.reduce((a, v) => a + Math.max(0, v), 0) / resp.length +
            (sceneId === "hw_04_mancha_vs_rendija" ? u * 0.4 : 0.15);
          const spikes = rasterFromRate(rnd, rate * 28, 90, u);
          const rax = pad;
          const ray = H * 0.58;
          const raw = W - pad * 2;
          ctx.fillStyle = "rgba(138,147,166,0.2)";
          ctx.fillRect(rax, ray, raw, H * 0.22);
          ctx.strokeStyle = CN.gris;
          ctx.strokeRect(rax, ray, raw, H * 0.22);
          spikes.forEach((f) => {
            const sx = rax + (f / 90) * raw;
            ctx.strokeStyle = CN.coral;
            ctx.beginPath();
            ctx.moveTo(sx, ray + 6);
            ctx.lineTo(sx, ray + H * 0.18);
            ctx.stroke();
          });
          ctx.fillStyle = CN.papel;
          ctx.font = `${Math.round(13 + W * 0.004)}px "CN Mono", monospace`;
          ctx.fillText(`tasa ~${rate.toFixed(2)} · disparos Poisson`, rax, ray + H * 0.25);

          if (sceneId === "hw_05_el_gato_en_el_conjunto") {
            const cols = 4;
            const rows = 3;
            const cell = Math.min(W, H) * 0.11;
            const ox = (W - cols * cell) / 2;
            const oy = H * 0.68;
            for (let j = 0; j < rows; j++) {
              for (let i = 0; i < cols; i++) {
                const th = ((i + j) / (cols + rows)) * Math.PI;
                const g = gaborKernel(17, 3.5, th, 8, 0);
                const r = convolve(stim, pw, ph, g, 17);
                const e = r.reduce((a, v) => a + Math.abs(v), 0) / r.length;
                const x = ox + i * cell;
                const y = oy + j * cell;
                const t = Math.max(0, Math.min(1, e * 2.2));
                ctx.fillStyle = `rgba(0,229,199,${0.15 + t * 0.75})`;
                ctx.fillRect(x, y, cell - 4, cell - 4);
              }
            }
          }

          if (sceneId === "hw_06_gabor_guardalo") {
            const mini = 5;
            const bx = pad;
            const by = H * 0.52;
            for (let i = 0; i < mini; i++) {
              const th = (i / mini) * Math.PI;
              const g = gaborKernel(21, 4, th, 9, 0);
              drawField(ctx, g, ks, ks, bx + i * (stimW / mini) * 0.22, by, stimW * 0.18, stimH * 0.35, 2.5);
            }
          }

          drawOverlay(ctx, {
            w: W,
            h: H,
            formato: opts.formato,
            lines: [{ text: meta.label }],
            counters: [{ text: `orientación ${((cfg.theta * 180) / Math.PI).toFixed(0)}°` }],
            cite: CITE,
          });
          vignette(ctx, W, H, 0.04);
        },
      };
    },
  });
})();