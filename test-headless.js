/* Corpse Run — headless smoke + behavior tests.
   Loads the game's <script> from index.html into a Node vm with DOM/canvas
   stubs and drives real frames through the captured rAF callback.
   Covers the remaster work for issue #2: working icons + pinch-zoom lock,
   the duck/slam second mechanic, and distance-unlocked obstacles (bats at
   500m, fallen logs at 1000m) on top of the original run loop.
   Run: node test-headless.js   (exit code 0 = all checks passed) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const readme = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const src = blocks.sort((a, b) => b.length - a.length)[0];
if (!src || src.length < 10000) { console.error('FAIL: game script not found'); process.exit(1); }

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('  ok  ' + name); }
  else { failed++; console.log('FAIL  ' + name); }
}
function section(name, fn) {
  try { fn(); }
  catch (e) { failed++; console.log('FAIL  [' + name + '] threw: ' + (e && e.message)); }
}

function gradStub() { return { addColorStop() {} }; }
function ctxStub() {
  return new Proxy({}, {
    get(t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return gradStub;
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'canvas') return null;
      if (typeof k === 'string' && !(k in t)) t[k] = function () {};
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}
function elStub() {
  return {
    style: {}, textContent: '', value: '', disabled: false, onclick: null,
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
      contains(c) { return this._s.has(c); },
      toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); }
    },
    setAttribute() {}, appendChild() {}, addEventListener() {},
    getContext: () => ctxStub(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 768, height: 432 })
  };
}

function loadGame() {
  const winListeners = {}, docListeners = {}, canvasListeners = {};
  const store = {};
  const els = {};
  const canvas = elStub();
  canvas.addEventListener = (type, fn) => { (canvasListeners[type] = canvasListeners[type] || []).push(fn); };
  els['game'] = canvas;
  const doc = {
    hidden: false,
    getElementById: id => (els[id] = els[id] || elStub()),
    createElement: () => elStub(),
    addEventListener: (type, fn) => { (docListeners[type] = docListeners[type] || []).push(fn); },
    body: elStub()
  };
  let rafCb = null;
  const sandbox = {
    console, Math, JSON, Date, Blob,
    setInterval, clearInterval, setTimeout, clearTimeout,
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    },
    navigator: {},
    document: doc,
    requestAnimationFrame: cb => { rafCb = cb; },
    addEventListener: (type, fn) => { (winListeners[type] = winListeners[type] || []).push(fn); }
    // AudioContext deliberately absent: AU must degrade silently.
    // fetch deliberately absent: the tracker must no-op.
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.module = { exports: {} };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'corpse-run-script.js' });
  return {
    api: sandbox.module.exports,
    winListeners, docListeners, canvasListeners,
    _ts: 0,
    frames(n, stepMs) {
      for (let i = 0; i < n; i++) {
        const cb = rafCb; rafCb = null;
        if (!cb) throw new Error('rAF chain broke at frame ' + i);
        this._ts += (stepMs || 16.7);
        cb(this._ts);
      }
    },
    key(code) { (docListeners.keydown || []).forEach(fn => fn({ code, preventDefault() {}, target: null })); },
    keyup(code) { (docListeners.keyup || []).forEach(fn => fn({ code, preventDefault() {}, target: null })); }
  };
}

/* ---------------- static checks: icons, viewport, docs ---------------- */
console.log('— static —');
check('viewport locks pinch zoom (user-scalable=no)', /name="viewport"[^>]*user-scalable=no/.test(html));
check('no dead favicon.ico reference', !html.includes('href="favicon.ico"'));
check('no dead favicon.png reference', !html.includes('href="favicon.png"'));
check('no dead apple-touch-icon.png reference', !html.includes('href="apple-touch-icon.png"'));
check('favicon.svg is linked', html.includes('rel="icon" type="image/svg+xml" href="favicon.svg"'));
check('favicon.svg exists and is an SVG',
  fs.existsSync(path.join(__dirname, 'favicon.svg')) &&
  fs.readFileSync(path.join(__dirname, 'favicon.svg'), 'utf8').includes('<svg'));
check('og.png serves as the raster icon fallback', html.includes('rel="apple-touch-icon"') && html.includes('href="og.png"'));
check('start screen teaches the bat + duck', html.includes('🦇') && html.includes('Duck button'));
check('hint line documents duck/slam', /id="hint">[^<]*slam/.test(html));
check('README documents the duck controls', /\| Duck \/ slam \|/.test(readme));
check('README documents bats and logs', readme.includes('🦇') && readme.includes('🪵'));

/* ---------------- instance 1: the run, the duck, the bat ---------------- */
console.log('— main instance —');
const G = loadGame();
const A = G.api;
section('exports', () => {
  check('exports present', !!A && typeof A.resetGame === 'function');
  check('duck API exported', typeof A.duckStart === 'function' && typeof A.duckEnd === 'function');
  check('bat def: flying, unlocks at 500m', !!A.OBSTACLES.bat && A.OBSTACLES.bat.yOff > 0 && A.OBSTACLES.bat.unlockM === 500);
  check('log def: wide, unlocks at 1000m', !!A.OBSTACLES.log && A.OBSTACLES.log.w >= 70 && A.OBSTACLES.log.unlockM === 1000);
});

G.frames(30);
check('boots to menu with zero errors', A.state.gameState === 'menu');
G.key('Space');
check('Space starts the run', A.state.gameState === 'playing');
G.frames(30);
check('distance accrues', A.state.distPx > 0);
check('ghost runs on the ground', A.state.ghost.y === A.GROUND_Y && A.state.ghost.jumps === 0);

section('jump / double-jump', () => {
  A.jump();
  check('first jump leaves with JUMP_VEL', A.state.ghost.vy === A.JUMP_VEL && A.state.ghost.jumps === 1);
  A.jump();
  check('double jump fires with JUMP2_VEL', A.state.ghost.vy === A.JUMP2_VEL && A.state.ghost.jumps === 2);
  A.jump();
  check('third press is a no-op', A.state.ghost.vy === A.JUMP2_VEL && A.state.ghost.jumps === 2);
  G.frames(90);
  check('ghost lands and resets jumps', A.state.ghost.y === A.GROUND_Y && A.state.ghost.jumps === 0);
});

section('duck hitbox', () => {
  const stand = A.ghostHitbox();
  A.duckStart();
  const duck = A.ghostHitbox();
  check('ducking flag set', A.state.ghost.ducking === true);
  check('ducking squashes the hitbox (38 -> 22)', stand.h === 38 && duck.h === 22);
  check('ducking hitbox clears the bat band',
    duck.y >= A.GROUND_Y - A.OBSTACLES.bat.yOff);   // top of duck box at/below bat's underside
  A.duckEnd();
  check('duck end restores the standing hitbox', A.ghostHitbox().h === 38 && A.state.ghost.ducking === false);
});

section('slam', () => {
  A.jump();
  G.frames(4);                       // rising
  check('ghost is airborne and rising', A.state.ghost.jumps === 1 && A.state.ghost.vy < 0);
  A.duckStart();
  check('ducking mid-air slams (vy = 1500)', A.state.ghost.vy === 1500);
  G.frames(30);
  check('slam lands the ghost', A.state.ghost.y === A.GROUND_Y && A.state.ghost.jumps === 0);
  A.duckEnd();
});

function pushObstacle(key, x) {
  const def = A.OBSTACLES[key];
  A.state.obstacles.push({ key, x, w: def.w, h: def.h, yOff: def.yOff || 0, passed: false, phase: 0 });
}
function restart() { G.key('Space'); G.frames(2); }

section('bat vs standing ghost', () => {
  pushObstacle('bat', A.state.ghost.x + 10);
  G.frames(3);
  check('a bat at head height ends a standing run', A.state.gameState === 'dead');
});

section('bat vs ducking ghost', () => {
  restart();
  check('run restarted', A.state.gameState === 'playing');
  A.duckStart();
  pushObstacle('bat', A.state.ghost.x + 320);
  G.frames(40);
  check('bat is inbound', A.state.obstacles.some(o => o.key === 'bat'));
  G.frames(80);
  check('ducking ghost survives the bat pass', A.state.gameState === 'playing');
  A.duckEnd();
});

section('bat vs jumping ghost', () => {
  pushObstacle('bat', A.state.ghost.x + 10);
  A.jump();
  G.frames(3);
  check('jumping up into a bat ends the run', A.state.gameState === 'dead');
});

section('rock regression', () => {
  restart();
  pushObstacle('rock', A.state.ghost.x + 5);
  G.frames(3);
  check('a rock still ends the run', A.state.gameState === 'dead');
});

section('pause freeze', () => {
  restart();
  G.frames(20);
  const d0 = A.state.distPx;
  G.key('KeyP');
  check('P pauses', A.state.paused === true);
  G.frames(60);
  check('distance is frozen while paused', A.state.distPx === d0);
  G.key('KeyP');
  check('P resumes', A.state.paused === false);
  G.frames(20);
  check('distance runs again after resume', A.state.distPx > d0);
});

section('soak: 120 simulated seconds with an autoplayer', () => {
  if (A.state.gameState === 'dead') restart();
  let sawBat = false;
  for (let i = 0; i < 7200; i++) {
    const st = A.state;
    if (st.gameState !== 'playing') break;
    const gx = st.ghost.x;
    let nearest = null;
    for (const o of st.obstacles) {
      if (o.x + o.w / 2 < gx - 20) continue;
      if (!nearest || o.x < nearest.x) nearest = o;
    }
    if (nearest) {
      const dx = nearest.x - gx;
      if (nearest.key === 'bat') { if (dx < 150) A.duckStart(); }
      else if (dx < 115 && st.ghost.jumps === 0) { A.duckEnd(); A.jump(); }
      if (nearest.key === 'bat' && dx < 400) sawBat = true;
    } else if (st.ghost.jumps === 0) {
      A.duckEnd();
    }
    G.frames(1);
  }
  const st = A.state;
  check('soak completes without errors', st.gameState === 'playing' || st.gameState === 'dead');
  check('soak run passed the bat unlock (500m+)', st.distPx / A.PX_PER_M > 500 || sawBat);
});

/* ---------------- instance 2: unlock gating + checkpoint ramp ---------------- */
console.log('— gating instance —');
const G2 = loadGame();
const B = G2.api;
G2.frames(5);
B.resetGame();

function spawnKeys(api, n) {
  api.state.obstacles.length = 0;
  for (let i = 0; i < n; i++) api.spawnObstacle(10000 + i * 500);
  return new Set(api.state.obstacles.map(o => o.key));
}
section('spawn pool gating', () => {
  B.setDistPx(0);
  const early = spawnKeys(B, 240);
  check('before 500m only the base set spawns',
    [...early].every(k => ['raptor', 'viper', 'rock', 'puddle'].includes(k)));
  B.setDistPx(600 * B.PX_PER_M);
  const mid = spawnKeys(B, 240);
  check('bats join the pool at 500m+', mid.has('bat'));
  check('logs still locked at 600m', !mid.has('log'));
  B.setDistPx(1200 * B.PX_PER_M);
  const late = spawnKeys(B, 240);
  check('logs join the pool at 1000m+', late.has('log'));
  check('bats still spawn late', late.has('bat'));
});

section('checkpoint speed ramp', () => {
  B.resetGame();
  B.setDistPx(499 * B.PX_PER_M);
  for (let i = 0; i < 40 && B.state.checkpointsPassed < 1; i++) G2.frames(1);
  check('crossing 500m registers the checkpoint', B.state.checkpointsPassed === 1);
  check('speed ramps by SPEED_PER_CHECKPOINT',
    B.state.speed === B.START_SPEED + B.SPEED_PER_CHECKPOINT);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
