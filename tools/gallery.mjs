// Close-up sprite sheet of every fighter, for character-art iteration.
import { Surface, writePNG } from './raster.mjs';
const W = 1400, H = 820;
const surf = new Surface(W, H);
const ctx = surf.getContext();
ctx.fillStyle = '#0a0d1c';
ctx.fillRect(0, 0, W, H);
ctx.fillStyle = '#12162c';
ctx.fillRect(0, 660, W, H - 660);

const noop = () => {};
global.document = { createElement: () => new Surface(64, 64), getElementById: () => null, querySelectorAll: () => [], addEventListener: noop, body: { classList: { add: noop, toggle: noop } }, hidden: false };
global.window = { addEventListener: noop, innerWidth: W, innerHeight: H, devicePixelRatio: 1 };
global.localStorage = { getItem: () => null, setItem: noop };

const { spec, computePose, toWorld, drawStickman, clawExtras } = await import('../js/stickman.js');
const { Enemy, Ripper, Crusher, Vile, Shade, GoreTitan } = await import('../js/enemies.js');
const { drawGlow } = await import('../js/fx.js');

// fake game/world so enemy constructors work
const game = {
  world: { groundY: 660, arenaW: 3000 },
  player: { x: 0, y: 660, alive: true },
  shake: noop, hitstop: noop, slowmo: noop, spawnOrb: noop, spawnEnemy: noop,
  spawnShockwave: noop, destroyOrbs: noop, hud: { banner: noop }, enemies: [],
};
global.AudioContext = undefined;

const entries = [
  ['PLAYER', null],
  ['RIPPER', Ripper],
  ['CRUSHER', Crusher],
  ['VILE', Vile],
  ['SHADE', Shade],
  ['TITAN', GoreTitan],
];

for (let i = 0; i < entries.length; i++) {
  const [name, Type] = entries[i];
  const x = 120 + i * 232;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, x, 400, 200, 'rgba(60,80,180,0.16)', 1);
  ctx.restore();
  if (!Type) {
    const { Player } = await import('../js/player.js');
    const p = Object.create(Player.prototype);
    p.s = spec(150); p.x = x; p.y = 660; p.facing = 1; p.onGround = true; p.vy = 0;
    p.state = 'idle'; p.idleT = 0.6; p.vx = 0; p.runPhase = 0; p.atk = null;
    p.ultSeq = null; p.flash = 0; p.slamMode = null; p.whirlT = 0; p.whirlAng = 0;
    p.hurtT = 0; p.flipT = 0;
    const pose = p.currentPose();
    const j = toWorld(computePose(p.s, pose), p.x, p.y, 1);
    drawStickman(ctx, j, { color: '#eaf6ff', glow: '#59d8ff', width: 7, visor: true, eyeColor: '#61f4ff', swordColor: '#8ef6ff', headDark: '#060b18', accent: '#59d8ff', crest: true });
  } else {
    const e = new Type(game, x, 3);
    e.s = spec(e.h * 1.35);
    e.y = 660;
    e.state = 'chase'; e.t = 0.3; e.animT = 0.8;
    const pose = e.pose();
    const j = toWorld(computePose(e.s, pose), x, 660, 1);
    drawStickman(ctx, j, e.drawOpts(1));
    if (e.isBoss) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, x, 660 - e.h * 0.45, e.h * 0.7, 'rgba(255,30,64,0.3)', 0.3);
      ctx.restore();
    }
  }
  ctx.restore?.();
}
writePNG(surf, 'tools/.render/gallery.png');
console.log('gallery written');
