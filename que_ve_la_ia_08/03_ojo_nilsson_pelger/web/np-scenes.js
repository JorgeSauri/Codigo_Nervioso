/* Rediseño np_02, np_05, np_08, np_10. CC0 */
(function (global) {
  "use strict";
  const IDS = {
    np_02_informacion_espacial: 1,
    np_05_apertura: 1,
    np_08_una_generacion: 1,
    np_10_cronometro: 1,
  };

  function handles(id) {
    return !!IDS[id];
  }

  function box(W, H) {
    return { l: W * 0.05, t: H * 0.05, r: W * 0.95, b: H * 0.95 };
  }

  function fullP(clock, dur) {
    return Math.max(0, Math.min(1, clock.t / (dur + 3)));
  }

  function fit(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let s = text;
    while (s.length > 2 && ctx.measureText(s + "…").width > maxW) s = s.slice(0, -1);
    return s + "…";
  }

  function bi(ctx, es, en, x, y, maxW, esPx, align) {
    ctx.textAlign = align || "left";
    ctx.textBaseline = "top";
    ctx.font = `600 ${esPx}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#F4F1EA";
    ctx.fillText(fit(ctx, es, maxW), x, y);
    ctx.font = `${Math.round(esPx * 0.62)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText(fit(ctx, en, maxW), x, y + esPx * 1.05);
    ctx.textAlign = "left";
    return esPx * 1.85;
  }

  function field(ctx, data, cols, rows, x, y, w, h, gain) {
    const c = document.createElement("canvas");
    c.width = cols;
    c.height = rows;
    const g = c.getContext("2d");
    const im = g.createImageData(cols, rows);
    const k = gain == null ? 1 : gain;
    for (let i = 0; i < cols * rows; i++) {
      const v = Math.max(0, Math.min(1, data[i] * k));
      const gv = Math.round(16 + v * 228);
      const o = i * 4;
      im.data[o] = gv;
      im.data[o + 1] = Math.min(255, gv + 8);
      im.data[o + 2] = Math.min(255, gv + 22);
      im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(c, x, y, w, h);
    ctx.strokeStyle = "rgba(0,229,199,0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  function rays(ctx, x, y, w, h, focused, t) {
    const n = 9;
    const dash = (t * 140) % 28;
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -dash;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "rgba(0,229,199,0.85)";
    const y0 = y + h * 0.06;
    const yRet = y + h * 0.9;
    const yFocus = y + h * (0.42 + (1 - focused) * 0.28);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const x0 = x + w * (0.12 + u * 0.76);
      const spread = (x0 - (x + w * 0.5)) * (1 - focused * 0.92);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x + w * 0.5 + spread * 0.45, yFocus, x + w * 0.5 + spread * (focused > 0.4 ? 0.08 : 0.85), yRet);
      ctx.stroke();
    }
    ctx.restore();
  }

  function eyePlate(ctx, x, y, w, h, morph, t) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = "#10182e";
    ctx.fillRect(x, y, w, h);
    const api = eyePlate.draw;
    if (api) api(ctx, x + w * 0.04, y + h * 0.08, w * 0.92, h * 0.84, morph, t);
    rays(ctx, x, y, w, h, morph.lens * 0.85 + morph.hole * 0.45 + morph.cup * 0.15, t);
    ctx.restore();
  }

  function render(sceneId, ctx, opts, clock, api) {
    const { w: W, h: H } = opts;
    const CN = api.CN;
    const dur = api.dur;
    const p = fullP(clock, dur);
    const t = clock.t;
    const b = box(W, H);
    const vert = opts.formato === "9x16";
    ctx.fillStyle = CN.navy;
    ctx.fillRect(0, 0, W, H);

    if (sceneId === "np_02_informacion_espacial") render02(ctx, opts, b, p, t, vert, api);
    else if (sceneId === "np_05_apertura") render05(ctx, opts, b, p, t, vert, api);
    else if (sceneId === "np_08_una_generacion") render08(ctx, opts, b, p, t, vert, api);
    else render10(ctx, opts, b, p, t, vert, api);
  }

  function render02(ctx, opts, b, p, t, vert, api) {
    const { w: W, h: H } = opts;
    const innerW = b.r - b.l;
    bi(
      ctx,
      "La imagen exige información espacial",
      "An image needs spatial information",
      b.l,
      b.t,
      innerW,
      vert ? Math.round(W * 0.045) : Math.round(H * 0.048)
    );
    const top = b.t + (vert ? H * 0.1 : H * 0.12);
    const flat = api.blurFlat;
    const sharp = api.blurSharp;
    const sweep = 0.35 + 0.65 * p;
    const cols = [
      {
        morph: { flat: 1, cup: 0.05, hole: 0, lens: 0 },
        es: "Parche plano",
        en: "Flat patch",
        img: flat,
        cap: "Casi uniforme",
        capEn: "Almost uniform",
        gain: 0.85,
      },
      {
        morph: { flat: 0.05, cup: 1, hole: 0.35, lens: 0.2 + 0.6 * sweep },
        es: "Copa con apertura",
        en: "Cup with aperture",
        img: sharp,
        cap: "Con detalle espacial",
        capEn: "Spatial detail",
        gain: 1,
      },
    ];
    if (!vert) {
      const gap = innerW * 0.04;
      const colW = (innerW - gap) / 2;
      const eyeH = (b.b - top) * 0.52;
      const imgH = (b.b - top) * 0.28;
      cols.forEach((c, i) => {
        const x = b.l + i * (colW + gap);
        bi(ctx, c.es, c.en, x, top, colW, Math.round(H * 0.032));
        const ey = top + H * 0.08;
        eyePlate(ctx, x, ey, colW, eyeH, c.morph, t + i);
        const iy = ey + eyeH + H * 0.02;
        field(ctx, c.img, api.cols, api.rows, x, iy, colW, Math.min(imgH, b.b - iy - H * 0.06), c.gain);
        bi(ctx, c.cap, c.capEn, x, iy + Math.min(imgH, b.b - iy - H * 0.06) + 6, colW, Math.round(H * 0.026));
      });
    } else {
      const rowH = (b.b - top) / 2;
      cols.forEach((c, i) => {
        const y = top + i * rowH;
        bi(ctx, c.es, c.en, b.l, y, innerW * 0.55, Math.round(W * 0.04));
        eyePlate(ctx, b.l, y + W * 0.1, innerW * 0.48, rowH * 0.72, c.morph, t);
        const ix = b.l + innerW * 0.52;
        const iw = innerW * 0.48;
        const ih = rowH * 0.55;
        field(ctx, c.img, api.cols, api.rows, ix, y + W * 0.12, iw, ih, c.gain);
        bi(ctx, c.cap, c.capEn, ix, y + W * 0.12 + ih + 8, iw, Math.round(W * 0.032));
      });
    }
    ctx.font = `${Math.round(vert ? W * 0.028 : H * 0.022)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.textAlign = "right";
    ctx.fillText("Nilsson y Pelger (1994)", b.r, b.b - (vert ? W * 0.04 : H * 0.03));
    ctx.textAlign = "left";
  }

  function render05(ctx, opts, b, p, t, vert, api) {
    const { h: H, w: W } = opts;
    const open = 1 - p;
    const sharpAmt = p;
    const innerW = b.r - b.l;
    bi(
      ctx,
      "La apertura se cierra: menos luz, más nitidez",
      "The aperture closes: less light, a sharper image",
      b.l,
      b.t,
      innerW,
      vert ? Math.round(W * 0.04) : Math.round(H * 0.042)
    );
    const top = b.t + (vert ? H * 0.11 : H * 0.13);
    const morph = { flat: 0.05, cup: 1, hole: 0.15 + open * 0.85, lens: 0 };
    const lvl = Math.round((1 - open) * (api.levels.length - 1));
    const img = api.levels[lvl];
    const gain = 0.38 + open * 0.62;
    if (!vert) {
      const colW = innerW * 0.46;
      eyePlate(ctx, b.l, top, colW, (b.b - top) * 0.78, morph, t);
      // apertura visible encima de la copa
      const ax = b.l + colW * 0.5;
      const ay = top + (b.b - top) * 0.22;
      const rw = colW * (0.035 + open * 0.2);
      const rh = rw * 0.55;
      ctx.fillStyle = "#05070f";
      ctx.beginPath();
      ctx.ellipse(ax, ay, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#00E5C7";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.font = `600 ${Math.round(H * 0.028)}px "CN Grotesk", sans-serif`;
      ctx.fillStyle = "#F4F1EA";
      ctx.textAlign = "center";
      ctx.fillText(open > 0.5 ? "apertura ancha" : "apertura estrecha", ax, ay + rh + 10);
      ctx.font = `${Math.round(H * 0.02)}px "CN Inter", sans-serif`;
      ctx.fillStyle = "#8A93A6";
      ctx.fillText(open > 0.5 ? "wide aperture" : "narrow aperture", ax, ay + rh + H * 0.05);
      ctx.textAlign = "left";
      const ix = b.l + colW + innerW * 0.06;
      const iw = b.r - ix;
      const ih = (b.b - top) * 0.62;
      field(ctx, img, api.cols, api.rows, ix, top + H * 0.04, iw, ih, gain);
      bi(
        ctx,
        sharpAmt > 0.55 ? "Más nítida y más oscura" : "Borrada, con más luz",
        sharpAmt > 0.55 ? "Sharper and dimmer" : "Blurred, with more light",
        ix,
        top + H * 0.04 + ih + 8,
        iw,
        Math.round(H * 0.03)
      );
    } else {
      eyePlate(ctx, b.l, top, innerW, (b.b - top) * 0.42, morph, t);
      const ih = (b.b - top) * 0.32;
      field(ctx, img, api.cols, api.rows, b.l, top + (b.b - top) * 0.46, innerW, ih, gain);
    }
    const esPx = vert ? Math.round(W * 0.055) : Math.round(H * 0.055);
    const yN = b.b - esPx * 2.3;
    ctx.font = `600 ${esPx}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#00E5C7";
    ctx.textBaseline = "top";
    const pct = Math.round((1 - open) * 100);
    ctx.fillText(`apertura ${pct}% cerrada`, b.l, yN);
    ctx.font = `${Math.round(esPx * 0.45)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText("aperture closing  ·  pinhole: less light, higher resolution", b.l, yN + esPx * 1.05);
  }

  function render08(ctx, opts, b, p, t, vert, api) {
    const { w: W, h: H } = opts;
    const innerW = b.r - b.l;
    bi(
      ctx,
      "Un paso del 1 % apenas cambia la forma",
      "One 1% step barely changes the shape",
      b.l,
      b.t,
      innerW * (vert ? 1 : 0.62),
      vert ? Math.round(W * 0.042) : Math.round(H * 0.04)
    );
    const before = { flat: 0, cup: 0.72, hole: 0.4, lens: 0.55 };
    const after = { flat: 0, cup: 0.72 * 1.01, hole: 0.4, lens: 0.55 * 1.01 };
    const top = b.t + (vert ? H * 0.1 : H * 0.14);
    const eyeW = vert ? innerW * 0.92 : innerW * 0.46;
    const eyeH = vert ? (b.b - top) * 0.34 : (b.b - top) * 0.72;
    const ex = b.l + (vert ? innerW * 0.04 : 0);
    ctx.globalAlpha = 0.45;
    eyePlate(ctx, ex, top, eyeW, eyeH, before, t);
    ctx.globalAlpha = 0.9;
    const nudge = eyeW * 0.01 * (0.5 + 0.5 * Math.sin(t * 2));
    eyePlate(ctx, ex + nudge, top + nudge * 0.3, eyeW, eyeH, after, t + 0.4);
    ctx.globalAlpha = 1;
    // recorte ampliado del borde
    const zx = vert ? b.l : b.l + eyeW + innerW * 0.06;
    const zy = vert ? top + eyeH + H * 0.03 : top;
    const zw = vert ? innerW : b.r - zx;
    const zh = vert ? (b.b - zy) * 0.42 : eyeH * 0.55;
    ctx.save();
    ctx.strokeStyle = "#00E5C7";
    ctx.lineWidth = 2;
    ctx.strokeRect(zx, zy, zw, zh);
    ctx.beginPath();
    ctx.rect(zx, zy, zw, zh);
    ctx.clip();
    ctx.translate(zx + zw * 0.5, zy + zh * 0.55);
    ctx.scale(2.4, 2.4);
    ctx.translate(-(ex + eyeW * 0.5), -(top + eyeH * 0.55));
    eyePlate(ctx, ex, top, eyeW, eyeH, before, t);
    eyePlate(ctx, ex + nudge, top, eyeW, eyeH, after, t);
    ctx.restore();
    bi(ctx, "Antes y después, superpuestos", "Before and after, overlaid", zx, zy + zh + 8, zw, vert ? Math.round(W * 0.032) : Math.round(H * 0.026));

    const esPx = vert ? Math.round(W * 0.08) : Math.round(H * 0.07);
    const yN = b.b - esPx * 2.15;
    ctx.textBaseline = "top";
    ctx.font = `700 ${esPx}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#00E5C7";
    ctx.fillText("+1 %", b.l, yN);
    ctx.font = `600 ${Math.round(esPx * 0.42)}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#F4F1EA";
    ctx.fillText(fit(ctx, "1 de 1 829 pasos · ~199 generaciones", innerW), b.l, yN + esPx * 1.05);
    ctx.font = `${Math.round(esPx * 0.28)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#8A93A6";
    ctx.fillText("Nilsson & Pelger (1994): 1,829 steps of 1%", b.l, yN + esPx * 1.55);
  }

  function render10(ctx, opts, b, p, t, vert, api) {
    const { w: W, h: H } = opts;
    const innerW = b.r - b.l;
    const years = Math.round(api.TOTAL_YEARS * Math.min(1, Math.pow(p / 0.86, 0.8)));
    const label = years.toLocaleString("es-MX");
    bi(
      ctx,
      "De parche plano a cámara con lente",
      "From a flat patch to a camera eye",
      b.l,
      b.t,
      innerW,
      vert ? Math.round(W * 0.04) : Math.round(H * 0.036)
    );
    const esPx = vert ? Math.round(W * 0.11) : Math.round(H * 0.12);
    const yNum = b.t + (vert ? H * 0.1 : H * 0.1);
    ctx.font = `700 ${esPx}px "CN Grotesk", sans-serif`;
    ctx.fillStyle = "#00E5C7";
    ctx.textBaseline = "top";
    ctx.fillText(label, b.l, yNum);
    ctx.font = `${Math.round(esPx * 0.28)}px "CN Inter", sans-serif`;
    ctx.fillStyle = "#F4F1EA";
    ctx.fillText("generaciones  ≈  años", b.l, yNum + esPx * 1.02);
    ctx.fillStyle = "#8A93A6";
    ctx.font = `${Math.round(esPx * 0.2)}px "CN Inter", sans-serif`;
    ctx.fillText("Nilsson y Pelger (1994) · 1 829 × ln(1,01)/ln(1,00005)", b.l, yNum + esPx * 1.38);

    const stages = [
      { es: "Plano", en: "Flat", m: { flat: 1, cup: 0, hole: 0, lens: 0 } },
      { es: "Copa", en: "Cup", m: { flat: 0.15, cup: 1, hole: 0, lens: 0 } },
      { es: "Agujero", en: "Pinhole", m: { flat: 0.05, cup: 0.9, hole: 1, lens: 0 } },
      { es: "Lente", en: "Lens", m: { flat: 0, cup: 0.7, hole: 0.35, lens: 1 } },
    ];
    const idx = Math.min(3, Math.floor(p * 4));
    const morph = stages[idx].m;
    const eyeTop = yNum + esPx * 1.7;
    const timeH = vert ? H * 0.12 : H * 0.1;
    const eyeH = b.b - eyeTop - timeH - H * 0.04;
    const eyeW = vert ? innerW : Math.min(innerW * 0.7, eyeH * 1.6);
    eyePlate(ctx, b.l + (innerW - eyeW) / 2, eyeTop, eyeW, Math.max(40, eyeH), morph, t);

    const ty = b.b - timeH;
    const tw = innerW;
    ctx.fillStyle = "rgba(138,147,166,0.25)";
    ctx.fillRect(b.l, ty + timeH * 0.35, tw, 6);
    ctx.fillStyle = "#00E5C7";
    ctx.fillRect(b.l, ty + timeH * 0.35, tw * p, 6);
    stages.forEach((s, i) => {
      const x = b.l + (tw * (i + 0.5)) / 4;
      ctx.beginPath();
      ctx.arc(x, ty + timeH * 0.35 + 3, i === idx ? 8 : 5, 0, Math.PI * 2);
      ctx.fillStyle = i <= idx ? "#00E5C7" : "#8A93A6";
      ctx.fill();
      ctx.font = `600 ${Math.round(vert ? W * 0.03 : H * 0.026)}px "CN Grotesk", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#F4F1EA";
      ctx.fillText(s.es, x, ty + timeH * 0.55);
      ctx.font = `${Math.round(vert ? W * 0.022 : H * 0.018)}px "CN Inter", sans-serif`;
      ctx.fillStyle = "#8A93A6";
      ctx.fillText(s.en, x, ty + timeH * 0.55 + (vert ? W * 0.034 : H * 0.028));
      ctx.textAlign = "left";
    });
  }

  global.EP08Nilsson = {
    handles,
    render,
    bindEye(fn) {
      eyePlate.draw = fn;
    },
  };
})(window);
