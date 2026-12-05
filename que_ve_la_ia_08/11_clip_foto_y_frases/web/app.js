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
    if (!opts.capture && data) return Promise.resolve(data);
    return fetch("../precompute/out/clip.json").then((r) => r.json()).then((j) => {
      data = j;
      mainImg = new Image();
      return new Promise((res) => {
        mainImg.onload = () => res(j);
        mainImg.src = `data:image/png;base64,${j.images[0].image_b64}`;
      });
    });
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
            const cx = W * 0.5;
            const cy = H * 0.52;
            const rad = Math.min(W, H) * 0.34;
            data.points_2d.forEach((p, i) => {
              const reveal = Math.min(1, u * 1.4 - i * 0.04);
              if (reveal <= 0) return;
              const wob = EP08Motion.ping(t + i * 0.1, 2) * 4;
              const px = cx + p.x * rad + wob;
              const py = cy + p.y * rad;
              ctx.beginPath();
              ctx.arc(px, py, p.kind === "image" ? 10 : 6, 0, Math.PI * 2);
              ctx.fillStyle = p.kind === "image" ? CN.coral : CN.cian;
              ctx.globalAlpha = reveal;
              ctx.fill();
              ctx.globalAlpha = 1;
            });
            drawOverlay(ctx, {
              w: W,
              h: H,
              formato: opts.formato,
              lines: [{ text: "Imágenes y frases en un mismo espacio vectorial" }],
              cite: SCENES.clip_01_espacio_comun.cite,
            });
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