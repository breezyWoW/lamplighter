'use strict';
// Интерфейс: меню, HUD, инвентарь, магазин, фонарь, настройки, титры, финал.
(function (G) {
  const U = G.U, gfx = G.gfx;
  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  class UI {
    constructor(game) {
      this.g = game;
      this.root = document.getElementById('ui');
      this.stack = [];
      this.focusEl = null;
      this.fadeVal = 1;
      this.fadeTarget = 1;
      this.fadeSpeed = 1;
      this.fadeCb = null;
      this.toasts = [];
      this.toastT = 0;
      this.hpGhost = 1;
      this.hpGhostDelay = 0;
      this.bossGhost = 1;
      this.bossGhostDelay = 0;
      this.cache = {};
      this.titleReady = false;
      this.build();
      this.buildTouch();
    }

    // ---------- построение ----------
    build() {
      const r = this.root;
      r.innerHTML = `
<div id="hud" hidden>
  <div class="hud-main">
    <div class="vessel"><div class="vessel-fill"></div><div class="vessel-glass"></div></div>
    <div class="bars">
      <div class="bar hp"><div class="ghost"></div><div class="fill"></div><span class="val"></span></div>
      <div class="bar st"><div class="fill"></div></div>
      <div class="flasks"></div>
    </div>
  </div>
  <div class="sparks"><span class="spark-ico"></span><span class="num">0</span><span class="gain"></span></div>
</div>
<div id="bossbar" hidden><div class="bname"></div><div class="bbar"><div class="ghost"></div><div class="fill"></div></div></div>
<div id="prompt" hidden><span class="key">↑</span><span class="ptext"></span></div>
<div id="signbox" hidden></div>
<div id="toasts"></div>
<div id="areatitle" hidden><div class="at-chapter"></div><div class="at-rule"></div><div class="at-name"></div><div class="at-sub"></div></div>
<div id="banner" hidden><div class="bn-text"></div></div>
<div id="bossintro" hidden><div class="bi-name"></div><div class="bi-title"></div></div>
<div id="death" hidden><div class="d-text">ТЫ УГАС</div><div class="d-sub"></div></div>
<div id="cine" hidden>
  <div class="cine-bar top"></div><div class="cine-bar bottom"></div>
  <div class="cine-sub"><div class="cine-lead"></div><div class="cine-body"></div></div>
  <div class="cine-title"><div class="ct-main">Последний Фонарщик</div><div class="logo-rule"><span></span><i></i><span></span></div><div class="ct-sub">Конец</div></div>
  <div class="cine-skip"></div>
</div>
<div id="screens"></div>
<div id="fade"></div>`;
      this.hud = $('#hud', r);
      this.bossbar = $('#bossbar', r);
      this.promptEl = $('#prompt', r);
      this.signEl = $('#signbox', r);
      this.toastBox = $('#toasts', r);
      this.areaEl = $('#areatitle', r);
      this.bannerEl = $('#banner', r);
      this.bossIntroEl = $('#bossintro', r);
      this.deathEl = $('#death', r);
      this.cineEl = $('#cine', r);
      this.screens = $('#screens', r);
      this.fadeEl = $('#fade', r);
      this.fadeEl.style.opacity = '1';
      this.screens.addEventListener('mousemove', (e) => {
        const t = e.target.closest('.mi');
        if (t && t !== this.focusEl && !t.classList.contains('disabled-hover')) this.setFocus(t, true);
      });
      this.screens.addEventListener('click', (e) => {
        const t = e.target.closest('.mi');
        if (t) {
          this.setFocus(t);
          this.activate(t);
        }
      });
    }

    buildTouch() {
      const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      if (!touch) return;
      const t = el('div', '', '');
      t.id = 'touch';
      t.innerHTML = `
<div class="tpad">
  <button data-a="up" class="tb t-up">▲</button>
  <button data-a="left" class="tb t-left">◀</button>
  <button data-a="right" class="tb t-right">▶</button>
  <button data-a="down" class="tb t-down">▼</button>
</div>
<div class="tact">
  <button data-a="heal" class="tb t-heal">Фляга</button>
  <button data-a="spell" class="tb t-spell">Магия</button>
  <button data-a="dash" class="tb t-dash">Рывок</button>
  <button data-a="attack" class="tb t-atk">Удар</button>
  <button data-a="jump" class="tb t-jump">Прыжок</button>
</div>
<div class="ttop">
  <button data-a="inventory" class="tb t-inv">Вещи</button>
  <button data-a="pause" class="tb t-pause">Меню</button>
</div>`;
      document.getElementById('stage').appendChild(t);
      t.querySelectorAll('.tb').forEach((b) => {
        const a = b.dataset.a;
        const on = (e) => {
          e.preventDefault();
          b.setPointerCapture && b.setPointerCapture(e.pointerId);
          b.classList.add('on');
          G.input.setVirtual(a, true);
          if (a === 'jump') G.input.setVirtual('confirm', true);
        };
        const off = (e) => {
          e.preventDefault();
          b.classList.remove('on');
          G.input.setVirtual(a, false);
          if (a === 'jump') G.input.setVirtual('confirm', false);
        };
        b.addEventListener('pointerdown', on);
        b.addEventListener('pointerup', off);
        b.addEventListener('pointercancel', off);
        b.addEventListener('lostpointercapture', off);
      });
      this.touchEl = t;
      document.body.classList.add('has-touch');
    }

    layout() {}

    // ---------- главный цикл UI ----------
    frame(dt) {
      // затемнение
      if (this.fadeVal !== this.fadeTarget) {
        this.fadeVal = U.approach(this.fadeVal, this.fadeTarget, dt / Math.max(0.01, this.fadeSpeed));
        this.fadeEl.style.opacity = this.fadeVal.toFixed(3);
        if (this.fadeVal === this.fadeTarget && this.fadeCb) {
          const cb = this.fadeCb;
          this.fadeCb = null;
          cb();
        }
      }
      // всплывающие уведомления
      if (this.toastCur) {
        this.toastT -= dt;
        if (this.toastT <= 0) {
          const t = this.toastCur;
          t.classList.add('out');
          setTimeout(() => t.remove(), 400);
          this.toastCur = null;
        }
      } else if (this.toasts.length) {
        const d = this.toasts.shift();
        const t = el('div', 'toast');
        t.innerHTML = `${d.icon ? `<img src="${d.icon}" alt="">` : ''}<div><div class="tt">${esc(d.title)}</div><div class="tx">${esc(d.text || '')}</div>${d.sub ? `<div class="ts">${esc(d.sub)}</div>` : ''}</div>`;
        this.toastBox.appendChild(t);
        this.toastCur = t;
        this.toastT = 3.4;
      }
      // ввод меню
      const top = this.stack[this.stack.length - 1];
      const inp = G.input;
      if (this.g.mode === 'title' && !this.titleReady) {
        if (inp.anyPressed) {
          inp.consume();
          this.titleReady = true;
          G.sound.init();
          G.sound.setVolumes(this.g.settings.music, this.g.settings.sfx);
          G.music && G.music.play('title');
          this.openTitleMenu();
        }
        return;
      }
      if (!top) return;
      if (this.capturing) {
        inp.consume();
        return;
      }
      const p = inp.pressed;
      if (top.onFrame) top.onFrame(dt);
      let dir = null;
      if (p.up) dir = [0, -1];
      else if (p.down) dir = [0, 1];
      else if (p.left) dir = [-1, 0];
      else if (p.right) dir = [1, 0];
      if (dir) {
        if (top.onDir && top.onDir(dir, this.focusEl)) {
          /* обработано экраном */
        } else this.moveFocus(dir[0], dir[1]);
      }
      if (p.confirm && this.focusEl) {
        inp.consume();
        this.activate(this.focusEl);
        return;
      }
      if (p.back || (top.closeOnPause && p.pause) || (top.closeOnInv && p.inventory)) {
        inp.consume();
        if (top.onBack) top.onBack();
        else if (!top.noBack) this.back();
      }
      inp.consume();
    }

    // ---------- стек экранов ----------
    push(screen) {
      const prev = this.stack[this.stack.length - 1];
      if (prev) prev.el.hidden = true;
      this.stack.push(screen);
      this.screens.appendChild(screen.el);
      screen.el.hidden = false;
      if (this.g.mode === 'play') {
        this.g.mode = 'paused';
        this.pausedFromPlay = true;
      }
      const first = screen.focus || screen.el.querySelector('.mi:not(.locked-nav)');
      this.setFocus(first, true);
      this.syncHudVisibility();
    }
    back() {
      const s = this.stack.pop();
      if (s) {
        s.el.remove();
        if (s.onClose) s.onClose();
      }
      G.sound.menuBack();
      const top = this.stack[this.stack.length - 1];
      if (top) {
        top.el.hidden = false;
        if (top.refresh) top.refresh();
        this.setFocus(top.lastFocus && top.el.contains(top.lastFocus) ? top.lastFocus : top.el.querySelector('.mi'), true);
      } else {
        this.focusEl = null;
        if (this.pausedFromPlay && this.g.mode === 'paused') this.g.mode = 'play';
        this.pausedFromPlay = false;
      }
      this.syncHudVisibility();
    }
    closeAll() {
      while (this.stack.length) {
        const s = this.stack.pop();
        s.el.remove();
        if (s.onClose) s.onClose();
      }
      this.focusEl = null;
      if (this.pausedFromPlay && this.g.mode === 'paused') this.g.mode = 'play';
      this.pausedFromPlay = false;
      this.syncHudVisibility();
    }
    syncHudVisibility() {
      const menu = this.stack.length > 0;
      this.root.classList.toggle('menu-open', menu);
      if (this.touchEl) this.touchEl.hidden = menu || this.g.mode !== 'play';
    }

    setFocus(e, silent) {
      if (!e) return;
      if (this.focusEl) this.focusEl.classList.remove('focus');
      this.focusEl = e;
      e.classList.add('focus');
      const top = this.stack[this.stack.length - 1];
      if (top) {
        top.lastFocus = e;
        if (top.onFocus) top.onFocus(e);
      }
      if (!silent) G.sound.menuMove();
      if (e.scrollIntoView) {
        const box = e.closest('.scroll');
        if (box) {
          const r = e.getBoundingClientRect(), b = box.getBoundingClientRect();
          if (r.top < b.top) box.scrollTop -= b.top - r.top + 6;
          else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom + 6;
        }
      }
    }
    moveFocus(dx, dy) {
      const top = this.stack[this.stack.length - 1];
      if (!top) return;
      const items = [...top.el.querySelectorAll('.mi')].filter((e) => e.offsetParent !== null);
      if (!this.focusEl || !items.includes(this.focusEl)) {
        this.setFocus(items[0]);
        return;
      }
      const a = this.focusEl.getBoundingClientRect();
      const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      let best = null, bestS = Infinity;
      for (const it of items) {
        if (it === this.focusEl) continue;
        const b = it.getBoundingClientRect();
        const bx = b.left + b.width / 2, by = b.top + b.height / 2;
        const px = (bx - ax) * dx + (by - ay) * dy;
        if (px <= 2) continue;
        const sx = Math.abs((bx - ax) * dy) + Math.abs((by - ay) * dx);
        const s = px + sx * 2.2;
        if (s < bestS) {
          bestS = s;
          best = it;
        }
      }
      if (!best && dy !== 0) {
        // зацикливание по вертикали
        const sorted = items.slice().sort((p, q) => p.getBoundingClientRect().top - q.getBoundingClientRect().top);
        best = dy > 0 ? sorted[0] : sorted[sorted.length - 1];
        if (best === this.focusEl) best = null;
      }
      if (best) this.setFocus(best);
    }
    activate(e) {
      if (this.captureCancel) this.captureCancel();
      if (!e || e.classList.contains('disabled')) {
        G.sound.deny();
        return;
      }
      const top = this.stack[this.stack.length - 1];
      const fn = e._act;
      if (fn) {
        G.sound.menuSelect();
        fn(e);
      } else if (top && top.onActivate) top.onActivate(e);
    }
    btn(label, act, cls = '') {
      const b = el('button', 'mi ' + cls, label);
      b.type = 'button';
      b.tabIndex = -1;
      b._act = act;
      return b;
    }
    screen(cls, inner) {
      const s = el('div', 'screen ' + cls);
      s.hidden = true;
      if (inner) s.innerHTML = inner;
      return s;
    }

    // ---------- титульный экран ----------
    showTitle() {
      this.closeAll();
      this.showHud(false);
      const s = this.screen(
        'title',
        `<div class="logo">
          <div class="logo-top">Последний</div>
          <div class="logo-main">Фонарщик</div>
          <div class="logo-rule"><span></span><i></i><span></span></div>
          <div class="logo-sub">Две главы · два великих врага · один фонарь</div>
        </div>
        <nav class="menu title-menu"></nav>
        <div class="press">Кликните или нажмите любую клавишу</div>
        <div class="foot">${this.g.post.ok ? '' : 'WebGL недоступен — постобработка упрощена · '}Клавиатура, мышь, геймпад и сенсор · версия ${G.VERSION}</div>`
      );
      this.titleEl = s;
      this.screens.appendChild(s);
      s.hidden = false;
      this.fadeTo(0, 1.2);
      if (this.titleReady) this.openTitleMenu();
    }
    openTitleMenu() {
      const s = this.titleEl;
      if (!s) return;
      s.classList.add('ready');
      const nav = $('.title-menu', s);
      nav.innerHTML = '';
      const g = this.g;
      const hasProgress = g.hasSave && (g.save.level > 0 || g.save.time > 5);
      if (hasProgress) nav.appendChild(this.btn('Продолжить', () => this.beginPlay(false)));
      nav.appendChild(
        this.btn('Новая игра', () => {
          if (hasProgress) this.confirm('Начать новую игру?', 'Текущий прогресс будет потерян.', () => this.beginPlay(true));
          else this.beginPlay(true);
        })
      );
      const un = g.unlockInfo();
      if (un.all || un.max > 0) nav.appendChild(this.btn('Выбор уровня', () => this.openLevelSelect()));
      if (g.save.completed || g.save.ng > 0)
        nav.appendChild(
          this.btn('Вернуться к Трону Пепла', () =>
            this.confirm(
              'Вернуться к Трону Пепла?',
              'Вы окажетесь у фонаря перед тронным залом со всем оружием, бронёй и прокачкой. Пепельный Король уже повержен — осталось зажечь Великий Фонарь и увидеть финал.',
              () => this.beginRestore()
            )
          )
        );
      if (g.save.completed) nav.appendChild(this.btn('Новая игра+', () => this.confirm('Начать Новую игру+?', 'Снаряжение и уровень сохранятся, враги станут сильнее.', () => this.beginPlay(true, true))));
      nav.appendChild(this.btn('Управление', () => this.openControls()));
      nav.appendChild(this.btn('Настройки', () => this.openSettings()));
      // титульный экран — корень стека
      this.stack = [{ el: s, noBack: true }];
      this.setFocus(nav.querySelector('.mi'), true);
      this.syncHudVisibility();
    }
    beginRestore() {
      this.closeAll();
      if (this.titleEl) {
        this.titleEl.remove();
        this.titleEl = null;
      }
      this.g.restoreThrone();
    }
    beginPlay(fresh, ngPlus) {
      this.closeAll();
      if (this.titleEl) {
        this.titleEl.remove();
        this.titleEl = null;
      }
      this.g.startGame(fresh, ngPlus);
    }
    confirm(title, text, yes) {
      const s = this.screen('dialog', `<div class="panel small"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row"></div></div>`);
      const row = $('.row', s);
      row.appendChild(
        this.btn('Да', () => {
          this.back();
          yes();
        })
      );
      const no = this.btn('Нет', () => this.back());
      row.appendChild(no);
      this.push({ el: s, focus: no });
    }

    // ---------- пауза ----------
    openPause() {
      const s = this.screen('pause', `<div class="panel menu-panel"><h1>Пауза</h1><nav class="menu"></nav><div class="pause-info"></div></div>`);
      const nav = $('.menu', s);
      nav.appendChild(this.btn('Продолжить', () => this.closeAll()));
      nav.appendChild(this.btn('Снаряжение', () => this.openInventory()));
      nav.appendChild(this.btn('Управление', () => this.openControls()));
      nav.appendChild(this.btn('Настройки', () => this.openSettings()));
      if (this.g.unlockInfo().all) nav.appendChild(this.btn('Выбор уровня', () => this.openLevelSelect()));
      nav.appendChild(this.btn('В главное меню', () => this.confirm('Выйти в главное меню?', 'Прогресс сохраняется у фонарей и при переходе между уровнями.', () => {
        this.closeAll();
        this.g.toTitle();
      })));
      const g = this.g, d = g.def;
      $('.pause-info', s).innerHTML = `<span>Глава ${G.CHAPTERS[d.chapter].num} · ${esc(d.name)}</span><span>Время ${U.fmtTime(g.save.time)}</span><span>Смертей ${g.save.deaths}</span>`;
      G.sound.menuSelect();
      this.push({ el: s, closeOnPause: true });
    }

    // ---------- выбор уровня ----------
    openLevelSelect() {
      const g = this.g, un = g.unlockInfo();
      const s = this.screen(
        'levels',
        `<div class="panel levels-panel"><h1>Выбор уровня</h1>
          <p class="note">${un.all ? 'Игра пройдена — открыты все уровни.' : 'Открыты уровни, до которых вы уже дошли. После победы над Пепельным Королём откроются все.'} Оружие, броня и прокачка сохраняются.</p>
          <div class="lv-cols"></div><div class="row"></div></div>`
      );
      const cols = $('.lv-cols', s);
      G.CHAPTERS.forEach((ch, ci) => {
        const col = el('div', 'lv-col');
        col.appendChild(el('div', 'lv-chapter', `Глава ${ch.num} · ${esc(ch.name)}`));
        G.LEVELS.forEach((def, i) => {
          if (def.chapter !== ci) return;
          const open = i <= un.max;
          const row = el('div', 'lv-row' + (open ? '' : ' locked'));
          const num = i - G.LEVELS.findIndex((l) => l.chapter === ci) + 1;
          row.appendChild(el('span', 'lv-num', String(num)));
          const name = el('span', 'lv-name', open ? esc(def.name) : 'Ещё не открыт');
          row.appendChild(name);
          const acts = el('span', 'lv-acts');
          if (open) {
            if (def.boss) {
              const bossName = def.boss === 'warden' ? 'Хранитель' : 'Король';
              acts.appendChild(this.btn('Бой: ' + bossName, () => g.goToLevel(i, true), 'lv-go'));
              acts.appendChild(this.btn(def.boss === 'king' ? 'К финалу' : 'Без босса', () => g.goToLevel(i, false), 'lv-go'));
            } else acts.appendChild(this.btn('Играть', () => g.goToLevel(i, false), 'lv-go'));
          }
          row.appendChild(acts);
          col.appendChild(row);
        });
        cols.appendChild(col);
      });
      $('.row', s).appendChild(this.btn('Назад', () => this.back()));
      this.push({ el: s, focus: s.querySelector('.lv-go') });
    }

    // ---------- управление (переназначение клавиш) ----------
    openControls() {
      const g = this.g, inp = G.input;
      const NAMES = {
        left: 'Влево', right: 'Вправо', up: 'Вверх · взаимодействие', down: 'Вниз · спрыгнуть',
        jump: 'Прыжок · в меню «выбрать»', attack: 'Удар · в меню «назад»', dash: 'Рывок', spell: 'Заклинание',
        heal: 'Фляга лечения', inventory: 'Снаряжение', pause: 'Пауза',
      };
      let binds = inp.getBindings();
      const s = this.screen(
        'controls',
        `<div class="panel keys-panel"><h1>Управление</h1>
          <div class="kb-cols"><div class="kb-head"><span>Действие</span><span>Клавиша</span><span>Запасная</span></div><div class="kb-head"><span>Действие</span><span>Клавиша</span><span>Запасная</span></div></div>
          <div class="kb-list"></div>
          <p class="note kb-note"></p>
          <div class="row"></div></div>`
      );
      const list = $('.kb-list', s), note = $('.kb-note', s);
      const baseNote = () =>
        inp.fmt('Выберите клавишу и нажмите новую. Backspace — очистить запасную, Esc — отмена. Esc всегда открывает паузу, Enter всегда подтверждает. Геймпад: A прыжок, X удар, B рывок, Y магия, LB фляга.');
      const setNote = (t, warn) => {
        note.textContent = t || baseNote();
        note.classList.toggle('warn', !!warn);
      };
      const apply = () => {
        inp.setBindings(binds);
        g.settings.keys = inp.getBindings();
        G.store.set('lastLamplighter.settings.v1', g.settings);
        this.cache.prompt = this.cache.sign = null;
      };
      const render = () => {
        list.innerHTML = '';
        for (const a of G.BINDABLE) {
          const row = el('div', 'kb-row');
          row.appendChild(el('span', 'kb-name', esc(NAMES[a])));
          for (let i = 0; i < 2; i++) {
            const b = el('button', 'mi kb' + (binds[a][i] ? '' : ' empty'));
            b.type = 'button';
            b.tabIndex = -1;
            b.dataset.a = a;
            b.dataset.i = i;
            b.textContent = binds[a][i] ? inp.keyName(binds[a][i]) : '—';
            b._act = () => listen(b, a, i);
            row.appendChild(b);
          }
          list.appendChild(row);
        }
      };
      const refocus = (a, i) => {
        const nb = list.querySelector(`[data-a="${a}"][data-i="${i}"]`);
        if (nb) this.setFocus(nb, true);
      };
      const listen = (btn, a, i) => {
        this.capturing = true;
        btn.classList.add('listening');
        btn.textContent = 'Нажмите…';
        setNote(`Нажмите клавишу для действия «${NAMES[a]}».`);
        inp.capture = (code) => {
          this.capturing = false;
          this.captureCancel = null;
          if (code === 'Escape') {
            setNote();
          } else if (code === 'Backspace' || code === 'Delete') {
            const other = binds[a][1 - i];
            if (a !== 'pause' && !other) {
              G.sound.deny();
              setNote(`У действия «${NAMES[a]}» должна остаться хотя бы одна клавиша.`, true);
            } else {
              binds[a][i] = '';
              if (!binds[a][0]) binds[a] = [binds[a][1], ''];
              apply();
              G.sound.menuBack();
              setNote();
            }
          } else {
            const old = binds[a][i];
            let conflict = null;
            for (const a2 of G.BINDABLE)
              for (let i2 = 0; i2 < 2; i2++) if (binds[a2][i2] === code && !(a2 === a && i2 === i)) conflict = [a2, i2];
            if (conflict && conflict[0] !== a && !old && a2Empty(conflict)) {
              G.sound.deny();
              setNote(`Клавиша ${inp.keyName(code)} — единственная для «${NAMES[conflict[0]]}». Сначала назначьте ему другую.`, true);
            } else {
              if (conflict) {
                binds[conflict[0]][conflict[1]] = old;
                if (!binds[conflict[0]][0]) binds[conflict[0]] = [binds[conflict[0]][1], ''];
              }
              binds[a][i] = code;
              apply();
              G.sound.menuSelect();
              setNote(conflict && conflict[0] !== a ? `Клавиша ${inp.keyName(code)} переназначена: у «${NAMES[conflict[0]]}» теперь ${old ? inp.keyName(old) : 'другая клавиша'}.` : '');
            }
          }
          render();
          refocus(a, Math.min(i, binds[a][1] || i === 0 ? i : 0));
        };
        this.captureCancel = () => {
          inp.capture = null;
          this.capturing = false;
          this.captureCancel = null;
          render();
          setNote();
        };
      };
      const a2Empty = ([a2, i2]) => !binds[a2][1 - i2];
      render();
      setNote();
      const row = $('.row', s);
      row.appendChild(
        this.btn('Сбросить', () => {
          binds = inp.defaultBindings();
          apply();
          render();
          setNote('Восстановлена раскладка по умолчанию: стрелки и Z X C V B.');
        })
      );
      row.appendChild(this.btn('Назад', () => this.back()));
      this.push({
        el: s,
        focus: list.querySelector('.kb'),
        onClose: () => {
          if (this.captureCancel) this.captureCancel();
        },
      });
    }

    // ---------- настройки ----------
    openSettings() {
      const g = this.g, st = g.settings;
      const s = this.screen('settings', `<div class="panel"><h1>Настройки</h1><div class="opts"></div><div class="row"></div></div>`);
      const opts = $('.opts', s);
      const QN = ['Низкое', 'Среднее', 'Высокое'];
      const make = (label, get, change) => {
        const b = el('button', 'mi opt');
        b.type = 'button';
        b.tabIndex = -1;
        b.innerHTML = `<span class="ol">${label}</span><span class="ov"><i class="arr">‹</i><b></b><i class="arr">›</i></span>`;
        const upd = () => ($('b', b).textContent = get());
        upd();
        b._change = (d) => {
          change(d);
          upd();
          g.saveSettings();
          G.sound.menuMove();
        };
        b._act = () => b._change(1);
        b.addEventListener('click', (e) => {
          if (e.target.classList.contains('arr')) {
            e.stopPropagation();
            b._change(e.target.textContent === '‹' ? -1 : 1);
          }
        });
        opts.appendChild(b);
      };
      const pct = (v) => Math.round(v * 100) + '%';
      make('Музыка', () => pct(st.music), (d) => (st.music = U.clamp(Math.round((st.music + d * 0.1) * 10) / 10, 0, 1)));
      make('Звуки', () => pct(st.sfx), (d) => (st.sfx = U.clamp(Math.round((st.sfx + d * 0.1) * 10) / 10, 0, 1)));
      make('Тряска экрана', () => (st.shake ? 'Вкл' : 'Выкл'), () => (st.shake = !st.shake));
      make('Качество графики', () => QN[st.quality], (d) => (st.quality = (st.quality + d + 3) % 3));
      $('.row', s).appendChild(this.btn('Назад', () => this.back()));
      this.push({
        el: s,
        onDir: (dir, f) => {
          if (dir[0] && f && f._change) {
            f._change(dir[0]);
            return true;
          }
          return false;
        },
      });
    }

    // ---------- снаряжение ----------
    openInventory(tab = 'weapon') {
      const g = this.g;
      const s = this.screen(
        'inventory',
        `<div class="panel wide">
          <div class="tabs"></div>
          <div class="inv-body">
            <div class="inv-left scroll"><div class="grid"></div><div class="inv-count"></div></div>
            <div class="inv-right"></div>
          </div>
          <div class="inv-foot"><span>${G.input.fmt('{jump}')} — экипировать</span><span>${G.input.fmt('{attack}')} — закрыть</span></div>
        </div>`
      );
      const tabs = $('.tabs', s);
      const T = [['weapon', 'Оружие'], ['armor', 'Броня'], ['char', 'Персонаж']];
      const tabBtns = {};
      for (const [k, n] of T) {
        const b = this.btn(n, () => render(k), 'tab');
        b.dataset.tab = k;
        tabs.appendChild(b);
        tabBtns[k] = b;
      }
      let cur = tab;
      const grid = $('.grid', s), right = $('.inv-right', s), count = $('.inv-count', s), left = $('.inv-left', s);
      const render = (k) => {
        cur = k;
        for (const kk in tabBtns) tabBtns[kk].classList.toggle('active', kk === k);
        grid.innerHTML = '';
        right.innerHTML = '';
        if (k === 'char') {
          left.classList.add('charmode');
          grid.innerHTML = this.charSheet();
          count.textContent = '';
          right.innerHTML = this.abilitySheet();
          return;
        }
        left.classList.remove('charmode');
        const order = k === 'weapon' ? G.WEAPON_ORDER : G.ARMOR_ORDER;
        const owned = k === 'weapon' ? g.save.weapons : g.save.armors;
        const eq = k === 'weapon' ? g.save.weapon : g.save.armor;
        for (const id of order) {
          const have = owned.includes(id);
          const b = el('button', 'mi slot' + (have ? '' : ' locked') + (id === eq ? ' equipped' : ''));
          b.type = 'button';
          b.tabIndex = -1;
          b.dataset.id = id;
          b.innerHTML = have ? `<img src="${k === 'weapon' ? gfx.weaponIcon(id) : gfx.armorIcon(id)}" alt="">` : '<span class="q">?</span>';
          if (have)
            b._act = () => {
              if (k === 'weapon') g.save.weapon = id;
              else g.save.armor = id;
              g.computeStats();
              g.persist();
              G.sound.buy();
              const f = b.dataset.id;
              render(k);
              const nb = grid.querySelector(`[data-id="${f}"]`);
              if (nb) this.setFocus(nb, true);
            };
          grid.appendChild(b);
        }
        count.textContent = `Найдено: ${owned.length} из ${order.length}`;
      };
      const showDetails = (e) => {
        if (!e || !e.classList.contains('slot')) return;
        const id = e.dataset.id;
        right.innerHTML = this.itemDetails(cur, id, !e.classList.contains('locked'));
      };
      render(tab);
      this.push({
        el: s,
        closeOnInv: true,
        closeOnPause: true,
        focus: grid.querySelector('.slot.equipped') || grid.querySelector('.slot'),
        onFocus: (e) => showDetails(e),
      });
      showDetails(this.focusEl);
      this.invRender = render;
    }

    statRows(kind, id) {
      const g = this.g;
      if (kind === 'weapon') {
        const w = G.WEAPONS[id], c = G.WEAPONS[g.save.weapon];
        const speed = (x) => Math.round(10 / x.rate) / 10;
        return [
          ['Урон', Math.round(w.dmg), Math.round(c.dmg), 1],
          ['Ударов в секунду', speed(w), speed(c), 1],
          ['Дальность', w.reach, c.reach, 1],
          ['Расход выносливости', w.stam, c.stam, -1],
        ];
      }
      const a = G.ARMORS[id], c = G.ARMORS[g.save.armor];
      const sp = (x) => Math.round((1 + x.speed) * 100) + '%';
      return [
        ['Здоровье', '+' + a.hp, '+' + c.hp, 1, a.hp - c.hp],
        ['Защита', a.def + '%', c.def + '%', 1, a.def - c.def],
        ['Выносливость', '+' + a.stam, '+' + c.stam, 1, a.stam - c.stam],
        ['Скорость', sp(a), sp(c), 1, a.speed - c.speed],
      ];
    }
    itemDetails(kind, id, have) {
      if (!have)
        return `<div class="det"><div class="det-icon unknown">?</div><h2>Неизвестно</h2><p class="flavor">Этот предмет ещё ждёт вас где-то в землях Угасшего Света — в сундуке, у торговца или в руках великого врага.</p></div>`;
      const g = this.g;
      const it = kind === 'weapon' ? G.WEAPONS[id] : G.ARMORS[id];
      const eq = kind === 'weapon' ? g.save.weapon === id : g.save.armor === id;
      const rows = this.statRows(kind, id)
        .map((r) => {
          const diff = r[4] !== undefined ? r[4] : (typeof r[1] === 'number' ? r[1] - r[2] : 0);
          const better = diff * r[3] > 0, worse = diff * r[3] < 0;
          const cls = eq ? '' : better ? 'up' : worse ? 'down' : '';
          const mark = eq || !diff ? '' : better ? '▲' : '▼';
          return `<div class="sr ${cls}"><span>${r[0]}</span><b>${r[1]}</b><i>${mark}</i></div>`;
        })
        .join('');
      const icon = kind === 'weapon' ? gfx.weaponIcon(id) : gfx.armorIcon(id);
      return `<div class="det">
        <div class="det-icon"><img src="${icon}" alt=""></div>
        <h2>${esc(it.name)}</h2>
        <div class="det-tag">${kind === 'weapon' ? (it.heavy ? 'Тяжёлое оружие' : 'Оружие') : 'Броня'}${eq ? ' · <em>экипировано</em>' : ''}</div>
        <div class="stats">${rows}</div>
        ${it.specialText ? `<div class="special">${esc(it.specialText)}</div>` : ''}
        <p class="flavor">${esc(it.desc)}</p>
      </div>`;
    }
    charSheet() {
      const g = this.g, st = g.pstats, s = g.save;
      const w = G.WEAPONS[s.weapon], a = G.ARMORS[s.armor];
      return `<div class="sheet">
        <div class="sh-row big"><span>Уровень</span><b>${st.level}</b></div>
        <div class="sh-row"><span>Живучесть</span><b>${s.stats.vig}</b></div>
        <div class="sh-row"><span>Выносливость</span><b>${s.stats.end}</b></div>
        <div class="sh-row"><span>Сила</span><b>${s.stats.str}</b></div>
        <div class="sh-sep"></div>
        <div class="sh-row"><span>Здоровье</span><b>${st.maxHp}</b></div>
        <div class="sh-row"><span>Запас выносливости</span><b>${st.maxSt}</b></div>
        <div class="sh-row"><span>Урон оружия</span><b>${Math.round(w.dmg * st.dmgMult)}</b></div>
        <div class="sh-row"><span>Защита</span><b>${st.def}%</b></div>
        <div class="sh-row"><span>Фляги света</span><b>${s.flasksMax}</b></div>
        <div class="sh-sep"></div>
        <div class="sh-row"><span>Оружие</span><b>${esc(w.name)}</b></div>
        <div class="sh-row"><span>Броня</span><b>${esc(a.name)}</b></div>
      </div>`;
    }
    abilitySheet() {
      const g = this.g, s = g.save;
      return `<div class="det">
        <h2>Умения</h2>
        <div class="ab ${'on'}"><b>Рывок</b><span>Короткий бросок с неуязвимостью. Один раз в воздухе.</span></div>
        <div class="ab on"><b>Удар вниз</b><span>В прыжке отскакивает от врагов и шипов.</span></div>
        <div class="ab on"><b>Пламя души</b><span>33 души — огненный заряд. С ↑ — световой столп.</span></div>
        <div class="ab ${s.abilities.double ? 'on' : 'off'}"><b>Крылья мотылька</b><span>${s.abilities.double ? 'Двойной прыжок.' : 'Хранится у великого врага первой главы.'}</span></div>
        <div class="sh-sep"></div>
        <div class="sh-row"><span>Время в пути</span><b>${U.fmtTime(s.time)}</b></div>
        <div class="sh-row"><span>Повержено врагов</span><b>${s.kills}</b></div>
        <div class="sh-row"><span>Смертей</span><b>${s.deaths}</b></div>
        ${s.ng ? `<div class="sh-row"><span>Цикл</span><b>НИ+${s.ng}</b></div>` : ''}
      </div>`;
    }

    // ---------- магазин ----------
    openShop(stock) {
      const g = this.g;
      const s = this.screen(
        'shop',
        `<div class="panel wide">
          <div class="shop-head"><div><h1>Торговка Мойра</h1><p class="quote"></p></div><div class="purse"><span class="spark-ico"></span><b></b></div></div>
          <div class="inv-body"><div class="inv-left scroll"><div class="list"></div></div><div class="inv-right"></div></div>
          <div class="inv-foot"><span>${G.input.fmt('{jump}')} — купить</span><span>${G.input.fmt('{attack}')} — уйти</span></div>
        </div>`
      );
      const quotes = [
        '«Свет нынче дорог, путник. Но у меня есть, чем его заменить».',
        '«Каждая искра — чья-то угасшая надежда. Трать с умом».',
        '«Я торговала ещё при прежнем фонарщике. Он тоже не вернулся… пока что».',
      ];
      $('.quote', s).textContent = quotes[g.levelIndex % quotes.length];
      const list = $('.list', s), right = $('.inv-right', s);
      const owned = (it) => (it.type === 'w' ? g.save.weapons.includes(it.id) : it.type === 'a' ? g.save.armors.includes(it.id) : false);
      const parse = (e) => {
        const [code, price] = e;
        if (code.startsWith('w:')) return { type: 'w', id: code.slice(2), price, code };
        if (code.startsWith('a:')) return { type: 'a', id: code.slice(2), price, code };
        return { type: code, price, code };
      };
      const items = stock.map(parse);
      const render = () => {
        $('.purse b', s).textContent = g.save.sparks;
        list.innerHTML = '';
        items.forEach((it, i) => {
          const sold = it.type === 'flask' ? it.bought : owned(it);
          const name = it.type === 'w' ? G.WEAPONS[it.id].name : it.type === 'a' ? G.ARMORS[it.id].name : 'Осколок склянки';
          const icon = it.type === 'w' ? gfx.weaponIcon(it.id) : it.type === 'a' ? gfx.armorIcon(it.id) : gfx.miscIcon('flask');
          const b = el('button', 'mi srow' + (sold ? ' sold' : '') + (!sold && g.save.sparks < it.price ? ' poor' : ''));
          b.type = 'button';
          b.tabIndex = -1;
          b.dataset.i = i;
          b.innerHTML = `<img src="${icon}" alt=""><span class="sn">${esc(name)}</span><span class="sp">${sold ? 'куплено' : `<span class="spark-ico"></span>${it.price}`}</span>`;
          b._act = () => {
            if (sold) return G.sound.deny();
            if (g.save.sparks < it.price) {
              G.sound.deny();
              b.classList.remove('shake');
              void b.offsetWidth;
              b.classList.add('shake');
              return;
            }
            g.save.sparks -= it.price;
            if (it.type === 'flask') {
              it.bought = true;
              g.save.chests['shop:' + g.levelIndex] = true;
            }
            g.giveItem(it.code, false);
            G.sound.buy();
            g.persist();
            render();
            const nb = list.querySelector(`[data-i="${i}"]`);
            if (nb) this.setFocus(nb, true);
          };
          list.appendChild(b);
        });
      };
      items.forEach((it) => {
        if (it.type === 'flask' && g.save.chests['shop:' + g.levelIndex]) it.bought = true;
      });
      render();
      this.push({
        el: s,
        closeOnPause: true,
        onFocus: (e) => {
          const it = items[+e.dataset.i];
          if (!it) return;
          if (it.type === 'flask')
            right.innerHTML = `<div class="det"><div class="det-icon"><img src="${gfx.miscIcon('flask')}" alt=""></div><h2>Осколок склянки</h2><div class="det-tag">Реликвия</div><p class="flavor">Осколок древнего сосуда. Добавляет ещё одну флягу света, которая восстанавливается у фонарей.</p></div>`;
          else right.innerHTML = this.itemDetails(it.type === 'w' ? 'weapon' : 'armor', it.id, true);
        },
      });
      if (this.focusEl) this.stack[this.stack.length - 1].onFocus(this.focusEl);
    }

    // ---------- фонарь ----------
    openLantern() {
      const g = this.g;
      const s = this.screen(
        'lantern',
        `<div class="panel menu-panel">
          <div class="lantern-ico"></div>
          <h1>Фонарь</h1>
          <p class="note">Вы отдохнули у огня. Здоровье и фляги восстановлены. Враги вернулись на свои места.</p>
          <nav class="menu"></nav>
        </div>`
      );
      const nav = $('.menu', s);
      nav.appendChild(this.btn('Повысить уровень', () => this.openLevelUp()));
      nav.appendChild(this.btn('Снаряжение', () => this.openInventory()));
      nav.appendChild(this.btn('Продолжить путь', () => this.closeAll()));
      this.push({ el: s });
    }
    openLevelUp() {
      const g = this.g;
      const s = this.screen(
        'levelup',
        `<div class="panel">
          <h1>Повышение уровня</h1>
          <div class="lv-head"><div><span>Уровень</span><b class="lv"></b></div><div><span>Стоимость</span><b class="cost"></b></div><div><span>Искры</span><b class="have"></b></div></div>
          <div class="opts"></div>
          <div class="row"></div>
        </div>`
      );
      const opts = $('.opts', s);
      const defs = [
        ['vig', 'Живучесть', '+12 к здоровью'],
        ['end', 'Выносливость', '+10 к запасу выносливости'],
        ['str', 'Сила', '+8% к урону оружия и магии'],
      ];
      const render = () => {
        const lvl = g.pstats.level, cost = G.levelCost(lvl);
        $('.lv', s).textContent = lvl;
        $('.cost', s).textContent = cost;
        $('.have', s).textContent = g.save.sparks;
        $('.have', s).classList.toggle('poor', g.save.sparks < cost);
        opts.querySelectorAll('.lvrow').forEach((b) => {
          $('.v', b).textContent = g.save.stats[b.dataset.k];
          b.classList.toggle('poor', g.save.sparks < cost);
        });
      };
      for (const [k, n, d] of defs) {
        const b = el('button', 'mi lvrow');
        b.type = 'button';
        b.tabIndex = -1;
        b.dataset.k = k;
        b.innerHTML = `<span class="ln">${n}</span><span class="ld">${d}</span><span class="v"></span><span class="plus">+</span>`;
        b._act = () => {
          const cost = G.levelCost(g.pstats.level);
          if (g.save.sparks < cost) {
            G.sound.deny();
            b.classList.remove('shake');
            void b.offsetWidth;
            b.classList.add('shake');
            return;
          }
          g.save.sparks -= cost;
          g.save.stats[k]++;
          g.computeStats();
          g.player.refill();
          g.persist();
          G.sound.levelUp();
          render();
        };
        opts.appendChild(b);
      }
      $('.row', s).appendChild(this.btn('Готово', () => this.back()));
      render();
      this.push({ el: s });
    }

    // ---------- финал ----------
    showEnding() {
      this.closeAll();
      this.showHud(false);
      const g = this.g, s = g.save;
      const sc = this.screen(
        'ending',
        `<div class="end-wrap">
          <div class="end-kicker">Великий Фонарь вновь горит</div>
          <div class="end-title">Поздравляем!</div>
          <div class="logo-rule"><span></span><i></i><span></span></div>
          <p class="end-text">Вы прошли «Последнего Фонарщика». Хранитель Корней обрёл покой, Пепельный Король повержен, и рассвет, украденный много веков назад, снова поднимается над Сумрачной Рощей и Пепельной Цитаделью.</p>
          <div class="end-stats">
            <div><span>Время</span><b>${U.fmtTime(s.time)}</b></div>
            <div><span>Смертей</span><b>${s.deaths}</b></div>
            <div><span>Повержено врагов</span><b>${s.kills}</b></div>
            <div><span>Уровень</span><b>${g.pstats.level}</b></div>
            <div><span>Оружие</span><b>${s.weapons.length} / ${G.WEAPON_ORDER.length}</b></div>
            <div><span>Броня</span><b>${s.armors.length} / ${G.ARMOR_ORDER.length}</b></div>
          </div>
          <nav class="menu row"></nav>
          <div class="credits">Вся графика, анимации, музыка и звуки сгенерированы кодом. Спасибо, что донесли свет до конца.</div>
        </div>`
      );
      const nav = $('.menu', sc);
      nav.appendChild(this.btn('Новая игра+', () => this.beginPlay(true, true)));
      nav.appendChild(this.btn('Финал ещё раз', () => this.g.replayCinema()));
      nav.appendChild(this.btn('Выбор уровня', () => this.openLevelSelect()));
      nav.appendChild(this.btn('Главное меню', () => {
        this.closeAll();
        this.g.toTitle();
      }));
      this.push({ el: sc, noBack: true });
      sc.classList.add('in');
    }

    // ---------- HUD ----------
    // ---------- кат-сцена ----------
    cineShow(on) {
      const e = this.cineEl;
      if (on) {
        e.hidden = false;
        e.classList.remove('on');
        void e.offsetWidth;
        e.classList.add('on');
      } else {
        e.classList.remove('on');
        e.hidden = true;
        this.cineLine('lead', '');
        this.cineLine('body', '');
        this.cineTitle(false);
      }
    }
    cineLine(which, text) {
      const e = $('.cine-' + which, this.cineEl);
      e.textContent = text;
      e.classList.remove('show');
      if (text) {
        void e.offsetWidth;
        e.classList.add('show');
      }
    }
    cineTitle(on) {
      const e = $('.cine-title', this.cineEl);
      e.classList.toggle('show', !!on);
    }
    cineSkip(text) {
      const e = $('.cine-skip', this.cineEl);
      if (e.textContent !== text) e.textContent = text;
    }

    showHud(on) {
      this.hud.hidden = !on;
      if (!on) {
        this.bossbar.hidden = true;
        this.promptEl.hidden = true;
        this.signEl.hidden = true;
      }
      this.syncHudVisibility();
    }
    updateHud() {
      const g = this.g, p = g.player, st = g.pstats;
      if (this.hud.hidden) return;
      const c = this.cache;
      const set = (k, v, fn) => {
        if (c[k] !== v) {
          c[k] = v;
          fn(v);
        }
      };
      const hpBar = $('.bar.hp', this.hud), stBar = $('.bar.st', this.hud);
      set('hpw', st.maxHp, (v) => (hpBar.style.width = Math.min(26, 11 + (v - 100) * 0.07) + 'em'));
      set('stw', st.maxSt, (v) => (stBar.style.width = Math.min(22, 9 + (v - 100) * 0.06) + 'em'));
      const hpk = U.clamp(p.hp / st.maxHp, 0, 1);
      set('hp', hpk, (v) => ($('.fill', hpBar).style.transform = `scaleX(${v})`));
      set('hpv', Math.ceil(Math.max(0, p.hp)) + ' / ' + st.maxHp, (v) => ($('.val', hpBar).textContent = v));
      // след урона
      if (this.hpGhost < hpk) this.hpGhost = hpk;
      else if (this.hpGhostDelay > 0) this.hpGhostDelay -= 1 / 60;
      else this.hpGhost = U.approach(this.hpGhost, hpk, 0.012);
      set('hpg', this.hpGhost, (v) => ($('.ghost', hpBar).style.transform = `scaleX(${v})`));
      set('st', U.clamp(p.stamina / st.maxSt, 0, 1), (v) => ($('.fill', stBar).style.transform = `scaleX(${v})`));
      set('soul', Math.floor(p.soul), (v) => {
        $('.vessel-fill', this.hud).style.transform = `translateY(${(1 - v / 99) * 100}%)`;
        $('.vessel', this.hud).classList.toggle('ready', v >= 33);
      });
      set('flasks', p.flasks + '/' + g.save.flasksMax, () => {
        const f = $('.flasks', this.hud);
        let h = '';
        for (let i = 0; i < g.save.flasksMax; i++) h += `<i class="${i < p.flasks ? 'full' : ''}"></i>`;
        f.innerHTML = h;
      });
      set('sparks', g.save.sparks, (v) => ($('.sparks .num', this.hud).textContent = v));
      // босс
      if (!this.bossbar.hidden && g.boss) {
        const k = U.clamp(g.boss.hp / g.boss.maxHp, 0, 1);
        if (this.bossGhost < k) this.bossGhost = k;
        else if (this.bossGhostDelay > 0) this.bossGhostDelay -= 1 / 60;
        else this.bossGhost = U.approach(this.bossGhost, k, 0.008);
        set('bhp', k, (v) => ($('.fill', this.bossbar).style.transform = `scaleX(${v})`));
        set('bgh', this.bossGhost, (v) => ($('.ghost', this.bossbar).style.transform = `scaleX(${v})`));
      }
      // подсказки в мире
      this.placeWorld(this.promptEl, this.promptPos);
      this.placeWorld(this.signEl, this.signPos);
    }
    placeWorld(e, pos) {
      if (!pos || e.hidden) return;
      const c = this.g.cam, z = this.g.zoom;
      const x = (((pos.x - c.x) * z) / G.VW) * 100, y = (((pos.y - c.y) * z) / G.VH) * 100;
      e.style.left = U.clamp(x, 8, 92) + '%';
      e.style.top = U.clamp(y, 6, 90) + '%';
    }
    setPrompt(p) {
      const show = !!p && this.g.mode === 'play';
      if (show) {
        if (this.cache.prompt !== p.text) {
          this.cache.prompt = p.text;
          $('.ptext', this.promptEl).textContent = p.text;
          $('.key', this.promptEl).textContent = G.input.label('up');
        }
        this.promptPos = p;
      }
      if (this.promptEl.hidden === show) this.promptEl.hidden = !show;
    }
    setSign(s) {
      const show = !!s && this.g.mode === 'play';
      if (show) {
        if (this.cache.sign !== s.text) {
          this.cache.sign = s.text;
          this.signEl.textContent = G.input.fmt(s.text);
        }
        this.signPos = s;
      }
      if (this.signEl.hidden === show) this.signEl.hidden = !show;
    }
    playerHurt() {
      this.hpGhostDelay = 0.5;
      this.hud.classList.remove('hurt');
      void this.hud.offsetWidth;
      this.hud.classList.add('hurt');
    }
    healed() {
      this.hud.classList.remove('healed');
      void this.hud.offsetWidth;
      this.hud.classList.add('healed');
    }
    sparksGained(v) {
      const gEl = $('.sparks .gain', this.hud);
      this.gainSum = (this.gainT && performance.now() - this.gainT < 1200 ? this.gainSum : 0) + v;
      this.gainT = performance.now();
      gEl.textContent = '+' + this.gainSum;
      gEl.classList.remove('pop');
      void gEl.offsetWidth;
      gEl.classList.add('pop');
    }
    toast(d) {
      this.toasts.push(d);
    }

    // ---------- титры и баннеры ----------
    areaTitle(def) {
      const e = this.areaEl;
      const ch = G.CHAPTERS[def.chapter];
      const firstOfChapter = G.LEVELS.findIndex((l) => l.chapter === def.chapter) === def.index;
      const num = def.index - G.LEVELS.findIndex((l) => l.chapter === def.chapter) + 1;
      $('.at-chapter', e).textContent = firstOfChapter ? `Глава ${ch.num} · ${ch.name}` : `Глава ${ch.num}`;
      $('.at-name', e).textContent = def.name;
      $('.at-sub', e).textContent = firstOfChapter ? ch.sub : `Уровень ${num} из 5`;
      e.classList.toggle('chapter', firstOfChapter);
      e.hidden = false;
      e.classList.remove('show');
      void e.offsetWidth;
      e.classList.add('show');
      clearTimeout(this.areaTO);
      this.areaTO = setTimeout(() => (e.hidden = true), 5200);
    }
    banner(text, kind) {
      const e = this.bannerEl;
      $('.bn-text', e).textContent = text;
      e.className = kind || '';
      e.hidden = false;
      void e.offsetWidth;
      e.classList.add('show');
      clearTimeout(this.bannerTO);
      this.bannerTO = setTimeout(() => {
        e.hidden = true;
        e.classList.remove('show');
      }, 4200);
    }
    bossIntro(b) {
      const e = this.bossIntroEl;
      $('.bi-name', e).textContent = b.name;
      $('.bi-title', e).textContent = b.title;
      e.hidden = false;
      e.classList.remove('show');
      void e.offsetWidth;
      e.classList.add('show');
      clearTimeout(this.biTO);
      this.biTO = setTimeout(() => (e.hidden = true), 3400);
    }
    showBoss(b) {
      $('.bname', this.bossbar).textContent = b.name;
      this.bossGhost = 1;
      this.cache.bhp = this.cache.bgh = null;
      this.bossbar.hidden = false;
    }
    hideBoss() {
      this.bossbar.hidden = true;
    }
    bossDamaged() {
      this.bossGhostDelay = 0.45;
    }
    showDeath() {
      const e = this.deathEl;
      const sh = this.g.save.shade;
      $('.d-sub', e).textContent = sh ? `${sh.amount} ${U.plural(sh.amount, ['искра осталась', 'искры остались', 'искр осталось'])} там, где вы пали` : '';
      e.hidden = false;
      e.classList.remove('show');
      void e.offsetWidth;
      e.classList.add('show');
    }
    hideDeath() {
      this.deathEl.hidden = true;
    }
    fadeTo(v, dur, cb) {
      this.fadeTarget = v;
      this.fadeSpeed = dur;
      this.fadeCb = cb || null;
      if (this.fadeVal === v && cb) {
        this.fadeCb = null;
        cb();
      }
    }
    blink(inT, outT) {
      this.fadeTo(1, inT, () => this.fadeTo(0, outT));
    }
  }

  G.UI = UI;
})(window.G);
