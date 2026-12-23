// Level data validation for the single-target 100-level game.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { buildLevels, CHAPTERS, CATALOG, CURVES, T_FLIGHT } = require('../src/levels.js');
const LEVELS = buildLevels();

// Physics constants mirrored from game.js for reachability checks
const P = {
  G: 2.6, VH: 0.9, H0: 0.75, LAUNCH_D: 0.12,
  V_MIN: 0.12, V_MAX: 0.80, VXK: 0.55, MAX_ANGLE: 0.96,
};
const T = T_FLIGHT;
const TAN_MAX = Math.tan(P.MAX_ANGLE);

let checks = 0;
const ok = (cond, msg) => { checks++; assert.ok(cond, msg); };
const avg = (arr, f) => arr.reduce((a, b) => a + f(b), 0) / arr.length;
const isEnglish = (s) => /^[\x20-\x7E·—’]+$/.test(s);

// 1. Structure
ok(Array.isArray(LEVELS) && LEVELS.length === 100, 'exactly 100 levels');
ok(CHAPTERS.length === 10, '10 chapters');
ok(Object.keys(CATALOG).length >= 25, 'catalog has at least 25 prizes');
for (const ch of CHAPTERS) ok(isEnglish(ch.name) && isEnglish(ch.tagline), `chapter ${ch.id} text is English`);
for (const id of Object.keys(CATALOG)) ok(isEnglish(CATALOG[id].name), `prize ${id} name is English`);

const names = new Set();
for (let i = 0; i < 100; i++) {
  const L = LEVELS[i];
  const tag = `L${L.id}`;
  ok(L.id === i + 1, `${tag}: sequential id`);
  ok(L.chapterId === Math.floor(i / 10) + 1, `${tag}: chapter mapping`);
  ok(isEnglish(L.name), `${tag}: level name English (${L.name})`);
  ok(!names.has(L.name), `${tag}: unique name (${L.name})`);
  names.add(L.name);
  ok(isEnglish(L.goalText) && L.goalText === `Ring the ${L.items[0].name}!`, `${tag}: English goal text`);

  // 2. Single target
  ok(L.items.length === 1, `${tag}: exactly ONE target item (got ${L.items.length})`);
  const it = L.items[0];
  ok(CATALOG[it.id], `${tag}: item exists in catalog`);
  ok(L.goal.type === 'target' && L.goal.targetId === it.id && L.goal.targetName === it.name, `${tag}: goal points to the target`);
  ok(L.throws === CURVES.ringCount && L.throws === 3, `${tag}: three rings`);
  ok(L.starUsed3 === 1 && L.starUsed2 === 2, `${tag}: star thresholds 1/2`);
  ok(it.rx > 0.06 && it.rz > 0.05, `${tag}: catch radius positive`);
  ok(it.rx <= 0.15 && it.rz <= 0.13, `${tag}: catch radius not too generous`);

  // 3. Table bounds
  ok(it.baseDepth >= CURVES.depthMin - 1e-9 && it.baseDepth <= 0.955 + 1e-9, `${tag}: base depth within table (${it.baseDepth})`);
  ok(Math.abs(it.baseX) <= 0.66 + 1e-9, `${tag}: base x within table (${it.baseX})`);
  const mv = it.moving;
  const ampX = mv ? mv.ampX || 0 : 0;
  const ampD = mv ? mv.ampD || 0 : 0;
  if (mv) {
    ok(ampX >= 0 && ampD >= 0 && ampX + ampD > 0, `${tag}: movement has a component`);
    ok(it.baseX - ampX >= -0.66 - 1e-9 && it.baseX + ampX <= 0.66 + 1e-9, `${tag}: horizontal sweep stays on table`);
    ok(it.baseDepth - ampD >= CURVES.depthMin - 1e-9 && it.baseDepth + ampD <= 0.955 + 1e-9, `${tag}: depth sway stays on table`);
    if (ampX > 0) ok(Math.abs(mv.speedX) >= 0.5 && Math.abs(mv.speedX) <= 3.0, `${tag}: horizontal speed sane`);
    if (ampD > 0) ok(Math.abs(mv.speedD) >= 0.5 && Math.abs(mv.speedD) <= 1.6, `${tag}: depth speed sane`);
    ok(ampX <= 0.32 && ampD <= 0.09, `${tag}: movement amplitude sane`);
  } else {
    ok(L.id <= 2, `${tag}: only tutorial levels 1-2 are static`);
  }

  // 4. Slippery table curve
  if (L.id < 11) ok(L.slip === 0 && L.k === 0, `${tag}: no slip before level 11`);
  else {
    ok(L.slip > 0 && L.slip <= 1, `${tag}: slip in (0,1]`);
    ok(L.k >= 1.9 && L.k <= 18, `${tag}: friction k sane (${L.k})`);
  }
  // 5. Wind curve
  if (L.id < 31) ok(L.wind === 0, `${tag}: no wind before level 31`);
  else ok(Math.abs(L.wind) <= 0.2401, `${tag}: wind bounded`);

  // 6. Feature gates
  if (L.id < 3) ok(!mv, `${tag}: no movement in tutorial levels 1-2`);
  else ok(mv && ampX > 0, `${tag}: every level from 3 moves horizontally`);
  if (L.id >= 21) ok(mv && ampD > 0, `${tag}: every level from 21 sways in depth`);
  if (L.id < 21) ok(ampD === 0, `${tag}: no depth sway before level 21`);

  // 7. Reachability: rest = land + v/k, x and depth independently controllable.
  const k = L.k;
  const coef = k > 0 ? T + 1 / k : T;
  const windCoef = k > 0 ? 0.5 * T * T + T / k : 0.5 * T * T;
  const windShift = L.wind * windCoef;
  const xMin = -P.VXK * TAN_MAX * coef + windShift;
  const xMax = P.VXK * TAN_MAX * coef + windShift;
  const dMin = P.LAUNCH_D + P.V_MIN * coef;
  const dMax = P.LAUNCH_D + P.V_MAX * coef;
  // target center must be reachable (with a small margin) so 1-ring clears are possible
  ok(it.baseX >= xMin - it.rx * 0.5 && it.baseX <= xMax + it.rx * 0.5, `${tag}: target x center reachable (${it.baseX.toFixed(2)} in ${xMin.toFixed(2)}..${xMax.toFixed(2)})`);
  ok(it.baseX - ampX - it.rx <= xMax && it.baseX + ampX + it.rx >= xMin, `${tag}: target sweep intersects reachable x`);
  ok(it.baseDepth >= dMin - 1e-6 && it.baseDepth <= dMax + 1e-6, `${tag}: target depth reachable (${it.baseDepth.toFixed(2)} in ${dMin.toFixed(2)}..${dMax.toFixed(2)})`);
  // required aim controls stay inside drag limits
  const vd = (it.baseDepth - P.LAUNCH_D) / coef;
  ok(vd >= P.V_MIN - 1e-9 && vd <= P.V_MAX + 1e-9, `${tag}: depth power within drag range`);
  const vx0 = (it.baseX - windShift) / coef;
  ok(Math.abs(vx0) <= P.VXK * TAN_MAX + 1e-9, `${tag}: lateral aim within drag angle`);
}

// 8. Difficulty progression
const ch = (n) => LEVELS.filter((L) => L.chapterId === n);
ok(avg(ch(1), (L) => L.items[0].baseDepth) < avg(ch(5), (L) => L.items[0].baseDepth), 'target distance increases ch1 → ch5');
ok(avg(ch(5), (L) => L.items[0].baseDepth) < avg(ch(10), (L) => L.items[0].baseDepth), 'target distance increases ch5 → ch10');
ok(avg(ch(1), (L) => Math.abs(L.items[0].baseX)) < avg(ch(10), (L) => Math.abs(L.items[0].baseX)), 'lateral offset increases with chapters');
ok(avg(ch(1), (L) => L.catchScale) > avg(ch(10), (L) => L.catchScale), 'catch tolerance tightens with chapters');
ok(LEVELS.slice(0, 2).every((L) => !L.items[0].moving), 'levels 1-2 are static tutorials');
ok(LEVELS.slice(2).every((L) => L.items[0].moving && L.items[0].moving.ampX > 0), 'every level from 3 has a moving target');
ok(LEVELS.slice(20).every((L) => L.items[0].moving && L.items[0].moving.ampD > 0), 'every level from 21 sways in depth');
ok(LEVELS.slice(0, 20).every((L) => !L.items[0].moving || L.items[0].moving.ampD === 0), 'no depth sway before level 21');
ok(avg(ch(1), (L) => L.catchScale) > avg(ch(3), (L) => L.catchScale), 'tolerance drops sharply right after the tutorial');
ok(avg(ch(2), (L) => L.slip) < avg(ch(5), (L) => L.slip) && avg(ch(5), (L) => L.slip) < avg(ch(8), (L) => L.slip) && avg(ch(8), (L) => L.slip) < avg(ch(10), (L) => L.slip), 'slipperiness rises across chapters 2 → 5 → 8 → 10');
ok(LEVELS.filter((L) => L.id >= 11 && L.id <= 20).every((L) => L.slip > 0), 'slippery table starts in chapter 2');
ok(LEVELS.slice(30).some((L) => L.wind !== 0), 'wind appears from level 31');
ok(LEVELS.slice(0, 30).every((L) => L.wind === 0), 'no wind before level 31');
ok(avg(LEVELS.slice(2, 12), (L) => Math.abs(L.items[0].moving.speedX)) < avg(LEVELS.slice(80, 90), (L) => Math.abs(L.items[0].moving.speedX)), 'movement speed grows');
// chapter colour themes
const { THEMES } = require('../src/levels.js');
ok(Object.keys(THEMES).length === 10, '10 chapter themes defined');
for (const c of CHAPTERS) {
  const th = THEMES[c.id];
  ok(th && Array.isArray(th.sky) && th.sky.length === 4, `theme ${c.id}: 4-stop sky`);
  ok(Array.isArray(th.cloth) && th.cloth.length === 3, `theme ${c.id}: 3-stop cloth`);
  ok(th.awning.length === 2 && th.ring.length === 4, `theme ${c.id}: awning and ring palettes`);
  ok(th.accent && th.accent2, `theme ${c.id}: accent colours`);
  ok(LEVELS.filter((L) => L.chapterId === c.id).every((L) => L.theme === th), `chapter ${c.id}: all levels use its theme`);
}
ok(new Set(CHAPTERS.map((c) => THEMES[c.id].cloth[1])).size === 10, 'every chapter has a distinct tablecloth colour');
ok(new Set(CHAPTERS.map((c) => THEMES[c.id].sky[3])).size >= 8, 'chapter horizons vary in colour');
ok(avg(LEVELS.slice(20, 30), (L) => Math.abs(L.items[0].moving.ampX)) < avg(LEVELS.slice(80, 90), (L) => Math.abs(L.items[0].moving.ampX)), 'movement amplitude grows');
ok(avg(LEVELS.slice(2, 12), (L) => L.items[0].baseDepth) < 0.66, 'levels 3-12 already sit mid-to-far');

// 9. Content
for (const c of CHAPTERS) {
  const list = ch(c.id);
  ok(list.length === 10, `chapter ${c.id}: 10 levels`);
  ok(new Set(list.map((L) => L.goal.targetId)).size >= 8, `chapter ${c.id}: at least 8 distinct prizes`);
}
ok(LEVELS[89].goal.targetId === 'trophy', 'level 90 target is Trophy');
ok(LEVELS[99].goal.targetId === 'crown', 'level 100 target is Crown');
const finalL = LEVELS[99];
ok(finalL.items[0].moving && finalL.items[0].moving.ampX > 0 && finalL.items[0].moving.ampD > 0, 'level 100 target moves and sways');
ok(finalL.slip > 0.95 && finalL.k < 2.5, 'level 100 table is extremely slippery');
ok(finalL.wind !== 0, 'level 100 has wind');

// 10. Reproducible generation
const again = buildLevels();
ok(JSON.stringify(again) === JSON.stringify(LEVELS), 'generation is deterministic');

console.log(`✓ Level checks passed: ${checks} assertions, 100 levels / 10 chapters`);
console.log('Sample levels:');
for (const id of [1, 21, 41, 61, 81, 90, 100]) {
  const L = LEVELS[id - 1], it = L.items[0];
  const tags = [];
  if (it.moving && it.moving.ampX) tags.push(`moving ±${it.moving.ampX.toFixed(2)}`);
  if (it.moving && it.moving.ampD) tags.push(`sway ±${it.moving.ampD.toFixed(2)}`);
  if (L.slip) tags.push(`slippery ${Math.round(L.slip * 100)}%`);
  if (L.wind) tags.push(`wind ${L.wind.toFixed(2)}`);
  console.log(`  L${String(id).padStart(3)} [${L.chapterName}] ${L.name} — ${it.name}, dist ${it.depth.toFixed(2)}, x ${it.x.toFixed(2)}${tags.length ? ', ' + tags.join(', ') : ''}`);
}
