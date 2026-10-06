'use strict';
// Враги.
(function (G) {
  const U = G.U, T = G.T, gfx = G.gfx;

  class Enemy {
    constructor(g, type, tx, ty, w, h) {
      this.g = g;
      this.type = type;
      const st = G.ENEMY_STATS[type];
      const ng = g.ng;
      this.name = st.name;
      this.maxHp = this.hp = Math.round(st.hp * ng.hp);
      this.dmg = Math.round(st.dmg * ng.dmg);
      this.sparks = st.sparks;
      this.w = w;
      this.h = h;
      this.x = tx * T + T / 2 - w / 2;
      this.y = (ty + 1) * T - h;
      this.vx = this.vy = 0;
      this.kb = 0;
      this.kby = 0;
      this.facing = Math.random() < 0.5 ? -1 : 1;
      this.onGround = false;
      this.dropT = 0;
      this.state = 'idle';
      this.stT = 0;
      this.t = Math.random() * 10;
      this.flashT = 0;
      this.dead = false;
      this.burnT = 0;
      this.burnTick = 0;
      this.bleed = 0;
      this.slowT = 0;
      this.knockRes = 0;
      this.flying = false;
      this.contact = true;
      this.fire = false;
      this.intangible = false;
      this.homeX = this.x;
      this.homeY = this.y;
      const ch = g.world.theme.chapter;
      this.blood = ch === 0 ? '#a8f0d8' : '#ffb070';
      this.eye = ch === 0 ? '#c8ffb0' : '#ffb347';
      this.body = ch === 0 ? '#27313a' : '#34241e';
      this.rim = ch === 0 ? '#6fb3a3' : '#c0663a';
    }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get bottom() { return this.y + this.h; }
    get player() { return this.g.player; }
    hurtbox() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
    contactBox() { return { x: this.x + 3, y: this.y + 3, w: this.w - 6, h: this.h - 5 }; }
    col(c) { return this.flashT > 0 ? '#ffffff' : c; }
    setState(s) {
      this.state = s;
      this.stT = 0;
    }
    facePlayer() {
      const d = this.player.cx - this.cx;
      if (Math.abs(d) > 4) this.facing = Math.sign(d);
    }
    distPlayer() {
      return U.dist(this.cx, this.cy, this.player.cx, this.player.cy);
    }
    sees(range, vrange = 9999) {
      const p = this.player;
      if (p.dead || !p.visible) return false;
      if (Math.abs(p.cx - this.cx) > range || Math.abs(p.cy - this.cy) > vrange) return false;
      if (this.distPlayer() > range) return false;
      return this.g.world.los(this.cx, this.y + 8, p.cx, p.cy);
    }
    groundAhead(d = 4) {
      const fx = this.facing > 0 ? this.x + this.w + d : this.x - d;
      return this.g.world.groundAt(fx, this.bottom + 4);
    }
    wallAhead() {
      const w = this.g.world;
      const fx = this.facing > 0 ? this.x + this.w + 2 : this.x - 2;
      return w.solidAt(fx, this.y + 4) || w.solidAt(fx, this.bottom - 4) || w.solidAt(fx, this.cy);
    }
    hazardAhead() {
      const w = this.g.world;
      const fx = this.facing > 0 ? this.x + this.w + 6 : this.x - 6;
      const tx = Math.floor(fx / T), ty = Math.floor((this.bottom - 2) / T);
      return w.isHazardTile(tx, ty) || w.isHazardTile(tx, ty + 1);
    }
    blocked() {
      return this.wallAhead() || !this.groundAhead() || this.hazardAhead();
    }

    update(dt) {
      this.t += dt;
      this.stT += dt;
      this.flashT -= dt;
      if (this.burnT > 0) {
        this.burnT -= dt;
        this.burnTick -= dt;
        if (this.burnTick <= 0) {
          this.burnTick = 0.5;
          this.hp -= 5 * this.g.pstats.dmgMult;
          this.flashT = 0.05;
          if (this.hp <= 0) {
            this.die({});
            return;
          }
        }
        if (Math.random() < 0.3)
          this.g.particles.add({ x: this.cx + U.rand(-this.w / 2, this.w / 2), y: this.y + U.rand(0, this.h), vy: -60, life: 0.5, size: 2.5, color: '#ff8a3c', type: 'glow', add: true });
      }
      if (this.slowT > 0) this.slowT -= dt;
      const sdt = dt * (this.slowT > 0 ? 0.6 : 1);
      this.ai(sdt);
      if (this.dead) return;
      const world = this.g.world;
      if (this.flying) {
        const ax = this.vx, ay = this.vy;
        this.vx = ax + this.kb;
        this.vy = ay + this.kby;
        G.moveBody(this, world, sdt);
        this.vx = this.hitL || this.hitR ? 0 : ax;
        this.vy = this.hitC || this.onGround ? 0 : ay;
        this.kby = U.approach(this.kby, 0, 900 * dt);
      } else {
        if (this.gravityOn !== false) this.vy = Math.min(this.vy + 2000 * sdt, 900);
        const ax = this.vx;
        this.vx = ax + this.kb;
        G.moveBody(this, world, sdt);
        const wall = this.hitL || this.hitR;
        this.vx = wall ? 0 : ax;
        if (wall) this.kb = 0;
      }
      this.kb = U.approach(this.kb, 0, 1300 * dt);
      if (this.y > world.ph + 100) {
        this.hp = 0;
        this.die({ silent: true });
        return;
      }
      if (this.contact && !this.intangible) {
        const p = this.player;
        if (!p.dead && p.visible && U.overlap(this.contactBox(), { x: p.x + 3, y: p.y + 4, w: p.w - 6, h: p.h - 6 })) {
          p.hurt(this.dmg, this.cx, { source: this, fire: this.fire });
        }
      }
    }
    ai() {}
    attackBox(box, dmg, opts = {}) {
      const p = this.player;
      if (p.dead || !p.visible) return false;
      if (U.overlap(box, { x: p.x + 2, y: p.y + 2, w: p.w - 4, h: p.h - 4 })) return p.hurt(dmg || this.dmg, this.cx, Object.assign({ source: this }, opts));
      return false;
    }

    hurt(dmg, info) {
      if (this.dead || this.intangible) return false;
      if (this.isBlocking && this.isBlocking(info)) return 'blocked';
      dmg = Math.max(1, Math.round(dmg));
      this.hp -= dmg;
      this.flashT = 0.11;
      const dir = info.dir || Math.sign(this.cx - (info.fromX !== undefined ? info.fromX : this.cx)) || 0;
      if (info.knock && this.knockRes < 1) {
        this.kb = dir * 280 * info.knock * (1 - this.knockRes);
        if (this.flying) this.kby = (info.dirY || -0.3) * 200 * (1 - this.knockRes);
      }
      if (info.weapon) {
        const sp = info.weapon.special;
        if (sp === 'burn') this.burnT = 3;
        if (sp === 'frost') this.slowT = 2.2;
        if (sp === 'bleed') {
          this.bleed++;
          if (this.bleed >= 3) {
            this.bleed = 0;
            this.hp -= 45 * this.g.pstats.dmgMult;
            this.g.bleedFx(this);
          }
        }
      }
      this.g.splash(info.hx !== undefined ? info.hx : this.cx, info.hy !== undefined ? info.hy : this.cy, dir, this.blood, 10);
      if (this.hp <= 0) this.die(info);
      else if (this.onHurt) this.onHurt(info);
      return true;
    }

    die(info) {
      if (this.dead) return;
      this.dead = true;
      this.g.onEnemyKilled(this, info || {});
    }

    draw() {}
    drawEmissive(x) {
      if (this.slowT > 0) gfx.drawGlow(x, this.cx, this.cy, Math.max(this.w, this.h) * 0.9, '#8fe6ff', 0.25);
    }
    lights() {}
    eyeGlow(x, ex, ey, r = 4, col) {
      gfx.drawGlow(x, ex, ey, r * 2.2, col || this.eye, 0.7);
      x.fillStyle = '#ffffff';
      x.globalAlpha = 0.9;
      x.beginPath();
      x.arc(ex, ey, r * 0.28, 0, U.TAU);
      x.fill();
      x.globalAlpha = 1;
    }
    local(x) {
      x.translate(this.cx, this.bottom);
      x.scale(this.facing, 1);
    }
    // локальные координаты → мировые
    wp(lx, ly) {
      return [this.cx + lx * this.facing, this.bottom + ly];
    }
  }

  // ---------- а: ползучий тлен ----------
  class Crawler extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'crawler', tx, ty, 34, 20);
    }
    ai() {
      this.vx = this.facing * 46;
      if (this.onGround && this.blocked()) this.facing *= -1;
    }
    draw(x) {
      x.save();
      this.local(x);
      const t = this.t;
      x.strokeStyle = this.col('#0b0e11');
      x.lineWidth = 1.8;
      x.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const lx = -12 + i * 7, l = Math.sin(t * 12 + i * 1.8) * 2.2;
        x.beginPath();
        x.moveTo(lx, -6);
        x.lineTo(lx + 3 + l, 0);
        x.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const sx = -11 + i * 8, sy = -10 + Math.sin(t * 8 + i) * 0.8;
        const g = x.createLinearGradient(0, sy - 8, 0, sy + 6);
        g.addColorStop(0, this.col(U.mix(this.body, this.rim, 0.5)));
        g.addColorStop(1, this.col(this.body));
        x.fillStyle = g;
        x.beginPath();
        x.ellipse(sx, sy, 8.5, 7.5, 0, 0, U.TAU);
        x.fill();
        x.strokeStyle = this.col(this.rim);
        x.lineWidth = 1.4;
        x.beginPath();
        x.arc(sx, sy, 7, -2.6, -0.5);
        x.stroke();
      }
      x.fillStyle = this.col(this.body);
      x.beginPath();
      x.ellipse(12, -8, 6.5, 5.5, 0, 0, U.TAU);
      x.fill();
      x.strokeStyle = this.col('#0b0e11');
      x.lineWidth = 1.4;
      x.beginPath();
      x.moveTo(16, -5);
      x.quadraticCurveTo(21, -4, 20, -1);
      x.stroke();
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const [ex, ey] = this.wp(14, -9);
      this.eyeGlow(x, ex, ey, 2.5);
    }
  }

  // ---------- b: мотылёк ----------
  class Moth extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'moth', tx, ty, 26, 22);
      this.flying = true;
      this.y = ty * T + 4;
      this.homeY = this.y;
      this.setState('drift');
      this.sv = { x: 0, y: 0 };
    }
    ai(dt) {
      const p = this.player;
      if (this.state === 'drift') {
        const tx = this.homeX + Math.sin(this.t * 0.8) * 40, ty = this.homeY + Math.sin(this.t * 1.3) * 16;
        this.vx = U.approach(this.vx, (tx - this.x) * 2, 400 * dt);
        this.vy = U.approach(this.vy, (ty - this.y) * 2, 400 * dt);
        this.facing = this.vx >= 0 ? 1 : -1;
        if (this.sees(240)) this.setState('wind');
      } else if (this.state === 'wind') {
        this.facePlayer();
        this.vx = U.approach(this.vx, -this.facing * 30, 600 * dt);
        this.vy = U.approach(this.vy, -40, 600 * dt);
        if (this.stT > 0.4) {
          const d = U.dist(this.cx, this.cy, p.cx, p.cy) || 1;
          this.sv = { x: ((p.cx - this.cx) / d) * 340, y: ((p.cy - this.cy) / d) * 340 };
          this.setState('swoop');
          G.sound.dash();
        }
      } else if (this.state === 'swoop') {
        this.vx = this.sv.x;
        this.vy = this.sv.y;
        if (this.stT > 0.7 || this.hitL || this.hitR || this.hitC || this.onGround) this.setState('recover');
      } else if (this.state === 'recover') {
        this.vx = U.approach(this.vx, (this.homeX - this.x) * 1.5, 500 * dt);
        this.vy = U.approach(this.vy, (this.homeY - this.y) * 1.5, 500 * dt);
        if (this.stT > 1.4) this.setState('drift');
      }
    }
    onHurt() {
      if (this.state === 'swoop') this.setState('recover');
    }
    draw(x) {
      x.save();
      x.translate(this.cx, this.cy);
      x.scale(this.facing, 1);
      const flap = 0.35 + Math.abs(Math.sin(this.t * (this.state === 'swoop' ? 26 : 16))) * 0.65;
      const wc = this.col(this.g.world.theme.chapter === 0 ? '#4f6a70' : '#6a4a40');
      for (const s of [-1, 1]) {
        x.save();
        x.scale(1, s === -1 ? flap : flap * 0.8);
        x.fillStyle = s === -1 ? wc : this.col(U.shade(wc, 0.7));
        x.beginPath();
        x.moveTo(0, 0);
        x.quadraticCurveTo(-18, -22, -6, -24);
        x.quadraticCurveTo(10, -22, 6, 0);
        x.fill();
        x.restore();
      }
      x.fillStyle = this.col('#2e2824');
      x.beginPath();
      x.ellipse(0, 2, 6, 9, 0.2, 0, U.TAU);
      x.fill();
      x.strokeStyle = this.col('#5a4a40');
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(3, -6);
      x.quadraticCurveTo(8, -12, 12, -11);
      x.moveTo(1, -7);
      x.quadraticCurveTo(4, -14, 8, -15);
      x.stroke();
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const flap = 0.35 + Math.abs(Math.sin(this.t * (this.state === 'swoop' ? 26 : 16))) * 0.65;
      const [ex, ey] = [this.cx - this.facing * 2, this.cy - 13 * flap];
      gfx.drawGlow(x, ex, ey, 8, this.g.world.theme.accent, 0.6);
      this.eyeGlow(x, this.cx + this.facing * 4, this.cy - 2, 2);
      if (this.state === 'wind') gfx.drawGlow(x, this.cx, this.cy, 22, '#ffffff', 0.25);
    }
  }

  // ---------- c: рогатый жук ----------
  class Charger extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'charger', tx, ty, 44, 30);
      this.knockRes = 0.4;
      this.setState('patrol');
    }
    ai(dt) {
      const p = this.player;
      if (this.state === 'patrol') {
        this.vx = this.facing * 50;
        if (this.onGround && this.blocked()) this.facing *= -1;
        if (Math.abs(p.cy - this.cy) < 50 && this.sees(290)) {
          this.facePlayer();
          this.setState('wind');
          G.sound.telegraph();
        }
      } else if (this.state === 'wind') {
        this.vx = 0;
        if (this.stT > 0.48) this.setState('charge');
      } else if (this.state === 'charge') {
        this.vx = this.facing * 380;
        if (Math.random() < 0.6)
          this.g.particles.add({ x: this.cx - this.facing * 20, y: this.bottom - 2, vx: -this.facing * 60, vy: -20, life: 0.4, size: 3, size2: 8, color: '#8a8070', alpha: 0.3, type: 'smoke' });
        if (this.wallAhead() || !this.groundAhead(10) || this.hazardAhead() || this.stT > 1.6) {
          this.vx = 0;
          if (this.wallAhead()) this.g.shake(0.2);
          this.setState('stun');
        }
      } else if (this.state === 'stun') {
        this.vx = 0;
        if (this.stT > 0.8) this.setState('patrol');
      }
    }
    draw(x) {
      x.save();
      this.local(x);
      const t = this.t;
      const shake = this.state === 'wind' ? Math.sin(t * 60) * 1.2 : 0;
      x.translate(shake, 0);
      const run = this.state === 'charge' ? 26 : 10;
      x.strokeStyle = this.col('#0b0e11');
      x.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        const lx = -12 + i * 11, l = Math.sin(t * run + i * 2) * 3;
        x.beginPath();
        x.moveTo(lx, -10);
        x.lineTo(lx + 4 + l, 0);
        x.stroke();
      }
      const g = x.createLinearGradient(0, -32, 0, -4);
      g.addColorStop(0, this.col(U.mix(this.body, this.rim, 0.6)));
      g.addColorStop(1, this.col(this.body));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-22, -6);
      x.quadraticCurveTo(-22, -32, 2, -31);
      x.quadraticCurveTo(18, -30, 20, -12);
      x.lineTo(16, -6);
      x.closePath();
      x.fill();
      x.strokeStyle = this.col(this.rim);
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(-16, -22);
      x.quadraticCurveTo(0, -34, 14, -22);
      x.stroke();
      x.beginPath();
      x.moveTo(-2, -30);
      x.lineTo(-2, -8);
      x.stroke();
      // голова и рог
      x.fillStyle = this.col(this.body);
      x.beginPath();
      x.ellipse(20, -12, 8, 7, 0, 0, U.TAU);
      x.fill();
      x.fillStyle = this.col('#c8bfa8');
      x.beginPath();
      x.moveTo(22, -16);
      x.quadraticCurveTo(34, -20, 38, -32);
      x.quadraticCurveTo(32, -16, 26, -10);
      x.fill();
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const [ex, ey] = this.wp(23, -13);
      this.eyeGlow(x, ex, ey, this.state === 'wind' ? 4 : 2.5, this.state === 'wind' ? '#ff6a4a' : null);
      if (this.state === 'wind') {
        const [hx, hy] = this.wp(38, -32);
        gfx.drawGlow(x, hx, hy, 14, '#ffffff', 0.5 + Math.sin(this.t * 30) * 0.3);
      }
    }
  }

  // ---------- d: плевун ----------
  class Spitter extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'spitter', tx, ty, 30, 34);
      this.knockRes = 1;
      this.cd = 1 + Math.random();
      this.setState('idle');
    }
    ai(dt) {
      this.vx = 0;
      this.cd -= dt;
      if (this.state === 'idle') {
        if (this.sees(400)) {
          this.facePlayer();
          if (this.cd <= 0) {
            this.setState('open');
            G.sound.telegraph();
          }
        }
      } else if (this.state === 'open') {
        if (this.stT > 0.45) {
          this.spit();
          this.cd = 2.2;
          this.setState('idle');
        }
      }
    }
    spit() {
      const p = this.player;
      const sx = this.cx, sy = this.y + 6;
      const dx = p.cx - sx, dy = p.cy - sy;
      const tof = U.clamp(Math.abs(dx) / 300, 0.55, 1.15);
      const gr = 900;
      this.g.spawnProjectile({ owner: 'enemy', type: 'blob', x: sx, y: sy, vx: dx / tof, vy: (dy - 0.5 * gr * tof * tof) / tof, grav: gr, r: 7, dmg: this.dmg, life: 3, destructible: true, color: this.g.world.theme.chapter === 0 ? '#9fff7a' : '#ffb347' });
      G.sound.spit();
    }
    draw(x) {
      x.save();
      x.translate(this.cx, this.bottom);
      const open = this.state === 'open' ? U.ease.outBack(Math.min(1, this.stT / 0.3)) : 0;
      const sway = Math.sin(this.t * 2) * 0.05;
      x.rotate(sway);
      x.fillStyle = this.col('#1e2a1e');
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(0, 0);
        x.quadraticCurveTo(s * 16, -2, s * 20, -10);
        x.quadraticCurveTo(s * 10, -6, 0, -2);
        x.fill();
      }
      x.fillStyle = this.col('#14100e');
      x.fillRect(-2.5, -18, 5, 18);
      const g = x.createRadialGradient(0, -24, 2, 0, -24, 14);
      g.addColorStop(0, this.col('#4a5a3a'));
      g.addColorStop(1, this.col('#1a2216'));
      x.fillStyle = g;
      x.beginPath();
      x.ellipse(0, -24, 11, 12, 0, 0, U.TAU);
      x.fill();
      x.fillStyle = this.col('#2a3a26');
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * (0.45 + open * 0.3);
        x.save();
        x.translate(0, -32);
        x.rotate(a + Math.PI / 2);
        x.beginPath();
        x.moveTo(-3.5, 0);
        x.quadraticCurveTo(0, -12 - open * 6, 3.5, 0);
        x.fill();
        x.restore();
      }
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const a = this.state === 'open' ? 0.9 : 0.35 + Math.sin(this.t * 3) * 0.1;
      gfx.drawGlow(x, this.cx, this.y + 10, 14, this.g.world.theme.chapter === 0 ? '#9fff7a' : '#ffb347', a);
    }
  }

  // ---------- e: грибной прыгун ----------
  class Hopper extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'hopper', tx, ty, 30, 28);
      this.setState('idle');
      this.cd = Math.random();
    }
    ai(dt) {
      this.cd -= dt;
      if (this.state === 'idle') {
        this.vx = U.approach(this.vx, 0, 900 * dt);
        if (this.cd <= 0 && this.onGround && Math.abs(this.player.cy - this.cy) < 140 && this.sees(300)) {
          this.facePlayer();
          this.setState('crouch');
        }
      } else if (this.state === 'crouch') {
        this.vx = 0;
        if (this.stT > 0.3) {
          this.vy = -560;
          this.vx = this.facing * U.clamp(Math.abs(this.player.cx - this.cx) * 1.1, 80, 220);
          this.onGround = false;
          this.setState('air');
        }
      } else if (this.state === 'air') {
        if (this.onGround && this.stT > 0.1) {
          this.vx = 0;
          this.cd = 0.8;
          this.setState('idle');
          this.g.particles.burst(this.cx, this.bottom, 5, () => ({ x: this.cx + U.rand(-10, 10), y: this.bottom - 2, vx: U.rand(-60, 60), vy: U.rand(-30, -5), life: 0.4, size: 3, size2: 7, color: '#8a8070', alpha: 0.3, type: 'smoke' }));
        }
      }
    }
    draw(x) {
      x.save();
      this.local(x);
      let sx = 1, sy = 1;
      if (this.state === 'crouch') { sx = 1.25; sy = 0.75; }
      else if (this.state === 'air') { sx = 0.85; sy = 1.18; }
      else { sy = 1 + Math.sin(this.t * 3) * 0.04; }
      x.scale(sx, sy);
      const ch = this.g.world.theme;
      x.fillStyle = this.col('#d8cdb8');
      x.beginPath();
      x.ellipse(0, -9, 9, 10, 0, 0, U.TAU);
      x.fill();
      x.fillStyle = this.col('#14100e');
      x.fillRect(-7, -3, 5, 3);
      x.fillRect(3, -3, 5, 3);
      const capCol = U.mix(ch.accent, '#2a1a3a', 0.6);
      x.fillStyle = this.col(capCol);
      x.beginPath();
      x.ellipse(0, -18, 17, 11, 0, Math.PI, U.TAU);
      x.quadraticCurveTo(0, -14, -17, -18);
      x.fill();
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const ch = this.g.world.theme;
      const sy = this.state === 'crouch' ? 0.75 : this.state === 'air' ? 1.18 : 1;
      for (const [lx, ly] of [[-8, -22], [0, -26], [8, -21]]) {
        const [wx, wy] = this.wp(lx, ly * sy);
        gfx.drawGlow(x, wx, wy, 6, ch.accent, 0.7);
      }
      const [ex, ey] = this.wp(4, -10 * sy);
      this.eyeGlow(x, ex, ey, 2);
    }
  }

  // ---------- f: страж-щитоносец ----------
  class Husk extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'husk', tx, ty, 30, 46);
      this.knockRes = 0.6;
      this.setState('patrol');
    }
    isBlocking(info) {
      return this.state !== 'recover' && this.state !== 'slash' && (info.src === 'melee' || info.src === 'quake') && !info.dirY && !info.pierce && !info.heavy && info.dir === -this.facing;
    }
    ai(dt) {
      const p = this.player;
      const dx = p.cx - this.cx;
      const engaged = Math.abs(p.cy - this.cy) < 60 && this.sees(230);
      if (this.state === 'patrol') {
        this.vx = this.facing * 38;
        if (this.onGround && this.blocked()) this.facing *= -1;
        if (engaged) this.setState('chase');
      } else if (this.state === 'chase') {
        this.facePlayer();
        if (Math.abs(dx) > 62) {
          this.vx = this.facing * 75;
          if (this.blocked()) this.vx = 0;
        } else {
          this.vx = 0;
          this.setState('wind');
          G.sound.telegraph();
        }
        if (!engaged && this.stT > 1.5) this.setState('patrol');
      } else if (this.state === 'wind') {
        this.vx = 0;
        if (this.stT > 0.5) {
          this.setState('slash');
          G.sound.swing(1.2);
        }
      } else if (this.state === 'slash') {
        this.vx = this.blocked() ? 0 : this.facing * 150;
        const bx = this.facing > 0 ? this.cx : this.cx - 62;
        if (this.stT < 0.15) this.attackBox({ x: bx, y: this.y + 4, w: 62, h: 40 });
        if (this.stT > 0.22) this.setState('recover');
      } else if (this.state === 'recover') {
        this.vx = 0;
        if (this.stT > 0.65) this.setState('chase');
      }
    }
    draw(x) {
      x.save();
      this.local(x);
      const t = this.t;
      const walk = Math.abs(this.vx) > 5 ? Math.sin(t * 9) : 0;
      x.fillStyle = this.col('#0c0e12');
      x.fillRect(-6 + walk * 3, -12, 5, 12);
      x.fillRect(2 - walk * 3, -12, 5, 12);
      const g = x.createLinearGradient(0, -44, 0, -8);
      g.addColorStop(0, this.col(U.mix(this.body, this.rim, 0.5)));
      g.addColorStop(1, this.col(this.body));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-10, -36);
      x.lineTo(10, -36);
      x.lineTo(13, -10);
      x.lineTo(-13, -10);
      x.closePath();
      x.fill();
      // шлем
      x.fillStyle = this.col('#5a5f66');
      x.beginPath();
      x.arc(1, -40, 8.5, Math.PI, U.TAU);
      x.lineTo(9.5, -34);
      x.lineTo(-7.5, -34);
      x.fill();
      x.fillStyle = this.col('#0a0b0d');
      x.fillRect(2, -41, 7, 2.2);
      // меч
      let sa = -0.4;
      if (this.state === 'wind') sa = -2.4 + Math.sin(this.stT * 40) * 0.05;
      else if (this.state === 'slash') sa = U.lerp(-2.4, 0.9, U.ease.outCubic(Math.min(1, this.stT / 0.12)));
      else if (this.state === 'recover') sa = 0.9;
      x.save();
      x.translate(4, -26);
      x.rotate(sa);
      gfx.drawWeapon(x, { kind: 'sword', len: 30, blade: this.flashT > 0 ? '#ffffff' : '#9aa0a8' });
      x.restore();
      // щит
      if (this.state !== 'recover') {
        const sg = x.createRadialGradient(13, -24, 2, 13, -24, 14);
        sg.addColorStop(0, this.col('#7a6a50'));
        sg.addColorStop(1, this.col('#3a2e22'));
        x.fillStyle = sg;
        x.beginPath();
        x.ellipse(13, -24, 6, 14, 0, 0, U.TAU);
        x.fill();
        x.strokeStyle = this.col('#a89a7a');
        x.lineWidth = 1.4;
        x.stroke();
      } else {
        x.fillStyle = this.col('#3a2e22');
        x.beginPath();
        x.ellipse(-4, -18, 5, 12, 0.6, 0, U.TAU);
        x.fill();
      }
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const [ex, ey] = this.wp(6, -40);
      this.eyeGlow(x, ex, ey, this.state === 'wind' ? 5 : 3, this.state === 'wind' ? '#ffffff' : null);
    }
  }

  // ---------- g: пепельный рыцарь ----------
  class AshKnight extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'ashknight', tx, ty, 32, 52);
      this.knockRes = 0.55;
      this.setState('patrol');
      this.cd = 0;
    }
    ai(dt) {
      const p = this.player;
      const dx = p.cx - this.cx;
      this.cd -= dt;
      const engaged = Math.abs(p.cy - this.cy) < 90 && this.sees(340);
      const sw = (dur, len, lunge, nxt) => {
        this.vx = this.stT < 0.12 && !this.blocked() ? this.facing * lunge : 0;
        const bx = this.facing > 0 ? this.cx : this.cx - len;
        if (this.stT < 0.13) this.attackBox({ x: bx, y: this.y - 4, w: len, h: 58 });
        if (this.stT > dur) this.setState(nxt);
      };
      switch (this.state) {
        case 'patrol':
          this.vx = this.facing * 45;
          if (this.onGround && this.blocked()) this.facing *= -1;
          if (engaged) this.setState('chase');
          break;
        case 'chase':
          this.facePlayer();
          if (Math.abs(dx) > 84) this.vx = this.blocked() ? 0 : this.facing * 118;
          else {
            this.vx = 0;
            if (this.cd <= 0 && Math.random() < 0.25) {
              this.vy = -330;
              this.kb = -this.facing * 260;
              this.cd = 2;
              this.setState('chase');
            } else {
              this.setState('wind1');
              G.sound.telegraph();
            }
          }
          if (!engaged && this.stT > 2) this.setState('patrol');
          break;
        case 'wind1':
          this.vx = 0;
          if (this.stT > 0.42) { this.setState('slash1'); G.sound.swing(1.4); }
          break;
        case 'slash1':
          sw(0.18, 72, 140, 'wind2');
          break;
        case 'wind2':
          this.vx = 0;
          this.facePlayer();
          if (this.stT > 0.28) { this.setState('slash2'); G.sound.swing(1.6); }
          break;
        case 'slash2':
          sw(0.2, 82, 300, 'recover');
          break;
        case 'recover':
          this.vx = 0;
          if (this.stT > 0.75) this.setState('chase');
          break;
      }
    }
    draw(x) {
      x.save();
      this.local(x);
      const t = this.t;
      const walk = Math.abs(this.vx) > 5 ? Math.sin(t * 10) : 0;
      x.fillStyle = this.col('#0e0a09');
      x.fillRect(-8 + walk * 3, -16, 6, 16);
      x.fillRect(2 - walk * 3, -16, 6, 16);
      const g = x.createLinearGradient(0, -50, 0, -12);
      g.addColorStop(0, this.col('#3a2e2a'));
      g.addColorStop(1, this.col('#16100e'));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-12, -42);
      x.lineTo(12, -42);
      x.lineTo(14, -14);
      x.lineTo(-14, -14);
      x.closePath();
      x.fill();
      // наплечник
      x.fillStyle = this.col('#2a2220');
      x.beginPath();
      x.ellipse(4, -41, 9, 5, -0.2, 0, U.TAU);
      x.fill();
      // шлем
      x.fillStyle = this.col('#2a2422');
      x.beginPath();
      x.moveTo(-7, -42);
      x.lineTo(-6, -54);
      x.quadraticCurveTo(2, -60, 9, -53);
      x.lineTo(9, -42);
      x.closePath();
      x.fill();
      x.fillStyle = this.col('#060404');
      x.fillRect(1, -51, 8, 2.4);
      // меч
      let sa = 0.5;
      if (this.state === 'wind1') sa = -2.3;
      else if (this.state === 'slash1') sa = U.lerp(-2.3, 1.0, U.ease.outCubic(Math.min(1, this.stT / 0.1)));
      else if (this.state === 'wind2') sa = U.lerp(1.0, 1.9, Math.min(1, this.stT / 0.2));
      else if (this.state === 'slash2') sa = U.lerp(1.9, -1.6, U.ease.outCubic(Math.min(1, this.stT / 0.1)));
      else if (this.state === 'recover') sa = -1.6 + Math.min(1, this.stT) * 2;
      x.save();
      x.translate(6, -32);
      x.rotate(sa);
      gfx.drawWeapon(x, { kind: 'greatsword', len: 48, blade: this.flashT > 0 ? '#ffffff' : '#5a4a44' });
      x.restore();
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const [ex, ey] = this.wp(5, -50);
      this.eyeGlow(x, ex, ey, this.state === 'wind1' || this.state === 'wind2' ? 5 : 3);
      // тлеющие трещины
      x.save();
      this.local(x);
      x.strokeStyle = U.rgba('#ff7a2a', 0.55 + Math.sin(this.t * 4) * 0.2);
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(-6, -38);
      x.lineTo(-2, -30);
      x.lineTo(-5, -22);
      x.moveTo(6, -34);
      x.lineTo(3, -26);
      x.lineTo(7, -18);
      x.stroke();
      x.restore();
    }
    lights(g) {
      g.addLight(this.cx, this.cy, 70, '#ff7a2a', 0.35);
    }
  }

  // ---------- h: огненный дух ----------
  class Wisp extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'wisp', tx, ty, 24, 24);
      this.flying = true;
      this.fire = true;
      this.y = ty * T + 4;
      this.homeY = this.y;
      this.cd = 1.5 + Math.random();
      this.setState('drift');
    }
    ai(dt) {
      const p = this.player;
      this.cd -= dt;
      let tx, ty;
      const active = this.sees(440);
      if (active) {
        const side = this.cx < p.cx ? -1 : 1;
        tx = p.cx + side * 170 - this.w / 2;
        ty = p.cy - 110 + Math.sin(this.t * 2) * 20;
        this.facePlayer();
      } else {
        tx = this.homeX + Math.sin(this.t * 0.7) * 50;
        ty = this.homeY + Math.sin(this.t * 1.1) * 18;
      }
      const spd = this.state === 'charge' ? 0.3 : 1.6;
      this.vx = U.approach(this.vx, U.clamp((tx - this.x) * spd, -170, 170), 380 * dt);
      this.vy = U.approach(this.vy, U.clamp((ty - this.y) * spd, -170, 170), 380 * dt);
      if (this.state === 'drift' && active && this.cd <= 0) {
        this.setState('charge');
        G.sound.telegraph();
      } else if (this.state === 'charge' && this.stT > 0.55) {
        const d = this.distPlayer() || 1;
        this.g.spawnProjectile({ owner: 'enemy', type: 'fireball', x: this.cx, y: this.cy, vx: ((p.cx - this.cx) / d) * 270, vy: ((p.cy - this.cy) / d) * 270, r: 8, dmg: this.dmg, life: 4, destructible: true, fire: true });
        G.sound.fire();
        this.cd = 2.4;
        this.setState('drift');
      }
    }
    draw(x) {
      x.save();
      x.translate(this.cx, this.cy);
      x.fillStyle = this.col('#1a0e0a');
      x.beginPath();
      x.ellipse(0, 2, 7, 8, 0, 0, U.TAU);
      x.fill();
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const t = this.t;
      const c = this.state === 'charge' ? 1.4 : 1;
      gfx.drawGlow(x, this.cx, this.cy, 34 * c, '#ff7a1a', 0.55);
      for (let i = 0; i < 6; i++) {
        const ph = t * 8 + i * 1.1;
        const fx = this.cx + Math.sin(ph) * 5;
        const hh = (14 + Math.sin(ph * 1.7) * 5) * c;
        x.fillStyle = i % 2 ? 'rgba(255,120,30,0.7)' : 'rgba(255,220,140,0.75)';
        x.beginPath();
        x.moveTo(fx - 7, this.cy + 6);
        x.quadraticCurveTo(fx - 5, this.cy - hh * 0.6, fx + Math.sin(ph * 2) * 3, this.cy - hh);
        x.quadraticCurveTo(fx + 5, this.cy - hh * 0.5, fx + 7, this.cy + 6);
        x.fill();
      }
      x.fillStyle = this.flashT > 0 ? '#ffffff' : '#1a0a06';
      x.beginPath();
      x.ellipse(this.cx, this.cy + 2, 5.5, 6, 0, 0, U.TAU);
      x.fill();
      x.fillStyle = '#fff4c0';
      x.fillRect(this.cx - 3 + this.facing, this.cy, 1.8, 2.2);
      x.fillRect(this.cx + 1.2 + this.facing, this.cy, 1.8, 2.2);
    }
    lights(g) {
      g.addLight(this.cx, this.cy, 170, '#ff8a3a', 0.8);
    }
  }

  // ---------- i: тлеющий жук ----------
  class Bomber extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'bomber', tx, ty, 28, 22);
      this.setState('patrol');
    }
    ai(dt) {
      const p = this.player;
      if (this.state === 'patrol') {
        this.vx = this.facing * 40;
        if (this.onGround && this.blocked()) this.facing *= -1;
        if (Math.abs(p.cy - this.cy) < 50 && this.sees(240)) this.setState('run');
      } else if (this.state === 'run') {
        this.facePlayer();
        this.vx = this.blocked() ? 0 : this.facing * 165;
        if (this.distPlayer() < 50) {
          this.setState('fuse');
          G.sound.telegraph();
        }
        if (this.stT > 4) this.setState('patrol');
      } else if (this.state === 'fuse') {
        this.vx = 0;
        if (this.stT > 0.72) this.explode(true);
      } else if (this.state === 'boom') {
        this.vx = 0;
        if (this.stT > 0.12) this.explode(false);
      }
    }
    explode(hurtPlayer) {
      if (this.exploded) return;
      this.exploded = true;
      const g = this.g;
      g.explosion(this.cx, this.cy, 80, hurtPlayer ? this.dmg : 0, 60, this);
      if (!this.dead) {
        this.dead = true;
        g.onEnemyKilled(this, { silent: true });
      }
    }
    die(info) {
      if (this.dead || this.state === 'boom') return;
      this.setState('boom');
      this.intangible = true;
      this.contact = false;
    }
    draw(x) {
      x.save();
      this.local(x);
      const pulse = this.state === 'fuse' ? Math.sin(this.stT * 40) * 0.5 + 0.5 : 0;
      const sw = 1 + pulse * 0.15;
      x.strokeStyle = this.col('#0a0706');
      x.lineWidth = 1.8;
      for (let i = 0; i < 3; i++) {
        const lx = -8 + i * 7, l = Math.sin(this.t * (this.state === 'run' ? 24 : 10) + i * 2) * 2.4;
        x.beginPath();
        x.moveTo(lx, -6);
        x.lineTo(lx + 3 + l, 0);
        x.stroke();
      }
      x.fillStyle = this.col('#2a1a12');
      x.beginPath();
      x.ellipse(-3, -11, 12 * sw, 10 * sw, 0, 0, U.TAU);
      x.fill();
      x.fillStyle = this.col('#1a100c');
      x.beginPath();
      x.ellipse(10, -9, 6, 5, 0, 0, U.TAU);
      x.fill();
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const pulse = this.state === 'fuse' ? Math.sin(this.stT * 40) * 0.5 + 0.5 : 0.3 + Math.sin(this.t * 4) * 0.15;
      const [bx, by] = this.wp(-4, -12);
      gfx.drawGlow(x, bx, by, 18 + pulse * 16, this.state === 'fuse' ? '#ffffff' : '#ff8a2a', 0.5 + pulse * 0.4);
      x.save();
      this.local(x);
      x.strokeStyle = U.rgba('#ffb347', 0.5 + pulse * 0.5);
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(-12, -14);
      x.lineTo(-6, -8);
      x.lineTo(0, -15);
      x.lineTo(5, -9);
      x.stroke();
      x.restore();
      const [ex, ey] = this.wp(12, -10);
      this.eyeGlow(x, ex, ey, 2);
    }
    lights(g) {
      g.addLight(this.cx, this.cy, this.state === 'fuse' ? 140 : 80, '#ff8a2a', 0.5);
    }
  }

  // ---------- j: костяной лучник ----------
  class Archer extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'archer', tx, ty, 26, 44);
      this.cd = 1 + Math.random();
      this.aim = 0;
      this.setState('idle');
    }
    ai(dt) {
      const p = this.player;
      this.cd -= dt;
      this.vx = U.approach(this.vx, 0, 800 * dt);
      if (this.state === 'idle') {
        if (this.sees(460)) {
          this.facePlayer();
          if (this.distPlayer() < 80 && this.onGround && this.cd < 0.5) {
            this.vy = -320;
            this.kb = -this.facing * 220;
            this.cd = 1;
          } else if (this.cd <= 0) {
            this.setState('aim');
            G.sound.bow();
          }
        }
      } else if (this.state === 'aim') {
        this.facePlayer();
        if (this.stT < 0.6) this.aim = Math.atan2(p.cy - (this.y + 18), p.cx - this.cx);
        if (this.stT > 0.82) {
          const sp = 640;
          this.g.spawnProjectile({ owner: 'enemy', type: 'arrow', x: this.cx, y: this.y + 18, vx: Math.cos(this.aim) * sp, vy: Math.sin(this.aim) * sp, r: 4, dmg: this.dmg, life: 2, destructible: true });
          G.sound.shoot();
          this.cd = 1.5;
          this.setState('idle');
        }
      }
    }
    draw(x) {
      x.save();
      this.local(x);
      x.strokeStyle = this.col('#c8bca4');
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(-3, 0);
      x.lineTo(-1, -14);
      x.moveTo(4, 0);
      x.lineTo(2, -14);
      x.stroke();
      x.fillStyle = this.col('#2a2420');
      x.beginPath();
      x.moveTo(-9, -36);
      x.lineTo(7, -36);
      x.lineTo(9, -12);
      x.lineTo(-11, -12);
      x.closePath();
      x.fill();
      x.fillStyle = this.col('#d6cbb2');
      x.beginPath();
      x.arc(1, -38, 6.5, 0, U.TAU);
      x.fill();
      x.fillStyle = this.col('#2a2420');
      x.beginPath();
      x.arc(0, -40, 8, Math.PI * 0.9, Math.PI * 2.05);
      x.lineTo(-8, -30);
      x.fill();
      x.fillStyle = '#0a0806';
      x.fillRect(2, -40, 2.4, 2.4);
      // лук
      const la = this.state === 'aim' ? this.aim * this.facing + (this.facing < 0 ? Math.PI : 0) : 0.3;
      const ang = this.facing > 0 ? la : Math.PI - la;
      const draw = this.state === 'aim' ? Math.min(1, this.stT / 0.6) : 0;
      x.save();
      x.translate(4, -26);
      x.rotate(this.state === 'aim' ? (this.facing > 0 ? this.aim : Math.PI - this.aim) : 0.3);
      x.strokeStyle = this.col('#5a4030');
      x.lineWidth = 2;
      x.beginPath();
      x.arc(0, 0, 14, -1.2, 1.2);
      x.stroke();
      x.strokeStyle = this.col('#d8d0c0');
      x.lineWidth = 0.8;
      x.beginPath();
      x.moveTo(Math.cos(-1.2) * 14, Math.sin(-1.2) * 14);
      x.lineTo(-draw * 8, 0);
      x.lineTo(Math.cos(1.2) * 14, Math.sin(1.2) * 14);
      x.stroke();
      if (draw > 0) {
        x.strokeStyle = this.col('#a89a80');
        x.lineWidth = 1.4;
        x.beginPath();
        x.moveTo(-draw * 8, 0);
        x.lineTo(16, 0);
        x.stroke();
      }
      x.restore();
      x.restore();
      void ang;
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      const [ex, ey] = this.wp(3, -39);
      this.eyeGlow(x, ex, ey, 2.4, '#ff5a4a');
      if (this.state === 'aim') {
        const k = Math.min(1, this.stT / 0.82);
        x.strokeStyle = U.rgba('#ff4a3a', 0.15 + k * 0.5);
        x.lineWidth = 1 + k;
        x.setLineDash([6, 6]);
        x.beginPath();
        x.moveTo(this.cx, this.y + 18);
        x.lineTo(this.cx + Math.cos(this.aim) * 500, this.y + 18 + Math.sin(this.aim) * 500);
        x.stroke();
        x.setLineDash([]);
      }
    }
  }

  // ---------- k: пепельный жрец ----------
  class Mage extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'mage', tx, ty, 28, 48);
      this.orbs = [];
      this.cd = 0.5;
      this.fade = 1;
      this.setState('idle');
    }
    ai(dt) {
      const p = this.player;
      this.vx = 0;
      this.cd -= dt;
      switch (this.state) {
        case 'idle':
          this.fade = 1;
          if (this.sees(420)) {
            this.facePlayer();
            if (this.cd <= 0) {
              this.setState('cast');
              G.sound.telegraph();
            }
          }
          break;
        case 'cast':
          this.facePlayer();
          if (this.orbs.length < 3 && this.stT > this.orbs.length * 0.25) this.orbs.push({ a: this.orbs.length * (U.TAU / 3) });
          for (const o of this.orbs) o.a += dt * 5;
          if (this.stT > 0.95) this.setState('fire');
          break;
        case 'fire':
          for (const o of this.orbs) o.a += dt * 5;
          if (this.orbs.length && this.stT > 0.28) {
            const o = this.orbs.shift();
            const ox = this.cx + Math.cos(o.a) * 22, oy = this.y + 10 + Math.sin(o.a) * 12;
            const d = U.dist(ox, oy, p.cx, p.cy) || 1;
            this.g.spawnProjectile({ owner: 'enemy', type: 'orb', x: ox, y: oy, vx: ((p.cx - ox) / d) * 280, vy: ((p.cy - oy) / d) * 280, r: 7, dmg: this.dmg, life: 3, destructible: true, homing: 0.6, speed: 280 });
            G.sound.shoot();
            this.stT = 0;
          }
          if (!this.orbs.length) this.setState('rest');
          break;
        case 'rest':
          if (this.stT > 1.1) {
            this.setState('vanish');
            G.sound.teleport();
          }
          break;
        case 'vanish':
          this.fade = 1 - this.stT / 0.35;
          this.intangible = this.stT > 0.15;
          if (this.stT > 0.35) {
            this.teleport();
            this.setState('appear');
          }
          break;
        case 'appear':
          this.fade = this.stT / 0.35;
          if (this.stT > 0.35) {
            this.intangible = false;
            this.cd = 0.5;
            this.setState('idle');
          }
          break;
      }
    }
    teleport() {
      const w = this.g.world, p = this.player;
      for (let tries = 0; tries < 30; tries++) {
        const tx = Math.floor((p.cx + U.rand(-260, 260)) / T);
        const ty0 = Math.floor((p.cy + U.rand(-120, 60)) / T);
        if (Math.abs(tx * T - p.cx) < 90) continue;
        for (let ty = ty0; ty < ty0 + 8; ty++) {
          if (w.solid(tx, ty + 1) && !w.solid(tx, ty) && !w.solid(tx, ty - 1) && !w.isHazardTile(tx, ty) && !w.solid(tx + 1, ty) && !w.solid(tx - 1, ty)) {
            this.x = tx * T + T / 2 - this.w / 2;
            this.y = (ty + 1) * T - this.h;
            this.vy = 0;
            return;
          }
        }
      }
    }
    draw(x) {
      if (this.fade <= 0) return;
      x.save();
      x.globalAlpha = Math.max(0, this.fade);
      this.local(x);
      const bob = Math.sin(this.t * 2) * 1.5;
      x.fillStyle = this.col('#2a1e1c');
      x.beginPath();
      x.moveTo(-8, -38 + bob);
      x.lineTo(8, -38 + bob);
      x.quadraticCurveTo(14, -16, 15, 0);
      x.lineTo(-15, 0);
      x.quadraticCurveTo(-14, -16, -8, -38 + bob);
      x.fill();
      x.strokeStyle = this.col('#c7a07a');
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(0, -36 + bob);
      x.lineTo(0, -2);
      x.stroke();
      x.fillStyle = this.col('#d8ccb6');
      x.beginPath();
      x.ellipse(2, -42 + bob, 5, 6, 0, 0, U.TAU);
      x.fill();
      x.fillStyle = this.col('#3a2a24');
      x.beginPath();
      x.moveTo(-5, -45 + bob);
      x.lineTo(1, -62 + bob);
      x.lineTo(7, -45 + bob);
      x.fill();
      x.strokeStyle = this.col('#c7a07a');
      x.beginPath();
      x.moveTo(-3, -48 + bob);
      x.lineTo(5, -48 + bob);
      x.stroke();
      x.restore();
      x.globalAlpha = 1;
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      if (this.fade <= 0) return;
      x.globalAlpha = Math.max(0, this.fade);
      const [ex, ey] = this.wp(3, -42);
      this.eyeGlow(x, ex, ey, 2.5, '#ffb070');
      for (const o of this.orbs) {
        const ox = this.cx + Math.cos(o.a) * 22, oy = this.y + 10 + Math.sin(o.a) * 12;
        gfx.drawGlow(x, ox, oy, 18, '#c08aff', 0.8);
        x.fillStyle = '#fff';
        x.beginPath();
        x.arc(ox, oy, 2.5, 0, U.TAU);
        x.fill();
      }
      if (this.state === 'cast') gfx.drawGlow(x, this.cx, this.y + 10, 40, '#c08aff', 0.3);
      x.globalAlpha = 1;
    }
    lights(g) {
      if (this.orbs.length) g.addLight(this.cx, this.y + 10, 140, '#c08aff', 0.5);
    }
  }

  // ---------- l: магмовый голем ----------
  class Golem extends Enemy {
    constructor(g, tx, ty) {
      super(g, 'golem', tx, ty, 60, 64);
      this.knockRes = 0.92;
      this.cd = 0;
      this.setState('idle');
    }
    ai(dt) {
      const p = this.player;
      const dx = p.cx - this.cx;
      this.cd -= dt;
      switch (this.state) {
        case 'idle':
          this.vx = 0;
          if (Math.abs(p.cy - this.cy) < 90 && this.sees(330)) this.setState('walk');
          break;
        case 'walk':
          this.facePlayer();
          this.vx = this.blocked() ? 0 : this.facing * 40;
          if (Math.abs(dx) < 125 && Math.abs(p.cy - this.cy) < 70 && this.cd <= 0) {
            this.setState('raise');
            G.sound.telegraph();
          }
          if (!this.sees(380) && this.stT > 3) this.setState('idle');
          break;
        case 'raise':
          this.vx = 0;
          if (this.stT > 0.75) {
            this.setState('slam');
            const g = this.g;
            g.shake(0.5);
            G.sound.slam();
            const fx = this.cx + this.facing * 40;
            this.attackBox({ x: this.facing > 0 ? this.cx : this.cx - 100, y: this.y, w: 100, h: this.h });
            for (const d of [-1, 1])
              g.spawnProjectile({ owner: 'enemy', type: 'shock', x: fx, y: this.bottom, vx: d * 380, w: 24, h: 34, dmg: this.dmg * 0.8, life: 1.2, fire: true });
            g.particles.burst(fx, this.bottom, 18, () => ({ x: fx + U.rand(-30, 30), y: this.bottom - 4, vx: U.rand(-200, 200), vy: U.rand(-260, -60), life: 0.8, size: U.rand(2, 4), color: '#4a3a30', type: 'shard', grav: 900, collide: true, rot: U.rand(0, 6), vr: U.rand(-10, 10) }));
          }
          break;
        case 'slam':
          if (this.stT > 1.0) {
            this.cd = 1.2;
            this.setState('walk');
          }
          break;
      }
    }
    draw(x) {
      x.save();
      this.local(x);
      const walk = Math.abs(this.vx) > 5 ? Math.sin(this.t * 5) : 0;
      x.fillStyle = this.col('#1a1412');
      x.fillRect(-20 + walk * 4, -18, 14, 18);
      x.fillRect(6 - walk * 4, -18, 14, 18);
      const g = x.createLinearGradient(0, -64, 0, -14);
      g.addColorStop(0, this.col('#3a2e28'));
      g.addColorStop(1, this.col('#1a1210'));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-28, -16);
      x.quadraticCurveTo(-34, -50, -16, -60);
      x.quadraticCurveTo(6, -68, 22, -56);
      x.quadraticCurveTo(32, -40, 26, -16);
      x.closePath();
      x.fill();
      x.fillStyle = this.col('#2a201c');
      x.beginPath();
      x.ellipse(14, -60, 9, 8, 0, 0, U.TAU);
      x.fill();
      let aa = 0.3;
      if (this.state === 'raise') aa = U.lerp(0.3, -2.6, U.ease.outCubic(Math.min(1, this.stT / 0.6)));
      else if (this.state === 'slam') aa = U.lerp(-2.6, 0.9, Math.min(1, this.stT / 0.08));
      x.save();
      x.translate(14, -44);
      x.rotate(aa);
      x.fillStyle = this.col('#2e2420');
      x.beginPath();
      x.ellipse(18, 0, 20, 10, 0, 0, U.TAU);
      x.fill();
      x.beginPath();
      x.arc(36, 0, 11, 0, U.TAU);
      x.fill();
      x.restore();
      x.restore();
    }
    drawEmissive(x) {
      super.drawEmissive(x);
      x.save();
      this.local(x);
      const p = 0.6 + Math.sin(this.t * 3) * 0.2 + (this.state === 'raise' ? 0.3 : 0);
      x.strokeStyle = U.rgba('#ff7a1a', p);
      x.lineWidth = 2;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(-20, -50);
      x.lineTo(-10, -38);
      x.lineTo(-16, -26);
      x.moveTo(4, -56);
      x.lineTo(10, -40);
      x.lineTo(2, -30);
      x.lineTo(8, -20);
      x.stroke();
      x.restore();
      gfx.drawGlow(x, this.cx, this.cy, 50, '#ff6a1a', 0.2 * p);
      const [ex, ey] = this.wp(18, -61);
      this.eyeGlow(x, ex, ey, 3.5, '#ffd27a');
    }
    lights(g) {
      g.addLight(this.cx, this.cy, 160, '#ff6a1a', 0.55);
    }
  }

  G.Enemy = Enemy;
  G.ENEMY_CLASSES = {
    crawler: Crawler, moth: Moth, charger: Charger, spitter: Spitter, hopper: Hopper, husk: Husk,
    ashknight: AshKnight, wisp: Wisp, bomber: Bomber, archer: Archer, mage: Mage, golem: Golem,
  };
  G.makeEnemy = (g, type, tx, ty) => new G.ENEMY_CLASSES[type](g, tx, ty);
})(window.G);
