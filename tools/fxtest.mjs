import { Surface, writePNG } from './raster.mjs';
const W = 1200, H = 460;
const surf = new Surface(W, H);
const ctx = surf.getContext();
const noop = () => {};
global.document = { createElement: () => new Surface(64, 64), getElementById: () => null, querySelectorAll: () => [], addEventListener: noop, body: { classList: { add: noop, toggle: noop } }, hidden: false };
global.window = { addEventListener: noop };
global.localStorage = { getItem: () => null, setItem: noop };
const { FX } = await import('../js/fx.js');

const bg = ctx.createLinearGradient(0, 0, 0, H);
bg.addColorStop(0, '#0a0d1c'); bg.addColorStop(1, '#141a30');
ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

// slash at several life stages / colors
const cases = [
  ['cyan', 150, 'rgba(120,235,255,0.8)', '#ffffff', 0.0],
  ['cyan-mid', 380, 'rgba(120,235,255,0.8)', '#ffffff', 0.08],
  ['pink-big', 640, 'rgba(255,120,200,0.85)', '#ffffff', 0.05],
  ['purple', 900, 'rgba(180,107,255,0.75)', '#e6ccff', 0.03],
];
for (const [name, x, color, edge, t] of cases) {
  FX.slash(x, 250, 140, -1.9, 0.9, color, { thick: 0.45, life: 0.24, edge });
}
FX.hitBurst(380, 250, '#8ef6ff', true);
FX.ring(640, 250, '#ff8aa8', 200, 0.4, 8);
FX.spark(900, 250, '#b46bff', 24, 600);
FX.number(150, 140, 128, { crit: true });
FX.update(0.06);
FX.render(ctx);
writePNG(surf, 'tools/.render/fx.png');
console.log('fx written');
