'use strict';
// Мир уровня: тайлы, столкновения, контуры местности, декор, жидкости.
(function (G) {
  const U = G.U, T = G.T, gfx = G.gfx;
  const AIR = 0, SOLID = 1, ONEWAY = 2, SPIKE = 3, SPIKED = 4, LIQUID = 5, GATE = 6;

  class World {
    constructor(def) {
      this.def = def;
      this.theme = G.THEMES[def.theme];
      const rows = def.map;
      this.h = rows.length;
      this.w = Math.max(...rows.map((r) => r.length));
      this.pw = this.w * T;
      this.ph = this.h * T;
      this.tiles = new Uint8Array(this.w * this.h);
      this.markers = [];
      this.gateClosed = false;
      this.gateOpen = 1;
      this.seed = this.theme.seed * 1000 + (def.index || 0) * 37;
      for (let y = 0; y < this.h; y++) {
        const row = rows[y];
        for (let x = 0; x < this.w; x++) {
          const ch = x < row.length ? row[x] : row[row.length - 1];
          let t = AIR;
          switch (ch) {
            case '#': t = SOLID; break;
            case '=': t = ONEWAY; break;
            case '^': t = SPIKE; break;
            case 'v': t = SPIKED; break;
            case '~': t = LIQUID; break;
            case 'D': t = GATE; break;
            case '.': case ' ': break;
            default: this.markers.push({ ch, tx: x, ty: y });
          }
          this.tiles[y * this.w + x] = t;
        }
      }
      this.buildTerrain();
      this.buildFeatures();
      this.buildDecor();
    }

    tile(tx, ty) {
      if (tx < 0 || tx >= this.w || ty < 0 || ty >= this.h) return -1;
      return this.tiles[ty * this.w + tx];
    }
    solid(tx, ty) {
      if (tx < 0 || tx >= this.w || ty < 0) return true;
      if (ty >= this.h) return false;
      const t = this.tiles[ty * this.w + tx];
      return t === SOLID || (t === GATE && this.gateClosed);
    }
    oneway(tx, ty) {
      return this.tile(tx, ty) === ONEWAY;
    }
    isHazardTile(tx, ty) {
      const t = this.tile(tx, ty);
      return t === SPIKE || t === SPIKED || t === LIQUID;
    }
    solidAt(px, py) {
      return this.solid(Math.floor(px / T), Math.floor(py / T));
    }
    groundAt(px, py) {
      const tx = Math.floor(px / T), ty = Math.floor(py / T);
      return this.solid(tx, ty) || this.oneway(tx, ty);
    }

    hazardOverlap(r) {
      const x0 = Math.floor(r.x / T), x1 = Math.floor((r.x + r.w) / T);
      const y0 = Math.floor(r.y / T), y1 = Math.floor((r.y + r.h) / T);
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          const t = this.tile(tx, ty);
          let hz = null;
          if (t === SPIKE) hz = { x: tx * T + 4, y: ty * T + 14, w: T - 8, h: T - 14 };
          else if (t === SPIKED) hz = { x: tx * T + 4, y: ty * T, w: T - 8, h: T - 14 };
          else if (t === LIQUID) {
            const top = this.tile(tx, ty - 1) === LIQUID ? 0 : 12;
            hz = { x: tx * T, y: ty * T + top, w: T, h: T - top };
          }
          if (hz && U.overlap(r, hz)) return true;
        }
      }
      return false;
    }

    spikeOverlap(r) {
      const x0 = Math.floor(r.x / T), x1 = Math.floor((r.x + r.w) / T);
      const y0 = Math.floor(r.y / T), y1 = Math.floor((r.y + r.h) / T);
      for (let ty = y0; ty <= y1; ty++)
        for (let tx = x0; tx <= x1; tx++) {
          const t = this.tile(tx, ty);
          if (t === SPIKE && U.overlap(r, { x: tx * T, y: ty * T + 6, w: T, h: T - 6 })) return true;
        }
      return false;
    }

    isSafeStand(b) {
      const ty = Math.floor((b.y + b.h + 1) / T);
      const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
      for (let tx = x0; tx <= x1; tx++) if (this.tile(tx, ty) !== SOLID) return false;
      for (let tx = x0 - 1; tx <= x1 + 1; tx++)
        for (let yy = ty - 2; yy <= ty; yy++) if (this.isHazardTile(tx, yy)) return false;
      return true;
    }

    los(x0, y0, x1, y1) {
      const d = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.ceil(d / 12);
      for (let i = 1; i < n; i++) {
        const k = i / n;
        if (this.solidAt(U.lerp(x0, x1, k), U.lerp(y0, y1, k))) return false;
      }
      return true;
    }

    // Найти ближайший пол под точкой
    floorBelow(px, py, maxTiles = 20) {
      const tx = Math.floor(px / T);
      for (let ty = Math.floor(py / T); ty < Math.min(this.h, Math.floor(py / T) + maxTiles); ty++) {
        if (this.solid(tx, ty) || this.oneway(tx, ty)) return ty * T;
      }
      return null;
    }

    // ---------- контуры местности ----------
    buildTerrain() {
      const PAD = 3, W = this.w + PAD * 2, H = this.h + PAD * 2;
      const sol = (x, y) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return false;
        const tx = x - PAD, ty = y - PAD;
        if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return true;
        return this.tiles[ty * this.w + tx] === SOLID;
      };
      const key = (x, y) => y * (W + 1) + x;
      const out = new Map();
      const edges = [];
      const add = (x0, y0, x1, y1, dir) => {
        const e = { x0, y0, x1, y1, dir, used: false };
        edges.push(e);
        const k = key(x0, y0);
        let arr = out.get(k);
        if (!arr) out.set(k, (arr = []));
        arr.push(e);
      };
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          if (!sol(x, y)) continue;
          if (!sol(x, y - 1)) add(x, y, x + 1, y, 0);
          if (!sol(x + 1, y)) add(x + 1, y, x + 1, y + 1, 1);
          if (!sol(x, y + 1)) add(x + 1, y + 1, x, y + 1, 2);
          if (!sol(x - 1, y)) add(x, y + 1, x, y, 3);
        }
      const loops = [];
      for (const e0 of edges) {
        if (e0.used) continue;
        const pts = [];
        let e = e0;
        let guard = 0;
        while (e && !e.used && guard++ < 200000) {
          e.used = true;
          pts.push([e.x0, e.y0, e.dir]);
          const cand = (out.get(key(e.x1, e.y1)) || []).filter((c) => !c.used);
          if (!cand.length) break;
          if (cand.length === 1) e = cand[0];
          else {
            const pref = [(e.dir + 1) % 4, e.dir, (e.dir + 3) % 4];
            e = null;
            for (const d of pref) {
              const c = cand.find((cc) => cc.dir === d);
              if (c) { e = c; break; }
            }
          }
        }
        // оставить только углы
        const corners = [];
        for (let i = 0; i < pts.length; i++) {
          const prev = pts[(i - 1 + pts.length) % pts.length];
          if (prev[2] !== pts[i][2]) corners.push({ x: (pts[i][0] - PAD) * T, y: (pts[i][1] - PAD) * T, dirOut: pts[i][2], dirIn: prev[2] });
        }
        if (corners.length >= 3) loops.push(corners);
      }
      this.loops = loops;
      this.terrainPath = this.makeSmoothPath(loops);
    }

    makeSmoothPath(loops) {
      const path = new Path2D();
      const DV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      const NRM = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      const AMP = [0.7, 2.6, 3.2, 2.6];
      const seed = this.seed;
      for (const L of loops) {
        const n = L.length;
        const rad = L.map((c, i) => {
          const nx = L[(i + 1) % n], pv = L[(i - 1 + n) % n];
          const lenOut = Math.abs(nx.x - c.x) + Math.abs(nx.y - c.y);
          const lenIn = Math.abs(c.x - pv.x) + Math.abs(c.y - pv.y);
          const convex = c.dirOut === (c.dirIn + 1) % 4;
          return Math.min(convex ? 7 : 5, lenOut / 2, lenIn / 2);
        });
        const inPt = (i) => {
          const c = L[i], d = DV[c.dirIn];
          return [c.x - d[0] * rad[i], c.y - d[1] * rad[i]];
        };
        const outPt = (i) => {
          const c = L[i], d = DV[c.dirOut];
          return [c.x + d[0] * rad[i], c.y + d[1] * rad[i]];
        };
        const s0 = outPt(0);
        path.moveTo(s0[0], s0[1]);
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const a = outPt(i), b = inPt(j);
          const dir = L[i].dirOut;
          const len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
          const steps = Math.max(1, Math.floor(len / 12));
          const nr = NRM[dir], amp = AMP[dir];
          for (let s = 1; s <= steps; s++) {
            const k = s / steps;
            const px = U.lerp(a[0], b[0], k), py = U.lerp(a[1], b[1], k);
            const taper = Math.min(1, Math.min(k, 1 - k) * len / 16);
            const nv = U.noise1((px + py * 1.37) * 0.06, seed) * 0.75 + U.noise1((px - py) * 0.19, seed + 5) * 0.35;
            const disp = s === steps ? 0 : nv * amp * taper;
            path.lineTo(px + nr[0] * disp, py + nr[1] * disp);
          }
          const c = L[j], o = outPt(j);
          path.quadraticCurveTo(c.x, c.y, o[0], o[1]);
        }
        path.closePath();
      }
      return path;
    }

    // ---------- особенности: платформы, шипы, жидкости, ворота ----------
    buildFeatures() {
      this.oneways = [];
      this.spikes = [];
      this.liquidCols = [];
      this.gates = [];
      for (let y = 0; y < this.h; y++) {
        let run = null;
        for (let x = 0; x <= this.w; x++) {
          const t = x < this.w ? this.tile(x, y) : -1;
          if (t === ONEWAY) {
            if (!run) run = { x0: x, x1: x, y };
            else run.x1 = x;
          } else if (run) {
            this.oneways.push(run);
            run = null;
          }
          if (t === SPIKE || t === SPIKED) this.spikes.push({ x, y, up: t === SPIKE });
        }
      }
      for (let x = 0; x < this.w; x++) {
        for (let y = 0; y < this.h; y++) {
          if (this.tile(x, y) === LIQUID && this.tile(x, y - 1) !== LIQUID) {
            let y1 = y;
            while (this.tile(x, y1 + 1) === LIQUID) y1++;
            this.liquidCols.push({ x, y0: y, y1 });
          }
          if (this.tile(x, y) === GATE && this.tile(x, y - 1) !== GATE) {
            let y1 = y;
            while (this.tile(x, y1 + 1) === GATE) y1++;
            this.gates.push({ x, y0: y, y1 });
          }
        }
      }
      // объединить столбцы жидкости в полосы
      this.liquidRuns = [];
      const cols = this.liquidCols.slice().sort((a, b) => a.y0 - b.y0 || a.x - b.x);
      let cur = null;
      for (const c of cols) {
        if (cur && cur.y0 === c.y0 && c.x === cur.x1 + 1) {
          cur.x1 = c.x;
          cur.y1 = Math.max(cur.y1, c.y1);
        } else {
          if (cur) this.liquidRuns.push(cur);
          cur = { x0: c.x, x1: c.x, y0: c.y0, y1: c.y1 };
        }
      }
      if (cur) this.liquidRuns.push(cur);
    }

    // ---------- декор ----------
    buildDecor() {
      const th = this.theme, rng = U.rng(this.seed + 99);
      const ch = th.chapter;
      this.surfaces = [];
      this.props = [];
      this.backProps = [];
      const CH = 16;
      this.surfChunks = [];
      const isOpen = (tx, ty) => {
        const t = this.tile(tx, ty);
        return t === AIR || t === -1;
      };
      for (let y = 1; y < this.h; y++)
        for (let x = 0; x < this.w; x++) {
          if (this.tile(x, y) !== SOLID) continue;
          const above = this.tile(x, y - 1);
          if (above === AIR) {
            const blades = [];
            const nb = ch === 0 ? (th.decor === 'fungal' ? 4 : 6) : 3;
            for (let i = 0; i < nb; i++) {
              const tall = rng() < 0.15;
              blades.push({
                x: x * T + (i + rng()) * (T / nb), h: (ch === 0 ? 5 + rng() * 9 : 3 + rng() * 6) * (tall ? 1.7 : 1),
                lean: (rng() - 0.5) * 4, c: Math.floor(rng() * 3), ph: rng() * 6,
              });
            }
            const s = { x, y, blades };
            this.surfaces.push(s);
            const ci = Math.floor(x / CH);
            (this.surfChunks[ci] = this.surfChunks[ci] || []).push(s);
            // реквизит на поверхности
            const r = rng();
            const px = x * T + 6 + rng() * (T - 12), py = y * T;
            if (!isOpen(x, y - 2)) continue;
            if (th.decor === 'forest') {
              if (r < 0.07) this.props.push({ k: 'fern', x: px, y: py, s: 0.8 + rng() * 0.6, seed: rng() * 10 });
              else if (r < 0.12) this.props.push({ k: 'shroom', x: px, y: py, s: 0.6 + rng() * 0.6, seed: rng() * 10, glow: true });
              else if (r < 0.17) this.props.push({ k: 'stone', x: px, y: py, s: 0.6 + rng() * 0.8, seed: rng() * 10 });
              else if (r < 0.2) this.props.push({ k: 'flower', x: px, y: py, s: 0.8 + rng() * 0.4, seed: rng() * 10, glow: true });
            } else if (th.decor === 'fungal') {
              if (r < 0.2) this.props.push({ k: 'shroom', x: px, y: py, s: 0.8 + rng() * 1.0, seed: rng() * 10, glow: true });
              else if (r < 0.25) this.props.push({ k: 'crystalS', x: px, y: py, s: 0.6 + rng() * 0.6, seed: rng() * 10, glow: true });
              else if (r < 0.3) this.props.push({ k: 'stone', x: px, y: py, s: 0.6 + rng() * 0.8, seed: rng() * 10 });
            } else {
              if (r < 0.12) this.props.push({ k: 'rubble', x: px, y: py, s: 0.7 + rng() * 0.7, seed: rng() * 10 });
              else if (r < 0.16) this.props.push({ k: 'skull', x: px, y: py, s: 0.8 + rng() * 0.3, seed: rng() * 10 });
              else if (r < 0.21) this.props.push({ k: 'candle', x: px, y: py, s: 0.8 + rng() * 0.4, seed: rng() * 10, glow: true });
              else if (r < 0.24) this.props.push({ k: 'sword', x: px, y: py, s: 0.9 + rng() * 0.3, seed: rng() * 10 });
            }
          }
          if (this.tile(x, y + 1) === AIR && y + 1 < this.h) {
            const r = rng();
            const px = x * T + 4 + rng() * (T - 8), py = (y + 1) * T;
            if (th.decor === 'forest') {
              if (r < 0.22) this.props.push({ k: 'vine', x: px, y: py, len: 14 + rng() * 50, seed: rng() * 10, glow: rng() < 0.3 });
            } else if (th.decor === 'fungal') {
              if (r < 0.2) this.props.push({ k: 'spore', x: px, y: py, len: 10 + rng() * 36, seed: rng() * 10, glow: true });
            } else {
              if (r < 0.07) this.props.push({ k: 'chain', x: px, y: py, len: 30 + rng() * 80, seed: rng() * 10 });
              else if (r < 0.16) this.props.push({ k: 'stalactite', x: px, y: py, len: 8 + rng() * 18, seed: rng() * 10 });
            }
          }
        }
      // источники света по маркерам 'o'
      for (const m of this.markers) {
        if (m.ch !== 'o') continue;
        const px = m.tx * T + T / 2;
        const floor = this.solid(m.tx, m.ty + 1);
        const ceil = this.solid(m.tx, m.ty - 1);
        if (ch === 0) this.props.push({ k: 'crystal', x: px, y: floor ? (m.ty + 1) * T : ceil ? m.ty * T : m.ty * T + T / 2, hang: !floor && ceil, s: 1, seed: rng() * 10, glow: true, big: true });
        else this.props.push({ k: 'brazier', x: px, y: (m.ty + 1) * T, s: 1, seed: rng() * 10, glow: true, big: true });
      }
      this.props.sort((a, b) => a.x - b.x);
      // задний план внутри уровня
      let bx = 4 + rng() * 6;
      while (bx < this.w - 2) {
        const tx = Math.floor(bx);
        let gy = null;
        for (let ty = 2; ty < this.h; ty++) if (this.tile(tx, ty) === SOLID && this.tile(tx, ty - 1) === AIR) { gy = ty; break; }
        if (gy !== null) {
          const kind = ch === 0 ? (th.decor === 'fungal' ? 'bigshroom' : 'trunk') : th.decor === 'halls' ? (rng() < 0.5 ? 'pillar' : 'window') : rng() < 0.6 ? 'pillar' : 'statue';
          this.backProps.push({ k: kind, x: tx * T + rng() * T, y: gy * T, w: 30 + rng() * 40, seed: rng() * 100 });
        }
        bx += 7 + rng() * 9;
      }
    }

    // ---------- рисование ----------
    ensurePattern(ctx) {
      if (!this.pattern || this.patternCtx !== ctx) {
        this.pattern = gfx.makeRockPattern(ctx, this.theme);
        this.patternCtx = ctx;
      }
    }

    drawBackProps(x, view, t) {
      const th = this.theme;
      const col = U.mix(th.layers[3], th.rock, 0.3);
      for (const p of this.backProps) {
        if (p.x < view.x - 200 || p.x > view.x + view.w + 200) continue;
        x.save();
        x.globalAlpha = 0.85;
        x.fillStyle = col;
        x.strokeStyle = col;
        const rng = U.rng(Math.floor(p.seed * 1000));
        if (p.k === 'trunk') {
          const w = p.w;
          x.beginPath();
          x.moveTo(p.x - w * 1.3, p.y + 2);
          x.quadraticCurveTo(p.x - w * 0.5, p.y - 20, p.x - w * 0.45, p.y - 80);
          x.lineTo(p.x - w * 0.4, -10);
          x.lineTo(p.x + w * 0.4, -10);
          x.lineTo(p.x + w * 0.45, p.y - 80);
          x.quadraticCurveTo(p.x + w * 0.5, p.y - 20, p.x + w * 1.3, p.y + 2);
          x.fill();
          x.lineWidth = 3;
          for (let i = 0; i < 3; i++) {
            const by = p.y - 120 - rng() * 300, d = rng() < 0.5 ? -1 : 1;
            x.beginPath();
            x.moveTo(p.x + d * w * 0.3, by);
            x.quadraticCurveTo(p.x + d * w * 1.5, by - 30, p.x + d * w * 2.4, by - 10 - rng() * 40);
            x.stroke();
          }
        } else if (p.k === 'bigshroom') {
          const h = 90 + p.w * 2;
          x.beginPath();
          x.moveTo(p.x - 7, p.y + 2);
          x.quadraticCurveTo(p.x - 4, p.y - h / 2, p.x - 4, p.y - h);
          x.lineTo(p.x + 4, p.y - h);
          x.quadraticCurveTo(p.x + 4, p.y - h / 2, p.x + 7, p.y + 2);
          x.fill();
          x.beginPath();
          x.ellipse(p.x, p.y - h, p.w * 1.2, p.w * 0.6, 0, Math.PI, U.TAU);
          x.fill();
        } else if (p.k === 'pillar') {
          const w = p.w * 0.9;
          x.fillRect(p.x - w / 2, -10, w, p.y + 12);
          x.fillRect(p.x - w * 0.7, p.y - 16, w * 1.4, 16);
          x.globalAlpha = 0.5;
          x.fillStyle = U.shade(col, 0.6);
          x.fillRect(p.x - w / 2 + 4, -10, 4, p.y);
        } else if (p.k === 'statue') {
          const h = 110;
          x.fillRect(p.x - 18, p.y - 30, 36, 30);
          x.beginPath();
          x.moveTo(p.x - 14, p.y - 30);
          x.lineTo(p.x - 10, p.y - h + 20);
          x.lineTo(p.x + 10, p.y - h + 20);
          x.lineTo(p.x + 14, p.y - 30);
          x.fill();
          x.beginPath();
          x.arc(p.x, p.y - h + 10, 11, 0, U.TAU);
          x.fill();
          x.fillRect(p.x + 8, p.y - h + 10, 4, 70);
        } else if (p.k === 'window') {
          x.fillRect(p.x - 34, p.y - 260, 68, 260);
        }
        x.restore();
      }
    }

    drawTerrain(x, view) {
      const th = this.theme;
      this.ensurePattern(x);
      x.save();
      x.fillStyle = this.pattern;
      x.fill(this.terrainPath);
      x.clip(this.terrainPath);
      x.lineJoin = 'round';
      x.globalAlpha = 0.45;
      x.strokeStyle = th.rimDeep;
      x.lineWidth = 30;
      x.stroke(this.terrainPath);
      x.globalAlpha = 0.7;
      x.strokeStyle = th.rimMid;
      x.lineWidth = 9;
      x.stroke(this.terrainPath);
      x.globalAlpha = 1;
      x.strokeStyle = th.rimEdge;
      x.lineWidth = 2.2;
      x.stroke(this.terrainPath);
      x.restore();
    }

    drawFeatures(x, view, t) {
      const th = this.theme, ch = th.chapter;
      const vx0 = view.x - 64, vx1 = view.x + view.w + 64, vy0 = view.y - 64, vy1 = view.y + view.h + 64;
      // односторонние платформы
      for (const r of this.oneways) {
        const x0 = r.x0 * T, x1 = (r.x1 + 1) * T, y = r.y * T;
        if (x1 < vx0 || x0 > vx1 || y < vy0 || y > vy1) continue;
        if (ch === 0) {
          x.fillStyle = '#2a2018';
          x.fillRect(x0 + 2, y + 2, x1 - x0 - 4, 7);
          x.fillStyle = '#4a3a2a';
          x.fillRect(x0, y, x1 - x0, 4);
          x.fillStyle = th.grass[1];
          x.fillRect(x0, y - 1, x1 - x0, 2);
          x.strokeStyle = '#2a2018';
          x.lineWidth = 2;
          for (const sx of [x0 + 6, x1 - 6]) {
            x.beginPath();
            x.moveTo(sx, y + 8);
            x.lineTo(sx + (sx < x0 + 10 ? -4 : 4), y + 22);
            x.stroke();
          }
          for (let px = x0 + 10; px < x1 - 8; px += 26) {
            x.strokeStyle = th.grass[0];
            x.lineWidth = 1;
            x.beginPath();
            x.moveTo(px, y + 9);
            x.quadraticCurveTo(px + 3, y + 16 + Math.sin(t * 2 + px) * 2, px + 1, y + 22);
            x.stroke();
          }
        } else {
          const g = x.createLinearGradient(0, y, 0, y + 12);
          g.addColorStop(0, U.mix(th.rockLight, th.rimEdge, 0.25));
          g.addColorStop(1, th.rock);
          x.fillStyle = g;
          x.fillRect(x0, y, x1 - x0, 10);
          x.fillStyle = th.rimEdge;
          x.globalAlpha = 0.6;
          x.fillRect(x0, y, x1 - x0, 1.5);
          x.globalAlpha = 1;
          x.fillStyle = '#2a2420';
          for (const sx of [x0 + 4, x1 - 10]) {
            x.beginPath();
            x.moveTo(sx, y + 10);
            x.lineTo(sx + 6, y + 10);
            x.lineTo(sx + 3, y + 18);
            x.fill();
          }
        }
      }
      // шипы
      for (const s of this.spikes) {
        const px = s.x * T, py = s.y * T;
        if (px < vx0 || px > vx1 || py < vy0 || py > vy1) continue;
        x.save();
        x.translate(px + T / 2, s.up ? py + T : py);
        if (!s.up) x.scale(1, -1);
        if (ch === 0) {
          for (let i = 0; i < 3; i++) {
            const ox = (i - 1) * 10 + Math.sin(s.x * 3 + i) * 2;
            const h = 18 + ((s.x * 7 + i * 5) % 7);
            const lean = Math.sin(s.x + i * 2) * 4;
            x.fillStyle = '#2a1a2e';
            x.beginPath();
            x.moveTo(ox - 5, 0);
            x.quadraticCurveTo(ox - 2 + lean * 0.5, -h * 0.6, ox + lean, -h);
            x.quadraticCurveTo(ox + 2 + lean * 0.5, -h * 0.5, ox + 5, 0);
            x.fill();
            x.fillStyle = '#c38bd6';
            x.beginPath();
            x.arc(ox + lean, -h + 1.5, 1.4, 0, U.TAU);
            x.fill();
          }
        } else {
          for (let i = 0; i < 4; i++) {
            const ox = -12 + i * 8;
            const g = x.createLinearGradient(ox - 4, 0, ox + 4, 0);
            g.addColorStop(0, '#5a5550');
            g.addColorStop(0.5, '#c8c0b8');
            g.addColorStop(1, '#3a3532');
            x.fillStyle = g;
            x.beginPath();
            x.moveTo(ox - 4, 0);
            x.lineTo(ox, -20);
            x.lineTo(ox + 4, 0);
            x.fill();
          }
          x.fillStyle = '#2a2420';
          x.fillRect(-T / 2, -3, T, 3);
        }
        x.restore();
      }
      // ворота
      for (const gt of this.gates) {
        const px = gt.x * T, y0 = gt.y0 * T, y1 = (gt.y1 + 1) * T;
        if (px < vx0 || px > vx1) continue;
        const lift = this.gateOpen * (y1 - y0 - 6);
        x.save();
        x.beginPath();
        x.rect(px - 4, y0, T + 8, y1 - y0);
        x.clip();
        const col = ch === 0 ? '#3a2e22' : '#2e2a2a';
        for (let bx = 0; bx < 4; bx++) {
          const gx = px + 4 + bx * 8;
          const g = x.createLinearGradient(gx - 2, 0, gx + 2, 0);
          g.addColorStop(0, col);
          g.addColorStop(0.5, ch === 0 ? '#7a6a50' : '#8a8580');
          g.addColorStop(1, col);
          x.fillStyle = g;
          x.fillRect(gx - 2, y0 - lift, 4, y1 - y0);
          x.beginPath();
          x.moveTo(gx - 3, y1 - lift);
          x.lineTo(gx, y1 - lift + 8);
          x.lineTo(gx + 3, y1 - lift);
          x.fill();
        }
        x.fillStyle = col;
        for (let yy = y0 + 20; yy < y1; yy += 40) x.fillRect(px, yy - lift, T, 5);
        x.restore();
        x.fillStyle = ch === 0 ? '#2a2018' : '#1e1a18';
        x.fillRect(px - 6, y0 - 6, T + 12, 8);
      }
    }

    drawProps(x, view, t, front) {
      const th = this.theme;
      const vx0 = view.x - 80, vx1 = view.x + view.w + 80, vy0 = view.y - 120, vy1 = view.y + view.h + 120;
      for (const p of this.props) {
        if (p.x < vx0) continue;
        if (p.x > vx1) break;
        if (p.y < vy0 || p.y > vy1) continue;
        const sway = Math.sin(t * 1.4 + p.seed * 3) * 0.06;
        switch (p.k) {
          case 'fern':
            x.strokeStyle = th.grass[1];
            x.lineWidth = 1.4;
            for (let i = -2; i <= 2; i++) {
              const a = -Math.PI / 2 + i * 0.35 + sway * 2;
              const L = (12 + (2 - Math.abs(i)) * 4) * p.s;
              x.beginPath();
              x.moveTo(p.x, p.y);
              x.quadraticCurveTo(p.x + Math.cos(a) * L * 0.6, p.y + Math.sin(a) * L * 0.6 - 3, p.x + Math.cos(a) * L, p.y + Math.sin(a) * L * 0.7 + 3);
              x.stroke();
            }
            break;
          case 'shroom': {
            const h = 8 * p.s, r = 5 * p.s;
            x.fillStyle = '#cfc6b8';
            x.fillRect(p.x - 1.2 * p.s, p.y - h, 2.4 * p.s, h);
            x.fillStyle = U.mix(th.accent, '#202030', 0.45);
            x.beginPath();
            x.ellipse(p.x + sway * 10, p.y - h, r, r * 0.6, 0, Math.PI, U.TAU);
            x.fill();
            break;
          }
          case 'stone':
            x.fillStyle = th.rockLight;
            x.beginPath();
            x.ellipse(p.x, p.y - 2 * p.s, 6 * p.s, 3.5 * p.s, 0, Math.PI, U.TAU);
            x.fill();
            break;
          case 'flower':
            x.strokeStyle = th.grass[2];
            x.lineWidth = 1;
            x.beginPath();
            x.moveTo(p.x, p.y);
            x.quadraticCurveTo(p.x + 3, p.y - 8, p.x + sway * 30, p.y - 14 * p.s);
            x.stroke();
            break;
          case 'crystalS':
          case 'crystal': {
            const big = p.k === 'crystal';
            const n = big ? 5 : 3;
            x.save();
            x.translate(p.x, p.y);
            if (p.hang) x.scale(1, -1);
            for (let i = 0; i < n; i++) {
              const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.35;
              const L = (big ? 26 : 12) * (1 - Math.abs(i - (n - 1) / 2) * 0.2) * p.s;
              x.save();
              x.rotate(a + Math.PI / 2);
              const g = x.createLinearGradient(-4, 0, 4, 0);
              g.addColorStop(0, U.shade(th.accent, 0.3));
              g.addColorStop(0.5, U.mix(th.accent, '#ffffff', 0.3));
              g.addColorStop(1, U.shade(th.accent, 0.5));
              x.fillStyle = g;
              x.beginPath();
              x.moveTo(-4, 0);
              x.lineTo(-3, -L * 0.8);
              x.lineTo(0, -L);
              x.lineTo(3, -L * 0.8);
              x.lineTo(4, 0);
              x.fill();
              x.restore();
            }
            x.restore();
            break;
          }
          case 'vine': {
            const L = p.len, sw = Math.sin(t * 1.2 + p.seed) * 4;
            x.strokeStyle = th.grass[0];
            x.lineWidth = 1.6;
            x.beginPath();
            x.moveTo(p.x, p.y);
            x.quadraticCurveTo(p.x + sw * 0.5, p.y + L * 0.5, p.x + sw, p.y + L);
            x.stroke();
            x.fillStyle = th.grass[1];
            for (let k = 0.25; k < 1; k += 0.25) {
              const lx = p.x + sw * k * k, ly = p.y + L * k;
              x.beginPath();
              x.ellipse(lx + 3, ly, 3, 1.4, 0.5, 0, U.TAU);
              x.fill();
            }
            break;
          }
          case 'spore': {
            const L = p.len, sw = Math.sin(t * 1.1 + p.seed) * 3;
            x.strokeStyle = U.mix(th.accent, '#000000', 0.55);
            x.lineWidth = 1;
            x.beginPath();
            x.moveTo(p.x, p.y);
            x.quadraticCurveTo(p.x + sw * 0.5, p.y + L * 0.5, p.x + sw, p.y + L);
            x.stroke();
            break;
          }
          case 'rubble':
            x.fillStyle = th.rockLight;
            for (let i = 0; i < 3; i++) {
              x.beginPath();
              x.ellipse(p.x + (i - 1) * 6 * p.s, p.y - 2, (3 + ((i * 7 + p.seed * 10) % 3)) * p.s, 2.5 * p.s, 0.2 * i, Math.PI, U.TAU);
              x.fill();
            }
            break;
          case 'skull':
            x.fillStyle = '#b8ad9a';
            x.beginPath();
            x.arc(p.x, p.y - 5, 5 * p.s, 0, U.TAU);
            x.fill();
            x.fillRect(p.x - 3 * p.s, p.y - 3, 6 * p.s, 3);
            x.fillStyle = '#1a1410';
            x.fillRect(p.x - 3 * p.s, p.y - 7, 2, 2.5);
            x.fillRect(p.x + 1 * p.s, p.y - 7, 2, 2.5);
            break;
          case 'candle':
            x.fillStyle = '#d8ccb0';
            for (let i = 0; i < 3; i++) x.fillRect(p.x - 6 + i * 5, p.y - (6 + i * 3 % 7) * p.s, 3, (6 + i * 3 % 7) * p.s);
            break;
          case 'sword':
            x.save();
            x.translate(p.x, p.y + 2);
            x.rotate(-0.25 + p.seed * 0.05 - 0.25);
            x.rotate(-Math.PI / 2);
            x.scale(0.8, 0.8);
            gfx.drawWeapon(x, { kind: 'sword', len: 30, blade: '#6a6560' });
            x.restore();
            break;
          case 'chain': {
            const sw = Math.sin(t * 0.9 + p.seed) * 3;
            x.strokeStyle = '#3a3532';
            x.lineWidth = 1.6;
            for (let yy = 0; yy < p.len; yy += 8) {
              const k = yy / p.len;
              x.beginPath();
              x.ellipse(p.x + sw * k, p.y + yy + 4, 2, 4, 0, 0, U.TAU);
              x.stroke();
            }
            break;
          }
          case 'stalactite':
            x.fillStyle = th.rockLight;
            x.beginPath();
            x.moveTo(p.x - 5, p.y);
            x.lineTo(p.x, p.y + p.len);
            x.lineTo(p.x + 5, p.y);
            x.fill();
            break;
          case 'brazier': {
            x.fillStyle = '#2a2420';
            x.fillRect(p.x - 2, p.y - 26, 4, 26);
            x.fillRect(p.x - 8, p.y - 2, 16, 2);
            x.beginPath();
            x.moveTo(p.x - 12, p.y - 30);
            x.lineTo(p.x + 12, p.y - 30);
            x.lineTo(p.x + 7, p.y - 22);
            x.lineTo(p.x - 7, p.y - 22);
            x.fill();
            break;
          }
        }
      }
    }

    drawFront(x, view, t, player) {
      const th = this.theme, ch = th.chapter;
      const CH = 16;
      const c0 = Math.max(0, Math.floor((view.x - 40) / T / CH)), c1 = Math.floor((view.x + view.w + 40) / T / CH);
      const vy0 = view.y - 40, vy1 = view.y + view.h + 40;
      const pcx = player ? player.cx : -9999, pb = player ? player.bottom : -9999;
      // губа поверхности
      x.fillStyle = ch === 0 ? th.grass[1] : U.mix(th.rockLight, '#8a8078', 0.35);
      for (let c = c0; c <= c1; c++) {
        const arr = this.surfChunks[c];
        if (!arr) continue;
        for (const s of arr) {
          const y = s.y * T;
          if (y < vy0 || y > vy1) continue;
          x.fillRect(s.x * T - 0.5, y - 1.5, T + 1, 3);
        }
      }
      // трава
      const cols = th.grass;
      for (let ci = 0; ci < 3; ci++) {
        x.fillStyle = cols[ci];
        x.beginPath();
        for (let c = c0; c <= c1; c++) {
          const arr = this.surfChunks[c];
          if (!arr) continue;
          for (const s of arr) {
            const by = s.y * T;
            if (by < vy0 || by > vy1) continue;
            for (const b of s.blades) {
              if (b.c !== ci) continue;
              let bend = b.lean + Math.sin(t * 1.7 + b.x * 0.05 + b.ph) * 1.6;
              const dx = b.x - pcx;
              if (Math.abs(dx) < 22 && Math.abs(pb - by) < 12) bend += Math.sign(dx || 1) * (22 - Math.abs(dx)) * 0.45;
              const h = b.h;
              x.moveTo(b.x - 1.4, by + 1);
              x.quadraticCurveTo(b.x - 0.8 + bend * 0.3, by - h * 0.55, b.x + bend, by - h);
              x.quadraticCurveTo(b.x + 0.9 + bend * 0.3, by - h * 0.5, b.x + 1.4, by + 1);
            }
          }
        }
        x.fill();
      }
      // жидкости
      for (const r of this.liquidRuns) {
        const x0 = r.x0 * T, x1 = (r.x1 + 1) * T, y0 = r.y0 * T + 10, y1 = (r.y1 + 1) * T;
        if (x1 < view.x - 10 || x0 > view.x + view.w + 10 || y1 < view.y || y0 > view.y + view.h + 20) continue;
        const lq = th.liquid;
        const g = x.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, U.rgba(lq.mid, 0.92));
        g.addColorStop(1, U.rgba(lq.deep, 0.98));
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(x0, y1);
        for (let px = x0; px <= x1; px += 8) x.lineTo(px, y0 + Math.sin(t * 2.2 + px * 0.05) * 1.8 + Math.sin(t * 3.1 - px * 0.11) * 1.1);
        x.lineTo(x1, y1);
        x.closePath();
        x.fill();
      }
    }

    drawEmissive(x, view, t) {
      const th = this.theme;
      const vx0 = view.x - 80, vx1 = view.x + view.w + 80, vy0 = view.y - 120, vy1 = view.y + view.h + 120;
      for (const p of this.props) {
        if (!p.glow || p.x < vx0) continue;
        if (p.x > vx1) break;
        if (p.y < vy0 || p.y > vy1) continue;
        const pulse = 0.75 + Math.sin(t * 2 + p.seed * 4) * 0.25;
        const sway = Math.sin(t * 1.4 + p.seed * 3) * 0.06;
        switch (p.k) {
          case 'shroom': {
            const h = 8 * p.s, r = 5 * p.s;
            gfx.drawGlow(x, p.x + sway * 10, p.y - h - r * 0.2, r * 4, th.accent, 0.45 * pulse);
            x.fillStyle = U.rgba(th.accent, 0.8);
            x.beginPath();
            x.ellipse(p.x + sway * 10, p.y - h, r * 0.85, r * 0.4, 0, Math.PI, U.TAU);
            x.fill();
            break;
          }
          case 'flower':
            gfx.drawGlow(x, p.x + sway * 30, p.y - 14 * p.s, 10, th.tip, 0.7 * pulse);
            break;
          case 'crystalS':
          case 'crystal': {
            const yy = p.hang ? p.y + 12 : p.y - 12;
            gfx.drawGlow(x, p.x, yy, p.k === 'crystal' ? 60 : 24, th.accent, 0.5 * pulse);
            break;
          }
          case 'vine': {
            const sw = Math.sin(t * 1.2 + p.seed) * 4;
            gfx.drawGlow(x, p.x + sw, p.y + p.len + 3, 12, th.tip, 0.8 * pulse);
            x.fillStyle = '#ffffff';
            x.beginPath();
            x.arc(p.x + sw, p.y + p.len + 3, 1.8, 0, U.TAU);
            x.fill();
            break;
          }
          case 'spore': {
            const sw = Math.sin(t * 1.1 + p.seed) * 3;
            gfx.drawGlow(x, p.x + sw, p.y + p.len, 9, th.accent, 0.9 * pulse);
            break;
          }
          case 'candle':
            for (let i = 0; i < 3; i++) {
              const fy = p.y - (6 + i * 3 % 7) * p.s - 3;
              const fl = 1 + Math.sin(t * 17 + i * 2 + p.seed) * 0.15;
              gfx.drawGlow(x, p.x - 4.5 + i * 5, fy, 9 * fl, '#ffb347', 0.8);
              x.fillStyle = '#fff2c0';
              x.beginPath();
              x.ellipse(p.x - 4.5 + i * 5, fy, 1.2, 2.6 * fl, 0, 0, U.TAU);
              x.fill();
            }
            break;
          case 'brazier': {
            const fy = p.y - 32;
            for (let i = 0; i < 5; i++) {
              const ph = t * 6 + i * 1.3 + p.seed;
              const fx = p.x + Math.sin(ph) * 5;
              const hh = 10 + ((Math.sin(ph * 1.7) + 1) * 6);
              x.fillStyle = i % 2 ? 'rgba(255,140,40,0.75)' : 'rgba(255,210,120,0.8)';
              x.beginPath();
              x.moveTo(fx - 5, fy + 2);
              x.quadraticCurveTo(fx - 3, fy - hh * 0.6, fx, fy - hh);
              x.quadraticCurveTo(fx + 3, fy - hh * 0.6, fx + 5, fy + 2);
              x.fill();
            }
            gfx.drawGlow(x, p.x, fy - 6, 46, '#ff8a2a', 0.6 * pulse + 0.2);
            break;
          }
        }
      }
      // поверхность жидкостей
      const lq = th.liquid;
      for (const r of this.liquidRuns) {
        const x0 = r.x0 * T, x1 = (r.x1 + 1) * T, y0 = r.y0 * T + 10;
        if (x1 < view.x - 10 || x0 > view.x + view.w + 10 || y0 < view.y - 30 || y0 > view.y + view.h + 30) continue;
        x.strokeStyle = U.rgba(lq.top, th.chapter === 1 ? 0.95 : 0.6);
        x.lineWidth = th.chapter === 1 ? 3 : 1.6;
        x.beginPath();
        for (let px = x0; px <= x1; px += 8) {
          const yy = y0 + Math.sin(t * 2.2 + px * 0.05) * 1.8 + Math.sin(t * 3.1 - px * 0.11) * 1.1;
          if (px === x0) x.moveTo(px, yy);
          else x.lineTo(px, yy);
        }
        x.stroke();
        if (th.chapter === 1) {
          const g = x.createLinearGradient(0, y0 - 30, 0, y0 + 40);
          g.addColorStop(0, U.rgba(lq.glow, 0));
          g.addColorStop(0.45, U.rgba(lq.glow, 0.35));
          g.addColorStop(1, U.rgba(lq.glow, 0.1));
          x.fillStyle = g;
          x.fillRect(x0, y0 - 30, x1 - x0, 70);
        }
      }
    }

    lights(g, view, t) {
      const th = this.theme;
      const vx0 = view.x - 200, vx1 = view.x + view.w + 200, vy0 = view.y - 200, vy1 = view.y + view.h + 200;
      for (const p of this.props) {
        if (!p.glow || p.x < vx0) continue;
        if (p.x > vx1) break;
        if (p.y < vy0 || p.y > vy1) continue;
        if (p.k === 'crystal') g.addLight(p.x, p.hang ? p.y + 14 : p.y - 14, 190, th.accent, 0.8);
        else if (p.k === 'brazier') g.addLight(p.x, p.y - 36, 230 + Math.sin(t * 9 + p.seed) * 12, '#ff9a4a', 0.9);
        else if (p.k === 'candle') g.addLight(p.x, p.y - 12, 90, '#ffb347', 0.7);
        else if (p.k === 'shroom') g.addLight(p.x, p.y - 10, 60 * p.s, th.accent, 0.5);
        else if (p.k === 'spore' || p.k === 'vine') g.addLight(p.x, p.y + (p.len || 0), 50, th.accent, 0.35);
      }
      const lq = th.liquid;
      for (const r of this.liquidRuns) {
        const x0 = r.x0 * T, x1 = (r.x1 + 1) * T, y0 = r.y0 * T + 10;
        if (x1 < vx0 || x0 > vx1 || y0 < vy0 || y0 > vy1) continue;
        const step = th.chapter === 1 ? 64 : 96;
        for (let px = x0 + step / 2; px < x1; px += step) g.addLight(px, y0, th.chapter === 1 ? 170 : 110, lq.glow, th.chapter === 1 ? 0.75 : 0.35);
      }
    }
  }

  World.TILES = { AIR, SOLID, ONEWAY, SPIKE, SPIKED, LIQUID, GATE };
  G.World = World;
})(window.G);
