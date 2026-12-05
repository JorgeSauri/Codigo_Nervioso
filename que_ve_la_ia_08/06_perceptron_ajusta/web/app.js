/* Perceptrón · Rosenblatt (1958). CC0 */
(function () {
  const { CN, mulberry32, drawOverlay, vignette } = CNCore;
  const SCENES = { per_01_ajusta_con_datos: { dur: 4.2, cite: "Regla del perceptrón (formulación estándar) · Rosenblatt (1958)" } };

  EP08.bootEp08({
    scenes: SCENES,
    create(opts, ctx, canvas, clock) {
      const rnd = mulberry32(1958);
      const ptsA = [];
      const ptsB = [];
      for (let i = 0; i < 28; i++) {
        ptsA.push({ x: 0.22 + rnd() * 0.22, y: 0.2 + rnd() * 0.6, ytrue: 1 });
        ptsB.push({ x: 0.56 + rnd() * 0.22, y: 0.2 + rnd() * 0.6, ytrue: -1 });
      }
      let w = rnd() * 2 - 1;
      let b = rnd() * 2 - 1;
      const eta = 0.08;
      let updates = 0;
      let errors = 28;

      function classify(x, y) {
        return w * x + b - y > 0 ? 1 : -1;
      }

      function stepLearn() {
        errors = 0;
        [...ptsA, ...ptsB].forEach((p) => {
          const yh = w * p.x + b > 0 ? 1 : -1;
          const y = p.ytrue;
          if (yh !== y) {
            errors++;
            w += eta * (y - yh) * p.x;
            b += eta * (y - yh);
            updates++;
          }
        });
      }

      for (let i = 0; i < 80; i++) stepLearn();

      return {
        render(st, clock) {
          const { w: W, h: H } = opts;
          const u = st.content;
          const learnTicks = Math.floor(u * 180 + clock.t * 2);
          let ww = 0.2,
            bb = -0.15;
          let err = ptsA.length;
          for (let t = 0; t < learnTicks; t++) {
            err = 0;
            [...ptsA, ...ptsB].forEach((p) => {
              const yh = ww * p.x + bb > 0 ? 1 : -1;
              const y = p.ytrue;
              if (yh !== y) {
                err++;
                ww += eta * (y - yh) * p.x;
                bb += eta * (y - yh);
              }
            });
          }
          ctx.fillStyle = CN.navy;
          ctx.fillRect(0, 0, W, H);
          const margin = H * 0.12;
          const plotW = W - margin * 2;
          const plotH = H - margin * 2;
          ctx.strokeStyle = "rgba(138,147,166,0.35)";
          ctx.strokeRect(margin, margin, plotW, plotH);
          const drawPt = (p, col) => {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(margin + p.x * plotW, margin + p.y * plotH, 7, 0, Math.PI * 2);
            ctx.fill();
          };
          ptsA.forEach((p) => drawPt(p, CN.cian));
          ptsB.forEach((p) => drawPt(p, CN.coral));
          const x0 = margin;
          const x1 = margin + plotW;
          const lineY = (x) => margin + (-(ww * x - bb) / 1) * plotH;
          ctx.strokeStyle = CN.ocre;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x0, lineY(0));
          ctx.lineTo(x1, lineY(1));
          ctx.stroke();
          drawOverlay(ctx, {
            w: W,
            h: H,
            formato: opts.formato,
            lines: [{ text: "Un modelo que aprende pesos a partir de ejemplos" }],
            counters: [
              { text: `actualizaciones ${learnTicks}` },
              { text: `errores ${err}` },
            ],
            cite: SCENES.per_01_ajusta_con_datos.cite,
          });
          vignette(ctx, W, H, 0.04);
        },
      };
    },
  });
})();