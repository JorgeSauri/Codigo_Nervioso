/* Helpers de animación continua (usa clock.t). CC0 */
(function (global) {
  "use strict";

  function loop(t, period) {
    return ((t % period) + period) % period;
  }

  function ping(t, period) {
    const u = loop(t, period) / period;
    return 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
  }

  function scanY(t, h, speed) {
    return ((t * speed) % 1) * h;
  }

  function cameraZoom(st, innerDur) {
    const z = 1 + 0.06 * st.content + 0.02 * Math.sin(st.content * Math.PI * 3);
    return z;
  }

  function stagger(i, n, u, spread) {
    const spreadV = spread ?? 0.15;
    return Math.min(1, Math.max(0, (u - (i / n) * spreadV) / (1 - spreadV)));
  }

  global.EP08Motion = { loop, ping, scanY, cameraZoom, stagger };
})(window);