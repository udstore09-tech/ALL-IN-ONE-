// Render real game frames headlessly to PNG for visual inspection.
import { Surface, writePNG } from './raster.mjs';

const W = 1280, H = 720;
const surf = new Surface(W, H);
const ctx = surf.getContext();

// scene document.createElement('canvas') → Surface too
const noop = () => {};
global.document = {
  getElementById: (id) => {
    if (id === 'game') return { getContext: () => ctx, clientWidth: W, clientHeight: H, width: W, height: H, style: {}, addEventListener: noop };
    return { textContent: '', style: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
      querySelector: () => ({ style: {} }), addEventListener: noop, dataset: {}, offsetWidth: 1 };
  },
  querySelector: () => null,
  querySelectorAll: (sel) => sel === '.slot' ? ['attack','dash','wave','slam','whirl','grasp','flurry','ult'].map(s => ({
    dataset: { slot: s }, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    querySelector: () => ({ style: {} }), addEventListener: noop, style: {}, offsetWidth: 1 })) : [],
  createElement: (t) => new Surface(64, 64),
  addEventListener: noop, body: { classList: { add: noop, remove: noop, toggle: noop } }, hidden: false,
  fonts: { load: () => Promise.resolve() },
};
global.window = { innerWidth: W, innerHeight: H, devicePixelRatio: 1, addEventListener: noop, removeEventListener: noop };
global.localStorage = { getItem: () => null, setItem: noop };
global.performance = { now: () => Date.now() };
global.requestAnimationFrame = noop;

const { Game } = await import('../js/game.js');
const { Input } = await import('../js/input.js');
const { Ripper, Crusher, Vile, Shade, GoreTitan } = await import('../js/enemies.js');

const game = new Game({
  getContext: () => ctx, clientWidth: W, clientHeight: H, width: W, height: H,
  style: {}, addEventListener: noop,
});
game.resize();
Input.init({ addEventListener: noop });

const shots = [];
const snap = (name) => {
  game.render();
  writePNG(surf, `tools/.render/${name}.png`);
  shots.push(name);
};

// ── 1. menu/idle scene ──
game.frame(1 / 60);
snap('01-menu');

// ── 2. gameplay with a crowd of monsters ──
game.startGame();
const p = game.player;
p.x = 600;
game.wave = 3;
game.spawnQueue = [];
game.enemies = [];
const add = (T, dx, opts = {}) => {
  const e = new T(game, p.x + dx, 3);
  Object.assign(e, opts);
  for (let i = 0; i < 60; i++) e.update(1 / 60); // settle into chase
  e.state = opts.state || 'chase';
  e.t = 0.15; e.flash = 0;
  game.enemies.push(e);
  return e;
};
add(Ripper, 120);
add(Ripper, -170, { facing: -1 });
add(Crusher, 260);
add(Vile, -320, { facing: -1 });
add(Shade, 380, {});
for (let i = 0; i < 40; i++) game.frame(1 / 60);
snap('02-crowd');

// ── 3. sword slash mid-combo with FX ──
p.state = 'idle'; p.comboStage = 0; p.facing = 1;
Input.press('attack');
game.frame(1 / 60); game.frame(1 / 60); game.frame(1 / 60);
game.stop = true;
snap('03-slash');

// ── 4. ultimate + particles ──
game.startGame();
const p2 = game.player;
p2.x = 900; p2.ult = 100;
game.wave = 4; game.spawnQueue = [];
game.enemies = [];
for (let i = 0; i < 5; i++) {
  const e = new Ripper(game, p2.x + (i - 2) * 150, 4);
  for (let k = 0; k < 60; k++) e.update(1 / 60);
  e.state = 'chase'; game.enemies.push(e);
}
Input.press('ult');
for (let i = 0; i < 26; i++) game.frame(1 / 60);
snap('04-ult');

// ── 5. boss fight ──
game.startGame();
const p3 = game.player;
p3.x = 1200;
game.enemies = [];
const boss = new GoreTitan(game, 1450, 5);
boss.state = 'chase'; boss.spawnDur = 0.01; boss.atkCd = 0;
game.enemies = [boss];
for (let i = 0; i < 90; i++) game.frame(1 / 60);
snap('05-boss');

// ── 6. wide zoom-out crowd for silhouette sanity ──
game.startGame();
game.player.x = 1300;
game.enemies = [];
for (let i = 0; i < 8; i++) {
  const T = [Ripper, Crusher, Vile, Shade][i % 4];
  const e = new T(game, 700 + i * 190, 4);
  for (let k = 0; k < 100; k++) e.update(1 / 60);
  e.state = 'chase'; game.enemies.push(e);
}
for (let i = 0; i < 60; i++) game.frame(1 / 60);
snap('06-lineup');

console.log('rendered:', shots.join(', '));
