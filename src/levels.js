'use strict';
// Уровни: две главы по пять уровней. Карты собираются командами построителя.
// Легенда: # земля, = платформа, ^ шипы, v шипы на потолке, ~ вода/лава, D ворота арены,
// P старт, L фонарь, E выход, M торговец, C сундук, p горшок, S табличка, o светильник,
// B босс, Q Великий Фонарь, a–l враги (см. G.ENEMY_LETTERS).
(function (G) {
  class B {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.g = [];
      for (let y = 0; y < h; y++) this.g.push(new Array(w).fill('.'));
    }
    set(x, y, c) {
      if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.g[y][x] = c;
      return this;
    }
    rect(x, y, w, h, c = '#') {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c);
      return this;
    }
    wall(x, w = 2) {
      return this.rect(x, 0, w, this.h);
    }
    ground(x0, x1, top) {
      return this.rect(x0, top, x1 - x0 + 1, this.h - top);
    }
    liquid(x0, x1, top) {
      return this.rect(x0, top, x1 - x0 + 1, this.h - top, '~');
    }
    plat(x, y, w) {
      return this.rect(x, y, w, 1, '=');
    }
    spikes(x, y, w) {
      return this.rect(x, y, w, 1, '^');
    }
    spikesDown(x, y, w) {
      return this.rect(x, y, w, 1, 'v');
    }
    gate(x, y0, h) {
      return this.rect(x, y0, 1, h, 'D');
    }
    // маркеры: строка вида "P4,16 L13,16 a47,14"
    m(spec) {
      for (const tok of spec.trim().split(/\s+/)) {
        const c = tok[0];
        const [x, y] = tok.slice(1).split(',').map(Number);
        this.set(x, y, c);
      }
      return this;
    }
    rows() {
      return this.g.map((r) => r.join(''));
    }
  }

  const LEVELS = [];

  // ================= ГЛАВА I =================
  // 1-1 Опушка Тумана — обучение
  {
    const b = new B(170, 22);
    b.wall(0).wall(168);
    b.ground(2, 26, 17).ground(27, 31, 15).liquid(32, 35, 18).ground(36, 75, 15);
    b.plat(58, 12, 3).plat(62, 9, 3).rect(66, 6, 6, 2);
    b.ground(76, 79, 18).spikes(76, 17, 4);
    b.ground(80, 96, 15).liquid(97, 103, 18).ground(104, 125, 15);
    b.ground(126, 132, 13).ground(133, 150, 11).ground(151, 167, 15);
    b.m('P4,16 S7,16 S10,16 L13,16 o24,16 S30,14 S38,14 p42,14 a47,14 p53,14 C69,5 b70,10 S74,14');
    b.m('a88,14 S94,14 L107,14 S110,14 a116,14 c122,14 a138,10 b140,6 C145,10 S155,14 p158,14 E162,14');
    LEVELS.push({
      name: 'Опушка Тумана', chapter: 0, theme: 'mist', map: b.rows(),
      signs: [
        '{left} {right} — идти.  {jump} — прыжок (держите, чтобы взлететь выше).  {attack} — удар.  {dash} — рывок.  {spell} — заклинание.  {heal} — лечение.  Esc — пауза и настройка клавиш.',
        'Фонари — ваши убежища. Подойдите и нажмите {up}, чтобы зажечь и отдохнуть. После гибели вы вернётесь к последнему фонарю.',
        'Чёрная вода обжигает. Падение в неё отнимет здоровье и вернёт вас на край.',
        '{attack} — удар.  {up} + {attack} — удар вверх.  {down} + {attack} в прыжке — удар вниз.',
        'Удар вниз по врагу или шипам подбрасывает вас вверх. Используйте это!',
        '{dash} — рывок. Во время рывка вы неуязвимы. Прыжок {jump}, затем рывок {dash} — так перелетают широкие пропасти.',
        '{heal} — фляга света (лечение).  {spell} — Пламя души: удары по врагам копят душу, заряд стоит 33.  {up} + {spell} — световой столп.',
        '{inventory} — снаряжение. Оружие и броню ищите в сундуках и у торговцев. Каждое оружие ощущается по-своему.',
      ],
      chests: ['w:daggers', 'sparks:80'],
    });
  }

  // 1-2 Корневые Тропы
  {
    const b = new B(200, 30);
    b.wall(0).wall(198);
    b.ground(2, 24, 10).ground(25, 28, 13).ground(29, 32, 16).ground(33, 36, 19).ground(37, 40, 22);
    b.ground(41, 71, 24).liquid(72, 77, 24).ground(78, 122, 24);
    b.rect(41, 6, 70, 9);
    b.spikes(52, 23, 4).plat(51, 20, 6).plat(74, 21, 2);
    b.ground(123, 165, 9);
    b.plat(112, 21, 3).plat(117, 18, 3).plat(112, 15, 3).plat(117, 12, 3).plat(112, 9, 3);
    b.ground(166, 171, 13).spikes(166, 12, 6).plat(168, 7, 2);
    b.ground(172, 197, 9);
    b.m('P4,9 L9,9 p14,9 b20,5 d35,18 a46,23 o60,15 c64,23 C84,23 o90,15 a95,23 b100,19 L105,23 o115,23');
    b.m('C60,5 p70,5 b80,2 p90,5 M128,8 L132,8 b145,4 d152,8 p176,8 c182,8 E192,8');
    LEVELS.push({
      name: 'Корневые Тропы', chapter: 0, theme: 'roots', map: b.rows(),
      chests: ['sparks:120', 'w:whip'],
      shop: [['w:spear', 180], ['a:leather', 150], ['flask', 260]],
    });
  }

  // 1-3 Грибные Своды
  {
    const b = new B(190, 34);
    b.rect(0, 0, 190, 2).wall(0).wall(188);
    b.ground(2, 25, 26).rect(2, 2, 19, 14);
    b.ground(21, 40, 26).spikes(26, 25, 8).plat(27, 22, 2).plat(31, 22, 2).rect(21, 2, 20, 4);
    b.ground(41, 46, 23).ground(47, 52, 20).ground(53, 58, 17).ground(59, 70, 14).rect(41, 2, 30, 4);
    b.ground(71, 100, 14).rect(71, 2, 30, 7);
    b.rect(101, 2, 10, 7);
    b.ground(101, 139, 30).liquid(140, 145, 30).ground(146, 150, 30).rect(111, 2, 40, 16);
    b.plat(142, 27, 2).rect(118, 22, 5, 1).plat(114, 26, 3);
    b.ground(151, 158, 27).ground(159, 166, 24).ground(167, 187, 21).rect(151, 2, 37, 10);
    b.m('P4,25 L9,25 o16,25 e37,25 b50,12 d56,16 C66,13 a78,13 p85,13 f92,13 C98,13');
    b.m('L106,29 o112,18 C120,21 e125,29 b128,22 e135,29 o148,29 f162,23 d176,20 E183,20');
    LEVELS.push({
      name: 'Грибные Своды', chapter: 0, theme: 'fungal', map: b.rows(),
      chests: ['a:chain', 'w:frost', 'flask'],
    });
  }

  // 1-4 Затопленная Чаща
  {
    const b = new B(210, 28);
    b.wall(0).wall(208);
    b.ground(2, 22, 18).liquid(23, 28, 21).plat(25, 16, 2);
    b.ground(29, 44, 18).liquid(45, 52, 21).plat(47, 15, 2).plat(50, 13, 2);
    b.ground(53, 66, 15);
    b.liquid(67, 80, 21).rect(69, 17, 2, 11).rect(73, 15, 2, 13).rect(77, 17, 2, 11);
    b.ground(81, 100, 18);
    b.liquid(101, 114, 21).plat(103, 17, 3).plat(107, 14, 3).plat(111, 11, 3);
    b.ground(115, 135, 9).ground(136, 141, 13).ground(142, 150, 17);
    b.liquid(151, 170, 21).plat(154, 16, 2).plat(159, 14, 2).plat(164, 16, 3);
    b.ground(171, 207, 18);
    b.m('P4,17 L10,17 o12,17 p16,17 c38,17 b49,9 M57,14 L62,14 b75,10 p84,17 f90,17 o95,17 p97,17');
    b.m('C118,8 o125,8 c128,8 L139,12 e146,16 C159,13 f180,17 b186,12 d190,17 E202,17');
    LEVELS.push({
      name: 'Затопленная Чаща', chapter: 0, theme: 'drowned', map: b.rows(),
      chests: ['a:moon', 'sparks:200'],
      shop: [['w:scythe', 380], ['a:wanderer', 300], ['flask', 420]],
    });
  }

  // 1-5 Сердце Рощи — Хранитель Корней
  {
    const b = new B(150, 26);
    b.wall(0).wall(148).rect(0, 0, 150, 2).rect(60, 2, 47, 2).rect(107, 2, 20, 1);
    b.ground(2, 30, 18);
    b.ground(31, 44, 20).spikes(31, 19, 14).plat(33, 16, 2).plat(37, 14, 2).plat(41, 16, 2);
    b.ground(45, 147, 18);
    b.rect(74, 0, 3, 14).gate(76, 14, 4).rect(77, 0, 30, 5).rect(107, 0, 3, 14).gate(107, 14, 4);
    b.plat(82, 14, 4).plat(99, 14, 4);
    b.m('P4,17 L8,17 a16,17 b22,12 f28,17 b38,9 c52,17 C58,17 S64,17 L68,17 o71,17 B95,17 p120,17 o125,17 E132,17 p138,17');
    LEVELS.push({
      name: 'Сердце Рощи', chapter: 0, theme: 'heart', map: b.rows(),
      signs: ['За вратами спит Хранитель Корней. Отдохните у фонаря — бой будет долгим.'],
      chests: ['w:ember'],
      boss: 'warden',
      drops: ['w:rootmaul', 'a:warden'],
    });
  }

  // ================= ГЛАВА II =================
  // 2-1 Пепельные Врата
  {
    const b = new B(200, 30);
    b.wall(0).wall(198);
    b.ground(2, 25, 22).ground(26, 40, 16);
    b.liquid(41, 54, 24).plat(43, 15, 3).plat(49, 13, 3);
    b.ground(55, 85, 16).rect(79, 10, 4, 6);
    b.ground(86, 90, 20).liquid(91, 99, 24).plat(94, 17, 2).ground(100, 130, 20);
    b.ground(131, 136, 17).ground(137, 142, 13).ground(143, 160, 9).ground(161, 197, 18);
    b.m('P4,21 L9,21 p14,21 S18,21 o22,21 i36,15 h48,8 o58,15 C62,15 g72,15 j80,9');
    b.m('L103,19 o108,19 i112,19 i118,19 h124,13 j150,8 g156,8 C165,17 h172,12 o180,17 E191,17');
    LEVELS.push({
      name: 'Пепельные Врата', chapter: 1, theme: 'gates', map: b.rows(),
      signs: ['Крылья мотылька: нажмите {jump} ещё раз в воздухе. Стены цитадели высоки.'],
      chests: ['w:thunder', 'sparks:300'],
    });
  }

  // 2-2 Кузня Угасших
  {
    const b = new B(200, 30);
    b.rect(0, 0, 200, 3).wall(0).wall(198);
    b.ground(2, 24, 24).liquid(25, 28, 24).ground(29, 32, 24).liquid(33, 37, 24).ground(38, 41, 24).liquid(42, 45, 24).ground(46, 70, 24);
    b.ground(71, 76, 20).ground(77, 82, 16).ground(83, 90, 12);
    b.ground(91, 117, 24);
    b.rect(111, 3, 40, 12).spikesDown(119, 15, 3).spikesDown(136, 15, 4);
    b.liquid(118, 122, 24).ground(123, 129, 24).liquid(130, 135, 24).ground(136, 141, 24).liquid(142, 146, 24).ground(147, 150, 24);
    b.liquid(151, 180, 24).plat(154, 20, 3).plat(160, 17, 3).plat(166, 20, 3).plat(172, 17, 3).plat(177, 20, 3);
    b.ground(181, 197, 24);
    b.m('P4,23 L9,23 o14,23 i31,23 h36,17 p48,23 o52,23 l60,23 p64,23 o68,23 k86,11 C89,11');
    b.m('M97,23 L102,23 o107,23 g126,23 i139,23 h165,12 h176,12 o186,23 E192,23');
    LEVELS.push({
      name: 'Кузня Угасших', chapter: 1, theme: 'forge', map: b.rows(),
      chests: ['a:ash'],
      shop: [['w:void', 900], ['a:thorn', 750], ['flask', 600]],
    });
  }

  // 2-3 Мост Вздохов
  {
    const b = new B(210, 28);
    b.wall(0).wall(208);
    b.ground(2, 20, 16);
    b.rect(21, 16, 12, 2).rect(37, 16, 10, 2).rect(53, 16, 8, 2).rect(26, 18, 2, 10).rect(41, 18, 2, 10).rect(56, 18, 2, 10);
    b.ground(61, 66, 11);
    b.rect(67, 16, 17, 2).rect(74, 18, 2, 10);
    b.rect(87, 15, 2, 1).rect(92, 13, 2, 1).rect(97, 15, 2, 1).rect(102, 13, 2, 1).rect(107, 15, 2, 1);
    b.ground(111, 130, 14);
    b.rect(131, 16, 9, 2).rect(144, 16, 11, 2).rect(160, 16, 11, 2).rect(135, 18, 2, 10).rect(149, 18, 2, 10).rect(165, 18, 2, 10);
    b.ground(171, 207, 14);
    b.m('P4,15 L9,15 o15,15 g29,15 h40,10 j58,15 C64,10 k78,15 h100,7 L115,13 o120,13 j127,13');
    b.m('g146,15 g163,15 C168,15 o178,13 k185,13 i192,13 E202,13');
    LEVELS.push({
      name: 'Мост Вздохов', chapter: 1, theme: 'bridge', map: b.rows(),
      chests: ['w:sunlance', 'flask'],
    });
  }

  // 2-4 Багровые Залы
  {
    const b = new B(200, 32);
    b.rect(0, 0, 200, 2).wall(0).wall(198);
    b.ground(2, 24, 26).ground(25, 29, 23).ground(30, 34, 20).ground(35, 39, 17).ground(40, 80, 14).rect(51, 2, 30, 5);
    b.ground(81, 120, 28);
    b.plat(112, 24, 3).plat(117, 21, 3).plat(112, 18, 3).plat(117, 15, 3);
    b.ground(121, 165, 13).ground(166, 197, 20);
    b.m('P4,25 L9,25 o16,25 j46,13 p55,13 g60,13 k72,13 p77,13 L84,27 l98,27 C107,27');
    b.m('j132,12 i138,12 M146,12 L150,12 o155,12 g176,19 k188,19 E194,19');
    LEVELS.push({
      name: 'Багровые Залы', chapter: 1, theme: 'halls', map: b.rows(),
      chests: ['a:royal'],
      shop: [['w:crusher', 1100], ['flask', 700]],
    });
  }

  // 2-5 Трон Пепла — Пепельный Король
  {
    const b = new B(128, 26);
    b.rect(0, 0, 128, 2).wall(0).wall(126);
    b.ground(2, 36, 18).liquid(37, 54, 18).plat(39, 15, 3).plat(45, 13, 3).plat(51, 15, 3);
    b.ground(55, 125, 18);
    b.rect(74, 2, 3, 12).gate(76, 14, 4).rect(77, 2, 33, 3).rect(110, 2, 3, 12).gate(110, 14, 4);
    b.plat(82, 13, 4).plat(103, 13, 4);
    b.m('P4,17 L8,17 o14,17 g20,17 k28,17 h46,8 C58,17 S64,17 L69,17 o72,17 Q93,17 B100,17 o118,17 o122,17');
    LEVELS.push({
      name: 'Трон Пепла', chapter: 1, theme: 'throne', map: b.rows(),
      signs: ['Здесь, на троне из пепла, ждёт Король, укравший рассвет. Да не погаснет ваш фонарь.'],
      chests: ['sparks:500'],
      boss: 'king',
      drops: [],
    });
  }

  LEVELS.forEach((l, i) => (l.index = i));
  G.LEVELS = LEVELS;
  G.LevelBuilder = B;
})(window.G);
