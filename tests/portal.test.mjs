// Unit tests for the CrazyGames portal adapter (src/portal.js) using a mocked SDK.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(root, 'src/portal.js'), 'utf8');

function makeSandbox({ hostname = 'example.com', search = '', sdk = null } = {}) {
  const sandbox = {
    console, Math, JSON, Object, Array, Number, String, Boolean, Promise, URLSearchParams,
    location: { hostname, search },
    setTimeout: (fn) => { Promise.resolve().then(fn); return 0; },
    clearTimeout: () => {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  if (sdk) sandbox.CrazyGames = { SDK: sdk };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'src/portal.js' });
  return sandbox;
}

function makeSdk() {
  const calls = [];
  const settingsListeners = [];
  const sdk = {
    environment: 'uninitialized',
    async init() { sdk.environment = 'crazygames'; calls.push('init'); },
    game: {
      settings: { muteAudio: true, disableChat: false },
      isOfflineMode: false,
      loadingStart() { calls.push('loadingStart'); },
      loadingStop() { calls.push('loadingStop'); },
      gameplayStart() { calls.push('gameplayStart'); },
      gameplayStop() { calls.push('gameplayStop'); },
      happytime() { calls.push('happytime'); },
      reportGameCompletedPercentage(v) { calls.push('progress:' + v); },
      setGameContext(c) { calls.push('ctx:' + JSON.stringify(c)); },
      clearGameContext() { calls.push('clearContext'); },
      addSettingsChangeListener(fn) { settingsListeners.push(fn); },
    },
  };
  return { sdk, calls, settingsListeners };
}

let checks = 0;
const ok = (cond, msg) => { checks++; assert.ok(cond, msg); };

// 1. Disabled on ordinary hosts (local preview, itch, GitHub Pages)
{
  const sb = makeSandbox({ hostname: 'example.com', sdk: makeSdk().sdk });
  const P = sb.RING_PORTAL;
  ok(P.enabled === false, 'adapter disabled on non-crazygames host');
  ok(P.forceMenu === false, 'menu flag default false');
  ok((await P.init()) === false, 'init is a no-op when disabled');
  P.gameplayStart(); P.gameplayStop(); P.happytime(); P.reportProgress(50);
  P.setContext({ level: 1 }); P.clearContext();
  ok(true, 'disabled adapter methods are safe no-ops');
}

// 2. Active on a crazygames.com domain with full SDK flow
{
  const mock = makeSdk();
  const sb = makeSandbox({ hostname: 'www.crazygames.com', sdk: mock.sdk });
  const P = sb.RING_PORTAL;
  ok(P.enabled === true && P.onCrazyDomain === true, 'adapter enabled on crazygames.com');
  const events = [];
  P.on('mute', (m) => events.push('mute:' + m));
  P.on('ready', () => events.push('ready'));

  // Enter gameplay before SDK finishes init: should queue and flush once ready
  P.gameplayStart();
  ok((await P.init()) === true, 'SDK init resolves true');
  ok(P.ready === true, 'adapter ready after init');
  ok(P.muted === true, 'portal muteAudio setting captured');
  ok(events.includes('mute:true') && events.includes('ready'), 'mute and ready events fired');
  ok(mock.calls.includes('init'), 'SDK.init called');
  ok(mock.calls.includes('loadingStart'), 'loadingStart reported');
  ok(mock.calls.includes('loadingStop'), 'loadingStop reported before gameplay');
  ok(mock.calls.indexOf('loadingStart') < mock.calls.indexOf('loadingStop'), 'loading start before stop');
  ok(mock.calls.includes('gameplayStart'), 'queued gameplayStart flushed after ready');
  ok(mock.calls.filter((c) => c === 'gameplayStart').length === 1, 'gameplayStart not duplicated');

  // Second init call returns the same promise
  ok((await P.init()) === true && mock.calls.filter((c) => c === 'init').length === 1, 'init is idempotent');

  // Subsequent events go straight through
  P.gameplayStop();
  P.gameplayStart();
  ok(mock.calls.includes('gameplayStop'), 'gameplayStop forwarded');
  ok(mock.calls.filter((c) => c === 'gameplayStart').length === 2, 'gameplayStart forwarded after ready');

  // Settings listener updates mute state
  mock.sdk.game.settings = { muteAudio: false, disableChat: false };
  mock.settingsListeners.forEach((fn) => fn(mock.sdk.game.settings));
  ok(P.muted === false && events.includes('mute:false'), 'settings change listener updates mute state');

  // Progress clamping + context + happy time
  P.reportProgress(37.6); P.reportProgress(150); P.reportProgress(-3);
  ok(mock.calls.includes('progress:38') && mock.calls.includes('progress:100') && mock.calls.includes('progress:0'), 'progress is clamped and rounded');
  P.setContext({ level: 12, target: 'crown' });
  P.clearContext();
  ok(mock.calls.some((c) => c.startsWith('ctx:{"level":12')), 'setGameContext forwarded');
  ok(mock.calls.includes('clearContext'), 'clearGameContext forwarded');
  P.happytime();
  ok(mock.calls.includes('happytime'), 'happytime forwarded');
}

// 3. Local testing mode via ?portal=crazygames + ?menu=1, and graceful fallback without SDK
{
  const sb = makeSandbox({ hostname: 'localhost', search: '?portal=crazygames&menu=1&useLocalSdk=true', sdk: makeSdk().sdk });
  const P = sb.RING_PORTAL;
  ok(P.enabled === true && P.forceMenu === true, 'forced portal mode + menu flag on localhost');
  ok((await P.init()) === true, 'local SDK init works');

  const sb2 = makeSandbox({ hostname: 'www.crazygames.com', search: '', sdk: null });
  const P2 = sb2.RING_PORTAL;
  ok((await P2.init()) === false, 'missing SDK fails gracefully');
  ok(P2.ready === false, 'adapter not ready without SDK');
  P2.gameplayStart(); P2.gameplayStop(); P2.reportProgress(10); P2.setContext({});
  ok(true, 'methods stay safe without SDK');
}

console.log(`✓ Portal adapter tests passed: ${checks} assertions`);
