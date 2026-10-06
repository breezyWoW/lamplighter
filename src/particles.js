'use strict';
// Система частиц: искры, пыль, дым, листья, кольца, осколки.
(function (G) {
  const U = G.U;

  class Particles {
    constructor(max = 1100) {
      this.list = [];
      this.max = max;
    }
    clear() {
      this.list.length = 0;
    }
    add(o) {
      if (this.list.length >= this.max) return null;
      const p = {
        x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0,
        life: o.life || 0.6, t: 0,
        size: o.size === undefined ? 3 : o.size,
        size2: o.size2 === undefined ? (o.size === undefined ? 3 : o.size) * 0.2 : o.size2,
        color: o.color || '#ffffff', alpha: o.alpha === undefined ? 1 : o.alpha,
        grav: o.grav || 0, drag: o.drag || 0,
        type: o.type || 'dot', add: !!o.add,
        rot: o.rot || 0, vr: o.vr || 0,
        collide: !!o.collide, len: o.len || 1, fadeIn: o.fadeIn || 0,
        wobble: o.wobble || 0, seed: Math.random() * 100, air: !!o.air,
      };
      this.list.push(p);
      return p;
    }
    burst(x, y, n, f) {
      for (let i = 0; i < n; i++) this.add(f(i));
    }
    update(dt, world) {
      const L = this.list;
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i];
        p.t += dt;
        if (p.t >= p.life) {
          L[i] = L[L.length - 1];
          L.pop();
          continue;
        }
        if (p.drag) {
          const k = Math.max(0, 1 - p.drag * dt);
          p.vx *= k;
          p.vy *= k;
        }
        p.vy += p.grav * dt;
        if (p.wobble) p.vx += Math.sin(p.t * 3 + p.seed) * p.wobble * dt;
        const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
        if (p.collide && world) {
          const T = G.T;
          if (world.solid(Math.floor(nx / T), Math.floor(ny / T))) {
            if (world.solid(Math.floor(p.x / T), Math.floor(ny / T))) {
              p.vy *= -0.35;
              p.vx *= 0.6;
            } else p.vx *= -0.4;
            p.vr *= 0.5;
            continue;
          }
        }
        p.x = nx;
        p.y = ny;
        p.rot += p.vr * dt;
        // атмосферные частицы гаснут, попав в толщу земли
        if (p.air && world && world.solidAt(nx, ny) && p.t < p.life - 0.3) p.t = p.life - 0.3;
      }
    }
    draw(ctx, additive, view) {
      const L = this.list;
      for (let i = 0; i < L.length; i++) {
        const p = L[i];
        if (p.add !== additive) continue;
        if (p.x < view.x - 60 || p.x > view.x + view.w + 60 || p.y < view.y - 60 || p.y > view.y + view.h + 60) continue;
        const k = p.t / p.life;
        let a = p.alpha * (1 - k);
        if (p.fadeIn && p.t < p.fadeIn) a *= p.t / p.fadeIn;
        if (a <= 0.01) continue;
        const s = U.lerp(p.size, p.size2, k);
        ctx.globalAlpha = a;
        switch (p.type) {
          case 'dot':
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0.3, s), 0, U.TAU);
            ctx.fill();
            break;
          case 'glow':
            G.gfx.drawGlow(ctx, p.x, p.y, s * 3, p.color, a);
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = a * 0.8;
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0.4, s * 0.35), 0, U.TAU);
            ctx.fill();
            break;
          case 'streak': {
            const sp = Math.hypot(p.vx, p.vy) || 1;
            const l = Math.min(40, sp * 0.03 * p.len);
            ctx.strokeStyle = p.color;
            ctx.lineWidth = Math.max(0.5, s);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - (p.vx / sp) * l, p.y - (p.vy / sp) * l);
            ctx.stroke();
            break;
          }
          case 'smoke':
            G.gfx.drawSoft(ctx, p.x, p.y, s, p.color, a);
            break;
          case 'ring':
            ctx.strokeStyle = p.color;
            ctx.lineWidth = Math.max(0.5, p.len * (1 - k));
            ctx.beginPath();
            ctx.arc(p.x, p.y, s, 0, U.TAU);
            ctx.stroke();
            break;
          case 'leaf':
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.scale(1, Math.abs(Math.sin(p.t * 4 + p.seed)) * 0.8 + 0.2);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, s, s * 0.45, 0, 0, U.TAU);
            ctx.fill();
            ctx.restore();
            break;
          case 'shard':
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.moveTo(-s, -s * 0.6);
            ctx.lineTo(s, -s * 0.2);
            ctx.lineTo(-s * 0.2, s);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            break;
          case 'star': {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            const r = s;
            ctx.beginPath();
            for (let j = 0; j < 8; j++) {
              const ang = (j / 8) * U.TAU;
              const rr = j % 2 ? r * 0.18 : r;
              ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            break;
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  G.Particles = Particles;
})(window.G);
