'use strict';
// Главный герой — Фонарщик.
(function (G) {
  const U = G.U, T = G.T, gfx = G.gfx;

  // ---------- отрисовка фигуры (локальные координаты: ноги в 0,0, взгляд вправо) ----------
  G.drawLamplighter = function (x, o) {
    const look = o.look, t = o.t || 0, fl = o.flash;
    const C = (c) => (fl ? '#ffffff' : c);
    const cloak = C(look.cloak), trim = C(look.trim), dark = C('#101218');
    const pose = o.pose || 'idle';
    const crouch = o.crouch || 0;
    const breathe = pose === 'idle' || pose === 'icon' ? Math.sin(t * 2.2) * 0.6 : 0;
    const bob = pose === 'run' ? -Math.abs(Math.sin(o.runPhase || 0)) * 1.8 : 0;
    const by = bob + crouch + breathe * 0.5;
    const sY = -27 + by;
    const fwd = o.fwd || 0;
    const fall = U.clamp((o.vy || 0) * 0.006, 0, 4);
    const back = U.clamp(fwd * 0.012, -2, 6);

    // оружие за спиной
    if (o.weapon && o.weaponMode === 'sheath') {
      x.save();
      x.translate(-4, -15 + by);
      x.rotate(-2.3);
      x.scale(0.7, 0.7);
      x.translate(-o.weapon.len * 0.3, 0);
      gfx.drawWeapon(x, o.weapon);
      x.restore();
    }

    // фонарь на поясе
    const la = o.lant || 0;
    const px = -7, py = -17 + by;
    const lx = px + Math.sin(la) * 6, ly = py + Math.cos(la) * 6;
    x.strokeStyle = C('#3a3328');
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(lx, ly);
    x.stroke();
    x.save();
    x.translate(lx, ly);
    x.rotate(-la * 0.6);
    x.fillStyle = C('#2a2620');
    x.fillRect(-3.2, 0, 6.4, 1.6);
    x.fillRect(-2.6, 7.4, 5.2, 1.4);
    x.fillStyle = C('#ffcf7a');
    x.fillRect(-2.4, 1.6, 4.8, 5.8);
    x.fillStyle = C('#2a2620');
    x.fillRect(-0.4, 1.6, 0.8, 5.8);
    x.restore();

    // ноги
    x.fillStyle = dark;
    const leg = (lx0, lift, len = 9) => {
      x.fillRect(lx0 - 1.7, -len - lift + crouch * 0.4, 3.4, len - crouch * 0.4);
      x.beginPath();
      x.ellipse(lx0 + 1, -1.2 - lift, 2.8, 1.5, 0, 0, U.TAU);
      x.fill();
    };
    if (pose === 'run') {
      for (let i = 0; i < 2; i++) {
        const ph = (o.runPhase || 0) + i * Math.PI;
        leg(-1 + Math.sin(ph) * 4.5, Math.max(0, Math.cos(ph)) * 3);
      }
    } else if (pose === 'air') {
      leg(-3, 3 - fall * 0.5, 8);
      leg(3, 1, 9);
    } else if (pose === 'dash') {
      leg(-6, 3, 8);
      leg(-1, 2, 8);
    } else if (pose === 'heal') {
      leg(-3, 0, 6);
      leg(4, 0, 5);
    } else {
      leg(-3, 0);
      leg(3, 0);
    }

    // плащ
    const hemY = -7 + by * 0.5 - fall;
    const g = x.createLinearGradient(0, sY, 0, hemY);
    g.addColorStop(0, fl ? '#ffffff' : U.mix(look.cloak, '#ffffff', 0.12));
    g.addColorStop(0.5, cloak);
    g.addColorStop(1, fl ? '#ffffff' : U.shade(look.cloak, 0.7));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(-6, sY + 1);
    const bx = -11 - back - fall, fx = 10 + fall * 0.5 - back * 0.3;
    x.quadraticCurveTo(-10 - back * 0.5, sY + 10, bx, hemY - fall * 0.8);
    const hem = [];
    const n = 6;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const hx = U.lerp(bx, fx, k);
      const wave = Math.sin(t * 7 + k * 6) * (Math.abs(fwd) > 30 ? 0.9 : 0.3);
      const hy = hemY + (i % 2 ? 2 : 0) + wave - fall * 0.8 * (1 - k);
      hem.push([hx, hy]);
      x.lineTo(hx, hy);
    }
    x.quadraticCurveTo(9, sY + 9, 6, sY + 1);
    x.closePath();
    x.fill();
    x.strokeStyle = trim;
    x.lineWidth = 1.3;
    x.beginPath();
    x.moveTo(bx, hemY - fall * 0.8);
    for (const p of hem) x.lineTo(p[0], p[1]);
    x.stroke();
    if (!fl) {
      x.strokeStyle = 'rgba(0,0,0,0.28)';
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(-2, sY + 4);
      x.quadraticCurveTo(-4 - back * 0.4, sY + 12, -5 - back * 0.6, hemY);
      x.moveTo(3, sY + 5);
      x.quadraticCurveTo(3, sY + 12, 4, hemY);
      x.stroke();
    }

    const ex = look.extra;
    if (ex === 'strap') {
      x.strokeStyle = trim;
      x.lineWidth = 1.6;
      x.beginPath();
      x.moveTo(-6, sY + 2);
      x.lineTo(7, hemY - 5);
      x.stroke();
      x.fillStyle = C('#c9a86a');
      x.fillRect(0, sY + 7.5, 2.6, 2.6);
    } else if (ex === 'pauldron') {
      const pg = x.createLinearGradient(0, sY - 2, 0, sY + 5);
      pg.addColorStop(0, C('#d6dde6'));
      pg.addColorStop(1, C('#5a626c'));
      x.fillStyle = pg;
      x.beginPath();
      x.ellipse(2.5, sY + 2.5, 6, 3.6, -0.15, 0, U.TAU);
      x.fill();
      x.fillStyle = C('#2a2e34');
      x.fillRect(2, sY + 2, 1.2, 1.2);
    } else if (ex === 'thorns') {
      x.fillStyle = trim;
      for (const [tx, ty, a] of [[-6, sY, -2.4], [-8, sY + 5, -2.8], [-2, sY - 2, -2.0], [4, sY + 1, -1.2]]) {
        x.save();
        x.translate(tx, ty);
        x.rotate(a);
        x.beginPath();
        x.moveTo(0, -1.6);
        x.lineTo(6, 0);
        x.lineTo(0, 1.6);
        x.fill();
        x.restore();
      }
    }

    // голова
    const hx = 1.5, hy = -32.5 + by;
    const flop = o.hood || 0;
    const tipLen = ex === 'hood' ? 1.6 : 1;
    x.fillStyle = fl ? '#ffffff' : U.shade(look.cloak, 0.92);
    x.beginPath();
    x.moveTo(hx + 6.2, hy + 6);
    x.arc(hx, hy, 8.6, 0.8, -2.5, true);
    x.lineTo(hx - 9 * tipLen - flop * 3, hy - 7 * tipLen + flop * 6);
    x.lineTo(hx - 7, hy + 6.5);
    x.closePath();
    x.fill();
    // проём капюшона
    x.fillStyle = C('#07080b');
    x.beginPath();
    x.ellipse(hx + 2.6, hy + 0.8, 5.6, 6.6, 0, 0, U.TAU);
    x.fill();
    // маска
    x.fillStyle = C('#e8e2d2');
    x.beginPath();
    x.ellipse(hx + 3.2, hy + 1, 4.4, 5.5, 0.05, 0, U.TAU);
    x.fill();
    if (!fl) {
      x.fillStyle = 'rgba(70,60,50,0.35)';
      x.beginPath();
      x.ellipse(hx + 2.2, hy + 3.2, 3.2, 2.8, 0, 0, Math.PI);
      x.fill();
      x.fillStyle = '#16120e';
      x.beginPath();
      x.ellipse(hx + 1.6, hy + 0.2, 1.05, 1.7, 0.2, 0, U.TAU);
      x.ellipse(hx + 5.1, hy + 0.2, 1.05, 1.7, -0.2, 0, U.TAU);
      x.fill();
      x.strokeStyle = 'rgba(60,50,40,0.6)';
      x.lineWidth = 0.6;
      x.beginPath();
      x.moveTo(hx + 3.6, hy - 4.4);
      x.lineTo(hx + 3.2, hy - 2.2);
      x.lineTo(hx + 3.8, hy - 1);
      x.stroke();
    }
    // украшения головы
    if (ex === 'hat') {
      x.fillStyle = C('#2a2620');
      x.beginPath();
      x.ellipse(hx + 1, hy - 5.5, 12.5, 2.4, -0.05, 0, U.TAU);
      x.fill();
      x.beginPath();
      x.moveTo(hx - 5, hy - 6);
      x.lineTo(hx - 3.5, hy - 13);
      x.lineTo(hx + 5, hy - 13.5);
      x.lineTo(hx + 6, hy - 6);
      x.fill();
      x.fillStyle = trim;
      x.fillRect(hx - 4.6, hy - 8.2, 10.4, 1.5);
    } else if (ex === 'antlers') {
      x.strokeStyle = trim;
      x.lineWidth = 1.5;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(hx - 2, hy - 7);
      x.quadraticCurveTo(hx - 7, hy - 12, hx - 6, hy - 17);
      x.moveTo(hx - 5, hy - 12);
      x.lineTo(hx - 10, hy - 13);
      x.moveTo(hx + 3, hy - 7.5);
      x.quadraticCurveTo(hx + 4, hy - 13, hx + 1, hy - 18);
      x.moveTo(hx + 3, hy - 13);
      x.lineTo(hx + 7, hy - 15);
      x.stroke();
    } else if (ex === 'crescent') {
      x.fillStyle = trim;
      x.beginPath();
      x.arc(hx - 1, hy - 9.5, 3.2, 0.3, Math.PI * 1.7);
      x.arc(hx - 0.2, hy - 10.2, 2.4, Math.PI * 1.7, 0.3, true);
      x.fill();
    } else if (ex === 'crown') {
      x.fillStyle = trim;
      x.beginPath();
      x.moveTo(hx - 5, hy - 6.5);
      x.lineTo(hx - 4.5, hy - 11);
      x.lineTo(hx - 2.2, hy - 8);
      x.lineTo(hx + 0.5, hy - 12.5);
      x.lineTo(hx + 2.6, hy - 8);
      x.lineTo(hx + 5, hy - 11);
      x.lineTo(hx + 5.5, hy - 6.5);
      x.closePath();
      x.fill();
    }

    // оружие в руке
    if (o.weapon && o.weaponMode === 'swing') {
      const hxp = 3 + Math.cos(o.wAngle) * 4, hyp = -20 + by + Math.sin(o.wAngle) * 4;
      x.strokeStyle = cloak;
      x.lineWidth = 3.6;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(1, sY + 4);
      x.lineTo(hxp, hyp);
      x.stroke();
      x.save();
      x.translate(hxp, hyp);
      x.rotate(o.wAngle);
      x.translate(o.wExt || 0, 0);
      if (o.weapon.kind === 'whip') {
        gfx.drawWeapon(x, o.weapon, { extended: true });
        const p = o.wProg || 0;
        const L = o.weapon.reach * U.ease.outCubic(Math.min(1, p * 1.4));
        x.strokeStyle = C(o.weapon.blade);
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(5, 0);
        for (let i = 1; i <= 16; i++) {
          const k = i / 16;
          x.lineTo(5 + L * k, Math.sin(k * 7 - p * 14) * 6 * (1 - p) * k);
        }
        x.stroke();
      } else if (o.weapon.kind === 'dagger') {
        gfx.drawWeapon(x, o.weapon);
        x.translate(-3, 5);
        gfx.drawWeapon(x, o.weapon);
      } else gfx.drawWeapon(x, o.weapon);
      x.restore();
    }

    // шарф для иконки
    if (pose === 'icon') {
      x.strokeStyle = look.scarf;
      x.lineWidth = 3;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(-1, sY + 1);
      x.quadraticCurveTo(-8, sY + 4, -10, sY + 12);
      x.stroke();
    }
  };

  // Светящиеся элементы героя
  G.drawLamplighterGlow = function (x, o) {
    const look = o.look, t = o.t || 0;
    const by = (o.pose === 'run' ? -Math.abs(Math.sin(o.runPhase || 0)) * 1.8 : 0) + (o.crouch || 0);
    const hx = 1.5, hy = -32.5 + by;
    const fl = 0.85 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.05;
    // глаза
    for (const ex of [hx + 1.6, hx + 5.1]) {
      gfx.drawGlow(x, ex, hy + 0.2, 5, '#ffb347', 0.7);
      x.fillStyle = '#fff2c4';
      x.fillRect(ex - 0.5, hy - 0.3, 1, 1.2);
    }
    // фонарь
    const la = o.lant || 0;
    const lx = -7 + Math.sin(la) * 6, ly = -17 + by + Math.cos(la) * 6 + 4.5;
    const lk = 1 - (o.lanternDim || 0) * 0.92;
    gfx.drawGlow(x, lx, ly, 22 * fl, '#ffb04a', 0.55 * lk);
    gfx.drawGlow(x, lx, ly, 7, '#fff0c0', 0.9 * lk);
    if (look.extra === 'crescent') gfx.drawGlow(x, hx - 1, hy - 9.5, 9, look.trim, 0.6);
    if (look.extra === 'crown') gfx.drawGlow(x, hx, hy - 9, 10, '#ffc861', 0.7);
    if (look.extra === 'antlers') {
      gfx.drawGlow(x, hx - 6, hy - 17, 5, look.trim, 0.6);
      gfx.drawGlow(x, hx + 1, hy - 18, 5, look.trim, 0.6);
    }
    if (o.weapon && o.weaponMode === 'swing' && o.weapon.kind !== 'whip') {
      const hxp = 3 + Math.cos(o.wAngle) * 4, hyp = -20 + by + Math.sin(o.wAngle) * 4;
      x.save();
      x.translate(hxp, hyp);
      x.rotate(o.wAngle);
      x.translate(o.wExt || 0, 0);
      gfx.drawWeaponGlow(x, o.weapon, 0.9);
      x.restore();
    }
  };

  // ---------- игрок ----------
  const NO_INPUT = { down: {}, pressed: {} };

  class Player {
    constructor(game) {
      this.g = game;
      this.w = 20;
      this.h = 36;
      this.ghosts = [];
      this.scarf = [];
      this.slash = null;
      this.control = true;
      this.inp = NO_INPUT;
      this.hp = 100;
      this.stamina = 100;
      this.soul = 0;
      this.flasks = 3;
      this.reset(0, 0);
    }

    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get bottom() { return this.y + this.h; }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.vx = this.vy = 0;
      this.facing = 1;
      this.onGround = false;
      this.onOneway = false;
      this.dropT = 0;
      this.coyoteT = this.jumpBuf = this.atkBuf = this.dashBuf = this.healBuf = this.spellBuf = 0;
      this.dashT = this.dashCD = 0;
      this.dashDir = 1;
      this.airDash = false;
      this.canDouble = false;
      this.jumping = false;
      this.atkT = 0;
      this.atkAnim = 99;
      this.atkDur = 0.15;
      this.atkActive = 0;
      this.atkDir = 'side';
      this.atkFlip = false;
      this.hitSet = new Set();
      this.healT = 0;
      this.healDone = false;
      this.castT = 0;
      this.hurtT = 0;
      this.invT = 0;
      this.stDelay = 0;
      this.sx = this.sy = 1;
      this.lean = 0;
      this.runPhase = 0;
      this.lastStep = 0;
      this.t = 0;
      this.hood = this.hoodV = 0;
      this.lant = this.lantV = 0;
      this.prevVx = 0;
      this.dead = false;
      this.deathT = 0;
      this.hazardT = 0;
      this.visible = true;
      this.safe = { x, y };
      this.safeT = 0;
      this.ghostT = 0;
      this.ghosts.length = 0;
      this.slash = null;
      this.pogoLock = 0;
      this.regenAcc = 0;
      this.initScarf();
    }

    initScarf() {
      this.scarf = [];
      const ax = this.x + this.w / 2, ay = this.y + this.h - 26;
      for (let i = 0; i < 7; i++) this.scarf.push({ x: ax - i * 4, y: ay + i, px: ax - i * 4, py: ay + i });
    }

    get weapon() { return G.WEAPONS[this.g.save.weapon]; }
    get armor() { return G.ARMORS[this.g.save.armor]; }

    refill() {
      const st = this.g.pstats;
      this.hp = st.maxHp;
      this.stamina = st.maxSt;
      this.flasks = this.g.save.flasksMax;
    }

    frameInput(inp) {
      this.inp = this.control ? inp : NO_INPUT;
      const p = this.inp.pressed;
      if (p.jump) this.jumpBuf = G.PHYS.buffer;
      if (p.attack) this.atkBuf = 0.14;
      if (p.dash) this.dashBuf = 0.1;
      if (p.heal) this.healBuf = 0.12;
      if (p.spell) this.spellBuf = 0.12;
    }

    update(dt) {
      const P = G.PHYS, g = this.g, st = g.pstats, world = g.world;
      this.t += dt;
      this.updateGhosts(dt);
      if (this.slash) {
        this.slash.t += dt;
        if (this.slash.t > this.slash.dur) this.slash = null;
      }
      if (this.dead) {
        this.deathT += dt;
        this.vx *= Math.max(0, 1 - 6 * dt);
        if (this.deathT < 1.1 && Math.random() < 0.6) {
          g.particles.add({
            x: this.cx + U.rand(-8, 8), y: this.y + U.rand(4, this.h), vx: U.rand(-20, 20), vy: U.rand(-90, -30),
            life: U.rand(0.6, 1.2), size: U.rand(1.5, 3), color: '#ffb347', type: 'glow', add: true, drag: 1,
          });
        }
        return;
      }
      if (this.hazardT > 0) {
        this.hazardT -= dt;
        if (this.hazardT <= 0) this.finishHazard();
        return;
      }
      const inp = this.inp;
      const D = inp.down;
      this.jumpBuf -= dt;
      this.atkBuf -= dt;
      this.dashBuf -= dt;
      this.healBuf -= dt;
      this.spellBuf -= dt;
      this.coyoteT -= dt;
      this.atkT -= dt;
      this.atkAnim += dt;
      this.dashCD -= dt;
      this.castT -= dt;
      this.hurtT -= dt;
      this.invT -= dt;
      this.dropT -= dt;
      this.pogoLock -= dt;

      let move = (D.right ? 1 : 0) - (D.left ? 1 : 0);
      if (this.hurtT > 0) move = 0;

      // выносливость
      if (this.stDelay > 0) this.stDelay -= dt;
      else this.stamina = Math.min(st.maxSt, this.stamina + st.stRegen * dt);
      // регенерация брони
      if (st.regen && this.hp < st.maxHp) {
        this.regenAcc += st.regen * dt;
        if (this.regenAcc >= 1) {
          this.hp = Math.min(st.maxHp, this.hp + Math.floor(this.regenAcc));
          this.regenAcc -= Math.floor(this.regenAcc);
        }
      }

      const busy = this.hurtT > 0 || this.healT > 0;
      // рывок
      if (this.dashBuf > 0 && this.dashCD <= 0 && this.dashT <= 0 && !busy && this.stamina > 0 && (this.onGround || !this.airDash)) {
        this.dashBuf = 0;
        this.dashT = P.dashT;
        this.dashDir = move || this.facing;
        this.facing = this.dashDir;
        if (!this.onGround) this.airDash = true;
        this.useStamina(20);
        this.invT = Math.max(this.invT, P.dashT + 0.04);
        this.jumping = false;
        G.sound.dash();
        this.sx = 1.25;
        this.sy = 0.82;
        for (let i = 0; i < 8; i++)
          g.particles.add({ x: this.cx, y: this.bottom - 4, vx: -this.dashDir * U.rand(40, 160), vy: U.rand(-40, 10), life: 0.4, size: U.rand(3, 6), size2: 8, color: '#8a8f9c', alpha: 0.35, type: 'smoke', drag: 3 });
      }
      // лечение
      if (this.healBuf > 0 && this.healT <= 0 && this.onGround && this.dashT <= 0 && this.hurtT <= 0 && this.atkAnim > 0.12) {
        this.healBuf = 0;
        if (this.flasks > 0 && this.hp < st.maxHp) {
          this.healT = 0.85;
          this.healDone = false;
          G.sound.drink();
        } else G.sound.deny();
      }
      if (this.healT > 0) {
        this.healT -= dt;
        const el = 0.85 - this.healT;
        if (Math.random() < 0.5)
          g.particles.add({ x: this.cx + U.rand(-16, 16), y: this.bottom - U.rand(0, 10), vx: 0, vy: U.rand(-60, -30), life: 0.8, size: U.rand(1.5, 2.5), color: '#ffd27a', type: 'glow', add: true });
        if (!this.healDone && el >= 0.45) {
          this.healDone = true;
          this.flasks--;
          const amount = Math.round(45 + st.maxHp * 0.12);
          this.hp = Math.min(st.maxHp, this.hp + amount);
          G.sound.heal();
          g.onHeal(amount);
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * U.TAU;
            g.particles.add({ x: this.cx + Math.cos(a) * 6, y: this.cy + Math.sin(a) * 6, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120 - 40, life: 0.7, size: 2.5, color: '#ffd27a', type: 'glow', add: true, drag: 3 });
          }
        }
      }
      // заклинания
      if (this.spellBuf > 0 && !busy && this.dashT <= 0 && this.castT <= 0) {
        this.spellBuf = 0;
        if (this.soul >= 33) {
          if (D.up) this.castPillar();
          else this.castBolt();
        } else G.sound.deny();
      }
      // атака
      if (this.atkBuf > 0 && this.atkT <= 0 && !busy && this.dashT <= 0 && this.castT <= 0 && this.stamina > 0) {
        this.atkBuf = 0;
        let dir = 'side';
        if (D.up) dir = 'up';
        else if (D.down && !this.onGround) dir = 'down';
        this.startAttack(dir);
      }

      // движение
      if (this.dashT > 0) {
        this.dashT -= dt;
        this.vx = this.dashDir * P.dashV;
        this.vy = 0;
        this.ghostT -= dt;
        if (this.ghostT <= 0) {
          this.ghostT = 0.028;
          this.ghosts.push({ x: this.cx, y: this.bottom, f: this.facing, t: 0 });
        }
        if (this.dashT <= 0) {
          this.dashCD = P.dashCD * st.dashCD;
          this.vx = this.dashDir * P.run * 0.85;
        }
      } else {
        let speed = P.run * st.speed;
        if (this.healT > 0) speed *= 0.25;
        if (this.castT > 0) speed *= 0.35;
        if (this.atkAnim < this.atkDur && this.weapon.heavy && this.onGround) speed *= 0.5;
        const target = move * speed;
        if (this.hurtT > 0) this.vx = U.approach(this.vx, 0, 700 * dt);
        else {
          const acc = this.onGround ? (move ? P.accG : P.decG) : move ? P.accA : P.decA;
          if (move && Math.sign(this.vx) !== move && this.onGround) this.vx = U.approach(this.vx, target, acc * 1.6 * dt);
          else this.vx = U.approach(this.vx, target, acc * dt);
        }
        if (move && this.atkActive <= 0 && this.healT <= 0) this.facing = move;
        if (this.onGround) {
          this.coyoteT = P.coyote;
          this.airDash = false;
          this.canDouble = g.save.abilities.double;
        }
        if (this.jumpBuf > 0 && this.healT <= 0 && this.hurtT <= 0) {
          if (D.down && this.onOneway && this.onGround) {
            this.dropT = 0.22;
            this.jumpBuf = 0;
            this.onGround = false;
            this.coyoteT = 0;
          } else if (this.coyoteT > 0) this.doJump(false);
          else if (this.canDouble) this.doJump(true);
        }
        if (this.jumping && !D.jump && this.vy < 0) {
          this.vy *= P.jumpCut;
          this.jumping = false;
        }
        if (this.vy >= 0) this.jumping = false;
        let gr = this.vy < 0 ? P.grav : P.gravFall;
        if (this.jumping && Math.abs(this.vy) < 140) gr *= 0.55;
        this.vy = Math.min(this.vy + gr * dt, P.maxFall);
      }

      const wasGround = this.onGround;
      const preVy = this.vy;
      G.moveBody(this, world, dt);
      if (this.onGround && !wasGround) this.landed(preVy);

      // активная фаза удара
      if (this.atkActive > 0) {
        this.atkActive -= dt;
        this.processHits();
      }

      // опасности
      const hb = { x: this.x + 4, y: this.y + 6, w: this.w - 8, h: this.h - 8 };
      if (world.hazardOverlap(hb)) {
        this.hazardHit();
        return;
      }
      if (this.y > world.ph + 80) {
        this.hazardHit();
        return;
      }

      // безопасная позиция
      this.safeT -= dt;
      if (this.safeT <= 0 && this.onGround && !this.onOneway && this.hurtT <= 0 && this.dashT <= 0) {
        this.safeT = 0.15;
        if (world.isSafeStand(this)) this.safe = { x: this.x, y: this.y };
      }

      this.animate(dt);
    }

    useStamina(n) {
      this.stamina -= n;
      if (this.stamina < 0) {
        this.stamina = 0;
        this.stDelay = 1.0;
      } else this.stDelay = 0.55;
    }

    doJump(double) {
      const P = G.PHYS, g = this.g;
      this.jumpBuf = 0;
      this.coyoteT = 0;
      this.jumping = true;
      if (double) {
        this.canDouble = false;
        this.vy = -P.djV;
        G.sound.doubleJump();
        for (let i = 0; i < 14; i++) {
          const a = Math.PI * 0.15 + (i / 14) * Math.PI * 0.7;
          g.particles.add({ x: this.cx, y: this.bottom, vx: Math.cos(a) * 140 * (i % 2 ? 1 : -1), vy: Math.sin(a) * 60, life: 0.45, size: 2.4, color: '#dfeaff', type: 'glow', add: true, drag: 4 });
        }
        g.particles.add({ x: this.cx, y: this.bottom, life: 0.35, size: 4, size2: 30, color: '#dfeaff', type: 'ring', add: true, len: 2 });
      } else {
        this.vy = -P.jumpV;
        G.sound.jump();
        for (let i = 0; i < 6; i++)
          g.particles.add({ x: this.cx + U.rand(-6, 6), y: this.bottom, vx: U.rand(-60, 60), vy: U.rand(-40, -5), life: 0.4, size: U.rand(2, 4), size2: 7, color: '#9aa0aa', alpha: 0.3, type: 'smoke', drag: 3 });
      }
      this.sx = 0.8;
      this.sy = 1.22;
    }

    landed(vy) {
      const f = U.clamp(vy / 900, 0, 1);
      if (f > 0.25) {
        this.sx = 1 + f * 0.35;
        this.sy = 1 - f * 0.3;
        G.sound.land(f);
        for (let i = 0; i < 4 + f * 8; i++)
          this.g.particles.add({ x: this.cx + U.rand(-8, 8), y: this.bottom - 2, vx: U.rand(-90, 90) * f, vy: U.rand(-40, -5), life: 0.45, size: U.rand(2, 4), size2: 8, color: '#9aa0aa', alpha: 0.3, type: 'smoke', drag: 3 });
      }
    }

    startAttack(dir) {
      const w = this.weapon, g = this.g;
      this.atkT = w.rate * (this.stamina <= w.stam ? 1.25 : 1);
      this.atkAnim = 0;
      this.atkDur = Math.min(0.17, w.rate * 0.5);
      this.atkActive = 0.11 + (w.heavy ? 0.04 : 0);
      this.atkDir = dir;
      this.atkFlip = !this.atkFlip;
      this.hitSet.clear();
      this.useStamina(w.stam);
      G.sound.swing(w.heavy ? 1.8 : w.kind === 'dagger' ? 0.7 : 1);
      const thrust = w.kind === 'spear' || w.kind === 'rapier' || w.kind === 'glaive';
      let a0, a1;
      if (dir === 'side') {
        if (this.atkFlip) { a0 = -2.1; a1 = 0.9; } else { a0 = 1.1; a1 = -1.5; }
      } else if (dir === 'up') {
        a0 = 0.5; a1 = -2.7;
      } else {
        a0 = -0.6; a1 = 2.5;
      }
      if (thrust || w.kind === 'whip') {
        const base = dir === 'side' ? 0 : dir === 'up' ? -Math.PI / 2 : Math.PI / 2;
        a0 = base;
        a1 = base;
      }
      this.swingA0 = a0;
      this.swingA1 = a1;
      this.slash = { a0, a1, t: 0, dur: 0.22, dir, thrust, whip: w.kind === 'whip', reach: w.reach, arc: w.arc, color: w.glow, heavy: !!w.heavy, facing: this.facing };
      if (dir === 'side' && this.onGround) this.vx += this.facing * 50;
      if (w.special === 'quake' && dir === 'side' && this.onGround) {
        g.spawnProjectile({
          owner: 'player', type: 'quake', x: this.cx + this.facing * 30, y: this.bottom, vx: this.facing * 480, w: 26, h: 36,
          dmg: w.dmg * g.pstats.dmgMult * 0.55, life: 0.65, delay: 0.08,
        });
      }
    }

    attackBox() {
      const w = this.weapon;
      if (this.atkDir === 'side') {
        const x = this.facing > 0 ? this.cx + 2 : this.cx - 2 - w.reach;
        return { x, y: this.cy - w.arc / 2 - 2, w: w.reach, h: w.arc };
      }
      if (this.atkDir === 'up') return { x: this.cx - w.arc / 2, y: this.y - w.reach + 10, w: w.arc, h: w.reach };
      return { x: this.cx - w.arc / 2, y: this.bottom - 10, w: w.arc, h: w.reach };
    }

    processHits() {
      const g = this.g, box = this.attackBox(), w = this.weapon;
      let hitAny = false;
      for (const e of g.enemies) {
        if (e.dead || this.hitSet.has(e) || e.intangible) continue;
        if (!U.overlap(box, e.hurtbox())) continue;
        this.hitSet.add(e);
        hitAny = this.hitEnemy(e, box) || hitAny;
      }
      if (g.boss && !g.boss.dead && !this.hitSet.has(g.boss) && !g.boss.intangible) {
        for (const hb of g.boss.hurtboxes()) {
          if (U.overlap(box, hb)) {
            this.hitSet.add(g.boss);
            hitAny = this.hitEnemy(g.boss, box) || hitAny;
            break;
          }
        }
      }
      for (const o of g.objects) {
        if (o.onHit && !this.hitSet.has(o) && U.overlap(box, o.box())) {
          this.hitSet.add(o);
          if (o.onHit(this)) {
            hitAny = true;
            if (this.atkDir === 'down') this.pogo();
          }
        }
      }
      for (const p of g.projectiles) {
        if (p.owner === 'enemy' && p.destructible && !p.dead && U.overlap(box, p.box())) {
          p.destroy();
          G.sound.hit(false);
        }
      }
      if (this.atkDir === 'down' && this.pogoLock <= 0 && g.world.spikeOverlap(box)) {
        this.pogo();
        G.sound.clang();
      }
      return hitAny;
    }

    hitEnemy(e, box) {
      const g = this.g, w = this.weapon, st = g.pstats;
      let dmg = w.dmg * st.dmgMult;
      let crit = false;
      if (w.special === 'crit' && Math.random() < 0.25) {
        dmg *= 2.2;
        crit = true;
      }
      const ix = U.clamp(e.cx, box.x, box.x + box.w), iy = U.clamp(e.cy, box.y, box.y + box.h);
      const res = e.hurt(dmg, {
        dir: this.atkDir === 'side' ? this.facing : 0,
        dirY: this.atkDir === 'up' ? -1 : this.atkDir === 'down' ? 1 : 0,
        knock: w.knock, weapon: w, crit, pierce: w.special === 'pierce' || !!w.pierce, heavy: !!w.heavy,
        hx: ix, hy: iy, src: 'melee', fromX: this.cx,
      });
      if (res === 'blocked') {
        this.vx = -this.facing * 280;
        g.hitstop(0.05);
        g.shake(0.15);
        G.sound.clang();
        for (let i = 0; i < 10; i++)
          g.particles.add({ x: ix, y: iy, vx: U.rand(-200, 200), vy: U.rand(-220, 40), life: 0.35, size: 1.5, color: '#ffe0a0', type: 'streak', add: true, grav: 600 });
        if (this.atkDir === 'down') this.pogo();
        return true;
      }
      if (res === false) return false;
      // душа
      const soulGain = 11 * st.soulMult * (w.special === 'soul' ? 2 : 1);
      this.soul = Math.min(99, this.soul + soulGain);
      if (w.special === 'lifesteal') this.hp = Math.min(st.maxHp, this.hp + dmg * 0.15);
      if (w.special === 'chain') this.chainLightning(e, dmg * 0.5);
      // отдача
      if (this.atkDir === 'side') this.vx -= this.facing * (this.onGround ? 90 : 150);
      if (this.atkDir === 'down') this.pogo();
      g.hitstop(w.heavy ? 0.075 : 0.045);
      g.shake(w.heavy ? 0.28 : 0.12);
      g.hitFx(ix, iy, crit ? '#fff3b0' : w.glow, crit || w.heavy);
      G.sound.hit(w.heavy || crit);
      return true;
    }

    chainLightning(from, dmg) {
      const g = this.g;
      const targets = g.enemies.filter((e) => !e.dead && e !== from && U.dist(e.cx, e.cy, from.cx, from.cy) < 180);
      targets.sort((a, b) => U.dist(a.cx, a.cy, from.cx, from.cy) - U.dist(b.cx, b.cy, from.cx, from.cy));
      let prev = from;
      for (const e of targets.slice(0, 2)) {
        g.lightningFx(prev.cx, prev.cy, e.cx, e.cy);
        e.hurt(dmg, { dir: Math.sign(e.cx - prev.cx), knock: 0.4, src: 'chain', hx: e.cx, hy: e.cy });
        prev = e;
      }
      if (targets.length) G.sound.lightning();
    }

    pogo() {
      if (this.pogoLock > 0) return;
      this.pogoLock = 0.1;
      this.vy = -G.PHYS.pogoV;
      this.jumping = false;
      this.airDash = false;
      this.canDouble = this.g.save.abilities.double;
      this.sx = 0.85;
      this.sy = 1.15;
    }

    castBolt() {
      const g = this.g;
      this.soul -= 33;
      this.castT = 0.28;
      const dmg = 38 * (0.5 + 0.5 * g.pstats.dmgMult);
      g.spawnProjectile({ owner: 'player', type: 'bolt', x: this.cx + this.facing * 14, y: this.cy - 4, vx: this.facing * 820, vy: 0, r: 12, dmg, life: 1.0, pierce: true });
      this.vx = -this.facing * 160;
      G.sound.spell();
      g.shake(0.15);
    }

    castPillar() {
      const g = this.g;
      this.soul -= 33;
      this.castT = 0.38;
      const dmg = 46 * (0.5 + 0.5 * g.pstats.dmgMult);
      g.spawnProjectile({ owner: 'player', type: 'pillar', x: this.cx, y: this.bottom, w: 70, h: 200, dmg, life: 0.45 });
      G.sound.spell();
      g.shake(0.25);
    }

    hurt(dmg, srcX, opts = {}) {
      const g = this.g, st = g.pstats;
      if (this.dead || this.invT > 0 || this.dashT > 0 || this.hazardT > 0 || g.cutscene) return false;
      let d = dmg * (1 - st.def / 100);
      if (opts.fire && st.fireRes) d *= 0.5;
      d = Math.max(1, Math.round(d));
      this.hp -= d;
      this.invT = 1.0 * st.iMult;
      this.hurtT = 0.22;
      let dir = srcX !== undefined ? Math.sign(this.cx - srcX) : -this.facing;
      if (!dir) dir = -this.facing;
      this.vx = dir * 300;
      this.vy = -340;
      this.jumping = false;
      if (this.healT > 0 && !this.healDone) this.healT = 0;
      if (st.thorns && opts.source && opts.source.hurt && !opts.source.dead) {
        opts.source.hurt(d * 0.4, { dir: -dir, knock: 0.3, src: 'thorns', hx: opts.source.cx, hy: opts.source.cy });
      }
      g.onPlayerHurt(d);
      G.sound.hurt();
      if (this.hp <= 0) this.die();
      return true;
    }

    hazardHit() {
      const g = this.g;
      if (this.hazardT > 0 || this.dead) return;
      this.hp -= 20;
      g.onPlayerHurt(20, true);
      G.sound.hurt();
      for (let i = 0; i < 16; i++)
        g.particles.add({ x: this.cx, y: this.cy, vx: U.rand(-160, 160), vy: U.rand(-200, 40), life: 0.6, size: U.rand(1.5, 3), color: '#ffb347', type: 'glow', add: true, grav: 400 });
      if (this.hp <= 0) {
        this.hp = 0;
        this.die();
        return;
      }
      this.hazardT = 0.55;
      this.visible = false;
      this.vx = this.vy = 0;
      this.dashT = 0;
      this.healT = 0;
      g.hazardFade();
    }

    finishHazard() {
      this.x = this.safe.x;
      this.y = this.safe.y;
      this.vx = this.vy = 0;
      this.visible = true;
      this.invT = 1.0;
      this.initScarf();
    }

    die() {
      this.hp = 0;
      this.dead = true;
      this.deathT = 0;
      this.vx *= 0.3;
      this.healT = 0;
      this.dashT = 0;
      G.sound.playerDeath();
      this.g.onPlayerDeath();
    }

    animate(dt) {
      const k = U.damp(13, dt);
      this.sx += (1 - this.sx) * k;
      this.sy += (1 - this.sy) * k;
      let leanT = 0;
      if (this.dashT > 0) leanT = 0.3;
      else if (this.onGround && Math.abs(this.vx) > 40) leanT = 0.1 * Math.sign(this.vx) * this.facing;
      else if (!this.onGround) leanT = U.clamp(this.vx * this.facing * 0.0004, -0.08, 0.1);
      if (this.healT > 0) leanT = 0.05;
      this.lean += (leanT - this.lean) * U.damp(12, dt);
      if (this.onGround && Math.abs(this.vx) > 20) {
        const prev = this.runPhase;
        this.runPhase += Math.abs(this.vx) * dt * 0.075;
        if (Math.floor(prev / Math.PI) !== Math.floor(this.runPhase / Math.PI)) {
          G.sound.step();
          if (Math.random() < 0.5)
            this.g.particles.add({ x: this.cx - this.facing * 6, y: this.bottom - 1, vx: -this.vx * 0.1, vy: -10, life: 0.35, size: 2, size2: 5, color: '#8a909a', alpha: 0.22, type: 'smoke' });
        }
      }
      // капюшон и фонарь — пружины
      const hoodT = U.clamp(this.vx * this.facing * 0.004 - this.vy * 0.0015, -0.6, 1);
      this.hoodV += ((hoodT - this.hood) * 120 - this.hoodV * 10) * dt;
      this.hood += this.hoodV * dt;
      const ax = (this.vx - this.prevVx) / Math.max(dt, 1e-4);
      this.prevVx = this.vx;
      this.lantV += (-70 * Math.sin(this.lant) + ax * this.facing * 0.0035) * dt;
      this.lantV *= Math.max(0, 1 - 3 * dt);
      this.lant = U.clamp(this.lant + this.lantV * dt, -1.2, 1.2);
      // шарф (верле)
      const ax0 = this.cx - this.facing * 2, ay0 = this.bottom - 26 * this.sy + (this.healT > 0 ? 4 : 0);
      const pts = this.scarf;
      pts[0].x = ax0;
      pts[0].y = ay0;
      const wind = Math.sin(this.t * 2.3) * 40;
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        const vx = (p.x - p.px) * 0.9, vy = (p.y - p.py) * 0.9;
        p.px = p.x;
        p.py = p.y;
        p.x += vx + (wind - this.facing * 30) * dt * dt * 8;
        p.y += vy + 320 * dt * dt;
      }
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const diff = (d - 4.2) / d;
          b.x -= dx * diff;
          b.y -= dy * diff;
        }
      }
    }

    updateGhosts(dt) {
      for (let i = this.ghosts.length - 1; i >= 0; i--) {
        this.ghosts[i].t += dt;
        if (this.ghosts[i].t > 0.25) this.ghosts.splice(i, 1);
      }
    }

    drawState() {
      const w = this.weapon;
      let pose = 'idle';
      if (this.healT > 0) pose = 'heal';
      else if (this.dashT > 0) pose = 'dash';
      else if (!this.onGround) pose = 'air';
      else if (Math.abs(this.vx) > 20) pose = 'run';
      let weaponMode = 'sheath', wAngle = 0, wExt = 0, wProg = 0;
      const swingEnd = this.atkDur + 0.1;
      if (this.atkAnim < swingEnd) {
        weaponMode = 'swing';
        const p = U.clamp(this.atkAnim / this.atkDur, 0, 1);
        wProg = p;
        const e = U.ease.outCubic(p);
        wAngle = U.lerp(this.swingA0, this.swingA1, e);
        if (this.slash && this.slash.thrust) wExt = Math.sin(Math.min(1, p) * Math.PI) * 14 - 4;
      }
      return {
        look: this.armor.look, t: this.t, pose, runPhase: this.runPhase, vy: this.vy, fwd: this.vx * this.facing,
        hood: this.hood, lant: this.lant, weapon: w, weaponMode, wAngle, wExt, wProg,
        crouch: this.healT > 0 ? 4 : 0,
        lanternDim: this.lanternDim || 0,
      };
    }

    applyTransform(x) {
      x.translate(this.cx, this.bottom);
      x.scale(this.facing, 1);
      x.rotate(this.lean);
      x.scale(this.sx, this.sy);
    }

    draw(x) {
      if (!this.visible) return;
      let alpha = 1;
      if (this.dead) alpha = Math.max(0, 1 - this.deathT / 1.1);
      else if (this.invT > 0 && this.dashT <= 0 && Math.floor(this.invT * 18) % 2 === 0) alpha = 0.45;
      if (alpha <= 0) return;
      x.globalAlpha = alpha;
      // шарф
      const look = this.armor.look;
      const pts = this.scarf;
      x.fillStyle = look.scarf;
      x.beginPath();
      const L = [], R = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let nx = -(b.y - a.y), ny = b.x - a.x;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl;
        ny /= nl;
        const wdt = 2.2 * (1 - i / pts.length) + 0.4;
        L.push([pts[i].x + nx * wdt, pts[i].y + ny * wdt]);
        R.push([pts[i].x - nx * wdt, pts[i].y - ny * wdt]);
      }
      x.moveTo(L[0][0], L[0][1]);
      for (const p of L) x.lineTo(p[0], p[1]);
      for (let i = R.length - 1; i >= 0; i--) x.lineTo(R[i][0], R[i][1]);
      x.closePath();
      x.fill();
      x.save();
      this.applyTransform(x);
      if (this.dead) x.translate(0, Math.min(6, this.deathT * 8));
      const s = this.drawState();
      s.flash = this.hurtT > 0.12;
      G.drawLamplighter(x, s);
      x.restore();
      x.globalAlpha = 1;
    }

    drawEmissive(x) {
      // послеобразы рывка
      for (const gh of this.ghosts) {
        const a = (1 - gh.t / 0.25) * 0.35;
        x.save();
        x.translate(gh.x, gh.y);
        x.scale(gh.f, 1);
        x.globalAlpha = a;
        x.fillStyle = this.armor.look.trim;
        x.beginPath();
        x.ellipse(0, -18, 9, 16, 0, 0, U.TAU);
        x.fill();
        x.restore();
      }
      x.globalAlpha = 1;
      if (!this.visible) return;
      if (this.dead && this.deathT > 1.1) return;
      x.save();
      this.applyTransform(x);
      const s = this.drawState();
      if (this.dead) x.globalAlpha = Math.max(0, 1 - this.deathT / 1.1);
      G.drawLamplighterGlow(x, s);
      x.restore();
      x.globalAlpha = 1;
      if (this.healT > 0) gfx.drawGlow(x, this.cx, this.cy, 40, '#ffcf6a', 0.35 + Math.sin(this.t * 20) * 0.1);
      this.drawSlash(x);
    }

    drawSlash(x) {
      const s = this.slash;
      if (!s) return;
      const p = s.t / s.dur;
      const reveal = U.ease.outCubic(Math.min(1, p * 2.4));
      const fade = p < 0.35 ? 1 : 1 - (p - 0.35) / 0.65;
      if (fade <= 0) return;
      x.save();
      x.translate(this.cx, this.cy - 2);
      x.scale(s.facing, 1);
      x.globalAlpha = fade;
      if (s.thrust || s.whip) {
        const ang = s.dir === 'side' ? 0 : s.dir === 'up' ? -Math.PI / 2 : Math.PI / 2;
        x.rotate(ang);
        const L = s.reach * reveal;
        const wdt = s.whip ? 3 : 7;
        const grd = x.createLinearGradient(0, 0, L, 0);
        grd.addColorStop(0, U.rgba(s.color, 0));
        grd.addColorStop(0.7, U.rgba(s.color, 0.8));
        grd.addColorStop(1, 'rgba(255,255,255,0.95)');
        x.fillStyle = grd;
        x.beginPath();
        x.moveTo(6, 0);
        x.lineTo(L * 0.6, -wdt);
        x.lineTo(L + 6, 0);
        x.lineTo(L * 0.6, wdt);
        x.closePath();
        x.fill();
      } else {
        // дуга рисуется только перед героем — там же, где бьёт удар
        let sa0 = s.a0, sa1 = s.a1;
        if (s.dir === 'side') {
          sa0 = U.clamp(sa0, -1.35, 1.1);
          sa1 = U.clamp(sa1, -1.35, 1.1);
        }
        const a0 = sa0, a1 = U.lerp(sa0, sa1, reveal);
        const R = s.reach * 0.95 + 4;
        const thick = s.arc * 0.42 + (s.heavy ? 8 : 0);
        const N = 18;
        const outer = [], inner = [];
        for (let i = 0; i <= N; i++) {
          const k = i / N;
          const a = U.lerp(a0, a1, k);
          const th = Math.sin(Math.PI * Math.min(1, k * 1.05)) * thick * (0.35 + 0.65 * k);
          outer.push([Math.cos(a) * R, Math.sin(a) * R]);
          inner.push([Math.cos(a) * (R - th), Math.sin(a) * (R - th)]);
        }
        x.fillStyle = U.rgba(s.color, 0.55);
        x.beginPath();
        x.moveTo(outer[0][0], outer[0][1]);
        for (const pt of outer) x.lineTo(pt[0], pt[1]);
        for (let i = inner.length - 1; i >= 0; i--) x.lineTo(inner[i][0], inner[i][1]);
        x.closePath();
        x.fill();
        x.strokeStyle = 'rgba(255,255,255,0.9)';
        x.lineWidth = 2;
        x.beginPath();
        for (let i = Math.floor(N * 0.25); i <= N; i++) {
          const pt = outer[i];
          if (i === Math.floor(N * 0.25)) x.moveTo(pt[0], pt[1]);
          else x.lineTo(pt[0], pt[1]);
        }
        x.stroke();
      }
      x.restore();
      x.globalAlpha = 1;
    }

    lights(g) {
      if (!this.visible || (this.dead && this.deathT > 1.2)) return;
      const fl = 0.9 + Math.sin(this.t * 13) * 0.05 + Math.sin(this.t * 7.3) * 0.05;
      const a = this.dead ? Math.max(0, 1 - this.deathT) : 1;
      g.addLight(this.cx - this.facing * 6, this.cy, 230 * fl * (1 - (this.lanternDim || 0) * 0.6), '#ffd9a0', 0.95 * a);
      if (this.healT > 0) g.addLight(this.cx, this.cy, 160, '#ffcf6a', 0.6);
      if (this.slash) g.addLight(this.cx + this.facing * 30, this.cy, 120, this.slash.color, 0.35);
    }
  }

  G.Player = Player;
})(window.G);
