'use strict';
// Боссы: Хранитель Корней (глава I) и Пепельный Король (глава II).
(function (G) {
  const U = G.U, T = G.T, gfx = G.gfx;

  class Boss {
    constructor(g, x, floorY, arena, w, h, hp, dmg) {
      this.g = g;
      this.w = w;
      this.h = h;
      this.x = x - w / 2;
      this.y = floorY - h;
      this.arena = arena;
      this.maxHp = this.hp = Math.round(hp * g.ng.hp);
      this.dmg = Math.round(dmg * g.ng.dmg);
      this.vx = this.vy = 0;
      this.facing = -1;
      this.onGround = true;
      this.dropT = 0;
      this.state = 'intro';
      this.stT = 0;
      this.t = 0;
      this.flashT = 0;
      this.dead = false;
      this.dying = false;
      this.phase = 1;
      this.intangible = false;
      this.history = [];
      this.burnT = 0;
      this.burnTick = 0;
      this.slowT = 0;
      this.bleed = 0;
      this.contact = true;
    }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get bottom() { return this.y + this.h; }
    get player() { return this.g.player; }
    hurtbox() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
    hurtboxes() { return [this.hurtbox()]; }
    col(c) { return this.flashT > 0 ? '#ffffff' : c; }
    setState(s) {
      this.state = s;
      this.stT = 0;
      this.did = {};
    }
    once(key) {
      if (!this.did) this.did = {};
      if (this.did[key]) return false;
      this.did[key] = true;
      return true;
    }
    facePlayer() {
      const d = this.player.cx - this.cx;
      if (Math.abs(d) > 6) this.facing = Math.sign(d);
    }
    pickAttack(list) {
      // взвешенный выбор без трёх повторов подряд
      let opts = list.filter((o) => o.w > 0);
      const last2 = this.history.slice(-2);
      if (last2.length === 2 && last2[0] === last2[1]) {
        const f = opts.filter((o) => o.k !== last2[0]);
        if (f.length) opts = f;
      }
      const sum = opts.reduce((s, o) => s + o.w, 0);
      let r = Math.random() * sum;
      for (const o of opts) {
        r -= o.w;
        if (r <= 0) {
          this.history.push(o.k);
          return o.k;
        }
      }
      return opts[0].k;
    }
    attackBox(box, dmg, opts = {}) {
      const p = this.player;
      if (p.dead || !p.visible) return false;
      if (U.overlap(box, { x: p.x + 2, y: p.y + 2, w: p.w - 4, h: p.h - 4 })) return p.hurt(dmg || this.dmg, this.cx, Object.assign({ source: this }, opts));
      return false;
    }
    update(dt) {
      this.t += dt;
      this.stT += dt;
      this.flashT -= dt;
      if (this.burnT > 0 && !this.dying) {
        this.burnT -= dt;
        this.burnTick -= dt;
        if (this.burnTick <= 0) {
          this.burnTick = 0.5;
          this.damage(5 * this.g.pstats.dmgMult);
        }
      }
      if (this.slowT > 0) this.slowT -= dt;
      const sdt = dt * (this.slowT > 0 ? 0.75 : 1);
      this.ai(sdt);
      if (this.dead) return;
      if (!this.noPhysics) {
        if (!this.floating) this.vy = Math.min(this.vy + 2200 * sdt, 1200);
        G.moveBody(this, this.g.world, sdt);
      }
      // удержание в арене
      const a = this.arena;
      if (this.x < a.x0) this.x = a.x0;
      if (this.x + this.w > a.x1) this.x = a.x1 - this.w;
      if (this.contact && !this.intangible && !this.dying && this.state !== 'intro') {
        const p = this.player;
        if (!p.dead && p.visible) {
          for (const hb of this.contactBoxes()) {
            if (U.overlap(hb, { x: p.x + 3, y: p.y + 4, w: p.w - 6, h: p.h - 6 })) {
              p.hurt(Math.round(this.dmg * 0.8), this.cx, { source: this, fire: this.fireContact });
              break;
            }
          }
        }
      }
    }
    contactBoxes() {
      return this.hurtboxes().map((b) => ({ x: b.x + 8, y: b.y + 8, w: b.w - 16, h: b.h - 10 }));
    }
    damage(d) {
      if (this.dying) return;
      this.hp -= d;
      this.flashT = 0.06;
      this.g.ui.bossDamaged(this);
      if (this.hp <= this.maxHp * 0.5 && this.phase === 1 && !this.dying) {
        this.phase = 2;
        this.onPhase(2);
      }
      if (this.hp <= this.maxHp * 0.22 && this.phase === 2 && this.hasPhase3 && !this.dying) {
        this.phase = 3;
        this.onPhase(3);
      }
      if (this.hp <= 0) {
        this.hp = 0;
        this.startDying();
      }
    }
    hurt(dmg, info) {
      if (this.dead || this.dying || this.intangible || this.state === 'intro') return false;
      if (info.weapon) {
        const sp = info.weapon.special;
        if (sp === 'burn') this.burnT = 3;
        if (sp === 'frost') this.slowT = 1.5;
        if (sp === 'bleed') {
          this.bleed++;
          if (this.bleed >= 3) {
            this.bleed = 0;
            dmg += 45 * this.g.pstats.dmgMult;
            this.g.bleedFx(this);
          }
        }
      }
      this.g.splash(info.hx !== undefined ? info.hx : this.cx, info.hy !== undefined ? info.hy : this.cy, info.dir || 0, this.blood, 12);
      this.damage(Math.round(dmg));
      this.flashT = 0.1;
      return true;
    }
    startDying() {
      this.dying = true;
      this.setState('dying');
      this.intangible = true;
      this.vx = 0;
      this.g.onBossDying(this);
    }
    onPhase() {}
    lights() {}
  }

  // ======================= ХРАНИТЕЛЬ КОРНЕЙ =======================
  class RootWarden extends Boss {
    constructor(g, x, floorY, arena) {
      super(g, x, floorY, arena, 84, 104, 850, 26);
      this.name = 'Хранитель Корней';
      this.title = 'Страж Сумрачной Рощи';
      this.blood = '#a8f0d8';
      this.leapsLeft = 0;
      this.armA = 0;
      this.walk = 0;
    }
    hurtboxes() {
      return [{ x: this.x + 6, y: this.y + 10, w: this.w - 12, h: this.h - 10 }];
    }
    onPhase(n) {
      if (n === 2) {
        this.setState('rage');
        this.vx = 0;
      }
    }
    ai(dt) {
      const g = this.g, p = this.player;
      const P2 = this.phase >= 2;
      const sp = P2 ? 1.3 : 1;
      const dx = p.cx - this.cx;
      switch (this.state) {
        case 'intro':
          this.vx = 0;
          if (this.stT > 1.2 && this.once('roar')) {
            G.sound.roar();
            g.shake(0.8);
            g.roarFx(this.cx + this.facing * 30, this.y + 20);
          }
          if (this.stT > 2.6) this.setState('idle');
          break;
        case 'idle': {
          this.facePlayer();
          const wait = (P2 ? 0.45 : 0.75) + Math.random() * 0.2;
          this.vx = Math.abs(dx) > 160 ? this.facing * 70 * sp : 0;
          this.walk += Math.abs(this.vx) * dt * 0.05;
          if (this.stT > wait) {
            this.vx = 0;
            const close = Math.abs(dx) < 150;
            const k = this.pickAttack([
              { k: 'swipe', w: close ? 5 : 0 },
              { k: 'leap', w: close ? 2 : 4 },
              { k: 'charge', w: close ? 1 : 3 },
              { k: 'roots', w: close ? 1 : 3 },
            ]);
            this.leapsLeft = P2 ? 2 : 1;
            this.setState(k + 'Prep');
            G.sound.telegraph();
          }
          break;
        }
        case 'swipePrep':
          this.vx = 0;
          this.armA = U.lerp(0, -1, Math.min(1, this.stT / 0.3));
          if (this.stT > 0.4 / sp) {
            this.setState('swipe');
            G.sound.swing(2);
          }
          break;
        case 'swipe': {
          this.armA = U.lerp(-1, 1.2, U.ease.outCubic(Math.min(1, this.stT / 0.12)));
          const bx = this.facing > 0 ? this.cx : this.cx - 130;
          if (this.stT < 0.14) this.attackBox({ x: bx, y: this.y + 20, w: 130, h: 84 });
          if (this.stT > 0.12 && this.once('fx')) g.shake(0.3);
          if (this.stT > 0.45) {
            if (P2 && !this.did2) {
              this.did2 = true;
              this.facePlayer();
              this.setState('swipePrep');
            } else {
              this.did2 = false;
              this.setState('recover');
            }
          }
          break;
        }
        case 'leapPrep':
          this.vx = 0;
          if (this.stT > 0.5 / sp) {
            const tx = U.clamp(p.cx, this.arena.x0 + 60, this.arena.x1 - 60);
            const tof = 0.85;
            this.vx = (tx - this.cx) / tof;
            this.vy = -0.5 * 2200 * tof;
            this.onGround = false;
            this.setState('leap');
            G.sound.jump();
          }
          break;
        case 'leap':
          if (this.onGround && this.stT > 0.1) {
            this.vx = 0;
            g.shake(0.7);
            G.sound.slam();
            for (const d of [-1, 1])
              g.spawnProjectile({ owner: 'enemy', type: 'shock', x: this.cx + d * 40, y: this.bottom, vx: d * 430 * sp, w: 26, h: 42, dmg: this.dmg, life: 2.4 });
            g.dust(this.cx, this.bottom, 24);
            this.leapsLeft--;
            this.setState(this.leapsLeft > 0 ? 'leapPrep' : 'recover');
            if (this.leapsLeft > 0) this.stT = 0.2;
          }
          break;
        case 'chargePrep':
          this.vx = 0;
          this.facePlayer();
          if (Math.random() < 0.5) g.dust(this.cx - this.facing * 30, this.bottom, 1);
          if (this.stT > 0.65 / sp) {
            this.setState('charge');
            G.sound.roar();
          }
          break;
        case 'charge':
          this.vx = this.facing * 560 * sp;
          this.walk += dt * 10;
          if (Math.random() < 0.7) g.dust(this.cx - this.facing * 40, this.bottom, 1);
          if ((this.facing > 0 && this.x + this.w >= this.arena.x1 - 2) || (this.facing < 0 && this.x <= this.arena.x0 + 2) || this.hitL || this.hitR) {
            this.vx = 0;
            g.shake(1);
            G.sound.slam();
            const n = P2 ? 6 : 4;
            for (let i = 0; i < n; i++) {
              const rx = U.rand(this.arena.x0 + 40, this.arena.x1 - 40);
              g.spawnProjectile({ owner: 'enemy', type: 'rock', x: rx, y: this.arena.top + 10, vx: 0, vy: 0, grav: 1300, r: 11, dmg: this.dmg * 0.8, life: 4, delay: 0.25 + i * 0.22 });
              g.warnFx(rx, this.arena.top + 12, 0.25 + i * 0.22);
            }
            this.setState('stun');
          }
          break;
        case 'stun':
          this.vx = 0;
          if (this.stT > 1.3) this.setState('idle');
          break;
        case 'rootsPrep':
          this.vx = 0;
          this.armA = U.lerp(0, -2.2, Math.min(1, this.stT / 0.4));
          if (this.stT > 0.6 / sp) this.setState('roots');
          break;
        case 'roots': {
          const n = P2 ? 6 : 5;
          const gap = P2 ? 0.26 : 0.34;
          const i = Math.floor(this.stT / gap);
          if (i < n && this.once('r' + i)) {
            const rx = U.clamp(p.cx + p.vx * 0.25, this.arena.x0 + 20, this.arena.x1 - 20);
            g.spawnProjectile({ owner: 'enemy', type: 'rootspike', x: rx, y: this.arena.floor, w: 26, h: 104, dmg: this.dmg, tele: 0.55, up: 0.5, life: 2 });
          }
          if (P2 && this.once('wave')) {
            for (let k = 1; k <= 9; k++) {
              for (const d of [-1, 1]) {
                const rx = this.cx + d * k * 72;
                if (rx < this.arena.x0 + 16 || rx > this.arena.x1 - 16) continue;
                g.spawnProjectile({ owner: 'enemy', type: 'rootspike', x: rx, y: this.arena.floor, w: 24, h: 80, dmg: this.dmg, tele: 0.6, up: 0.35, life: 2, delay: 0.6 + k * 0.12 });
              }
            }
          }
          this.armA = -2.2 + Math.sin(this.stT * 20) * 0.1;
          if (this.stT > n * gap + 0.6) this.setState('recover');
          break;
        }
        case 'rage':
          this.vx = 0;
          if (this.stT > 0.4 && this.once('roar')) {
            G.sound.roar();
            g.shake(1);
            g.roarFx(this.cx + this.facing * 30, this.y + 20);
            for (let i = 0; i < 10; i++) {
              const rx = U.rand(this.arena.x0 + 30, this.arena.x1 - 30);
              g.spawnProjectile({ owner: 'enemy', type: 'thorn', x: rx, y: this.arena.top + 6, vx: 0, vy: 200, grav: 900, r: 6, dmg: this.dmg * 0.7, life: 4, delay: 0.5 + i * 0.15, destructible: true });
              g.warnFx(rx, this.arena.top + 8, 0.5 + i * 0.15);
            }
          }
          if (this.stT > 2.2) this.setState('idle');
          break;
        case 'recover':
          this.vx = 0;
          this.armA = U.approach(this.armA, 0, dt * 4);
          if (this.stT > (P2 ? 0.45 : 0.75)) this.setState('idle');
          break;
        case 'dying':
          this.vx = 0;
          if (Math.random() < 0.5) g.particles.add({ x: this.cx + U.rand(-40, 40), y: this.y + U.rand(0, this.h), vx: U.rand(-40, 40), vy: U.rand(-160, -60), life: 1.2, size: U.rand(2, 4), color: '#8fffd8', type: 'glow', add: true });
          if (this.stT > 3) {
            this.dead = true;
            g.onBossDead(this);
          }
          break;
      }
      if (this.state !== 'swipe' && this.state !== 'swipePrep' && this.state !== 'rootsPrep' && this.state !== 'roots') this.armA = U.approach(this.armA, 0, dt * 3);
    }

    draw(x) {
      const t = this.t;
      x.save();
      x.translate(this.cx, this.bottom);
      if (this.state === 'dying') x.translate(Math.sin(t * 50) * 2, Math.min(20, this.stT * 6));
      x.scale(this.facing, 1);
      let sy = 1 + Math.sin(t * 2) * 0.015;
      if (this.state === 'leapPrep') sy = 1 - Math.min(1, this.stT / 0.3) * 0.15;
      if (this.state === 'leap') sy = 1.08;
      x.scale(1 / Math.sqrt(sy), sy);
      const bark = this.col('#1f1a12'), barkL = this.col('#3a3020'), moss = this.col('#2f5c44'), mask = this.col('#cbb88f');
      const stride = Math.sin(this.walk) * 6;
      // ноги
      x.fillStyle = bark;
      x.beginPath();
      x.moveTo(-30 + stride, 0);
      x.lineTo(-18 + stride, 0);
      x.lineTo(-14, -34);
      x.lineTo(-32, -34);
      x.closePath();
      x.fill();
      x.beginPath();
      x.moveTo(12 - stride, 0);
      x.lineTo(26 - stride, 0);
      x.lineTo(26, -34);
      x.lineTo(8, -34);
      x.closePath();
      x.fill();
      // корни-когти на ногах
      x.strokeStyle = bark;
      x.lineWidth = 3;
      x.lineCap = 'round';
      for (const fx of [-24 + stride, 19 - stride]) {
        x.beginPath();
        x.moveTo(fx, -2);
        x.quadraticCurveTo(fx + 8, -1, fx + 14, 0);
        x.moveTo(fx, -2);
        x.quadraticCurveTo(fx - 8, -1, fx - 12, 0);
        x.stroke();
      }
      // туловище
      const g = x.createLinearGradient(0, -104, 0, -20);
      g.addColorStop(0, barkL);
      g.addColorStop(1, bark);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-40, -30);
      x.quadraticCurveTo(-52, -70, -30, -96);
      x.quadraticCurveTo(-4, -114, 22, -90);
      x.quadraticCurveTo(40, -70, 34, -42);
      x.quadraticCurveTo(26, -26, 10, -24);
      x.closePath();
      x.fill();
      // кора — прожилки
      if (this.flashT <= 0) {
        x.strokeStyle = 'rgba(0,0,0,0.4)';
        x.lineWidth = 1.5;
        for (let i = 0; i < 5; i++) {
          x.beginPath();
          x.moveTo(-34 + i * 12, -34);
          x.quadraticCurveTo(-36 + i * 13, -64, -26 + i * 10, -92 + Math.abs(i - 2) * 6);
          x.stroke();
        }
      }
      // мох на спине
      x.fillStyle = moss;
      x.beginPath();
      x.moveTo(-44, -60);
      x.quadraticCurveTo(-40, -100, -6, -106);
      x.quadraticCurveTo(14, -104, 22, -92);
      x.quadraticCurveTo(-4, -98, -26, -86);
      x.quadraticCurveTo(-38, -74, -44, -60);
      x.fill();
      x.strokeStyle = moss;
      x.lineWidth = 1.5;
      for (let i = 0; i < 7; i++) {
        const mx = -38 + i * 7, my = -76 - Math.sin(i) * 14;
        x.beginPath();
        x.moveTo(mx, my);
        x.lineTo(mx + Math.sin(t * 2 + i) * 2, my + 10 + (i % 3) * 5);
        x.stroke();
      }
      // рука
      x.save();
      x.translate(20, -74);
      x.rotate(0.9 + this.armA);
      x.fillStyle = bark;
      x.beginPath();
      x.moveTo(-6, -4);
      x.lineTo(54, -6);
      x.lineTo(56, 6);
      x.lineTo(-6, 8);
      x.closePath();
      x.fill();
      x.strokeStyle = bark;
      x.lineWidth = 3.5;
      for (let i = -1; i <= 1; i++) {
        x.beginPath();
        x.moveTo(54, i * 3);
        x.quadraticCurveTo(66, i * 8, 72, i * 12 + 6);
        x.stroke();
      }
      x.restore();
      // голова-маска
      x.save();
      x.translate(30, -84);
      x.rotate(this.state === 'chargePrep' || this.state === 'charge' ? 0.5 : 0.1 + Math.sin(t * 1.5) * 0.03);
      x.fillStyle = mask;
      x.beginPath();
      x.moveTo(-8, -14);
      x.quadraticCurveTo(10, -18, 18, -6);
      x.quadraticCurveTo(22, 6, 14, 18);
      x.quadraticCurveTo(4, 22, -4, 12);
      x.quadraticCurveTo(-12, 0, -8, -14);
      x.fill();
      x.fillStyle = this.col('#0a0806');
      x.beginPath();
      x.ellipse(6, -2, 3, 4.5, 0.3, 0, U.TAU);
      x.ellipse(14, 0, 2.6, 4, 0.2, 0, U.TAU);
      x.fill();
      x.strokeStyle = this.col('#8a7a5a');
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(4, 8);
      x.lineTo(16, 10);
      x.stroke();
      // рога
      x.strokeStyle = this.col('#d8c8a0');
      x.lineWidth = 4;
      x.lineCap = 'round';
      const antler = (sx, dir) => {
        x.beginPath();
        x.moveTo(sx, -12);
        x.quadraticCurveTo(sx + dir * 10, -34, sx - 8, -56);
        x.stroke();
        x.lineWidth = 3;
        x.beginPath();
        x.moveTo(sx + dir * 4, -30);
        x.quadraticCurveTo(sx + dir * 18, -38, sx + dir * 24, -50);
        x.moveTo(sx - 2, -44);
        x.quadraticCurveTo(sx - 16, -50, sx - 22, -62);
        x.moveTo(sx + dir * 2, -22);
        x.lineTo(sx + dir * 16, -24);
        x.stroke();
        x.lineWidth = 4;
      };
      antler(-2, 1);
      antler(8, 1);
      x.restore();
      x.restore();
    }
    drawEmissive(x) {
      const t = this.t;
      x.save();
      x.translate(this.cx, this.bottom);
      if (this.state === 'dying') x.translate(Math.sin(t * 50) * 2, Math.min(20, this.stT * 6));
      x.scale(this.facing, 1);
      x.translate(30, -84);
      x.rotate(this.state === 'chargePrep' || this.state === 'charge' ? 0.5 : 0.1);
      const tele = this.state.endsWith('Prep');
      const ec = tele ? '#ffffff' : '#8fffd8';
      gfx.drawGlow(x, 6, -2, tele ? 18 : 10, ec, 0.9);
      gfx.drawGlow(x, 14, 0, tele ? 16 : 9, ec, 0.9);
      // светящиеся кончики рогов
      const tips = [[-10, -56], [22, -50], [-24, -62], [0, -56], [32, -50], [-14, -62]];
      for (const [tx, ty] of tips) {
        const fl = 0.6 + Math.sin(t * 3 + tx) * 0.2;
        gfx.drawGlow(x, tx, ty, this.phase >= 2 ? 18 : 8, '#8fffd8', fl);
        if (this.phase >= 2) {
          for (let k = 0; k < 2; k++) {
            const hh = 10 + Math.sin(t * 9 + tx + k) * 4;
            x.fillStyle = U.rgba('#8fffd8', 0.5);
            x.beginPath();
            x.moveTo(tx - 3, ty);
            x.quadraticCurveTo(tx - 1, ty - hh * 0.6, tx + Math.sin(t * 6 + k) * 2, ty - hh);
            x.quadraticCurveTo(tx + 1, ty - hh * 0.6, tx + 3, ty);
            x.fill();
          }
        }
      }
      x.restore();
      if (this.state === 'rootsPrep' || this.state === 'roots') gfx.drawGlow(x, this.cx + this.facing * 40, this.y + 20, 60, '#8fffd8', 0.35);
      if (this.slowT > 0) gfx.drawGlow(x, this.cx, this.cy, 80, '#8fe6ff', 0.2);
    }
    lights(g) {
      g.addLight(this.cx + this.facing * 30, this.y + 20, this.phase >= 2 ? 260 : 170, '#8fffd8', 0.7);
    }
  }

  // ======================= ПЕПЕЛЬНЫЙ КОРОЛЬ =======================
  class AshKing extends Boss {
    constructor(g, x, floorY, arena) {
      super(g, x, floorY, arena, 52, 120, 1500, 30);
      this.name = 'Пепельный Король';
      this.title = 'Тот, кто украл рассвет';
      this.blood = '#ffb070';
      this.hasPhase3 = true;
      this.swA = 0.6;
      this.fade = 1;
      this.comboN = 0;
      this.cape = [];
      this.fireContact = true;
      for (let i = 0; i < 8; i++) this.cape.push({ x: this.cx, y: this.y + 30 + i * 9, px: this.cx, py: this.y + 30 + i * 9 });
      this.walk = 0;
    }
    hurtboxes() {
      return [{ x: this.x + 6, y: this.y + 12, w: this.w - 12, h: this.h - 12 }];
    }
    onPhase(n) {
      this.setState('stagger');
      this.vx = 0;
      this.floating = false;
      this.noPhysics = false;
      this.intangible = false;
      this.fade = 1;
      if (n === 2) G.music && G.music.setIntensity(2);
    }
    ai(dt) {
      const g = this.g, p = this.player, A = this.arena;
      const ph = this.phase;
      const sp = ph === 1 ? 1 : ph === 2 ? 1.2 : 1.35;
      const dx = p.cx - this.cx;
      switch (this.state) {
        case 'intro':
          this.vx = 0;
          if (this.stT > 1.4 && this.once('roar')) {
            G.sound.roar();
            g.shake(0.7);
            g.roarFx(this.cx, this.y + 20);
          }
          if (this.stT > 2.8) this.setState('idle');
          break;
        case 'idle': {
          this.facePlayer();
          this.vx = Math.abs(dx) > 140 ? this.facing * 90 * sp : 0;
          this.walk += Math.abs(this.vx) * dt * 0.06;
          const wait = (ph === 1 ? 0.65 : 0.4) + Math.random() * 0.2;
          if (this.stT > wait) {
            this.vx = 0;
            const close = Math.abs(dx) < 160;
            const k = this.pickAttack([
              { k: 'combo', w: close ? 5 : 1 },
              { k: 'wave', w: close ? 1 : 3 },
              { k: 'plunge', w: 2.5 },
              { k: 'embers', w: close ? 1 : 2.5 },
              { k: 'dash', w: ph >= 2 ? (close ? 1 : 3) : 0 },
              { k: 'pillars', w: ph >= 2 ? 2.5 : 0 },
            ]);
            this.comboN = 0;
            this.setState(k + 'Prep');
            G.sound.telegraph();
          }
          break;
        }
        case 'comboPrep':
          this.vx = 0;
          this.facePlayer();
          this.swA = U.lerp(this.swA, -2.2, Math.min(1, dt * 12));
          if (this.stT > 0.34 / sp) {
            this.setState('combo');
            G.sound.swing(2);
          }
          break;
        case 'combo': {
          const from = this.comboN % 2 === 0 ? -2.2 : 1.6, to = this.comboN % 2 === 0 ? 1.4 : -2.0;
          this.swA = U.lerp(from, to, U.ease.outCubic(Math.min(1, this.stT / 0.11)));
          this.vx = this.stT < 0.12 ? this.facing * 260 : 0;
          const bx = this.facing > 0 ? this.cx : this.cx - 120;
          if (this.stT < 0.14) this.attackBox({ x: bx, y: this.y + 10, w: 120, h: 100 }, null, { fire: ph >= 2 });
          if (this.stT > 0.2) {
            this.comboN++;
            const total = ph >= 3 ? 4 : 3;
            if (this.comboN < total) {
              this.facePlayer();
              this.setState('comboWind');
            } else this.setState('recover');
          }
          break;
        }
        case 'comboWind':
          this.vx = 0;
          if (this.stT > 0.24 / sp) {
            this.setState('combo');
            G.sound.swing(2);
          }
          break;
        case 'wavePrep':
          this.vx = 0;
          this.swA = U.lerp(this.swA, -3.0, Math.min(1, dt * 8));
          if (Math.random() < 0.6) g.particles.add({ x: this.cx + U.rand(-30, 30), y: this.y + U.rand(0, 40), vx: (this.cx - (this.cx + U.rand(-30, 30))) * 2, vy: -40, life: 0.5, size: 3, color: '#ffb347', type: 'glow', add: true });
          if (this.stT > 0.7 / sp) {
            this.swA = 1.4;
            g.shake(0.7);
            G.sound.slam();
            G.sound.fire();
            for (const d of [-1, 1])
              g.spawnProjectile({ owner: 'enemy', type: 'firewave', x: this.cx + d * 30, y: this.bottom, vx: d * 400 * sp, w: 30, h: 66, dmg: this.dmg, life: 3, fire: true });
            if (ph >= 2)
              for (const d of [-1, 1])
                g.spawnProjectile({ owner: 'enemy', type: 'firewave', x: this.cx + d * 30, y: this.bottom, vx: d * 400 * sp, w: 30, h: 50, dmg: this.dmg, life: 3, fire: true, delay: 0.6 });
            this.setState('recover');
          }
          break;
        case 'plungePrep':
          this.vx = 0;
          this.fade = 1 - this.stT / 0.35;
          this.intangible = this.stT > 0.15;
          if (this.stT > 0.35) {
            G.sound.teleport();
            this.x = U.clamp(p.cx - this.w / 2, A.x0 + 10, A.x1 - this.w - 10);
            this.y = A.top + 10;
            this.vy = 0;
            this.floating = true;
            this.noPhysics = true;
            this.setState('plungeHover');
          }
          break;
        case 'plungeHover':
          this.fade = Math.min(1, this.stT / 0.2);
          this.intangible = false;
          this.swA = Math.PI / 2;
          if (this.stT < 0.35) this.x = U.approach(this.x, U.clamp(p.cx - this.w / 2, A.x0 + 10, A.x1 - this.w - 10), 400 * dt);
          if (this.stT > 0.6 / sp) {
            this.noPhysics = false;
            this.floating = false;
            this.vy = 1500;
            this.setState('plunge');
          }
          break;
        case 'plunge':
          this.vx = 0;
          if (this.onGround) {
            g.shake(0.8);
            G.sound.slam();
            G.sound.fire();
            this.attackBox({ x: this.cx - 70, y: this.bottom - 50, w: 140, h: 50 }, null, { fire: true });
            for (const d of [-1, 1])
              g.spawnProjectile({ owner: 'enemy', type: 'firewave', x: this.cx + d * 30, y: this.bottom, vx: d * 340, w: 26, h: 44, dmg: this.dmg * 0.8, life: 0.45, fire: true });
            g.dust(this.cx, this.bottom, 20);
            this.setState('recover');
            this.stT = -0.3;
          }
          break;
        case 'embersPrep':
          this.vx = 0;
          this.floating = true;
          this.noPhysics = true;
          {
            const ty = A.floor - 250, tx = (A.x0 + A.x1) / 2 - this.w / 2;
            this.x = U.lerp(this.x, tx, Math.min(1, dt * 3));
            this.y = U.lerp(this.y, ty, Math.min(1, dt * 3));
          }
          if (this.stT > 0.7) {
            const n = ph >= 2 ? 9 : 6;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * U.TAU;
              g.spawnProjectile({ owner: 'enemy', type: 'ember', x: this.cx + Math.cos(a) * 70, y: this.cy + Math.sin(a) * 50, r: 8, dmg: this.dmg * 0.8, life: 6, hover: 0.6 + i * (0.24 / sp), speed: 400 * sp, ph: i, fire: true, destructible: true });
            }
            this.setState('embersHold');
          }
          break;
        case 'embersHold':
          if (this.stT > (ph >= 2 ? 2.6 : 2.0)) {
            this.noPhysics = false;
            this.floating = false;
            this.setState('fall');
          }
          break;
        case 'fall':
          if (this.onGround) {
            g.dust(this.cx, this.bottom, 10);
            this.setState('recover');
          }
          break;
        case 'dashPrep':
          this.vx = 0;
          this.facing = this.cx < (A.x0 + A.x1) / 2 ? 1 : -1;
          this.swA = U.lerp(this.swA, 2.4, Math.min(1, dt * 10));
          if (this.stT > 0.5 / sp) {
            this.setState('dash');
            G.sound.dash();
            this.lastTrail = this.cx;
          }
          break;
        case 'dash':
          this.vx = this.facing * 900;
          if (Math.abs(this.cx - this.lastTrail) > 40) {
            this.lastTrail = this.cx;
            g.spawnProjectile({ owner: 'enemy', type: 'firetrail', x: this.cx, y: this.bottom, w: 34, h: 26, dmg: this.dmg * 0.6, life: 1.7, fire: true });
          }
          this.attackBox({ x: this.x - 10, y: this.y + 20, w: this.w + 20, h: this.h - 20 }, null, { fire: true });
          if ((this.facing > 0 && this.x + this.w >= A.x1 - 4) || (this.facing < 0 && this.x <= A.x0 + 4) || this.hitL || this.hitR) {
            this.vx = 0;
            this.setState('recover');
          }
          break;
        case 'pillarsPrep':
          this.vx = 0;
          this.swA = U.lerp(this.swA, -3.0, Math.min(1, dt * 8));
          if (this.stT > 0.45 && this.once('p')) {
            const step = 128;
            let k = 0;
            for (let px = A.x0 + 40; px < A.x1 - 20; px += step / 2) {
              g.spawnProjectile({ owner: 'enemy', type: 'firepillar', x: px, y: A.floor, w: 44, h: 260, dmg: this.dmg, tele: 0.75, up: 0.55, life: 2.2, fire: true, delay: k % 2 ? 1.2 : 0 });
              k++;
            }
          }
          if (this.stT > 2.4) this.setState('recover');
          break;
        case 'stagger':
          this.vx = 0;
          this.swA = 1.2;
          if (this.stT > 0.9 && this.once('roar')) {
            G.sound.roar();
            G.sound.explosion(false);
            g.shake(1);
            g.roarFx(this.cx, this.y + 20);
            g.explosion(this.cx, this.cy, 120, this.dmg * 0.5, 0, null);
          }
          if (this.stT > 2) this.setState('idle');
          break;
        case 'recover':
          this.vx = 0;
          this.fade = 1;
          this.intangible = false;
          this.swA = U.lerp(this.swA, 0.6, Math.min(1, dt * 5));
          if (this.stT > (ph === 1 ? 0.75 : 0.5)) this.setState('idle');
          break;
        case 'dying':
          this.vx = 0;
          this.floating = false;
          this.noPhysics = false;
          this.fade = 1;
          if (Math.random() < 0.7) g.particles.add({ x: this.cx + U.rand(-30, 30), y: this.y + U.rand(0, this.h), vx: U.rand(-40, 40), vy: U.rand(-200, -60), life: 1.2, size: U.rand(2, 4), color: '#ffb347', type: 'glow', add: true });
          if (this.stT > 3.4) {
            this.dead = true;
            g.onBossDead(this);
          }
          break;
      }
      this.updateCape(dt);
    }

    // плащ (верле) — вынесен отдельно, чтобы его можно было анимировать и в кат-сцене
    updateCape(dt) {
      const ax = this.cx - this.facing * 10, ay = this.y + 30;
      const c = this.cape;
      c[0].x = ax;
      c[0].y = ay;
      for (let i = 1; i < c.length; i++) {
        const pt = c[i];
        const vx = (pt.x - pt.px) * 0.94, vy = (pt.y - pt.py) * 0.94;
        pt.px = pt.x;
        pt.py = pt.y;
        pt.x += vx + (-this.facing * 260 + Math.sin(this.t * 2.6 + i * 0.7) * 160) * dt * dt;
        pt.y += vy + 2200 * dt * dt;
      }
      for (let it = 0; it < 3; it++)
        for (let i = 1; i < c.length; i++) {
          const a = c[i - 1], b = c[i];
          const ddx = b.x - a.x, ddy = b.y - a.y;
          const d = Math.hypot(ddx, ddy) || 0.001;
          const diff = (d - 10) / d;
          b.x -= ddx * diff;
          b.y -= ddy * diff;
        }
    }

    draw(x) {
      const t = this.t;
      if (this.fade <= 0.02) return;
      x.save();
      x.globalAlpha = this.fade;
      // плащ
      const c = this.cape;
      x.fillStyle = this.col('#4a0e14');
      x.beginPath();
      x.moveTo(c[0].x - 12, c[0].y);
      for (let i = 1; i < c.length; i++) x.lineTo(c[i].x - 14 - i * 1.2, c[i].y);
      const last = c[c.length - 1];
      x.lineTo(last.x + 8, last.y + 6);
      x.lineTo(last.x + 2, last.y - 2);
      x.lineTo(last.x + 14, last.y + 4);
      for (let i = c.length - 1; i >= 1; i--) x.lineTo(c[i].x + 12 + i * 1.2, c[i].y);
      x.lineTo(c[0].x + 12, c[0].y);
      x.closePath();
      x.fill();
      x.translate(this.cx, this.bottom);
      if (this.state === 'dying') x.translate(Math.sin(t * 50) * 2, Math.min(30, this.stT * 8));
      x.scale(this.facing, 1);
      const armor = this.col('#1c1816'), armorL = this.col('#3a322c'), gold = this.col('#c8a050');
      const stride = Math.sin(this.walk) * 7;
      // ноги
      x.fillStyle = armor;
      x.fillRect(-14 + stride, -48, 10, 48);
      x.fillRect(4 - stride, -48, 10, 48);
      x.fillStyle = gold;
      x.fillRect(-14 + stride, -30, 10, 2);
      x.fillRect(4 - stride, -30, 10, 2);
      // торс
      const g = x.createLinearGradient(0, -100, 0, -46);
      g.addColorStop(0, armorL);
      g.addColorStop(1, armor);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-20, -96);
      x.lineTo(20, -96);
      x.lineTo(16, -46);
      x.lineTo(-16, -46);
      x.closePath();
      x.fill();
      x.strokeStyle = gold;
      x.lineWidth = 1.4;
      x.beginPath();
      x.moveTo(-14, -90);
      x.quadraticCurveTo(0, -78, 14, -90);
      x.moveTo(0, -84);
      x.lineTo(0, -50);
      x.moveTo(-16, -50);
      x.lineTo(16, -50);
      x.stroke();
      // наплечники
      x.fillStyle = armorL;
      x.beginPath();
      x.ellipse(-16, -94, 11, 7, 0.3, 0, U.TAU);
      x.ellipse(16, -94, 11, 7, -0.3, 0, U.TAU);
      x.fill();
      // шлем
      x.fillStyle = armor;
      x.beginPath();
      x.moveTo(-10, -98);
      x.lineTo(-11, -114);
      x.quadraticCurveTo(0, -124, 11, -114);
      x.lineTo(10, -98);
      x.closePath();
      x.fill();
      x.fillStyle = this.col('#050303');
      x.beginPath();
      x.ellipse(2, -108, 7, 6, 0, 0, U.TAU);
      x.fill();
      x.fillStyle = gold;
      x.beginPath();
      x.moveTo(-11, -116);
      x.lineTo(-9, -124);
      x.lineTo(-4, -118);
      x.lineTo(0, -128);
      x.lineTo(4, -118);
      x.lineTo(9, -124);
      x.lineTo(11, -116);
      x.closePath();
      x.fill();
      // меч
      x.save();
      x.translate(10, -78);
      x.rotate(this.swA);
      x.fillStyle = armorL;
      x.fillRect(-6, -4, 16, 8);
      gfx.drawWeapon(x, { kind: 'greatsword', len: 92, blade: this.flashT > 0 ? '#ffffff' : this.phase >= 2 ? '#7a3a1a' : '#4a4440' });
      x.restore();
      x.restore();
    }
    drawEmissive(x) {
      const t = this.t;
      if (this.fade <= 0.02) return;
      // тень-метка при атаке сверху
      if (this.state === 'plungeHover') {
        const fy = this.arena.floor;
        gfx.drawGlow(x, this.cx, fy - 4, 50, '#ff5a2a', 0.5 + Math.sin(t * 20) * 0.2);
        x.fillStyle = U.rgba('#ff7a2a', 0.5);
        x.fillRect(this.cx - 40, fy - 3, 80, 3);
      }
      x.save();
      x.globalAlpha = this.fade;
      x.translate(this.cx, this.bottom);
      if (this.state === 'dying') x.translate(Math.sin(t * 50) * 2, Math.min(30, this.stT * 8));
      x.scale(this.facing, 1);
      // глаза
      const tele = this.state.endsWith('Prep') || this.state === 'comboWind';
      gfx.drawGlow(x, -1, -108, tele ? 14 : 8, tele ? '#ffffff' : '#ff8a2a', 0.9);
      gfx.drawGlow(x, 5, -108, tele ? 14 : 8, tele ? '#ffffff' : '#ff8a2a', 0.9);
      // огненная корона
      const big = this.phase >= 2 ? 1.6 : 1;
      for (let i = 0; i < 5; i++) {
        const ph = t * 8 + i * 1.4;
        const fx = -8 + i * 4 + Math.sin(ph) * 1.5;
        const hh = (12 + Math.sin(ph * 1.6) * 5) * big;
        x.fillStyle = i % 2 ? 'rgba(255,120,30,0.75)' : 'rgba(255,220,140,0.8)';
        x.beginPath();
        x.moveTo(fx - 4, -122);
        x.quadraticCurveTo(fx - 2, -122 - hh * 0.6, fx + Math.sin(ph * 2) * 2, -122 - hh);
        x.quadraticCurveTo(fx + 2, -122 - hh * 0.6, fx + 4, -122);
        x.fill();
      }
      gfx.drawGlow(x, 0, -128, 30 * big, '#ff8a2a', 0.6);
      // меч светится во 2 фазе
      if (this.phase >= 2) {
        x.save();
        x.translate(10, -78);
        x.rotate(this.swA);
        x.strokeStyle = 'rgba(255,170,60,0.9)';
        x.lineWidth = 3;
        x.beginPath();
        x.moveTo(10, 0);
        x.lineTo(88, 0);
        x.stroke();
        for (let k = 20; k < 92; k += 18) gfx.drawGlow(x, k, 0, 16, '#ff7a1a', 0.5);
        x.restore();
      }
      x.restore();
      x.globalAlpha = 1;
    }
    lights(g) {
      g.addLight(this.cx, this.y + 10, this.phase >= 2 ? 300 : 200, '#ff8a3a', 0.85 * this.fade);
    }
  }

  G.BOSSES = { warden: RootWarden, king: AshKing };
})(window.G);
