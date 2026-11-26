import { getEl } from './domshim.mjs';
const { Game } = await import('../js/game.js');
const { Input } = await import('../js/input.js');
const { Ripper, Crusher } = await import('../js/enemies.js');
const g = new Game(getEl('game'));
Input.init(getEl('game'));
const step = (n = 1) => { for (let i = 0; i < n; i++) g.frame(1 / 60); };

// VOID GRASP: 3 monsters spread out, should be pulled + damaged
g.startGame();
let p = g.player;
g.enemies = []; g.spawnQueue = [];
const es = [200, -120, 340].map(dx => { const e = new Ripper(g, p.x + dx, 1); e.state = 'chase'; e.spawnDur = 0; e.atkCd = 99; g.enemies.push(e); return e; });
p.facing = 1; p.energy = 100; p.cds.grasp = 0;
Input.press('grasp');
step(20);
const midD = es.map(e => Math.round(Math.hypot(e.x - p.graspAt.x, e.y - e.h / 2 - p.graspAt.y)));
step(40);
console.log('grasp: dmg', es.map(e => e.maxHp - e.hp).join('/'), '| dist during', midD.join('/'), '| pstate', p.state);

// THOUSAND CUTS
g.startGame();
p = g.player;
g.enemies = []; g.spawnQueue = [];
const boss = new Crusher(g, p.x + 200, 1); boss.state = 'chase'; boss.spawnDur = 0; boss.atkCd = 99;
boss.hp = boss.maxHp = 3000;
g.enemies = [boss];
p.energy = 100; p.cds.flurry = 0;
Input.press('flurry');
step(80);
console.log('thousand cuts: dmg', 3000 - boss.hp, '| combo', g.combo, '| pstate', p.state, '| score', Math.round(g.score));

// both must be on cooldown afterwards and not re-trigger
const before = boss.hp;
Input.press('flurry'); step(40);
console.log('cooldown respected:', boss.hp === before || (3000 - boss.hp) < 400);
