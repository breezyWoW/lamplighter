'use strict';
// Игровые данные: оружие, броня, враги, темы оформления уровней.
(function (G) {
  // kind — форма оружия (влияет на отрисовку и анимацию удара)
  // dmg — урон, rate — пауза между ударами (с), reach — дальность, arc — ширина дуги,
  // stam — расход выносливости, knock — отбрасывание, heavy — пробивает щиты
  G.WEAPONS = {
    rusty: {
      name: 'Ржавый клинок', kind: 'sword', len: 30, dmg: 20, rate: 0.36, reach: 60, arc: 50, stam: 10, knock: 1,
      blade: '#b7bec7', glow: '#dfe9ff',
      desc: 'Клинок, найденный у погасшего фонаря. Простой, надёжный, без капризов.',
    },
    daggers: {
      name: 'Клыки Тени', kind: 'dagger', len: 20, dmg: 12, rate: 0.19, reach: 46, arc: 42, stam: 6, knock: 0.5,
      blade: '#9aa0c8', glow: '#b9a8ff', special: 'crit',
      desc: 'Парные кинжалы ночных охотников. Каждый удар может стать критическим.',
      specialText: '25% шанс критического удара ×2.2',
    },
    spear: {
      name: 'Копьё Рассвета', kind: 'spear', len: 52, dmg: 23, rate: 0.44, reach: 92, arc: 24, stam: 12, knock: 1.1,
      blade: '#e2d2a4', glow: '#ffe7a8', special: 'pierce',
      desc: 'Длинное копьё стражей опушки. Бьёт далеко и пробивает щиты.',
      specialText: 'Пробивает щиты, большая дальность',
    },
    whip: {
      name: 'Терновый бич', kind: 'whip', len: 18, dmg: 15, rate: 0.42, reach: 116, arc: 22, stam: 11, knock: 0.6,
      blade: '#6f3f5a', glow: '#ff7aa8', special: 'bleed',
      desc: 'Плеть из колючей лозы. Раны от неё не заживают — накопленное кровотечение взрывается.',
      specialText: '3 попадания вызывают кровотечение (+45 урона)',
    },
    frost: {
      name: 'Рапира Инея', kind: 'rapier', len: 36, dmg: 17, rate: 0.27, reach: 68, arc: 30, stam: 8, knock: 0.7,
      blade: '#bfe9ff', glow: '#8fe6ff', special: 'frost',
      desc: 'Тонкий клинок, покрытый вечным инеем. Замедляет всё, чего коснётся.',
      specialText: 'Замедляет врагов на 40%',
    },
    scythe: {
      name: 'Серп Жнеца', kind: 'scythe', len: 44, dmg: 27, rate: 0.5, reach: 78, arc: 80, stam: 15, knock: 1.2,
      blade: '#a9b3a0', glow: '#c8ff9a', special: 'lifesteal',
      desc: 'Изогнутое лезвие старого садовника. Каждый взмах возвращает немного жизни.',
      specialText: 'Восстанавливает 15% нанесённого урона',
    },
    ember: {
      name: 'Тлеющий меч', kind: 'sword', len: 34, dmg: 25, rate: 0.38, reach: 62, arc: 52, stam: 11, knock: 1,
      blade: '#d58a5a', glow: '#ff9a3c', special: 'burn',
      desc: 'В трещинах клинка до сих пор теплится жар древней кузни.',
      specialText: 'Поджигает врагов (урон со временем)',
    },
    rootmaul: {
      name: 'Молот Хранителя', kind: 'hammer', len: 44, dmg: 58, rate: 0.82, reach: 72, arc: 84, stam: 26, knock: 2.2, heavy: true,
      blade: '#7e6a4a', glow: '#8fffd8', special: 'quake',
      desc: 'Узловатый корень, окаменевший в сердце рощи. Удар по земле порождает волну.',
      specialText: 'Боковой удар на земле выпускает ударную волну',
    },
    thunder: {
      name: 'Громовой топор', kind: 'axe', len: 38, dmg: 38, rate: 0.6, reach: 64, arc: 64, stam: 19, knock: 1.6, heavy: true,
      blade: '#9fb2c9', glow: '#8fc8ff', special: 'chain',
      desc: 'Топор, в который однажды ударила молния. Она так и не ушла.',
      specialText: 'Молния перескакивает на 2 ближайших врагов',
    },
    sunlance: {
      name: 'Солнечная глефа', kind: 'glaive', len: 54, dmg: 34, rate: 0.48, reach: 96, arc: 34, stam: 14, knock: 1.2,
      blade: '#ffd27a', glow: '#ffb347', special: 'burn',
      desc: 'Глефа последнего рассвета. Пробивает щиты и обжигает.',
      specialText: 'Пробивает щиты и поджигает',
      pierce: true,
    },
    void: {
      name: 'Клинок Бездны', kind: 'greatsword', len: 46, dmg: 44, rate: 0.5, reach: 72, arc: 62, stam: 16, knock: 1.5, heavy: true,
      blade: '#5b4b7a', glow: '#b48cff', special: 'soul',
      desc: 'Клинок, выкованный из тишины между звёздами. Жадно пьёт души.',
      specialText: 'Удвоенный сбор души',
    },
    crusher: {
      name: 'Сокрушитель', kind: 'maul', len: 50, dmg: 82, rate: 0.95, reach: 76, arc: 90, stam: 30, knock: 2.8, heavy: true,
      blade: '#5e5550', glow: '#ff7a3c', special: 'quake',
      desc: 'Кузнечный молот великанов. Медленный, но ничто не устоит.',
      specialText: 'Ударная волна, ломает любую защиту',
    },
  };
  G.WEAPON_ORDER = ['rusty', 'daggers', 'spear', 'whip', 'frost', 'scythe', 'ember', 'rootmaul', 'thunder', 'sunlance', 'void', 'crusher'];

  // look — внешний вид персонажа: плащ, отделка, шарф, украшение
  G.ARMORS = {
    rags: {
      name: 'Рваный плащ', hp: 0, def: 0, stam: 0, speed: 0,
      look: { cloak: '#2a2f3d', trim: '#4b5163', scarf: '#c0472f', extra: null },
      desc: 'Всё, что осталось от прежнего фонарщика. Греет память, но не тело.',
    },
    leather: {
      name: 'Плащ следопыта', hp: 15, def: 6, stam: 10, speed: 0,
      look: { cloak: '#3b3226', trim: '#7a6347', scarf: '#d58b3a', extra: 'strap' },
      desc: 'Прочная кожа и много карманов. Любимый плащ лесных охотников.',
    },
    chain: {
      name: 'Кольчуга стража', hp: 30, def: 14, stam: 0, speed: -0.05,
      look: { cloak: '#3a4048', trim: '#9aa3ad', scarf: '#5b7fae', extra: 'pauldron' },
      desc: 'Тяжёлая кольчуга погибшей стражи. Замедляет, но держит удар.',
      specialText: 'Скорость −5%',
    },
    wanderer: {
      name: 'Одеяние странника', hp: 10, def: 4, stam: 35, speed: 0.06,
      look: { cloak: '#2d4a46', trim: '#7fbfae', scarf: '#e0d27a', extra: 'hat' },
      desc: 'Лёгкая ткань для долгих дорог. Рывки восстанавливаются быстрее.',
      special: 'dash', specialText: 'Скорость +6%, рывок перезаряжается быстрее',
    },
    moon: {
      name: 'Лунное облачение', hp: 20, def: 8, stam: 10, speed: 0,
      look: { cloak: '#232845', trim: '#bfc8ff', scarf: '#8fa0ff', extra: 'crescent' },
      desc: 'Сотканное из лунного света. После удара дольше сохраняет неуязвимость.',
      special: 'iframes', specialText: 'Неуязвимость после удара +50%',
    },
    warden: {
      name: 'Кора Хранителя', hp: 50, def: 20, stam: 15, speed: -0.03,
      look: { cloak: '#3a3324', trim: '#8fd8a8', scarf: '#5fae7a', extra: 'antlers' },
      desc: 'Живая кора с плеч Хранителя Корней. Медленно залечивает раны.',
      special: 'regen', specialText: 'Восстанавливает 1 ед. здоровья в секунду',
    },
    ash: {
      name: 'Пепельная мантия', hp: 25, def: 10, stam: 15, speed: 0,
      look: { cloak: '#3a2d2a', trim: '#c7a07a', scarf: '#ff8a3c', extra: 'hood' },
      desc: 'Мантия жрецов цитадели. Защищает от огня и усиливает связь с душой.',
      special: 'fireres', specialText: 'Огонь наносит вдвое меньше урона, душа +30%',
    },
    thorn: {
      name: 'Латы терний', hp: 40, def: 18, stam: 0, speed: -0.06,
      look: { cloak: '#2f2430', trim: '#b76a8a', scarf: '#8f2f4f', extra: 'thorns' },
      desc: 'Шипастые латы. Каждый, кто ударит тебя, пожалеет об этом.',
      special: 'thorns', specialText: 'Возвращает 40% полученного урона',
    },
    royal: {
      name: 'Доспех Вечного Пламени', hp: 60, def: 26, stam: 20, speed: -0.04,
      look: { cloak: '#2a1a14', trim: '#ffc861', scarf: '#ff5a2a', extra: 'crown' },
      desc: 'Церемониальный доспех королевской гвардии. Горит, но не сгорает.',
      special: 'fireres', specialText: 'Огонь наносит вдвое меньше урона, душа +30%',
    },
  };
  G.ARMOR_ORDER = ['rags', 'leather', 'chain', 'wanderer', 'moon', 'warden', 'ash', 'thorn', 'royal'];

  // Характеристики врагов
  G.ENEMY_STATS = {
    crawler: { name: 'Ползучий тлен', hp: 30, dmg: 14, sparks: 6 },
    moth: { name: 'Пепельный мотылёк', hp: 22, dmg: 14, sparks: 7 },
    charger: { name: 'Рогатый жук', hp: 58, dmg: 20, sparks: 13 },
    spitter: { name: 'Плевун', hp: 34, dmg: 14, sparks: 9 },
    hopper: { name: 'Грибной прыгун', hp: 42, dmg: 16, sparks: 11 },
    husk: { name: 'Страж-щитоносец', hp: 85, dmg: 24, sparks: 20 },
    ashknight: { name: 'Пепельный рыцарь', hp: 140, dmg: 30, sparks: 38 },
    wisp: { name: 'Огненный дух', hp: 46, dmg: 24, sparks: 24 },
    bomber: { name: 'Тлеющий жук', hp: 32, dmg: 38, sparks: 20 },
    archer: { name: 'Костяной лучник', hp: 52, dmg: 24, sparks: 28 },
    mage: { name: 'Пепельный жрец', hp: 74, dmg: 26, sparks: 34 },
    golem: { name: 'Магмовый голем', hp: 260, dmg: 36, sparks: 80 },
  };
  G.ENEMY_LETTERS = {
    a: 'crawler', b: 'moth', c: 'charger', d: 'spitter', e: 'hopper', f: 'husk',
    g: 'ashknight', h: 'wisp', i: 'bomber', j: 'archer', k: 'mage', l: 'golem',
  };

  // Темы уровней
  G.THEMES = {
    mist: {
      chapter: 0, bg: 'forest', seed: 11,
      sky: ['#0c1d27', '#1e4049', '#3b6b6b'], fog: '#3f6f70', layers: ['#2a5054', '#1d3d43', '#142e34', '#0c2026'],
      rock: '#0c1418', rockLight: '#16252b', rimDeep: '#1c3a3d', rimMid: '#2f625c', rimEdge: '#6fbfa3',
      grass: ['#1d473b', '#2b6a55', '#46967a'], tip: '#a8eccd', ambTop: '#8eb0b8', ambBot: '#465a66',
      accent: '#8fe8d4', liquid: { top: '#69d6c9', mid: '#12383d', deep: '#061418', glow: '#4fc4b8' },
      motes: 'firefly', decor: 'forest', grade: [0.97, 1.02, 1.04], sat: 0.96, music: 'grove',
    },
    roots: {
      chapter: 0, bg: 'forest', seed: 23,
      sky: ['#0a1a17', '#173a30', '#2f5a45'], fog: '#365e4a', layers: ['#244a3c', '#1a3a2f', '#122b23', '#0b1f19'],
      rock: '#0c1311', rockLight: '#18241f', rimDeep: '#203a2c', rimMid: '#36603f', rimEdge: '#9ccf7a',
      grass: ['#1f4a2f', '#2f6d3e', '#4f9a52'], tip: '#d8f0a0', ambTop: '#8faa8c', ambBot: '#43544a',
      accent: '#e8d27a', liquid: { top: '#7fd6a0', mid: '#123a2a', deep: '#061510', glow: '#5fc48a' },
      motes: 'firefly', decor: 'forest', grade: [1.0, 1.02, 0.98], sat: 0.98, music: 'grove',
    },
    fungal: {
      chapter: 0, bg: 'cave', seed: 37,
      sky: ['#120c1f', '#22183a', '#352a52'], fog: '#3e2f5e', layers: ['#2c2350', '#211b3f', '#18142f', '#100d22'],
      rock: '#0f0c16', rockLight: '#1c1728', rimDeep: '#2a2140', rimMid: '#43356a', rimEdge: '#b58ff0',
      grass: ['#2a2350', '#3d3175', '#6650a8'], tip: '#e0b8ff', ambTop: '#8a7fb0', ambBot: '#3c3558',
      accent: '#ff8fe0', liquid: { top: '#c08fff', mid: '#24164a', deep: '#0a0618', glow: '#a070ff' },
      motes: 'spores', decor: 'fungal', grade: [1.02, 0.98, 1.06], sat: 1.02, music: 'cave',
    },
    drowned: {
      chapter: 0, bg: 'forest', seed: 41,
      sky: ['#081420', '#122a40', '#1f4462'], fog: '#2a4f70', layers: ['#1d3c58', '#152f47', '#0f2437', '#0a1a29'],
      rock: '#0a1118', rockLight: '#142230', rimDeep: '#1a3247', rimMid: '#2a5070', rimEdge: '#7fb8e0',
      grass: ['#173a4a', '#215266', '#3a7a90'], tip: '#a8dcf0', ambTop: '#7f9cb8', ambBot: '#344660',
      accent: '#8fd0ff', liquid: { top: '#6fc2ff', mid: '#0f2f4f', deep: '#04101c', glow: '#4fa0e0' },
      motes: 'rain', decor: 'forest', grade: [0.96, 1.0, 1.08], sat: 0.94, music: 'cave',
    },
    heart: {
      chapter: 0, bg: 'forest', seed: 53,
      sky: ['#0b1514', '#1a3130', '#3c5040'], fog: '#4f6248', layers: ['#2f4a40', '#223a33', '#182c27', '#0f1f1b'],
      rock: '#0d1210', rockLight: '#1a221d', rimDeep: '#22362c', rimMid: '#3a5a44', rimEdge: '#e8c46a',
      grass: ['#21402f', '#30603f', '#5a9050'], tip: '#ffe08a', ambTop: '#a0a888', ambBot: '#465048',
      accent: '#ffd76a', liquid: { top: '#8fe0b0', mid: '#123a2a', deep: '#061510', glow: '#6fd09a' },
      motes: 'firefly', decor: 'forest', grade: [1.03, 1.01, 0.96], sat: 1.0, music: 'grove',
    },
    gates: {
      chapter: 1, bg: 'citadel', seed: 67,
      sky: ['#140a12', '#3a1520', '#6e2a24'], fog: '#6a2c2a', layers: ['#4a2028', '#36171f', '#261117', '#190b10'],
      rock: '#120a0a', rockLight: '#221414', rimDeep: '#3a1a16', rimMid: '#6a2c1e', rimEdge: '#ff9a5a',
      grass: ['#3a2a26', '#57403a', '#7a5a4a'], tip: '#c8a088', ambTop: '#b88a86', ambBot: '#5a3a40',
      accent: '#ffb070', liquid: { top: '#ffb347', mid: '#a0300c', deep: '#3a0a04', glow: '#ff7a1a' },
      motes: 'embers', decor: 'ruins', grade: [1.06, 0.98, 0.94], sat: 1.0, music: 'citadel',
    },
    forge: {
      chapter: 1, bg: 'hall', seed: 79,
      sky: ['#160806', '#3a140a', '#6a2a0e'], fog: '#7a3416', layers: ['#4a1e10', '#36160c', '#261009', '#190a06'],
      rock: '#130a07', rockLight: '#241410', rimDeep: '#3f1a0e', rimMid: '#7a3414', rimEdge: '#ffb45a',
      grass: ['#3a2a20', '#5a4030', '#7a5840'], tip: '#ffb070', ambTop: '#c09070', ambBot: '#5a3828',
      accent: '#ffc070', liquid: { top: '#ffd06a', mid: '#c0400c', deep: '#4a0c02', glow: '#ff8a1a' },
      motes: 'embers', decor: 'forge', grade: [1.08, 0.98, 0.9], sat: 1.04, music: 'citadel',
    },
    bridge: {
      chapter: 1, bg: 'citadel', seed: 83,
      sky: ['#0e0d12', '#26222c', '#4a3a40'], fog: '#5a4a50', layers: ['#3a3038', '#2a242c', '#1e1a20', '#141116'],
      rock: '#0f0d10', rockLight: '#1d1a1e', rimDeep: '#2e2628', rimMid: '#4e3e3e', rimEdge: '#e0a080',
      grass: ['#34302e', '#4a4440', '#6a605a'], tip: '#b0a49a', ambTop: '#a49aa4', ambBot: '#4a4250',
      accent: '#ff8a6a', liquid: { top: '#ff9a4a', mid: '#8a2a0c', deep: '#2a0804', glow: '#ff6a1a' },
      motes: 'ash', decor: 'ruins', grade: [1.02, 0.99, 1.0], sat: 0.86, music: 'citadel',
    },
    halls: {
      chapter: 1, bg: 'hall', seed: 97,
      sky: ['#12060a', '#2e0c14', '#521822'], fog: '#5e1a24', layers: ['#40121c', '#300e16', '#220a10', '#16060a'],
      rock: '#110709', rockLight: '#211014', rimDeep: '#3a1018', rimMid: '#6a1e28', rimEdge: '#ff7a7a',
      grass: ['#3a2026', '#542e36', '#74404a'], tip: '#d08a90', ambTop: '#b08088', ambBot: '#542e3a',
      accent: '#ff6a6a', liquid: { top: '#ffb347', mid: '#a0300c', deep: '#3a0a04', glow: '#ff7a1a' },
      motes: 'embers', decor: 'halls', grade: [1.06, 0.96, 0.96], sat: 1.02, music: 'citadel',
    },
    throne: {
      chapter: 1, bg: 'hall', seed: 101,
      sky: ['#0d0906', '#251a0e', '#4a3214'], fog: '#5a4018', layers: ['#3a2a14', '#2a1e0e', '#1e150a', '#140e06'],
      rock: '#100c08', rockLight: '#201a12', rimDeep: '#3a2a12', rimMid: '#6a4a1a', rimEdge: '#ffd27a',
      grass: ['#3a3020', '#544430', '#746040'], tip: '#e8c890', ambTop: '#b8a080', ambBot: '#544430',
      accent: '#ffd27a', liquid: { top: '#ffd06a', mid: '#c0400c', deep: '#4a0c02', glow: '#ff8a1a' },
      motes: 'embers', decor: 'halls', grade: [1.06, 1.0, 0.9], sat: 1.0, music: 'citadel',
    },
  };

  G.CHAPTERS = [
    { num: 'I', name: 'Сумрачная Роща', sub: 'Где свет уснул под корнями' },
    { num: 'II', name: 'Пепельная Цитадель', sub: 'Где пламя стало тюремщиком' },
  ];

  // Версия игры — видна на титульном экране, чтобы было понятно, что загрузилась свежая сборка
  G.VERSION = '1.5';

  // Стоимость повышения уровня
  G.levelCost = (lvl) => Math.floor(70 * Math.pow(1.17, lvl - 1));
})(window.G);

// Проставить идентификаторы
(function (G) {
  for (const k in G.WEAPONS) G.WEAPONS[k].id = k;
  for (const k in G.ARMORS) G.ARMORS[k].id = k;
})(window.G);
