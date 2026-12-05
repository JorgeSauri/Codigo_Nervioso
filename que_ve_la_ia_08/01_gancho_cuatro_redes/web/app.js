/* Gancho: cuatro redes sobre una foto. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {};
  [
    "g_01_foto",
    "g_02_filtros_sobre_foto",
    "g_03_parrilla_filtros",
    "g_04_lo_que_sobrevive",
    "g_05_etiqueta",
    "g_06_relieve",
    "g_07_sam_clic",
    "g_08_detr_cajas",
    "g_09_camino_filtros",
    "g_10_cuatro_redes",
    "g_11_otra_foto",
    "g_12_eco_bordes",
    "g_13_eco_filtros_final",
  ].forEach((id) => {
    SCENES[id] = { dur: 4, cite: "EP08 · modelos reales" };
  });

  let data = null;
  const imgs = {};

  function photo(id) {
    return data.photos.find((p) => p.id === id) || data.photos[0];
  }

  function loadGancho(opts) {
    if (!opts.capture && data) return Promise.resolve(data);
    return fetch("../precompute/out/gancho.json")
      .then((r) => r.json())
      .then((j) => {
        data = j;
        const loads = j.photos.map(
          (p) =>
            new Promise((res) => {
              const im = new Image();
              im.onload = () => {
                imgs[p.id] = im;
                res();
              };
              im.src = `data:image/png;base64,${p.image_b64}`;
            })
        );
        return Promise.all(loads).then(() => j);
      });
  }

  function layout(opts, ph) {
    const { w: W, h: H } = opts;
    const mw = ph.width;
    const mh = ph.height;
    const scale = Math.min((W * 0.82) / mw, (H * 0.55) / mh);
    const dw = mw * scale;
    const dh = mh * scale;
    return { x: (W - dw) / 2, y: H * 0.17, dw, dh, scale };
  }

  function drawPhoto(ctx, opts, ph, alpha) {
    const lay = layout(opts, ph);
    const im = imgs[ph.id];
    if (im) {
      ctx.globalAlpha = alpha ?? 1;
      ctx.drawImage(im, lay.x, lay.y, lay.dw, lay.dh);
      ctx.globalAlpha = 1;
    }
    return lay;
  }

  function drawDepth(ctx, lay, depth, u) {
    const g = depth.grid;
    const gh = g.length;
    const gw = g[0].length;
    const cellW = lay.dw / gw;
    const cellH = lay.dh / gh;
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const v = g[j][i];
        const [r, gb, b] = EP08.heatStops(v * u);
        ctx.fillStyle = `rgba(${r},${gb},${b},${0.35 + 0.5 * u})`;
        ctx.fillRect(lay.x + i * cellW, lay.y + j * cellH, cellW + 0.5, cellH + 0.5);
      }
    }
  }

  function drawSam(ctx, lay, sam, u) {
    const g = sam.mask_grid;
    const gh = g.length;
    const gw = g[0].length;
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        if (!g[j][i]) continue;
        ctx.fillStyle = `rgba(0,229,199,${0.25 * u})`;
        ctx.fillRect(
          lay.x + (i / gw) * lay.dw,
          lay.y + (j / gh) * lay.dh,
          lay.dw / gw + 0.5,
          lay.dh / gh + 0.5
        );
      }
    }
    const px = lay.x + (sam.point[0] / photo("primary").width) * lay.dw;
    const py = lay.y + (sam.point[1] / photo("primary").height) * lay.dh;
    ctx.fillStyle = CN.coral;
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawDetr(ctx, lay, ph, detr, u) {
    detr.detections.forEach((d) => {
      const [x0, y0, x1, y1] = d.bbox;
      const rx = lay.x + (x0 / ph.width) * lay.dw;
      const ry = lay.y + (y0 / ph.height) * lay.dh;
      const rw = ((x1 - x0) / ph.width) * lay.dw;
      const rh = ((y1 - y0) / ph.height) * lay.dh;
      ctx.strokeStyle = `rgba(232,197,71,${0.4 + 0.6 * u})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(rx, ry, rw, rh);
    });
  }

  function drawFilterGrid(ctx, opts, filters, title) {
    const { w: W, h: H } = opts;
    const cols = 4;
    const rows = 4;
    const pad = W * 0.06;
    const cell = Math.min((W - pad * 2) / cols, (H * 0.55) / rows);
    const ox = (W - cell * cols) / 2;
    const oy = H * 0.2;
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
      ctx.drawImage(tmp, x, y, cell - 4, cell - 4);
    });
    drawOverlay(ctx, {
      w: W,
      h: H,
      formato: opts.formato,
      lines: [{ text: title }],
      cite: "AlexNet conv1 · torchvision",
    });
    vignette(ctx, W, H, 0.04);
  }

  function mkScene(opts, ctx, cfg) {
    return {
      load: () => loadGancho(opts),
      render(st) {
        const { w: W, h: H } = opts;
        const u = st.content;
        const ph = photo(cfg.photoId || "primary");
        const label = data.labels_es[opts.scene] || "";
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        const lay = drawPhoto(ctx, opts, ph, cfg.photoAlpha ?? 1);
        if (cfg.depth) drawDepth(ctx, lay, ph.depth, CN.easeStd(u));
        if (cfg.sam) drawSam(ctx, lay, ph.sam, CN.easeStd(u));
        if (cfg.detr) drawDetr(ctx, lay, ph, ph.detr, CN.easeStd(u));
        if (cfg.filters) {
          drawFilterGrid(ctx, opts, ph.alexnet.conv1_filters, label);
          vignette(ctx, W, H, 0.04);
          return;
        }
        if (cfg.maps) {
          const maps = ph.alexnet.conv1_maps;
          const cols = 4;
          const cell = W * 0.18;
          maps.slice(0, 8).forEach((m, idx) => {
            EP08.fillHeatmap(ctx, m.flat(), W * 0.08 + (idx % cols) * (cell + 8), H * 0.22 + ((idx / cols) | 0) * (cell + 8), cell, cell, m[0].length, m.length);
          });
        }
        const counters = [];
        if (cfg.labelTop) counters.push({ text: `clase ${ph.alexnet.top_class}` });
        if (cfg.depth) counters.push({ text: ph.depth.model_id });
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: label }],
          counters,
          cite: cfg.cite || "EP08",
        });
        vignette(ctx, W, H, 0.04);
      },
    };
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx) {
      const table = {
        g_01_foto: { photoId: "primary" },
        g_02_filtros_sobre_foto: { photoId: "primary", maps: true },
        g_03_parrilla_filtros: { filters: true },
        g_04_lo_que_sobrevive: { maps: true },
        g_05_etiqueta: { labelTop: true },
        g_06_relieve: { depth: true },
        g_07_sam_clic: { sam: true },
        g_08_detr_cajas: { detr: true },
        g_09_camino_filtros: { maps: true },
        g_10_cuatro_redes: { depth: true, sam: true, detr: true, photoAlpha: 0.85 },
        g_11_otra_foto: { photoId: "secondary" },
        g_12_eco_bordes: { photoId: "secondary", maps: true },
        g_13_eco_filtros_final: { photoId: "secondary", filters: true },
      };
      const cfg = table[opts.scene] || { photoId: "primary" };
      if (opts.scene === "g_03_parrilla_filtros" || opts.scene === "g_13_eco_filtros_final") {
        return mkScene(opts, ctx, { ...cfg, filters: true });
      }
      return mkScene(opts, ctx, cfg);
    },
  });
})();