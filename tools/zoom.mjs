// Close-up of the player in several combat poses.
import { Surface, writePNG } from './raster.mjs';
const W = 1300, H = 700;
const surf = new Surface(W, H);
const ctx = surf.getContext();
ctx.fillStyle = '#0b0f20'; ctx.fillRect(0, 0, W, H);

const noop = () => {};
global.document = { createElement: () => new Surface(64, 64), getElementById: () => null, querySelectorAll: () => [], addEventListener: noop, body: { classList: { add: noop, toggle: noop } }, hidden: false };
global.window = { addEventListener: noop, innerWidth: W, innerHeight: H, devicePixelRatio: 1 };
global.localStorage = { getItem: () => null, setItem: noop };

const { spec, computePose, toWorld, drawStickman } = await import('../js/stickman.js');
const { Player } = await import('../js/player.js');

const poses = [
  ['IDLE', p => Object.assign(p, { state: 'idle' })],
  ['RUN', p => Object.assign(p, { state: 'run', vx: 430 })],
  ['SLASH-1 WINDUP', p => Object.assign(p, { state: 'attack', onGround: true, atk: { def: { a0: -1.9, a1: 0.6, active: 0.11 }, phase: 'windup', t: 0 }, comboStage: 0 })],
  ['SLASH-1 ACTIVE', p => Object.assign(p, { state: 'attack', onGround: true, atk: { def: { a0: -1.9, a1: 0.6, active: 0.11 }, phase: 'active', t: 0.05 }, comboStage: 0 })],
  ['SLASH-3 ACTIVE', p => Object.assign(p, { state: 'attack', onGround: true, atk: { def: { a0: -2.7, a1: 1.25, active: 0.14 }, phase: 'active', t: 0.07 }, comboStage: 2 })],
  ['DASH', p => Object.assign(p, { state: 'dash' })],
  ['AIR', p => Object.assign(p, { state: 'air', onGround: false, vy: -400 })],
];

for (let i = 0; i < poses.length; i++) {
  const [name, fn] = poses[i];
  const p = Object.create(Player.prototype);
  Object.assign(p, {
    s: spec(240), x: 110 + i * 172, y: 640, facing: 1, onGround: true, vy: 0, vx: 0,
    state: 'idle', idleT: 0.5, runPhase: 1.1, atk: null, ultSeq: null, flash: 0, flipT: 0,
    slamMode: null, whirlT: 0, whirlAng: 0, hurtT: 0, comboStage: 0,
  });
  fn(p);
  const j = toWorld(computePose(p.s, p.currentPose()), p.x, p.y, 1);
  drawStickman(ctx, j, { color: '#eaf6ff', glow: '#59d8ff', width: 6.5, visor: true, eyeColor: '#61f4ff', swordColor: '#8ef6ff', headDark: '#060b18', accent: '#59d8ff', crest: true });
}
writePNG(surf, 'tools/.render/zoom.png');
console.log('zoom written');
