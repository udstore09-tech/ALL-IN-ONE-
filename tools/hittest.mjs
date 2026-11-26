// Combat behaviour checks: does each attack actually connect?
import { getEl } from './domshim.mjs';
const { Game } = await import('../js/game.js');
const { Input } = await import('../js/input.js');
const { Ripper, Crusher, Vile, Shade } = await import('../js/enemies.js');

const g = new Game(getEl('game'));
Input.init(getEl('game'));
const step = (n = 1) => { for (let i = 0; i < n; i++) g.frame(1 / 60); };
g.startGame();
const p = g.player;
const place = (Type, dx, opts = {}) => {
  const e = new Type(g, p.x + dx, 1);
  e.state = 'chase'; e.spawnDur = 0; e.atkCd = 99;
  Object.assign(e, opts);
  g.enemies = [e];
  g.spawnQueue = [];
  return e;
};

// 1. single swing
let e = place(Ripper, 90);
const hp0 = e.hp;
Input.press('attack');
step(6);
console.log('swing 1        :', hp0 - e.hp, 'dmg | state', p.state, '| combo', g.combo);

// 2. full 3-hit chain
g.combo = 0; p.comboStage = 0;
e = place(Ripper, 95); e.hp = 500; e.maxHp = 500;
for (let k = 0; k < 4; k++) { Input.press('attack'); step(16); }
console.log('4x chain       :', 500 - e.hp, 'dmg | stage', p.comboStage, '| combo', g.combo);

// 3. wave projectile
e = place(Crusher, 330); p.facing = 1; p.energy = 100;
Input.press('wave'); step(50);
console.log('wave slash 330px:', e.maxHp - e.hp, 'dmg');

// 4. ground slam
e = place(Crusher, 130); p.energy = 100; p.cds.slam = 0;
Input.press('slam'); step(100);
console.log('ground slam    :', e.maxHp - e.hp, 'dmg | pstate', p.state);

// 5. dash
e = place(Crusher, 160); p.cds.dash = 0; p.state = 'idle'; Input.held.right = true;
Input.press('dash'); step(24);
console.log('shadow dash    :', e.maxHp - e.hp, 'dmg');
Input.held.right = false;

// 6. whirlwind
e = place(Ripper, 100); e.hp = 400; e.maxHp = 400; p.cds.whirl = 0; p.energy = 100; p.state = 'idle';
Input.press('whirl'); step(60);
console.log('void whirlwind :', 400 - e.hp, 'dmg');

// 7. ultimate
const out = [];
for (let i = 0; i < 3; i++) {
  const t = [Ripper, Crusher, Vile, Shade][i];
  const b = place(t, 200 + i * 60); b.hp = 900; b.maxHp = 900;
  out.push(b);
}
g.enemies = out;
p.state = 'idle'; p.ult = 100; p.x = 1200;
Input.press('ult'); step(360);
console.log('BLADE STORM    :', out.map(b => 900 - b.hp).join(' / '), 'dmg | pstate', p.state);

// 8. monster damage to player
g.startGame();
const p2 = g.player;
const rip = place(Ripper, 70);
rip.state = 'attack'; rip.t = 0; rip.hitPlayer = false; rip.facing = -1;
const before = p2.hp;
step(30);
console.log('ripper hits you:', before - g.player.hp, 'dmg | iframes', g.player.iframes.toFixed(2));

// 9. boss behaviour over 30s
g.startGame();
g.enemies = []; g.spawnQueue = [];
const { GoreTitan } = await import('../js/enemies.js');
const boss = new GoreTitan(g, 1500, 5);
boss.spawnDur = 0.1; boss.state = 'chase';
g.enemies.push(boss);
g.player.x = 1100;
let bossDamage = 0, seen = new Set();
for (let i = 0; i < 1800; i++) {
  seen.add(boss.state + ':' + (boss.move || '-'));
  const before = g.player.hp;
  g.frame(1 / 60);
  if (g.player.hp < before) bossDamage += before - g.player.hp;
  g.player.hp = Math.max(g.player.hp, 60); // keep alive
  boss.hp = boss.maxHp * 0.9;
}
console.log('boss states    :', [...seen].sort().join(', ').slice(0, 160));
console.log('boss dmg to you:', bossDamage, '| enemies spawned', g.enemies.length, '| wave', g.wave);
if (bossDamage <= 0) { console.log('✗ boss never damaged the player'); process.exit(1); }
console.log('\n✓ combat checks complete');
