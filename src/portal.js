/* CrazyGames portal adapter.
 * - Only activates on *.crazygames.com or with ?portal=crazygames (for local testing).
 * - Initialises the CrazyGames HTML5 SDK v3 when available, forwards gameplay events,
 *   respects the portal muteAudio setting and reports progress / game context.
 * - Fails silently and safely when the SDK is unavailable (plain web hosting, itch.io, offline). */
(function () {
  'use strict';
  const LOC = (typeof location !== 'undefined' && location) || {};
  const params = new URLSearchParams(LOC.search || '');
  const host = LOC.hostname || '';
  const onCrazyDomain = /(^|\.)crazygames\.com$/i.test(host);
  const enabled = onCrazyDomain || params.get('portal') === 'crazygames';
  const forceMenu = params.get('menu') === '1';

  let sdk = null;
  let ready = false;
  let initPromise = null;
  let wantPlaying = false;
  let loadingStopped = false;
  let muted = false;
  let offline = false;
  const handlers = { mute: [], ready: [] };

  function on(event, fn) {
    if (handlers[event] && typeof fn === 'function') handlers[event].push(fn);
  }
  function emit(event, value) {
    (handlers[event] || []).forEach((fn) => { try { fn(value); } catch (e) {} });
  }
  function hasSdk() {
    return typeof window !== 'undefined' && window.CrazyGames && window.CrazyGames.SDK;
  }
  function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

  function applySettings(settings) {
    if (settings && typeof settings.muteAudio === 'boolean' && settings.muteAudio !== muted) {
      muted = settings.muteAudio;
      emit('mute', muted);
    }
  }
  function settingsChanged(settings) { applySettings(settings); }

  function startSdkGameplay() {
    if (!ready) return;
    try {
      if (!loadingStopped) {
        loadingStopped = true;
        sdk.game.loadingStop();
      }
      sdk.game.gameplayStart();
    } catch (e) {}
  }

  async function init() {
    if (!enabled) return false;
    if (initPromise) return initPromise;
    initPromise = (async () => {
      // The SDK script is loaded with defer; wait briefly for it if needed.
      for (let i = 0; i < 60 && !hasSdk(); i++) await wait(100);
      if (!hasSdk()) return false;
      sdk = window.CrazyGames.SDK;
      try {
        await sdk.init();
      } catch (e) {
        return false;
      }
      try {
        if (sdk.environment === 'disabled') return false;
        ready = true;
        try {
          offline = !!(sdk.game && sdk.game.isOfflineMode);
        } catch (e) {}
        try { sdk.game.loadingStart(); } catch (e) {}
        try { applySettings(sdk.game.settings); } catch (e) {}
        try { sdk.game.addSettingsChangeListener(settingsChanged); } catch (e) {}
        if (wantPlaying) startSdkGameplay();
        emit('ready', true);
        return true;
      } catch (e) {
        return false;
      }
    })();
    return initPromise;
  }

  function gameplayStart() {
    wantPlaying = true;
    startSdkGameplay();
  }
  function gameplayStop() {
    wantPlaying = false;
    if (!ready) return;
    try { sdk.game.gameplayStop(); } catch (e) {}
  }
  function happytime() {
    if (ready) { try { sdk.game.happytime(); } catch (e) {} }
  }
  function reportProgress(pct) {
    if (!ready) return;
    try {
      sdk.game.reportGameCompletedPercentage(Math.max(0, Math.min(100, Math.round(pct))));
    } catch (e) {}
  }
  function setContext(context) {
    if (ready) { try { sdk.game.setGameContext(context); } catch (e) {} }
  }
  function clearContext() {
    if (ready) { try { sdk.game.clearGameContext(); } catch (e) {} }
  }

  window.RING_PORTAL = {
    enabled,
    onCrazyDomain,
    forceMenu,
    get ready() { return ready; },
    get muted() { return muted; },
    get offline() { return offline; },
    init,
    on,
    gameplayStart,
    gameplayStop,
    happytime,
    reportProgress,
    setContext,
    clearContext,
  };
})();
