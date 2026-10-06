'use strict';
// Финальная кат-сцена «Путь фитиля»: что случилось с рассветом и зачем фонарщик прошёл этот путь.
// Первая сцена идёт на движке в тронном зале, остальные — нарисованные «воспоминания».
(function (G) {
  const U = G.U, gfx = G.gfx;
  const VW = G.VW, VH = G.VH;

  // «Игра-заглушка» — чтобы переиспользовать рисовку боссов и фонарей вне уровня
  const stub = () => ({
    ng: { hp: 1, dmg: 1 },
    isLanternLit: () => false,
    isChestOpened: () => false,
    particles: { add() {}, burst() {} },
    world: { theme: G.THEMES.throne },
  });

  // ---------- полосы-силуэты (бесшовные по горизонтали) ----------
  const STRIP_W = 1920;
  const strips = new Map();
  const periodic = (rng, n) => {
    const ks = [];
    for (let i = 0; i < n; i++) ks.push({ k: 1 + Math.floor(rng() * (2 + i * 3)), a: 1 / (i + 1), p: rng() * U.TAU });
    const norm = ks.reduce((s, t) => s + t.a, 0);
    return (x) => ks.reduce((v, t) => v + Math.sin((x / STRIP_W) * U.TAU * t.k + t.p) * t.a, 0) / norm;
  };
  function strip(key, scale, painter) {
    const id = key + '@' + scale;
    let c = strips.get(id);
    if (c) return c;
    c = gfx.mkCanvas(STRIP_W * scale, VH * scale);
    const x = c.getContext('2d');
    x.scale(scale, scale);
    let seed = 0;
    for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    painter(x, U.rng(seed));
    strips.set(id, c);
    return c;
  }
  function drawStrip(ctx, c, off, y = 0, a = 1) {
    let ox = -(((off % STRIP_W) + STRIP_W) % STRIP_W);
    ctx.globalAlpha = a;
    for (let xx = ox; xx < VW; xx += STRIP_W) ctx.drawImage(c, xx, y, STRIP_W, VH);
    ctx.globalAlpha = 1;
  }
  const wrap = (fn) => {
    fn(0);
    fn(-STRIP_W);
    fn(STRIP_W);
  };
  const ridge = (color, base, amp) => (x, rng) => {
    const f = periodic(rng, 5);
    x.fillStyle = color;
    x.beginPath();
    x.moveTo(0, VH);
    for (let px = 0; px <= STRIP_W; px += 8) x.lineTo(px, base + f(px) * amp);
    x.lineTo(STRIP_W, VH);
    x.fill();
  };
  const trees = (color, base, n, hmin, hmax, wmin, wmax, canopy) => (x, rng) => {
    x.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const cx = ((i + rng() * 0.7) / n) * STRIP_W, h = U.lerp(hmin, hmax, rng()), w = U.lerp(wmin, wmax, rng());
      const lean = (rng() - 0.5) * 30;
      const blobs = [];
      for (let k = 0; k < 16; k++) blobs.push([(rng() - 0.5) * w * 6.4, -rng() * w * 3.4 + w * 0.8, w * (1.0 + rng() * 1.5)]);
      wrap((o) => {
        x.beginPath();
        x.moveTo(cx + o - w * 1.4, base);
        x.quadraticCurveTo(cx + o - w * 0.5, base - h * 0.2, cx + o - w * 0.45 + lean, base - h);
        x.lineTo(cx + o + w * 0.45 + lean, base - h);
        x.quadraticCurveTo(cx + o + w * 0.5, base - h * 0.2, cx + o + w * 1.4, base);
        x.fill();
        if (canopy)
          for (const b of blobs) {
            x.beginPath();
            x.arc(cx + o + lean + b[0], base - h + b[1], b[2], 0, U.TAU);
            x.fill();
          }
      });
    }
    x.fillRect(0, base - 2, STRIP_W, VH - base + 2);
  };
  const castle = (color, base, lit) => (x, rng) => {
    x.fillStyle = color;
    x.fillRect(0, base - 50, STRIP_W, VH);
    for (let px = 0; px < STRIP_W; px += 16) x.fillRect(px, base - 56, 9, 6);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const cx = ((i + rng() * 0.6) / n) * STRIP_W, w = 18 + rng() * 22, h = 80 + rng() * 170;
      const wins = [];
      for (let k = 0; k < h / 30; k++) if (rng() < 0.6) wins.push([(rng() - 0.5) * w * 0.4, 20 + k * 30]);
      wrap((o) => {
        x.fillStyle = color;
        x.fillRect(cx + o - w / 2, base - h, w, h);
        x.beginPath();
        x.moveTo(cx + o - w * 0.6, base - h);
        x.lineTo(cx + o, base - h - w * 2.2);
        x.lineTo(cx + o + w * 0.6, base - h);
        x.fill();
        if (lit) {
          x.fillStyle = lit;
          for (const wd of wins) x.fillRect(cx + o + wd[0] - 1.5, base - h + wd[1], 3, 6);
        }
      });
    }
  };
  const pillars = (color, base) => (x, rng) => {
    x.fillStyle = color;
    for (let i = 0; i < 6; i++) {
      const cx = ((i + 0.5) / 6) * STRIP_W + (rng() - 0.5) * 60, w = 40 + rng() * 26;
      wrap((o) => {
        x.fillRect(cx + o - w / 2, 0, w, base);
        x.fillRect(cx + o - w * 0.75, base - 30, w * 1.5, 30);
        x.fillRect(cx + o - w * 0.7, 60, w * 1.4, 12);
      });
    }
    x.fillRect(0, base, STRIP_W, VH - base);
  };
  const grass = (color, base) => (x, rng) => {
    x.fillStyle = color;
    x.fillRect(0, base, STRIP_W, VH - base);
    for (let i = 0; i < 520; i++) {
      const px = rng() * STRIP_W, h = 8 + rng() * 34, bend = (rng() - 0.5) * 14;
      wrap((o) => {
        x.beginPath();
        x.moveTo(px + o - 2.5, base + 2);
        x.quadraticCurveTo(px + o + bend * 0.3, base - h * 0.6, px + o + bend, base - h);
        x.quadraticCurveTo(px + o + bend * 0.3 + 1, base - h * 0.5, px + o + 2.5, base + 2);
        x.fill();
      });
    }
  };

  // ---------- общие элементы ----------
  function sky(ctx, cols) {
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, cols[0]);
    g.addColorStop(0.55, cols[1]);
    g.addColorStop(1, cols[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
  }
  function fog(ctx, y, h, color, a) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, U.rgba(color, 0));
    g.addColorStop(0.5, U.rgba(color, a));
    g.addColorStop(1, U.rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, y, VW, h);
  }
  function rays(ctx, x, y, n, color, a, t) {
    const r = gfx.ray();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + ((i - (n - 1) / 2) / n) * 2.6 + Math.sin(t * 0.3 + i) * 0.03;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang + Math.PI / 2);
      ctx.globalAlpha = a * (0.6 + Math.sin(t * 0.7 + i * 1.7) * 0.4);
      ctx.drawImage(r, -30 - i * 3, -760, 60 + i * 6, 760);
      ctx.restore();
    }
    ctx.restore();
    void color;
  }
  function blackout(ctx, a) {
    if (a <= 0) return;
    ctx.fillStyle = U.rgba('#000000', Math.min(1, a));
    ctx.fillRect(0, 0, VW, VH);
  }
  const smooth = (a, b, t) => {
    const k = U.clamp((t - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };

  // Фигура фонарщика в экранных координатах
  function heroState(look, weapon, t, extra) {
    return Object.assign({ look, t, pose: 'idle', weapon, weaponMode: 'sheath', lant: Math.sin(t * 1.3) * 0.15, hood: Math.sin(t * 1.1) * 0.1, fwd: 0 }, extra || {});
  }
  function drawScarf(ctx, color, t, wind) {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-1, -26);
    for (let i = 1; i <= 6; i++) ctx.lineTo(-1 - i * 3.2 * wind, -26 + i * 1.4 + Math.sin(t * 5 - i * 0.9) * 1.6 * wind);
    ctx.stroke();
  }
  function hero(ctx, x, y, s, st, facing = 1, alpha = 1, scarf = true) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(s * facing, s);
    if (scarf) drawScarf(ctx, st.look.scarf, st.t, st.pose === 'run' ? 1.3 : 0.8);
    G.drawLamplighter(ctx, st);
    ctx.restore();
  }
  function heroGlow(ctx, x, y, s, st, facing = 1, alpha = 1) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(s * facing, s);
    G.drawLamplighterGlow(ctx, st);
    ctx.restore();
  }
  // Нарисовать сущность (босс, фонарь), чьи координаты отсчитаны от (0,0)
  function placed(ctx, x, y, s, fn) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    fn(ctx);
    ctx.restore();
  }

  class Cinema {
    constructor(g, greatLantern, startShot = 0) {
      this.g = g;
      this.gl = greatLantern;
      this.parts = new G.Particles(700);
      this.view = { x: 0, y: 0, w: VW, h: VH };
      this.shot = startShot;
      this.t = 0;
      this.done = false;
      this.escT = 0;
      const sv = g.save;
      this.look = G.ARMORS[sv.armor].look;
      this.weapon = G.WEAPONS[sv.weapon];
      const st = stub();
      this.king = new G.BOSSES.king(st, 0, 0, { x0: -9999, x1: 9999, floor: 0, top: -400 });
      this.king.state = 'idle';
      this.warden = new G.BOSSES.warden(st, 0, 0, { x0: -9999, x1: 9999, floor: 0, top: -400 });
      this.great = new G.objects.GreatLantern(st, 0, -1);
      this.great.x = 0;
      this.great.y = 0;
      this.lanterns = [];
      for (let i = 0; i < 7; i++) {
        const l = new G.objects.Lantern(st, 0, -1, i);
        l.x = 0;
        l.y = 0;
        this.lanterns.push(l);
      }
      this.shots = this.buildShots();
      g.ui.cineShow(true);
      this.beginShot();
    }

    get S() {
      return Math.min(this.g.S || 1, 1.5);
    }

    // ---------- сцены ----------
    buildShots() {
      const self = this;
      return [
        {
          // 0. Тронный зал (на движке)
          world: true, dur: 10,
          lines: [[0.6, 'Король пал.'], [2.6, 'В тишине тронного зала ты поднял свой фонарь — последний огонь ордена Фонарщиков — и отдал его Великому Фонарю.']],
          fx: { sat: 1.0, tint: [1.06, 1.0, 0.92] },
          start() { self.startWorld(); },
          update(dt, t) { self.updateWorld(dt, t); },
        },
        {
          // 1. Как всё было устроено
          dur: 11, music: 'title',
          lines: [[0.8, 'Давным-давно рассвет не поднимался сам.'], [3.2, 'Каждое утро Фонарщики зажигали его в Великом Фонаре, и свет тёк по корням Рощи во все концы земли.']],
          fx: { sat: 0.8, tint: [1.12, 1.0, 0.8] },
          draw: (ctx, t) => this.drawMemory(ctx, t),
        },
        {
          // 2. Король забирает пламя
          dur: 11,
          lines: [[0.8, 'Но пламя слабело с каждым веком.'], [3.2, 'Король Рассвета, первый из Фонарщиков, испугался, что однажды оно угаснет навсегда, — и забрал его себе, заперев в своей короне.']],
          fx: { sat: 0.85, tint: [1.1, 0.96, 0.85] },
          draw: (ctx, t) => this.drawTheft(ctx, t),
        },
        {
          // 3. Сумерки
          dur: 12,
          lines: [[0.8, 'Без рассвета мир погрузился в сумерки.'], [3.2, 'Хранитель Корней, что вёл свет по Роще, обезумел во тьме и запечатал путь. Цитадель сгорела в украденном огне, а её жители обратились в пепел.']],
          fx: { sat: 0.7, tint: [0.94, 0.96, 1.04] },
          draw: (ctx, t) => this.drawDusk(ctx, t),
        },
        {
          // 4. Фонарщики, ушедшие до тебя
          dur: 12,
          lines: [[0.8, 'Фонарщики шли к трону один за другим — и угасали в пути.'], [3.4, 'Каждый оставлял после себя фонарь: последний свет, хранивший дорогу для того, кто придёт следом. К ним ты возвращался, когда падал.']],
          fx: { sat: 0.85, tint: [1.0, 0.98, 1.02] },
          draw: (ctx, t) => this.drawFallen(ctx, t),
        },
        {
          // 5. Путь фитиля
          dur: 12,
          lines: [[0.8, 'Твой путь был путём фитиля.'], [3.0, 'Корни Рощи, пепел Цитадели, сердце трона. Каждый огонь, что ты зажёг, возвращал свету его дорогу.']],
          fx: { sat: 1.0, tint: [1.05, 1.0, 0.94] },
          draw: (ctx, t) => this.drawWick(ctx, t),
        },
        {
          // 6. Король обретает покой
          dur: 11,
          lines: [[0.8, 'Король не был чудовищем.'], [3.0, 'Он лишь слишком крепко держал свет, который нельзя удержать. Когда пламя покинуло корону, он наконец смог уснуть.']],
          fx: { sat: 0.95, tint: [1.08, 1.0, 0.9] },
          draw: (ctx, t) => this.drawRelease(ctx, t),
        },
        {
          // 7. Рассвет
          dur: 12, music: 'ending',
          lines: [[1.0, 'И впервые за тысячу лет над Сумрачной Рощей поднялся рассвет.'], [4.6, 'Хранитель Корней обрёл покой. Там, где он уснул, проросли цветы.']],
          fx: { sat: 1.08, tint: [1.05, 1.0, 0.96] },
          draw: (ctx, t) => this.drawDawn(ctx, t),
        },
        {
          // 8. Последний фонарщик
          dur: 12,
          lines: [[0.8, 'Великий Фонарь горит теперь огнём последнего фонарщика.'], [3.6, 'Пока он горит, рассвет будет возвращаться. А когда огонь начнёт слабеть — придёт новый фонарщик.']],
          fx: { sat: 1.05, tint: [1.06, 1.0, 0.94] },
          draw: (ctx, t) => this.drawKeeper(ctx, t),
        },
        {
          // 9. Титр
          dur: 6, title: true,
          lines: [],
          fx: { sat: 1, tint: [1, 1, 1] },
          draw: (ctx, t) => this.drawTitleCard(ctx, t),
        },
      ];
    }

    beginShot() {
      const sh = this.shots[this.shot];
      this.t = 0;
      this.lineIdx = 0;
      this.parts.clear();
      this.g.ui.cineLine('lead', '');
      this.g.ui.cineLine('body', '');
      this.g.ui.cineTitle(!!sh.title);
      if (sh.music) G.music && G.music.play(sh.music);
      if (sh.start) sh.start();
      if (sh.title) G.sound.bossDeath();
    }

    next() {
      if (this.shot >= this.shots.length - 1) return this.finish();
      if (this.shots[this.shot].world) this.endWorld();
      this.shot++;
      this.beginShot();
    }

    finish() {
      if (this.done) return;
      if (this.shots[this.shot] && this.shots[this.shot].world) this.endWorld();
      this.done = true;
      this.shot = 8; // фоном для экрана поздравления остаётся «Последний фонарщик»
      this.t = 6;
      this.backdrop = true;
      this.g.ui.cineShow(false);
      if (!G.music || G.music.name !== 'ending') G.music && G.music.play('ending');
      this.g.onCinemaDone();
    }

    skipAll() {
      this.finish();
    }

    update(dt) {
      const sh = this.shots[this.shot];
      this.t += dt;
      if (!this.done) {
        // ввод: прыжок/удар — следующая сцена, Esc дважды — пропустить
        const p = G.input.pressed;
        this.escT -= dt;
        if (p.pause || p.back) {
          if (p.pause && !p.attack && this.escT > 0) this.skipAll();
          else if (p.pause && !p.attack) {
            this.escT = 2.5;
            this.g.ui.cineSkip(G.input.fmt('Esc ещё раз — пропустить финал'));
          } else if (this.t > 1) this.next();
        } else if ((p.jump || p.confirm || p.attack) && this.t > 1) this.next();
        if (this.escT <= 0) this.g.ui.cineSkip(G.input.fmt('{jump} — далее · Esc — пропустить'));
        G.input.consume();
        // субтитры
        while (this.lineIdx < sh.lines.length && this.t >= sh.lines[this.lineIdx][0]) {
          this.g.ui.cineLine(this.lineIdx === 0 ? 'lead' : 'body', sh.lines[this.lineIdx][1]);
          this.lineIdx++;
        }
        if (sh.update) sh.update(dt, this.t);
        if (this.t >= sh.dur && !this.done) this.next();
      }
      this.parts.update(dt, null);
    }

    painted() {
      const sh = this.shots[this.shot];
      return !sh.world;
    }
    fx() {
      return this.shots[this.shot].fx;
    }

    // затемнение на стыках сцен
    fade() {
      if (this.backdrop) return 0;
      const sh = this.shots[this.shot];
      const a = 1 - smooth(0, 0.9, this.t);
      const b = smooth(sh.dur - 0.8, sh.dur, this.t);
      return Math.max(a * (this.shot === 0 ? 0 : 1), b);
    }

    renderPaint(ctx) {
      const sh = this.shots[this.shot];
      ctx.save();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, VW, VH);
      if (!sh.title) ctx.translate(0, -48);
      sh.draw(ctx, this.t);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      blackout(ctx, this.fade());
    }
    overlay(ctx) {
      blackout(ctx, this.fade());
    }

    // ---------- сцена 0: на движке ----------
    startWorld() {
      const g = this.g, p = g.player;
      g.cutscene = true;
      p.control = false;
      p.vx = 0;
      this.camFrom = { x: g.cam.x, y: g.cam.y, z: g.zoom };
      const gl = this.gl;
      p.facing = gl.x > p.cx ? 1 : -1;
      this.streamed = false;
    }
    updateWorld(dt, t) {
      const g = this.g, p = g.player, gl = this.gl;
      p.frameInput(G.input);
      p.update(dt);
      for (let i = g.objects.length - 1; i >= 0; i--) {
        const o = g.objects[i];
        o.update(dt);
        if (o.dead) g.objects.splice(i, 1);
      }
      g.particles.update(dt, g.world);
      g.time += dt;
      // камера: плавный наезд между героем и фонарём
      const k = U.ease.inOutSine(U.clamp(t / 5, 0, 1));
      const z = U.lerp(this.camFrom.z, 1.55, k);
      g.zoom = z;
      const vw = VW / z, vh = VH / z;
      const mx = (p.cx + gl.x) / 2, my = gl.y - 70 - t * 3;
      g.cam.x = U.lerp(this.camFrom.x, mx - vw / 2, k);
      g.cam.y = U.lerp(this.camFrom.y, my - vh * 0.55, k);
      // поток огня из фонаря героя в Великий Фонарь
      const lx = p.cx - p.facing * 7, ly = p.bottom - 13;
      const tx = gl.x, ty = gl.y - 92;
      if (t > 1.4 && t < 4.4) {
        p.lanternDim = U.clamp((t - 1.4) / 3, 0, 1);
        for (let i = 0; i < 3; i++) {
          const d = U.dist(lx, ly, tx, ty), sp = U.rand(260, 360);
          const life = d / sp;
          const ang = Math.atan2(ty - ly, tx - lx);
          g.particles.add({ x: lx, y: ly, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 70, grav: 140 / life, life, size: U.rand(1.6, 3), color: U.pick(['#ffcf6a', '#ffb347', '#fff0c0']), type: 'glow', add: true });
        }
      }
      if (t > 4 && !gl.lit) {
        gl.lit = true;
        gl.litT = 0;
        g.flash = 0.3;
        g.shake(0.3);
        G.sound.checkpoint();
        for (let i = 0; i < 90; i++) {
          const a = U.rand(0, U.TAU), sp = U.rand(60, 420);
          g.particles.add({ x: tx, y: ty, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: U.rand(1, 2.2), size: U.rand(2, 4), color: U.pick(['#ffe0a0', '#ffb347', '#ffffff']), type: 'glow', add: true, drag: 1.6 });
        }
      }
      if (gl.lit && Math.random() < 0.6)
        g.particles.add({ x: tx + U.rand(-30, 30), y: ty + U.rand(-20, 20), vx: U.rand(-20, 20), vy: U.rand(-90, -40), life: U.rand(1, 2), size: U.rand(1.5, 2.5), color: '#ffd27a', type: 'glow', add: true });
    }
    endWorld() {
      this.g.player.lanternDim = 1;
    }

    // ---------- сцена 1: память о рассвете ----------
    drawMemory(ctx, t) {
      const S = this.S, pan = t * 16;
      sky(ctx, ['#22150a', '#744820', '#d39c58']);
      drawStrip(ctx, strip('mem-r0', S, ridge('#b88a4a', 300, 36)), pan * 0.08);
      const lx = 610 - pan * 0.18, hy = 252;
      // холм с Великим Фонарём
      ctx.fillStyle = '#7a5428';
      ctx.beginPath();
      ctx.moveTo(lx - 330, 420);
      ctx.quadraticCurveTo(lx - 140, hy - 4, lx, hy);
      ctx.quadraticCurveTo(lx + 160, hy - 4, lx + 360, 420);
      ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      gfx.drawGlow(ctx, lx, hy - 112, 280, '#ffb860', 0.42);
      gfx.drawGlow(ctx, lx, hy - 112, 70, '#fff4d8', 0.8);
      rays(ctx, lx, hy - 112, 9, '#ffe0a0', 0.07, t);
      ctx.restore();
      this.great.lit = true;
      this.great.litT = 3;
      this.great.t = t;
      placed(ctx, lx, hy, 1.25, (c) => this.great.draw(c));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      placed(ctx, lx, hy, 1.25, (c) => this.great.drawEmissive(c));
      // свет течёт по корням
      for (let i = 0; i < 6; i++) {
        const ex = -60 + i * 110 - pan * 0.4, ey = 560;
        ctx.strokeStyle = U.rgba('#ffd890', 0.55);
        ctx.lineWidth = 2.2;
        ctx.setLineDash([14, 22]);
        ctx.lineDashOffset = -t * 60 - i * 9;
        ctx.beginPath();
        ctx.moveTo(lx, hy - 4);
        ctx.bezierCurveTo(lx - 80 - i * 30, hy + 60, ex + 140, ey - 160 + i * 12, ex, ey);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
      drawStrip(ctx, strip('mem-t1', S, trees('#5c3e1c', 470, 16, 110, 230, 7, 13, true)), pan * 0.4);
      fog(ctx, 400, 160, '#e8b46a', 0.22);
      // фонарщики идут к холму
      const st = (i) => heroState(G.ARMORS.rags.look, G.WEAPONS.rusty, t + i, { pose: 'run', runPhase: t * 7 + i * 2, fwd: 120 });
      ctx.save();
      for (let i = 0; i < 3; i++) hero(ctx, 150 + i * 46 + t * 14, 500 - i * 3, 1.5, st(i));
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) heroGlow(ctx, 150 + i * 46 + t * 14, 500 - i * 3, 1.5, st(i));
      ctx.restore();
      drawStrip(ctx, strip('mem-g', S, grass('#2e2010', 515)), pan * 0.9);
      if (Math.random() < 0.5) this.parts.add({ x: U.rand(0, VW), y: U.rand(200, 540), vx: U.rand(-10, 10), vy: U.rand(-24, -8), life: 4, size: U.rand(1, 2.2), color: '#ffe2a0', type: 'glow', add: true, fadeIn: 1, wobble: 20 });
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.parts.draw(ctx, true, this.view);
      ctx.restore();
    }

    // ---------- сцена 2: король забирает пламя ----------
    drawTheft(ctx, t) {
      const S = this.S;
      const k = smooth(2.2, 7.5, t);
      sky(ctx, [U.mix('#2a1a0a', '#1a0806', k), U.mix('#7a4a1a', '#4a140a', k), U.mix('#d8a050', '#8a2a10', k)]);
      drawStrip(ctx, strip('theft-castle', S, castle('#3a1a0e', 330, '#ffcf7a')), t * 6);
      drawStrip(ctx, strip('theft-pillars', S, pillars('#1e0e08', 470)), t * 10);
      // Великий Фонарь слева — гаснет
      const lx = 220, ly = 470, lk = 1 - k * 0.92;
      this.great.lit = lk > 0.15;
      this.great.litT = 0.6 * lk;
      this.great.t = t;
      placed(ctx, lx, ly, 1.5, (c) => this.great.draw(c));
      // король
      const king = this.king;
      king.t = t;
      king.facing = -1;
      king.phase = t > 6 ? 2 : 1;
      king.swA = 0.9;
      king.fade = 1;
      king.updateCape(1 / 60);
      const kx = 640, ky = 478, ks = 2.1;
      placed(ctx, kx, ky, ks, (c) => king.draw(c));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (lk > 0.05) {
        gfx.drawGlow(ctx, lx, ly - 138, 220 * lk + 30, '#ffcf7a', 0.7 * lk);
        gfx.drawGlow(ctx, lx, ly - 138, 60, '#fff4d8', 0.9 * lk);
      }
      placed(ctx, kx, ky, ks, (c) => king.drawEmissive(c));
      // поток пламени: из фонаря в корону
      const cx = kx, cy = ky - 128 * ks;
      if (t > 2 && t < 7.6) {
        for (let i = 0; i < 2; i++) {
          const sp = U.rand(240, 320), d = U.dist(lx, ly - 138, cx, cy), life = d / sp;
          const ang = Math.atan2(cy - (ly - 138), cx - lx);
          this.parts.add({ x: lx, y: ly - 138, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60, grav: 120 / life, life, size: U.rand(2, 3.4), color: U.pick(['#ffcf6a', '#ff9a3c', '#fff0c0']), type: 'glow', add: true });
        }
      }
      gfx.drawGlow(ctx, cx, cy, 40 + k * 140, '#ff7a2a', 0.25 + k * 0.5);
      this.parts.draw(ctx, true, this.view);
      ctx.restore();
      fog(ctx, 440, 130, '#ff7a3a', 0.12 + k * 0.15);
    }

    // ---------- сцена 3: сумерки ----------
    drawDusk(ctx, t) {
      const S = this.S, pan = t * 10;
      sky(ctx, ['#03050a', '#0a1016', '#1c1210']);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      gfx.drawGlow(ctx, 780, 420, 360, '#ff4a12', 0.45 + Math.sin(t * 2) * 0.05);
      ctx.restore();
      drawStrip(ctx, strip('dusk-castle', S, castle('#1a0a08', 420, '#ff8a3a')), pan * 0.15);
      drawStrip(ctx, strip('dusk-t0', S, trees('#0e1714', 470, 14, 160, 320, 8, 15, true)), pan * 0.3);
      // Хранитель в темноте
      const w = this.warden;
      w.t = t;
      w.facing = 1;
      w.state = t > 5 ? 'chargePrep' : 'idle';
      w.phase = 1;
      const wx = 330, wy = 500, ws = 2.0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      gfx.drawGlow(ctx, wx - 10, wy - 120, 230, '#ff6a3a', 0.22);
      ctx.restore();
      placed(ctx, wx, wy, ws, (c) => w.draw(c));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      placed(ctx, wx, wy, ws, (c) => w.drawEmissive(c));
      ctx.restore();
      drawStrip(ctx, strip('dusk-t1', S, trees('#060a09', 540, 7, 300, 520, 16, 28, false)), pan * 0.8);
      // пепел и угли
      if (Math.random() < 0.8) this.parts.add({ x: U.rand(-20, VW), y: -10, vx: U.rand(10, 40), vy: U.rand(25, 50), life: 12, size: U.rand(1, 2.2), color: '#8a8282', type: 'dot', wobble: 30, alpha: 0.7 });
      if (Math.random() < 0.3) this.parts.add({ x: U.rand(500, VW), y: VH + 5, vx: U.rand(-20, 20), vy: U.rand(-60, -25), life: 7, size: U.rand(1, 2), color: '#ff8a3a', type: 'glow', add: true, wobble: 30 });
      this.parts.draw(ctx, false, this.view);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.parts.draw(ctx, true, this.view);
      ctx.restore();
      fog(ctx, 430, 140, '#2a3a34', 0.35);
    }

    // ---------- сцена 4: ушедшие фонарщики ----------
    drawFallen(ctx, t) {
      const S = this.S;
      const pan = U.clamp(t - 1, 0, 10) * 52;
      sky(ctx, ['#070a12', '#132233', '#24384a']);
      drawStrip(ctx, strip('fall-r0', S, ridge('#132028', 360, 40)), pan * 0.2);
      drawStrip(ctx, strip('fall-r1', S, ridge('#0b141a', 440, 24)), pan * 0.5);
      const ground = 452;
      ctx.fillStyle = '#070b0e';
      ctx.fillRect(0, ground, VW, VH - ground);
      const xs = (i) => 170 + i * 150 - pan;
      const looks = ['leather', 'chain', 'moon', 'wanderer', 'ash', 'thorn', 'rags'].map((a) => G.ARMORS[a].look);
      const glowCalls = [];
      for (let i = 0; i < 7; i++) {
        const lx = xs(i), ti = 1.4 + i * 1.25;
        const l = this.lanterns[i];
        l.t = t;
        l.lit = t > ti;
        l.flare = l.lit ? Math.max(0, 1 - (t - ti) * 0.9) : 0;
        if (l.lit && !l._sounded) {
          l._sounded = true;
          G.sound.telegraph();
          this.parts.burst(lx + 12, ground - 52, 18, () => ({ x: lx + 12, y: ground - 52, vx: U.rand(-120, 120), vy: U.rand(-140, 40), life: U.rand(0.6, 1.2), size: U.rand(1.5, 3), color: '#ffcf6a', type: 'glow', add: true, drag: 2 }));
        }
        placed(ctx, lx, ground, 1.2, (c) => l.draw(c));
        glowCalls.push(() => placed(ctx, lx, ground, 1.2, (c) => l.drawEmissive(c)));
        // фонарщик подходит к фонарю и угасает
        const t0 = ti - 1.15;
        if (t > t0 && t < ti + 0.9) {
          const walk = U.clamp((t - t0) / 1.15, 0, 1);
          const hx = U.lerp(lx - 120, lx - 26, walk), alpha = t < ti ? 1 : 1 - (t - ti) / 0.9;
          const st = heroState(looks[i], G.WEAPONS.rusty, t + i, { pose: walk < 1 ? 'run' : 'heal', runPhase: t * 8, crouch: walk < 1 ? 0 : 4, fwd: walk < 1 ? 100 : 0 });
          hero(ctx, hx, ground, 1.6, st, 1, alpha);
          glowCalls.push(() => heroGlow(ctx, hx, ground, 1.6, st, 1, alpha));
          if (t > ti && Math.random() < 0.7)
            this.parts.add({ x: hx + U.rand(-10, 10), y: ground - U.rand(10, 50), vx: U.rand(-15, 15), vy: U.rand(-80, -30), life: 1.2, size: U.rand(1.5, 2.6), color: '#ffb347', type: 'glow', add: true, drag: 1 });
        }
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const f of glowCalls) f();
      this.parts.draw(ctx, true, this.view);
      ctx.restore();
      fog(ctx, 400, 140, '#3a5060', 0.25);
    }

    // ---------- сцена 5: путь фитиля ----------
    drawWick(ctx, t) {
      const g = ctx.createRadialGradient(VW / 2, VH / 2, 40, VW / 2, VH / 2, 620);
      g.addColorStop(0, '#1c160e');
      g.addColorStop(1, '#040302');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      gfx.drawSoft(ctx, 250, 340, 260, '#1e4a40', 0.5);
      gfx.drawSoft(ctx, 700, 230, 260, '#5a1e10', 0.5);
      ctx.restore();
      const P = [
        [90, 470], [175, 430], [250, 470], [330, 405], [395, 330],
        [500, 345], [585, 285], [660, 320], [745, 245], [835, 170],
      ];
      // фитиль
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#2e2418';
      ctx.lineWidth = 5;
      ctx.beginPath();
      P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.stroke();
      // горящая часть
      const prog = U.clamp((t - 1.2) / 8.2, 0, 1) * (P.length - 1);
      const segs = [];
      for (let i = 0; i < P.length - 1; i++) {
        const k = U.clamp(prog - i, 0, 1);
        if (k <= 0) break;
        segs.push([P[i], [U.lerp(P[i][0], P[i + 1][0], k), U.lerp(P[i][1], P[i + 1][1], k)]]);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ffcf7a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      segs.forEach((s, i) => {
        if (!i) ctx.moveTo(s[0][0], s[0][1]);
        ctx.lineTo(s[1][0], s[1][1]);
      });
      ctx.stroke();
      const head = segs.length ? segs[segs.length - 1][1] : P[0];
      gfx.drawGlow(ctx, head[0], head[1], 46, '#ffb347', 0.9);
      if (Math.random() < 0.8) this.parts.add({ x: head[0], y: head[1], vx: U.rand(-50, 50), vy: U.rand(-70, -10), life: 0.8, size: U.rand(1.4, 2.4), color: '#ffcf6a', type: 'glow', add: true, drag: 1.5 });
      this.parts.draw(ctx, true, this.view);
      ctx.restore();
      // узлы-уровни
      ctx.textAlign = 'center';
      for (let i = 0; i < P.length; i++) {
        const [x, y] = P[i];
        const lit = prog >= i - 0.02;
        const boss = i === 4 || i === 9;
        ctx.fillStyle = lit ? '#ffe2a8' : '#3a2e20';
        ctx.beginPath();
        ctx.arc(x, y, boss ? 7 : 4.5, 0, U.TAU);
        ctx.fill();
        if (lit) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          gfx.drawGlow(ctx, x, y, boss ? 40 : 24, i < 5 ? '#8fe8d4' : '#ff9a5a', 0.7);
          ctx.restore();
          const a = U.clamp((prog - i) * 3 + 0.3, 0, 1);
          ctx.globalAlpha = a;
          ctx.fillStyle = '#ece5d3';
          ctx.font = (boss ? '700 15px ' : '600 13px ') + "'Cormorant Garamond', Georgia, serif";
          ctx.fillText(G.LEVELS[i].name, x, y + (boss ? -30 : i % 2 ? -16 : 24));
          ctx.globalAlpha = 1;
        }
        if (boss) {
          ctx.strokeStyle = lit ? '#ffe2a8' : '#5a4a36';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          if (i === 4) {
            ctx.moveTo(x - 6, y - 8);
            ctx.lineTo(x - 11, y - 19);
            ctx.moveTo(x + 6, y - 8);
            ctx.lineTo(x + 11, y - 19);
            ctx.moveTo(x - 9, y - 14);
            ctx.lineTo(x - 15, y - 14);
            ctx.moveTo(x + 9, y - 14);
            ctx.lineTo(x + 15, y - 14);
          } else {
            ctx.moveTo(x - 9, y - 9);
            ctx.lineTo(x - 9, y - 17);
            ctx.lineTo(x - 4, y - 12);
            ctx.lineTo(x, y - 19);
            ctx.lineTo(x + 4, y - 12);
            ctx.lineTo(x + 9, y - 17);
            ctx.lineTo(x + 9, y - 9);
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = '#9fcfc0';
      ctx.font = "italic 500 18px 'Cormorant Garamond', Georgia, serif";
      ctx.fillText('Сумрачная Роща', 200, 395);
      ctx.fillStyle = '#e8a080';
      ctx.fillText('Пепельная Цитадель', 660, 395);
      ctx.globalAlpha = 1;
      // Великий Фонарь в конце пути
      const done = smooth(9.2, 10.2, t);
      this.great.lit = done > 0.05;
      this.great.litT = done * 1.5;
      this.great.t = t;
      placed(ctx, 880, 150, 0.55, (c) => this.great.draw(c));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      placed(ctx, 880, 150, 0.55, (c) => this.great.drawEmissive(c));
      ctx.restore();
    }

    // ---------- сцена 6: король обретает покой ----------
    drawRelease(ctx, t) {
      const S = this.S;
      sky(ctx, ['#0d0906', '#2a1d0e', '#4e3616']);
      drawStrip(ctx, strip('rel-pillars', S, pillars('#160f08', 476)), t * 6);
      const lx = 770, ly = 476;
      this.great.lit = true;
      this.great.litT = 1.5;
      this.great.t = t;
      placed(ctx, lx, ly, 1.5, (c) => this.great.draw(c));
      const king = this.king;
      king.t = t;
      king.facing = 1;
      king.phase = 1;
      king.swA = 1.35;
      king.state = 'idle';
      const fade = 1 - smooth(5.5, 9, t);
      king.fade = Math.max(0.03, fade);
      king.updateCape(1 / 60);
      const kx = 360, ky = 482, ks = 2.1;
      placed(ctx, kx, ky, ks, (c) => king.draw(c));
      // душа короля поднимается
      const soul = smooth(5, 9.5, t);
      if (soul > 0 && soul < 1) {
        king.flashT = 1;
        const keepFade = king.fade;
        king.fade = 0.16 * (1 - soul);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        placed(ctx, kx, ky - soul * 120, ks, (c) => king.draw(c));
        ctx.restore();
        king.fade = keepFade;
        king.flashT = 0;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      gfx.drawGlow(ctx, lx, ly - 138, 190, '#ffb860', 0.4);
      placed(ctx, lx, ly, 1.5, (c) => this.great.drawEmissive(c));
      // пламя покидает корону
      const cx = kx + 4 * ks, cy = ky - 130 * ks;
      const fly = smooth(1.8, 4.6, t);
      if (fly < 1) {
        if (fly <= 0) placed(ctx, kx, ky, ks, (c) => king.drawEmissive(c));
        const px = U.lerp(cx, lx, fly), py = U.lerp(cy, ly - 138, fly) - Math.sin(fly * Math.PI) * 120;
        gfx.drawGlow(ctx, px, py, 60, '#ff9a3c', 0.9);
        gfx.drawGlow(ctx, px, py, 18, '#fff0c0', 1);
        if (fly > 0 && Math.random() < 0.9) this.parts.add({ x: px, y: py, vx: U.rand(-30, 30), vy: U.rand(-30, 30), life: 0.7, size: U.rand(2, 3.5), color: '#ffb347', type: 'glow', add: true, drag: 2 });
        if (fly > 0 && !this._spellSound) {
          this._spellSound = true;
          G.sound.spell();
        }
      } else if (!this._landSound) {
        this._landSound = true;
        G.sound.heal();
      }
      if (t > 5 && Math.random() < 0.9 * fade + 0.1)
        this.parts.add({ x: kx + U.rand(-40, 40), y: ky - U.rand(0, 250), vx: U.rand(-10, 10), vy: U.rand(-60, -20), life: 2.5, size: U.rand(1.4, 2.6), color: '#ffe8c0', type: 'glow', add: true, fadeIn: 0.4 });
      this.parts.draw(ctx, true, this.view);
      ctx.restore();
      fog(ctx, 430, 140, '#6a4a1a', 0.2);
    }

    // ---------- сцена 7: рассвет ----------
    drawDawn(ctx, t) {
      const S = this.S, pan = t * 9;
      const k = smooth(0, 7, t);
      sky(ctx, [U.mix('#10162e', '#2e5a9e', k), U.mix('#3e3256', '#d47c6e', k), U.mix('#8a5a4e', '#f2b878', k)]);
      const sunY = U.lerp(470, 250, smooth(0.5, 8, t));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      gfx.drawGlow(ctx, 600, sunY, 340, '#ff9a5a', 0.3 + k * 0.18);
      gfx.drawGlow(ctx, 600, sunY, 90, '#fff2d0', 0.75);
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath();
      ctx.arc(600, sunY, 34, 0, U.TAU);
      ctx.fill();
      rays(ctx, 600, sunY, 11, '#ffe0a0', 0.05 + k * 0.07, t);
      ctx.restore();
      drawStrip(ctx, strip('dawn-r0', S, ridge('#8a7a9a', 380, 40)), pan * 0.1, 0, 0.9);
      drawStrip(ctx, strip('dawn-t0', S, trees('#2e3652', 450, 18, 120, 260, 6, 12, true)), pan * 0.3);
      fog(ctx, 360, 160, '#f0b8a0', 0.1 + k * 0.08);
      // Хранитель спит, на нём распускаются цветы
      const w = this.warden;
      w.t = t * 0.4;
      w.facing = -1;
      w.state = 'idle';
      w.phase = 1;
      const wx = 560, wy = 500, ws = 2.0;
      placed(ctx, wx, wy, ws, (c) => w.draw(c));
      const bloom = smooth(3, 9, t);
      const flowers = this._flowers || (this._flowers = Array.from({ length: 34 }, (_, i) => ({ x: U.rand(-46, 34), y: U.rand(-108, -40), r: U.rand(2, 4.2), d: U.rand(0, 1), c: U.pick(['#ffd6e6', '#fff4e0', '#ffc0d0', '#e0f0ff']) })));
      ctx.save();
      ctx.translate(wx, wy);
      ctx.scale(ws * w.facing, ws);
      for (const f of flowers) {
        const s = U.clamp((bloom - f.d * 0.7) * 3, 0, 1);
        if (s <= 0) continue;
        ctx.fillStyle = f.c;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * U.TAU;
          ctx.beginPath();
          ctx.arc(f.x + Math.cos(a) * f.r * 0.6 * s, f.y + Math.sin(a) * f.r * 0.6 * s, f.r * 0.55 * s, 0, U.TAU);
          ctx.fill();
        }
        ctx.fillStyle = '#ffd27a';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 0.3 * s, 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
      drawStrip(ctx, strip('dawn-g', S, grass('#1a2030', 504)), pan * 1.1);
      if (Math.random() < 0.6) this.parts.add({ x: U.rand(-40, VW), y: -10, vx: U.rand(20, 60), vy: U.rand(25, 55), life: 12, size: U.rand(2.5, 4), color: U.pick(['#ffd6e6', '#fff0f0', '#ffc8d8']), type: 'leaf', wobble: 50, vr: U.rand(-2, 2) });
      if (Math.random() < 0.4) this.parts.add({ x: U.rand(0, VW), y: U.rand(250, 540), vx: U.rand(-8, 8), vy: U.rand(-20, -6), life: 5, size: U.rand(1, 2), color: '#fff0c0', type: 'glow', add: true, fadeIn: 1, wobble: 15 });
      this.parts.draw(ctx, false, this.view);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.parts.draw(ctx, true, this.view);
      ctx.restore();
    }

    // ---------- сцена 8: последний фонарщик ----------
    drawKeeper(ctx, t) {
      const S = this.S;
      const push = 1 + smooth(0, 12, t) * 0.12;
      sky(ctx, ['#244478', '#c27a66', '#eeb67c']);
      ctx.save();
      ctx.translate(VW / 2, VH * 0.62);
      ctx.scale(push, push);
      ctx.translate(-VW / 2, -VH * 0.62);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      gfx.drawGlow(ctx, 780, 190, 300, '#ffb070', 0.3);
      rays(ctx, 780, 190, 9, '#ffe0a0', 0.06, t);
      ctx.restore();
      drawStrip(ctx, strip('keep-r0', S, ridge('#9a8aa6', 360, 36)), t * 3, 0, 0.9);
      drawStrip(ctx, strip('keep-t0', S, trees('#38425c', 430, 20, 90, 200, 5, 10, true)), t * 6);
      fog(ctx, 330, 170, '#e8b49a', 0.16);
      // холм
      const hx = 450, hy = 440;
      ctx.fillStyle = '#161c2a';
      ctx.beginPath();
      ctx.moveTo(-40, 540);
      ctx.quadraticCurveTo(180, hy - 6, hx, hy);
      ctx.quadraticCurveTo(760, hy - 6, 1000, 540);
      ctx.fill();
      // Великий Фонарь горит
      this.great.lit = true;
      this.great.litT = 1.5;
      this.great.t = t;
      placed(ctx, hx + 96, hy + 2, 1.6, (c) => this.great.draw(c));
      // фонарщик сидит у фонаря; его собственный фонарь пуст
      const st = heroState(this.look, this.weapon, t, { pose: 'heal', crouch: 4, lanternDim: 1, hood: Math.sin(t * 0.9) * 0.15 });
      hero(ctx, hx - 10, hy + 4, 2.9, st, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      gfx.drawGlow(ctx, hx + 96, hy - 145, 150, '#ffb860', 0.4);
      placed(ctx, hx + 96, hy + 2, 1.6, (c) => this.great.drawEmissive(c));
      heroGlow(ctx, hx - 10, hy + 4, 2.9, st, 1);
      if (Math.random() < 0.5) this.parts.add({ x: hx + 96 + U.rand(-20, 20), y: hy - 150 + U.rand(-10, 10), vx: U.rand(-15, 15), vy: U.rand(-60, -25), life: 2.4, size: U.rand(1.4, 2.4), color: '#ffe0a0', type: 'glow', add: true, fadeIn: 0.3 });
      this.parts.draw(ctx, true, this.view);
      ctx.restore();
      ctx.restore();
      drawStrip(ctx, strip('keep-g', S, grass('#1e2434', 520)), t * 14);
    }

    // ---------- сцена 9: титр ----------
    drawTitleCard(ctx, t) {
      ctx.fillStyle = '#050403';
      ctx.fillRect(0, 0, VW, VH);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      gfx.drawGlow(ctx, VW / 2, VH / 2, 300, '#ffb347', 0.18 + Math.sin(t * 1.5) * 0.04);
      if (Math.random() < 0.6) this.parts.add({ x: U.rand(0, VW), y: VH + 5, vx: U.rand(-10, 10), vy: U.rand(-50, -20), life: 8, size: U.rand(1, 2.2), color: '#ffb347', type: 'glow', add: true, wobble: 25 });
      this.parts.draw(ctx, true, this.view);
      ctx.restore();
    }
  }

  G.Cinema = Cinema;
})(window.G);
