'use strict';
// Процедурный звук: эффекты и генеративная музыка на WebAudio (без внешних файлов).
(function (G) {
  const U = G.U;
  const SCALES = {
    aeolian: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
    major: [0, 2, 4, 5, 7, 9, 11],
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  class Sound {
    constructor() {
      this.ctx = null;
      this.musicVol = 0.55;
      this.sfxVol = 0.8;
      this.last = {};
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      let c;
      try {
        c = this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
        return;
      }
      this.master = c.createGain();
      this.master.gain.value = 0.9;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.25;
      this.master.connect(comp);
      comp.connect(c.destination);
      this.sfx = c.createGain();
      this.sfx.gain.value = this.sfxVol;
      this.sfx.connect(this.master);
      this.mus = c.createGain();
      this.mus.gain.value = this.musicVol;
      this.mus.connect(this.master);
      // реверберация
      this.verb = c.createConvolver();
      this.verb.buffer = this.makeIR(3.2, 2.4);
      this.verbIn = c.createGain();
      this.verbIn.gain.value = 1;
      const verbOut = c.createGain();
      verbOut.gain.value = 0.55;
      this.verbIn.connect(this.verb);
      this.verb.connect(verbOut);
      verbOut.connect(this.master);
      // эхо для музыки
      this.delay = c.createDelay(2);
      this.delay.delayTime.value = 0.42;
      const fb = c.createGain();
      fb.gain.value = 0.38;
      const dl = c.createBiquadFilter();
      dl.type = 'lowpass';
      dl.frequency.value = 2400;
      this.delay.connect(dl);
      dl.connect(fb);
      fb.connect(this.delay);
      this.delayIn = c.createGain();
      this.delayIn.connect(this.delay);
      const dOut = c.createGain();
      dOut.gain.value = 0.5;
      dl.connect(dOut);
      dOut.connect(this.mus);
      dOut.connect(this.verbIn);
      // шум
      const len = c.sampleRate * 2;
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.music = new Music(this);
      G.music = this.music;
    }

    makeIR(sec, decay) {
      const c = this.ctx, len = Math.floor(c.sampleRate * sec);
      const buf = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
      return buf;
    }

    setVolumes(music, sfx) {
      this.musicVol = music;
      this.sfxVol = sfx;
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.mus.gain.setTargetAtTime(music, t, 0.05);
      this.sfx.gain.setTargetAtTime(sfx, t, 0.05);
    }

    ok(name, minGap) {
      if (!this.ctx || this.ctx.state !== 'running') return false;
      if (name && minGap) {
        const now = this.ctx.currentTime;
        if (this.last[name] && now - this.last[name] < minGap) return false;
        this.last[name] = now;
      }
      return true;
    }

    // Базовые генераторы
    tone(o) {
      const c = this.ctx;
      const t = o.t !== undefined ? o.t : c.currentTime;
      const dur = o.dur || 0.2;
      const osc = c.createOscillator();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f0, t);
      if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + (o.glide || dur));
      if (o.detune) osc.detune.value = o.detune;
      const g = c.createGain();
      const a = o.attack || 0.004;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.peak || 0.2, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let node = osc;
      if (o.filter) {
        const f = c.createBiquadFilter();
        f.type = o.filter.type || 'lowpass';
        f.frequency.setValueAtTime(o.filter.f0, t);
        if (o.filter.f1) f.frequency.exponentialRampToValueAtTime(o.filter.f1, t + dur);
        f.Q.value = o.filter.Q || 0.8;
        osc.connect(f);
        node = f;
      }
      node.connect(g);
      g.connect(o.out || this.sfx);
      if (o.verb) {
        const s = c.createGain();
        s.gain.value = o.verb;
        g.connect(s);
        s.connect(this.verbIn);
      }
      if (o.echo) {
        const s = c.createGain();
        s.gain.value = o.echo;
        g.connect(s);
        s.connect(this.delayIn);
      }
      osc.start(t);
      osc.stop(t + dur + 0.05);
      return osc;
    }

    noise(o) {
      const c = this.ctx;
      const t = o.t !== undefined ? o.t : c.currentTime;
      const dur = o.dur || 0.2;
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      src.playbackRate.value = o.rate || 1;
      const f = c.createBiquadFilter();
      f.type = o.ftype || 'bandpass';
      f.frequency.setValueAtTime(o.f0 || 1000, t);
      if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
      f.Q.value = o.Q || 1;
      const g = c.createGain();
      const a = o.attack || 0.003;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.peak || 0.2, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(o.out || this.sfx);
      if (o.verb) {
        const s = c.createGain();
        s.gain.value = o.verb;
        g.connect(s);
        s.connect(this.verbIn);
      }
      const off = Math.random() * 1.5;
      src.start(t, off, dur + 0.1);
      return src;
    }

    // ---- Эффекты ----
    swing(weight = 1) {
      if (!this.ok('swing', 0.04)) return;
      const p = U.rand(0.9, 1.1);
      this.noise({ dur: 0.12 + weight * 0.08, f0: 900 * p / weight, f1: 3200 * p / Math.sqrt(weight), Q: 1.4, peak: 0.22 + weight * 0.05, attack: 0.02 });
      if (weight > 1.4) this.tone({ type: 'sine', f0: 120, f1: 60, dur: 0.18, peak: 0.12 });
    }
    hit(heavy) {
      if (!this.ok('hit', 0.03)) return;
      this.tone({ type: 'sine', f0: heavy ? 150 : 210, f1: 45, dur: heavy ? 0.22 : 0.14, peak: heavy ? 0.5 : 0.35 });
      this.noise({ dur: 0.07, f0: 2600, ftype: 'highpass', Q: 0.7, peak: 0.25 });
      this.noise({ dur: heavy ? 0.18 : 0.1, f0: 700, f1: 200, Q: 1.2, peak: 0.25 });
    }
    clang() {
      if (!this.ok('clang', 0.05)) return;
      [1, 2.76, 4.07, 5.93].forEach((r, i) =>
        this.tone({ type: 'sine', f0: 620 * r, dur: 0.5 - i * 0.08, peak: 0.12 / (i + 1), verb: 0.3 })
      );
      this.noise({ dur: 0.05, f0: 4000, ftype: 'highpass', peak: 0.2 });
    }
    kill() {
      if (!this.ok('kill', 0.05)) return;
      this.noise({ dur: 0.45, f0: 1600, f1: 120, ftype: 'lowpass', Q: 1, peak: 0.35 });
      this.tone({ type: 'sine', f0: 160, f1: 40, dur: 0.35, peak: 0.4 });
      this.tone({ type: 'triangle', f0: 1200, f1: 2400, dur: 0.25, peak: 0.05, verb: 0.4 });
    }
    jump() {
      if (!this.ok('jump', 0.05)) return;
      this.noise({ dur: 0.12, f0: 500, f1: 1400, Q: 0.8, peak: 0.08 });
      this.tone({ type: 'sine', f0: 240, f1: 420, dur: 0.1, peak: 0.07 });
    }
    doubleJump() {
      if (!this.ok('dj', 0.05)) return;
      this.noise({ dur: 0.22, f0: 700, f1: 2600, Q: 1.5, peak: 0.12 });
      this.tone({ type: 'sine', f0: 880, f1: 1320, dur: 0.25, peak: 0.05, verb: 0.5 });
    }
    land(force = 1) {
      if (!this.ok('land', 0.06)) return;
      this.noise({ dur: 0.1 + force * 0.05, f0: 400, f1: 120, ftype: 'lowpass', peak: 0.1 + force * 0.12 });
    }
    step() {
      if (!this.ok('step', 0.18)) return;
      this.noise({ dur: 0.05, f0: U.rand(900, 1300), Q: 2, peak: 0.035 });
    }
    dash() {
      if (!this.ok('dash', 0.05)) return;
      this.noise({ dur: 0.24, f0: 2400, f1: 300, Q: 1.2, peak: 0.22 });
      this.tone({ type: 'sine', f0: 300, f1: 90, dur: 0.18, peak: 0.08 });
    }
    hurt() {
      if (!this.ok('hurt', 0.1)) return;
      this.tone({ type: 'sawtooth', f0: 240, f1: 55, dur: 0.35, peak: 0.25, filter: { type: 'lowpass', f0: 1800, f1: 300 } });
      this.noise({ dur: 0.25, f0: 900, f1: 200, Q: 0.8, peak: 0.3 });
      this.tone({ type: 'sine', f0: 90, f1: 40, dur: 0.4, peak: 0.45 });
    }
    heal() {
      if (!this.ok('heal', 0.2)) return;
      const t = this.ctx.currentTime;
      [0, 4, 7, 12, 16].forEach((n, i) =>
        this.tone({ t: t + i * 0.06, type: 'triangle', f0: mtof(72 + n), dur: 0.9, peak: 0.06, attack: 0.02, verb: 0.6 })
      );
      this.noise({ dur: 0.6, f0: 3000, f1: 6000, Q: 3, peak: 0.04, attack: 0.2, verb: 0.5 });
    }
    drink() {
      if (!this.ok('drink', 0.3)) return;
      const t = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) this.tone({ t: t + i * 0.09, type: 'sine', f0: 500 + i * 60, f1: 300, dur: 0.08, peak: 0.06 });
    }
    pickup(chain = 0) {
      if (!this.ok('pickup', 0.03)) return;
      const f = 1050 * Math.pow(2, Math.min(chain, 12) / 24);
      this.tone({ type: 'sine', f0: f, dur: 0.12, peak: 0.06 });
      this.tone({ type: 'sine', f0: f * 1.5, dur: 0.18, peak: 0.04, t: this.ctx.currentTime + 0.03, verb: 0.3 });
    }
    spell() {
      if (!this.ok('spell', 0.1)) return;
      this.noise({ dur: 0.4, f0: 300, f1: 3000, Q: 2, peak: 0.25 });
      this.tone({ type: 'sawtooth', f0: 110, f1: 440, dur: 0.35, peak: 0.12, filter: { type: 'lowpass', f0: 600, f1: 3000 }, verb: 0.3 });
    }
    explosion(big) {
      if (!this.ok('boom', 0.06)) return;
      this.noise({ dur: big ? 1.4 : 0.8, f0: 1200, f1: 60, ftype: 'lowpass', Q: 0.7, peak: big ? 0.7 : 0.5, verb: 0.3 });
      this.tone({ type: 'sine', f0: 90, f1: 28, dur: big ? 1 : 0.6, peak: 0.6 });
    }
    slam() {
      if (!this.ok('slam', 0.08)) return;
      this.tone({ type: 'sine', f0: 70, f1: 30, dur: 0.7, peak: 0.7 });
      this.noise({ dur: 0.6, f0: 500, f1: 60, ftype: 'lowpass', peak: 0.45, verb: 0.3 });
    }
    fire() {
      if (!this.ok('fire', 0.06)) return;
      this.noise({ dur: 0.35, f0: 600, f1: 1800, Q: 0.6, peak: 0.14 });
      this.tone({ type: 'sawtooth', f0: 90, f1: 140, dur: 0.3, peak: 0.05, filter: { type: 'lowpass', f0: 400 } });
    }
    shoot() {
      if (!this.ok('shoot', 0.06)) return;
      this.noise({ dur: 0.18, f0: 1800, f1: 600, Q: 2, peak: 0.12 });
      this.tone({ type: 'square', f0: 420, f1: 180, dur: 0.12, peak: 0.04 });
    }
    spit() {
      if (!this.ok('spit', 0.08)) return;
      this.noise({ dur: 0.16, f0: 500, f1: 1500, Q: 3, peak: 0.16 });
      this.tone({ type: 'sine', f0: 300, f1: 160, dur: 0.12, peak: 0.08 });
    }
    bow() {
      if (!this.ok('bow', 0.1)) return;
      this.tone({ type: 'triangle', f0: 180, f1: 90, dur: 0.15, peak: 0.12 });
      this.noise({ dur: 0.2, f0: 3000, f1: 800, Q: 3, peak: 0.12 });
    }
    teleport() {
      if (!this.ok('tp', 0.1)) return;
      this.tone({ type: 'sine', f0: 1600, f1: 200, dur: 0.35, peak: 0.08, verb: 0.6 });
      this.noise({ dur: 0.3, f0: 4000, f1: 500, Q: 4, peak: 0.08 });
    }
    lightning() {
      if (!this.ok('zap', 0.05)) return;
      this.noise({ dur: 0.25, f0: 5000, f1: 900, ftype: 'highpass', peak: 0.25 });
      this.tone({ type: 'sawtooth', f0: 1800, f1: 120, dur: 0.2, peak: 0.08 });
    }
    checkpoint() {
      if (!this.ok('cp', 0.5)) return;
      const t = this.ctx.currentTime;
      [57, 64, 69, 73, 76].forEach((m, i) => {
        [1, 2.76, 5.4].forEach((r, k) =>
          this.tone({ t: t + i * 0.12, type: 'sine', f0: mtof(m) * r, dur: 2.6 - k * 0.6, peak: 0.07 / (k + 1), verb: 0.8 })
        );
      });
      this.noise({ t, dur: 1.2, f0: 300, f1: 2400, Q: 0.8, peak: 0.15, attack: 0.3 });
    }
    lanternRest() {
      if (!this.ok('rest', 0.5)) return;
      const t = this.ctx.currentTime;
      [62, 69, 74].forEach((m, i) => this.tone({ t: t + i * 0.18, type: 'triangle', f0: mtof(m), dur: 1.8, peak: 0.07, attack: 0.05, verb: 0.8 }));
    }
    menuMove() {
      if (!this.ok('mm', 0.03)) return;
      this.tone({ type: 'triangle', f0: 880, dur: 0.06, peak: 0.04 });
    }
    menuSelect() {
      if (!this.ok('ms', 0.05)) return;
      this.tone({ type: 'triangle', f0: 660, dur: 0.12, peak: 0.06 });
      this.tone({ type: 'triangle', f0: 990, dur: 0.2, peak: 0.05, t: this.ctx.currentTime + 0.05, verb: 0.4 });
    }
    menuBack() {
      if (!this.ok('mb', 0.05)) return;
      this.tone({ type: 'triangle', f0: 520, f1: 330, dur: 0.15, peak: 0.05 });
    }
    buy() {
      if (!this.ok('buy', 0.1)) return;
      const t = this.ctx.currentTime;
      [0, 7, 12].forEach((n, i) => this.tone({ t: t + i * 0.07, type: 'sine', f0: mtof(76 + n), dur: 0.4, peak: 0.06, verb: 0.4 }));
    }
    deny() {
      if (!this.ok('deny', 0.1)) return;
      this.tone({ type: 'square', f0: 140, dur: 0.15, peak: 0.05, filter: { type: 'lowpass', f0: 800 } });
    }
    chest() {
      if (!this.ok('chest', 0.3)) return;
      const t = this.ctx.currentTime;
      this.noise({ dur: 0.35, f0: 300, f1: 900, Q: 4, peak: 0.12 });
      [0, 4, 7, 11, 14].forEach((n, i) =>
        this.tone({ t: t + 0.2 + i * 0.07, type: 'sine', f0: mtof(74 + n), dur: 1.2, peak: 0.05, verb: 0.7 })
      );
    }
    itemGet() {
      if (!this.ok('item', 0.3)) return;
      const t = this.ctx.currentTime;
      [0, 7, 12, 16, 19, 24].forEach((n, i) =>
        this.tone({ t: t + i * 0.06, type: 'triangle', f0: mtof(64 + n), dur: 1.6, peak: 0.05, verb: 0.8 })
      );
    }
    breakPot() {
      if (!this.ok('pot', 0.04)) return;
      this.noise({ dur: 0.25, f0: 1800, f1: 500, Q: 1.5, peak: 0.25 });
      this.noise({ dur: 0.12, f0: 4000, ftype: 'highpass', peak: 0.12 });
    }
    door() {
      if (!this.ok('door', 0.2)) return;
      this.tone({ type: 'sawtooth', f0: 60, f1: 40, dur: 0.9, peak: 0.18, filter: { type: 'lowpass', f0: 300 } });
      this.noise({ dur: 0.8, f0: 200, f1: 80, ftype: 'lowpass', peak: 0.3, verb: 0.4 });
      this.clang();
    }
    roar() {
      if (!this.ok('roar', 0.5)) return;
      const c = this.ctx, t = c.currentTime;
      const o = c.createOscillator(), o2 = c.createOscillator();
      o.type = 'sawtooth'; o2.type = 'sawtooth';
      o.frequency.setValueAtTime(70, t);
      o.frequency.linearRampToValueAtTime(110, t + 0.4);
      o.frequency.linearRampToValueAtTime(55, t + 1.8);
      o2.frequency.setValueAtTime(73, t);
      o2.frequency.linearRampToValueAtTime(104, t + 0.4);
      o2.frequency.linearRampToValueAtTime(52, t + 1.8);
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 22; lg.gain.value = 12;
      lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 2;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfx);
      const s = c.createGain(); s.gain.value = 0.4; g.connect(s); s.connect(this.verbIn);
      [o, o2, lfo].forEach((x) => { x.start(t); x.stop(t + 2.1); });
      this.noise({ dur: 1.8, f0: 600, f1: 200, Q: 0.7, peak: 0.25, attack: 0.1, verb: 0.3 });
    }
    playerDeath() {
      if (!this.ok('pd', 0.5)) return;
      const t = this.ctx.currentTime;
      this.tone({ type: 'sine', f0: 440, f1: 55, dur: 1.6, peak: 0.2, verb: 0.6 });
      [0, 3, 7].forEach((n, i) => this.tone({ t: t + 0.3 + i * 0.15, type: 'triangle', f0: mtof(50 + n), dur: 2.4, peak: 0.06, verb: 0.9 }));
    }
    bossDeath() {
      if (!this.ok('bd', 1)) return;
      this.explosion(true);
      const t = this.ctx.currentTime;
      [0, 7, 12, 16, 19, 24, 28].forEach((n, i) =>
        this.tone({ t: t + 0.5 + i * 0.1, type: 'triangle', f0: mtof(60 + n), dur: 3, peak: 0.05, verb: 0.9 })
      );
    }
    shadeGet() {
      if (!this.ok('shade', 0.5)) return;
      const t = this.ctx.currentTime;
      [0, 5, 10, 15].forEach((n, i) => this.tone({ t: t + i * 0.08, type: 'sine', f0: mtof(67 + n), dur: 1.2, peak: 0.06, verb: 0.8 }));
    }
    levelUp() {
      if (!this.ok('lvl', 0.15)) return;
      const t = this.ctx.currentTime;
      [0, 4, 7, 12].forEach((n, i) => this.tone({ t: t + i * 0.05, type: 'triangle', f0: mtof(69 + n), dur: 0.8, peak: 0.06, verb: 0.6 }));
    }
    telegraph() {
      if (!this.ok('tele', 0.12)) return;
      this.tone({ type: 'sine', f0: 1400, f1: 1800, dur: 0.18, peak: 0.05, verb: 0.3 });
    }
    rumble() {
      if (!this.ok('rumble', 0.3)) return;
      this.noise({ dur: 0.9, f0: 160, f1: 60, ftype: 'lowpass', peak: 0.3 });
    }
  }

  // ---------------- Музыка ----------------
  const TRACKS = {
    title: {
      bpm: 58, root: 50, scale: 'aeolian', prog: [0, 5, 2, 6], bars: 2,
      pad: { type: 'triangle', cutoff: 1100, vol: 0.05, oct: 12 }, bells: { prob: 0.22, vol: 0.045, oct: 24 }, drone: 0.05,
    },
    grove: {
      bpm: 74, root: 45, scale: 'dorian', prog: [0, 6, 3, 4], bars: 2,
      pad: { type: 'sawtooth', cutoff: 800, vol: 0.046, oct: 24 }, arp: { prob: 0.5, vol: 0.055, oct: 36, every: 2 },
      bells: { prob: 0.08, vol: 0.035, oct: 36 }, drone: 0.05,
    },
    cave: {
      bpm: 64, root: 40, scale: 'phrygian', prog: [0, 1, 0, 6], bars: 2,
      pad: { type: 'sawtooth', cutoff: 520, vol: 0.04, oct: 24 }, arp: { prob: 0.28, vol: 0.05, oct: 36, every: 2 },
      bells: { prob: 0.1, vol: 0.03, oct: 36 }, drone: 0.06,
    },
    citadel: {
      bpm: 82, root: 49, scale: 'harmonic', prog: [0, 5, 3, 4], bars: 2,
      pad: { type: 'sawtooth', cutoff: 760, vol: 0.045, oct: 12 }, arp: { prob: 0.35, vol: 0.05, oct: 24, every: 2 },
      bass: { pat: 'x...............', vol: 0.08, len: 3.5 }, toll: 0.05,
      drums: { kick: 'x.......x.......', vol: 0.18 }, drone: 0.04,
    },
    boss1: {
      bpm: 136, root: 50, scale: 'harmonic', prog: [0, 5, 6, 4], bars: 1,
      pad: { type: 'sawtooth', cutoff: 1300, vol: 0.03, oct: 12 },
      bass: { pat: 'x.x.xx.xx.x.xx.x', vol: 0.1, len: 0.2 },
      drums: { kick: 'x...x...x..x.x..', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', vol: 0.3 },
      arp: { prob: 0.9, vol: 0.035, oct: 24, every: 1, minIntensity: 2 },
    },
    boss2: {
      bpm: 146, root: 48, scale: 'harmonic', prog: [0, 5, 3, 4], bars: 1,
      pad: { type: 'sawtooth', cutoff: 1500, vol: 0.034, oct: 12 },
      bass: { pat: 'x.xxx.xxx.xxx.xx', vol: 0.1, len: 0.15 },
      drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx', tom: '............xxx.', vol: 0.32 },
      arp: { prob: 0.95, vol: 0.035, oct: 24, every: 1, minIntensity: 2 }, toll: 0.05,
    },
    ending: {
      bpm: 70, root: 53, scale: 'major', prog: [0, 4, 5, 3], bars: 2,
      pad: { type: 'triangle', cutoff: 1600, vol: 0.05, oct: 12 }, arp: { prob: 0.7, vol: 0.045, oct: 24, every: 2 },
      bells: { prob: 0.2, vol: 0.04, oct: 36 }, drone: 0.04,
    },
  };

  class Music {
    constructor(snd) {
      this.s = snd;
      this.cur = null;
      this.name = null;
      this.intensity = 1;
      this.timer = setInterval(() => this.tick(), 30);
    }
    play(name) {
      if (name === this.name) return;
      const c = this.s.ctx;
      if (!c) return;
      const t = c.currentTime;
      if (this.cur) {
        const old = this.cur;
        old.out.gain.cancelScheduledValues(t);
        old.out.gain.setValueAtTime(old.out.gain.value, t);
        old.out.gain.linearRampToValueAtTime(0.0001, t + 1.6);
        setTimeout(() => old.out.disconnect(), 2500);
      }
      this.name = name;
      this.intensity = 1;
      if (!name || !TRACKS[name]) {
        this.cur = null;
        return;
      }
      const out = c.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(1, t + 1.8);
      out.connect(this.s.mus);
      this.cur = { def: TRACKS[name], out, step: 0, next: t + 0.1, chord: [] };
    }
    setIntensity(n) {
      this.intensity = n;
    }
    tick() {
      const c = this.s.ctx;
      if (!c || !this.cur || c.state !== 'running') return;
      const cur = this.cur;
      const spb = 60 / cur.def.bpm / 4;
      if (cur.next < c.currentTime - 0.5) cur.next = c.currentTime + 0.05;
      while (cur.next < c.currentTime + 0.15) {
        this.schedule(cur, cur.step, cur.next, spb);
        cur.step++;
        cur.next += spb;
      }
    }
    chordNotes(def, deg) {
      const sc = SCALES[def.scale];
      const n = [];
      for (let k = 0; k < 3; k++) {
        const d = deg + k * 2;
        n.push(def.root + sc[d % 7] + 12 * Math.floor(d / 7));
      }
      return n;
    }
    schedule(cur, step, t, spb) {
      const d = cur.def, s = this.s, out = cur.out;
      const stepsPerChord = 16 * d.bars;
      const inBar = step % 16;
      if (step % stepsPerChord === 0) {
        const deg = d.prog[Math.floor(step / stepsPerChord) % d.prog.length];
        cur.chord = this.chordNotes(d, deg);
        const dur = stepsPerChord * spb;
        if (d.pad) this.pad(cur.chord, t, dur, d.pad, out);
        if (d.drone) s.tone({ t, type: 'sine', f0: mtof(cur.chord[0] - 12), dur: dur + 1.5, peak: d.drone, attack: 0.8, out });
      }
      const sc = SCALES[d.scale];
      if (d.arp && this.intensity >= (d.arp.minIntensity || 0) && step % d.arp.every === 0 && Math.random() < d.arp.prob) {
        const ci = Math.floor(Math.random() * 3);
        const up = Math.random() < 0.3 ? 12 : 0;
        const m = cur.chord[ci] + d.arp.oct - 12 + up;
        s.tone({ t, type: 'triangle', f0: mtof(m), dur: d.bpm > 120 ? 0.18 : 0.7, peak: d.arp.vol, attack: 0.005, out, echo: 0.35, verb: 0.25 });
      }
      if (d.bells && inBar % 4 === 0 && Math.random() < d.bells.prob) {
        const m = d.root + d.bells.oct + sc[Math.floor(Math.random() * 7)];
        [1, 2.76, 5.4].forEach((r, k) =>
          s.tone({ t, type: 'sine', f0: mtof(m) * r, dur: 2.6 - k * 0.7, peak: d.bells.vol / (k + 1.5), out, verb: 0.8 })
        );
      }
      if (d.toll && inBar === 0 && (step / 16) % 2 === 0) {
        const m = d.root - 12;
        [1, 2.4, 3.9, 5.3].forEach((r, k) =>
          s.tone({ t, type: 'sine', f0: mtof(m) * r, dur: 3.2 - k * 0.6, peak: d.toll / (k + 1), out, verb: 0.9 })
        );
      }
      if (d.bass && d.bass.pat[inBar] === 'x') {
        const oct = d.bass.len < 1 && inBar % 4 === 2 ? 12 : 0;
        this.bass(cur.chord[0] - 12 + oct, t, d.bass.len * (d.bass.len > 1 ? spb * 4 : 1), d.bass.vol, out);
      }
      if (d.drums) {
        const dr = d.drums, v = dr.vol;
        if (dr.kick && dr.kick[inBar] === 'x') this.kick(t, v, out);
        if (dr.snare && dr.snare[inBar] === 'x') this.snare(t, v * 0.55, out);
        if (dr.hat && dr.hat[inBar] === 'x') s.noise({ t, dur: 0.045, f0: 7500, ftype: 'highpass', Q: 0.7, peak: v * (inBar % 2 ? 0.12 : 0.2), out });
        if (dr.tom && dr.tom[inBar] === 'x' && (step / 16) % 4 >= 3) {
          s.tone({ t, type: 'sine', f0: 140 - (inBar % 4) * 20, f1: 60, dur: 0.3, peak: v * 0.8, out });
        }
      }
    }
    pad(notes, t, dur, p, out) {
      const c = this.s.ctx;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(p.cutoff * 0.6, t);
      f.frequency.linearRampToValueAtTime(p.cutoff, t + dur * 0.5);
      f.frequency.linearRampToValueAtTime(p.cutoff * 0.7, t + dur);
      f.Q.value = 0.6;
      const g = c.createGain();
      const a = Math.min(1.6, dur * 0.35);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p.vol, t + a);
      g.gain.setValueAtTime(p.vol, t + dur - 0.2);
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.4);
      f.connect(g);
      g.connect(out);
      const sg = c.createGain();
      sg.gain.value = 0.5;
      g.connect(sg);
      sg.connect(this.s.verbIn);
      for (const m of notes) {
        for (const det of [-7, 7]) {
          const o = c.createOscillator();
          o.type = p.type;
          o.frequency.value = mtof(m + p.oct - 12);
          o.detune.value = det;
          o.connect(f);
          o.start(t);
          o.stop(t + dur + 1.6);
        }
      }
    }
    bass(m, t, dur, vol, out) {
      const c = this.s.ctx;
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(220, t + Math.min(0.3, dur));
      f.Q.value = 3;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
      o.connect(f);
      f.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
    kick(t, v, out) {
      this.s.tone({ t, type: 'sine', f0: 150, f1: 42, glide: 0.12, dur: 0.32, peak: v, out });
      this.s.noise({ t, dur: 0.02, f0: 3000, ftype: 'highpass', peak: v * 0.2, out });
    }
    snare(t, v, out) {
      this.s.noise({ t, dur: 0.18, f0: 1800, Q: 0.6, peak: v, out, verb: 0.2 });
      this.s.tone({ t, type: 'triangle', f0: 200, f1: 150, dur: 0.1, peak: v * 0.5, out });
    }
  }

  G.sound = new Sound();
})(window.G);
