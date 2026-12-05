/* Figuritas EP08 — ../../assets/png desde web/. CC0 */
(function (global) {
  "use strict";
  const cache = new Map();

  function url(name) {
    return `../../assets/png/${name.replace(/\.png$/, "")}.png`;
  }

  function load(name) {
    const key = name;
    if (cache.has(key)) return cache.get(key);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url(name);
    });
    cache.set(key, p);
    return p;
  }

  function drawClay(ctx, img, x, y, size, opts = {}) {
    const s = size;
    const squash = opts.squash != null ? opts.squash : 1;
    const rot = opts.rot || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, squash);
    if (img) {
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = s * 0.08;
      ctx.shadowOffsetY = s * 0.04;
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
    } else {
      ctx.fillStyle = "#00E5C7";
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.35, s * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  global.ClaySprites = { load, drawClay, url };
})(window);