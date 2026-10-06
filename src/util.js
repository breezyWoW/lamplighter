'use strict';
// Общие утилиты: математика, шум, цвета.
window.G = window.G || {};
(function (G) {
  const U = {};
  U.TAU = Math.PI * 2;
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.invLerp = (a, b, v) => (v - a) / (b - a);
  U.rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  U.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  U.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  U.chance = (p) => Math.random() < p;
  U.sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
  U.approach = (v, t, d) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));
  U.damp = (rate, dt) => 1 - Math.exp(-rate * dt);
  U.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  U.wrapAngle = (a) => {
    while (a > Math.PI) a -= U.TAU;
    while (a < -Math.PI) a += U.TAU;
    return a;
  };
  U.ease = {
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inCubic: (t) => t * t * t,
    inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outQuad: (t) => 1 - (1 - t) * (1 - t),
    inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
    outBack: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    outElastic: (t) => {
      if (t === 0 || t === 1) return t;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
    },
  };

  // Детерминированный генератор (mulberry32)
  U.rng = function (seed) {
    let a = seed >>> 0;
    const f = function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a0, b0) => a0 + f() * (b0 - a0);
    f.int = (a0, b0) => Math.floor(a0 + f() * (b0 - a0 + 1));
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    return f;
  };

  U.hash = (x, y = 0, s = 0) => {
    let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  U.noise1 = (x, s = 0) => {
    const i = Math.floor(x), f = x - i;
    const u = f * f * (3 - 2 * f);
    return U.lerp(U.hash(i, 0, s), U.hash(i + 1, 0, s), u) * 2 - 1;
  };
  U.fbm1 = (x, s = 0, oct = 3) => {
    let v = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      v += U.noise1(x * f, s + i * 17) * a;
      n += a;
      a *= 0.5;
      f *= 2;
    }
    return v / n;
  };
  U.noise2 = (x, y, s = 0) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = U.hash(ix, iy, s), b = U.hash(ix + 1, iy, s);
    const c = U.hash(ix, iy + 1, s), d = U.hash(ix + 1, iy + 1, s);
    return U.lerp(U.lerp(a, b, ux), U.lerp(c, d, ux), uy) * 2 - 1;
  };

  U.overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  // Цвета
  const rgbCache = new Map();
  U.rgb = (hex) => {
    let c = rgbCache.get(hex);
    if (c) return c;
    let h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, c);
    return c;
  };
  U.rgba = (hex, a) => {
    const c = U.rgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  };
  const toHex = (v) => {
    const s = U.clamp(Math.round(v), 0, 255).toString(16);
    return s.length < 2 ? '0' + s : s;
  };
  U.hex = (r, g, b) => '#' + toHex(r) + toHex(g) + toHex(b);
  U.mix = (h1, h2, t) => {
    const a = U.rgb(h1), b = U.rgb(h2);
    return U.hex(U.lerp(a[0], b[0], t), U.lerp(a[1], b[1], t), U.lerp(a[2], b[2], t));
  };
  U.shade = (hex, f) => {
    const a = U.rgb(hex);
    return U.hex(a[0] * f, a[1] * f, a[2] * f);
  };

  U.fmtTime = (sec) => {
    sec = Math.floor(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = (m < 10 && h ? '0' : '') + m, ss = (s < 10 ? '0' : '') + s;
    return (h ? h + ':' : '') + mm + ':' + ss;
  };

  // Русские склонения: plural(5, ['искра','искры','искр'])
  U.plural = (n, forms) => {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  };

  G.U = U;
})(window.G);
