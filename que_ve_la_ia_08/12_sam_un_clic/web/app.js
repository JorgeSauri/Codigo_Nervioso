/* SAM · segmentar con un clic. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    sam_01_recorta_sin_nombrar: { dur: 6.9, cite: "Segment Anything · Kirillov et al. (2023)" },
    sam_02_punto_y_caja: { dur: 2.7, cite: "Prompt: punto + caja · facebook/sam-vit-base" },
    sam_03_un_clic: { dur: 2.5, cite: "Un clic → máscara" },
  };

  let data = null;
  let img = null;

  function decodeRle(rle) {
    const h = rle.size[0];
    const w = rle.size[1];
    const out = new Uint8Array(h * w);
    let idx = 0;
    let val = 0;
    for (const run of rle.counts) {
      for (let k = 0; k < run; k++) out[idx++] = val;
      val = 1 - val;
    }
    return { w, h, data: out };
  }

  function loadSam(opts) {
    if (!opts.capture && data) return Promise.resolve(data);
    return fetch("../precompute/out/sam.json")
      .then((r) => r.json())
      .then((j) => {
        data = j;
        img = new Image();
        return new Promise((res) => {
          img.onload = () => res(j);
          img.src = `data:image/png;base64,${j.image_b64}`;
        });
      });
  }

  function drawMask(ctx, mask, x, y, dw, dh, alpha) {
    const { w, h, data: md } = mask;
    const scaleX = dw / w;
    const scaleY = dh / h;
    ctx.save();
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if (!md[j + i * h]) continue;
        ctx.fillStyle = `rgba(0,229,199,${alpha})`;
        ctx.fillRect(x + i * scaleX, y + j * scaleY, scaleX + 0.5, scaleY + 0.5);
      }
    }
    ctx.restore();
  }

  function layout(opts) {
    const { w: W, h: H } = opts;
    const mw = data.meta.width;
    const mh = data.meta.height;
    const scale = Math.min((W * 0.84) / mw, (H * 0.62) / mh);
    const dw = mw * scale;
    const dh = mh * scale;
    const x = (W - dw) / 2;
    const y = H * 0.17;
    return { x, y, dw, dh, scale };
  }

  function sceneCrop(opts, ctx) {
    return {
      load: () => loadSam(opts),
      render(st, clock) {
        const { w: W, h: H } = opts;
        const u = st.content;
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        const lay = layout(opts);
        const z = 1 + 0.03 * u;
        if (img) ctx.drawImage(img, lay.x - lay.dw * (z - 1) / 2, lay.y - lay.dh * (z - 1) / 2, lay.dw * z, lay.dh * z);
        const m = decodeRle(data.primary.mask_rle);
        const grow = Math.min(1, u * 1.05);
        drawMask(ctx, m, lay.x, lay.y, lay.dw, lay.dh, 0.45 * grow);
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: "Recorte sin nombrar clases: solo región" }],
          counters: [{ text: `IoU ${data.primary.iou}` }],
          cite: SCENES.sam_01_recorta_sin_nombrar.cite,
        });
        vignette(ctx, W, H, 0.04);
      },
    };
  }

  function scenePointBox(opts, ctx) {
    return {
      load: () => loadSam(opts),
      render(st) {
        const { w: W, h: H } = opts;
        const u = st.content;
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        const lay = layout(opts);
        if (img) ctx.drawImage(img, lay.x, lay.y, lay.dw, lay.dh);
        const pr = data.primary;
        const m = decodeRle(pr.mask_rle);
        if (u > 0.35) drawMask(ctx, m, lay.x, lay.y, lay.dw, lay.dh, 0.28);
        const pt = pr.points[0];
        const px = lay.x + pt[0] * lay.scale;
        const py = lay.y + pt[1] * lay.scale;
        ctx.fillStyle = CN.coral;
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fill();
        const b = pr.bbox;
        if (u > 0.15) {
          ctx.strokeStyle = CN.ocre;
          ctx.lineWidth = 3;
          ctx.strokeRect(
            lay.x + b[0] * lay.scale,
            lay.y + b[1] * lay.scale,
            (b[2] - b[0]) * lay.scale,
            (b[3] - b[1]) * lay.scale
          );
        }
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: "Punto positivo y caja ajustada" }],
          cite: SCENES.sam_02_punto_y_caja.cite,
        });
        vignette(ctx, W, H, 0.05);
      },
    };
  }

  function sceneOneClick(opts, ctx) {
    return {
      load: () => loadSam(opts),
      render(st) {
        const { w: W, h: H } = opts;
        const u = st.content;
        ctx.fillStyle = CN.navy;
        ctx.fillRect(0, 0, W, H);
        const lay = layout(opts);
        if (img) ctx.drawImage(img, lay.x, lay.y, lay.dw, lay.dh);
        const pr = data.primary;
        const pt = pr.points[0];
        const px = lay.x + pt[0] * lay.scale;
        const py = lay.y + pt[1] * lay.scale;
        if (u > 0.12) {
          const m = decodeRle(pr.mask_rle);
          drawMask(ctx, m, lay.x, lay.y, lay.dw, lay.dh, 0.42 * Math.min(1, (u - 0.12) / 0.4));
        }
        ctx.fillStyle = CN.cian;
        ctx.beginPath();
        ctx.arc(px, py, 6 + u * 4, 0, Math.PI * 2);
        ctx.fill();
        drawOverlay(ctx, {
          w: W,
          h: H,
          formato: opts.formato,
          lines: [{ text: "Un clic basta como prompt" }],
          cite: SCENES.sam_03_un_clic.cite,
        });
        vignette(ctx, W, H, 0.04);
      },
    };
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx) {
      if (opts.scene === "sam_02_punto_y_caja") return scenePointBox(opts, ctx);
      if (opts.scene === "sam_03_un_clic") return sceneOneClick(opts, ctx);
      return sceneCrop(opts, ctx);
    },
  });
})();