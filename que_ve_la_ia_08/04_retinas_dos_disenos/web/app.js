/* Retinas · Nilsson, Johnsen & Warrant (2023). CC0 */
(function () {
  const { CN, mulberry32, drawOverlay, vignette } = CNCore;
  const CITE =
    "Comparación de diseños retinianos · Nilsson, Johnsen & Warrant (2023)";

  const SCENES = {
    ret_01_dos_camaras: { dur: 4.4, label: "Dos cámaras, dos cableados" },
    ret_02_vertebrado_luz: { dur: 6.1, label: "Vertebrado: luz atraviesa capas" },
    ret_03_nervio_sale: { dur: 6.2, label: "El nervio óptico sale hacia adelante" },
    ret_04_punto_ciego: { dur: 2.3, label: "Zona sin fotorreceptores" },
    ret_05_cefalopodo: { dur: 5.5, label: "Cefalópodo: fotorreceptores al frente" },
    ret_06_capa_transparente: { dur: 3.5, label: "Telófona capa transparente" },
    ret_07_campo_visual: { dur: 4.6, label: "Campo visual y sombra óptica" },
    ret_08_dos_ojos: { dur: 6.5, label: "Binocularidad y trazas de luz" },
    ret_09_prueba_punto_ciego: { dur: 6.2, label: "Prueba del punto ciego" },
  };

  function drawLayerStack(ctx, x, y, w, h, invert, u, showBlind) {
    const layers = invert
      ? [
          { name: "retina", c: CN.coral, t: 0.92 },
          { name: "pigmento", c: "#2a3555", t: 0.78 },
          { name: "bipolares", c: CN.ocre, t: 0.62 },
          { name: "telófona", c: "rgba(0,229,199,0.35)", t: 0.38 },
        ]
      : [
          { name: "telófona", c: "rgba(0,229,199,0.22)", t: 0.15 },
          { name: "bipolares", c: CN.ocre, t: 0.32 },
          { name: "soma", c: "#3d4a66", t: 0.48 },
          { name: "conos/bastones", c: CN.coral, t: 0.68 },
          { name: "pigmento", c: "#1e2840", t: 0.82 },
        ];
    const bandH = h / (layers.length + 1);
    layers.forEach((L, i) => {
      const ly = y + bandH * (i + 0.6);
      ctx.fillStyle = L.c;
      ctx.fillRect(x, ly, w, bandH * 0.78);
      if (!invert && i === layers.length - 1 && showBlind) {
        const bx = x + w * 0.72;
        ctx.fillStyle = CN.navy;
        ctx.fillRect(bx, ly, w * 0.18, bandH * 0.78);
        ctx.fillStyle = CN.gris;
        ctx.font = `600 ${Math.round(h * 0.045)}px "CN Grotesk", sans-serif`;
        ctx.fillText("punto ciego", bx - w * 0.02, ly - 6);
      }
    });
    ctx.fillStyle = CN.papel;
    ctx.font = `${Math.round(12 + w * 0.003)}px "CN Mono", monospace`;
    ctx.fillText(invert ? "cefalópodo" : "vertebrado", x, y - 8);
  }

  function drawRays(ctx, x0, y0, x1, y1, n, strength, u) {
    ctx.save();
    ctx.strokeStyle = `rgba(0,229,199,${strength})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const sx = x0 + (x1 - x0) * t;
      const bend = Math.sin(u * Math.PI * 2 + t * 4) * 8;
      ctx.beginPath();
      ctx.moveTo(sx, y0);
      ctx.quadraticCurveTo(sx + bend, (y0 + y1) * 0.5, sx + bend * 0.3, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEyeIcon(ctx, cx, cy, r, invert) {
    ctx.fillStyle = "rgba(244,241,234,0.08)";
    ctx.strokeStyle = CN.cian;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.4, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = invert ? CN.coral : CN.ocre;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawOpticInset(ctx, x, y, w, h, t, gone) {
    ctx.save();
    ctx.fillStyle = "#10182e";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#00E5C7";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    const cx = x + w * 0.58;
    const cy = y + h * 0.52;
    const rx = w * 0.28;
    const ry = h * 0.32;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "#F4F1EA";
    ctx.stroke();
    const dx = cx + rx * 0.45;
    const dy = cy - ry * 0.05;
    ctx.fillStyle = "#0B1020";
    ctx.beginPath();
    ctx.arc(dx, dy, Math.min(w, h) * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FF6B4A";
    ctx.stroke();
    const dash = (t * 90) % 20;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -dash;
    ctx.strokeStyle = gone ? "#FF6B4A" : "#00E5C7";
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y + h * 0.22);
    ctx.lineTo(dx, dy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#F4F1EA";
    ctx.font = `600 ${Math.round(h * 0.11)}px "CN Grotesk", sans-serif`;
    ctx.fillText("disco óptico", x + w * 0.06, y + h * 0.1);
    ctx.fillStyle = "#8A93A6";
    ctx.font = `${Math.round(h * 0.08)}px "CN Inter", sans-serif`;
    ctx.fillText("optic disc", x + w * 0.06, y + h * 0.22);
    ctx.restore();
  }

  function drawBlindSpotTest(ctx, W, H, u, t) {
    const vert = H > W;
    const l = W * 0.05;
    const r = W * 0.95;
    const top = H * 0.05;
    const bot = H * 0.95;
    const esPx = vert ? Math.round(W * 0.045) : Math.round(H * 0.046);
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.font = `600 ${esPx}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#F4F1EA";
    ctx.fillText("Prueba del punto ciego", l, top);
    ctx.font = `${Math.round(esPx * 0.55)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText("Blind-spot test  ·  cierra el ojo derecho y mira la cruz", l, top + esPx * 1.1);
    ctx.fillText("Close the right eye and look at the cross", l, top + esPx * 1.7);

    const gone = u > 0.62;
    const fade = gone ? Math.max(0, 1 - (u - 0.62) / 0.22) : 1;
    const cy = vert ? H * 0.4 : H * 0.46;
    const crossX = l + (r - l) * (vert ? 0.22 : 0.2);
    const dotX = l + (r - l) * (vert ? 0.78 : 0.78);
    const arm = vert ? W * 0.07 : H * 0.07;
    ctx.strokeStyle = "#F4F1EA";
    ctx.lineWidth = Math.max(6, arm * 0.18);
    ctx.beginPath();
    ctx.moveTo(crossX - arm, cy);
    ctx.lineTo(crossX + arm, cy);
    ctx.moveTo(crossX, cy - arm);
    ctx.lineTo(crossX, cy + arm);
    ctx.stroke();
    const pulse = 1 + 0.06 * Math.sin(t * 3);
    if (fade > 0.02) {
      ctx.globalAlpha = fade;
      ctx.fillStyle = "#00E5C7";
      ctx.beginPath();
      ctx.arc(dotX, cy, arm * 0.42 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = "rgba(0,229,199,0.35)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dotX, cy, arm * 0.7 + (u - 0.7) * 40, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = `600 ${Math.round(esPx * 0.7)}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = fade < 0.2 ? "#00E5C7" : "#F4F1EA";
    ctx.textAlign = "center";
    const msg = fade < 0.2 ? "El punto cayó en la mancha ciega" : "El punto sigue en el campo";
    const msgEn = fade < 0.2 ? "The spot has landed on the blind spot" : "The spot is still in view";
    ctx.fillText(msg, (l + r) / 2, cy + arm * 2.2);
    ctx.font = `${Math.round(esPx * 0.45)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText(msgEn, (l + r) / 2, cy + arm * 2.2 + esPx * 0.85);
    ctx.textAlign = "left";

    const iw = vert ? (r - l) * 0.92 : (r - l) * 0.34;
    const ih = vert ? H * 0.22 : H * 0.28;
    const ix = r - iw;
    const iy = bot - ih;
    drawOpticInset(ctx, ix, iy, iw, ih, t, fade < 0.2);
    ctx.font = `${Math.round(esPx * 0.4)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText("Nilsson, Johnsen y Warrant (2023)", l, bot - esPx * 0.45);
  }

  EP08.bootEp08({
    meta: { dur: 5, cite: CITE },
    scenes: SCENES,
    create(opts, ctx, canvas, clock, sceneMeta) {
      const sceneId = SCENES[opts.scene] ? opts.scene : "ret_01_dos_camaras";
      const rnd = mulberry32(opts.seed + 42);
      let clayImgs = [null, null];

      return {
        async load() {
          if (!window.ClaySprites) return;
          const clayPromise = Promise.all([
            ClaySprites.load("clay_pez.png"),
            ClaySprites.load("clay_mosca.png"),
          ]);
          const fallback = new Promise((resolve) => {
            setTimeout(() => resolve([null, null]), 800);
          });
          clayImgs = await Promise.race([clayPromise, fallback]);
        },
        render(st, clock) {
          const { w: W, h: H } = opts;
          const u = CN.easeStd(st.content);
          const meta = SCENES[sceneId];
          if (sceneId === "ret_09_prueba_punto_ciego") {
            const p = Math.max(0, Math.min(1, clock.t / (meta.dur + 3)));
            ctx.fillStyle = CN.navy;
            ctx.fillRect(0, 0, W, H);
            drawBlindSpotTest(ctx, W, H, p, clock.t);
            return;
          }

          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);

          const pad = H * 0.11;
          const stackW = W * 0.38;
          const stackH = H * 0.55;

          if (sceneId === "ret_09_prueba_punto_ciego") {
            drawBlindSpotTest(ctx, W, H, u);
          } else if (sceneId === "ret_08_dos_ojos") {
            drawEyeIcon(ctx, W * 0.32, H * 0.42, H * 0.12, false);
            drawEyeIcon(ctx, W * 0.68, H * 0.42, H * 0.12, true);
            drawRays(ctx, W * 0.15, pad, W * 0.32, H * 0.35, 7, 0.35, u);
            drawRays(ctx, W * 0.85, pad, W * 0.68, H * 0.35, 7, 0.35, u + 0.3);
            if (clayImgs[0]) {
              ClaySprites.drawClay(ctx, clayImgs[0], W * 0.5, H * 0.72, H * 0.14, { squash: 0.95 });
            }
          } else if (sceneId === "ret_01_dos_camaras") {
            drawLayerStack(ctx, pad, pad + H * 0.08, stackW, stackH, false, u, false);
            drawLayerStack(ctx, W - pad - stackW, pad + H * 0.08, stackW, stackH, true, u, false);
            drawRays(ctx, W * 0.5, pad, W * 0.28, pad + H * 0.15, 5, 0.25 + u * 0.15, u);
            drawRays(ctx, W * 0.5, pad, W * 0.72, pad + H * 0.15, 5, 0.25 + u * 0.15, u + 0.5);
          } else {
            const invert =
              sceneId === "ret_05_cefalopodo" ||
              sceneId === "ret_06_capa_transparente";
            const showBlind =
              sceneId === "ret_03_nervio_sale" ||
              sceneId === "ret_04_punto_ciego";
            const x = (W - stackW) / 2;
            const y = pad + (sceneId === "ret_07_campo_visual" ? H * 0.05 : H * 0.12);
            drawLayerStack(ctx, x, y, stackW, stackH, invert, u, showBlind);
            const rayTop = pad;
            const rayBot = invert ? y + stackH * 0.35 : y + stackH * 0.75;
            drawRays(ctx, W * 0.5, rayTop, x + stackW * 0.5, rayBot, 9, 0.3 + u * 0.25, u);
            if (sceneId === "ret_02_vertebrado_luz" || sceneId === "ret_06_capa_transparente") {
              ctx.fillStyle = "rgba(0,229,199,0.12)";
              ctx.fillRect(x, y + stackH * (invert ? 0.2 : 0.05), stackW, stackH * (invert ? 0.25 : 0.35));
            }
            if (clayImgs[1] && sceneId === "ret_07_campo_visual") {
              ClaySprites.drawClay(ctx, clayImgs[1], x + stackW * 0.85, y + stackH * 1.08, H * 0.1, {
                rot: Math.sin(u * 6) * 0.15,
              });
            }
          }

          if (sceneId === "ret_04_punto_ciego") {
            ctx.fillStyle = CN.ocre;
            ctx.font = `${Math.round(14 + W * 0.004)}px "CN Mono", monospace`;
            ctx.fillText("sin fotorreceptores donde sale el nervio", pad, H - pad * 2);
          }

          drawOverlay(ctx, {
            w: W,
            h: H,
            formato: opts.formato,
            lines: [{ text: meta.label }],
            counters: [],
            cite: CITE,
          });
          vignette(ctx, W, H, 0.04);
        },
      };
    },
  });
})();