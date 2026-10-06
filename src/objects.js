'use strict';
// Объекты уровня: фонари, сундуки, торговец, выход, таблички, горшки, искры, тень, награды.
(function (G) {
  const U = G.U, T = G.T, gfx = G.gfx;

  class Obj {
    constructor(g) {
      this.g = g;
      this.dead = false;
      this.t = Math.random() * 10;
    }
    box() {
      return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
    }
    update(dt) {
      this.t += dt;
    }
    draw() {}
    drawEmissive() {}
    lights() {}
  }

  // ---------- фонарь-чекпоинт ----------
  class Lantern extends Obj {
    constructor(g, tx, ty, idx) {
      super(g);
      this.idx = idx;
      this.x = tx * T + T / 2;
      this.y = (ty + 1) * T;
      this.w = 44;
      this.h = 72;
      this.lit = g.isLanternLit(idx);
      this.flare = 0;
      this.interactive = true;
    }
    get prompt() {
      return this.lit ? 'Отдохнуть у фонаря' : 'Зажечь фонарь';
    }
    interact() {
      if (!this.lit) {
        this.lit = true;
        this.flare = 1;
        this.g.lightLantern(this);
      }
      this.g.restAtLantern(this);
    }
    update(dt) {
      super.update(dt);
      this.flare = Math.max(0, this.flare - dt * 0.8);
    }
    draw(x) {
      const th = this.g.world.theme;
      const iron = th.chapter === 0 ? '#1e1c1a' : '#1a1412';
      x.fillStyle = iron;
      x.beginPath();
      x.moveTo(this.x - 12, this.y);
      x.lineTo(this.x - 6, this.y - 8);
      x.lineTo(this.x + 6, this.y - 8);
      x.lineTo(this.x + 12, this.y);
      x.fill();
      x.fillRect(this.x - 2, this.y - 62, 4, 56);
      x.strokeStyle = iron;
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(this.x, this.y - 60);
      x.quadraticCurveTo(this.x, this.y - 70, this.x + 10, this.y - 68);
      x.stroke();
      // клетка фонаря
      const lx = this.x + 12, ly = this.y - 66;
      const sw = Math.sin(this.t * 1.3) * 0.05;
      x.save();
      x.translate(lx, ly);
      x.rotate(sw);
      x.fillStyle = iron;
      x.fillRect(-1, 0, 2, 4);
      x.beginPath();
      x.moveTo(-8, 6);
      x.lineTo(0, 2);
      x.lineTo(8, 6);
      x.fill();
      x.fillStyle = this.lit ? '#ffd890' : '#2a3440';
      x.fillRect(-6, 6, 12, 15);
      x.fillStyle = iron;
      for (const bx of [-6, -1, 4]) x.fillRect(bx, 6, 2, 15);
      x.fillRect(-7, 20, 14, 3);
      x.restore();
    }
    drawEmissive(x) {
      const lx = this.x + 12, ly = this.y - 52;
      if (this.lit) {
        const fl = 1 + Math.sin(this.t * 11) * 0.06 + Math.sin(this.t * 5.3) * 0.05;
        gfx.drawGlow(x, lx, ly, 70 * fl + this.flare * 120, '#ffb347', 0.55 + this.flare * 0.4);
        gfx.drawGlow(x, lx, ly, 16 * fl, '#fff4d0', 0.9);
        x.fillStyle = '#fff6dc';
        x.beginPath();
        x.ellipse(lx, ly + 1, 2.4, 4.5 * fl, 0, 0, U.TAU);
        x.fill();
      } else {
        gfx.drawGlow(x, lx, ly + 4, 10, '#6fb0ff', 0.4 + Math.sin(this.t * 3) * 0.15);
      }
    }
    lights(g) {
      const lx = this.x + 12, ly = this.y - 52;
      if (this.lit) g.addLight(lx, ly, 340 + Math.sin(this.t * 9) * 10 + this.flare * 200, '#ffcf8a', 1);
      else g.addLight(lx, ly, 90, '#6fb0ff', 0.4);
    }
  }

  // ---------- сундук ----------
  class Chest extends Obj {
    constructor(g, tx, ty, idx, item) {
      super(g);
      this.idx = idx;
      this.item = item;
      this.x = tx * T + T / 2;
      this.y = (ty + 1) * T;
      this.w = 34;
      this.h = 26;
      this.opened = g.isChestOpened(idx);
      this.openT = this.opened ? 1 : 0;
      this.openedAt = -99;
      this.interactive = !this.opened;
    }
    get prompt() {
      return 'Открыть сундук';
    }
    interact() {
      this.open();
    }
    onHit() {
      if (this.opened) return false;
      this.open();
      return true;
    }
    open() {
      if (this.opened) return;
      this.opened = true;
      this.openedAt = this.t;
      this.interactive = false;
      this.g.openChest(this);
    }
    update(dt) {
      super.update(dt);
      if (this.opened && this.openT < 1) this.openT = Math.min(1, this.openT + dt * 3);
    }
    draw(x) {
      const th = this.g.world.theme;
      const wood = th.chapter === 0 ? '#4a3424' : '#3a2620', dark = '#1e140e', band = th.chapter === 0 ? '#8a7a5a' : '#a8884a';
      const bx = this.x - 16, by = this.y - 20;
      x.fillStyle = wood;
      x.fillRect(bx, by, 32, 20);
      x.fillStyle = dark;
      x.fillRect(bx, by + 8, 32, 2);
      x.fillStyle = band;
      x.fillRect(bx + 4, by, 3, 20);
      x.fillRect(bx + 25, by, 3, 20);
      // крышка
      x.save();
      x.translate(bx, by);
      x.rotate(-U.ease.outBack(this.openT) * 1.9);
      x.fillStyle = U.mix(wood, '#000000', 0.1);
      x.beginPath();
      x.moveTo(0, 0);
      x.quadraticCurveTo(16, -12, 32, 0);
      x.closePath();
      x.fill();
      x.fillStyle = band;
      x.fillRect(4, -7, 3, 7);
      x.fillRect(25, -7, 3, 7);
      x.restore();
      if (!this.opened) {
        x.fillStyle = band;
        x.fillRect(this.x - 3, by - 2, 6, 7);
      }
    }
    drawEmissive(x) {
      if (!this.opened) {
        gfx.drawGlow(x, this.x, this.y - 20, 24, '#ffd27a', 0.25 + Math.sin(this.t * 2.5) * 0.1);
      } else {
        const a = Math.max(0, 1 - (this.t - this.openedAt) / 2);
        if (a > 0) gfx.drawGlow(x, this.x, this.y - 24, 60, '#ffd27a', a * 0.8);
      }
    }
    lights(g) {
      if (!this.opened) g.addLight(this.x, this.y - 16, 70, '#ffd27a', 0.4);
    }
  }

  // ---------- торговец ----------
  class Merchant extends Obj {
    constructor(g, tx, ty) {
      super(g);
      this.x = tx * T + T / 2;
      this.y = (ty + 1) * T;
      this.w = 50;
      this.h = 56;
      this.facing = -1;
      this.interactive = true;
    }
    get prompt() {
      return 'Торговать';
    }
    interact() {
      this.g.openShop(this);
    }
    update(dt) {
      super.update(dt);
      const p = this.g.player;
      if (Math.abs(p.cx - this.x) < 200) this.facing = p.cx < this.x ? -1 : 1;
    }
    draw(x) {
      x.save();
      x.translate(this.x, this.y);
      x.scale(this.facing, 1);
      const bob = Math.sin(this.t * 1.6) * 1;
      // рюкзак
      x.fillStyle = '#3a2a1e';
      x.beginPath();
      x.ellipse(-12, -34 + bob, 15, 18, -0.2, 0, U.TAU);
      x.fill();
      x.fillStyle = '#5a4030';
      x.fillRect(-26, -48 + bob, 10, 8);
      x.fillStyle = '#6a5a3a';
      x.beginPath();
      x.arc(-8, -52 + bob, 5, 0, U.TAU);
      x.fill();
      x.strokeStyle = '#8a7a5a';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(-24, -24 + bob);
      x.lineTo(-30, -14 + bob);
      x.stroke();
      // тело
      x.fillStyle = '#2a2430';
      x.beginPath();
      x.moveTo(-6, -40 + bob);
      x.quadraticCurveTo(10, -42 + bob, 12, -20);
      x.lineTo(14, 0);
      x.lineTo(-14, 0);
      x.lineTo(-10, -20);
      x.closePath();
      x.fill();
      x.strokeStyle = '#7a6a8a';
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(-14, -1);
      x.lineTo(14, -1);
      x.stroke();
      // голова-мотылёк
      x.fillStyle = '#d8d0c0';
      x.beginPath();
      x.ellipse(6, -44 + bob, 7, 8, 0.2, 0, U.TAU);
      x.fill();
      x.fillStyle = '#2a2430';
      x.beginPath();
      x.arc(5, -46 + bob, 9, Math.PI * 1.05, Math.PI * 1.95);
      x.fill();
      x.strokeStyle = '#d8d0c0';
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(3, -53 + bob);
      x.quadraticCurveTo(0, -64 + bob, -6, -66 + bob);
      x.moveTo(8, -53 + bob);
      x.quadraticCurveTo(10, -64 + bob, 16, -66 + bob);
      x.stroke();
      // посох с фонарём
      x.strokeStyle = '#4a3828';
      x.lineWidth = 2.5;
      x.beginPath();
      x.moveTo(16, 0);
      x.lineTo(18, -60);
      x.quadraticCurveTo(20, -66, 26, -64);
      x.stroke();
      x.fillStyle = '#ffd890';
      x.fillRect(23, -62, 7, 9);
      x.restore();
    }
    drawEmissive(x) {
      const blink = Math.sin(this.t * 0.9) > 0.97 ? 0 : 1;
      const ex = this.x + this.facing * 8, ey = this.y - 45 + Math.sin(this.t * 1.6);
      if (blink) {
        gfx.drawGlow(x, ex, ey, 5, '#9fe0ff', 0.8);
        gfx.drawGlow(x, ex + this.facing * 3, ey, 5, '#9fe0ff', 0.8);
      }
      const lx = this.x + this.facing * 26, ly = this.y - 57;
      gfx.drawGlow(x, lx, ly, 26 + Math.sin(this.t * 9) * 2, '#ffb347', 0.6);
    }
    lights(g) {
      g.addLight(this.x + this.facing * 26, this.y - 57, 220, '#ffcf8a', 0.85);
    }
  }

  // ---------- выход ----------
  class Exit extends Obj {
    constructor(g, tx, ty) {
      super(g);
      this.x = tx * T + T / 2;
      this.y = (ty + 1) * T;
      this.w = 56;
      this.h = 86;
      this.interactive = true;
    }
    get locked() {
      return this.g.bossAlive();
    }
    get prompt() {
      return this.g.levelIndex === G.LEVELS.length - 1 ? 'Выйти' : 'Продолжить путь';
    }
    interact() {
      if (!this.locked) this.g.exitLevel();
    }
    draw(x) {
      const th = this.g.world.theme;
      const stone = U.mix(th.rockLight, '#4a4a4a', 0.3);
      x.fillStyle = stone;
      x.fillRect(this.x - 30, this.y - 82, 9, 82);
      x.fillRect(this.x + 21, this.y - 82, 9, 82);
      x.beginPath();
      x.moveTo(this.x - 30, this.y - 80);
      x.quadraticCurveTo(this.x, this.y - 112, this.x + 30, this.y - 80);
      x.lineTo(this.x + 21, this.y - 78);
      x.quadraticCurveTo(this.x, this.y - 100, this.x - 21, this.y - 78);
      x.closePath();
      x.fill();
      x.fillStyle = '#05060a';
      x.beginPath();
      x.moveTo(this.x - 21, this.y);
      x.lineTo(this.x - 21, this.y - 78);
      x.quadraticCurveTo(this.x, this.y - 100, this.x + 21, this.y - 78);
      x.lineTo(this.x + 21, this.y);
      x.closePath();
      x.fill();
    }
    drawEmissive(x) {
      const th = this.g.world.theme;
      const a = this.locked ? 0.15 : 0.6;
      x.save();
      x.beginPath();
      x.moveTo(this.x - 21, this.y);
      x.lineTo(this.x - 21, this.y - 78);
      x.quadraticCurveTo(this.x, this.y - 100, this.x + 21, this.y - 78);
      x.lineTo(this.x + 21, this.y);
      x.closePath();
      x.clip();
      for (let i = 0; i < 5; i++) {
        const r = 10 + i * 9 + ((this.t * 14) % 9);
        x.strokeStyle = U.rgba(th.accent, a * (1 - i / 5));
        x.lineWidth = 2;
        x.beginPath();
        x.ellipse(this.x, this.y - 42, r * 0.6, r, 0, 0, U.TAU);
        x.stroke();
      }
      x.restore();
      gfx.drawGlow(x, this.x, this.y - 42, 50, th.accent, a * 0.6);
      for (const s of [-1, 1]) gfx.drawGlow(x, this.x + s * 25, this.y - 60, 6, th.accent, a);
    }
    lights(g) {
      g.addLight(this.x, this.y - 40, 200, this.g.world.theme.accent, this.locked ? 0.2 : 0.6);
    }
  }

  // ---------- табличка ----------
  class Sign extends Obj {
    constructor(g, tx, ty, text) {
      super(g);
      this.x = tx * T + T / 2;
      this.y = (ty + 1) * T;
      this.w = 80;
      this.h = 60;
      this.text = text || '';
    }
    draw(x) {
      const th = this.g.world.theme;
      x.fillStyle = U.mix(th.rockLight, '#3a3a3a', 0.4);
      x.beginPath();
      x.moveTo(this.x - 11, this.y);
      x.lineTo(this.x - 10, this.y - 26);
      x.quadraticCurveTo(this.x, this.y - 34, this.x + 10, this.y - 26);
      x.lineTo(this.x + 11, this.y);
      x.fill();
    }
    drawEmissive(x) {
      const th = this.g.world.theme;
      const near = this.near ? 1 : 0.5;
      gfx.drawGlow(x, this.x, this.y - 16, 16, th.accent, 0.4 * near + Math.sin(this.t * 2) * 0.1);
      x.strokeStyle = U.rgba(th.accent, 0.8 * near);
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(this.x, this.y - 24);
      x.lineTo(this.x, this.y - 8);
      x.moveTo(this.x - 4, this.y - 18);
      x.lineTo(this.x + 4, this.y - 14);
      x.stroke();
    }
  }

  // ---------- горшок ----------
  class Pot extends Obj {
    constructor(g, tx, ty) {
      super(g);
      this.x = tx * T + T / 2;
      this.y = (ty + 1) * T;
      this.w = 22;
      this.h = 26;
      this.v = Math.floor(Math.random() * 3);
    }
    onHit() {
      if (this.dead) return false;
      this.dead = true;
      const g = this.g;
      G.sound.breakPot();
      const ch = g.world.theme.chapter;
      const col = ch === 0 ? '#5a4a3a' : '#6a4a3a';
      g.particles.burst(this.x, this.y - 12, 12, () => ({ x: this.x + U.rand(-8, 8), y: this.y - U.rand(4, 20), vx: U.rand(-160, 160), vy: U.rand(-280, -80), life: U.rand(0.8, 1.4), size: U.rand(2, 4.5), color: col, type: 'shard', grav: 1000, collide: true, rot: U.rand(0, 6), vr: U.rand(-14, 14) }));
      g.dropSparks(this.x, this.y - 14, U.randi(4, 9) * (ch === 0 ? 1 : 3));
      return true;
    }
    draw(x) {
      const ch = this.g.world.theme.chapter;
      const body = ch === 0 ? '#4a3a2c' : '#4a2e24';
      const g = x.createLinearGradient(this.x - 10, 0, this.x + 10, 0);
      g.addColorStop(0, U.shade(body, 0.6));
      g.addColorStop(0.4, U.mix(body, '#ffffff', 0.12));
      g.addColorStop(1, U.shade(body, 0.5));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(this.x - 5, this.y - 24);
      x.lineTo(this.x + 5, this.y - 24);
      x.quadraticCurveTo(this.x + 4, this.y - 20, this.x + 10, this.y - 14);
      x.quadraticCurveTo(this.x + 12, this.y - 2, this.x + 6, this.y);
      x.lineTo(this.x - 6, this.y);
      x.quadraticCurveTo(this.x - 12, this.y - 2, this.x - 10, this.y - 14);
      x.quadraticCurveTo(this.x - 4, this.y - 20, this.x - 5, this.y - 24);
      x.fill();
      x.fillStyle = U.shade(body, 0.4);
      x.fillRect(this.x - 6, this.y - 26, 12, 3);
      if (ch === 0) {
        x.fillStyle = this.g.world.theme.grass[1];
        x.fillRect(this.x - 9, this.y - 13, 7, 2);
      } else {
        x.strokeStyle = '#a8884a';
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(this.x - 9, this.y - 10);
        x.lineTo(this.x + 9, this.y - 10);
        x.stroke();
      }
    }
  }

  // ---------- искры (валюта) ----------
  class Spark extends Obj {
    constructor(g, x, y, value) {
      super(g);
      this.x = x;
      this.y = y;
      this.vx = U.rand(-140, 140);
      this.vy = U.rand(-320, -120);
      this.value = value;
      this.w = this.h = 8;
      this.age = 0;
      this.r = value >= 10 ? 4 : value >= 5 ? 3.2 : 2.4;
    }
    box() {
      return { x: this.x - 4, y: this.y - 4, w: 8, h: 8 };
    }
    update(dt) {
      this.t += dt;
      this.age += dt;
      const g = this.g, p = g.player, w = g.world;
      const d = U.dist(this.x, this.y, p.cx, p.cy);
      if (this.age > 0.35 && d < 150 && !p.dead) {
        const k = 1700 * dt;
        this.vx += ((p.cx - this.x) / (d || 1)) * k;
        this.vy += ((p.cy - this.y) / (d || 1)) * k;
        this.vx *= 0.92;
        this.vy *= 0.92;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (d < 16) {
          this.dead = true;
          g.collectSparks(this.value);
        }
        return;
      }
      this.vy = Math.min(this.vy + 1300 * dt, 700);
      this.vx *= Math.max(0, 1 - 1.5 * dt);
      const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
      if (w.groundAt(this.x, ny + 3) && this.vy > 0) {
        this.vy *= -0.45;
        this.vx *= 0.7;
        if (Math.abs(this.vy) < 40) this.vy = 0;
      } else this.y = ny;
      if (w.solidAt(nx, this.y)) this.vx *= -0.5;
      else this.x = nx;
      if (this.age > 40) this.dead = true;
    }
    drawEmissive(x) {
      const fl = 0.8 + Math.sin(this.t * 10 + this.x) * 0.2;
      gfx.drawGlow(x, this.x, this.y, this.r * 5 * fl, '#ffb347', 0.75);
      x.fillStyle = '#fff4d0';
      x.beginPath();
      x.arc(this.x, this.y, this.r * 0.6, 0, U.TAU);
      x.fill();
    }
  }

  // ---------- тень (потерянные искры) ----------
  class Shade extends Obj {
    constructor(g, x, y, amount) {
      super(g);
      this.x = x;
      this.y = y;
      this.amount = amount;
      this.w = 30;
      this.h = 40;
    }
    box() {
      return { x: this.x - 15, y: this.y - 20, w: 30, h: 40 };
    }
    update(dt) {
      this.t += dt;
      const p = this.g.player;
      if (!p.dead && p.visible && U.overlap(this.box(), { x: p.x, y: p.y, w: p.w, h: p.h })) {
        this.dead = true;
        this.g.recoverShade(this);
      }
      if (Math.random() < 0.4)
        this.g.particles.add({ x: this.x + U.rand(-10, 10), y: this.y + U.rand(-10, 14), vx: U.rand(-10, 10), vy: U.rand(-40, -15), life: 1, size: U.rand(3, 6), size2: 10, color: '#0a0a12', alpha: 0.5, type: 'smoke' });
    }
    draw(x) {
      const by = this.y + Math.sin(this.t * 2) * 4;
      gfx.drawSoft(x, this.x, by, 26, '#05050a', 0.85);
      x.fillStyle = '#07070c';
      x.beginPath();
      x.ellipse(this.x, by, 10, 14, 0, 0, U.TAU);
      x.fill();
    }
    drawEmissive(x) {
      const by = this.y + Math.sin(this.t * 2) * 4;
      gfx.drawGlow(x, this.x, by, 30, '#ffb347', 0.25 + Math.sin(this.t * 3) * 0.1);
      for (const s of [-1, 1]) {
        x.fillStyle = '#ffcf7a';
        x.fillRect(this.x + s * 3 - 1, by - 5, 2, 3);
      }
    }
    lights(g) {
      g.addLight(this.x, this.y, 120, '#ffb347', 0.5);
    }
  }

  // ---------- награда (оружие/броня/умение) ----------
  class ItemDrop extends Obj {
    constructor(g, x, y, item) {
      super(g);
      this.x = x;
      this.y = y;
      this.item = item;
      this.w = 40;
      this.h = 50;
      this.interactive = true;
      this.vy = -200;
      this.baseY = y;
    }
    get prompt() {
      return 'Подобрать';
    }
    box() {
      return { x: this.x - 20, y: this.baseY - 40, w: 40, h: 60 };
    }
    interact() {
      this.dead = true;
      this.g.giveItem(this.item, true);
    }
    drawEmissive(x) {
      const yy = this.baseY - 18 + Math.sin(this.t * 2.5) * 5;
      const col = this.item.type === 'ability' ? '#dfeaff' : '#ffd27a';
      gfx.drawGlow(x, this.x, yy, 46, col, 0.5 + Math.sin(this.t * 4) * 0.1);
      x.save();
      x.translate(this.x, yy);
      x.rotate(this.t * 0.6);
      x.fillStyle = U.rgba(col, 0.5);
      for (let i = 0; i < 4; i++) {
        x.rotate(Math.PI / 2);
        x.beginPath();
        x.moveTo(0, -3);
        x.lineTo(26, 0);
        x.lineTo(0, 3);
        x.fill();
      }
      x.restore();
      gfx.drawGlow(x, this.x, yy, 10, '#ffffff', 0.95);
    }
    lights(g) {
      g.addLight(this.x, this.baseY - 18, 200, '#ffd27a', 0.7);
    }
  }

  // ---------- Великий Фонарь (финал) ----------
  class GreatLantern extends Obj {
    constructor(g, tx, ty) {
      super(g);
      this.x = tx * T + T / 2;
      this.y = (ty + 1) * T;
      this.w = 80;
      this.h = 120;
      this.lit = false;
      this.litT = 0;
    }
    get interactive() {
      return !this.used && !this.lit && !this.g.bossAlive() && this.g.bossDefeatedHere;
    }
    get prompt() {
      return 'Зажечь Великий Фонарь';
    }
    interact() {
      if (this.used || this.lit) return;
      this.used = true;
      this.g.finale(this);
    }
    update(dt) {
      super.update(dt);
      if (this.lit) this.litT += dt;
    }
    draw(x) {
      const iron = '#1a1410';
      x.fillStyle = iron;
      x.beginPath();
      x.moveTo(this.x - 36, this.y);
      x.lineTo(this.x - 20, this.y - 14);
      x.lineTo(this.x + 20, this.y - 14);
      x.lineTo(this.x + 36, this.y);
      x.fill();
      x.fillRect(this.x - 5, this.y - 70, 10, 58);
      x.beginPath();
      x.moveTo(this.x - 26, this.y - 70);
      x.lineTo(this.x + 26, this.y - 70);
      x.lineTo(this.x + 20, this.y - 118);
      x.lineTo(this.x, this.y - 134);
      x.lineTo(this.x - 20, this.y - 118);
      x.closePath();
      x.fill();
      x.fillStyle = this.lit ? '#ffe2a0' : '#3a2a20';
      x.fillRect(this.x - 16, this.y - 112, 32, 38);
      x.fillStyle = iron;
      for (const bx of [-16, -6, 4, 14]) x.fillRect(this.x + bx, this.y - 112, 2.4, 38);
    }
    drawEmissive(x) {
      if (this.lit) {
        const k = Math.min(1, this.litT / 1.5);
        gfx.drawGlow(x, this.x, this.y - 92, 90 + k * 130, '#ffb860', 0.32 + k * 0.2);
        gfx.drawGlow(x, this.x, this.y - 92, 26, '#fff2d0', 0.8);
      } else {
        gfx.drawGlow(x, this.x, this.y - 92, 18, '#ff6a2a', 0.3 + Math.sin(this.t * 2) * 0.15);
      }
    }
    lights(g) {
      if (this.lit) g.addLight(this.x, this.y - 92, 280 + Math.min(1, this.litT / 1.5) * 300, '#ffe0a0', 0.9);
      else g.addLight(this.x, this.y - 92, 90, '#ff6a2a', 0.4);
    }
  }

  G.objects = { Lantern, Chest, Merchant, Exit, Sign, Pot, Spark, Shade, ItemDrop, GreatLantern };
})(window.G);
