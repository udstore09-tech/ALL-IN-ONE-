// Headless smoke test: stubs canvas/DOM, runs real modules, no npm deps.
import fs from 'node:fs';
import path from 'node:path';

const noop = () => {};
const gradient = { addColorStop: noop };

function makeCtx(canvas) {
  const ctx = {
    canvas,
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    quadraticCurveTo: noop, bezierCurveTo: noop, arc: noop, arcTo: noop, rect: noop, ellipse: noop,
    fill: noop, stroke: noop, clip: noop, translate: noop, scale: noop, rotate: noop,
    setTransform: noop, resetTransform: noop, clearRect: noop, fillRect: noop, strokeRect: noop,
    fillText: noop, strokeText: noop, drawImage: noop, putImageData: noop,
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
    createPattern: () => null, measureText: () => ({ width: 10 }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  };
  return ctx;
}

function makeCanvas(w = 300, h = 150) {
  const c = { width: w, height: h, clientWidth: w, clientHeight: h, style: {},
    getContext: () => makeCtx(c), addEventListener: noop, toDataURL: () => '' };
  return c;
}

const listeners = new Map();
function makeEl(tag, id) {
  const el = {
    tagName: tag, id: id || '', textContent: '', className: '', innerHTML: '',
    style: {}, dataset: {}, offsetWidth: 10, children: [], _classes: new Set(),
    addEventListener: noop, removeEventListener: noop, appendChild: noop, remove: noop,
    querySelector: () => makeEl('div'), querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    getContext: () => makeCtx(el), focus: noop, blur: noop,
  };
  Object.defineProperty(el, 'classList', {
    get() {
      const s = el._classes;
      return {
        add: (...c) => c.forEach(x => s.add(x)),
        remove: (...c) => c.forEach(x => s.delete(x)),
        toggle: (c, on) => (on === undefined ? (s.has(c) ? s.delete(c) : s.add(c)) : (on ? s.add(c) : s.delete(c))),
        contains: (c) => s.has(c),
      };
    },
  });
  return el;
}

const els = new Map();
const getEl = (id) => {
  if (!els.has(id)) {
    const e = makeEl('div', id);
    if (id === 'game') { e.getContext = () => makeCtx(e); e.clientWidth = 1280; e.clientHeight = 720; }
    els.set(id, e);
  }
  return els.get(id);
};

const slotEls = ['attack', 'dash', 'wave', 'slam', 'whirl', 'grasp', 'flurry', 'ult'].map(s => {
  const e = makeEl('div'); e.dataset = { slot: s }; e.querySelector = () => makeEl('div');
  return e;
});

global.document = {
  getElementById: getEl,
  querySelector: () => null,
  querySelectorAll: (sel) => (sel === '.slot' ? slotEls : sel === '[data-action]' ? [] : []),
  createElement: (t) => makeEl(t),
  addEventListener: noop,
  body: makeEl('body'),
  hidden: false,
  fonts: { load: () => Promise.resolve() },
};
global.window = {
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  addEventListener: noop, removeEventListener: noop,
  AudioContext: undefined, webkitAudioContext: undefined,
  requestAnimationFrame: noop,
};
global.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = v; } };
global.performance = { now: () => Date.now() };
global.requestAnimationFrame = noop;

const { Game } = await import('../js/game.js');
const { Input } = await import('../js/input.js');
const { AudioEngine } = await import('../js/audio.js');
const { Ripper, Crusher, Vile, Shade, GoreTitan } = await import('../js/enemies.js');
const { FX } = await import('../js/fx.js');

const errors = [];
function step(game, ms = 16.7, frames = 1) {
  for (let i = 0; i < frames; i++) {
    try { game.frame(ms / 1000); }
    catch (e) { errors.push(e); if (errors.length > 3) throw e; }
  }
}

const canvas = getEl('game');
Input.init(canvas);
const game = new Game(canvas);
console.log('✓ Game constructed, state =', game.state);

step(game, 16.7, 30);
console.log('✓ Menu frames ok, camX =', game.camX.toFixed(1));

game.startGame();
console.log('✓ startGame, state =', game.state);
step(game, 16.7, 60);
console.log('✓ 1s gameplay: enemies =', game.enemies.length, 'wave =', game.wave);

// simulate a fight: player attacks, abilities, everything
const p = game.player;
const inputs = ['attack', 'dash', 'wave', 'slam', 'whirl', 'jump'];
for (let i = 0; i < 900; i++) {
  if (i % 7 === 0) Input.press(inputs[((i / 7) | 0) % inputs.length]);
  Input.held.right = i % 40 < 20;
  Input.held.left = i % 40 >= 20;
  step(game, 16.7, 1);
  p.energy = p.maxEnergy; // keep abilities flowing
}
console.log('✓ 15s simulated combat: kills =', game.stats.kills, 'score =', Math.round(game.score), 'wave =', game.wave, 'combo =', game.combo, 'hp =', Math.round(p.hp));

// force boss wave
game.wave = 4; game.waveActive = false; game.waveDelay = 0;
game.enemies = []; game.spawnQueue = [];
step(game, 16.7, 300);
const boss = game.enemies.find(e => e.isBoss);
console.log('✓ Boss wave triggered =', !!boss, boss ? `hp ${Math.round(boss.hp)}` : '');

// ultimate test
p.ult = 100;
Input.press('ult');
step(game, 16.7, 400);
console.log('✓ Ult executed, state =', p.state, 'ult =', Math.round(p.ult));

// kill boss → check wave clear
if (boss && !boss.dead) { game.damageEnemy(boss, 99999, { source: 'ult', big: true }); }
step(game, 16.7, 200);
console.log('✓ After boss kill: kills =', game.stats.kills, 'waveActive =', game.waveActive);

// player death → game over screen
p.iframes = 0;
p.takeDamage(999, p.x + 10);
step(game, 33, 200);
console.log('✓ Death → state =', game.state, 'best =', JSON.stringify(game.best));

// restart
game.startGame();
step(game, 16.7, 120);
console.log('✓ Restart ok, state =', game.state, 'hp =', game.player.hp);

// exercise every enemy type pose + render
game.enemies = [];
for (const [i, T] of [Ripper, Crusher, Vile, Shade, GoreTitan].entries()) {
  const e = new T(game, 400 + i * 200, 5);
  game.enemies.push(e);
  for (const st of ['spawn', 'chase', 'windup', 'attack', 'recover', 'hurt']) {
    e.state = st; e.t = 0.2; e.move = ['smash', 'charge', 'summon', 'barrage'][i % 4];
    e.windupDur = 0.5; e.hurtDur = 0.2;
    try { e.render(getCtxFor(game)); } catch (err) { errors.push(new Error(`${e.type}/${st}: ${err.message}`)); }
  }
}
function getCtxFor(g) { return g.ctx; }
console.log('✓ All enemy types render in all states');

// FX stress
FX.flash(100, 100, '#fff', 100, 0.3);
FX.slash(100, 100, 60, 0, 1, 'rgba(255,255,255,0.5)', {});
FX.ghost({ joints: game.player.joints, color: '#fff', width: 4, life: 0.2 });
FX.number(10, 10, 42, { crit: true });
FX.update(0.016);
FX.render(game.ctx);
FX.renderDecals(game.ctx);
console.log('✓ FX render ok');

if (errors.length) {
  console.log('\n✗ ERRORS:');
  for (const e of errors) console.log(' -', e.message, '\n', (e.stack || '').split('\n').slice(0, 4).join('\n'));
  process.exit(1);
}
console.log('\n✓ ALL SMOKE TESTS PASSED');
