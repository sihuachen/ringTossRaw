/* Night Market Ring Toss — 100 single-target levels (10 chapters × 10).
 * Difficulty rises with level: farther target, moving / swaying target,
 * slippery table (the ring skids after landing), and light wind.
 * All player-facing text is English. */
(function (root) {
  'use strict';

  // ── Prize catalog ──────────────────────────────────────────────
  // tier: food (front row) / toy (mid) / rare (back row). points only drive rarity flavour.
  const CATALOG = {
    milktea:   { name: 'Milk Tea',    points: 15,  size: 0.95, tier: 'food' },
    cola:      { name: 'Cola',        points: 10,  size: 0.92, tier: 'food' },
    lemontea:  { name: 'Lemon Tea',   points: 15,  size: 0.95, tier: 'food' },
    skewer:    { name: 'Skewer',      points: 20,  size: 0.90, tier: 'food' },
    tanghulu:  { name: 'Tanghulu',    points: 20,  size: 0.95, tier: 'food' },
    icecream:  { name: 'Ice Cream',   points: 20,  size: 0.98, tier: 'food' },
    lollipop:  { name: 'Lollipop',    points: 15,  size: 0.90, tier: 'food' },
    watermelon:{ name: 'Watermelon',  points: 20,  size: 1.00, tier: 'food' },
    strawberry:{ name: 'Strawberry',  points: 20,  size: 0.88, tier: 'food' },
    popcorn:   { name: 'Popcorn',     points: 15,  size: 0.96, tier: 'food' },
    donut:     { name: 'Donut',       points: 20,  size: 0.92, tier: 'food' },
    cupcake:   { name: 'Cupcake',     points: 20,  size: 0.94, tier: 'food' },

    chick:     { name: 'Chick',       points: 25,  size: 0.92, tier: 'toy' },
    duck:      { name: 'Duck',        points: 25,  size: 0.96, tier: 'toy' },
    frog:      { name: 'Frog',        points: 30,  size: 0.96, tier: 'toy' },
    bunny:     { name: 'Bunny',       points: 35,  size: 1.00, tier: 'toy' },
    bear:      { name: 'Bear',        points: 40,  size: 1.02, tier: 'toy' },
    panda:     { name: 'Panda',       points: 45,  size: 1.04, tier: 'toy' },
    balloon:   { name: 'Balloon',     points: 30,  size: 0.95, tier: 'toy' },
    soccer:    { name: 'Soccer Ball', points: 35,  size: 0.92, tier: 'toy' },
    goldfish:  { name: 'Goldfish',    points: 30,  size: 0.90, tier: 'toy' },
    robot:     { name: 'Robot',       points: 50,  size: 1.02, tier: 'toy' },
    toycar:    { name: 'Toy Car',     points: 40,  size: 1.00, tier: 'toy' },

    dragon:    { name: 'Dragon',      points: 120, size: 1.16, tier: 'rare' },
    unicorn:   { name: 'Unicorn',     points: 130, size: 1.12, tier: 'rare' },
    diamond:   { name: 'Diamond',     points: 180, size: 1.06, tier: 'rare' },
    trophy:    { name: 'Trophy',      points: 220, size: 1.14, tier: 'rare' },
    console:   { name: 'Game Console',points: 140, size: 1.08, tier: 'rare' },
    phone:     { name: 'Phone',       points: 150, size: 1.02, tier: 'rare' },
    redpacket: { name: 'Red Packet',  points: 100, size: 0.98, tier: 'rare' },
    crown:     { name: 'Crown',       points: 200, size: 1.10, tier: 'rare' },
  };
  const ALL_IDS = Object.keys(CATALOG);

  // ── 10 chapters ────────────────────────────────────────────────
  const CHAPTERS = [
    {
      id: 1, name: 'Night Market Basics', tagline: 'Start easy — one prize, five rings.',
      pool: ['milktea', 'cola', 'lemontea', 'skewer', 'tanghulu', 'icecream', 'lollipop', 'watermelon', 'strawberry', 'popcorn', 'donut', 'cupcake'],
      names: ['First Throw', 'Sweet Sip', 'Midnight Snack', 'Lucky Ring', 'Grill Season', 'Steady Hands', 'Cone Zone', 'Melon Patch', 'Second Chance', 'Rising Ringer'],
    },
    {
      id: 2, name: 'Skewer Street', tagline: 'Smoky air, longer throws.',
      pool: ['skewer', 'tanghulu', 'popcorn', 'donut', 'cupcake', 'cola', 'lemontea', 'milktea', 'chick', 'duck', 'frog', 'balloon'],
      names: ['Charcoal Start', 'Skewer Run', 'Smoke & Rings', 'Snack Attack', 'Extra Spice', 'Street Regular', 'Late Bite', 'Longer Shot', 'Corner Stall', 'Street Champ'],
    },
    {
      id: 3, name: 'Fruit Stand', tagline: 'The prize starts to move.',
      pool: ['watermelon', 'strawberry', 'lemontea', 'milktea', 'cola', 'icecream', 'lollipop', 'donut', 'chick', 'duck', 'frog', 'balloon', 'goldfish'],
      names: ['Melon Shake', 'Berry Bounce', 'Citrus Sway', 'Fruit Loop', 'Cold Slice', 'Sweet Glide', 'Juicy Swing', 'Ripe Target', 'Fruit Rush', 'Stall Owner'],
    },
    {
      id: 4, name: 'Toy Kingdom', tagline: 'Toys that will not sit still.',
      pool: ['bear', 'bunny', 'panda', 'frog', 'duck', 'chick', 'balloon', 'soccer', 'toycar', 'robot', 'goldfish', 'popcorn', 'cupcake'],
      names: ['Bear Hug', 'Duck Dodge', 'Frog Hop', 'Bunny Drift', 'Panda Slide', 'Toy Parade', 'Soccer Spin', 'Box Wobble', 'Playtime', 'Toy Tycoon'],
    },
    {
      id: 5, name: 'Bubble Tea', tagline: 'Slick table, slippery rings.',
      pool: ['milktea', 'lemontea', 'cola', 'icecream', 'cupcake', 'donut', 'lollipop', 'popcorn', 'bunny', 'bear', 'balloon', 'goldfish'],
      names: ['First Slip', 'Pearl Drift', 'Half Sugar', 'Icy Floor', 'Cup Slide', 'Bubble Chase', 'Sweet Skid', 'No Ice', 'Cup Holder', 'Tea Boss'],
    },
    {
      id: 6, name: 'General Store', tagline: 'Everything slides a little more.',
      pool: ['balloon', 'soccer', 'toycar', 'bear', 'robot', 'goldfish', 'skewer', 'tanghulu', 'milktea', 'popcorn', 'console', 'redpacket'],
      names: ['Skid Row', 'Slippery Shelf', 'Odd Goods', 'Glass Counter', 'Slide Away', 'Long Slip', 'Shelves Full', 'Slick Bargain', 'Steady Rest', 'Shopkeeper'],
    },
    {
      id: 7, name: 'Goldfish Booth', tagline: 'Wind picks up, fish keep swimming.',
      pool: ['frog', 'chick', 'duck', 'goldfish', 'strawberry', 'lollipop', 'cupcake', 'donut', 'soccer', 'bunny', 'milktea', 'redpacket'],
      names: ['Goldfish Glide', 'Tail Spin', 'Quick Dip', 'Breeze Begins', 'Windy Bowl', 'Fishy Drift', 'Pond Slide', 'Slippery Scale', 'Fast Fin', 'Fishmonger'],
    },
    {
      id: 8, name: 'Trendy Market', tagline: 'Neon lights, fast prizes.',
      pool: ['console', 'phone', 'toycar', 'robot', 'soccer', 'bear', 'panda', 'goldfish', 'milktea', 'popcorn', 'redpacket', 'diamond'],
      names: ['Neon Rush', 'Glide Zone', 'Pixel Drop', 'Fast Lane', 'Phone Spin', 'Console Skid', 'Robot Rock', 'Trend Setter', 'Electro Slide', 'Market Icon'],
    },
    {
      id: 9, name: "Master's Booth", tagline: 'Far, fast, and very slippery.',
      pool: ['dragon', 'unicorn', 'trophy', 'console', 'phone', 'redpacket', 'crown', 'robot', 'panda', 'bear', 'soccer', 'milktea'],
      names: ["Master's Test", 'Deep Throw', 'Quick Target', 'Tail Chase', 'Slick Edge', 'Far Horizon', 'Double Slide', 'Prize Run', 'Final Lesson', 'Master Ringer'],
    },
    {
      id: 10, name: 'Night Market King', tagline: 'Everything at once. Only one crown.',
      pool: ['dragon', 'unicorn', 'diamond', 'trophy', 'console', 'phone', 'redpacket', 'crown', 'robot', 'panda', 'bear', 'soccer', 'toycar', 'milktea', 'goldfish', 'frog'],
      names: ["King's Call", 'Crown Run', 'Far & Fast', 'Ice Table', 'Wind & Slide', 'Royal Chase', 'Diamond Glide', 'Long Shot', 'Last Ring', 'Night Market King'],
    },
  ];

  // ── Helpers ────────────────────────────────────────────────────
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function shuffledPool(chapter) {
    const rng = mulberry32(9001 + chapter.id * 131);
    const arr = chapter.pool.slice();
    for (let k = arr.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [arr[k], arr[j]] = [arr[j], arr[k]];
    }
    return arr;
  }
  const POOL_ORDER = {};
  for (const ch of CHAPTERS) POOL_ORDER[ch.id] = shuffledPool(ch);

  function pickTarget(levelId) {
    const ch = CHAPTERS[Math.floor((levelId - 1) / 10)];
    const i = (levelId - 1) % 10;
    const order = POOL_ORDER[ch.id];
    let id = order[i % order.length];
    if (levelId === 90) id = 'trophy';
    if (levelId === 100) id = 'crown';
    return id;
  }

  // ── Chapter colour themes ──────────────────────────────────────
  const THEME_BASE = {
    stars: '#fff6d8', moon: '#fff0c4', moonShadow: 'rgba(48,20,74,0.9)',
    skyline: '#150a2d', window: 'rgba(255,214,120,0.55)',
    posts: ['#3f2016', '#8a4c2b', '#3a1c13'],
    signBg: '#341a2c', signBorder: '#ffcf66', signText: ['#fff3c4', '#ffbf47'],
    grid: 'rgba(255,214,140,0.10)', trim: 'rgba(255,214,140,0.55)',
    skirtTs: ['#591a2b', '#35101e'], skirtBorder: 'rgba(255,214,140,0.55)',
    ringOutline: '#5c3110',
  };
  const mkTheme = (o) => Object.assign({}, THEME_BASE, o);
  const THEMES = {
    1: mkTheme({
      sky: ['#060316', '#190a38', '#3b1254', '#7a2048'], horizon: 'rgba(255,156,84,0.42)',
      ground: ['#221033', '#0a0416'],
      bokeh: ['#ffd166', '#ff7a9c', '#5eead4', '#ff9f5a', '#b79cff'],
      awning: ['#e94b59', '#ffe7cc'], cloth: ['#5b1c30', '#8d2b3d', '#b03f4a'], clothGlow: 'rgba(255,196,120,0.3)',
      lantern: ['#ff6b5e', '#e23b3f', '#a51f33'],
      bulbs: ['#ffd166', '#ff7aa8', '#5eead4', '#ffa45c', '#c4a1ff'],
      ring: ['#fff5bd', '#ffd35c', '#ffb02e', '#e58a1f'],
      accent: '#ffd166', accent2: '#ff8fb8',
    }),
    2: mkTheme({
      sky: ['#08040f', '#200c22', '#5a1c18', '#b8481f'], horizon: 'rgba(255,138,60,0.5)',
      ground: ['#2a1210', '#0f0505'], skyline: '#1c0a14', window: 'rgba(255,200,110,0.6)',
      bokeh: ['#ffb347', '#ff6b3d', '#ffe07a', '#ff8f5a', '#ffd0a1'],
      awning: ['#ff8a2a', '#3a1f2b'], cloth: ['#7a2412', '#b8431c', '#d9672a'], clothGlow: 'rgba(255,190,90,0.34)',
      posts: ['#2a1610', '#6e3a1e', '#2a1410'], signBg: '#2b1218', signBorder: '#ffb347',
      lantern: ['#ffb347', '#ff8a2a', '#b84a12'],
      bulbs: ['#ffb347', '#ff6b3d', '#ffe07a', '#ff8f5a', '#fff0c2'],
      ring: ['#fff6c4', '#ffd166', '#ff9f3c', '#d96a1f'],
      grid: 'rgba(255,224,170,0.12)', trim: 'rgba(255,205,120,0.6)', skirtTs: ['#4a150c', '#2a0906'],
      accent: '#ffb347', accent2: '#ff6b3d',
    }),
    3: mkTheme({
      sky: ['#04121a', '#0b2c3c', '#1c5560', '#e08a54'], horizon: 'rgba(255,170,110,0.44)',
      ground: ['#0f2a2c', '#040d10'], skyline: '#0a2228', window: 'rgba(255,224,120,0.6)',
      bokeh: ['#7ff0e0', '#ffe066', '#ff9f7a', '#8fe38f', '#fff3c4'],
      awning: ['#ffd166', '#1fa88c'], cloth: ['#0f5a4a', '#177a63', '#229a7c'], clothGlow: 'rgba(255,235,150,0.3)',
      posts: ['#16332a', '#2f6b4f', '#143028'], signBg: '#0e302c', signBorder: '#ffe066',
      lantern: ['#ffd166', '#ffb347', '#c47a1c'],
      bulbs: ['#ffe066', '#7ff0e0', '#ff9f7a', '#b9ff9e', '#ffffff'],
      ring: ['#fffbe0', '#ffe66d', '#ffc43d', '#ff8f5a'],
      grid: 'rgba(230,255,220,0.12)', trim: 'rgba(190,255,220,0.55)', skirtTs: ['#0a3a31', '#05201b'],
      accent: '#5eead4', accent2: '#ffe066',
    }),
    4: mkTheme({
      sky: ['#0a0418', '#26103e', '#5a1e66', '#c2478b'], horizon: 'rgba(255,140,200,0.4)',
      ground: ['#24123a', '#0a0416'], skyline: '#1c0a30', window: 'rgba(255,210,240,0.6)',
      bokeh: ['#ff8fd0', '#7fd8ff', '#ffe066', '#c4a1ff', '#ffb3c8'],
      awning: ['#ff6fa5', '#7fd8ff'], cloth: ['#7a2258', '#a9306f', '#cf3f86'], clothGlow: 'rgba(255,210,240,0.32)',
      posts: ['#3a1630', '#7a3058', '#34142c'], signBg: '#31143a', signBorder: '#ff8fc7',
      lantern: ['#ff9ec4', '#ff5d9e', '#b02a6a'],
      bulbs: ['#ff8fd0', '#7fd8ff', '#ffe066', '#c4a1ff', '#ffffff'],
      ring: ['#fff0f6', '#ffd166', '#ff8fc7', '#e84a9a'],
      grid: 'rgba(255,220,240,0.12)', trim: 'rgba(255,200,230,0.6)', skirtTs: ['#521640', '#2e0c24'],
      accent: '#ff9ec4', accent2: '#7fd8ff',
    }),
    5: mkTheme({
      sky: ['#0a0714', '#21142c', '#4c3244', '#b07a55'], horizon: 'rgba(255,200,150,0.38)',
      ground: ['#2a1c26', '#0c070d'], skyline: '#1a1018', window: 'rgba(255,228,180,0.58)',
      bokeh: ['#ffe0b3', '#ffc27a', '#a8e6cf', '#ffd6e0', '#d9b38c'],
      awning: ['#8fe3c0', '#fff1d6'], cloth: ['#5e3a26', '#8a5a3c', '#a96e4b'], clothGlow: 'rgba(255,225,180,0.32)',
      posts: ['#2c1c14', '#5e3b28', '#281810'], signBg: '#2a1a22', signBorder: '#ffe0b3',
      lantern: ['#ffd9a0', '#ffbf6b', '#b97a33'],
      bulbs: ['#ffe0b3', '#a8e6cf', '#ffc27a', '#ffd6e0', '#ffffff'],
      ring: ['#fff6dc', '#ffe0a3', '#ffbe6b', '#d98b45'],
      grid: 'rgba(255,235,200,0.12)', trim: 'rgba(255,225,180,0.58)', skirtTs: ['#3e2618', '#1e110b'],
      accent: '#ffd9a0', accent2: '#8fe3c0',
    }),
    6: mkTheme({
      sky: ['#050a18', '#101c3a', '#243f6e', '#c98a44'], horizon: 'rgba(255,190,110,0.42)',
      ground: ['#141c33', '#05070f'], skyline: '#0a1226', window: 'rgba(255,225,140,0.6)',
      bokeh: ['#ffe066', '#7fb3ff', '#ff9f7a', '#a8f0e0', '#ffffff'],
      awning: ['#ffd166', '#4f7fd6'], cloth: ['#18335c', '#23507f', '#2f6aa6'], clothGlow: 'rgba(190,220,255,0.3)',
      posts: ['#182238', '#33456a', '#141c30'], signBg: '#16233e', signBorder: '#ffe066',
      lantern: ['#8fcbff', '#4f8fe6', '#2a5ca8'],
      bulbs: ['#ffe066', '#7fb3ff', '#ff9f7a', '#a8f0e0', '#ffffff'],
      ring: ['#fff6c9', '#ffe066', '#ffc23d', '#f39a2a'],
      grid: 'rgba(200,225,255,0.12)', trim: 'rgba(170,210,255,0.55)', skirtTs: ['#0f1e38', '#070d1c'],
      accent: '#ffe066', accent2: '#4f7fd6',
    }),
    7: mkTheme({
      sky: ['#04101c', '#0a2a44', '#155b74', '#e07a5f'], horizon: 'rgba(255,150,120,0.44)',
      ground: ['#082436', '#030a12'], skyline: '#061e2e', window: 'rgba(160,240,255,0.6)',
      bokeh: ['#7fe3f0', '#ffb347', '#ff8f7a', '#a8f0d0', '#ffffff'],
      awning: ['#ff7a6b', '#7fe3f0'], cloth: ['#0c4a63', '#126684', '#1a83a3'], clothGlow: 'rgba(200,245,255,0.3)',
      posts: ['#0e2c3a', '#1f5a72', '#0a222e'], signBg: '#0a2a3a', signBorder: '#ffb38a',
      lantern: ['#ffb38a', '#ff8a5c', '#b84a2a'],
      bulbs: ['#7fe3f0', '#ffb347', '#ff8f7a', '#a8f0d0', '#ffffff'],
      ring: ['#fffbd8', '#ffe45e', '#7fe9ff', '#2bb8e0'],
      grid: 'rgba(210,245,255,0.12)', trim: 'rgba(170,235,255,0.58)', skirtTs: ['#083850', '#041c2a'],
      accent: '#7fe3f0', accent2: '#ffb347',
    }),
    8: mkTheme({
      sky: ['#080314', '#180b34', '#331466', '#8b2bb8'], horizon: 'rgba(255,80,220,0.35)',
      ground: ['#120a2a', '#05020c'], skyline: '#10072a', window: 'rgba(120,240,255,0.7)',
      bokeh: ['#ff5dd0', '#4de8ff', '#b98cff', '#ffe066', '#ff7a9c'],
      awning: ['#ff5dd0', '#4de8ff'], cloth: ['#26124f', '#3a1d7a', '#4a2a8f'], clothGlow: 'rgba(120,240,255,0.3)',
      posts: ['#170c30', '#37206a', '#130a28'], signBg: '#1d0f3e', signBorder: '#4de8ff',
      lantern: ['#ff8fe0', '#ff4fc3', '#6a1f8a'],
      bulbs: ['#ff5dd0', '#4de8ff', '#b98cff', '#ffe066', '#ffffff'],
      ring: ['#fff0fb', '#ffd166', '#ff8fe0', '#ff4fc3'],
      grid: 'rgba(140,230,255,0.13)', trim: 'rgba(120,235,255,0.55)', skirtTs: ['#1a0d3a', '#0c051e'],
      accent: '#4de8ff', accent2: '#ff5dd0',
    }),
    9: mkTheme({
      sky: ['#04100f', '#0a2426', '#154846', '#b8862c'], horizon: 'rgba(255,200,110,0.36)',
      ground: ['#0b2422', '#030a09'], skyline: '#071a1a', window: 'rgba(255,225,150,0.6)',
      bokeh: ['#ffe066', '#7fe3b8', '#ffd0a1', '#8fd0ff', '#ffffff'],
      awning: ['#ffd166', '#1c7a68'], cloth: ['#0c3f37', '#126354', '#1a7f6b'], clothGlow: 'rgba(255,230,150,0.3)',
      posts: ['#0c2620', '#1f5647', '#081a16'], signBg: '#0c2420', signBorder: '#ffe066',
      lantern: ['#ffe08a', '#ffc94d', '#b8842a'],
      bulbs: ['#ffe066', '#7fe3b8', '#ffd0a1', '#8fd0ff', '#ffffff'],
      ring: ['#fff8d0', '#ffe066', '#ffca3a', '#e8992a'],
      grid: 'rgba(220,255,230,0.11)', trim: 'rgba(255,230,160,0.55)', skirtTs: ['#082e28', '#041714'],
      accent: '#ffe066', accent2: '#1fbf9a',
    }),
    10: mkTheme({
      sky: ['#070313', '#160a33', '#3b1660', '#a8741f'], horizon: 'rgba(255,190,90,0.42)',
      ground: ['#1c0f33', '#07030f'], skyline: '#120a26', window: 'rgba(255,220,140,0.62)',
      bokeh: ['#ffd166', '#ff8fb8', '#b79cff', '#7ff0e0', '#ffffff'],
      awning: ['#ffd166', '#7a3fc2'], cloth: ['#3a1a5c', '#55267f', '#6b3399'], clothGlow: 'rgba(255,215,140,0.32)',
      posts: ['#22103a', '#4c2a78', '#1c0c30'], signBg: '#221040', signBorder: '#ffe066',
      lantern: ['#ffe38a', '#ffb347', '#a86a1c'],
      bulbs: ['#ffd166', '#ff8fb8', '#b79cff', '#7ff0e0', '#ffffff'],
      ring: ['#fff6c4', '#ffd966', '#ffb347', '#ff7a9c'],
      grid: 'rgba(255,230,180,0.12)', trim: 'rgba(255,220,150,0.6)', skirtTs: ['#2a1246', '#130821'],
      accent: '#ffd166', accent2: '#ff8fb8',
    }),
  };

  // ── Difficulty curves ──────────────────────────────────────────
  // level 1..100 → t 0..1
  const CURVES = {
    depthMin: 0.40, depthMax: 0.92,       // target distance (depth 1.02 = back edge)
    xOffsetMin: 0.10, xOffsetMax: 0.54,   // lateral placement range
    catchMin: 0.60, catchMax: 1.22,       // tolerance multiplier (smaller = tighter)
    movingFrom: 3,                        // horizontal movement: every level from 3
    swayFrom: 21,                         // depth (front/back) sway: every level from 21
    slipFrom: 11,                         // slippery table: every level from 11
    windFrom: 31,                         // wind: most levels from 31
    ringCount: 3,
  };
  const T_FLIGHT = (() => {
    const VH = 0.9, H0 = 0.75, G = 2.6;
    return (VH + Math.sqrt(VH * VH + 2 * G * H0)) / G; // matches game.js physics
  })();

  function buildLevel(levelId, rng) {
    const ch = CHAPTERS[Math.floor((levelId - 1) / 10)];
    const i = (levelId - 1) % 10;
    const t = (levelId - 1) / 99;

    const itemId = pickTarget(levelId);
    const def = CATALOG[itemId];

    // ── Distance & lateral offset: fast ramp from level 3 onward ──
    let depthBase = lerp(CURVES.depthMin, CURVES.depthMax, Math.pow(t, 0.55)) + (rng() - 0.5) * 0.03;
    const maxOffset = lerp(CURVES.xOffsetMin, CURVES.xOffsetMax, Math.pow(t, 0.85));
    let xBase = (rng() < 0.5 ? -1 : 1) * (0.35 + 0.65 * rng()) * maxOffset;

    // ── Movement: horizontal from level 3, depth sway added from level 21 ──
    const movingOn = levelId >= CURVES.movingFrom;
    const swayOn = levelId >= CURVES.swayFrom;
    let moving = null;
    if (movingOn || swayOn) {
      const ramp = clamp((levelId - CURVES.movingFrom) / (100 - CURVES.movingFrom), 0, 1);
      const ampX = movingOn ? lerp(0.05, 0.27, Math.pow(ramp, 0.9)) * (0.9 + 0.2 * rng()) : 0;
      const speedX = movingOn ? lerp(0.80, 2.55, Math.pow(ramp, 0.9)) * (0.9 + 0.2 * rng()) * (rng() < 0.5 ? -1 : 1) : 0;
      const phaseX = rng() * Math.PI * 2;
      const swayRamp = clamp((levelId - CURVES.swayFrom) / (100 - CURVES.swayFrom), 0, 1);
      const ampD = swayOn ? lerp(0.030, 0.062, swayRamp) * (0.85 + 0.3 * rng()) : 0;
      const speedD = swayOn ? lerp(0.65, 1.05, swayRamp) * (0.9 + 0.2 * rng()) * (rng() < 0.5 ? -1 : 1) : 0;
      const phaseD = rng() * Math.PI * 2;
      moving = { ampX, speedX, phaseX, ampD, speedD, phaseD };
      xBase = clamp(xBase, -0.66 + ampX, 0.66 - ampX);
      depthBase = clamp(depthBase, CURVES.depthMin + ampD, 0.955 - ampD);
    } else {
      xBase = clamp(xBase, -0.66, 0.66);
      depthBase = clamp(depthBase, CURVES.depthMin, 0.955);
    }

    // ── Slippery table: starts level 11 (chapter 2), ramps up fast ──
    const slip = levelId < CURVES.slipFrom ? 0 : Math.pow((levelId - CURVES.slipFrom + 1) / (100 - CURVES.slipFrom + 1), 1.25);
    const k = slip > 0 ? lerp(18, 2.0, slip) : 0; // friction coefficient: smaller k = longer skid

    // ── Wind: most levels from level 31 (chapter 4) ──────────────
    let wind = 0;
    if (levelId >= CURVES.windFrom) {
      const wramp = clamp((levelId - CURVES.windFrom) / (100 - CURVES.windFrom), 0, 1);
      const chance = 0.72 + 0.2 * wramp;
      if (rng() < chance) {
        const mag = lerp(0.055, 0.24, wramp) * (0.78 + 0.22 * rng());
        wind = (rng() < 0.5 ? -1 : 1) * mag;
      }
      if (levelId === 100 && Math.abs(wind) < 0.1) wind = (rng() < 0.5 ? -1 : 1) * 0.2;
    }

    // ── Catch tolerance: tighter every level, steeper from level 3 ──
    const catchScale = lerp(CURVES.catchMax, CURVES.catchMin, Math.pow(t, 0.72));
    const base = 0.65 + 0.35 * def.size;
    const rx = 0.105 * catchScale * base;
    const rz = 0.09 * catchScale * base;

    const item = {
      id: itemId, emoji: '', name: def.name, points: def.points,
      size: def.size, tier: def.tier,
      x: xBase, depth: depthBase, baseX: xBase, baseDepth: depthBase,
      moving, rx, rz, caught: false,
    };

    return {
      id: levelId,
      name: ch.names[i],
      chapterId: ch.id,
      chapterName: ch.name,
      chapterTagline: ch.tagline,
      indexInChapter: i,
      items: [item],
      throws: CURVES.ringCount,
      goal: { type: 'target', targetId: itemId, targetName: def.name },
      goalText: `Ring the ${def.name}!`,
      slip, k, wind, catchScale,
      theme: THEMES[ch.id],
      starUsed3: 1,
      starUsed2: 2,
    };
  }

  function buildLevels() {
    const levels = [];
    for (let id = 1; id <= 100; id++) {
      const rng = mulberry32(20261223 + id * 7919);
      levels.push(buildLevel(id, rng));
    }
    return levels;
  }

  const exported = { CATALOG, CHAPTERS, CURVES, THEMES, T_FLIGHT, buildLevels, buildLevel, ALL_IDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  if (root) {
    root.RING_DATA = exported;
    root.RING_LEVELS = buildLevels();
  }
})(typeof window !== 'undefined' ? window : null);
