/* EP08 — arranque por escena (?scene=ID&formato=&capture=1). CC0 */
(function (global) {
  "use strict";
  const core = global.CNCore;
  const HANDLE_S = 1.5;

  function parseSceneQuery() {
    const q = core.parseQuery();
    const params = new URLSearchParams(location.search);
    q.scene = params.get("scene") || "default";
    q.handle = HANDLE_S;
    return q;
  }

  function heatStops(t) {
    const u = Math.max(0, Math.min(1, t));
    if (u < 0.5) {
      const v = u * 2;
      return [
        Math.round(11 + (0 - 11) * v),
        Math.round(16 + (229 - 16) * v),
        Math.round(32 + (199 - 32) * v),
      ];
    }
    const v = (u - 0.5) * 2;
    return [
      Math.round(0 + (244 - 0) * v),
      Math.round(229 + (241 - 229) * v),
      Math.round(199 + (234 - 199) * v),
    ];
  }

  function fillHeatmap(ctx, values, x, y, w, h, cols, rows) {
    const cellW = w / cols;
    const cellH = h / rows;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const v = values[j * cols + i] ?? 0;
        const [r, g, b] = heatStops(v);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + i * cellW, y + j * cellH, cellW + 0.5, cellH + 0.5);
      }
    }
  }

  function sceneT(clock, dur) {
    const h = HANDLE_S;
    const inner = dur;
    const total = inner + 2 * h;
    const t = clock.t;
    if (t < h) return { phase: "in", u: t / h, content: 0, inner };
    if (t < h + inner) return { phase: "main", u: (t - h) / inner, content: (t - h) / inner, inner };
    return { phase: "out", u: (t - h - inner) / h, content: 1, inner };
  }

  function bootEp08(factory) {
    const opts = parseSceneQuery();
    const meta = factory.meta || { cite: "", dur: 8 };
    const sceneMeta = (factory.scenes && factory.scenes[opts.scene]) || meta;
    const innerDur = sceneMeta.dur != null ? sceneMeta.dur : meta.dur;
    const totalDur = innerDur + 2 * HANDLE_S;
    const canvas = document.getElementById("cn-canvas");
    const ctx = core.setupCanvas(canvas, opts);
    const clock = new core.SimClock(opts.fps);
    const sim = factory.create(opts, ctx, canvas, clock, sceneMeta);

    window.__duracion = totalDur;
    window.__listo = false;

    const draw = () => {
      const st = sceneT(clock, innerDur);
      sim.render(st, clock);
    };

    if (!opts.capture) {
      const loop = () => {
        clock.tick();
        draw();
        requestAnimationFrame(loop);
      };
      (async () => {
        if (sim.load) await sim.load();
        window.__listo = true;
        loop();
      })();
      return;
    }

    document.body.classList.add("cn-capture");
    global.__step = () => {
      clock.tick();
      draw();
    };
    global.__cnCapture = {
      opts,
      frame: 0,
      ready: false,
      verify() {
        const c = canvas;
        const cx = c.getContext("2d");
        const w = opts.w;
        const h = opts.h;
        const d = cx.getImageData((w / 2) | 0, (h / 2) | 0, 32, 32).data;
        let s = 0;
        let v = 0;
        for (let i = 0; i < d.length; i += 4) {
          s += d[i] + d[i + 1] + d[i + 2];
          v += Math.abs(d[i] - 11) + Math.abs(d[i + 1] - 16);
        }
        return s / (32 * 32 * 3) > 12 && v > 80;
      },
      async pullFrame() {
        global.__step();
        this.frame++;
        return canvas.toDataURL("image/png");
      },
    };
    (async () => {
      if (sim.load) await sim.load();
      window.__listo = true;
      global.__cnCapture.ready = true;
    })();
  }

  global.EP08 = {
    parseSceneQuery,
    sceneT,
    heatStops,
    fillHeatmap,
    bootEp08,
    HANDLE_S,
  };
})(window);