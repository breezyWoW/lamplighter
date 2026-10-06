'use strict';
// Физика: столкновения прямоугольников с тайловой картой.
(function (G) {
  const T = (G.T = 32);
  G.VW = 960;
  G.VH = 540;

  G.PHYS = {
    grav: 2000,
    gravFall: 2450,
    maxFall: 900,
    run: 250,
    accG: 2800,
    accA: 2000,
    decG: 3400,
    decA: 1300,
    jumpV: 760,
    djV: 660,
    jumpCut: 0.42,
    coyote: 0.1,
    buffer: 0.13,
    dashT: 0.18,
    dashV: 730,
    dashCD: 0.4,
    pogoV: 640,
  };

  // b: {x,y,w,h,vx,vy,dropT}; world: {solid(tx,ty), oneway(tx,ty)}
  G.moveBody = function (b, world, dt) {
    b.hitL = b.hitR = b.hitC = false;
    if (b.vx !== 0) {
      b.x += b.vx * dt;
      const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.01) / T);
      if (b.vx > 0) {
        const tx = Math.floor((b.x + b.w) / T);
        for (let ty = y0; ty <= y1; ty++) {
          if (world.solid(tx, ty)) {
            b.x = tx * T - b.w;
            b.hitR = true;
            break;
          }
        }
      } else {
        const tx = Math.floor(b.x / T);
        for (let ty = y0; ty <= y1; ty++) {
          if (world.solid(tx, ty)) {
            b.x = (tx + 1) * T;
            b.hitL = true;
            break;
          }
        }
      }
      if (b.hitL || b.hitR) b.vx = 0;
    }
    const wasBottom = b.y + b.h;
    b.y += b.vy * dt;
    b.onGround = false;
    b.onOneway = false;
    const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
    if (b.vy >= 0) {
      const ty = Math.floor((b.y + b.h) / T);
      for (let tx = x0; tx <= x1; tx++) {
        if (world.solid(tx, ty)) {
          b.y = ty * T - b.h;
          b.vy = 0;
          b.onGround = true;
          b.onOneway = false;
          break;
        }
        if (!(b.dropT > 0) && world.oneway(tx, ty) && wasBottom <= ty * T + 0.5) {
          b.y = ty * T - b.h;
          b.vy = 0;
          b.onGround = true;
          b.onOneway = true;
        }
      }
    } else {
      const ty = Math.floor(b.y / T);
      for (let tx = x0; tx <= x1; tx++) {
        if (world.solid(tx, ty)) {
          b.y = (ty + 1) * T;
          b.vy = 0;
          b.hitC = true;
          break;
        }
      }
    }
  };

  // Стоит ли тело на твёрдой опоре прямо сейчас (без перемещения)
  G.groundBelow = function (b, world) {
    const ty = Math.floor((b.y + b.h + 1) / T);
    const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
    for (let tx = x0; tx <= x1; tx++) if (world.solid(tx, ty) || world.oneway(tx, ty)) return true;
    return false;
  };
})(window.G);
