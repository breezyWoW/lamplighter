// Проверка уровней: корректность карт и достижимость ключевых точек
// с реальной физикой героя (прыжок, двойной прыжок, рывок).
// Запуск: node tools/validate.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
class Path2D {
  moveTo() {}
  lineTo() {}
  quadraticCurveTo() {}
  closePath() {}
}
const ctx = { window: {}, Path2D, console, Math, performance: { now: () => 0 } };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['util.js', 'data.js', 'physics.js', 'levels.js', 'world.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'src', f), 'utf8'), ctx, { filename: f });
}
const G = ctx.G;
const T = G.T, P = G.PHYS;

function simulate(world, sx, sy, plan, target) {
  const b = { x: sx - 10, y: sy - 36, w: 20, h: 36, vx: 0, vy: 0, onGround: true, dropT: 0 };
  const dt = 1 / 120;
  let dir0 = Math.sign(target.x - sx) || plan.dir || 0;
  if (plan.run) b.vx = dir0 * P.run;
  let jumping = false;
  let djUsed = !plan.dj;
  let dashUsed = !plan.dash;
  let dashT = 0, dashDir = 0;
  if (plan.drop) {
    b.dropT = 0.22;
    b.onGround = false;
  } else if (plan.jump) {
    b.vy = -P.jumpV;
    jumping = true;
    b.onGround = false;
  }
  let t = 0;
  let left = false;
  while (t < 3.2) {
    t += dt;
    b.dropT -= dt;
    const dx = target.x - (b.x + b.w / 2);
    let dir = Math.abs(dx) > 3 ? Math.sign(dx) : 0;
    if (plan.walkOff && !left) dir = dir0;
    if (!dashUsed && !b.onGround && (plan.dash === 'early' ? t > 0.06 : b.vy > -60) && (plan.dash !== 'afterdj' || djUsed)) {
      dashUsed = true;
      dashT = P.dashT;
      dashDir = dir || dir0 || 1;
    }
    if (dashT > 0) {
      dashT -= dt;
      b.vx = dashDir * P.dashV;
      b.vy = 0;
      if (dashT <= 0) b.vx = dashDir * P.run * 0.85;
    } else {
      const target_v = dir * P.run;
      const acc = b.onGround ? (dir ? P.accG : P.decG) : dir ? P.accA : P.decA;
      b.vx = b.vx < target_v ? Math.min(b.vx + acc * dt, target_v) : Math.max(b.vx - acc * dt, target_v);
      if (jumping && plan.hold && t > plan.hold && b.vy < 0) {
        b.vy *= P.jumpCut;
        jumping = false;
      }
      if (b.vy >= 0) jumping = false;
      if (!djUsed && !b.onGround && (plan.dj === 'early' ? t > 0.22 : b.vy > -40)) {
        djUsed = true;
        b.vy = -P.djV;
        jumping = true;
      }
      let gr = b.vy < 0 ? P.grav : P.gravFall;
      if (jumping && Math.abs(b.vy) < 140) gr *= 0.55;
      b.vy = Math.min(b.vy + gr * dt, P.maxFall);
    }
    G.moveBody(b, world, dt);
    if (!b.onGround) left = true;
    const hb = { x: b.x + 4, y: b.y + 6, w: b.w - 8, h: b.h - 8 };
    if (world.hazardOverlap(hb) || b.y > world.ph + 40) return null;
    if (b.onGround && left && t > 0.03) {
      return { tx: Math.floor((b.x + b.w / 2) / T), ty: Math.floor((b.y + b.h) / T) - 1 };
    }
    if (b.onGround && !left && t > 0.6) return null;
  }
  return null;
}

function analyze(def, abilities) {
  const errors = [];
  const rows = def.map;
  const w0 = rows[0].length;
  rows.forEach((r, i) => {
    if (r.length !== w0) errors.push(`строка ${i}: длина ${r.length} ≠ ${w0}`);
  });
  const world = new G.World(def);
  const W = world.w, H = world.h;
  const S = G.World.TILES;
  const isNode = (tx, ty) => {
    if (tx < 0 || tx >= W || ty < 1 || ty >= H - 1) return false;
    const below = world.tile(tx, ty + 1);
    if (!(below === S.SOLID || below === S.ONEWAY || below === S.GATE)) return false;
    const a = world.tile(tx, ty), a2 = world.tile(tx, ty - 1);
    const free = (t) => t === S.AIR || t === S.ONEWAY || t === -1 || t === S.GATE;
    if (!free(a) || !free(a2)) return false;
    if (world.isHazardTile(tx, ty) || world.isHazardTile(tx, ty - 1)) return false;
    if (below === S.GATE) return false;
    return true;
  };
  // проверки маркеров
  const groundNeeded = 'PLCMESpBQacdefgijkl';
  for (const m of world.markers) {
    if (groundNeeded.includes(m.ch) && !(world.solid(m.tx, m.ty + 1) || world.oneway(m.tx, m.ty + 1)))
      errors.push(`маркер ${m.ch} (${m.tx},${m.ty}) висит в воздухе`);
  }
  const start = world.markers.find((m) => m.ch === 'P');
  if (!start) errors.push('нет точки старта P');
  const key = (x, y) => y * W + x;
  const visited = new Set();
  const queue = [];
  const push = (x, y) => {
    const k = key(x, y);
    if (!visited.has(k) && isNode(x, y)) {
      visited.add(k);
      queue.push([x, y]);
    }
  };
  push(start.tx, start.ty);
  const nodes = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isNode(x, y)) nodes.push([x, y]);
  const plans = [
    { walkOff: true },
    { jump: true },
    { jump: true, hold: 0.12 },
    { jump: true, run: true },
    { jump: true, dash: 'apex' },
    { jump: true, dash: 'early', run: true },
    { walkOff: true, dash: 'early' },
  ];
  if (abilities.double)
    plans.push({ jump: true, dj: 'apex' }, { jump: true, dj: 'apex', dash: 'afterdj' }, { jump: true, dj: 'early', dash: 'afterdj', run: true }, { jump: true, run: true, dj: 'apex' });
  let sims = 0;
  while (queue.length) {
    const [x, y] = queue.shift();
    // ходьба
    for (const d of [-1, 1]) if (isNode(x + d, y)) push(x + d, y);
    // спрыгивание с платформы
    if (world.oneway(x, y + 1)) {
      const r = simulate(world, x * T + T / 2, (y + 1) * T, { drop: true }, { x: x * T + T / 2 });
      sims++;
      if (r) push(r.tx, r.ty);
    }
    for (const [nx, ny] of nodes) {
      if (visited.has(key(nx, ny))) continue;
      const dx = nx - x, dy = ny - y;
      if (Math.abs(dx) > 13 || dy < -9 || dy > 16 || (dx === 0 && dy === 0)) continue;
      const target = { x: nx * T + T / 2, y: (ny + 1) * T };
      for (const plan of plans) {
        if (plan.walkOff && dy <= 0) continue;
        for (const off of [0, 9, -9]) {
          sims++;
          const r = simulate(world, x * T + T / 2 + off, (y + 1) * T, plan, target);
          if (r) push(r.tx, r.ty);
          if (visited.has(key(nx, ny))) break;
        }
        if (visited.has(key(nx, ny))) break;
      }
    }
  }
  const reach = (tx, ty) => {
    for (let ddx = -2; ddx <= 2; ddx++) for (let ddy = -1; ddy <= 0; ddy++) if (visited.has(key(tx + ddx, ty + ddy))) return true;
    return false;
  };
  const checks = [];
  for (const m of world.markers) {
    if ('LCMES'.includes(m.ch)) checks.push({ name: m.ch, x: m.tx, y: m.ty, ok: reach(m.tx, m.ty) });
  }
  if (def.boss) {
    const B = world.markers.find((m) => m.ch === 'B');
    checks.push({ name: 'арена', x: B.tx, y: B.ty, ok: reach(B.tx, B.ty) });
    if (!world.markers.find((m) => m.ch === 'B')) errors.push('нет босса');
    if (world.gates.length < 2) errors.push('у арены меньше двух ворот');
  }
  return { errors, checks, nodes: nodes.length, visited: visited.size, sims };
}

let bad = 0;
G.LEVELS.forEach((def, i) => {
  def.index = i;
  const t0 = Date.now();
  const res = analyze(def, { double: def.chapter === 1 });
  const fails = res.checks.filter((c) => !c.ok);
  const status = res.errors.length || fails.length ? 'ОШИБКА' : 'ок';
  if (status !== 'ок') bad++;
  console.log(`${String(i + 1).padStart(2)}. ${def.name.padEnd(18)} ${status}  узлов ${res.visited}/${res.nodes}  симуляций ${res.sims}  ${Date.now() - t0} мс`);
  for (const e of res.errors) console.log('    ! ' + e);
  for (const c of fails) console.log(`    ✗ недостижимо: ${c.name} (${c.x},${c.y})`);
});
if (process.argv.includes('--print')) {
  const n = +process.argv[process.argv.indexOf('--print') + 1];
  console.log(G.LEVELS[n].map.join('\n'));
}
process.exit(bad ? 1 : 0);
