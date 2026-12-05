/* Gancho: cuatro redes · animación continua. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const easeStd = CN.easeStd;
  const SCENES = {
    g_01_foto: { dur: 3.5, cite: "AlexNet · Depth · SAM · DETR" },
    g_02_filtros_sobre_foto: {
      dur: 4.1,
      cite: "Filtros de conv1 de AlexNet (Krizhevsky et al., 2012)",
    },
    g_03_parrilla_filtros: { dur: 3.4, cite: "Krizhevsky et al. (2012)" },
    g_04_lo_que_sobrevive: { dur: 3.5, cite: "Activaciones conv1" },
    g_05_etiqueta: { dur: 2.5, cite: "Top-5 ImageNet · medición propia" },
    g_06_relieve: { dur: 4.5, cite: "Depth Anything V2 Small · Yang et al. (2024)" },
    g_07_sam_clic: { dur: 5.5, cite: "SAM · Kirillov et al. (2023)" },
    g_08_detr_cajas: { dur: 4.5, cite: "DETR · Carion et al. (2020)" },
    g_09_camino_filtros: { dur: 7.3, cite: "conv1 → etiqueta" },
    g_10_cuatro_redes: { dur: 6.4, cite: "Cuatro salidas reales" },
    g_11_otra_foto: { dur: 5.4, cite: "Segunda foto · mismos modelos" },
    g_12_eco_bordes: { dur: 4.0, cite: "Eco · bordes y mapas" },
    g_13_eco_filtros_final: { dur: 8.4, cite: "Eco · filtros" },
  };

  let data = null;
  const imgs = {};

  function photo(id) {
    return data.photos.find((p) => p.id === id) || data.photos[0];
  }

  function loadGancho(opts) {
    if (!opts.capture && data) return Promise.resolve(data);
    return Promise.all([fetch("../precompute/out/gancho.json").then((r) => r.json()), ImageNetLabels.load()])
      .then(([j]) => {
        data = j;
        return Promise.all(
          j.photos.map(
            (p) =>
              new Promise((res) => {
                const im = new Image();
                im.onload = () => {
                  imgs[p.id] = im;
                  res();
                };
                im.src = `data:image/png;base64,${p.image_b64}`;
              })
          )
        ).then(() => j);
      });
  }

  function layout(opts, ph, zoom) {
    const { w: W, h: H } = opts;
    const z = zoom ?? 1;
    const mw = ph.width;
    const mh = ph.height;
    const base = Math.min((W * 0.82) / mw, (H * 0.55) / mh);
    const scale = base * z;
    const dw = mw * scale;
    const dh = mh * scale;
    return { x: (W - dw) / 2, y: H * 0.17, dw, dh, scale };
  }

  function drawPhoto(ctx, opts, ph, alpha, zoom) {
    const lay = layout(opts, ph, zoom);
    const im = imgs[ph.id];
    if (im) {
      ctx.globalAlpha = alpha ?? 1;
      ctx.drawImage(im, lay.x, lay.y, lay.dw, lay.dh);
      ctx.globalAlpha = 1;
    }
    return lay;
  }

  function drawDepth(ctx, lay, depth, u, t) {
    const g = depth.grid;
    const gh = g.length;
    const gw = g[0].length;
    const cellW = lay.dw / gw;
    const cellH = lay.dh / gh;
    const scan = EP08Motion.scanY(t, lay.dh, 0.25);
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const v = g[j][i];
        const sweep = Math.min(1, u * 1.2 + i / gw * 0.15);
        const [r, gb, b] = EP08.heatStops(v * sweep);
        ctx.fillStyle = `rgba(${r},${gb},${b},${0.2 + 0.55 * sweep})`;
        ctx.fillRect(lay.x + i * cellW, lay.y + j * cellH, cellW + 0.5, cellH + 0.5);
      }
    }
    ctx.strokeStyle = `rgba(255,107,74,${0.35 + 0.4 * EP08Motion.ping(t, 2.5)})`;
    ctx.beginPath();
    ctx.moveTo(lay.x, lay.y + scan);
    ctx.lineTo(lay.x + lay.dw, lay.y + scan);
    ctx.stroke();
  }

  function drawSam(ctx, lay, sam, ph, u, t) {
    const g = sam.mask_grid;
    const gh = g.length;
    const gw = g[0].length;
    const thresh = easeStd(Math.min(1, u * 1.1));
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        if (!g[j][i]) continue;
        const local = (i + j) / (gh + gw);
        if (local > thresh) continue;
        ctx.fillStyle = `rgba(0,229,199,${0.15 + 0.5 * thresh})`;
        ctx.fillRect(
          lay.x + (i / gw) * lay.dw,
          lay.y + (j / gh) * lay.dh,
          lay.dw / gw + 0.5,
          lay.dh / gh + 0.5
        );
      }
    }
    const px = lay.x + (sam.point[0] / ph.width) * lay.dw;
    const py = lay.y + (sam.point[1] / ph.height) * lay.dh;
    const r = 5 + 3 * EP08Motion.ping(t, 1.2);
    ctx.fillStyle = CN.coral;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawDetr(ctx, lay, ph, detr, u) {
    const dets = detr.detections;
    const n = Math.min(dets.length, Math.ceil(u * dets.length) + 1);
    dets.slice(0, n).forEach((d, idx) => {
      const pop = easeStd(Math.min(1, u * dets.length - idx));
      const [x0, y0, x1, y1] = d.bbox;
      const rx = lay.x + (x0 / ph.width) * lay.dw;
      const ry = lay.y + (y0 / ph.height) * lay.dh;
      const rw = ((x1 - x0) / ph.width) * lay.dw;
      const rh = ((y1 - y0) / ph.height) * lay.dh;
      ctx.strokeStyle = `rgba(232,197,71,${0.35 + 0.65 * pop})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(rx, ry, rw * pop, rh * pop);
      if (pop > 0.6) {
        ctx.font = `11px "CN Inter", sans-serif`;
        ctx.fillStyle = CN.papel;
        const en = d.label_en || "";
        ctx.fillText(en, rx + 4, ry + 14);
      }
    });
  }

  function drawMaps(ctx, opts, maps, u, t) {
    const { w: W } = opts;
    const cols = 4;
    const cell = W * 0.17;
    const start = Math.floor(u * maps.length) % maps.length;
    for (let k = 0; k < 8; k++) {
      const idx = (start + k) % maps.length;
      const m = maps[idx];
      const pulse = 0.65 + 0.35 * EP08Motion.ping(t + k * 0.2, 1.8);
      EP08.fillHeatmap(
        ctx,
        m.flat().map((v) => v * pulse),
        W * 0.08 + (k % cols) * (cell + 8),
        opts.h * 0.22 + ((k / cols) | 0) * (cell + 8),
        cell,
        cell,
        m[0].length,
        m.length
      );
    }
  }

  function drawFilterGridAnim(ctx, opts, filters, u, t) {
    const { w: W, h: H } = opts;
    const cols = 4;
    const rows = 4;
    const pad = W * 0.06;
    const cell = Math.min((W - pad * 2) / cols, (H * 0.55) / rows);
    const ox = (W - cell * cols) / 2;
    const oy = H * 0.2;
    const active = Math.floor(easeStd(u) * filters.length) % filters.length;
    filters.slice(0, cols * rows).forEach((f, idx) => {
      const i = idx % cols;
      const j = (idx / cols) | 0;
      const x = ox + i * cell;
      const y = oy + j * cell;
      const c0 = f[0][0];
      const ch = f.length;
      const cw = f[0].length;
      const pix = ctx.createImageData(cw, ch);
      for (let jj = 0; jj < ch; jj++) {
        for (let ii = 0; ii < cw; ii++) {
          const v = f[jj][ii];
          const boost = idx === active ? 1.2 : 0.85;
          const o = (jj * cw + ii) * 4;
          pix.data[o] = Math.min(255, v[0] * 255 * boost);
          pix.data[o + 1] = Math.min(255, v[1] * 255 * boost);
          pix.data[o + 2] = Math.min(255, v[2] * 255 * boost);
          pix.data[o + 3] = 255;
        }
      }
      const tmp = document.createElement("canvas");
      tmp.width = cw;
      tmp.height = ch;
      tmp.getContext("2d").putImageData(pix, 0, 0);
      ctx.drawImage(tmp, x, y, cell - 4, cell - 4);
      if (idx === active) {
        ctx.strokeStyle = CN.cian;
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 2, y - 2, cell, cell);
      }
    });
  }

  function drawMosaicFour(ctx, opts, ph, st, clock) {
    const { w: W, h: H } = opts;
    const u = st.content;
    const t = clock.t;
    const gap = W * 0.02;
    const labH = H * 0.07;
    const gridY = H * 0.1;
    const gw = (W - gap * 3) / 2;
    const gh = (H - gridY - labH - gap) / 2;

    function cell(xi, yi, drawFn, caption) {
      const x = gap + xi * (gw + gap);
      const y = gridY + yi * (gh + gap);
      ctx.fillStyle = "rgba(18,26,46,0.95)";
      ctx.fillRect(x, y, gw, gh);
      const lay = { x: x + 8, y: y + 8, dw: gw - 16, dh: gh - 28 };
      drawFn(lay, EP08Motion.stagger(xi + yi * 2, 4, u, 0.35));
      ctx.font = `13px "CN Grotesk", sans-serif`;
      ctx.fillStyle = CN.gris;
      ctx.fillText(caption, x + 8, y + gh - 6);
    }

    const im = imgs[ph.id];
    cell(0, 0, (lay, a) => {
      const fake = { x: lay.x, y: lay.y, dw: lay.dw, dh: lay.dh };
      drawDepth(ctx, fake, ph.depth, a, t);
    }, "Profundidad");

    cell(1, 0, (lay, a) => {
      const fake = { x: lay.x, y: lay.y, dw: lay.dw, dh: lay.dh };
      drawSam(ctx, fake, ph.sam, ph, a, t);
    }, "SAM");

    cell(0, 1, (lay, a) => {
      if (im) {
        ctx.globalAlpha = 0.35;
        ctx.drawImage(im, lay.x, lay.y, lay.dw, lay.dh);
        ctx.globalAlpha = 1;
      }
      const fake = { x: lay.x, y: lay.y, dw: lay.dw, dh: lay.dh };
      drawDetr(ctx, fake, ph, ph.detr, a);
    }, "DETR");

    cell(1, 1, (lay, a) => {
      const f = ph.alexnet.conv1_filters;
      const idx = Math.floor(a * f.length) % f.length;
      const filt = f[idx];
      if (filt) {
        const ch = filt.length;
        const cw = filt[0].length;
        const pix = ctx.createImageData(cw, ch);
        for (let jj = 0; jj < ch; jj++) {
          for (let ii = 0; ii < cw; ii++) {
            const v = filt[jj][ii];
            const o = (jj * cw + ii) * 4;
            pix.data[o] = v[0] * 255;
            pix.data[o + 1] = v[1] * 255;
            pix.data[o + 2] = v[2] * 255;
            pix.data[o + 3] = 255;
          }
        }
        const tmp = document.createElement("canvas");
        tmp.width = cw;
        tmp.height = ch;
        tmp.getContext("2d").putImageData(pix, 0, 0);
        const s = Math.min(lay.dw, lay.dh) * 0.45;
        ctx.drawImage(tmp, lay.x, lay.y, s, s);
      }
      const top5 = ph.alexnet.top5 || [{ id: ph.alexnet.top_class, prob: ph.alexnet.top_prob }];
      ImageNetLabels.drawTop5(ctx, top5, a, {
        x: lay.x + lay.dw * 0.02,
        y: lay.y + lay.dh * 0.38,
        w: lay.dw * 0.96,
        h: lay.dh * 0.58,
        title: "",
      });
    }, "Filtros + top-5");
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx, canvas, clock) {
      const scene = opts.scene;
      return {
        load: () => loadGancho(opts),
        render(st, clock) {
          const { w: W, h: H } = opts;
          const u = st.content;
          const t = clock.t;
          const ph = photo(scene === "g_11_otra_foto" || scene === "g_12_eco_bordes" || scene === "g_13_eco_filtros_final" ? "secondary" : "primary");
          const title = data?.labels_es?.[scene] || "";
          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);

          if (scene === "g_10_cuatro_redes") {
            drawMosaicFour(ctx, opts, ph, st, clock);
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: title }],
              cite: SCENES.g_10_cuatro_redes.cite,
            });
            vignette(ctx, W, H, 0.04);
            return;
          }

          if (scene === "g_03_parrilla_filtros" || scene === "g_13_eco_filtros_final") {
            drawFilterGridAnim(ctx, opts, ph.alexnet.conv1_filters, u, t);
            drawOverlay(ctx, { w: W, h: H, formato: opts.formato, lines: [{ text: title }], cite: SCENES[scene].cite });
            vignette(ctx, W, H, 0.04);
            return;
          }

          const zoom = EP08Motion.cameraZoom(st, SCENES[scene].dur);
          const lay = drawPhoto(ctx, opts, ph, scene === "g_05_etiqueta" ? 0.35 : 1, zoom);

          if (scene === "g_02_filtros_sobre_foto" || scene === "g_04_lo_que_sobrevive" || scene === "g_12_eco_bordes") {
            drawMaps(ctx, opts, ph.alexnet.conv1_maps, u, t);
            const scan = lay.x + lay.dw * easeStd(u);
            ctx.strokeStyle = `rgba(0,229,199,0.55)`;
            ctx.beginPath();
            ctx.moveTo(scan, lay.y);
            ctx.lineTo(scan, lay.y + lay.dh);
            ctx.stroke();
          }
          if (scene === "g_06_relieve") drawDepth(ctx, lay, ph.depth, u, t);
          if (scene === "g_07_sam_clic") drawSam(ctx, lay, ph.sam, ph, u, t);
          if (scene === "g_08_detr_cajas") drawDetr(ctx, lay, ph, ph.detr, u);
          if (scene === "g_09_camino_filtros") {
            drawMaps(ctx, opts, ph.alexnet.conv1_maps, u, t);
            drawDepth(ctx, lay, ph.depth, u * 0.6, t);
          }

          if (scene === "g_05_etiqueta") {
            ImageNetLabels.drawTop5(ctx, ph.alexnet.top5 || [{ id: ph.alexnet.top_class, prob: ph.alexnet.top_prob }], u, {
              x: W * 0.52,
              y: H * 0.2,
              w: W * 0.42,
              h: H * 0.62,
              title: "Top-5 (medición propia)",
            });
          }

          if (scene === "g_01_foto") {
            const grid = 4;
            ctx.strokeStyle = `rgba(0,229,199,${0.12 + u * 0.35})`;
            for (let i = 0; i <= grid; i++) {
              const gx = lay.x + (lay.dw / grid) * i;
              const gy = lay.y + (lay.dh / grid) * i;
              ctx.beginPath();
              ctx.moveTo(gx, lay.y);
              ctx.lineTo(gx, lay.y + lay.dh);
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(lay.x, gy);
              ctx.lineTo(lay.x + lay.dw, gy);
              ctx.stroke();
            }
          }

          if (scene === "g_11_otra_foto") {
            drawDepth(ctx, lay, ph.depth, u, t);
            drawSam(ctx, lay, ph.sam, ph, u * 0.7, t);
          }

          drawOverlay(ctx, {
            w: W,
            h: H,
            formato: opts.formato,
            lines: scene !== "g_05_etiqueta" ? [{ text: title }] : [{ text: "La etiqueta que se atreve a poner" }],
            cite: SCENES[scene]?.cite || "",
          });
          vignette(ctx, W, H, 0.04);
        },
      };
    },
  });
})();