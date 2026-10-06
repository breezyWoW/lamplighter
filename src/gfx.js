'use strict';
// Графические помощники: спрайты свечения, текстуры, фоны, оружие, иконки.
(function (G) {
  const U = G.U;
  const gfx = (G.gfx = {});

  const mkCanvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };
  gfx.mkCanvas = mkCanvas;

  // ---------- спрайты свечения ----------
  const glowCache = new Map();
  gfx.glow = (color) => {
    let c = glowCache.get(color);
    if (c) return c;
    c = mkCanvas(64, 64);
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, U.rgba(color, 1));
    g.addColorStop(0.18, U.rgba(color, 0.6));
    g.addColorStop(0.45, U.rgba(color, 0.18));
    g.addColorStop(1, U.rgba(color, 0));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    glowCache.set(color, c);
    return c;
  };
  gfx.drawGlow = (ctx, x, y, r, color, a = 1) => {
    if (r <= 0) return;
    const pa = ctx.globalAlpha;
    ctx.globalAlpha = a;
    ctx.drawImage(gfx.glow(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = pa;
  };
  const softCache = new Map();
  gfx.soft = (color) => {
    let c = softCache.get(color);
    if (c) return c;
    c = mkCanvas(64, 64);
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, U.rgba(color, 0.9));
    g.addColorStop(0.5, U.rgba(color, 0.45));
    g.addColorStop(1, U.rgba(color, 0));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    softCache.set(color, c);
    return c;
  };
  gfx.drawSoft = (ctx, x, y, r, color, a = 1) => {
    if (r <= 0) return;
    const pa = ctx.globalAlpha;
    ctx.globalAlpha = a;
    ctx.drawImage(gfx.soft(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = pa;
  };
  // мягкий спрайт для карты освещения
  const lightCache = new Map();
  gfx.light = (color) => {
    let c = lightCache.get(color);
    if (c) return c;
    c = mkCanvas(128, 128);
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const v = Math.pow(1 - t, 2.2);
      g.addColorStop(t, U.rgba(color, v));
    }
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    lightCache.set(color, c);
    return c;
  };

  // луч света (бог-лучи)
  let rayCanvas = null;
  gfx.ray = () => {
    if (rayCanvas) return rayCanvas;
    rayCanvas = mkCanvas(64, 512);
    const x = rayCanvas.getContext('2d');
    const gh = x.createLinearGradient(0, 0, 64, 0);
    gh.addColorStop(0, 'rgba(255,255,255,0)');
    gh.addColorStop(0.5, 'rgba(255,255,255,1)');
    gh.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gh;
    x.fillRect(0, 0, 64, 512);
    x.globalCompositeOperation = 'destination-in';
    const gv = x.createLinearGradient(0, 0, 0, 512);
    gv.addColorStop(0, 'rgba(0,0,0,0.9)');
    gv.addColorStop(0.6, 'rgba(0,0,0,0.35)');
    gv.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gv;
    x.fillRect(0, 0, 64, 512);
    return rayCanvas;
  };

  // облако тумана (бесшовное по горизонтали)
  gfx.makeMist = (color, seed) => {
    const W = 1024, H = 160;
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    const rng = U.rng(seed);
    for (let i = 0; i < 70; i++) {
      const px = rng() * W, py = H * 0.5 + (rng() - 0.5) * H * 0.5, r = 30 + rng() * 70;
      for (const ox of [-W, 0, W]) {
        const g = x.createRadialGradient(px + ox, py, 0, px + ox, py, r);
        g.addColorStop(0, U.rgba(color, 0.22));
        g.addColorStop(1, U.rgba(color, 0));
        x.fillStyle = g;
        x.fillRect(px + ox - r, py - r, r * 2, r * 2);
      }
    }
    return c;
  };

  // ---------- текстура породы ----------
  gfx.makeRockPattern = (ctx, theme) => {
    const S = 2, N = 256;
    const c = mkCanvas(N * S, N * S);
    const x = c.getContext('2d');
    x.scale(S, S);
    x.fillStyle = theme.rock;
    x.fillRect(0, 0, N, N);
    const rng = U.rng(theme.seed * 7 + 3);
    const wrap = (fn) => {
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) fn(ox, oy);
    };
    if (theme.chapter === 1) {
      // каменная кладка
      let y = 0;
      while (y < N) {
        const h = 26 + Math.floor(rng() * 2) * 6;
        const rowH = y + h > N ? N - y : h;
        let xx = -rng() * 40;
        while (xx < N) {
          const w = 36 + rng() * 34;
          const shade = U.mix(theme.rock, theme.rockLight, rng() * 0.9);
          wrap((ox, oy) => {
            x.fillStyle = shade;
            x.fillRect(xx + ox + 1.5, y + oy + 1.5, w - 3, rowH - 3);
            x.fillStyle = U.rgba(theme.rockLight, 0.35);
            x.fillRect(xx + ox + 1.5, y + oy + 1.5, w - 3, 1.5);
          });
          if (rng() < 0.25) {
            const cx = xx + rng() * w, cy = y + rng() * rowH;
            wrap((ox, oy) => {
              x.strokeStyle = U.rgba('#000000', 0.5);
              x.lineWidth = 1;
              x.beginPath();
              x.moveTo(cx + ox, cy + oy);
              x.lineTo(cx + ox + (rng() - 0.5) * 16, cy + oy + (rng() - 0.5) * 12);
              x.stroke();
            });
          }
          xx += w;
        }
        y += h;
      }
    } else {
      for (let i = 0; i < 160; i++) {
        const px = rng() * N, py = rng() * N, r = 3 + rng() * 18;
        const col = U.mix(theme.rock, theme.rockLight, rng() * 0.9);
        const rot = rng() * Math.PI;
        wrap((ox, oy) => {
          x.fillStyle = U.rgba(col, 0.55);
          x.beginPath();
          x.ellipse(px + ox, py + oy, r, r * (0.4 + rng() * 0.4), rot, 0, U.TAU);
          x.fill();
        });
      }
      for (let i = 0; i < 26; i++) {
        let px = rng() * N, py = rng() * N;
        const pts = [[px, py]];
        for (let k = 0; k < 5; k++) {
          px += (rng() - 0.5) * 22;
          py += (rng() - 0.3) * 18;
          pts.push([px, py]);
        }
        wrap((ox, oy) => {
          x.strokeStyle = U.rgba('#000000', 0.45);
          x.lineWidth = 0.8;
          x.beginPath();
          pts.forEach((p, k) => (k ? x.lineTo(p[0] + ox, p[1] + oy) : x.moveTo(p[0] + ox, p[1] + oy)));
          x.stroke();
        });
      }
    }
    for (let i = 0; i < 500; i++) {
      x.fillStyle = U.rgba(rng() < 0.5 ? '#000000' : theme.rockLight, 0.25);
      x.fillRect(rng() * N, rng() * N, 1, 1);
    }
    const pat = ctx.createPattern(c, 'repeat');
    if (pat.setTransform && window.DOMMatrix) pat.setTransform(new DOMMatrix([1 / S, 0, 0, 1 / S, 0, 0]));
    return pat;
  };

  // ---------- фоны ----------
  // Бесшовный по горизонтали «шум» из синусов
  const periodic = (rng, W, terms) => {
    const ks = [];
    for (let i = 0; i < terms; i++) ks.push({ k: 1 + Math.floor(rng() * (2 + i * 3)), a: 1 / (i + 1), p: rng() * U.TAU });
    const norm = ks.reduce((s, t) => s + t.a, 0);
    return (x) => {
      let v = 0;
      for (const t of ks) v += Math.sin((x / W) * U.TAU * t.k + t.p) * t.a;
      return v / norm;
    };
  };

  function trunk(x, cx, base, w, top, col, rng, opts = {}) {
    const lean = (rng() - 0.5) * (opts.lean || 30);
    x.fillStyle = col;
    x.beginPath();
    const steps = 12;
    const L = [], R = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = U.lerp(base, top, t);
      const off = lean * t * t + Math.sin(t * 5 + cx) * w * 0.12;
      const flare = opts.roots ? Math.pow(1 - t, 6) * w * 1.6 : 0;
      const hw = w * (0.5 + (1 - t) * 0.15) + flare;
      L.push([cx + off - hw, y]);
      R.push([cx + off + hw, y]);
    }
    x.moveTo(L[0][0], L[0][1]);
    for (const p of L) x.lineTo(p[0], p[1]);
    for (let i = R.length - 1; i >= 0; i--) x.lineTo(R[i][0], R[i][1]);
    x.closePath();
    x.fill();
    // ветви
    const nb = opts.branches || 0;
    for (let i = 0; i < nb; i++) {
      const t = 0.3 + rng() * 0.55;
      const y = U.lerp(base, top, t);
      const off = lean * t * t;
      const dir = rng() < 0.5 ? -1 : 1;
      const len = w * (1.5 + rng() * 2.5);
      x.strokeStyle = col;
      x.lineWidth = w * 0.22;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(cx + off, y);
      x.quadraticCurveTo(cx + off + dir * len * 0.6, y - len * 0.1, cx + off + dir * len, y - len * 0.45);
      x.stroke();
      if (opts.moss) {
        x.lineWidth = 1.2;
        for (let k = 0; k < 5; k++) {
          const mx = cx + off + dir * len * (0.3 + k * 0.14);
          const my = y - len * 0.1 * k * 0.4;
          x.beginPath();
          x.moveTo(mx, my);
          x.lineTo(mx + (rng() - 0.5) * 4, my + 10 + rng() * 30);
          x.stroke();
        }
      }
    }
  }

  function canopy(x, cx, cy, r, col, rng) {
    x.fillStyle = col;
    for (let i = 0; i < 9; i++) {
      const a = rng() * U.TAU;
      const d = rng() * r * 0.7;
      x.beginPath();
      x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, r * (0.35 + rng() * 0.35), 0, U.TAU);
      x.fill();
    }
  }

  function mushroom(x, cx, base, h, capR, col, capCol, rng, glowX) {
    const bend = (rng() - 0.5) * h * 0.4;
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(cx - capR * 0.18, base);
    x.quadraticCurveTo(cx + bend - capR * 0.12, base - h * 0.5, cx + bend - capR * 0.1, base - h);
    x.lineTo(cx + bend + capR * 0.1, base - h);
    x.quadraticCurveTo(cx + bend + capR * 0.12, base - h * 0.5, cx + capR * 0.18, base);
    x.closePath();
    x.fill();
    const tx = cx + bend, ty = base - h;
    x.fillStyle = capCol;
    x.beginPath();
    x.ellipse(tx, ty, capR, capR * 0.55, 0, Math.PI, U.TAU);
    x.quadraticCurveTo(tx, ty + capR * 0.18, tx - capR, ty);
    x.fill();
    if (glowX) {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + rng() * Math.PI;
        const d = rng() * 0.8;
        glowX.push([tx + Math.cos(a) * capR * d, ty + Math.sin(a) * capR * 0.5 * d, 2 + rng() * 4]);
      }
    }
  }

  function spire(x, cx, base, w, h, col, rng, windows) {
    x.fillStyle = col;
    x.fillRect(cx - w / 2, base - h, w, h);
    // зубцы
    for (let i = 0; i < 4; i++) x.fillRect(cx - w / 2 + (i * w) / 3.5, base - h - 6, w / 7, 6);
    // шпиль
    const sh = w * (1.6 + rng() * 1.6);
    x.beginPath();
    x.moveTo(cx - w * 0.55, base - h);
    x.lineTo(cx, base - h - sh);
    x.lineTo(cx + w * 0.55, base - h);
    x.closePath();
    x.fill();
    x.fillRect(cx - 1, base - h - sh - 10, 2, 12);
    if (windows) {
      const n = Math.floor(h / 40);
      for (let i = 0; i < n; i++) if (rng() < 0.55) windows.push([cx + (rng() - 0.5) * w * 0.5, base - h + 20 + i * 40, 2 + rng() * 2, 5 + rng() * 4]);
    }
  }

  function archRow(x, x0, x1, base, top, pillarW, span, col) {
    x.fillStyle = col;
    const n = Math.ceil((x1 - x0) / span) + 1;
    for (let i = 0; i <= n; i++) {
      const px = x0 + i * span;
      x.fillRect(px - pillarW / 2, top, pillarW, base - top);
      x.fillRect(px - pillarW * 0.7, base - 12, pillarW * 1.4, 12);
      x.fillRect(px - pillarW * 0.65, top + span * 0.5 - 4, pillarW * 1.3, 8);
    }
    // арки
    x.beginPath();
    x.rect(x0 - span, top - 40, x1 - x0 + span * 2, 40 + span * 0.5);
    for (let i = 0; i <= n; i++) {
      const cx = x0 + i * span + span / 2;
      x.moveTo(cx + span / 2 - pillarW / 2, top + span * 0.5);
      x.arc(cx, top + span * 0.5, span / 2 - pillarW / 2, 0, Math.PI, true);
    }
    x.fill('evenodd');
  }

  function gothicWindow(x, cx, top, w, h, col) {
    x.beginPath();
    x.moveTo(cx - w / 2, top + h);
    x.lineTo(cx - w / 2, top + w * 0.6);
    x.quadraticCurveTo(cx - w / 2, top, cx, top - w * 0.2);
    x.quadraticCurveTo(cx + w / 2, top, cx + w / 2, top + w * 0.6);
    x.lineTo(cx + w / 2, top + h);
    x.closePath();
    x.fillStyle = col;
    x.fill();
  }

  function banner(x, cx, top, w, h, col, trim, rng) {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(cx - w / 2, top);
    x.lineTo(cx + w / 2, top);
    x.lineTo(cx + w / 2, top + h);
    const teeth = 4;
    for (let i = teeth; i >= 0; i--) {
      const tx = cx - w / 2 + (i / teeth) * w;
      x.lineTo(tx, top + h + (i % 2 ? -10 - rng() * 8 : rng() * 6));
    }
    x.closePath();
    x.fill();
    x.fillStyle = trim;
    x.fillRect(cx - w / 2 - 4, top - 3, w + 8, 4);
    x.beginPath();
    x.arc(cx, top + h * 0.4, w * 0.22, 0, U.TAU);
    x.fill();
  }

  function chain(x, cx, top, len, col) {
    x.strokeStyle = col;
    x.lineWidth = 2;
    for (let y = top; y < top + len; y += 9) {
      x.beginPath();
      x.ellipse(cx, y, 2.5, 5, 0, 0, U.TAU);
      x.stroke();
    }
  }

  // Строит слои параллакса для темы
  gfx.makeBackground = (theme, scale) => {
    const W = 1600, H = 640;
    const rng = U.rng(theme.seed * 131 + 7);
    const pars = [0.06, 0.18, 0.36, 0.6];
    const layers = [];
    for (let li = 0; li < 4; li++) {
      const c = mkCanvas(W * scale, H * scale);
      const x = c.getContext('2d');
      x.scale(scale, scale);
      const col = theme.layers[li];
      const glows = [];
      const wrap = (fn) => {
        fn(0);
        fn(-W);
        fn(W);
      };
      const style = theme.bg;
      if (style === 'forest') {
        if (li === 0) {
          const f = periodic(rng, W, 4), f2 = periodic(rng, W, 5);
          x.fillStyle = U.mix(col, theme.fog, 0.35);
          x.beginPath();
          x.moveTo(0, H);
          for (let px = 0; px <= W; px += 8) x.lineTo(px, H * 0.62 + f(px) * 60);
          x.lineTo(W, H);
          x.fill();
          for (let i = 0; i < 7; i++) {
            const cx = rng() * W, w = 10 + rng() * 14;
            wrap((o) => {
              trunk(x, cx + o, H, w, H * 0.12, U.mix(col, theme.fog, 0.2), rng, { lean: 20 });
              canopy(x, cx + o, H * 0.16, 70 + rng() * 40, U.mix(col, theme.fog, 0.2), rng);
            });
          }
          x.fillStyle = col;
          x.beginPath();
          x.moveTo(0, H);
          for (let px = 0; px <= W; px += 8) x.lineTo(px, H * 0.78 + f2(px) * 40);
          x.lineTo(W, H);
          x.fill();
        } else {
          const n = [0, 16, 9, 5][li];
          for (let i = 0; i < n; i++) {
            const cx = ((i + rng() * 0.6) / n) * W;
            const w = [0, 12, 26, 52][li] * (0.7 + rng() * 0.6);
            wrap((o) => trunk(x, cx + o, H + 10, w, -40, col, rng, { roots: li >= 2, branches: li === 1 ? 1 : 3, moss: li >= 2, lean: 40 }));
            if (li === 3 && rng() < 0.6) glows.push([cx + (rng() - 0.5) * 40, H * (0.3 + rng() * 0.5), 3, 0]);
          }
          // земля
          const f = periodic(rng, W, 3);
          x.fillStyle = col;
          x.beginPath();
          x.moveTo(0, H);
          for (let px = 0; px <= W; px += 8) x.lineTo(px, H - 30 - li * 10 + f(px) * 16);
          x.lineTo(W, H);
          x.fill();
          // папоротник
          for (let i = 0; i < 30 * li; i++) {
            const px = rng() * W, py = H - 20 - li * 10;
            x.strokeStyle = col;
            x.lineWidth = 1.5;
            const h = 8 + rng() * 18 * li * 0.5;
            x.beginPath();
            x.moveTo(px, py + 10);
            x.quadraticCurveTo(px + (rng() - 0.5) * 10, py - h * 0.5, px + (rng() - 0.5) * 16, py - h);
            x.stroke();
          }
        }
      } else if (style === 'cave') {
        const f = periodic(rng, W, 5);
        // сталактиты и сталагмиты
        x.fillStyle = li === 0 ? U.mix(col, theme.fog, 0.3) : col;
        const nst = [14, 12, 8, 5][li];
        for (let i = 0; i < nst; i++) {
          const cx = rng() * W, w = (20 + rng() * 40) * (1 + li * 0.5), h = H * (0.15 + rng() * 0.35);
          wrap((o) => {
            x.beginPath();
            x.moveTo(cx + o - w / 2, -10);
            x.quadraticCurveTo(cx + o - w * 0.2, h * 0.6, cx + o, h);
            x.quadraticCurveTo(cx + o + w * 0.2, h * 0.6, cx + o + w / 2, -10);
            x.fill();
          });
        }
        x.beginPath();
        x.moveTo(0, -10);
        for (let px = 0; px <= W; px += 8) x.lineTo(px, 30 + li * 8 + f(px) * 20);
        x.lineTo(W, -10);
        x.fill();
        if (li === 0) {
          x.beginPath();
          x.moveTo(0, H);
          for (let px = 0; px <= W; px += 8) x.lineTo(px, H * 0.7 + f(px * 1.7) * 50);
          x.lineTo(W, H);
          x.fill();
        } else {
          const nm = [0, 10, 6, 4][li];
          for (let i = 0; i < nm; i++) {
            const cx = rng() * W, h = (60 + rng() * 140) * (0.6 + li * 0.35), r = (20 + rng() * 30) * (0.6 + li * 0.4);
            const capCol = li === 3 ? U.mix(col, '#000000', 0.1) : U.mix(col, theme.accent, 0.08);
            const gl = [];
            wrap((o) => mushroom(x, cx + o, H, h, r, col, capCol, rng, o === 0 ? gl : null));
            for (const g of gl) glows.push([g[0], g[1], g[2], 1]);
          }
          x.fillStyle = col;
          x.beginPath();
          x.moveTo(0, H);
          for (let px = 0; px <= W; px += 8) x.lineTo(px, H - 24 - li * 8 + f(px * 2) * 12);
          x.lineTo(W, H);
          x.fill();
        }
        for (let i = 0; i < 25 - li * 5; i++) glows.push([rng() * W, rng() * H * 0.8, 1 + rng() * 2, 1]);
      } else if (style === 'citadel') {
        if (li === 0) {
          // огромная луна / затмение
          const mx = W * 0.62, my = H * 0.28, mr = 70;
          glows.push([mx, my, mr, 2]);
          const f = periodic(rng, W, 4);
          x.fillStyle = U.mix(col, theme.fog, 0.3);
          x.beginPath();
          x.moveTo(0, H);
          for (let px = 0; px <= W; px += 8) x.lineTo(px, H * 0.6 + f(px) * 80 - Math.abs(Math.sin(px * 0.01)) * 30);
          x.lineTo(W, H);
          x.fill();
        } else if (li === 1) {
          const wins = [];
          const n = 9;
          for (let i = 0; i < n; i++) {
            const cx = ((i + rng() * 0.5) / n) * W, w = 26 + rng() * 26, h = 160 + rng() * 260;
            wrap((o) => spire(x, cx + o, H, w, h, col, rng, o === 0 ? wins : null));
          }
          x.fillStyle = col;
          x.fillRect(0, H - 120, W, 120);
          for (let px = 0; px < W; px += 18) x.fillRect(px, H - 128, 10, 8);
          for (const wd of wins) glows.push([wd[0], wd[1], wd[2], 3, wd[3]]);
        } else if (li === 2) {
          archRow(x, 0, W, H, H * 0.38, 26, 150, col);
          x.fillStyle = col;
          for (let i = 0; i < 4; i++) {
            const cx = rng() * W;
            wrap((o) => {
              x.beginPath();
              x.moveTo(cx + o - 40, H * 0.38 - 40);
              x.lineTo(cx + o + 40, H * 0.38 - 40);
              x.lineTo(cx + o + 20 + rng() * 20, H * 0.38 + 30);
              x.lineTo(cx + o - 30, H * 0.38 + 10);
              x.closePath();
              x.globalCompositeOperation = 'destination-out';
              x.fill();
              x.globalCompositeOperation = 'source-over';
            });
          }
        } else {
          for (let i = 0; i < 5; i++) {
            const cx = ((i + rng() * 0.6) / 5) * W, w = 40 + rng() * 30, h = H * (0.4 + rng() * 0.5);
            wrap((o) => {
              x.fillStyle = col;
              x.fillRect(cx + o - w / 2, H - h, w, h);
              x.fillRect(cx + o - w * 0.7, H - h, w * 1.4, 14);
              x.beginPath();
              x.moveTo(cx + o - w / 2, H - h);
              x.lineTo(cx + o - w / 2 + w * 0.3, H - h - 20 - rng() * 30);
              x.lineTo(cx + o + w * 0.1, H - h - 6);
              x.lineTo(cx + o + w / 2, H - h - 30);
              x.lineTo(cx + o + w / 2, H - h);
              x.fill();
            });
            if (rng() < 0.7) {
              const chx = cx + w;
              wrap((o) => chain(x, chx + o, -10, 120 + rng() * 200, col));
            }
          }
          x.fillStyle = col;
          x.fillRect(0, H - 30, W, 30);
        }
      } else if (style === 'hall') {
        if (li === 0) {
          x.fillStyle = col;
          x.fillRect(0, 0, W, H);
          // высокие витражные окна
          const n = 6;
          for (let i = 0; i < n; i++) {
            const cx = ((i + 0.5) / n) * W, w = 70, top = H * 0.12, h = H * 0.6;
            gothicWindow(x, cx, top, w + 16, h + 10, U.shade(col, 0.6));
            glows.push([cx, top, w, 4, h]);
          }
        } else if (li === 1) {
          archRow(x, 0, W, H, H * 0.08, 34, 200, col);
          x.fillStyle = col;
          x.fillRect(0, 0, W, H * 0.08);
          for (let i = 0; i < 4; i++) {
            const cx = ((i + 0.3) / 4) * W;
            wrap((o) => {
              chain(x, cx + o, H * 0.08, 90, col);
              x.beginPath();
              x.moveTo(cx + o - 40, H * 0.08 + 96);
              x.lineTo(cx + o + 40, H * 0.08 + 96);
              x.lineTo(cx + o + 22, H * 0.08 + 118);
              x.lineTo(cx + o - 22, H * 0.08 + 118);
              x.fill();
            });
            for (let k = -2; k <= 2; k++) glows.push([cx + k * 18, H * 0.08 + 90, 4, 5]);
          }
        } else if (li === 2) {
          for (let i = 0; i < 6; i++) {
            const cx = ((i + 0.5) / 6) * W, w = 46;
            wrap((o) => {
              x.fillStyle = col;
              x.fillRect(cx + o - w / 2, 0, w, H);
              x.fillRect(cx + o - w * 0.75, H - 40, w * 1.5, 40);
              x.fillRect(cx + o - w * 0.7, H * 0.18, w * 1.4, 14);
              banner(x, cx + o + w * 1.6, H * 0.12, 40, 150 + rng() * 60, U.mix(col, theme.accent, 0.12), col, rng);
            });
          }
        } else {
          for (let i = 0; i < 4; i++) {
            const cx = ((i + rng() * 0.5) / 4) * W, w = 70 + rng() * 30;
            wrap((o) => {
              x.fillStyle = col;
              x.fillRect(cx + o - w / 2, 0, w, H);
              for (let k = 0; k < 3; k++) x.fillRect(cx + o - w * 0.6, H * (0.2 + k * 0.3), w * 1.2, 10);
              chain(x, cx + o + w, -5, 100 + rng() * 150, col);
            });
          }
        }
      }
      // туман по глубине
      x.globalCompositeOperation = 'source-atop';
      const fogA = [0.55, 0.38, 0.22, 0.1][li];
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, U.rgba(theme.fog, fogA * 0.4));
      g.addColorStop(0.7, U.rgba(theme.fog, fogA));
      g.addColorStop(1, U.rgba(theme.fog, fogA * 1.2));
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      // мягкий верх слоя (кроме интерьеров)
      if (style !== 'hall') {
        x.globalCompositeOperation = 'destination-out';
        const g2 = x.createLinearGradient(0, 0, 0, H * 0.3);
        g2.addColorStop(0, 'rgba(0,0,0,1)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g2;
        x.fillRect(0, 0, W, H * 0.3);
      }
      x.globalCompositeOperation = 'source-over';

      // светящиеся детали — отдельный холст для прохода свечения
      let gc = null;
      if (glows.length) {
        gc = mkCanvas(W * scale, H * scale);
        const gx = gc.getContext('2d');
        gx.scale(scale, scale);
        for (const gl of glows) {
          const [px, py, r, kind, extra] = gl;
          if (kind === 0) {
            // светлячковый фонарь
            for (const o of [0, -W, W]) gfx.drawGlow(gx, px + o, py, 14, theme.accent, 0.5);
          } else if (kind === 1) {
            for (const o of [0, -W, W]) {
              gfx.drawGlow(gx, px + o, py, r * 4, theme.accent, 0.35);
              gx.fillStyle = U.rgba(theme.accent, 0.6);
              gx.beginPath();
              gx.arc(px + o, py, r * 0.5, 0, U.TAU);
              gx.fill();
            }
          } else if (kind === 2) {
            // луна
            gfx.drawGlow(gx, px, py, r * 3.2, theme.accent, 0.5);
            gx.fillStyle = U.mix(theme.accent, '#ffffff', 0.4);
            gx.beginPath();
            gx.arc(px, py, r, 0, U.TAU);
            gx.fill();
            gx.globalCompositeOperation = 'destination-out';
            gx.beginPath();
            gx.arc(px - r * 0.12, py + r * 0.05, r * 0.94, 0, U.TAU);
            gx.fill();
            gx.globalCompositeOperation = 'source-over';
          } else if (kind === 3) {
            for (const o of [0, -W, W]) {
              gx.fillStyle = U.rgba(theme.accent, 0.7);
              gx.fillRect(px + o - r / 2, py, r, extra);
              gfx.drawGlow(gx, px + o, py + extra / 2, 10, theme.accent, 0.25);
            }
          } else if (kind === 4) {
            // витраж
            const w = r, h = extra;
            const grd = gx.createLinearGradient(0, py, 0, py + h);
            grd.addColorStop(0, U.rgba(theme.accent, 0.5));
            grd.addColorStop(0.5, U.rgba(U.mix(theme.accent, '#ff3a3a', 0.4), 0.35));
            grd.addColorStop(1, U.rgba(theme.accent, 0.08));
            gx.fillStyle = grd;
            gothicWindow(gx, px, py, w, h, grd);
            gx.strokeStyle = U.rgba('#000000', 0.55);
            gx.lineWidth = 3;
            for (let k = 1; k < 4; k++) {
              gx.beginPath();
              gx.moveTo(px - w / 2, py + (h * k) / 4);
              gx.lineTo(px + w / 2, py + (h * k) / 4);
              gx.stroke();
            }
            gx.beginPath();
            gx.moveTo(px, py - 10);
            gx.lineTo(px, py + h);
            gx.stroke();
          } else if (kind === 5) {
            for (const o of [0, -W, W]) {
              gfx.drawGlow(gx, px + o, py, 16, theme.accent, 0.6);
              gx.fillStyle = '#fff3d0';
              gx.fillRect(px + o - 1, py - 4, 2, 4);
            }
          }
        }
      }
      layers.push({ canvas: c, glow: gc, par: pars[li], W, H });
    }
    return layers;
  };

  // Передний план — тёмные силуэты по краям экрана
  gfx.makeForeground = (theme, scale) => {
    const W = 2000, H = 540;
    const c = mkCanvas(W * scale, H * scale);
    const x = c.getContext('2d');
    x.scale(scale, scale);
    const rng = U.rng(theme.seed * 977);
    const col = U.shade(theme.layers[3], 0.35);
    x.fillStyle = col;
    x.strokeStyle = col;
    const wrap = (fn) => {
      fn(0);
      fn(-W);
      fn(W);
    };
    const ch = theme.chapter;
    for (let i = 0; i < 14; i++) {
      const cx = rng() * W;
      if (ch === 0) {
        // кусты травы снизу
        const n = 8 + Math.floor(rng() * 10), hh = 30 + rng() * 50;
        const blades = [];
        for (let k = 0; k < n; k++) blades.push([(rng() - 0.5) * 70, hh * (0.4 + rng() * 0.6), (rng() - 0.5) * 30]);
        wrap((o) => {
          for (const b of blades) {
            x.beginPath();
            x.moveTo(cx + o + b[0] - 4, H + 4);
            x.quadraticCurveTo(cx + o + b[0], H - b[1] * 0.6, cx + o + b[0] + b[2], H - b[1]);
            x.quadraticCurveTo(cx + o + b[0] + 2, H - b[1] * 0.5, cx + o + b[0] + 4, H + 4);
            x.fill();
          }
        });
        if (rng() < 0.4) {
          // ветка сверху
          const len = 80 + rng() * 120;
          wrap((o) => {
            x.lineWidth = 6;
            x.lineCap = 'round';
            x.beginPath();
            x.moveTo(cx + o - len, -10);
            x.quadraticCurveTo(cx + o, 30, cx + o + len * 0.5, 10 + rng() * 20);
            x.stroke();
            for (let k = 0; k < 8; k++) {
              const lx = cx + o - len + (k / 8) * len * 1.4, ly = 8 + Math.sin(k) * 10;
              x.beginPath();
              x.ellipse(lx, ly + 8, 10, 4, 0.6 + k * 0.3, 0, U.TAU);
              x.fill();
            }
          });
        }
      } else {
        // обломки снизу
        const w = 60 + rng() * 120, h = 14 + rng() * 30;
        const pts = [];
        for (let k = 0; k <= 6; k++) pts.push([(k / 6) * w - w / 2, -h * (0.4 + rng() * 0.6)]);
        wrap((o) => {
          x.beginPath();
          x.moveTo(cx + o - w / 2, H + 4);
          for (const p of pts) x.lineTo(cx + o + p[0], H + p[1]);
          x.lineTo(cx + o + w / 2, H + 4);
          x.fill();
        });
        if (rng() < 0.45) {
          const len = 30 + rng() * 80;
          wrap((o) => chain(x, cx + o, -6, len, col));
        }
      }
    }
    return { canvas: c, W, H };
  };

  // ---------- оружие ----------
  // Рисует оружие вдоль оси +X, рукоять в начале координат
  gfx.drawWeapon = (x, w, opt = {}) => {
    const L = w.len;
    const blade = w.blade, dark = U.shade(blade, 0.55), light = U.mix(blade, '#ffffff', 0.45);
    const wood = '#5a4030', metal = '#8a8f99';
    x.lineJoin = 'round';
    x.lineCap = 'round';
    const grip = (len = 10, col = '#3a2a22') => {
      x.fillStyle = col;
      x.fillRect(-7, -1.6, len, 3.2);
      x.fillStyle = metal;
      x.beginPath();
      x.arc(-7, 0, 2.2, 0, U.TAU);
      x.fill();
    };
    const shaft = (to, col = wood, wdt = 2.6) => {
      x.strokeStyle = col;
      x.lineWidth = wdt;
      x.beginPath();
      x.moveTo(-10, 0);
      x.lineTo(to, 0);
      x.stroke();
    };
    switch (w.kind) {
      case 'sword':
      case 'dagger':
      case 'greatsword': {
        const bw = w.kind === 'greatsword' ? 4.6 : w.kind === 'dagger' ? 2.6 : 3.2;
        grip(w.kind === 'greatsword' ? 12 : 10);
        x.fillStyle = metal;
        x.fillRect(3, -bw - 3, 3, bw * 2 + 6);
        const g = x.createLinearGradient(0, -bw, 0, bw);
        g.addColorStop(0, light);
        g.addColorStop(0.5, blade);
        g.addColorStop(1, dark);
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(6, -bw);
        x.lineTo(L - bw * 2.2, -bw * 0.9);
        x.lineTo(L, 0);
        x.lineTo(L - bw * 2.2, bw * 0.9);
        x.lineTo(6, bw);
        x.closePath();
        x.fill();
        x.strokeStyle = U.rgba('#000000', 0.35);
        x.lineWidth = 0.8;
        x.beginPath();
        x.moveTo(7, 0);
        x.lineTo(L - bw * 3, 0);
        x.stroke();
        break;
      }
      case 'rapier': {
        grip(9);
        x.strokeStyle = metal;
        x.lineWidth = 1.6;
        x.beginPath();
        x.arc(4, 0, 5, -Math.PI / 2, Math.PI / 2);
        x.stroke();
        x.beginPath();
        x.moveTo(-6, 3);
        x.quadraticCurveTo(0, 8, 4, 5);
        x.stroke();
        x.fillStyle = blade;
        x.beginPath();
        x.moveTo(5, -1.3);
        x.lineTo(L, 0);
        x.lineTo(5, 1.3);
        x.closePath();
        x.fill();
        break;
      }
      case 'spear':
      case 'glaive': {
        shaft(L - 14);
        x.fillStyle = U.mix(blade, '#c03a2a', 0.5);
        x.fillRect(L - 18, -2.5, 3, 5);
        const g = x.createLinearGradient(0, -5, 0, 5);
        g.addColorStop(0, light);
        g.addColorStop(1, dark);
        x.fillStyle = g;
        x.beginPath();
        if (w.kind === 'spear') {
          x.moveTo(L - 16, 0);
          x.quadraticCurveTo(L - 8, -6, L + 2, 0);
          x.quadraticCurveTo(L - 8, 6, L - 16, 0);
        } else {
          x.moveTo(L - 18, -1);
          x.quadraticCurveTo(L - 6, -10, L + 6, -4);
          x.quadraticCurveTo(L - 2, -1, L - 4, 3);
          x.lineTo(L - 18, 3);
        }
        x.fill();
        break;
      }
      case 'hammer':
      case 'maul': {
        shaft(L - 6, w.kind === 'hammer' ? '#4a3a26' : '#3a3030', 3.2);
        const hw = w.kind === 'maul' ? 22 : 16, hh = w.kind === 'maul' ? 28 : 22;
        const g = x.createLinearGradient(L - hw, 0, L, 0);
        g.addColorStop(0, light);
        g.addColorStop(1, dark);
        x.fillStyle = g;
        if (w.id === 'rootmaul') {
          x.beginPath();
          x.moveTo(L - hw, -hh * 0.4);
          x.quadraticCurveTo(L - hw * 0.4, -hh * 0.7, L + 4, -hh * 0.35);
          x.quadraticCurveTo(L + 8, 0, L + 4, hh * 0.4);
          x.quadraticCurveTo(L - hw * 0.4, hh * 0.65, L - hw, hh * 0.4);
          x.closePath();
          x.fill();
        } else {
          x.beginPath();
          x.rect(L - hw, -hh / 2, hw, hh);
          x.fill();
          x.fillStyle = U.shade(blade, 0.4);
          x.fillRect(L - hw + 3, -hh / 2, 3, hh);
          x.fillRect(L - 6, -hh / 2, 3, hh);
        }
        break;
      }
      case 'axe': {
        shaft(L + 2, '#4a3426', 3);
        const g = x.createLinearGradient(0, -16, 0, 4);
        g.addColorStop(0, light);
        g.addColorStop(1, dark);
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(L - 12, -2);
        x.quadraticCurveTo(L - 18, -14, L - 10, -20);
        x.quadraticCurveTo(L + 2, -12, L + 4, 2);
        x.quadraticCurveTo(L - 4, 6, L - 12, 4);
        x.closePath();
        x.fill();
        break;
      }
      case 'scythe': {
        shaft(L, '#3a3226', 2.8);
        const g = x.createLinearGradient(0, 0, 0, 26);
        g.addColorStop(0, light);
        g.addColorStop(1, dark);
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(L, -2);
        x.quadraticCurveTo(L - 4, 18, L - 34, 26);
        x.quadraticCurveTo(L - 10, 14, L - 4, 2);
        x.closePath();
        x.fill();
        break;
      }
      case 'whip': {
        grip(12, '#3a2026');
        x.strokeStyle = blade;
        x.lineWidth = 2;
        x.beginPath();
        const coils = opt.extended ? 0 : 1;
        if (coils) {
          x.moveTo(5, 0);
          for (let i = 0; i < 40; i++) {
            const a = i * 0.45, r = 3 + i * 0.25;
            x.lineTo(12 + Math.cos(a) * r, Math.sin(a) * r);
          }
        }
        x.stroke();
        break;
      }
    }
  };

  // Светящиеся кромки оружия (для прохода свечения)
  gfx.drawWeaponGlow = (x, w, a = 1) => {
    if (a <= 0) return;
    const L = w.len;
    x.globalAlpha = a;
    x.strokeStyle = w.glow;
    x.lineWidth = 1.4;
    x.lineCap = 'round';
    x.beginPath();
    if (w.kind === 'hammer' || w.kind === 'maul') {
      x.moveTo(L - 4, -8);
      x.lineTo(L - 10, 0);
      x.lineTo(L - 4, 8);
    } else if (w.kind === 'axe') {
      x.moveTo(L - 10, -19);
      x.quadraticCurveTo(L + 2, -11, L + 3, 1);
    } else if (w.kind === 'scythe') {
      x.moveTo(L - 1, 0);
      x.quadraticCurveTo(L - 5, 18, L - 32, 25);
    } else if (w.kind === 'whip') {
      x.globalAlpha = 0;
    } else {
      x.moveTo(8, 0);
      x.lineTo(L - 3, 0);
    }
    x.stroke();
    x.globalAlpha = 1;
  };

  // ---------- иконки ----------
  const iconCache = new Map();
  gfx.weaponIcon = (id) => {
    const key = 'w:' + id;
    if (iconCache.has(key)) return iconCache.get(key);
    const w = Object.assign({ id }, G.WEAPONS[id]);
    const c = mkCanvas(128, 128);
    const x = c.getContext('2d');
    x.translate(64, 64);
    x.rotate(-Math.PI / 4);
    const span = w.len + 20 + (w.kind === 'scythe' ? 10 : 0);
    const s = Math.min(3.4, 104 / span);
    x.scale(s, s);
    x.translate(-w.len / 2 + 2, w.kind === 'scythe' ? -8 : 0);
    x.shadowColor = w.glow;
    x.shadowBlur = 10;
    gfx.drawWeapon(x, w);
    x.shadowBlur = 0;
    x.globalCompositeOperation = 'lighter';
    gfx.drawWeaponGlow(x, w, 0.8);
    const url = c.toDataURL();
    iconCache.set(key, url);
    return url;
  };
  gfx.armorIcon = (id) => {
    const key = 'a:' + id;
    if (iconCache.has(key)) return iconCache.get(key);
    const c = mkCanvas(128, 128);
    const x = c.getContext('2d');
    x.translate(64, 112);
    x.scale(2.3, 2.3);
    G.drawLamplighter(x, { look: G.ARMORS[id].look, t: 0, pose: 'icon' });
    const url = c.toDataURL();
    iconCache.set(key, url);
    return url;
  };
  gfx.miscIcon = (kind) => {
    const key = 'm:' + kind;
    if (iconCache.has(key)) return iconCache.get(key);
    const c = mkCanvas(128, 128);
    const x = c.getContext('2d');
    x.translate(64, 64);
    if (kind === 'flask') {
      x.shadowColor = '#ffb347';
      x.shadowBlur = 20;
      x.fillStyle = '#ffcf7a';
      x.beginPath();
      x.ellipse(0, 10, 26, 30, 0, 0, U.TAU);
      x.fill();
      x.fillStyle = '#5a4030';
      x.fillRect(-9, -36, 18, 14);
      x.shadowBlur = 0;
      x.fillStyle = 'rgba(255,255,255,0.6)';
      x.beginPath();
      x.ellipse(-10, 0, 5, 12, 0.3, 0, U.TAU);
      x.fill();
    } else if (kind === 'wings') {
      x.shadowColor = '#cfe8ff';
      x.shadowBlur = 18;
      x.fillStyle = '#dfeaff';
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(0, 10);
        x.quadraticCurveTo(s * 50, -50, s * 46, 10);
        x.quadraticCurveTo(s * 30, 0, s * 40, 30);
        x.quadraticCurveTo(s * 16, 20, 0, 10);
        x.fill();
      }
    } else if (kind === 'sparks') {
      x.shadowColor = '#ffb347';
      x.shadowBlur = 20;
      x.fillStyle = '#ffd27a';
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * U.TAU, r = i % 2 ? 12 : 34;
        x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.fill();
    }
    const url = c.toDataURL();
    iconCache.set(key, url);
    return url;
  };
})(window.G);
