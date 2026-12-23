/* Night Market Ring Toss — engine, rendering and interaction */
(function () {
  'use strict';

  const W = 540, H = 960;
  const DATA = window.RING_DATA;
  const LEVELS = window.RING_LEVELS;
  const ART = window.RING_ART;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const $ = (id) => document.getElementById(id);

  // ── 桌面投影与物理常量 ─────────────────────────────────────────
  const TABLE = { frontD: 0.12, backD: 1.02, frontY: 760, backY: 430, frontHalfW: 250, backHalfW: 150 };
  const HEIGHT_PX = 155;
  const THEMES = DATA.THEMES;
  const PHYS = {
    G: 2.6, VH: 0.9, H0: 0.75, LAUNCH_D: 0.12,
    V_MIN: 0.12, V_MAX: 0.80, VXK: 0.55, MAX_ANGLE: 0.96,
    DRAG_MIN: 22, DRAG_MAX: 167, ITEM_PX: 74, RING_R: 24,
    LAUNCH: { x: 270, y: 866 },
  };
  const T_FLIGHT = (PHYS.VH + Math.sqrt(PHYS.VH * PHYS.VH + 2 * PHYS.G * PHYS.H0)) / PHYS.G;

  // Current chapter palette (level 1 palette on home / select / early init)
  function theme() { return (G.level && G.level.theme) || THEMES[1]; }
  function withAlpha(hex, a) {
    if (typeof hex !== 'string' || hex[0] !== '#') return hex;
    const v = parseInt(hex.slice(1), 16);
    return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
  }

  function proj(d) {
    const t = clamp((d - TABLE.frontD) / (TABLE.backD - TABLE.frontD), -0.12, 1.15);
    const tc = clamp(t, 0, 1);
    const y = TABLE.frontY + (TABLE.backY - TABLE.frontY) * Math.pow(tc, 0.92);
    const scale = 1 + (0.56 - 1) * Math.pow(tc, 0.78);
    const halfW = TABLE.frontHalfW + (TABLE.backHalfW - TABLE.frontHalfW) * tc;
    return { y, scale, halfW, t: tc };
  }
  function projY(d) { return proj(d).y; }
  function worldToScreen(x, d, h) {
    const p = proj(d);
    return { x: 270 + x * p.halfW, y: p.y - h * HEIGHT_PX * p.scale, scale: p.scale, yTable: p.y, halfW: p.halfW };
  }
  // Screen-space flight arc: launches from the foreground (bottom of screen) and lands
  // exactly on the world landing point. u in [0,1].
  function flightArc(aim, u) {
    const uu = clamp(u, 0, 1);
    const L = PHYS.LAUNCH;
    const land = worldToScreen(aim.landX, aim.landD, 0);
    // Arc peaks in the upper-middle of the stage, higher for stronger throws.
    const baseMid = (L.y + land.y) / 2;
    const peakY = 425 - 45 * aim.power;
    const arc = clamp(baseMid - peakY, 120, 380);
    const bow = (aim.wind || 0) * 38 * Math.sin(Math.PI * uu);
    const x = lerp(L.x, land.x, uu) + bow;
    const y = lerp(L.y, land.y, uu) - Math.sin(Math.PI * uu) * arc;
    const scale = lerp(1.06, land.scale, Math.pow(uu, 0.85));
    return { x, y, scale, u: uu };
  }
  function itemWorldX(it, atTime) {
    const tm = atTime == null ? G.runTime : atTime;
    if (!it.moving || !it.moving.ampX) return it.baseX != null ? it.baseX : it.x;
    return it.baseX + it.moving.ampX * Math.sin(it.moving.speedX * tm + it.moving.phaseX);
  }
  function itemWorldD(it, atTime) {
    const tm = atTime == null ? G.runTime : atTime;
    if (!it.moving || !it.moving.ampD) return it.baseDepth != null ? it.baseDepth : it.depth;
    return it.baseDepth + it.moving.ampD * Math.sin(it.moving.speedD * tm + it.moving.phaseD);
  }

  // ── 存档 ──────────────────────────────────────────────────────
  const SAVE_KEY = 'ring_toss_save_v1';
  function defaultSave() { return { unlocked: 1, lastLevel: 1, best: {}, muted: false }; }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const s = JSON.parse(raw);
      const base = defaultSave();
      return { unlocked: clamp(Number(s.unlocked) || 1, 1, 100), lastLevel: clamp(Number(s.lastLevel) || 1, 1, 100), best: s.best && typeof s.best === 'object' ? s.best : {}, muted: !!s.muted };
    } catch (e) { return defaultSave(); }
  }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) {} }

  // ── 全局状态 ──────────────────────────────────────────────────
  const G = {
    screen: 'home',
    level: null, levelId: 1,
    items: [], throwsTotal: 0, throwsLeft: 0, used: 0,
    phase: 'idle', // idle | aim | flying | winPending | losePending | won | lost
    ring: null, pendingT: 0, pendingWin: false, pendingReason: '',
    pointer: { down: false, sx: 0, sy: 0, x: 0, y: 0 },
    particles: [], floaters: [],
    time: 0, runTime: 0, shake: 0, paused: false,
    save: defaultSave(), unlockAll: false, portalMuted: false,
    result: null,
  };

  // ── 画布 ──────────────────────────────────────────────────────
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  let viewScale = 1;
  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    viewScale = Math.min(vw / W, vh / H);
    const stage = $('stage');
    stage.style.transform = `translate(${(vw - W * viewScale) / 2}px, ${(vh - H * viewScale) / 2}px) scale(${viewScale})`;
    const k = Math.min(3, Math.max(1.5, (window.devicePixelRatio || 1) * viewScale));
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    ctx.setTransform(k, 0, 0, k, 0, 0);
  }
  window.addEventListener('resize', resize);

  // ── 音效 ──────────────────────────────────────────────────────
  let actx = null;
  function ensureAudio() {
    if (isMuted()) return null;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      return actx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, type, gain, slideTo, delay) {
    const a = ensureAudio();
    if (!a) return;
    const t0 = a.currentTime + (delay || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.1, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  const sfx = {
    throw() { tone(620, 0.16, 'triangle', 0.08, 240); },
    hit() {
      [523, 659, 784].forEach((f, i) => tone(f, 0.15, 'triangle', 0.11, null, i * 0.055));
    },
    slide() { tone(300, 0.22, 'sine', 0.035, 160); },
    miss() { tone(190, 0.16, 'sawtooth', 0.05, 110); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.26, 'triangle', 0.1, null, i * 0.09)); },
    fail() { [392, 330, 262].forEach((f, i) => tone(f, 0.24, 'sine', 0.08, null, i * 0.11)); },
    click() { tone(720, 0.06, 'square', 0.04); },
    star() { tone(1320, 0.2, 'sine', 0.07); },
  };
  const portal = (typeof window !== 'undefined' && window.RING_PORTAL) || null;
  function isMuted() { return !!(G.save.muted || G.portalMuted); }
  function vibrate(ms) { try { if (navigator.vibrate && !isMuted()) navigator.vibrate(ms); } catch (e) {} }

  // ── 背景装饰（固定种子随机）──────────────────────────────────
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rnd = seeded(20261223);
  const STARS = Array.from({ length: 64 }, () => ({ x: rnd() * W, y: 8 + rnd() * 300, r: 0.5 + rnd() * 1.5, p: rnd() * TAU, s: 0.7 + rnd() * 1.6 }));
  const BOKEH = Array.from({ length: 16 }, () => ({
    x: rnd() * W, y: 330 + rnd() * 130, r: 18 + rnd() * 34,
    c: ['#ffd166', '#ff7a9c', '#5eead4', '#ff9f5a', '#b79cff'][Math.floor(rnd() * 5)], p: rnd() * TAU,
  }));
  const SKYLINE = (() => {
    const out = []; let x = -10;
    while (x < W + 20) {
      const w = 26 + rnd() * 44, h = 40 + rnd() * 96;
      const wins = [];
      for (let i = 0; i < 8; i++) wins.push({ dx: 4 + rnd() * (w - 10), dy: 8 + rnd() * (h - 16), on: rnd() < 0.55 });
      out.push({ x, w, h, wins });
      x += w - 2;
    }
    return out;
  })();

  // ── 场景绘制 ──────────────────────────────────────────────────
  function drawStar4(x, y, r, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 === 0 ? r : r * 0.34;
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.restore();
  }

  function drawBackground(t) {
    const TH = theme();
    // 夜空
    const sky = ctx.createLinearGradient(0, 0, 0, 430);
    sky.addColorStop(0, TH.sky[0]);
    sky.addColorStop(0.42, TH.sky[1]);
    sky.addColorStop(0.76, TH.sky[2]);
    sky.addColorStop(1, TH.sky[3]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 430);

    // 城市暖光
    const glow = ctx.createRadialGradient(270, 430, 20, 270, 430, 330);
    glow.addColorStop(0, TH.horizon);
    glow.addColorStop(0.55, withAlpha(TH.accent, 0.14));
    glow.addColorStop(1, withAlpha(TH.accent, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 170, W, 290);

    // 星星
    for (const s of STARS) {
      const a = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * s.s + s.p));
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fillStyle = TH.stars;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 月亮
    const halo = ctx.createRadialGradient(438, 96, 10, 438, 96, 96);
    halo.addColorStop(0, withAlpha(TH.moon, 0.34));
    halo.addColorStop(1, withAlpha(TH.moon, 0));
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(438, 96, 96, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(438, 96, 34, 0, TAU);
    ctx.fillStyle = TH.moon; ctx.fill();
    ctx.beginPath(); ctx.arc(450, 88, 29, 0, TAU);
    ctx.fillStyle = TH.moonShadow; ctx.fill();
    drawStar4(424, 80, 5, t * 0.4, TH.stars, 0.9);

    // 城市剪影 + 窗灯
    for (const b of SKYLINE) {
      ctx.fillStyle = TH.skyline;
      ctx.fillRect(b.x, 430 - b.h, b.w, b.h);
      ctx.fillStyle = TH.window;
      for (const w of b.wins) if (w.on) ctx.fillRect(b.x + w.dx, 430 - b.h + w.dy, 2.6, 3.6);
    }
    ctx.fillStyle = withAlpha(TH.accent, 0.25);
    ctx.fillRect(0, 428, W, 4);

    // 远处摊位光斑
    for (let i = 0; i < BOKEH.length; i++) {
      const b = BOKEH[i];
      const col = TH.bokeh[i % TH.bokeh.length];
      const pulse = 0.6 + 0.4 * Math.sin(t * 1.1 + b.p);
      const rg = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r * 2.2);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.16 * pulse;
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.2, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.35 * pulse;
      ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, TAU);
      ctx.fillStyle = col; ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 地面
    const ground = ctx.createLinearGradient(0, 430, 0, 960);
    ground.addColorStop(0, TH.ground[0]);
    ground.addColorStop(0.5, TH.skyline);
    ground.addColorStop(1, TH.ground[1]);
    ctx.fillStyle = ground;
    ctx.fillRect(0, 430, W, 530);
  }

  function drawStringLights(t) {
    const p0 = { x: -16, y: 104 }, p1 = { x: 270, y: 186 }, p2 = { x: 556, y: 112 };
    // 电线
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
    ctx.strokeStyle = 'rgba(20,10,30,0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // 第二串
    ctx.beginPath();
    ctx.moveTo(-16, 58);
    ctx.quadraticCurveTo(270, 132, 556, 52);
    ctx.strokeStyle = 'rgba(20,10,30,0.75)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const cols = theme().bulbs;
    const drawBulbs = (a, c, b, n, offset) => {
      for (let i = 1; i <= n; i++) {
        const u = i / (n + 1);
        const x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * c.x + u * u * b.x;
        const y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * c.y + u * u * b.y;
        const col = cols[(i + offset) % cols.length];
        const blink = 0.65 + 0.35 * Math.sin(t * 2 + i * 1.3);
        ctx.strokeStyle = 'rgba(20,10,30,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 9); ctx.stroke();
        const rg = ctx.createRadialGradient(x, y + 15, 1, x, y + 15, 26);
        rg.addColorStop(0, col);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.32 * blink;
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(x, y + 15, 26, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.ellipse(x, y + 14, 5.2, 7.2, 0, 0, TAU);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = 'rgba(30,14,40,0.75)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x - 1.5, y + 12, 1.6, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fill();
      }
    };
    drawBulbs(p0, p1, p2, 11, 0);
    drawBulbs({ x: -16, y: 58 }, { x: 270, y: 132 }, { x: 556, y: 52 }, 9, 2);
  }

  function drawLantern(x, topY, cy, r, t, phase) {
    const TH = theme();
    const sway = Math.sin(t * 1.4 + phase) * 0.06;
    ctx.save();
    ctx.translate(x, topY);
    ctx.rotate(sway);
    ctx.strokeStyle = '#2a1730';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, cy - topY - r); ctx.stroke();
    const y = cy - topY;
    // 光晕
    const rg = ctx.createRadialGradient(0, y, r * 0.4, 0, y, r * 3.2);
    rg.addColorStop(0, withAlpha(TH.lantern[1], 0.42));
    rg.addColorStop(1, withAlpha(TH.lantern[1], 0));
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, y, r * 3.2, 0, TAU); ctx.fill();
    // 灯身
    const body = ctx.createLinearGradient(-r, y - r, r, y + r);
    body.addColorStop(0, TH.lantern[0]);
    body.addColorStop(0.5, TH.lantern[1]);
    body.addColorStop(1, TH.lantern[2]);
    ctx.beginPath();
    ctx.ellipse(0, y, r * 0.94, r, 0, 0, TAU);
    ctx.fillStyle = body; ctx.fill();
    ctx.strokeStyle = 'rgba(42,20,40,0.8)';
    ctx.lineWidth = 2; ctx.stroke();
    // 灯骨
    ctx.strokeStyle = 'rgba(255,200,130,0.4)';
    ctx.lineWidth = 1.5;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.ellipse(k * r * 0.22, y, r * 0.72, r * 1.0, 0, 0, TAU);
      ctx.stroke();
    }
    // 上下灯盖
    ctx.fillStyle = '#ffcf66';
    ctx.strokeStyle = '#5a3418';
    ctx.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(-r * 0.42, y + s * r * 0.94 - 4, r * 0.84, 8, 2);
      ctx.fill(); ctx.stroke();
    }
    // 流苏
    ctx.strokeStyle = '#ffcf66';
    ctx.lineWidth = 2;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 4, y + r + 4);
      ctx.quadraticCurveTo(k * 5 + Math.sin(t * 2 + k) * 3, y + r + 18, k * 5.5 + Math.sin(t * 2 + k) * 5, y + r + 32);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawAwning(t) {
    const TH = theme();
    // 摊位立柱
    for (const px of [34, 482]) {
      const pg = ctx.createLinearGradient(px, 0, px + 24, 0);
      pg.addColorStop(0, TH.posts[0]);
      pg.addColorStop(0.45, TH.posts[1]);
      pg.addColorStop(1, TH.posts[2]);
      ctx.fillStyle = pg;
      ctx.fillRect(px, 330, 24, 500);
      ctx.strokeStyle = 'rgba(20,8,16,0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, 330, 24, 500);
      ctx.fillStyle = withAlpha(TH.accent, 0.35);
      ctx.fillRect(px + 3, 340, 2, 480);
    }
    // 顶棚
    const top = 278, bottom = 348, x0 = 22, x1 = 518, stripes = 10;
    const sw = (x1 - x0) / stripes;
    const cols = TH.awning;
    for (let i = 0; i < stripes; i++) {
      const a = x0 + i * sw, b = a + sw;
      ctx.beginPath();
      ctx.moveTo(a + 10, top);
      ctx.lineTo(b + 10, top);
      ctx.lineTo(b, bottom);
      ctx.quadraticCurveTo((a + b) / 2, bottom + 26, a, bottom);
      ctx.closePath();
      ctx.fillStyle = cols[i % 2];
      ctx.fill();
      ctx.strokeStyle = 'rgba(42,23,48,0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // 顶棚高光
    const sh = ctx.createLinearGradient(0, top, 0, bottom);
    sh.addColorStop(0, 'rgba(255,255,255,0.18)');
    sh.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.moveTo(x0 + 10, top); ctx.lineTo(x1 + 10, top); ctx.lineTo(x1, bottom); ctx.lineTo(x0, bottom); ctx.closePath();
    ctx.fill();
    // 招牌
    ctx.save();
    ctx.translate(270, 318);
    ctx.rotate(Math.sin(t * 1.1) * 0.008);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.roundRect(-92, -31, 184, 62, 14);
    ctx.fillStyle = TH.signBg; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = TH.signBorder; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-84, -23, 168, 46, 9);
    ctx.strokeStyle = withAlpha(TH.signBorder, 0.4); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = '400 31px NightMarketDisplay, NightMarket, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText('RING TOSS', 1, 3.5);
    const tg = ctx.createLinearGradient(0, -18, 0, 18);
    tg.addColorStop(0, TH.signText[0]);
    tg.addColorStop(1, TH.signText[1]);
    ctx.fillStyle = tg;
    ctx.fillText('RING TOSS', 0, 2);
    ctx.restore();
    // 两侧小灯
    drawLantern(80, 348, 396, 16, t, 0.4);
    drawLantern(460, 348, 396, 16, t, 2.1);
  }

  // 彩色小三角旗串，增加摊位节日色彩
  function drawBunting(t) {
    const TH = theme();
    const flagCols = TH.bulbs.slice(0, 4);
    const n = 13;
    ctx.save();
    ctx.strokeStyle = 'rgba(24,10,26,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const x = lerp(30, 510, u);
      const y = 356 + Math.sin(Math.PI * u) * 18;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const x = lerp(30, 510, u);
      const y = 356 + Math.sin(Math.PI * u) * 18;
      const sway = Math.sin(t * 1.8 + i * 0.7) * 3;
      const w = 9, h = 17;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + sway, y + h);
      ctx.closePath();
      ctx.fillStyle = flagCols[i % flagCols.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(30,14,32,0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  }

  function tablePolyPoint(side, t) {
    // side -1 左 / 1 右；t 0 前 → 1 后
    return { x: 270 + side * (250 - 100 * t), y: 760 - 330 * Math.pow(clamp(t, 0, 1), 0.92) };
  }

  function drawTable(t) {
    const TH = theme();
    const frontLeft = { x: 20, y: 760 }, frontRight = { x: 520, y: 760 };
    const backLeft = { x: 120, y: 430 }, backRight = { x: 420, y: 430 };
    // 台面
    ctx.beginPath();
    ctx.moveTo(frontLeft.x, frontLeft.y);
    ctx.lineTo(backLeft.x, backLeft.y);
    ctx.lineTo(backRight.x, backRight.y);
    ctx.lineTo(frontRight.x, frontRight.y);
    ctx.closePath();
    const tg = ctx.createLinearGradient(0, 430, 0, 760);
    tg.addColorStop(0, TH.cloth[0]);
    tg.addColorStop(0.45, TH.cloth[1]);
    tg.addColorStop(1, TH.cloth[2]);
    ctx.fillStyle = tg; ctx.fill();
    // 中心暖光
    const glow = ctx.createRadialGradient(270, 600, 30, 270, 600, 300);
    glow.addColorStop(0, TH.clothGlow);
    glow.addColorStop(1, withAlpha(TH.accent, 0));
    ctx.fillStyle = glow; ctx.fill();
    // 格纹
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(frontLeft.x, frontLeft.y);
    ctx.lineTo(backLeft.x, backLeft.y);
    ctx.lineTo(backRight.x, backRight.y);
    ctx.lineTo(frontRight.x, frontRight.y);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = TH.grid;
    ctx.lineWidth = 2;
    for (let k = 0.18; k <= 1.0; k += 0.105) {
      const p = tablePolyPoint(-1, k), q = tablePolyPoint(1, k);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    for (let k = -1; k <= 1; k += 0.25) {
      ctx.beginPath();
      ctx.moveTo(270 + k * 250, 760);
      ctx.lineTo(270 + k * 150, 430);
      ctx.stroke();
    }
    // 台面装饰边
    ctx.strokeStyle = TH.trim;
    ctx.lineWidth = 2.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(270 + side * 240, 750);
      ctx.lineTo(270 + side * 145, 440);
      ctx.stroke();
    }
    ctx.restore();

    // 台面外沿
    ctx.strokeStyle = withAlpha(TH.accent, 0.75);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(backLeft.x, backLeft.y); ctx.lineTo(backRight.x, backRight.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,8,18,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(frontLeft.x, frontLeft.y); ctx.lineTo(backLeft.x, backLeft.y);
    ctx.moveTo(frontRight.x, frontRight.y); ctx.lineTo(backRight.x, backRight.y);
    ctx.stroke();

    // 台裙
    ctx.beginPath();
    ctx.roundRect(20, 760, 500, 68, 6);
    const sg = ctx.createLinearGradient(0, 760, 0, 828);
    sg.addColorStop(0, TH.skirtTs[0]);
    sg.addColorStop(1, TH.skirtTs[1]);
    ctx.fillStyle = sg; ctx.fill();
    ctx.strokeStyle = 'rgba(18,6,14,0.8)';
    ctx.lineWidth = 2.5; ctx.stroke();
    // 台裙花边
    ctx.fillStyle = TH.signBorder;
    for (let x = 36; x <= 504; x += 26) {
      ctx.beginPath();
      ctx.arc(x, 766, 5, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = withAlpha(TH.accent, 0.72);
    ctx.font = '800 24px NightMarket, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('· RING IT TO WIN THE PRIZE ·', 270, 798);
  }

  // 目标命中区
  function drawCatchZones(t) {
    for (const it of G.items) {
      if (it.caught) continue;
      const wx = itemWorldX(it);
      const d = itemWorldD(it);
      const p = proj(d);
      const sx = 270 + wx * p.halfW;
      const y1 = projY(d - it.rz), y2 = projY(d + it.rz);
      const ry = Math.max(10, Math.abs(y1 - y2) / 2);
      const rx = it.rx * p.halfW;
      const moving = it.moving && (it.moving.ampX || it.moving.ampD);
      ctx.save();
      ctx.globalAlpha = 0.34 + 0.12 * Math.sin(t * 2.5 + d * 20);
      ctx.strokeStyle = moving ? '#8ff3ff' : '#ffe2a0';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(sx, p.y + 3, rx, ry, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawItem(it, t) {
    const wx = itemWorldX(it);
    const d = itemWorldD(it);
    const p = proj(d);
    const sx = 270 + wx * p.halfW;
    const pxSize = PHYS.ITEM_PX * it.size * p.scale;
    let cy = p.y - pxSize * 0.44;
    let scale = 1, alpha = 1;
    const isTarget = G.screen === 'play' && !it.caught && G.phase !== 'idle';
    if (it.caught && it.caughtT > 0) {
      const e = Math.min(1, it.caughtT / 0.55);
      const ease = 1 - Math.pow(1 - e, 3);
      cy -= 70 * ease;
      scale = 1 + 0.45 * ease;
      alpha = 1 - ease;
      if (e >= 1) return;
      // 套中光环
      ctx.save();
      ctx.globalAlpha = (1 - e) * 0.9;
      ctx.strokeStyle = '#ffe38a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(sx, p.y - 12 * ease, pxSize * (0.5 + ease * 0.9), pxSize * (0.2 + ease * 0.36), 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // 目标聚光
    if (isTarget) {
      const pulse = 0.72 + 0.28 * Math.sin(t * 2.4);
      const sp = ctx.createRadialGradient(sx, p.y - 6, pxSize * 0.15, sx, p.y - 6, pxSize * 1.25);
      sp.addColorStop(0, `rgba(255,214,120,${0.36 * pulse})`);
      sp.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = sp;
      ctx.beginPath();
      ctx.ellipse(sx, p.y - 4, pxSize * 1.3, pxSize * 0.8, 0, 0, TAU);
      ctx.fill();
    }

    // 阴影
    ctx.save();
    ctx.globalAlpha = alpha * 0.38;
    ctx.beginPath();
    ctx.ellipse(sx, p.y + 2, pxSize * 0.36, pxSize * 0.13, 0, 0, TAU);
    ctx.fillStyle = '#200a18';
    ctx.fill();
    ctx.restore();

    // 稀有光晕
    if (it.tier === 'rare' || isTarget) {
      const pulse = 0.75 + 0.25 * Math.sin(t * 2.2 + sx);
      const rg = ctx.createRadialGradient(sx, cy, pxSize * 0.2, sx, cy, pxSize * 1.05);
      rg.addColorStop(0, `rgba(255,215,120,${(it.tier === 'rare' ? 0.34 : 0.22) * pulse})`);
      rg.addColorStop(1, 'rgba(255,215,120,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(sx, cy, pxSize * 1.05, 0, TAU);
      ctx.fill();
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx, cy);
    ctx.scale(scale, scale);
    ART.draw(ctx, it.id, 0, 0, pxSize, t);
    ctx.restore();

    // 稀有物闪烁
    if ((it.tier === 'rare' || isTarget) && !it.caught) {
      const tw = 0.5 + 0.5 * Math.sin(t * 3 + wx * 10);
      drawStar4(sx + pxSize * 0.42, cy - pxSize * 0.44, 3 + tw * 3, t * 0.6, '#fff6c8', 0.5 + tw * 0.5);
      drawStar4(sx - pxSize * 0.46, cy - pxSize * 0.12, 2 + tw * 2, -t * 0.4, '#fff6c8', 0.3 + tw * 0.4);
    }

    // 目标指示：跳动的向下箭头（纯图形，不依赖小字号文字）
    if (isTarget) {
      const ly = clamp(cy - pxSize * 0.6 - 34, 396, 720);
      const bob = Math.sin(t * 3.2) * 5;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let k = 0; k < 2; k++) {
        const yy = ly + k * 14 + bob;
        ctx.beginPath();
        ctx.moveTo(sx - 16, yy);
        ctx.lineTo(sx, yy + 13);
        ctx.lineTo(sx + 16, yy);
        ctx.strokeStyle = 'rgba(26,10,32,0.8)';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.strokeStyle = k === 0 ? '#fff3c4' : '#ffcf66';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      drawStar4(sx + pxSize * 0.55, ly - 4, 7, t * 1.2, '#fff6c8', 0.9);
      ctx.restore();
    }
  }

  function drawItems(t) {
    const sorted = G.items.slice().sort((a, b) => itemWorldD(b) - itemWorldD(a));
    for (const it of sorted) drawItem(it, t);
  }

  function drawRingShape(x, y, r, rot, alpha, glow) {
    const TH = theme();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    const ry = r * 0.44;
    if (glow) {
      const gg = TH.ring[2];
      const rg = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.1);
      rg.addColorStop(0, withAlpha(gg, 0.5));
      rg.addColorStop(1, withAlpha(gg, 0));
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(0, 0, r * 2.1, 0, TAU); ctx.fill();
    }
    // 外描边
    ctx.beginPath();
    ctx.ellipse(0, 0, r, ry, 0, 0, TAU);
    ctx.strokeStyle = TH.ringOutline;
    ctx.lineWidth = r * 0.44;
    ctx.stroke();
    // 彩色圈身
    const g = ctx.createLinearGradient(-r, -ry, r, ry);
    g.addColorStop(0, TH.ring[0]);
    g.addColorStop(0.35, TH.ring[1]);
    g.addColorStop(0.7, TH.ring[2]);
    g.addColorStop(1, TH.ring[3]);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, ry, 0, 0, TAU);
    ctx.strokeStyle = g;
    ctx.lineWidth = r * 0.3;
    ctx.stroke();
    // 高光
    ctx.beginPath();
    ctx.ellipse(0, 0, r, ry, 0, Math.PI * 1.05, Math.PI * 1.65);
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = r * 0.075;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function drawLaunchRing(t) {
    if (G.phase !== 'aim') return;
    const TH = theme();
    const L = PHYS.LAUNCH;
    const bob = Math.sin(t * 3.2) * 4;
    const p = G.pointer;
    let ox = 0, oy = 0;
    if (p.down) {
      ox = clamp((p.x - p.sx) * 0.14, -26, 26);
      oy = clamp((p.y - p.sy) * 0.14, -20, 16);
    }
    // 出手位光垫 + 阴影
    ctx.save();
    const pad = ctx.createRadialGradient(L.x, L.y + 36, 6, L.x, L.y + 36, 112);
    pad.addColorStop(0, withAlpha(TH.accent, 0.3));
    pad.addColorStop(1, withAlpha(TH.accent, 0));
    ctx.fillStyle = pad;
    ctx.beginPath(); ctx.ellipse(L.x, L.y + 36, 112, 32, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.34;
    ctx.beginPath(); ctx.ellipse(L.x + ox * 0.6, L.y + 38, 36, 11, 0, 0, TAU);
    ctx.fillStyle = '#12060f'; ctx.fill();
    ctx.restore();
    drawRingShape(L.x + ox, L.y + bob + oy, PHYS.RING_R * 1.06, Math.sin(t * 1.6) * 0.08, 1, true);
  }

  function drawAim(t) {
    if (G.phase !== 'aim' || !G.pointer.down) return;
    const aim = computeAim(G.pointer.x, G.pointer.y);
    if (!aim) return;
    const wind = G.level ? G.level.wind || 0 : 0;
    // 拖动指示线
    ctx.save();
    ctx.strokeStyle = 'rgba(255,236,180,0.36)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(G.pointer.sx, G.pointer.sy);
    ctx.lineTo(G.pointer.x, G.pointer.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(G.pointer.sx, G.pointer.sy, 9, 0, TAU);
    ctx.fillStyle = 'rgba(255,236,180,0.5)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(G.pointer.x, G.pointer.y, 14, 0, TAU);
    ctx.strokeStyle = 'rgba(255,236,180,0.8)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    const TH = theme();
    // 轨迹点（与真实飞行一致的屏幕弧线）
    const steps = 26;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const s = flightArc(aim, u);
      const rr = 2.2 + 2.8 * u * s.scale;
      ctx.beginPath();
      ctx.arc(s.x, s.y, rr + 1.6, 0, TAU);
      ctx.fillStyle = `rgba(24,10,26,${0.22 + 0.32 * u})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s.x, s.y, rr, 0, TAU);
      ctx.fillStyle = `rgba(255,242,196,${0.4 + 0.55 * u})`;
      ctx.fill();
    }
    // 落点 / 静止点标记
    const pulse = 0.72 + 0.28 * Math.sin(t * 6);
    const slip = aim.slideTime > 0;
    const drawFoot = (wx, wd, opts) => {
      const s = worldToScreen(wx, wd, 0);
      const rr = Math.max(10, PHYS.RING_R * s.scale);
      ctx.save();
      ctx.translate(s.x, s.y + 2);
      ctx.scale(1, 0.44);
      ctx.beginPath();
      ctx.arc(0, 0, rr * (opts.scale || 1), 0, TAU);
      ctx.strokeStyle = opts.color;
      ctx.lineWidth = opts.lw || 3.5;
      if (opts.dash) ctx.setLineDash(opts.dash);
      ctx.stroke();
      if (opts.fill) {
        ctx.beginPath();
        ctx.arc(0, 0, rr * 0.5, 0, TAU);
        ctx.fillStyle = opts.fill;
        ctx.fill();
      }
      ctx.restore();
    };
    if (slip) {
      // LAND：落地圈（空心虚线）
      drawFoot(aim.landX, aim.landD, {
        color: `rgba(255,210,140,${0.55 + 0.25 * pulse})`, dash: [5, 5], scale: 0.78, lw: 2.4,
      });
      // 滑行路径
      const kk = G.level.k;
      const st = 16;
      for (let i = 1; i <= st; i++) {
        const u = i / st;
        const tt = aim.slideTime * u;
        const x = aim.landX + aim.vxLand * tt - 0.5 * (aim.vxLand * kk / 2) * tt * tt;
        const dd = aim.landD + aim.vd * tt - 0.5 * (aim.vd * kk / 2) * tt * tt;
        const q = worldToScreen(x, dd, 0);
        ctx.beginPath();
        ctx.arc(q.x, q.y + 2, 3.4 + 1.6 * q.scale, 0, TAU);
        ctx.fillStyle = `rgba(24,10,26,${0.3 + 0.3 * u})`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(q.x, q.y + 2, 2 + 1.6 * q.scale, 0, TAU);
        ctx.fillStyle = withAlpha(TH.accent2, 0.5 + 0.5 * u);
        ctx.fill();
      }
      // REST：最终静止位置（实线圈）
      drawFoot(aim.restX, aim.restD, {
        color: `rgba(255,242,200,${0.82 + 0.18 * pulse})`, dash: null, lw: 4.2,
        fill: `rgba(255,228,150,${0.26 + 0.14 * pulse})`,
      });
    } else {
      drawFoot(aim.restX, aim.restD, {
        color: `rgba(255,228,150,${0.65 + 0.3 * pulse})`, dash: [7, 6], lw: 3.5,
        fill: `rgba(255,228,150,${0.2 + 0.12 * pulse})`,
      });
    }
    // 静止点中心十字
    const restS = worldToScreen(aim.restX, aim.restD, 0);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,244,200,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(restS.x - 5, restS.y + 2); ctx.lineTo(restS.x + 5, restS.y + 2);
    ctx.moveTo(restS.x, restS.y - 3); ctx.lineTo(restS.x, restS.y + 7);
    ctx.stroke();
    ctx.restore();
  }

  function drawFlyingRing(t) {
    const ring = G.ring;
    if (!ring) return;
    if (ring.landed) {
      const s = worldToScreen(ring.x, ring.d, 0);
      const rr = PHYS.RING_R * s.scale;
      if (ring.caught) {
        const item = ring.caughtItem;
        if (item && !(item.caughtT > 0.55)) {
          const ix = itemWorldX(item), idp = itemWorldD(item);
          const p = proj(idp);
          const sx = 270 + ix * p.halfW;
          drawRingShape(sx, p.y - 3, rr * 1.05, 0, 0.95, true);
          drawStar4(sx + rr * 0.9, p.y - 34, 7 + Math.sin(t * 8) * 2, t, '#fff0a8', 0.9);
        }
        return;
      }
      if (ring.missed) {
        const fade = clamp(1 - (ring.restT || 0) / 0.55, 0, 1);
        if (fade > 0) drawRingShape(s.x, s.y + 4, rr * 1.02, 0, 0.35 + 0.55 * fade, false);
        return;
      }
      // 滑行拖尾
      if (ring.slideTime > 0 && !ring.rested) {
        ctx.save();
        for (let q = 3; q >= 1; q--) {
          const tt = Math.max(0, ring.slideT - q * 0.045);
          const x = ring.landX + ring.vxLand * tt - 0.5 * (ring.vxLand * ring.k / 2) * tt * tt;
          const dd = ring.landD + ring.vd * tt - 0.5 * (ring.vd * ring.k / 2) * tt * tt;
          const qs = worldToScreen(x, dd, 0);
          const qr = PHYS.RING_R * qs.scale;
          ctx.globalAlpha = 0.12 / q;
          ctx.beginPath();
          ctx.ellipse(qs.x, qs.y + 3, qr, qr * 0.44, 0, 0, TAU);
          ctx.strokeStyle = '#ffe08a';
          ctx.lineWidth = qr * 0.3;
          ctx.stroke();
        }
        ctx.restore();
      }
      drawRingShape(s.x, s.y + 3, rr, 0, 1, ring.rested);
      return;
    }
    // 前景出手 → 屏幕空间抛物线 → 精确落到世界落点
    const TH = theme();
    const u = clamp(ring.t / ring.aim.tLand, 0, 1);
    const s = flightArc(ring.aim, u);
    const rr = PHYS.RING_R * s.scale;
    const land = worldToScreen(ring.landX, ring.landD, 0);
    const shx = lerp(PHYS.LAUNCH.x, land.x, u);
    const shy = lerp(PHYS.LAUNCH.y + 38, land.y + 2, Math.pow(u, 0.85));
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.24 * u;
    ctx.beginPath();
    ctx.ellipse(shx, shy, rr * 0.95, rr * 0.36, 0, 0, TAU);
    ctx.fillStyle = '#12060f';
    ctx.fill();
    ctx.restore();
    drawRingShape(s.x, s.y, rr, Math.sin(ring.spin) * 0.22, 1, true);
    // 飞行拖尾
    ctx.save();
    for (let k = 1; k <= 3; k++) {
      const uk = u - k * 0.05;
      if (uk <= 0) continue;
      const q = flightArc(ring.aim, uk);
      const qr = PHYS.RING_R * q.scale;
      ctx.globalAlpha = 0.16 / k;
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, qr, qr * 0.44, 0, 0, TAU);
      ctx.strokeStyle = TH.ring[1];
      ctx.lineWidth = qr * 0.28;
      ctx.stroke();
    }
    ctx.restore();
  }

  function updateParticles(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life -= dt;
      if (p.life <= 0) { G.particles.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    for (let i = G.floaters.length - 1; i >= 0; i--) {
      const f = G.floaters[i];
      f.life -= dt;
      if (f.life <= 0) { G.floaters.splice(i, 1); continue; }
      f.y += f.vy * dt;
      f.vy *= 0.96;
    }
  }

  function drawParticles() {
    for (const p of G.particles) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      if (p.shape === 'star') {
        drawStar4(p.x, p.y, p.size * 1.6, p.rot, p.color, a);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.7, 0, TAU);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      ctx.restore();
    }
    for (const f of G.floaters) {
      const a = clamp(f.life / f.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.font = `800 ${f.size}px NightMarket, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(30,10,30,0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  function render() {
    const t = G.time;
    ctx.save();
    let shakeX = 0, shakeY = 0;
    if (G.shake > 0.1) {
      shakeX = (Math.random() - 0.5) * G.shake;
      shakeY = (Math.random() - 0.5) * G.shake;
      ctx.translate(shakeX, shakeY);
    }
    drawBackground(t);
    drawStringLights(t);
    drawLantern(58, 0, 214, 27, t, 0.5);
    drawLantern(486, 0, 176, 24, t, 2.4);
    drawAwning(t);
    drawBunting(t);
    drawTable(t);

    if (G.screen === 'play' || G.screen === 'home') {
      if (G.screen === 'play' && G.phase !== 'idle') drawCatchZones(t);
      drawItems(t);
      if (G.screen === 'play') {
        drawAim(t);
        drawFlyingRing(t);
        drawLaunchRing(t);
      }
      drawParticles();
    }
    ctx.restore();
    // 画面暗角
    const vg = ctx.createRadialGradient(270, 480, 320, 270, 480, 640);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  // ── 瞄准与投掷 ────────────────────────────────────────────────
  function computeAim(px, py) {
    const p = G.pointer;
    const dx = px - p.sx, dy = p.sy - py;
    const len = Math.hypot(dx, dy);
    if (len < 22 || dy < 8) return null;
    const power = clamp((len - PHYS.DRAG_MIN) / (PHYS.DRAG_MAX - PHYS.DRAG_MIN), 0, 1);
    const ang = clamp(Math.atan2(dx, dy), -PHYS.MAX_ANGLE, PHYS.MAX_ANGLE);
    const vd = PHYS.V_MIN + (PHYS.V_MAX - PHYS.V_MIN) * power;
    const vx0 = Math.tan(ang) * PHYS.VXK;
    const wind = G.level ? G.level.wind || 0 : 0;
    const k = G.level && G.level.k ? G.level.k : 0;
    const tLand = T_FLIGHT;
    const landX = vx0 * tLand + 0.5 * wind * tLand * tLand;
    const landD = PHYS.LAUNCH_D + vd * tLand;
    const vxLand = vx0 + wind * tLand;
    let restX = landX, restD = landD, slideTime = 0;
    if (k > 0) {
      restX = landX + vxLand / k;
      restD = landD + vd / k;
      slideTime = 2 / k;
    }
    return { dx, dy, len, power, ang, vd, vx0, wind, k, tLand, landX, landD, restX, restD, vxLand, slideTime };
  }

  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function onPointerDown(e) {
    if (G.screen !== 'play' || G.paused || G.phase !== 'aim' || G.throwsLeft <= 0) return;
    e.preventDefault();
    const p = canvasPoint(e);
    G.pointer = { down: true, sx: p.x, sy: p.y, x: p.x, y: p.y };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  }
  function onPointerMove(e) {
    if (!G.pointer.down) return;
    e.preventDefault();
    const p = canvasPoint(e);
    G.pointer.x = p.x; G.pointer.y = p.y;
  }
  function onPointerUp(e) {
    if (!G.pointer.down) return;
    e.preventDefault();
    const p = canvasPoint(e);
    G.pointer.x = p.x; G.pointer.y = p.y;
    const aim = computeAim(p.x, p.y);
    G.pointer.down = false;
    if (aim && G.phase === 'aim' && G.throwsLeft > 0) doThrow(aim);
  }
  function onPointerCancel() {
    G.pointer.down = false;
  }

  function doThrow(aim) {
    G.phase = 'flying';
    G.throwsLeft -= 1;
    G.used += 1;
    const k = G.level.k || 0;
    G.ring = {
      t: 0, x: 0, d: PHYS.LAUNCH_D, h: PHYS.H0,
      vx0: aim.vx0, vd: aim.vd, wind: aim.wind, k, aim,
      landX: aim.landX, landD: aim.landD, vxLand: aim.vxLand,
      restX: aim.restX, restD: aim.restD, slideTime: aim.slideTime,
      spin: 0, landed: false, rested: false, slideT: 0, restT: 0,
      caught: false, caughtItem: null, missed: false, touchedTarget: false,
    };
    sfx.throw();
    updateHUD();
  }

  function spawnCatch(item, sx, sy, text) {
    const cols = ['#ffe38a', '#ff9ec4', '#7ff0e0', '#fff6dc', '#ffb347'];
    for (let i = 0; i < 20; i++) {
      const a = rand(0, TAU), sp = rand(70, 270);
      G.particles.push({
        x: sx + rand(-12, 12), y: sy + rand(-12, 12),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
        g: 380, life: rand(0.55, 1.05), max: 1.05,
        size: rand(2.5, 5.5), color: cols[i % cols.length],
        rot: rand(0, TAU), vr: rand(-6, 6), shape: i % 3 === 0 ? 'star' : 'dot',
      });
    }
    G.floaters.push({
      x: clamp(sx, 70, W - 70), y: sy - 30, text: text || 'RINGED!',
      color: item.tier === 'rare' ? '#ffe38a' : '#fff6dc',
      life: 1.05, max: 1.05, size: item.tier === 'rare' ? 40 : 34, vy: -58,
    });
  }

  function spawnMiss(sx, sy, text) {
    G.floaters.push({
      x: clamp(sx, 80, W - 80), y: Math.max(392, sy - 28),
      text: text || 'MISS', color: '#ffd9b0', life: 0.9, max: 0.9, size: 28, vy: -34,
    });
    for (let i = 0; i < 6; i++) {
      const a = rand(0, TAU);
      G.particles.push({ x: sx, y: sy, vx: Math.cos(a) * rand(20, 70), vy: rand(-70, -20), g: 220, life: 0.5, max: 0.5, size: 2.6, color: '#ffcf9a', rot: a, vr: 2, shape: 'dot' });
    }
  }

  // Called once the ring has come to rest (after any slide). Only the single target counts.
  function resolveRest() {
    const ring = G.ring;
    ring.x = ring.restX; ring.d = ring.restD; ring.h = 0;
    ring.rested = true; ring.restT = 0;
    if (G.phase !== 'flying') return;

    const item = G.items[0];
    if (!item) return;
    const tx = itemWorldX(item), td = itemWorldD(item);
    const dx = (ring.restX - tx) / item.rx;
    const dz = (ring.restD - td) / item.rz;
    const dist = dx * dx + dz * dz;
    const onTable = Math.abs(ring.restX) <= 1.0 && ring.restD >= 0.1 && ring.restD <= 1.04;
    const restScreen = worldToScreen(ring.restX, ring.restD, 0);

    if (!item.caught && dist <= 1 && onTable) {
      item.caught = true;
      item.caughtT = 0.001;
      ring.caught = true;
      ring.caughtItem = item;
      const sy = restScreen.y - PHYS.ITEM_PX * item.size * restScreen.scale * 0.45;
      spawnCatch(item, restScreen.x, sy, G.used === 1 ? 'FIRST TRY!' : 'RINGED!');
      G.shake = 8;
      sfx.hit();
      vibrate(16);
      updateHUD();
      finishLevel(true, 'ringed');
    } else {
      ring.missed = true;
      const slipped = ring.slideTime > 0 && ring.touchedTarget;
      spawnMiss(restScreen.x, restScreen.y, slipped ? 'SLIPPED!' : 'MISS');
      G.shake = 3;
      sfx.miss();
      updateHUD();
      if (G.throwsLeft <= 0) finishLevel(false, 'out');
    }
  }

  function finishLevel(win, reason) {
    if (G.phase === 'winPending' || G.phase === 'losePending' || G.phase === 'won' || G.phase === 'lost') return;
    G.pendingWin = win;
    G.pendingReason = reason || '';
    G.phase = win ? 'winPending' : 'losePending';
    G.pendingT = win ? 0.9 : 0.7;
    if (win) sfx.win(); else sfx.fail();
  }

  function computeStars(win) {
    if (!win) return 0;
    const L = G.level;
    return G.used <= L.starUsed3 ? 3 : G.used <= L.starUsed2 ? 2 : 1;
  }

  function showResult() {
    const win = G.pendingWin;
    const stars = computeStars(win);
    G.phase = win ? 'won' : 'lost';
    G.paused = true;
    G.result = { win, stars, reason: G.pendingReason };
    if (win) {
      G.save.unlocked = Math.max(G.save.unlocked, Math.min(100, G.levelId + 1));
      G.save.lastLevel = Math.min(100, G.levelId + 1);
      const prev = G.save.best[G.levelId] || { stars: 0 };
      G.save.best[G.levelId] = { stars: Math.max(prev.stars, stars) };
    } else {
      G.save.lastLevel = G.levelId;
    }
    persist();

    const L = G.level;
    const item = L.items[0];
    $('resTitle').textContent = win ? (G.levelId === 100 ? 'NIGHT MARKET KING!' : 'RINGED!') : 'SO CLOSE!';
    $('resTitle').className = 'res-title ' + (win ? 'win' : 'lose');
    $('resSub').textContent = win
      ? (G.levelId === 100
        ? 'You ringed every prize in the night market!'
        : (stars === 3 ? 'First ring! The prize is yours.' : stars === 2 ? 'Second ring — nice and steady.' : `Ringed it on try ${G.used}. The prize is yours.`))
      : `Out of rings — the ${item.name} got away. Try again!`;

    const starWrap = $('resStars');
    starWrap.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('span');
      s.className = 'res-star' + (i < stars ? ' on' : '');
      s.textContent = '★';
      s.style.animationDelay = (0.18 * i + 0.1) + 's';
      starWrap.appendChild(s);
    }
    const tableDesc = [];
    if (item.moving && item.moving.ampX) tableDesc.push('Moving');
    if (item.moving && item.moving.ampD) tableDesc.push('Swaying');
    if (L.slip > 0) tableDesc.push(`Slippery ${Math.max(1, Math.round(L.slip * 100))}%`);
    if (L.wind) tableDesc.push('Windy');
    const tableText = tableDesc.length ? tableDesc.join(' · ') : 'Calm table';
    $('resStats').innerHTML = win
      ? `<div class="stat"><span>Prize</span><b>${item.name}</b></div>
         <div class="stat"><span>Rings used</span><b>${G.used} / ${G.throwsTotal}</b></div>
         <div class="stat col"><span>Table</span><b>${tableText}</b></div>`
      : `<div class="stat"><span>Target</span><b>${item.name}</b></div>
         <div class="stat"><span>Rings used</span><b>${G.used} / ${G.throwsTotal}</b></div>
         <div class="stat col"><span>Table</span><b>${tableText}</b></div>`;

    const btnNext = $('btnNext');
    btnNext.style.display = win && G.levelId < 100 ? '' : 'none';
    $('btnAgain').textContent = win ? 'PLAY AGAIN' : 'TRY AGAIN';
    if (portal && portal.enabled) {
      portal.gameplayStop();
      portal.reportProgress(clearedPercent());
      if (win && G.levelId === 100) portal.happytime();
    }
    showModal('modalResult');
    if (win) {
      for (let i = 0; i < stars; i++) setTimeout(() => sfx.star(), 220 + i * 200);
      for (let i = 0; i < 36; i++) {
        G.particles.push({
          x: rand(40, W - 40), y: rand(120, 420),
          vx: rand(-90, 90), vy: rand(-180, -30), g: 180,
          life: rand(1.0, 1.8), max: 1.8, size: rand(3, 6),
          color: ['#ffe38a', '#ff9ec4', '#7ff0e0', '#ffb347'][i % 4],
          rot: rand(0, TAU), vr: rand(-8, 8), shape: i % 2 ? 'star' : 'dot',
        });
      }
    }
  }

  // ── HUD / 界面 ────────────────────────────────────────────────
  function updateHUD() {
    if (!G.level) return;
    const L = G.level;
    const item = L.items[0];
    $('hudLevel').textContent = L.name;
    $('hudGoal').textContent = `Target: ${item.name}`;
    $('hudRingsBig').textContent = String(G.throwsLeft);
    const ringsEl = $('hudRings');
    if (ringsEl.childElementCount !== L.throws) {
      ringsEl.innerHTML = '';
      for (let i = 0; i < L.throws; i++) {
        const d = document.createElement('i');
        d.className = 'ring-dot';
        ringsEl.appendChild(d);
      }
    }
    [...ringsEl.children].forEach((el, i) => el.classList.toggle('used', i >= G.throwsLeft));
    const tags = [];
    if (item.moving && item.moving.ampX) tags.push('<span class="tag move">MOVING</span>');
    if (item.moving && item.moving.ampD) tags.push('<span class="tag sway">SWAYING</span>');
    if (L.slip > 0) tags.push(`<span class="tag slip">SLIPPERY ${Math.max(1, Math.round(L.slip * 100))}%</span>`);
    $('hudTags').innerHTML = tags.join('');
    const windEl = $('hudWind');
    if (L.wind && Math.abs(L.wind) > 0.005) {
      windEl.classList.remove('hidden');
      const strength = clamp(Math.round((Math.abs(L.wind) / 0.2) * 3), 1, 3);
      windEl.innerHTML = `WIND ${L.wind > 0 ? '→' : '←'} <span>${'›'.repeat(strength)}</span>`;
    } else {
      windEl.classList.add('hidden');
    }
    let hint = '';
    if (G.phase === 'aim' && !G.pointer.down) {
      if (G.used === 0) hint = L.slip > 0 ? 'Drag to aim · Dashed lands, solid rests' : 'Drag to aim · Release to throw';
      else hint = L.slip > 0 ? 'Aim again · Dashed lands, solid rests' : 'Aim again · Make it stay';
    }
    $('hintBar').textContent = hint;
  }

  function applyStageTheme(th) {
    if (!th) return;
    const st = $('stage');
    if (st && st.style && typeof st.style.setProperty === 'function') {
      st.style.setProperty('--accent', th.accent);
      st.style.setProperty('--accent-2', th.accent2);
    }
  }

  function portalGameplayStop() {
    if (portal && portal.enabled) portal.gameplayStop();
  }
  function clearedPercent() {
    let n = 0;
    const best = (G.save && G.save.best) || {};
    for (let i = 1; i <= 100; i++) if (best[i] && best[i].stars > 0) n++;
    return n;
  }
  function levelContext() {
    const L = G.level;
    if (!L) return null;
    return { level: L.id, chapter: L.chapterId, target: L.goal.targetId, ringsLeft: G.throwsLeft };
  }
  function setupPortal() {
    if (!portal || !portal.enabled) return;
    portal.on('mute', (m) => {
      G.portalMuted = !!m;
      updateSoundUI();
    });
    portal.on('ready', () => {
      portal.reportProgress(clearedPercent());
      if (G.screen === 'play' && !G.paused) {
        portal.setContext(levelContext());
        portal.gameplayStart();
      }
    });
    portal.init().catch(() => {});
  }

  // 界面切换
  const SCREENS = ['scrHome', 'scrSelect'];
  function hideScreens() {
    SCREENS.forEach((id) => $(id).classList.remove('show'));
    $('hud').classList.add('hidden');
    $('hintBar').classList.add('hidden');
  }
  function showModal(id) { $(id).classList.add('show'); }
  function hideModal(id) { $(id).classList.remove('show'); }
  function hideAllModals() {
    ['modalPause', 'modalResult', 'modalHelp', 'modalPrivacy'].forEach((id) => $(id).classList.remove('show'));
  }

  function prepareLevel(levelId) {
    const L = LEVELS[levelId - 1];
    G.level = L;
    G.levelId = levelId;
    applyStageTheme(L.theme);
    G.items = L.items.map((it) => Object.assign({}, it, {
      caught: false, caughtT: 0,
      baseX: it.baseX != null ? it.baseX : it.x,
      baseDepth: it.baseDepth != null ? it.baseDepth : it.depth,
    }));
    G.throwsTotal = L.throws;
    G.throwsLeft = L.throws;
    G.used = 0;
    G.phase = 'aim';
    G.ring = null;
    G.pointer = { down: false, sx: 0, sy: 0, x: 0, y: 0 };
    G.particles = []; G.floaters = [];
    G.runTime = 0; G.shake = 0; G.paused = false;
    G.result = null; G.pendingT = 0;
    updateHUD();
    $('hintBar').classList.remove('hidden');
  }

  function startLevel(levelId) {
    levelId = clamp(levelId, 1, 100);
    hideAllModals();
    hideScreens();
    G.screen = 'play';
    $('hud').classList.remove('hidden');
    prepareLevel(levelId);
    if (portal && portal.enabled) {
      portal.setContext(levelContext());
      portal.gameplayStart();
    }
  }

  function showHome() {
    if (portal && portal.enabled) { portal.gameplayStop(); portal.clearContext(); }
    G.screen = 'home';
    G.paused = false;
    hideAllModals();
    hideScreens();
    G.phase = 'idle';
    G.ring = null;
    G.pointer.down = false;
    // 背景展示：空摊上的一顶皇冠
    G.items = [{
      id: 'crown', emoji: '', name: 'Crown', points: 200, size: 1.36, tier: 'rare',
      x: 0.02, depth: 0.5, baseX: 0.02, baseDepth: 0.5, moving: null,
      rx: 0.1, rz: 0.09, caught: false, caughtT: 0,
    }];
    G.level = LEVELS[0];
    G.throwsLeft = 5;
    applyStageTheme(THEMES[1]);
    updateHome();
    $('scrHome').classList.add('show');
  }

  function updateHome() {
    const best = G.save.best || {};
    let cleared = 0, stars = 0;
    for (let id = 1; id <= 100; id++) {
      const b = best[id];
      if (b && b.stars > 0) { cleared++; stars += b.stars; }
    }
    $('homeCleared').textContent = String(cleared);
    $('homeStars').textContent = String(stars);
    $('btnContinue').textContent = `PLAY · LEVEL ${G.save.lastLevel}`;
    updateSoundUI();
  }

  function updateSoundUI() {
    const label = `SOUND: ${isMuted() ? 'OFF' : 'ON'}`;
    $('btnSound').textContent = label;
    $('btnPauseSound').textContent = label;
  }
  function toggleSound() {
    if (G.portalMuted) return; // portal muteAudio setting takes priority
    G.save.muted = !G.save.muted;
    persist();
    updateSoundUI();
    if (!G.save.muted) sfx.click();
  }
  function openPrivacy() {
    sfx.click();
    showModal('modalPrivacy');
  }

  function buildSelect() {
    const wrap = $('selectList');
    wrap.innerHTML = '';
    const best = G.save.best || {};
    const effUnlocked = G.unlockAll ? 100 : G.save.unlocked;
    let totalStars = 0;
    let cleared = 0;
    for (let id = 1; id <= 100; id++) {
      const b = best[id];
      if (b && b.stars > 0) { cleared++; totalStars += b.stars; }
    }
    $('selectProgress').textContent = `Cleared ${cleared} / 100 · Stars ${totalStars} / 300`;

    for (const ch of DATA.CHAPTERS) {
      const th = THEMES[ch.id] || THEMES[1];
      const section = document.createElement('section');
      section.className = 'chapter';
      section.style.borderColor = withAlpha(th.accent, 0.34);
      section.style.background = `linear-gradient(135deg, ${withAlpha(th.accent, 0.09)}, rgba(255,255,255,0.03))`;
      const head = document.createElement('div');
      head.className = 'chapter-head';
      let chStars = 0, chCleared = 0;
      for (let i = 0; i < 10; i++) {
        const b = best[(ch.id - 1) * 10 + i + 1];
        if (b && b.stars > 0) { chCleared++; chStars += b.stars; }
      }
      head.innerHTML = `<div class="chapter-no" style="background:linear-gradient(180deg, ${th.accent}, ${th.accent2}); color:#24102a">CH ${ch.id}</div>
        <div class="chapter-info">
          <div class="chapter-name">${ch.name}</div>
          <div class="chapter-tag">${ch.tagline}</div>
        </div>
        <div class="chapter-stars">${chCleared}/10 · ★ ${chStars}</div>`;
      section.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'level-grid';
      for (let i = 0; i < 10; i++) {
        const id = (ch.id - 1) * 10 + i + 1;
        const L = LEVELS[id - 1];
        const b = best[id] || { stars: 0 };
        const unlocked = id <= effUnlocked;
        const btn = document.createElement('button');
        btn.className = 'lv-btn' + (b.stars > 0 ? ' done' : '') + (unlocked ? '' : ' locked') + (id === G.save.lastLevel ? ' current' : '');
        btn.dataset.level = String(id);
        btn.disabled = !unlocked;
        const starsHtml = [0, 1, 2].map((k) => `<i class="${k < b.stars ? 'on' : ''}">★</i>`).join('');
        btn.innerHTML = unlocked
          ? `<span class="lv-no">${id}</span><span class="lv-stars">${starsHtml}</span>`
          : `<span class="lv-no">${id}</span><span class="lock"></span>`;
        grid.appendChild(btn);
      }
      section.appendChild(grid);
      wrap.appendChild(section);
    }
  }

  function showSelect() {
    if (portal && portal.enabled) { portal.gameplayStop(); portal.clearContext(); }
    G.screen = 'select';
    G.paused = false;
    hideAllModals();
    hideScreens();
    buildSelect();
    $('scrSelect').classList.add('show');
    $('selectList').scrollTop = 0;
  }

  // ── 更新循环 ──────────────────────────────────────────────────
  function update(dt) {
    G.runTime += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);

    // 物品动画
    for (const it of G.items) if (it.caught && it.caughtT > 0) it.caughtT += dt;

    // 圈的飞行、落地与滑行
    const ring = G.ring;
    if (ring) {
      ring.spin += dt * 11;
      if (!ring.landed) {
        ring.t += dt;
        const tt = Math.min(ring.t, ring.aim.tLand);
        ring.x = ring.aim.vx0 * tt + 0.5 * ring.wind * tt * tt;
        ring.d = PHYS.LAUNCH_D + ring.aim.vd * tt;
        ring.h = Math.max(0, PHYS.H0 + PHYS.VH * tt - 0.5 * PHYS.G * tt * tt);
        if (ring.t >= ring.aim.tLand) {
          ring.landed = true;
          ring.x = ring.landX; ring.d = ring.landD; ring.h = 0;
          ring.slideT = 0;
          if (ring.slideTime <= 0) resolveRest();
          else sfx.slide();
        }
      } else if (!ring.rested) {
        // 光滑台面上继续滑行
        ring.slideT += dt;
        const st = Math.min(ring.slideT, ring.slideTime);
        const kk = ring.k;
        ring.x = ring.landX + ring.vxLand * st - 0.5 * (ring.vxLand * kk / 2) * st * st;
        ring.d = ring.landD + ring.vd * st - 0.5 * (ring.vd * kk / 2) * st * st;
        const item = G.items[0];
        if (item && !item.caught) {
          const dx = (ring.x - itemWorldX(item)) / item.rx;
          const dz = (ring.d - itemWorldD(item)) / item.rz;
          if (dx * dx + dz * dz <= 1) ring.touchedTarget = true;
        }
        if (ring.slideT >= ring.slideTime) resolveRest();
      } else {
        ring.restT += dt;
        if (G.phase === 'flying' && ring.restT >= 0.62) {
          G.ring = null;
          G.phase = 'aim';
          updateHUD();
        }
      }
    }

    // 结算延迟
    if (G.phase === 'winPending' || G.phase === 'losePending') {
      G.pendingT -= dt;
      if (G.pendingT <= 0) showResult();
    }

    updateParticles(dt);
  }

  let lastNow = 0;
  function frame(now) {
    if (!lastNow) lastNow = now;
    let dt = (now - lastNow) / 1000;
    lastNow = now;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(dt, 0.05);
    G.time += dt;
    if (G.screen === 'play' && !G.paused) update(dt);
    else if (G.screen !== 'play') updateParticles(dt);
    render();
    requestAnimationFrame(frame);
  }

  // ── 事件绑定 ──────────────────────────────────────────────────
  function bindEvents() {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);

    $('btnContinue').addEventListener('click', () => { sfx.click(); startLevel(G.save.lastLevel); });
    $('btnSelect').addEventListener('click', () => { sfx.click(); showSelect(); });
    $('btnHelp').addEventListener('click', () => { sfx.click(); showModal('modalHelp'); });
    $('btnSound').addEventListener('click', toggleSound);
    $('btnHelpClose').addEventListener('click', () => { sfx.click(); hideModal('modalHelp'); });
    $('btnPrivacy').addEventListener('click', openPrivacy);
    $('btnHelpPrivacy').addEventListener('click', openPrivacy);
    $('btnPausePrivacy').addEventListener('click', openPrivacy);
    $('btnPrivacyClose').addEventListener('click', () => { sfx.click(); hideModal('modalPrivacy'); });
    $('btnSelectBack').addEventListener('click', () => { sfx.click(); showHome(); });

    $('selectList').addEventListener('click', (e) => {
      const btn = e.target.closest('.lv-btn');
      if (!btn || btn.disabled) return;
      sfx.click();
      startLevel(Number(btn.dataset.level));
    });

    $('btnPause').addEventListener('click', () => {
      if (G.screen !== 'play' || G.phase === 'won' || G.phase === 'lost') return;
      sfx.click();
      G.paused = true;
      G.pointer.down = false;
      portalGameplayStop();
      updatePauseModal();
      showModal('modalPause');
    });
    $('btnResume').addEventListener('click', () => {
      sfx.click(); hideModal('modalPause'); G.paused = false;
      if (portal && portal.enabled) portal.gameplayStart();
    });
    $('btnPauseRestart').addEventListener('click', () => { sfx.click(); startLevel(G.levelId); });
    $('btnPauseSelect').addEventListener('click', () => { sfx.click(); showSelect(); });
    $('btnPauseSound').addEventListener('click', toggleSound);

    $('btnNext').addEventListener('click', () => { sfx.click(); startLevel(Math.min(100, G.levelId + 1)); });
    $('btnAgain').addEventListener('click', () => { sfx.click(); startLevel(G.levelId); });
    $('btnResultSelect').addEventListener('click', () => { sfx.click(); showSelect(); });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && G.screen === 'play' && G.phase === 'aim' && !G.paused) {
        G.paused = true;
        portalGameplayStop();
        updatePauseModal();
        showModal('modalPause');
      }
    });
    // iOS can suspend the AudioContext after interruptions; revive it on a real gesture.
    const reviveAudio = () => {
      if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    };
    document.addEventListener('touchend', reviveAudio, { passive: true });
    document.addEventListener('click', reviveAudio);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (G.screen === 'play' && G.phase !== 'won' && G.phase !== 'lost' && !$('modalPause').classList.contains('show') && !$('modalResult').classList.contains('show')) {
          G.paused = true; G.pointer.down = false; portalGameplayStop(); updatePauseModal(); showModal('modalPause');
        }
      }
    });
  }
  function updatePauseModal() {
    updateSoundUI();
  }

  // ── 启动 ──────────────────────────────────────────────────────
  function init() {
    G.save = loadSave();
    const params = new URLSearchParams(location.search);
    G.unlockAll = params.get('unlock') === 'all';
    resize();
    bindEvents();
    setupPortal();
    const startId = parseInt(params.get('level'), 10);
    const canStart = startId >= 1 && startId <= 100 && (G.unlockAll || startId <= G.save.unlocked);
    if (canStart) {
      startLevel(startId);
    } else if (portal && portal.enabled && !portal.forceMenu) {
      // CrazyGames: land players directly in gameplay (Full requirement)
      startLevel(clamp(G.save.lastLevel || 1, 1, 100));
    } else {
      showHome();
    }
    updateSoundUI();
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // 供测试与调试使用（不参与界面逻辑）
  window.__RING_GAME__ = { G, LEVELS, startLevel, showHome, showSelect, computeAim, worldToScreen, proj, PHYS, itemWorldX, itemWorldD, portal };
})();
