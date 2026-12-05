/* CLIP · imagen y texto. CC0 */
(function () {
  const { CN, drawOverlay, vignette } = CNCore;
  const SCENES = {
    clip_01_espacio_comun: { dur: 8.5, cite: "CLIP · Radford et al. (2021)" },
    clip_02_lista_de_frases: { dur: 8.3, cite: "openai/clip-vit-base-patch32" },
    clip_03_cuatro_frases: { dur: 4.4, cite: "Emparejar sin reentrenar" },
    clip_04_calcula_parecido: { dur: 7.5, cite: "Producto interno normalizado" },
  };

  let data = null;
  let mainImg = null;

  function loadClip(opts) {
    if (!opts.capture && data && data.space) return Promise.resolve(data);
    return fetch("../precompute/out/clip.json").then((r) => r.json()).then((j) => {
      data = j;
      const jobs = [];
      mainImg = new Image();
      jobs.push(new Promise((res) => {
        mainImg.onload = () => res();
        mainImg.onerror = () => res();
        mainImg.src = `data:image/png;base64,${j.images[0].image_b64}`;
      }));
      (j.space?.items || []).forEach((it) => {
        if (!it.thumb_b64) return;
        jobs.push(new Promise((res) => {
          const im = new Image();
          im.onload = () => {
            it._img = im;
            res();
          };
          im.onerror = () => res();
          im.src = `data:image/png;base64,${it.thumb_b64}`;
        }));
      });
      return Promise.all(jobs).then(() => j);
    });
  }

  function drawClipSpace(ctx, opts, clock) {
    const { w: W, h: H } = opts;
    const vert = opts.formato === "9x16";
    const dur = 8.5;
    const p = Math.max(0, Math.min(1, clock.t / (dur + 3)));
    const items = (data.space && data.space.items) || [];
    const l = W * 0.06;
    const rgt = W * 0.94;
    const top = H * 0.14;
    const bot = H * 0.92;
    const esPx = vert ? Math.round(W * 0.04) : Math.round(H * 0.04);
    ctx.textBaseline = "top";
    ctx.font = `600 ${esPx}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#F4F1EA";
    ctx.fillText("Imágenes y frases en el mismo espacio", l, H * 0.05);
    ctx.font = `${Math.round(esPx * 0.55)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText("Images and phrases in one embedding space  ·  CLIP PCA", l, H * 0.05 + esPx * 1.1);

    const camX = Math.sin(p * Math.PI * 2) * 0.08;
    const camY = Math.cos(p * Math.PI * 1.6) * 0.06;
    const zoom = 0.78 + 0.06 * Math.sin(clock.t * 0.4);
    const place = (it) => {
      const x = (it.x - camX) * zoom;
      const y = (it.y - camY) * zoom;
      const px = l + (Math.max(-1.05, Math.min(1.05, x)) * 0.5 + 0.5) * (rgt - l);
      const py = top + (Math.max(-1.05, Math.min(1.05, y)) * 0.5 + 0.5) * (bot - top);
      return [px, py];
    };
    const byPair = {};
    items.forEach((it) => {
      byPair[it.pair] = byPair[it.pair] || {};
      byPair[it.pair][it.kind] = it;
    });
    ctx.lineWidth = 1.5;
    Object.values(byPair).forEach((pair) => {
      if (!pair.image || !pair.text) return;
      const [x1, y1] = place(pair.image);
      const [x2, y2] = place(pair.text);
      const appear = 0.55 + 0.45 * Math.min(1, p * 1.2);
      ctx.globalAlpha = 0.35 + 0.4 * appear;
      ctx.strokeStyle = "#00E5C7";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
    const thumb = vert ? W * 0.11 : H * 0.1;
    items.forEach((it) => {
      const appear = 0.85 + 0.15 * Math.sin(clock.t * 0.8 + it.pair);
      const [x, y] = place(it);
      ctx.globalAlpha = appear;
      if (it.kind === "image" && it._img) {
        ctx.drawImage(it._img, x - thumb / 2, y - thumb / 2, thumb, thumb);
        ctx.strokeStyle = "#00E5C7";
        ctx.strokeRect(x - thumb / 2, y - thumb / 2, thumb, thumb);
        ctx.font = `600 ${Math.round(thumb * 0.18)}px "CN Grotesk", sans-serif`;
        ctx.fillStyle = "#F4F1EA";
        ctx.fillText(it.es, x - thumb / 2, y + thumb / 2 + 2);
        ctx.font = `${Math.round(thumb * 0.13)}px "CN Inter", sans-serif`;
        ctx.fillStyle = "#8A93A6";
        ctx.fillText(it.en, x - thumb / 2, y + thumb / 2 + thumb * 0.2);
      } else if (it.kind === "text") {
        ctx.font = `600 ${Math.round(thumb * 0.2)}px "CN Grotesk", sans-serif`;
        const tw = Math.min(rgt - l, ctx.measureText(it.es).width + 16);
        ctx.fillStyle = "rgba(11,16,32,0.88)";
        ctx.fillRect(x - 6, y - 4, tw, thumb * 0.42);
        ctx.fillStyle = "#F4F1EA";
        ctx.fillText(it.es, x, y);
        ctx.font = `${Math.round(thumb * 0.14)}px "CN Inter", sans-serif`;
        ctx.fillStyle = "#8A93A6";
        ctx.fillText(it.en, x, y + thumb * 0.22);
      }
      ctx.globalAlpha = 1;
    });
    ctx.font = `${Math.round(esPx * 0.45)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText("Radford et al. (2021) · openai/clip-vit-base-patch32", l, H * 0.955);
  }

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx, canvas, clock) {
      return {
        load: () => loadClip(opts),
        render(st, clock) {
          const { w: W, h: H } = opts;
          const u = st.content;
          const t = clock.t;
          const id = opts.scene;
          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);

          if (id === "clip_01_espacio_comun") {
            drawClipSpace(ctx, opts, clock);
          } else if (id === "clip_02_lista_de_frases") {
            if (mainImg) ctx.drawImage(mainImg, W * 0.06, H * 0.18, W * 0.32, W * 0.32);
            const ranked = data.main_similarities;
            const n = Math.min(ranked.length, Math.ceil(u * ranked.length));
            const x0 = W * 0.42;
            let y = H * 0.2;
            ranked.slice(0, n).forEach((row, i) => {
              const grow = CN.easeStd(Math.min(1, u * ranked.length - i));
              const barW = W * 0.48 * Math.max(0.05, (row.cosine + 1) / 2) * grow;
              ctx.fillStyle = i === 0 ? CN.cian : "rgba(138,147,166,0.35)";
              ctx.fillRect(x0, y + 8, barW, 18);
              ctx.font = `${Math.round(15 + W * 0.004)}px "CN Grotesk", sans-serif`;
              ctx.fillStyle = CN.papel;
              ctx.fillText(row.text.slice(0, 42), x0, y);
              y += 42;
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "Lista de frases candidatas" }],
              cite: SCENES.clip_02_lista_de_frases.cite,
            });
          } else if (id === "clip_03_cuatro_frases") {
            const top = data.top4;
            const panelTop = H * 0.14;
            const rowH = H * 0.14;
            top.forEach((row, i) => {
              const reveal = EP08Motion.stagger(i, top.length, u, 0.25);
              const y = panelTop + i * rowH;
              ctx.globalAlpha = 0.25 + 0.75 * reveal;
              ctx.fillStyle = i === 0 ? "rgba(0,229,199,0.15)" : "rgba(138,147,166,0.08)";
              ctx.fillRect(W * 0.06, y - 6, W * 0.88, rowH - 10);
              ctx.font = `${Math.round(18 + W * 0.005)}px "CN Grotesk", sans-serif`;
              ctx.fillStyle = i === 0 ? CN.cian : CN.papel;
              ctx.fillText(row.text, W * 0.1, y + 22);
              ctx.font = `${Math.round(14 + W * 0.004)}px "CN Mono", monospace`;
              ctx.fillStyle = CN.ocre;
              ctx.fillText(`similitud ${row.cosine.toFixed(3)}`, W * 0.1, y + 46);
              ctx.globalAlpha = 1;
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [],
              counters: [{ text: "Pruébalo: taco · enchufe · cara · perro" }],
              cite: SCENES.clip_03_cuatro_frases.cite,
            });
          } else {
            const tIdx = Math.min(data.texts.length - 1, Math.floor(u * data.texts.length));
            const txt = data.texts[tIdx];
            const sim = data.main_similarities.find((r) => r.text === txt) || { cosine: 0 };
            if (mainImg) ctx.drawImage(mainImg, W * 0.08, H * 0.22, W * 0.28, W * 0.28);
            ctx.font = `${Math.round(22 + W * 0.006)}px "CN Grotesk", sans-serif`;
            ctx.fillStyle = CN.papel;
            ctx.fillText(`"${txt}"`, W * 0.42, H * 0.35);
            const meter = W * 0.42;
            ctx.fillStyle = "rgba(138,147,166,0.3)";
            ctx.fillRect(meter, H * 0.45, W * 0.5, 24);
            const fill = (sim.cosine + 1) / 2;
            ctx.fillStyle = CN.cian;
            ctx.fillRect(meter, H * 0.45, W * 0.5 * fill * EP08Motion.ping(t, 1.5), 24);
            ctx.font = `${Math.round(16 + W * 0.004)}px "CN Mono", monospace`;
            ctx.fillText(`cos = ${sim.cosine.toFixed(4)}`, meter, H * 0.52);
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "Parecido = coseno entre embeddings" }],
              cite: SCENES.clip_04_calcula_parecido.cite,
            });
          }
          vignette(ctx, W, H, 0.04);
        },
      };
    },
  });
})();