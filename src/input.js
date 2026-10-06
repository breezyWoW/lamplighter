'use strict';
// Ввод: клавиатура (по физическим клавишам — работает в любой раскладке), мышь, геймпад, сенсор.
(function (G) {
  // Действия, которые игрок может переназначить (по два слота на действие).
  const BINDABLE = ['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'spell', 'heal', 'inventory', 'pause'];
  // Раскладка по умолчанию: стрелки — движение, Z прыжок, X удар, C рывок, V заклинание, B лечение.
  const DEFAULT_BINDS = {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    jump: ['KeyZ', 'Space'],
    attack: ['KeyX', 'KeyJ'],
    dash: ['KeyC', 'ShiftLeft'],
    spell: ['KeyV', 'KeyE'],
    heal: ['KeyB', 'KeyQ'],
    inventory: ['KeyI', 'Tab'],
    pause: ['KeyP', ''],
  };
  // Неизменяемые клавиши: Esc всегда пауза/назад, Enter всегда «выбрать».
  // В меню «выбрать» — это ещё и клавиши прыжка, «назад» — клавиши удара.
  const FIXED = { pause: ['Escape'], confirm: ['Enter', 'NumpadEnter'], back: ['Escape', 'Backspace'], interact: ['KeyF'] };
  let KEYMAP = {};
  let codeToActions = {};

  const NAMES = {
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Пробел',
    ShiftLeft: 'Л.Shift', ShiftRight: 'П.Shift', ControlLeft: 'Л.Ctrl', ControlRight: 'П.Ctrl',
    AltLeft: 'Л.Alt', AltRight: 'П.Alt', MetaLeft: 'Win', MetaRight: 'Win', Enter: 'Enter', NumpadEnter: 'Enter',
    Tab: 'Tab', Backspace: 'Backspace', Escape: 'Esc', CapsLock: 'Caps', Backquote: 'Ё', Minus: '−', Equal: '=',
    BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
    Insert: 'Ins', Delete: 'Del', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
  };
  const keyName = (code) => {
    if (!code) return '—';
    if (NAMES[code]) return NAMES[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
    return code;
  };

  const cloneBinds = (b) => {
    const out = {};
    for (const a of BINDABLE) {
      const src = b && Array.isArray(b[a]) ? b[a] : DEFAULT_BINDS[a];
      const arr = [String(src[0] || ''), String(src[1] || '')];
      if (!arr[0] && arr[1]) arr.reverse();
      out[a] = arr[0] || a === 'pause' ? arr : DEFAULT_BINDS[a].slice();
    }
    return out;
  };

  const PAD = {
    jump: [0], attack: [2], dash: [1, 5, 7], heal: [4, 6], spell: [3],
    pause: [9], inventory: [8], confirm: [0], back: [1],
    up: [12], down: [13], left: [14], right: [15],
  };

  class Input {
    constructor() {
      this.keys = new Set();
      this.down = {};
      this.pressed = {};
      this.released = {};
      this.queue = [];
      this.virtual = {};
      this.mouse = { left: false, right: false };
      this.padPrev = {};
      this.lastDevice = 'keyboard';
      this.anyPressed = false;
      this.enabledMouse = true;
      this.capture = null;
      this.setBindings(DEFAULT_BINDS);

      window.addEventListener('keydown', (e) => {
        if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
        if (this.capture) {
          // режим назначения клавиши: нажатие уходит в редактор управления, а не в игру
          e.preventDefault();
          if (e.repeat) return;
          const cb = this.capture;
          this.capture = null;
          cb(e.code);
          return;
        }
        if (e.repeat) return;
        this.keys.add(e.code);
        this.queue.push(e.code);
        this.lastDevice = 'keyboard';
      });
      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });
      window.addEventListener('blur', () => {
        this.keys.clear();
        this.mouse.left = this.mouse.right = false;
      });
    }

    bindMouse(el) {
      el.addEventListener('mousedown', (e) => {
        if (!this.enabledMouse) return;
        if (e.button === 0) { this.mouse.left = true; this.queue.push('Mouse0'); }
        if (e.button === 2) { this.mouse.right = true; this.queue.push('Mouse2'); }
        this.lastDevice = 'keyboard';
      });
      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.mouse.left = false;
        if (e.button === 2) this.mouse.right = false;
      });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // Применить пользовательскую раскладку
    setBindings(b) {
      this.binds = cloneBinds(b);
      KEYMAP = {};
      for (const a of BINDABLE) KEYMAP[a] = this.binds[a].filter(Boolean);
      for (const a in FIXED) KEYMAP[a] = (KEYMAP[a] || []).concat(FIXED[a]);
      KEYMAP.confirm = KEYMAP.jump.filter((c) => !FIXED.back.includes(c)).concat(FIXED.confirm);
      KEYMAP.back = KEYMAP.attack.filter((c) => !FIXED.confirm.includes(c)).concat(FIXED.back);
      codeToActions = {};
      for (const a in KEYMAP) for (const c of KEYMAP[a]) (codeToActions[c] = codeToActions[c] || []).push(a);
      for (const a in KEYMAP) if (this.down[a] === undefined) this.down[a] = false;
    }
    getBindings() {
      return cloneBinds(this.binds);
    }
    defaultBindings() {
      return cloneBinds(DEFAULT_BINDS);
    }
    keyName(code) {
      return keyName(code);
    }
    // Подпись основной клавиши действия, например «Z»
    label(action) {
      const b = this.binds[action];
      if (!b) return action === 'interact' ? keyName(this.binds.up[0]) : '?';
      return keyName(b[0] || b[1]);
    }
    // Подставить текущие клавиши в текст: «{jump} — прыжок» → «Z — прыжок»
    fmt(text) {
      return String(text).replace(/\{(\w+)\}/g, (m, a) => (this.binds[a] ? this.label(a) : m));
    }

    setVirtual(action, on) {
      if (on && !this.virtual[action]) this.queue.push('V:' + action);
      this.virtual[action] = on;
      this.lastDevice = 'touch';
    }

    beginFrame() {
      const prevDown = Object.assign({}, this.down);
      for (const a in KEYMAP) this.pressed[a] = false;
      this.anyPressed = false;
      if (this.capture) this.queue.length = 0;
      // события нажатий за кадр
      for (const code of this.queue) {
        this.anyPressed = true;
        if (code === 'Mouse0') { this.pressed.attack = true; continue; }
        if (code === 'Mouse2') { this.pressed.spell = true; continue; }
        if (code.startsWith('V:')) {
          const a = code.slice(2);
          this.pressed[a] = true;
          if (a === 'jump') this.pressed.confirm = true;
          continue;
        }
        const acts = codeToActions[code];
        if (acts) for (const a of acts) this.pressed[a] = true;
      }
      this.queue.length = 0;
      // удержание
      for (const a in KEYMAP) {
        let d = false;
        for (const c of KEYMAP[a]) if (this.keys.has(c)) { d = true; break; }
        if (this.virtual[a]) d = true;
        this.down[a] = d;
      }
      if (this.mouse.left) this.down.attack = true;
      if (this.mouse.right) this.down.spell = true;
      if (this.virtual.jump) this.down.confirm = true;
      // геймпад
      this.pollPad();
      for (const a in KEYMAP) this.released[a] = prevDown[a] && !this.down[a];
    }

    pollPad() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let pad = null;
      for (const p of pads) if (p && p.connected) { pad = p; break; }
      if (!pad) return;
      const cur = {};
      for (const a in PAD) {
        let d = false;
        for (const i of PAD[a]) {
          const b = pad.buttons[i];
          if (b && (b.pressed || b.value > 0.5)) d = true;
        }
        cur[a] = d;
      }
      const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
      if (ax < -0.45) cur.left = true;
      if (ax > 0.45) cur.right = true;
      if (ay < -0.55) cur.up = true;
      if (ay > 0.55) cur.down = true;
      for (const a in cur) {
        if (cur[a]) {
          this.down[a] = true;
          if (!this.padPrev[a]) {
            this.pressed[a] = true;
            this.anyPressed = true;
            this.lastDevice = 'pad';
          }
        }
      }
      this.padPrev = cur;
    }

    // Погасить нажатия текущего кадра (чтобы одно нажатие не сработало дважды — в меню и в игре)
    consume() {
      for (const a in this.pressed) this.pressed[a] = false;
    }

    clearAll() {
      this.capture = null;
      this.keys.clear();
      this.queue.length = 0;
      this.virtual = {};
      this.mouse.left = this.mouse.right = false;
    }
  }

  G.input = new Input();
  G.BINDABLE = BINDABLE;
})(window.G);
