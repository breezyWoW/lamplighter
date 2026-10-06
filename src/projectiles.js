'use strict';
// Снаряды игрока, врагов и боссов.
(function (G) {
  const U = G.U, T = G.T, gfx = G.gfx;

  class Projectile {
    constructor(g, o) {
      this.g = g;
      this.owner = 'enemy';
      this.r = 6;
      this.vx = 0;
      this.vy = 0;
      this.grav = 0;
      this.life = 2;
      this.delay = 0;
      this.pierce = false;
      this.destructible = false;
      this.fire = false;
      Object.assign(this, o);
      this.t = 0;
      this.dead = false;
      this.hitSet = new Set();
      if (this.type === 'shock' || this.type === 'quake' || this.type === 'firewave') this.pierce = true;
      if (this.type === 'rootspike' || this.type === 'firepillar' || this.type === 'firetrail' || this.type === 'pillar') this.pierce = true;
      this.trailT = 0;
    }
    box() {
      switch (this.type) {
        case 'shock':
        case 'quake':
        case 'firewave':
        case 'firetrail':
          return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
        case 'pillar':
          return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
        case 'rootspike': {
          const k = this.rise();
          return { x: this.x - this.w / 2, y: this.y - this.h * k, w: this.w, h: this.h * k };
        }
        case 'firepillar':
          return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
        default:
          return { x: this.x - this.r, y: this.y - this.r, w: this.r * 2, h: this.r * 2 };
      }
    }
    active() {
      if (this.delay > 0) return false;
      if (this.type === 'rootspike') return this.t > this.tele && this.t < this.tele + this.up;
      if (this.type === 'firepillar') return this.t > this.tele && this.t < this.tele + this.up;
      if (this.type === 'ember') return this.t > this.hover;
      if (this.type === 'pillar') return this.t < 0.3;
      return true;
    }
    rise() {
      const t = this.t - this.tele;
      if (t < 0) return 0;
      if (t < 0.08) return t / 0.08;
      if (t < this.up) return 1;
      return Math.max(0, 1 - (t - this.up) / 0.2);
    }
    destroy() {
      this.dead = true;
      this.burst(10);
    }
    burst(n) {
      const c = this.color || (this.fire ? '#ffb347' : this.owner === 'player' ? '#d7d0ff' : '#c08aff');
      this.g.particles.burst(this.x, this.y, n, () => ({ x: this.x, y: this.y, vx: U.rand(-160, 160), vy: U.rand(-160, 120), life: U.rand(0.3, 0.6), size: U.rand(1.5, 3), color: c, type: 'glow', add: true, drag: 3 }));
    }
    update(dt) {
      const g = this.g, w = g.world;
      if (this.delay > 0) {
        this.delay -= dt;
        return;
      }
      this.t += dt;
      if (this.t > this.life) {
        this.dead = true;
        return;
      }
      switch (this.type) {
        case 'blob':
        case 'fireball':
        case 'arrow':
        case 'orb':
        case 'bolt':
        case 'thorn':
        case 'rock': {
          if (this.type === 'orb' && this.t < this.homing) {
            const p = g.player;
            const a = Math.atan2(p.cy - this.y, p.cx - this.x), cur = Math.atan2(this.vy, this.vx);
            const na = cur + U.clamp(U.wrapAngle(a - cur), -2.5 * dt, 2.5 * dt);
            this.vx = Math.cos(na) * this.speed;
            this.vy = Math.sin(na) * this.speed;
          }
          this.vy += this.grav * dt;
          this.x += this.vx * dt;
          this.y += this.vy * dt;
          if (w.solidAt(this.x, this.y)) {
            this.dead = true;
            this.burst(this.type === 'rock' ? 0 : 8);
            if (this.type === 'rock') {
              G.sound.breakPot();
              g.particles.burst(this.x, this.y, 12, () => ({ x: this.x, y: this.y - 4, vx: U.rand(-180, 180), vy: U.rand(-260, -60), life: 0.8, size: U.rand(2, 5), color: '#4a4036', type: 'shard', grav: 900, collide: true, rot: U.rand(0, 6), vr: U.rand(-12, 12) }));
            }
          }
          this.trailT -= dt;
          if (this.trailT <= 0) {
            this.trailT = 0.025;
            if (this.type === 'fireball' || this.type === 'bolt' || this.type === 'orb')
              g.particles.add({ x: this.x, y: this.y, vx: U.rand(-20, 20), vy: U.rand(-20, 20), life: 0.35, size: this.type === 'bolt' ? 4 : 3, size2: 0.5, color: this.type === 'bolt' ? '#cfc6ff' : this.type === 'orb' ? '#c08aff' : '#ff9a3c', type: 'glow', add: true });
          }
          break;
        }
        case 'shock':
        case 'quake':
        case 'firewave': {
          this.x += this.vx * dt;
          const fx = this.x + Math.sign(this.vx) * this.w / 2;
          if (w.solidAt(fx, this.y - 6) || !w.groundAt(fx, this.y + 4)) {
            this.dead = true;
            return;
          }
          if (Math.random() < 0.7) {
            const col = this.type === 'quake' ? '#8fffd8' : this.type === 'firewave' || this.fire ? '#ff8a2a' : '#c8b8a0';
            g.particles.add({ x: this.x + U.rand(-8, 8), y: this.y - 2, vx: -this.vx * 0.1, vy: U.rand(-160, -60), life: 0.4, size: U.rand(2, 4), color: col, type: 'glow', add: true });
            g.particles.add({ x: this.x, y: this.y - 4, vx: U.rand(-40, 40), vy: U.rand(-60, -20), life: 0.5, size: 4, size2: 10, color: '#6a6058', alpha: 0.3, type: 'smoke' });
          }
          break;
        }
        case 'ember': {
          if (this.t < this.hover) {
            this.x += Math.sin(this.t * 6 + this.ph) * 20 * dt;
            this.y += Math.cos(this.t * 5 + this.ph) * 20 * dt;
          } else {
            if (!this.launched) {
              this.launched = true;
              const p = g.player;
              const d = U.dist(this.x, this.y, p.cx, p.cy) || 1;
              this.vx = ((p.cx - this.x) / d) * this.speed;
              this.vy = ((p.cy - this.y) / d) * this.speed;
              G.sound.fire();
            }
            this.x += this.vx * dt;
            this.y += this.vy * dt;
            if (w.solidAt(this.x, this.y)) {
              this.dead = true;
              this.burst(10);
            }
            if (Math.random() < 0.5) g.particles.add({ x: this.x, y: this.y, life: 0.3, size: 3, size2: 0.5, color: '#ff9a3c', type: 'glow', add: true });
          }
          break;
        }
        case 'rootspike':
          if (this.t > this.tele && !this.sounded) {
            this.sounded = true;
            G.sound.hit(true);
            g.shake(0.12);
            g.particles.burst(this.x, this.y, 8, () => ({ x: this.x + U.rand(-10, 10), y: this.y - 4, vx: U.rand(-120, 120), vy: U.rand(-300, -100), life: 0.6, size: U.rand(2, 4), color: '#3a3024', type: 'shard', grav: 900, collide: true, rot: U.rand(0, 6), vr: U.rand(-12, 12) }));
          }
          if (this.t > this.tele + this.up + 0.25) this.dead = true;
          break;
        case 'firepillar':
          if (this.t > this.tele && !this.sounded) {
            this.sounded = true;
            G.sound.fire();
            g.shake(0.1);
          }
          if (this.t > this.tele && Math.random() < 0.8)
            g.particles.add({ x: this.x + U.rand(-this.w / 2, this.w / 2), y: this.y - U.rand(0, this.h), vx: U.rand(-30, 30), vy: U.rand(-300, -150), life: 0.4, size: U.rand(2, 4), color: '#ffb347', type: 'glow', add: true });
          if (this.t > this.tele + this.up + 0.2) this.dead = true;
          break;
        case 'firetrail':
          if (Math.random() < 0.3) g.particles.add({ x: this.x + U.rand(-12, 12), y: this.y - 4, vy: U.rand(-120, -60), life: 0.4, size: 2.5, color: '#ff9a3c', type: 'glow', add: true });
          break;
        case 'pillar':
          break;
      }
      if (this.dead) return;
      // попадания
      if (!this.active()) return;
      const b = this.box();
      if (this.owner === 'enemy') {
        const p = g.player;
        if (!p.dead && p.visible && !this.hitSet.has(p) && U.overlap(b, { x: p.x + 3, y: p.y + 4, w: p.w - 6, h: p.h - 6 })) {
          if (p.hurt(this.dmg, this.x, { fire: this.fire })) {
            this.hitSet.add(p);
            if (!this.pierce) {
              this.dead = true;
              this.burst(8);
            }
          }
        }
      } else {
        const targets = g.enemies.slice();
        if (g.boss && !g.boss.dead) targets.push(g.boss);
        for (const e of targets) {
          if (e.dead || e.intangible || this.hitSet.has(e)) continue;
          const boxes = e.hurtboxes ? e.hurtboxes() : [e.hurtbox()];
          if (!boxes.some((hb) => U.overlap(b, hb))) continue;
          this.hitSet.add(e);
          const res = e.hurt(this.dmg, { dir: Math.sign(this.vx) || Math.sign(e.cx - this.x), knock: this.type === 'bolt' ? 0.8 : 0.5, src: this.type, pierce: true, hx: e.cx, hy: e.cy, fromX: this.x });
          if (res === true) {
            g.hitFx(e.cx, e.cy, this.type === 'quake' ? '#8fffd8' : '#d7d0ff', true);
            G.sound.hit(true);
            g.hitstop(0.03);
          }
          if (!this.pierce) {
            this.dead = true;
            break;
          }
        }
        for (const o of g.objects) {
          if (o.onHit && !this.hitSet.has(o) && U.overlap(b, o.box())) {
            this.hitSet.add(o);
            o.onHit(null);
          }
        }
      }
    }

    draw(x) {
      if (this.delay > 0) return;
      switch (this.type) {
        case 'arrow': {
          const a = Math.atan2(this.vy, this.vx);
          x.save();
          x.translate(this.x, this.y);
          x.rotate(a);
          x.strokeStyle = '#c8bca4';
          x.lineWidth = 1.6;
          x.beginPath();
          x.moveTo(-14, 0);
          x.lineTo(6, 0);
          x.stroke();
          x.fillStyle = '#d8d0c0';
          x.beginPath();
          x.moveTo(9, 0);
          x.lineTo(4, -2.5);
          x.lineTo(4, 2.5);
          x.fill();
          x.fillStyle = '#8a3a2a';
          x.fillRect(-15, -2.5, 4, 5);
          x.restore();
          break;
        }
        case 'blob':
          x.fillStyle = U.shade(this.color, 0.5);
          x.beginPath();
          x.arc(this.x, this.y, this.r, 0, U.TAU);
          x.fill();
          break;
        case 'rock':
          x.save();
          x.translate(this.x, this.y);
          x.rotate(this.t * 4);
          x.fillStyle = '#3a3228';
          x.beginPath();
          x.moveTo(-10, -6);
          x.lineTo(2, -11);
          x.lineTo(11, -2);
          x.lineTo(6, 9);
          x.lineTo(-8, 8);
          x.closePath();
          x.fill();
          x.restore();
          break;
        case 'thorn':
          x.save();
          x.translate(this.x, this.y);
          x.rotate(Math.atan2(this.vy, this.vx) - Math.PI / 2);
          x.fillStyle = '#2a1a2e';
          x.beginPath();
          x.moveTo(-4, -10);
          x.lineTo(0, 12);
          x.lineTo(4, -10);
          x.fill();
          x.restore();
          break;
        case 'rootspike': {
          const k = this.rise();
          if (k > 0) {
            const h = this.h * k;
            const gr = x.createLinearGradient(this.x - 14, 0, this.x + 14, 0);
            gr.addColorStop(0, '#1a140e');
            gr.addColorStop(0.5, '#4a3a26');
            gr.addColorStop(1, '#14100a');
            x.fillStyle = gr;
            x.beginPath();
            x.moveTo(this.x - 14, this.y + 2);
            x.quadraticCurveTo(this.x - 8, this.y - h * 0.5, this.x - 2, this.y - h);
            x.lineTo(this.x + 2, this.y - h + 4);
            x.quadraticCurveTo(this.x + 9, this.y - h * 0.5, this.x + 14, this.y + 2);
            x.fill();
            x.fillStyle = '#1a140e';
            x.beginPath();
            x.moveTo(this.x - 6, this.y - h * 0.5);
            x.lineTo(this.x - 16, this.y - h * 0.65);
            x.lineTo(this.x - 5, this.y - h * 0.58);
            x.fill();
          }
          break;
        }
      }
    }

    drawEmissive(x) {
      if (this.delay > 0) return;
      switch (this.type) {
        case 'blob':
          gfx.drawGlow(x, this.x, this.y, 18, this.color, 0.7);
          x.fillStyle = U.mix(this.color, '#ffffff', 0.4);
          x.beginPath();
          x.arc(this.x - 1, this.y - 1, this.r * 0.5, 0, U.TAU);
          x.fill();
          break;
        case 'fireball':
        case 'ember':
          gfx.drawGlow(x, this.x, this.y, 26, '#ff7a1a', 0.8);
          gfx.drawGlow(x, this.x, this.y, 10, '#fff0c0', 0.9);
          if (this.type === 'ember' && this.t < this.hover) {
            x.strokeStyle = U.rgba('#ff7a1a', 0.3);
            x.lineWidth = 1;
            x.beginPath();
            x.arc(this.x, this.y, 12 + Math.sin(this.t * 10) * 2, 0, U.TAU);
            x.stroke();
          }
          break;
        case 'orb':
          gfx.drawGlow(x, this.x, this.y, 22, '#c08aff', 0.85);
          gfx.drawGlow(x, this.x, this.y, 8, '#ffffff', 0.9);
          break;
        case 'arrow':
          gfx.drawGlow(x, this.x, this.y, 8, '#ff5a4a', 0.3);
          break;
        case 'bolt': {
          const a = Math.atan2(this.vy, this.vx);
          x.save();
          x.translate(this.x, this.y);
          x.rotate(a);
          gfx.drawGlow(x, 0, 0, 36, '#a78bff', 0.8);
          x.fillStyle = 'rgba(230,220,255,0.9)';
          x.beginPath();
          x.moveTo(16, 0);
          x.quadraticCurveTo(0, -9, -26, 0);
          x.quadraticCurveTo(0, 9, 16, 0);
          x.fill();
          x.fillStyle = '#ffffff';
          x.beginPath();
          x.ellipse(4, 0, 9, 3.5, 0, 0, U.TAU);
          x.fill();
          x.restore();
          break;
        }
        case 'pillar': {
          const k = this.t / this.life;
          const a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
          const gr = x.createLinearGradient(this.x - this.w / 2, 0, this.x + this.w / 2, 0);
          gr.addColorStop(0, 'rgba(160,140,255,0)');
          gr.addColorStop(0.5, U.rgba('#e8e0ff', 0.9 * a));
          gr.addColorStop(1, 'rgba(160,140,255,0)');
          x.fillStyle = gr;
          x.fillRect(this.x - this.w / 2, this.y - this.h, this.w, this.h);
          gfx.drawGlow(x, this.x, this.y - this.h * 0.5, this.h * 0.6, '#a78bff', 0.5 * a);
          break;
        }
        case 'shock':
        case 'quake':
        case 'firewave': {
          const col = this.type === 'quake' ? '#8fffd8' : this.type === 'firewave' || this.fire ? '#ff8a2a' : '#e8d8b8';
          const h = this.h * (0.85 + Math.sin(this.t * 30) * 0.15);
          const gr = x.createLinearGradient(0, this.y - h, 0, this.y);
          gr.addColorStop(0, U.rgba(col, 0));
          gr.addColorStop(1, U.rgba(col, 0.85));
          x.fillStyle = gr;
          x.beginPath();
          x.moveTo(this.x - this.w / 2, this.y);
          x.quadraticCurveTo(this.x - this.w * 0.2, this.y - h * 0.4, this.x, this.y - h);
          x.quadraticCurveTo(this.x + this.w * 0.2, this.y - h * 0.4, this.x + this.w / 2, this.y);
          x.fill();
          gfx.drawGlow(x, this.x, this.y - h * 0.3, h * 0.8, col, 0.5);
          break;
        }
        case 'rootspike': {
          if (this.t < this.tele) {
            const k = this.t / this.tele;
            x.fillStyle = U.rgba('#8fffd8', 0.25 + k * 0.6);
            x.fillRect(this.x - 16, this.y - 3, 32, 3);
            gfx.drawGlow(x, this.x, this.y - 4, 22 + k * 10, '#8fffd8', 0.3 + k * 0.5);
          } else {
            const k = this.rise();
            gfx.drawGlow(x, this.x, this.y - this.h * k, 16, '#8fffd8', 0.5 * k);
          }
          break;
        }
        case 'firepillar': {
          if (this.t < this.tele) {
            const k = this.t / this.tele;
            x.fillStyle = U.rgba('#ffb347', 0.25 + k * 0.6);
            x.fillRect(this.x - this.w / 2, this.y - 3, this.w, 3);
            gfx.drawGlow(x, this.x, this.y - 6, 30 + k * 20, '#ff7a1a', 0.3 + k * 0.4);
          } else {
            const tt = this.t - this.tele;
            const a = tt < this.up ? 1 : Math.max(0, 1 - (tt - this.up) / 0.2);
            const gr = x.createLinearGradient(this.x - this.w / 2, 0, this.x + this.w / 2, 0);
            gr.addColorStop(0, 'rgba(255,90,20,0)');
            gr.addColorStop(0.5, U.rgba('#ffd27a', 0.95 * a));
            gr.addColorStop(1, 'rgba(255,90,20,0)');
            x.fillStyle = gr;
            x.fillRect(this.x - this.w / 2, this.y - this.h, this.w, this.h);
            gfx.drawGlow(x, this.x, this.y - this.h * 0.4, this.h * 0.5, '#ff6a1a', 0.5 * a);
          }
          break;
        }
        case 'firetrail': {
          const a = Math.min(1, (this.life - this.t) / 0.4);
          for (let i = 0; i < 3; i++) {
            const ph = this.t * 9 + i * 2 + this.x;
            const fx = this.x - 10 + i * 10 + Math.sin(ph) * 2;
            const hh = 16 + Math.sin(ph * 1.3) * 6;
            x.fillStyle = U.rgba(i % 2 ? '#ff8a2a' : '#ffd27a', 0.75 * a);
            x.beginPath();
            x.moveTo(fx - 6, this.y);
            x.quadraticCurveTo(fx - 3, this.y - hh * 0.6, fx, this.y - hh);
            x.quadraticCurveTo(fx + 3, this.y - hh * 0.6, fx + 6, this.y);
            x.fill();
          }
          gfx.drawGlow(x, this.x, this.y - 8, 30, '#ff6a1a', 0.4 * a);
          break;
        }
      }
    }

    lights(g) {
      if (this.delay > 0) return;
      switch (this.type) {
        case 'fireball':
        case 'ember':
          g.addLight(this.x, this.y, 140, '#ff8a3a', 0.8);
          break;
        case 'orb':
          g.addLight(this.x, this.y, 110, '#c08aff', 0.6);
          break;
        case 'bolt':
          g.addLight(this.x, this.y, 170, '#a78bff', 0.8);
          break;
        case 'pillar':
          g.addLight(this.x, this.y - this.h / 2, 240, '#a78bff', 0.8 * (1 - this.t / this.life));
          break;
        case 'firewave':
        case 'firetrail':
          g.addLight(this.x, this.y - 20, 120, '#ff7a1a', 0.6);
          break;
        case 'firepillar':
          if (this.t > this.tele) g.addLight(this.x, this.y - this.h / 2, 220, '#ff7a1a', 0.8);
          break;
        case 'quake':
          g.addLight(this.x, this.y - 20, 110, '#8fffd8', 0.5);
          break;
        case 'blob':
          g.addLight(this.x, this.y, 70, this.color, 0.4);
          break;
      }
    }
  }

  G.Projectile = Projectile;
})(window.G);
