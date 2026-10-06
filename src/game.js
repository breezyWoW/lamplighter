'use strict';
// Ядро игры: цикл, камера, освещение, рендер, события, сохранения.
(function (G) {
  const U = G.U, T = G.T, gfx = G.gfx;
  const VW = G.VW, VH = G.VH;
  const SAVE_KEY = 'lastLamplighter.save.v1';
  const SET_KEY = 'lastLamplighter.settings.v1';

  G.store = {
    get(k) {
      try {
        const v = localStorage.getItem(k);
        return v ? JSON.parse(v) : null;
      } catch (e) {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
        return true;
      } catch (e) {
        return false;
      }
    },
    del(k) {
      try {
        localStorage.removeItem(k);
      } catch (e) {
        /* хранилище недоступно */
      }
    },
  };

  G.newSave = (ng = 0, keep) => {
    const s = {
      v: 1, level: 0, weapon: 'rusty', armor: 'rags', weapons: ['rusty'], armors: ['rags'],
      abilities: { double: false }, flasksMax: 3, stats: { vig: 0, end: 0, str: 0 }, sparks: 0,
      lit: {}, chests: {}, lantern: null, shade: null, bosses: {}, ng, deaths: 0, kills: 0, time: 0, seen: {},
    };
    if (keep) {
      for (const k of ['weapon', 'armor', 'weapons', 'armors', 'abilities', 'flasksMax', 'stats', 'sparks', 'deaths', 'kills', 'time']) s[k] = JSON.parse(JSON.stringify(keep[k]));
      s.completed = keep.completed || 0;
    }
    return s;
  };

  class Game {
    constructor() {
      this.stage = document.getElementById('stage');
      this.view = document.getElementById('view');
      this.scene = document.createElement('canvas');
      this.ctx = this.scene.getContext('2d', { alpha: false });
      this.lightC = gfx.mkCanvas(480, 270);
      this.lctx = this.lightC.getContext('2d');
      this.post = new G.Post(this.view);
      if (!this.post.ok) {
        // запасной вариант без WebGL
        this.scene.id = 'view';
        this.scene.className = this.view.className;
        this.view.replaceWith(this.scene);
        this.view = this.scene;
      }
      G.input.bindMouse(this.stage);
      this.settings = Object.assign({ music: 0.55, sfx: 0.8, shake: true, quality: 2 }, G.store.get(SET_KEY) || {});
      if (this.settings.keys) G.input.setBindings(this.settings.keys);
      this.particles = new G.Particles();
      this.enemies = [];
      this.projectiles = [];
      this.objects = [];
      this.effects = [];
      this.lightsArr = [];
      this.boss = null;
      this.cam = { x: 0, y: 0 };
      this.zoom = 1.25;
      this.camLook = 0;
      this.lookY = 0;
      this.lookHold = 0;
      this.trauma = 0;
      this.hitstopT = 0;
      this.slowT = 0;
      this.slowScale = 1;
      this.flash = 0;
      this.hurtPulse = 0;
      this.caPulse = 0;
      this.desat = 0;
      this.time = 0;
      this.mode = 'boot';
      this.cutscene = false;
      this.pickupChain = 0;
      this.pickupT = 0;
      this.timers = [];
      this.save = G.store.get(SAVE_KEY);
      if (this.save && this.save.v !== 1) this.save = null;
      this.hasSave = !!this.save;
      if (!this.save) this.save = G.newSave();
      this.computeStats();
      this.player = new G.Player(this);
      this.ui = new G.UI(this);
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this.last = performance.now();
      this.loadLevel(Math.min(this.save.level, G.LEVELS.length - 1), 'start', true);
      this.mode = 'title';
      this.ui.showTitle();
      requestAnimationFrame((t) => this.frame(t));
    }

    get viewW() {
      return VW / this.zoom;
    }
    get viewH() {
      return VH / this.zoom;
    }

    get ng() {
      const n = this.save.ng || 0;
      return { hp: 1 + 0.6 * n, dmg: 1 + 0.4 * n };
    }

    computeStats() {
      const s = this.save, a = G.ARMORS[s.armor], st = s.stats;
      this.pstats = {
        maxHp: 100 + st.vig * 12 + a.hp,
        maxSt: 100 + st.end * 10 + a.stam,
        dmgMult: 1 + st.str * 0.08,
        def: a.def,
        speed: 1 + a.speed,
        stRegen: 55 + st.end * 2,
        regen: a.special === 'regen' ? 1 : 0,
        iMult: a.special === 'iframes' ? 1.5 : 1,
        fireRes: a.special === 'fireres',
        soulMult: a.special === 'fireres' ? 1.3 : 1,
        thorns: a.special === 'thorns',
        dashCD: a.special === 'dash' ? 0.6 : 1,
        level: 1 + st.vig + st.end + st.str,
      };
      if (this.player) {
        this.player.hp = Math.min(this.player.hp, this.pstats.maxHp);
        this.player.stamina = Math.min(this.player.stamina, this.pstats.maxSt);
      }
    }

    persist() {
      G.store.set(SAVE_KEY, this.save);
      this.hasSave = true;
    }
    saveSettings() {
      G.store.set(SET_KEY, this.settings);
      G.sound.setVolumes(this.settings.music, this.settings.sfx);
      this.post.quality = this.settings.quality;
      this.resize();
    }

    resize() {
      const ww = window.innerWidth, wh = window.innerHeight;
      let w = ww, h = (ww * 9) / 16;
      if (h > wh) {
        h = wh;
        w = (wh * 16) / 9;
      }
      w = Math.floor(w);
      h = Math.floor(h);
      this.stage.style.width = w + 'px';
      this.stage.style.height = h + 'px';
      this.stage.style.fontSize = (h / 540) * 16 + 'px';
      const dpr = window.devicePixelRatio || 1;
      const cap = [1, 1.5, 2][this.settings.quality] || 2;
      let S = U.clamp((h * dpr) / 540, 1, cap);
      S = Math.round(S * 4) / 4;
      if (S !== this.S) {
        this.S = S;
        this.scene.width = Math.round(VW * S);
        this.scene.height = Math.round(VH * S);
        if (this.post.ok) {
          this.view.width = this.scene.width;
          this.view.height = this.scene.height;
          this.post.resize(this.view.width, this.view.height);
        }
        this.ctx = this.scene.getContext('2d', { alpha: false });
        if (this.world) this.buildBackdrop();
      }
      this.post.quality = this.settings.quality;
      this.ui.layout && this.ui.layout();
    }

    // ---------- уровни ----------
    loadLevel(index, spawn, quiet) {
      this.timers = this.timers.filter((tm) => tm.keep);
      const def = G.LEVELS[index];
      def.index = index;
      this.levelIndex = index;
      // во второй главе двойной прыжок обязателен — гарантируем его
      if (def.chapter >= 1) this.save.abilities.double = true;
      this.save.maxLevel = Math.max(this.save.maxLevel || 0, index);
      this.def = def;
      this.world = new G.World(def);
      this.theme = this.world.theme;
      this.buildBackdrop();
      this.enemies = [];
      this.projectiles = [];
      this.objects = [];
      this.effects = [];
      this.boss = null;
      this.bossFight = false;
      this.cutscene = false;
      this.particles.clear();
      this.enemySpawns = [];
      this.bossSpawn = null;
      this.lanterns = [];
      let start = null;
      let li = 0, ci = 0, si = 0;
      const marks = this.world.markers.slice().sort((a, b) => a.tx - b.tx || a.ty - b.ty);
      const O = G.objects;
      for (const m of marks) {
        const { ch, tx, ty } = m;
        if (ch === 'P') start = { tx, ty };
        else if (ch === 'L') {
          const l = new O.Lantern(this, tx, ty, li++);
          this.objects.push(l);
          this.lanterns.push(l);
        } else if (ch === 'C') {
          this.objects.push(new O.Chest(this, tx, ty, ci, (def.chests || [])[ci]));
          ci++;
        } else if (ch === 'M') this.objects.push(new O.Merchant(this, tx, ty));
        else if (ch === 'E') this.objects.push(new O.Exit(this, tx, ty));
        else if (ch === 'S') this.objects.push(new O.Sign(this, tx, ty, (def.signs || [])[si++]));
        else if (ch === 'p') this.objects.push(new O.Pot(this, tx, ty));
        else if (ch === 'Q') this.objects.push((this.greatLantern = new O.GreatLantern(this, tx, ty)));
        else if (ch === 'B') this.bossSpawn = { x: tx * T + T / 2, y: (ty + 1) * T, tx, ty };
        else if (G.ENEMY_LETTERS[ch]) this.enemySpawns.push({ type: G.ENEMY_LETTERS[ch], tx, ty });
      }
      this.startPos = start || { tx: 2, ty: 2 };
      this.setupArena();
      this.bossDefeatedHere = !!(def.boss && this.save.bosses[def.boss]);
      this.world.gateClosed = false;
      this.world.gateOpen = 1;
      this.spawnEnemies();
      // точка появления
      let px = this.startPos.tx * T + T / 2, py = (this.startPos.ty + 1) * T;
      if (spawn === 'lantern' && this.save.lantern && this.save.lantern.level === index) {
        const l = this.lanterns[this.save.lantern.idx];
        if (l) {
          px = l.x - 26;
          py = l.y;
        }
      }
      this.player.reset(px - this.player.w / 2, py - this.player.h);
      this.player.refill();
      this.player.soul = Math.min(this.player.soul, 99);
      if (this.save.shade && this.save.shade.level === index) this.objects.push(new O.Shade(this, this.save.shade.x, this.save.shade.y, this.save.shade.amount));
      this.updateCamera(0, true);
      if (!quiet) G.music && G.music.play(this.theme.music);
      this.motesAcc = 0;
      // заранее рассыпать атмосферные частицы
      for (let i = 0; i < 40; i++) this.spawnMote(true);
    }

    setupArena() {
      this.arena = null;
      if (!this.def.boss || !this.bossSpawn) return;
      const gates = this.world.gates;
      const bx = this.bossSpawn.tx;
      let left = null, right = null;
      for (const gt of gates) {
        if (gt.x < bx && (!left || gt.x > left.x)) left = gt;
        if (gt.x > bx && (!right || gt.x < right.x)) right = gt;
      }
      if (!left || !right) return;
      let top = this.bossSpawn.ty;
      while (top > 0 && !this.world.solid(bx, top - 1)) top--;
      this.arena = {
        x0: (left.x + 1) * T, x1: right.x * T, floor: this.bossSpawn.y, top: top * T,
        trigger: (left.x + 4) * T, leftGate: left, rightGate: right,
      };
    }

    spawnEnemies() {
      this.enemies = this.enemySpawns.map((s) => G.makeEnemy(this, s.type, s.tx, s.ty));
    }

    buildBackdrop() {
      const bs = Math.min(this.S || 1, 1.5);
      this.bg = gfx.makeBackground(this.theme, bs);
      this.fore = gfx.makeForeground(this.theme, bs);
      this.mist = gfx.makeMist(this.theme.fog, this.theme.seed);
      this.skyGrad = null;
      this.ambGrad = null;
    }

    // ---------- цикл ----------
    // отложенное действие по игровым кадрам (не зависит от setTimeout)
    later(sec, fn) {
      this.timers.push({ t: sec, fn });
    }

    frame(ts) {
      let dt = (ts - this.last) / 1000;
      this.last = ts;
      if (!(dt > 0)) dt = 1 / 60;
      dt = Math.min(dt, 0.05);
      this.update(dt);
      this.render(dt);
      requestAnimationFrame((t) => this.frame(t));
    }

    update(dt) {
      const inp = G.input;
      inp.beginFrame();
      this.ui.frame(dt);
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const tm = this.timers[i];
        tm.t -= dt;
        if (tm.t <= 0) {
          this.timers.splice(i, 1);
          tm.fn();
        }
      }
      if (this.mode === 'play' && !this.cutscene && !this.player.dead) {
        if (inp.pressed.pause) {
          inp.consume();
          this.ui.openPause();
        } else if (inp.pressed.inventory) {
          inp.consume();
          this.ui.openInventory();
        }
      }
      if (this.mode === 'cinema' || (this.mode === 'ending' && this.cinema)) {
        this.cinema.update(dt);
        this.realT = (this.realT || 0) + dt;
        this.flash = Math.max(0, this.flash - dt * 1.5);
        this.trauma = Math.max(0, this.trauma - dt * 1.6);
      } else if (this.mode === 'play' || this.mode === 'dead' || this.mode === 'title' || this.mode === 'transition' || this.mode === 'ending') this.step(dt);
      else this.ui.updateHud();
    }

    step(dt) {
      let scale = 1;
      if (this.slowT > 0) {
        this.slowT -= dt;
        scale = this.slowScale;
      }
      let gdt = dt * scale;
      if (this.hitstopT > 0) {
        this.hitstopT -= dt;
        gdt = 0;
      }
      this.time += gdt;
      this.realT = (this.realT || 0) + dt;
      const playing = this.mode === 'play';
      if (playing && !this.cutscene) this.save.time += dt;
      if (playing) {
        this.player.control = !this.cutscene;
        this.player.frameInput(G.input);
        this.handleInteraction();
      }
      const n = Math.ceil(gdt / (1 / 120) - 1e-6);
      const sdt = n > 0 ? gdt / n : 0;
      for (let i = 0; i < n; i++) this.tick(sdt);
      // эффекты
      for (let i = this.effects.length - 1; i >= 0; i--) {
        const e = this.effects[i];
        e.t += gdt;
        if (e.t > e.life) this.effects.splice(i, 1);
      }
      this.updateCamera(dt, false);
      this.trauma = Math.max(0, this.trauma - dt * 1.6);
      this.flash = Math.max(0, this.flash - dt * 2.2);
      this.hurtPulse = Math.max(0, this.hurtPulse - dt * 2);
      this.caPulse = Math.max(0, this.caPulse - dt * 0.02);
      if (this.mode !== 'dead') this.desat = Math.max(0, this.desat - dt);
      this.pickupT -= dt;
      if (this.pickupT <= 0) this.pickupChain = 0;
      // ворота
      const gt = this.world.gateClosed ? 0 : 1;
      this.world.gateOpen = U.approach(this.world.gateOpen, gt, dt * (gt ? 0.8 : 4));
      // атмосфера
      this.motesAcc += dt * (this.settings.quality === 0 ? 6 : 14);
      while (this.motesAcc > 1) {
        this.motesAcc -= 1;
        this.spawnMote(false);
      }
      this.ui.updateHud();
    }

    tick(dt) {
      if (this.mode !== 'title') {
        const p = this.player;
        p.update(dt);
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e.dead) e.update(dt);
          if (e.dead) this.enemies.splice(i, 1);
        }
        if (this.boss && !this.boss.dead) this.boss.update(dt);
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const pr = this.projectiles[i];
          pr.update(dt);
          if (pr.dead) this.projectiles.splice(i, 1);
        }
        this.checkBossTrigger();
      }
      for (let i = this.objects.length - 1; i >= 0; i--) {
        const o = this.objects[i];
        o.update(dt);
        if (o.dead) this.objects.splice(i, 1);
      }
      this.particles.update(dt, this.world);
    }

    handleInteraction() {
      const p = this.player;
      let target = null;
      let sign = null;
      if (!p.dead && p.visible && !this.cutscene) {
        const pb = { x: p.x, y: p.y, w: p.w, h: p.h };
        for (const o of this.objects) {
          if (o instanceof G.objects.Sign) {
            o.near = U.overlap(pb, o.box());
            if (o.near) sign = o;
            continue;
          }
          if (o.interactive && U.overlap(pb, o.box())) {
            if (o instanceof G.objects.Exit && o.locked) continue;
            target = o;
            break;
          }
        }
      }
      this.interactTarget = target;
      this.ui.setPrompt(target ? { text: target.prompt, x: target.x, y: target.y - (target.h || 40) - 18 } : null);
      this.ui.setSign(sign ? { text: sign.text, x: sign.x, y: sign.y - 70 } : null);
      const pr = G.input.pressed;
      if (target && (pr.up || pr.interact) && p.onGround && p.atkAnim > 0.1) {
        G.input.consume();
        p.atkBuf = 0;
        target.interact();
      }
    }

    // ---------- камера ----------
    updateCamera(dt, snap) {
      const p = this.player, w = this.world;
      let lx = this.camLook;
      if (Math.abs(p.vx) > 40) lx = U.approach(lx, p.facing * 70, 260 * dt);
      this.camLook = lx;
      const D = G.input.down;
      const idle = p.onGround && Math.abs(p.vx) < 10 && this.mode === 'play' && !this.cutscene;
      if (idle && (D.up || D.down) && !(D.up && D.down)) this.lookHold += dt;
      else this.lookHold = 0;
      const lyT = this.lookHold > 0.45 ? (D.up ? -130 : 130) : 0;
      this.lookY = U.approach(this.lookY, lyT, 500 * dt);
      const zt = this.bossFight ? 1 : this.mode === 'title' ? 1.12 : 1.25;
      this.zoom = snap ? zt : U.approach(this.zoom, zt, dt * 0.35);
      const vw = this.viewW, vh = this.viewH;
      let tx = p.cx - vw / 2 + lx, ty = p.cy - vh * 0.56 + this.lookY;
      let x0 = 0, x1 = w.pw - vw, y0 = 0, y1 = w.ph - vh;
      if (this.mode === 'title') {
        tx = p.cx - vw * 0.3 + Math.sin(this.time * 0.06) * 200;
        ty = p.cy - vh * 0.62;
      }
      if (this.bossFight && this.arena) {
        const a = this.arena;
        x0 = a.x0 - T;
        x1 = a.x1 + T - vw;
        if (x1 < x0) x0 = x1 = (a.x0 + a.x1) / 2 - vw / 2;
        ty = a.floor - vh + 3 * T;
      }
      tx = U.clamp(tx, x0, Math.max(x0, x1));
      ty = U.clamp(ty, y0, Math.max(y0, y1));
      if (snap) {
        this.cam.x = tx;
        this.cam.y = ty;
        return;
      }
      this.cam.x += (tx - this.cam.x) * U.damp(this.bossFight ? 4 : 6, dt);
      this.cam.y += (ty - this.cam.y) * U.damp(p.vy > 500 ? 10 : 5, dt);
    }

    // ---------- эффекты и события ----------
    shake(a) {
      this.trauma = Math.min(1, this.trauma + a);
    }
    hitstop(t) {
      this.hitstopT = Math.max(this.hitstopT, t);
    }
    slowmo(scale, t) {
      this.slowScale = scale;
      this.slowT = t;
    }
    addLight(x, y, r, color, a) {
      this.lightsArr.push(x, y, r, color, a);
    }
    spawnProjectile(o) {
      const p = new G.Projectile(this, o);
      this.projectiles.push(p);
      return p;
    }
    splash(x, y, dir, color, n) {
      for (let i = 0; i < n; i++) {
        const a = (dir ? (dir > 0 ? 0 : Math.PI) : -Math.PI / 2) + U.rand(-0.9, 0.9);
        const sp = U.rand(120, 380);
        this.particles.add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: U.rand(0.35, 0.8), size: U.rand(1.5, 3.2), size2: 0.6, color, type: 'dot', grav: 900, drag: 1.5, collide: true });
      }
      for (let i = 0; i < 4; i++) this.particles.add({ x, y, vx: U.rand(-60, 60), vy: U.rand(-60, 30), life: 0.4, size: 2.5, color, type: 'glow', add: true, drag: 3 });
    }
    hitFx(x, y, color, big) {
      this.particles.add({ x, y, life: big ? 0.16 : 0.12, size: big ? 26 : 18, size2: 4, color: '#ffffff', type: 'star', add: true, rot: U.rand(0, 1) });
      this.particles.add({ x, y, life: 0.25, size: 6, size2: big ? 46 : 30, color, type: 'ring', add: true, len: 3 });
      for (let i = 0; i < (big ? 10 : 6); i++) {
        const a = U.rand(0, U.TAU), sp = U.rand(200, 520);
        this.particles.add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: U.rand(0.12, 0.3), size: U.rand(1.2, 2.2), color, type: 'streak', add: true, drag: 6, len: 1.4 });
      }
    }
    bleedFx(e) {
      G.sound.hit(true);
      this.hitFx(e.cx, e.cy, '#ff4a6a', true);
      this.splash(e.cx, e.cy, 0, '#c02a40', 18);
      this.effects.push({ type: 'text', x: e.cx, y: e.y - 10, text: 'Кровотечение', t: 0, life: 0.9, color: '#ff7a8a' });
    }
    lightningFx(x0, y0, x1, y1) {
      const pts = [[x0, y0]];
      const n = 7;
      for (let i = 1; i < n; i++) {
        const k = i / n;
        pts.push([U.lerp(x0, x1, k) + U.rand(-10, 10), U.lerp(y0, y1, k) + U.rand(-10, 10)]);
      }
      pts.push([x1, y1]);
      this.effects.push({ type: 'bolt', pts, t: 0, life: 0.18 });
    }
    roarFx(x, y) {
      for (let i = 0; i < 3; i++) this.particles.add({ x, y, life: 0.8 + i * 0.2, size: 20, size2: 260 + i * 60, color: '#ffffff', type: 'ring', add: true, len: 4, alpha: 0.5 });
      this.caPulse = 0.012;
    }
    dust(x, y, n) {
      for (let i = 0; i < n; i++) this.particles.add({ x: x + U.rand(-30, 30), y: y - 4, vx: U.rand(-160, 160), vy: U.rand(-90, -10), life: U.rand(0.5, 0.9), size: U.rand(4, 8), size2: 16, color: '#7a7066', alpha: 0.35, type: 'smoke', drag: 2.5 });
    }
    warnFx(x, y, delay) {
      this.effects.push({ type: 'warn', x, y, t: 0, life: delay + 0.1 });
      for (let i = 0; i < 6; i++) this.particles.add({ x: x + U.rand(-8, 8), y: y + U.rand(0, 6), vx: U.rand(-10, 10), vy: U.rand(30, 90), life: delay + 0.2, size: 1.5, color: '#9a8a7a', type: 'dot', grav: 200 });
    }
    explosion(x, y, r, dmgPlayer, dmgEnemies, source) {
      G.sound.explosion(r > 100);
      this.shake(0.6);
      this.flash = Math.max(this.flash, 0.15);
      this.particles.add({ x, y, life: 0.35, size: 10, size2: r * 1.3, color: '#ffd27a', type: 'ring', add: true, len: 6 });
      this.effects.push({ type: 'boom', x, y, r, t: 0, life: 0.4 });
      for (let i = 0; i < 26; i++) {
        const a = U.rand(0, U.TAU), sp = U.rand(80, 420);
        this.particles.add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: U.rand(0.3, 0.8), size: U.rand(2, 4), color: U.pick(['#ffb347', '#ff7a1a', '#fff0c0']), type: 'glow', add: true, drag: 3, grav: 200 });
        this.particles.add({ x, y, vx: Math.cos(a) * sp * 0.4, vy: Math.sin(a) * sp * 0.4, life: U.rand(0.6, 1.2), size: U.rand(6, 12), size2: 22, color: '#2a2220', alpha: 0.45, type: 'smoke', drag: 2 });
      }
      const p = this.player;
      if (dmgPlayer > 0 && U.dist(x, y, p.cx, p.cy) < r) p.hurt(dmgPlayer, x, { fire: true });
      if (dmgEnemies > 0) {
        for (const e of this.enemies) if (e !== source && !e.dead && U.dist(x, y, e.cx, e.cy) < r) e.hurt(dmgEnemies, { dir: Math.sign(e.cx - x), knock: 1, src: 'boom', hx: e.cx, hy: e.cy });
        if (this.boss && source && U.dist(x, y, this.boss.cx, this.boss.cy) < r + 40) this.boss.hurt(dmgEnemies, { dir: 0, src: 'boom' });
      }
    }

    onHeal(amount) {
      this.ui.healed(amount);
    }
    onPlayerHurt(d, hazard) {
      this.shake(hazard ? 0.35 : 0.45);
      this.hitstop(0.08);
      this.hurtPulse = 1;
      this.caPulse = 0.008;
      const p = this.player;
      for (let i = 0; i < 10; i++) this.particles.add({ x: p.cx, y: p.cy, vx: U.rand(-200, 200), vy: U.rand(-250, 50), life: 0.5, size: U.rand(1.5, 3), color: '#1a1a22', type: 'dot', grav: 800 });
      this.hitFx(p.cx, p.cy, '#ff5a5a', false);
      this.ui.playerHurt();
    }
    hazardFade() {
      this.ui.blink(0.25, 0.3);
    }
    onPlayerDeath() {
      this.mode = 'dead';
      this.deathT = 0;
      this.slowmo(0.35, 1.0);
      this.desat = 1;
      this.save.deaths++;
      const p = this.player;
      const amount = this.save.sparks;
      if (amount > 0) {
        let sx = p.cx, sy = p.cy - 10;
        const w = this.world;
        if (w.hazardOverlap({ x: p.x - 4, y: p.y - 4, w: p.w + 8, h: p.h + 8 }) || p.y > w.ph - T || (this.bossFight && this.arena)) {
          sx = p.safe.x + p.w / 2;
          sy = p.safe.y + p.h / 2 - 10;
        }
        this.save.shade = { level: this.levelIndex, x: sx, y: sy, amount };
        this.save.sparks = 0;
      } else this.save.shade = null;
      this.persist();
      this.ui.hideBoss();
      this.later(0.9, () => this.ui.showDeath());
      this.later(3.6, () => this.respawn());
    }
    respawn() {
      this.ui.fadeTo(1, 0.5, () => {
        this.ui.hideDeath();
        this.loadLevel(this.levelIndex, 'lantern', true);
        G.music && G.music.play(this.theme.music);
        this.mode = 'play';
        this.desat = 0;
        this.ui.fadeTo(0, 0.8);
      });
    }
    onEnemyKilled(e, info) {
      this.save.kills++;
      const ngB = 1 + (this.save.ng || 0) * 0.5;
      this.dropSparks(e.cx, e.cy, Math.round(e.sparks * ngB));
      if (!info.silent) {
        G.sound.kill();
        this.shake(0.22);
        this.hitstop(0.05);
        for (let i = 0; i < 18; i++) {
          const a = U.rand(0, U.TAU), sp = U.rand(60, 300);
          this.particles.add({ x: e.cx, y: e.cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: U.rand(0.5, 1), size: U.rand(2, 4), color: e.blood, type: 'glow', add: true, drag: 2.5 });
        }
        for (let i = 0; i < 8; i++) this.particles.add({ x: e.cx + U.rand(-10, 10), y: e.cy + U.rand(-10, 10), vx: U.rand(-40, 40), vy: U.rand(-60, -10), life: U.rand(0.8, 1.4), size: U.rand(6, 12), size2: 20, color: '#0c0c12', alpha: 0.5, type: 'smoke', drag: 2 });
        this.splash(e.cx, e.cy, 0, e.blood, 14);
        this.particles.add({ x: e.cx, y: e.cy, life: 0.4, size: 8, size2: 70, color: e.blood, type: 'ring', add: true, len: 3 });
      }
    }
    dropSparks(x, y, amount) {
      let left = amount;
      let n = 0;
      while (left > 0 && n < 16) {
        const v = left >= 30 ? 10 : left >= 10 ? 5 : 1;
        const take = n === 15 ? left : v;
        this.objects.push(new G.objects.Spark(this, x, y, take));
        left -= take;
        n++;
      }
    }
    collectSparks(v) {
      this.save.sparks += v;
      this.pickupChain++;
      this.pickupT = 0.6;
      G.sound.pickup(this.pickupChain);
      this.ui.sparksGained(v);
    }
    recoverShade(s) {
      this.save.sparks += s.amount;
      this.save.shade = null;
      this.persist();
      G.sound.shadeGet();
      this.flash = 0.2;
      for (let i = 0; i < 30; i++) {
        const a = U.rand(0, U.TAU);
        this.particles.add({ x: s.x, y: s.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, life: 0.8, size: 3, color: '#ffb347', type: 'glow', add: true, drag: 3 });
      }
      this.ui.toast({ title: 'Искры возвращены', text: '+' + s.amount + ' ' + U.plural(s.amount, ['искра', 'искры', 'искр']), icon: gfx.miscIcon('sparks') });
    }
    key(idx) {
      return this.levelIndex + ':' + idx;
    }
    isLanternLit(idx) {
      return !!this.save.lit[this.key(idx)];
    }
    lightLantern(l) {
      this.save.lit[this.key(l.idx)] = true;
      G.sound.checkpoint();
      this.flash = 0.25;
      for (let i = 0; i < 40; i++) {
        const a = U.rand(0, U.TAU), sp = U.rand(60, 260);
        this.particles.add({ x: l.x + 12, y: l.y - 52, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: U.rand(0.6, 1.3), size: U.rand(2, 3.5), color: '#ffcf6a', type: 'glow', add: true, drag: 2.5 });
      }
    }
    restAtLantern(l) {
      const p = this.player;
      p.refill();
      p.vx = 0;
      this.spawnEnemies();
      this.projectiles = [];
      this.save.lantern = { level: this.levelIndex, idx: l.idx };
      this.persist();
      G.sound.lanternRest();
      this.ui.openLantern(l);
    }
    isChestOpened(idx) {
      return !!this.save.chests[this.key(idx)];
    }
    openChest(c) {
      this.save.chests[this.key(c.idx)] = true;
      G.sound.chest();
      this.flash = 0.12;
      for (let i = 0; i < 24; i++)
        this.particles.add({ x: c.x + U.rand(-10, 10), y: c.y - 20, vx: U.rand(-80, 80), vy: U.rand(-260, -80), life: U.rand(0.7, 1.3), size: U.rand(2, 3), color: '#ffd27a', type: 'glow', add: true, drag: 1.5 });
      this.later(0.35, () => this.giveItem(c.item, true));
    }
    // item: 'w:id' | 'a:id' | 'flask' | 'double' | 'sparks:N'
    giveItem(item, announce) {
      if (!item) return;
      const s = this.save;
      let toast = null;
      if (item.startsWith('w:')) {
        const id = item.slice(2);
        if (!s.weapons.includes(id)) s.weapons.push(id);
        const w = G.WEAPONS[id];
        toast = { title: 'Новое оружие', text: w.name, sub: w.specialText || G.input.fmt('Нажмите {inventory}, чтобы надеть'), icon: gfx.weaponIcon(id) };
      } else if (item.startsWith('a:')) {
        const id = item.slice(2);
        if (!s.armors.includes(id)) s.armors.push(id);
        const a = G.ARMORS[id];
        toast = { title: 'Новая броня', text: a.name, sub: a.specialText || G.input.fmt('Нажмите {inventory}, чтобы надеть'), icon: gfx.armorIcon(id) };
      } else if (item === 'flask') {
        s.flasksMax++;
        this.player.flasks++;
        toast = { title: 'Осколок склянки', text: 'Фляг света: ' + s.flasksMax, sub: 'На одну флягу лечения больше', icon: gfx.miscIcon('flask') };
      } else if (item === 'double') {
        s.abilities.double = true;
        toast = { title: 'Крылья мотылька', text: 'Двойной прыжок', sub: G.input.fmt('Нажмите {jump} в воздухе'), icon: gfx.miscIcon('wings') };
      } else if (item.startsWith('sparks:')) {
        const n = parseInt(item.slice(7), 10);
        this.dropSparks(this.player.cx, this.player.y - 10, n);
        toast = { title: 'Найдены искры', text: '+' + n, icon: gfx.miscIcon('sparks') };
      }
      this.persist();
      if (announce && toast) {
        G.sound.itemGet();
        this.ui.toast(toast);
      }
    }
    openShop() {
      this.ui.openShop(this.def.shop || []);
    }
    bossAlive() {
      return !!(this.def.boss && !this.bossDefeatedHere);
    }
    checkBossTrigger() {
      if (!this.arena || this.bossFight || this.bossDefeatedHere || this.player.dead) return;
      const p = this.player;
      if (p.cx > this.arena.trigger && p.y > this.arena.top - T) this.startBossFight();
    }
    startBossFight() {
      this.bossFight = true;
      this.world.gateClosed = true;
      G.sound.door();
      this.shake(0.4);
      const B = G.BOSSES[this.def.boss];
      this.boss = new B(this, this.bossSpawn.x, this.bossSpawn.y, this.arena);
      this.cutscene = true;
      this.player.vx = 0;
      G.music && G.music.play(this.def.boss === 'warden' ? 'boss1' : 'boss2');
      this.ui.bossIntro(this.boss);
      const boss = this.boss;
      this.later(2.7, () => {
        if (this.boss === boss && !this.player.dead) {
          this.cutscene = false;
          this.ui.showBoss(this.boss);
        }
      });
    }
    onBossDying(b) {
      this.slowmo(0.3, 2.2);
      this.flash = 0.6;
      this.shake(1);
      G.sound.bossDeath();
      G.music && G.music.play(null);
      this.ui.hideBoss();
      this.projectiles = [];
      this.cutscene = true;
    }
    onBossDead(b) {
      this.save.bosses[this.def.boss] = true;
      if (this.def.boss === 'king') this.save.unlockedAll = true;
      this.bossDefeatedHere = true;
      this.bossFight = false;
      this.cutscene = false;
      this.world.gateClosed = false;
      this.flash = 1;
      this.shake(1);
      G.sound.explosion(true);
      for (let i = 0; i < 80; i++) {
        const a = U.rand(0, U.TAU), sp = U.rand(80, 600);
        this.particles.add({ x: b.cx, y: b.cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: U.rand(0.8, 2), size: U.rand(2, 5), color: b.blood, type: 'glow', add: true, drag: 1.8 });
      }
      this.dropSparks(b.cx, b.cy, this.def.boss === 'warden' ? 600 : 1500);
      const drops = this.def.drops || [];
      drops.forEach((it, i) => {
        const dx = U.clamp(b.cx + (i - (drops.length - 1) / 2) * 70, this.arena.x0 + 40, this.arena.x1 - 40);
        this.objects.push(new G.objects.ItemDrop(this, dx, this.arena.floor, it));
      });
      if (this.def.boss === 'warden' && !this.save.abilities.double) this.later(2.6, () => this.giveItem('double', true));
      this.persist();
      this.ui.banner('ВЕЛИКИЙ ВРАГ ПОВЕРЖЕН', 'gold');
      this.later(3, () => G.music && G.music.play(this.theme.music));
      this.boss = null;
    }
    finale(gl) {
      this.cutscene = true;
      this.save.completed = (this.save.completed || 0) + 1;
      this.persist();
      this.ui.showHud(false);
      this.ui.setPrompt(null);
      this.ui.setSign(null);
      this.ui.areaEl.hidden = true;
      this.projectiles = [];
      this.cinema = new G.Cinema(this, gl, 0);
      this.mode = 'cinema';
    }
    // Кат-сцена закончилась или пропущена: поздравление поверх последнего кадра
    onCinemaDone() {
      this.mode = 'ending';
      this.ui.showEnding();
    }
    // Повтор финала с экрана поздравления (без сцены в тронном зале)
    replayCinema() {
      this.ui.closeAll();
      this.cinema = new G.Cinema(this, this.greatLantern || null, 1);
      this.mode = 'cinema';
    }
    // Какие уровни открыты для выбора. Учитывает и старые сохранения:
    // прохождение, Новую игру+, побеждённых боссов и найденные в поздних уровнях вещи.
    unlockInfo() {
      const s = this.save, last = G.LEVELS.length - 1;
      const all = !!(s.unlockedAll || s.completed || (s.ng || 0) > 0 || (s.bosses && s.bosses.king));
      if (all && !s.unlockedAll) s.unlockedAll = true;
      let max = Math.max(s.maxLevel || 0, s.level || 0);
      const found = {
        daggers: 0, whip: 1, spear: 1, leather: 1, frost: 2, chain: 2, scythe: 3, wanderer: 3, moon: 3,
        ember: 4, rootmaul: 5, warden: 5, thunder: 5, void: 6, thorn: 6, ash: 6, sunlance: 7, crusher: 8, royal: 8,
      };
      for (const id of (s.weapons || []).concat(s.armors || [])) if (found[id] !== undefined) max = Math.max(max, found[id]);
      if (s.bosses && s.bosses.warden) max = Math.max(max, 5);
      return { all, max: all ? last : Math.min(max, last) };
    }
    // Перейти на выбранный уровень, сохранив снаряжение и прокачку.
    // withBoss: на уровне с боссом — сразиться снова или считать его побеждённым.
    goToLevel(idx, withBoss) {
      const s = this.save, def = G.LEVELS[idx];
      this.unlockInfo();
      s.level = idx;
      s.lantern = null;
      if (def.boss) {
        if (withBoss) delete s.bosses[def.boss];
        else {
          s.bosses[def.boss] = true;
          s.lit[idx + ':1'] = true;
          s.lantern = { level: idx, idx: 1 };
        }
      }
      if (idx > 4) {
        s.abilities.double = true;
        s.bosses.warden = true;
      }
      this.persist();
      this.computeStats();
      this.ui.closeAll();
      this.ui.cineShow(false);
      if (this.ui.titleEl) {
        this.ui.titleEl.remove();
        this.ui.titleEl = null;
      }
      this.startGame(false);
    }

    // Вернуться к Трону Пепла после победы над Королём, сохранив снаряжение и прокачку
    restoreThrone() {
      const s = this.save, idx = G.LEVELS.length - 1;
      if (!s.completed && s.ng > 0) s.ng -= 1;
      s.level = idx;
      s.bosses.warden = true;
      s.bosses.king = true;
      s.abilities.double = true;
      for (let i = 0; i < 2; i++) s.lit[idx + ':' + i] = true;
      s.chests[idx + ':0'] = true;
      s.lantern = { level: idx, idx: 1 };
      s.shade = null;
      this.persist();
      this.computeStats();
      this.startGame(false);
    }
    exitLevel() {
      if (this.mode !== 'play') return;
      const next = this.levelIndex + 1;
      if (next >= G.LEVELS.length) return;
      this.mode = 'transition';
      this.player.control = false;
      G.sound.door();
      this.save.level = next;
      this.save.lantern = null;
      this.persist();
      this.ui.fadeTo(1, 0.7, () => {
        this.loadLevel(next, 'start');
        this.mode = 'play';
        this.ui.fadeTo(0, 0.9);
        this.ui.areaTitle(this.def);
      });
    }

    // Начать игру (из меню)
    startGame(fresh, ngPlus) {
      this.cinema = null;
      G.sound.init();
      G.sound.setVolumes(this.settings.music, this.settings.sfx);
      if (fresh) {
        const old = this.save;
        this.save = ngPlus ? G.newSave((old.ng || 0) + 1, old) : G.newSave();
        this.persist();
      }
      this.computeStats();
      this.mode = 'transition';
      this.ui.fadeTo(1, 0.6, () => {
        const idx = Math.min(this.save.level, G.LEVELS.length - 1);
        const spawn = this.save.lantern && this.save.lantern.level === idx ? 'lantern' : 'start';
        this.loadLevel(idx, spawn);
        this.mode = 'play';
        this.ui.showHud(true);
        this.ui.fadeTo(0, 1);
        this.ui.areaTitle(this.def);
      });
    }
    toTitle() {
      this.ui.fadeTo(1, 0.5, () => {
        this.cinema = null;
        this.ui.cineShow(false);
        this.loadLevel(Math.min(this.save.level, G.LEVELS.length - 1), 'start');
        this.mode = 'title';
        this.ui.showHud(false);
        this.ui.showTitle();
        G.music && G.music.play('title');
        this.ui.fadeTo(0, 0.8);
      });
    }

    // ---------- атмосфера ----------
    spawnMote(anywhere) {
      const th = this.theme, c = this.cam;
      const VW = this.viewW, VH = this.viewH;
      const x = c.x + U.rand(-60, VW + 60);
      let y = anywhere || th.motes === 'embers' || th.motes === 'spores' ? c.y + U.rand(-20, VH + 20) : null;
      if (this.world.solidAt(x, y !== null ? y : c.y + VH * 0.5)) {
        if (y === null) return;
        y = c.y - 10;
        if (this.world.solidAt(x, y)) return;
      }
      switch (th.motes) {
        case 'firefly':
          if (Math.random() < 0.35) this.particles.add({ x, y: y !== null ? y : c.y + U.rand(0, VH), vx: U.rand(-15, 15), vy: U.rand(-12, 6), life: U.rand(3, 6), size: U.rand(1.2, 2.2), color: th.tip, type: 'glow', add: true, wobble: 30, fadeIn: 0.8, air: true });
          else if (Math.random() < 0.2) this.particles.add({ x, y: y !== null ? y : c.y - 10, vx: U.rand(10, 40), vy: U.rand(20, 45), life: 8, size: U.rand(2, 3.5), color: th.grass[1], type: 'leaf', wobble: 60, vr: U.rand(-2, 2), alpha: 0.8, air: true });
          else this.particles.add({ x, y: y !== null ? y : c.y + U.rand(0, VH), vx: U.rand(-6, 6), vy: U.rand(-8, 8), life: U.rand(3, 5), size: U.rand(0.6, 1.2), color: th.fog, type: 'dot', alpha: 0.5, fadeIn: 1, wobble: 10, air: true });
          break;
        case 'spores':
          this.particles.add({ x, y, vx: U.rand(-8, 8), vy: U.rand(-30, -10), life: U.rand(5, 9), size: U.rand(1, 2.2), color: Math.random() < 0.5 ? th.accent : th.tip, type: 'glow', add: true, wobble: 20, fadeIn: 1, alpha: 0.7, air: true });
          break;
        case 'rain':
          for (let i = 0; i < 2; i++) this.particles.add({ x: x + U.rand(-100, 100), y: y !== null ? y : c.y - 20, vx: -90, vy: U.rand(700, 900), life: 1.1, size: 1, color: '#9fc8e8', type: 'streak', alpha: 0.35, len: 1.2, air: true });
          if (Math.random() < 0.3) this.particles.add({ x, y: y !== null ? y : c.y + U.rand(0, VH), vx: U.rand(-6, 6), vy: U.rand(-8, 8), life: U.rand(3, 5), size: U.rand(1.2, 2), color: th.tip, type: 'glow', add: true, wobble: 20, fadeIn: 0.8, air: true });
          break;
        case 'embers':
          this.particles.add({ x, y, vx: U.rand(-20, 20), vy: U.rand(-60, -25), life: U.rand(4, 7), size: U.rand(1, 2.2), color: Math.random() < 0.6 ? '#ff8a3a' : '#ffd27a', type: 'glow', add: true, wobble: 40, fadeIn: 1, air: true });
          if (Math.random() < 0.3) this.particles.add({ x, y: y !== null ? y : c.y - 10, vx: U.rand(-10, 20), vy: U.rand(15, 35), life: 10, size: U.rand(1, 2), color: '#6a5a58', type: 'dot', wobble: 25, alpha: 0.7, air: true });
          break;
        case 'ash':
          this.particles.add({ x, y: y !== null ? y : c.y - 10, vx: U.rand(10, 40), vy: U.rand(20, 45), life: 12, size: U.rand(1, 2.4), color: '#a8a0a0', type: 'dot', wobble: 40, alpha: 0.7, air: true });
          if (Math.random() < 0.25) this.particles.add({ x, y: y !== null ? y : c.y + U.rand(0, VH), vx: U.rand(-20, 20), vy: U.rand(-60, -25), life: U.rand(4, 7), size: U.rand(1, 2), color: '#ff8a3a', type: 'glow', add: true, wobble: 40, fadeIn: 1, air: true });
          break;
      }
    }

    // ---------- рендер ----------
    render(dt) {
      const ctx = this.ctx, S = this.S, th = this.theme, w = this.world;
      ctx.setTransform(S, 0, 0, S, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const cine = (this.mode === 'cinema' || this.mode === 'ending') && this.cinema ? this.cinema : null;
      if (cine && cine.painted()) {
        cine.renderPaint(ctx);
        const cf = cine.fx();
        const fx = { time: this.realT || 0, bloom: 0.55, thresh: 0.62, ca: 0.0012, grain: 0.05, sat: cf.sat, flash: Math.min(1, this.flash), hurt: 0, vig: 1.1, desat: 0, tint: cf.tint };
        if (this.post.ok) this.post.render(this.scene, fx);
        else this.fallbackPost(ctx, fx);
        return;
      }
      let sx = 0, sy = 0;
      if (this.settings.shake && this.trauma > 0) {
        const k = this.trauma * this.trauma * 14;
        sx = U.noise1(this.realT * 30, 1) * k;
        sy = U.noise1(this.realT * 30, 7) * k;
      }
      const Z = this.zoom, SZ = S * Z;
      const camX = Math.round((this.cam.x + sx) * SZ) / SZ, camY = Math.round((this.cam.y + sy) * SZ) / SZ;
      const view = { x: camX, y: camY, w: this.viewW, h: this.viewH };
      const t = this.time;
      // небо
      if (!this.skyGrad) {
        const g = ctx.createLinearGradient(0, 0, 0, VH);
        g.addColorStop(0, th.sky[0]);
        g.addColorStop(0.6, th.sky[1]);
        g.addColorStop(1, th.sky[2]);
        this.skyGrad = g;
      }
      ctx.fillStyle = this.skyGrad;
      ctx.fillRect(0, 0, VW, VH);
      // лучи
      this.drawRays(ctx, camX, t, 0);
      // слои фона
      const maxY = Math.max(0, w.ph - this.viewH);
      for (let i = 0; i < this.bg.length; i++) {
        const L = this.bg[i];
        let ox = -((camX * L.par) % L.W);
        if (ox > 0) ox -= L.W;
        ox = Math.round(ox * S) / S;
        const y = Math.round((VH - L.H + (maxY - camY) * L.par * 0.55) * S) / S;
        for (let xx = ox; xx < VW; xx += L.W) ctx.drawImage(L.canvas, xx, y, L.W, L.H);
        if (i === 1) this.drawMist(ctx, camX, camY, t, 0.25, 0.5);
      }
      this.drawMist(ctx, camX, camY, t, 0.55, 0.65);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.bg.length; i++) {
        const L = this.bg[i];
        if (!L.glow) continue;
        let ox = -((camX * L.par) % L.W);
        if (ox > 0) ox -= L.W;
        ox = Math.round(ox * S) / S;
        const y = Math.round((VH - L.H + (maxY - camY) * L.par * 0.55) * S) / S;
        for (let xx = ox; xx < VW; xx += L.W) ctx.drawImage(L.glow, xx, y, L.W, L.H);
      }
      ctx.restore();
      ctx.save();
      ctx.setTransform(SZ, 0, 0, SZ, 0, 0);
      ctx.translate(-camX, -camY);
      w.drawBackProps(ctx, view, t);
      w.drawTerrain(ctx, view);
      w.drawFeatures(ctx, view, t);
      w.drawProps(ctx, view, t);
      for (const o of this.objects) if (!(o instanceof G.objects.Spark)) o.draw(ctx);
      for (const e of this.enemies) if (this.inView(e, view)) e.draw(ctx);
      if (this.boss) this.boss.draw(ctx);
      if (this.mode !== 'title') this.player.draw(ctx);
      for (const p of this.projectiles) p.draw(ctx);
      this.particles.draw(ctx, false, view);
      w.drawFront(ctx, view, t, this.mode === 'title' ? null : this.player);
      ctx.restore();
      // освещение
      this.drawLighting(ctx, view, t);
      // свечение
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.drawRays(ctx, camX, t, 1);
      ctx.setTransform(SZ, 0, 0, SZ, 0, 0);
      ctx.translate(-camX, -camY);
      w.drawEmissive(ctx, view, t);
      for (const o of this.objects) o.drawEmissive(ctx);
      for (const e of this.enemies) if (this.inView(e, view)) e.drawEmissive(ctx);
      if (this.boss) this.boss.drawEmissive(ctx);
      for (const p of this.projectiles) p.drawEmissive(ctx);
      if (this.mode !== 'title') this.player.drawEmissive(ctx);
      this.particles.draw(ctx, true, view);
      this.drawEffects(ctx);
      ctx.restore();
      // передний план
      const F = this.fore;
      if (F) {
        let ox = -((camX * 1.25) % F.W);
        if (ox > 0) ox -= F.W;
        ctx.globalAlpha = 0.92;
        for (let xx = ox; xx < VW; xx += F.W) ctx.drawImage(F.canvas, xx, 0, F.W, F.H);
        ctx.globalAlpha = 1;
      }
      // постобработка
      const fx = {
        time: this.realT || 0, bloom: 0.9, thresh: 0.5, ca: 0.0011 + this.caPulse, grain: this.settings.quality === 0 ? 0.02 : 0.045,
        sat: th.sat, flash: Math.min(1, this.flash), hurt: this.hurtPulse * 0.6, vig: 1.05, desat: this.desat * 0.85, tint: th.grade,
      };
      if (cine) {
        cine.overlay(ctx);
        Object.assign(fx, cine.fx());
      }
      if (this.post.ok) this.post.render(this.scene, fx);
      else this.fallbackPost(ctx, fx);
    }

    inView(e, v) {
      return e.x + e.w > v.x - 100 && e.x < v.x + v.w + 100 && e.y + e.h > v.y - 100 && e.y < v.y + v.h + 100;
    }

    drawRays(ctx, camX, t, pass) {
      const th = this.theme;
      if (th.bg === 'cave') return;
      const ray = gfx.ray();
      const n = 4;
      ctx.save();
      if (pass === 1) ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const base = ((i * 420 + th.seed * 37) % 1600) - camX * 0.3;
        const xx = ((base % 1600) + 1600) % 1600 - 300;
        const a = (0.05 + Math.sin(t * 0.3 + i * 2) * 0.025) * (pass === 1 ? 0.35 : 1);
        ctx.globalAlpha = a;
        ctx.save();
        ctx.translate(xx, -40);
        ctx.rotate(-0.35);
        ctx.drawImage(ray, 0, 0, 90 + i * 30, 760);
        ctx.restore();
      }
      ctx.restore();
    }

    drawMist(ctx, camX, camY, t, par, alpha) {
      const m = this.mist;
      if (!m) return;
      const W = m.width;
      let ox = -((camX * par + t * 12) % W);
      if (ox > 0) ox -= W;
      const maxY = Math.max(0, this.world.ph - this.viewH);
      const y = VH - 190 + (maxY - camY) * par * 0.5;
      ctx.globalAlpha = alpha;
      for (let xx = ox; xx < VW; xx += W) ctx.drawImage(m, xx, y, W, m.height * 1.3);
      ctx.globalAlpha = 1;
    }

    drawLighting(ctx, view, t) {
      const L = this.lctx, th = this.theme;
      this.lightsArr.length = 0;
      if (this.mode !== 'title') this.player.lights(this);
      for (const o of this.objects) o.lights(this);
      for (const e of this.enemies) if (this.inView(e, view)) e.lights(this);
      if (this.boss) this.boss.lights(this);
      for (const p of this.projectiles) p.lights(this);
      this.world.lights(this, view, t);
      for (const e of this.effects) if (e.type === 'boom') this.addLight(e.x, e.y, e.r * 3 * (1 - e.t / e.life), '#ffb347', 1);
      L.globalCompositeOperation = 'source-over';
      if (!this.ambGrad) {
        const g = L.createLinearGradient(0, 0, 0, 270);
        g.addColorStop(0, U.mix(th.ambTop, '#ffffff', 0.42));
        g.addColorStop(1, U.mix(th.ambBot, '#ffffff', 0.34));
        this.ambGrad = g;
      }
      L.fillStyle = this.ambGrad;
      L.fillRect(0, 0, 480, 270);
      L.globalCompositeOperation = 'lighter';
      if (this.mode === 'title') L.drawImage(gfx.light('#9aa8b0'), -120, -160, 720, 560);
      const A = this.lightsArr, k = 0.5 * this.zoom;
      for (let i = 0; i < A.length; i += 5) {
        const x = (A[i] - view.x) * k, y = (A[i + 1] - view.y) * k, r = A[i + 2] * k, a = A[i + 4];
        if (x + r < 0 || x - r > 480 || y + r < 0 || y - r > 270 || a <= 0) continue;
        L.globalAlpha = Math.min(1, a);
        L.drawImage(gfx.light(A[i + 3]), x - r, y - r, r * 2, r * 2);
      }
      L.globalAlpha = 1;
      if (this.flash > 0) {
        L.fillStyle = U.rgba('#ffffff', Math.min(1, this.flash));
        L.fillRect(0, 0, 480, 270);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(this.lightC, 0, 0, VW, VH);
      ctx.restore();
    }

    drawEffects(ctx) {
      for (const e of this.effects) {
        const k = e.t / e.life;
        if (e.type === 'bolt') {
          ctx.strokeStyle = U.rgba('#cfe6ff', 1 - k);
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          e.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
          ctx.stroke();
          for (const p of e.pts) gfx.drawGlow(ctx, p[0], p[1], 14, '#8fc8ff', 0.5 * (1 - k));
        } else if (e.type === 'warn') {
          gfx.drawGlow(ctx, e.x, e.y, 20, '#ff6a4a', 0.5 * (0.5 + Math.sin(e.t * 30) * 0.5));
        } else if (e.type === 'boom') {
          gfx.drawGlow(ctx, e.x, e.y, e.r * 1.6 * (0.6 + k), '#ffb347', 0.9 * (1 - k));
        } else if (e.type === 'text') {
          ctx.globalAlpha = 1 - k;
          ctx.fillStyle = e.color;
          ctx.font = '600 11px ' + "'Alegreya Sans', sans-serif";
          ctx.textAlign = 'center';
          ctx.fillText(e.text, e.x, e.y - k * 20);
          ctx.globalAlpha = 1;
        }
      }
    }

    fallbackPost(ctx, fx) {
      ctx.save();
      ctx.setTransform(this.S, 0, 0, this.S, 0, 0);
      const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VH * 0.95);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
      if (fx.hurt > 0) {
        ctx.fillStyle = U.rgba('#6a0a10', fx.hurt * 0.35);
        ctx.fillRect(0, 0, VW, VH);
      }
      if (fx.flash > 0) {
        ctx.fillStyle = U.rgba('#ffffff', fx.flash);
        ctx.fillRect(0, 0, VW, VH);
      }
      ctx.restore();
    }
  }

  G.Game = Game;
})(window.G);
