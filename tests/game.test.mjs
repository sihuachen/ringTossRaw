// Game-loop integration test: loads the real levels.js + art.js + game.js in Node with
// lightweight DOM/Canvas stubs, drives real pointer events frame by frame.
// New single-target mechanics: 1 prize, 3 rings, slide (slippery) physics, moving/swaying
// targets, wind, star rating by rings used, English-only UI.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const noop = () => {};
const gradient = { addColorStop: noop };
const ctxTarget = {};
const ctxStub = new Proxy(ctxTarget, {
  get(target, prop) {
    if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
    if (prop === 'measureText') return () => ({ width: 10 });
    if (prop in target) return target[prop];
    if (typeof prop === 'string') return noop;
    return undefined;
  },
  set(target, prop, value) { target[prop] = value; return true; },
});

function makeClassList() {
  const s = new Set();
  return {
    add(...c) { c.forEach((x) => s.add(x)); },
    remove(...c) { c.forEach((x) => s.delete(x)); },
    toggle(c, force) {
      if (force === undefined) { if (s.has(c)) s.delete(c); else s.add(c); }
      else if (force) s.add(c); else s.delete(c);
    },
    contains(c) { return s.has(c); },
    _set: s,
  };
}

function makeEl(tag, id) {
  const listeners = {};
  const el = {
    tagName: tag.toUpperCase(), id: id || '', style: {}, dataset: {}, children: [],
    classList: makeClassList(), textContent: '', disabled: false, offsetWidth: 100,
    width: 0, height: 0, scrollTop: 0, _innerHTML: '', _listeners: listeners,
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    dispatch(type, ev) { (listeners[type] || []).forEach((fn) => fn(ev)); },
    appendChild(child) { this.children.push(child); child.parentNode = this; return child; },
    getContext(kind) { assert.equal(kind, '2d'); return ctxStub; },
    setPointerCapture: noop,
    getBoundingClientRect() { return { left: 0, top: 0, width: 540, height: 960 }; },
    closest() { return null; },
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return el._innerHTML; },
    set(v) { el._innerHTML = String(v); if (v === '') el.children = []; },
  });
  Object.defineProperty(el, 'className', {
    get() { return [...el.classList._set].join(' '); },
    set(v) {
      el.classList._set.clear();
      String(v).split(/\s+/).filter(Boolean).forEach((c) => el.classList._set.add(c));
    },
  });
  return el;
}

function createGame(opts = {}) {
  const store = new Map(Object.entries(opts.storage || {}));
  const listeners = {};
  const docListeners = {};
  const elements = new Map();
  const document = {
    readyState: 'complete',
    hidden: false,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeEl(id === 'game' ? 'canvas' : 'div', id));
      return elements.get(id);
    },
    createElement(tag) { return makeEl(tag, ''); },
    addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); },
  };
  const sandbox = {
    console, Math, JSON, Date, Object, Array, Number, String, Boolean, RegExp, Error,
    isFinite, isNaN, parseInt, parseFloat, Map, Set, Symbol, Promise, URLSearchParams,
    setTimeout: () => 0, clearTimeout: noop, setInterval: () => 0, clearInterval: noop,
    document,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: (k) => { store.delete(k); },
    },
    navigator: {},
    location: { search: opts.search || '', href: 'http://localhost/' },
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    requestAnimationFrame(cb) { sandbox.__raf = cb; return 1; },
    cancelAnimationFrame: noop,
    performance: { now: () => 0 },
    __raf: null,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const f of ['src/levels.js', 'src/art.js', 'src/portal.js', 'src/game.js']) {
    vm.runInContext(read(f), sandbox, { filename: f });
  }
  const api = sandbox.__RING_GAME__;
  if (!api) throw new Error('game.js did not expose the test API');
  return { sandbox, api, document, store, elements, canvas: document.getElementById('game') };
}

function makeStepper(env) {
  let now = 0;
  return function step(ms = 30) {
    now += ms;
    const cb = env.sandbox.__raf;
    if (!cb) throw new Error('requestAnimationFrame not registered');
    env.sandbox.__raf = null;
    cb(now);
  };
}

const T_FLIGHT = (api) => {
  const P = api.PHYS;
  return (P.VH + Math.sqrt(P.VH * P.VH + 2 * P.G * P.H0)) / P.G;
};

function fireDrag(env, sx, sy, dx, dy) {
  const c = env.canvas;
  const ev = (x, y) => ({ clientX: x, clientY: y, pointerId: 1, preventDefault: noop });
  c.dispatch('pointerdown', ev(sx, sy));
  c.dispatch('pointermove', ev(sx + dx, sy - dy));
  c.dispatch('pointerup', ev(sx + dx, sy - dy));
}

// Inverse solver: pick drag vector so the ring comes to REST on the target at rest time.
function solveDrag(env, target, lead = 0.05) {
  const { api } = env;
  const G = api.G, L = G.level, P = api.PHYS;
  const T = T_FLIGHT(api);
  const k = L.k || 0;
  const coef = k > 0 ? T + 1 / k : T;
  const windCoef = k > 0 ? 0.5 * T * T + T / k : 0.5 * T * T;
  const tRest = T + (k > 0 ? 2 / k : 0);
  const at = G.runTime + tRest + lead;
  const Xr = api.itemWorldX(target, at);
  const Dr = api.itemWorldD(target, at);
  const wind = L.wind || 0;
  const vx0 = (Xr - wind * windCoef) / coef;
  const vd = (Dr - P.LAUNCH_D) / coef;
  const power = (vd - P.V_MIN) / (P.V_MAX - P.V_MIN);
  const ang = Math.atan(vx0 / P.VXK);
  const len = P.DRAG_MIN + power * (P.DRAG_MAX - P.DRAG_MIN);
  return { dx: len * Math.sin(ang), dy: len * Math.cos(ang), power, ang, Xr, Dr, coef, tRest };
}

function throwAtTarget(env, target) {
  const s = solveDrag(env, target);
  fireDrag(env, 270, 780, s.dx, s.dy);
  return s;
}

// Full-power straight-up throw: flies past the back of the table, guaranteed miss.
function throwMiss(env) {
  fireDrag(env, 270, 780, 0, 175);
}

function waitFor(env, step, cond, maxSteps = 600, ms = 30) {
  for (let i = 0; i < maxSteps; i++) {
    if (cond()) return true;
    step(ms);
  }
  return cond();
}

let checks = 0;
const ok = (cond, msg) => { checks++; assert.ok(cond, msg); };

// ── Scenario 1: all 100 levels are clearable on the first ring (3 stars) ──
const env = createGame();
const step = makeStepper(env);
step(16);
const { api } = env;
ok(api.LEVELS.length === 100, 'loaded 100 levels');
ok(api.G.screen === 'home', 'starts on home screen');
ok(env.document.getElementById('scrHome').classList.contains('show'), 'home screen shown');
ok(env.document.getElementById('btnContinue').textContent.includes('PLAY · LEVEL 1'), 'English continue button');

for (let id = 1; id <= 100; id++) {
  api.startLevel(id);
  const G = api.G;
  const L = G.level;
  ok(G.screen === 'play' && G.levelId === id, `L${id}: level started`);
  ok(G.items.length === 1, `L${id}: exactly one target in play`);
  ok(G.throwsLeft === 3 && G.used === 0 && G.phase === 'aim', `L${id}: fresh state (3 rings, aiming)`);
  const target = G.items[0];
  // difficulty schedule
  if (id <= 2) ok(!target.moving, `L${id}: tutorial prize is static`);
  else ok(target.moving && target.moving.ampX > 0, `L${id}: prize moves horizontally from level 3`);
  ok(id >= 21 ? (target.moving && target.moving.ampD > 0) : (!target.moving || !target.moving.ampD), `L${id}: sway schedule`);
  ok(id >= 11 ? L.slip > 0 : L.slip === 0, `L${id}: slip schedule`);
  const aim = solveDrag(env, target);
  ok(aim.power >= -1e-9 && aim.power <= 1 + 1e-9, `L${id}: solver power in range (${aim.power})`);
  ok(Math.abs(aim.ang) <= api.PHYS.MAX_ANGLE + 1e-9, `L${id}: solver angle in range (${aim.ang})`);
  ok(aim.dy > 8 && Math.hypot(aim.dx, aim.dy) >= 22, `L${id}: drag valid`);
  fireDrag(env, 270, 780, aim.dx, aim.dy);
  ok(G.phase === 'flying' && G.used === 1 && G.throwsLeft === 2, `L${id}: ring thrown`);
  const done = waitFor(env, step, () => G.phase === 'won' || G.phase === 'lost', 900, 20);
  ok(done && G.phase === 'won', `L${id}: cleared on first ring (phase=${G.phase})`);
  ok(G.result && G.result.win === true, `L${id}: win result recorded`);
  ok(G.result.stars === 3, `L${id}: first-ring clear = 3 stars (got ${G.result.stars})`);
  ok(G.used === 1, `L${id}: used exactly one ring`);
  ok(target.caught === true, `L${id}: target caught`);
  ok(env.document.getElementById('modalResult').classList.contains('show'), `L${id}: result modal shown`);
  const title = env.document.getElementById('resTitle').textContent;
  ok(id === 100 ? title === 'NIGHT MARKET KING!' : title === 'RINGED!', `L${id}: English result title (${title})`);
  const saveData = JSON.parse(env.store.get('ring_toss_save_v1'));
  ok(saveData.unlocked === Math.min(100, id + 1), `L${id}: unlock progress saved`);
  ok(saveData.best[id] && saveData.best[id].stars === 3, `L${id}: best stars saved`);
}
console.log(`✓ 100/100 levels cleared on the first ring (300 stars): ${checks} assertions so far`);

// ── Scenario 2: star rating (2 stars / 1 star), fail after 3 misses, result buttons ──
{
  const e = createGame();
  const st = makeStepper(e);
  st(16);
  const G = e.api.G;
  e.api.startLevel(1);
  let target = G.items[0];
  throwMiss(e);
  ok(G.used === 1 && G.throwsLeft === 2, 'miss consumes one ring');
  waitFor(e, st, () => G.phase === 'aim', 400);
  ok(G.phase === 'aim' && G.ring === null, 'back to aim after a miss');
  ok(target.caught === false, 'missed target still there');
  ok(G.floaters.length >= 0, 'floater container exists');
  throwAtTarget(e, target);
  waitFor(e, st, () => G.phase === 'won', 600);
  ok(G.phase === 'won' && G.result.stars === 2, 'second-ring clear = 2 stars');
  ok(e.document.getElementById('resSub').textContent.includes('Second ring'), '2-star subtitle');
  ok(e.document.getElementById('btnAgain').textContent === 'PLAY AGAIN', 'English replay button');
  ok(e.document.getElementById('btnNext').style.display === '', 'next level button visible');
  // Ring rest position matched the target
  ok(Math.abs(G.ring.restX - target.baseX) < 0.04 && Math.abs(G.ring.restD - target.baseDepth) < 0.04, 'rest position lands on target');
  // Next Level button
  e.document.getElementById('btnNext').dispatch('click', { target: e.document.getElementById('btnNext') });
  ok(G.screen === 'play' && G.levelId === 2 && G.used === 0, 'NEXT LEVEL advances');

  // 1 star: two misses then hit
  e.api.startLevel(1);
  target = G.items[0];
  throwMiss(e); waitFor(e, st, () => G.phase === 'aim', 400);
  throwMiss(e); waitFor(e, st, () => G.phase === 'aim', 400);
  ok(G.used === 2, 'two misses used');
  throwAtTarget(e, target);
  waitFor(e, st, () => G.phase === 'won', 600);
  ok(G.phase === 'won' && G.result.stars === 1, 'third-ring clear = 1 star');
  ok(G.used === 3, 'three rings used');
  const sd = JSON.parse(e.store.get('ring_toss_save_v1'));
  ok(sd.best[1].stars === 2, 'best stars keeps the higher previous score (2)');

  // Fail: 3 misses on a fresh save
  const ef = createGame();
  const stf = makeStepper(ef);
  stf(16);
  const Gf = ef.api.G;
  ef.api.startLevel(1);
  for (let i = 0; i < 3; i++) {
    throwMiss(ef);
    if (i < 2) {
      waitFor(ef, stf, () => Gf.phase === 'aim', 400);
      ok(Gf.phase === 'aim', `miss ${i + 1}: returns to aim`);
    }
  }
  waitFor(ef, stf, () => Gf.phase === 'lost', 600);
  ok(Gf.phase === 'lost', 'out of rings = lost');
  ok(Gf.result && Gf.result.win === false && Gf.result.reason === 'out' && Gf.result.stars === 0, 'fail result details');
  ok(ef.document.getElementById('resTitle').textContent === 'SO CLOSE!', 'English fail title');
  ok(ef.document.getElementById('resSub').textContent.includes(Gf.level.items[0].name), 'fail subtitle names the prize');
  const sdf = JSON.parse(ef.store.get('ring_toss_save_v1'));
  ok(sdf.unlocked === 1, 'failing does not unlock the next level');
  ok(ef.document.getElementById('btnNext').style.display === 'none', 'next button hidden on fail');
  console.log('✓ ring/star/fail flow verified');
}

// ── Scenario 3: slippery table — LAND on target but slide off, then rest on target ──
{
  const probe = createGame();
  const P = probe.api.PHYS;
  const T = T_FLIGHT(probe.api);
  let candidate = null, landingAim = null;
  for (const L of probe.api.LEVELS) {
    if (!L.slip || L.k > 9) continue; // mid-slip level, static check below isolates skid physics
    const it = L.items[0];
    const k = L.k;
    const vd = (it.baseDepth - P.LAUNCH_D) / T;
    const power = (vd - P.V_MIN) / (P.V_MAX - P.V_MIN);
    if (power < 0 || power > 1) continue;
    const wind = L.wind || 0;
    const vx0 = (it.baseX - 0.5 * wind * T * T) / T;
    const tanA = vx0 / P.VXK;
    if (Math.abs(tanA) > Math.tan(P.MAX_ANGLE)) continue;
    const ang = Math.atan(tanA);
    const len = P.DRAG_MIN + power * (P.DRAG_MAX - P.DRAG_MIN);
    const restX = it.baseX + (vx0 + wind * T) / k;
    const restD = it.baseDepth + vd / k;
    const nd = ((restX - it.baseX) / it.rx) ** 2 + ((restD - it.baseDepth) / it.rz) ** 2;
    if (nd > 1.15) {
      candidate = L;
      landingAim = { dx: len * Math.sin(ang), dy: len * Math.cos(ang), restX, restD, nd };
      break;
    }
  }
  ok(candidate, 'found a slippery level where landing on target skids off');
  const e = createGame();
  const st = makeStepper(e);
  st(16);
  const G = e.api.G;
  e.api.startLevel(candidate.id);
  const target = G.items[0];
  // isolate skid physics: hold the prize still at its base position
  target.moving = null;
  target.x = target.baseX; target.depth = target.baseDepth;
  fireDrag(e, 270, 780, landingAim.dx, landingAim.dy);
  ok(G.ring.slideTime > 0 && G.ring.k > 0, 'ring has slide physics on slippery level');
  let sawSlipped = false;
  for (let i = 0; i < 300; i++) {
    st(30);
    if (G.floaters.some((f) => f.text === 'SLIPPED!')) sawSlipped = true;
    if (G.ring && G.ring.rested) break;
  }
  ok(Math.abs(G.ring.landX - target.baseX) < 0.01 && Math.abs(G.ring.landD - target.baseDepth) < 0.01, 'ring touched down on the target center');
  const restDist2 = ((G.ring.restX - target.baseX) / target.rx) ** 2 + ((G.ring.restD - target.baseDepth) / target.rz) ** 2;
  ok(restDist2 > 1, `skidded off target (normalized dist ${restDist2.toFixed(2)})`);
  ok(sawSlipped, 'SLIPPED! feedback shown');
  ok(target.caught === false && G.used === 1 && G.throwsLeft === 2, 'skid-off counts as a miss');
  waitFor(e, st, () => G.phase === 'aim', 400);
  ok(G.phase === 'aim', 'ready for next ring after skid');
  // Now aim for the REST position (accounting for slide) → should win with 2 stars
  const solve = solveDrag(e, target);
  ok(Math.abs(solve.Dr - target.baseDepth) < 0.05, 'solver targets rest depth');
  fireDrag(e, 270, 780, solve.dx, solve.dy);
  waitFor(e, st, () => G.phase === 'won', 600);
  ok(G.phase === 'won' && G.result.stars === 2, 'rest-on-target clears the slippery level');
  ok(G.ring.restX != null && Math.abs(G.ring.restX - target.baseX) < 0.05 && Math.abs(G.ring.restD - target.baseDepth) < 0.05, 'solver rest matches target');

  // Non-slippery level: no slide at all
  const e0 = createGame();
  const st0 = makeStepper(e0);
  st0(16);
  e0.api.startLevel(1);
  const tg0 = e0.api.G.items[0];
  throwAtTarget(e0, tg0);
  let sawRest = false;
  for (let i = 0; i < 200; i++) {
    st0(30);
    if (e0.api.G.ring && e0.api.G.ring.landed) {
      ok(e0.api.G.ring.slideTime === 0, 'no slide on calm table');
      ok(e0.api.G.ring.landX === e0.api.G.ring.restX, 'rest equals landing without slip');
      sawRest = true;
      break;
    }
  }
  ok(sawRest, 'observed calm-table landing');
  console.log('✓ slippery skid & landing/rest distinction verified');
}

// ── Scenario 4: moving + swaying + wind + max slip (level 100) ──
{
  const e = createGame();
  const st = makeStepper(e);
  st(16);
  const G = e.api.G;
  e.api.startLevel(100);
  const L = G.level, target = G.items[0];
  ok(L.name === 'Night Market King' && target.id === 'crown', 'level 100 is Night Market King with the Crown');
  ok(target.moving && target.moving.ampX > 0.2 && target.moving.ampD > 0.03, 'level 100 moves horizontally and sways in depth');
  ok(L.wind !== 0 && L.slip > 0.95 && L.k < 2.5, 'level 100 has wind and extreme slip');
  const x0 = e.api.itemWorldX(target, 0), x1 = e.api.itemWorldX(target, 0.7);
  ok(Math.abs(x1 - x0) > 0.02, 'target actually moves over time');
  const d0 = e.api.itemWorldD(target, 0), d1 = e.api.itemWorldD(target, 0.6);
  ok(Math.abs(d1 - d0) > 0.005, 'target depth actually sways over time');
  const hudTags = e.document.getElementById('hudTags').innerHTML;
  ok(hudTags.includes('MOVING') && hudTags.includes('SWAYING') && hudTags.includes('SLIPPERY 100%'), 'HUD shows MOVING / SWAYING / SLIPPERY 100%');
  ok(!e.document.getElementById('hudWind').classList.contains('hidden'), 'HUD shows wind chip');
  ok(e.document.getElementById('hudGoal').textContent === 'Target: Crown', 'HUD shows target name');
  ok(e.document.getElementById('hudRingsBig').textContent === '3', 'HUD shows ring count');
  throwAtTarget(e, target);
  waitFor(e, st, () => G.phase === 'won' || G.phase === 'lost', 800);
  ok(G.phase === 'won' && G.result.stars === 3, 'level 100 cleared on the first ring');
  ok(e.document.getElementById('resTitle').textContent === 'NIGHT MARKET KING!', 'final level title');
  ok(e.document.getElementById('btnNext').style.display === 'none', 'no next button after final level');
  ok(e.document.getElementById('btnAgain').textContent === 'PLAY AGAIN', 'final result buttons');
  console.log('✓ moving / sway / wind / final-level flow verified');
}

// ── Scenario 4b: difficulty jumps starting at level 3 ──
{
  const e = createGame();
  const st = makeStepper(e);
  st(16);
  const G = e.api.G;
  e.api.startLevel(1);
  ok(!G.items[0].moving && G.level.slip === 0, 'L1: static, no slip');
  e.api.startLevel(2);
  ok(!G.items[0].moving && G.level.slip === 0, 'L2: static, no slip');
  e.api.startLevel(3);
  const t3 = G.items[0];
  ok(t3.moving && t3.moving.ampX > 0 && !t3.moving.ampD, 'L3: target moves horizontally (no sway yet)');
  ok(G.level.slip === 0 && G.level.wind === 0, 'L3: no slip or wind yet');
  ok(G.throwsLeft === 3, 'L3: three rings');
  ok(e.document.getElementById('hudTags').innerHTML.includes('MOVING'), 'L3: HUD shows MOVING');
  e.api.startLevel(11);
  ok(G.level.slip > 0 && G.level.k > 0, 'L11: slippery table begins');
  ok(e.document.getElementById('hudTags').innerHTML.includes('SLIPPERY'), 'L11: HUD shows SLIPPERY');
  e.api.startLevel(21);
  ok(G.items[0].moving.ampD > 0, 'L21: depth sway begins');
  ok(e.document.getElementById('hudTags').innerHTML.includes('SWAYING'), 'L21: HUD shows SWAYING');
  const windLevel = e.api.LEVELS.find((L) => L.id >= 31 && L.wind !== 0);
  ok(windLevel, 'wind exists from level 31');
  e.api.startLevel(windLevel.id);
  ok(!e.document.getElementById('hudWind').classList.contains('hidden'), 'wind level shows WIND chip');
  // tolerance drops promptly after the tutorial
  const l1 = e.api.LEVELS[0], l3 = e.api.LEVELS[2], l10 = e.api.LEVELS[9];
  ok(l3.items[0].rx < l1.items[0].rx && l10.items[0].rx < l3.items[0].rx, 'catch zone shrinks from level 1 → 3 → 10');
  ok(e.api.LEVELS.every((L) => L.throws === 3), 'every level gives exactly 3 rings');
  console.log('✓ difficulty schedule from level 3 verified');
}

// ── Scenario 5: pause / resume / restart ──
{
  const e = createGame();
  const st = makeStepper(e);
  st(16);
  const G = e.api.G;
  e.api.startLevel(72);
  throwMiss(e);
  e.document.getElementById('btnPause').dispatch('click', { target: e.document.getElementById('btnPause') });
  ok(G.paused === true, 'pause button pauses');
  ok(e.document.getElementById('modalPause').classList.contains('show'), 'pause modal shown');
  const rt = G.runTime;
  for (let i = 0; i < 40; i++) st(50);
  ok(G.runTime === rt, 'simulation frozen while paused');
  e.document.getElementById('btnResume').dispatch('click', { target: e.document.getElementById('btnResume') });
  ok(G.paused === false, 'resume button resumes');
  st(50);
  ok(G.runTime > rt, 'simulation advances after resume');
  e.document.getElementById('btnPause').dispatch('click', { target: e.document.getElementById('btnPause') });
  e.document.getElementById('btnPauseRestart').dispatch('click', { target: e.document.getElementById('btnPauseRestart') });
  ok(G.phase === 'aim' && G.used === 0 && G.throwsLeft === 3 && G.ring === null && G.paused === false, 'retry resets the level');
  console.log('✓ pause / resume / retry verified');
}

// ── Scenario 6: select screen, save restore, URL params ──
{
  const storage = {
    ring_toss_save_v1: JSON.stringify({
      unlocked: 37, lastLevel: 36,
      best: { 1: { stars: 3 }, 36: { stars: 2 } }, muted: false,
    }),
  };
  const e = createGame({ storage });
  const st = makeStepper(e);
  st(16);
  const G = e.api.G;
  ok(G.save.unlocked === 37 && G.save.lastLevel === 36, 'save restored');
  ok(e.document.getElementById('homeCleared').textContent === '2', 'home cleared count');
  ok(e.document.getElementById('homeStars').textContent === '5', 'home star count');
  ok(e.document.getElementById('btnContinue').textContent === 'PLAY · LEVEL 36', 'continue points at last level');
  e.api.showSelect();
  const list = e.document.getElementById('selectList');
  ok(list.children.length === 10, 'select renders 10 chapters');
  for (const ch of list.children) ok(ch.children[1].children.length === 10, 'each chapter renders 10 levels');
  const allBtns = list.children.flatMap((ch) => ch.children[1].children);
  ok(allBtns.length === 100, '100 level buttons');
  ok(allBtns[36].disabled === false && allBtns[37].disabled === true, 'unlock gating at level 37');
  ok(allBtns[0].classList.contains('done'), 'cleared level marked done');
  ok(e.document.getElementById('selectProgress').textContent === 'Cleared 2 / 100 · Stars 5 / 300', 'English select progress');

  const eAll = createGame({ storage, search: '?unlock=all&level=100' });
  makeStepper(eAll)(16);
  ok(eAll.api.G.screen === 'play' && eAll.api.G.levelId === 100 && eAll.api.G.phase === 'aim', 'URL params jump to level 100');
  const eLocked = createGame({ storage, search: '?level=50' });
  makeStepper(eLocked)(16);
  ok(eLocked.api.G.screen === 'home', 'locked level param does not bypass progress');
  const eOk = createGame({ storage, search: '?level=30' });
  makeStepper(eOk)(16);
  ok(eOk.api.G.screen === 'play' && eOk.api.G.levelId === 30, 'unlocked level param works');
  console.log('✓ select / save / URL params verified');
}

// ── Scenario 7: English-only UI + single-target content guarantees ──
{
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const cjk = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
  for (const f of ['src/index.html', 'src/style.css', 'src/levels.js', 'src/art.js', 'src/portal.js', 'src/game.js']) {
    const cleaned = strip(read(f));
    const m = cleaned.match(cjk);
    ok(!m, `${f}: no CJK characters in UI/code strings (found ${m && m[0]})`);
  }
  for (const id of Object.keys(require('../src/levels.js').CATALOG)) {
    const c = require('../src/levels.js').CATALOG[id];
    ok(/^[\x20-\x7E]+$/.test(c.name), `catalog ${id} name is ASCII English`);
  }
  ok(!/[\u4e00-\u9fff]/.test(read('index.html').replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script>[\s\S]*?<\/script>/, '')), 'built index.html markup is English');
  console.log('✓ English-only UI verified');
}

console.log(`\nAll game integration tests passed: ${checks} assertions`);
