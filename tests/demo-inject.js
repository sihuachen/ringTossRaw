// Local QA helper only: auto-aim + freeze logic injected into demo.html (not part of the build).
(function () {
  const q = new URLSearchParams(location.search);
  const mode = q.get('demo') || 'aim';
  const level = parseInt(q.get('level') || '1', 10);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function canvasPoint(canvas, x, y) {
    const r = canvas.getBoundingClientRect();
    return { clientX: r.left + (x / 540) * r.width, clientY: r.top + (y / 960) * r.height };
  }
  function fire(canvas, type, x, y) {
    const p = canvasPoint(canvas, x, y);
    canvas.dispatchEvent(new PointerEvent(type, { clientX: p.clientX, clientY: p.clientY, pointerId: 1, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true }));
  }
  async function main() {
    while (!window.__RING_GAME__) await wait(50);
    const api = window.__RING_GAME__;
    const G = api.G;
    const canvas = document.getElementById('game');
    if (mode === 'help') { await wait(300); document.getElementById('btnHelp').click(); return; }
    api.startLevel(level);
    if (mode === 'pause') { await wait(500); document.getElementById('btnPause').click(); return; }
    await wait(400);
    const L = G.level;
    const target = G.items[0];
    const P = api.PHYS;
    const T = (P.VH + Math.sqrt(P.VH * P.VH + 2 * P.G * P.H0)) / P.G;
    const solve = (it) => {
      const k = L.k || 0;
      const coef = k > 0 ? T + 1 / k : T;
      const windCoef = k > 0 ? 0.5 * T * T + T / k : 0.5 * T * T;
      const tRest = T + (k > 0 ? 2 / k : 0);
      const at = G.runTime + tRest + 0.05;
      const Xr = api.itemWorldX(it, at);
      const Dr = api.itemWorldD(it, at);
      const wind = L.wind || 0;
      const vx0 = (Xr - wind * windCoef) / coef;
      const vd = (Dr - P.LAUNCH_D) / coef;
      const power = Math.max(0, Math.min(1, (vd - P.V_MIN) / (P.V_MAX - P.V_MIN)));
      const ang = Math.atan(vx0 / P.VXK);
      const len = P.DRAG_MIN + power * (P.DRAG_MAX - P.DRAG_MIN);
      return { dx: len * Math.sin(ang), dy: len * Math.cos(ang) };
    };
    const sx = 270, sy = 780;
    if (mode === 'aim' || mode === 'flight' || mode === 'miss' || mode === 'slide') {
      const d = mode === 'miss' ? { dx: 0, dy: 175 } : solve(target);
      fire(canvas, 'pointerdown', sx, sy);
      fire(canvas, 'pointermove', sx + d.dx, sy - d.dy);
      if (mode === 'aim' || mode === 'slide') return;
      fire(canvas, 'pointerup', sx + d.dx, sy - d.dy);
      if (mode === 'flight') {
        const watch = () => {
          if (G.ring && !G.ring.landed && G.ring.t > 0.42) { window.requestAnimationFrame = () => 0; return; }
          requestAnimationFrame(watch);
        };
        requestAnimationFrame(watch);
      }
      if (mode === 'miss') {
        const watch = () => {
          if (G.phase === 'aim' && G.used === 1 && G.ring === null) { window.requestAnimationFrame = () => 0; return; }
          requestAnimationFrame(watch);
        };
        requestAnimationFrame(watch);
      }
      return;
    }
    if (mode === 'result') {
      let guard = 0;
      while (G.phase !== 'won' && G.phase !== 'lost' && guard++ < 400) {
        if (G.phase === 'aim' && G.throwsLeft > 0) {
          const d = solve(target);
          fire(canvas, 'pointerdown', sx, sy);
          fire(canvas, 'pointermove', sx + d.dx, sy - d.dy);
          fire(canvas, 'pointerup', sx + d.dx, sy - d.dy);
        }
        await wait(120);
      }
      await wait(1300);
      window.requestAnimationFrame = () => 0;
    }
  }
  main();
})();
