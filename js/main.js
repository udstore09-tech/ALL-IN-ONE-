// ── Boot ─────────────────────────────────────────────────────────────────
import { Game } from './game.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';

const canvas = document.getElementById('game');
const game = new Game(canvas);
Input.init(canvas);

// warm up canvas fonts
if (document.fonts?.load) {
  document.fonts.load('900 24px Orbitron');
  document.fonts.load('700 16px Orbitron');
}

// audio can only start after a user gesture
const unlock = () => AudioEngine.unlock();
window.addEventListener('pointerdown', unlock, { once: true });
window.addEventListener('keydown', unlock, { once: true });

let last = performance.now();
function loop(now) {
  const rdt = (now - last) / 1000;
  last = now;
  game.frame(rdt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
