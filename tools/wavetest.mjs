import { getEl } from './domshim.mjs';
const { Game } = await import('../js/game.js');
const { Input } = await import('../js/input.js');
const { Crusher } = await import('../js/enemies.js');

const g = new Game(getEl('game'));
Input.init(getEl('game'));
const step = (n = 1) => { for (let i = 0; i < n; i++) g.frame(1 / 60); };

for (const dx of [200, 330, 520, 700]) {
  g.startGame();
  const p = g.player;
  const e = new Crusher(g, p.x + dx, 1);
  e.state = 'chase'; e.spawnDur = 0; e.atkCd = 99; e.speed = 0;
  g.enemies = [e]; g.spawnQueue = [];
  p.energy = 100; p.cds.wave = 0;
  Input.press('wave');
  step(60);
  console.log(`dx=${dx}: dmg=${e.maxHp - e.hp} playerState=${p.state} waves=${g.waves.length}`);
}

// wave should also slice incoming orbs
g.startGame();
const p = g.player;
p.energy = 100; p.cds.wave = 0;
g.spawnOrb(p.x + 260, p.y - 60, -300, 0, 10, '#7dff6a', 9);
const before = g.orbs.length;
Input.press('wave');
step(40);
console.log('orb slicing:', before, '->', g.orbs.length, 'score', Math.round(g.score));
