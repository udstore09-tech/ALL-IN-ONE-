// ── Game orchestrator: loop, waves, combat, camera, HUD, states ─────────
import { TAU, clamp, lerp, damp, rand, randInt, pick, chance, sign, dist, angDiff, formatNum } from './util.js';
import { FX, drawGlow } from './fx.js';
import { Background } from './background.js';
import { Player, ABILITIES } from './player.js';
import { Ripper, Crusher, Vile, Shade, GoreTitan } from './enemies.js';
import { AudioEngine as A } from './audio.js';
import { Input } from './input.js';

const VIEW_H = 720;
const GROUND_Y = 640;
const ARENA_W = 2600;

const RANKS = [
  { pts: 0, label: 'D', color: '#8ea4d8', word: null },
  { pts: 25, label: 'C', color: '#59d8ff', word: null },
  { pts: 60, label: 'B', color: '#7dff6a', word: 'NICE!' },
  { pts: 110, label: 'A', color: '#ffb84d', word: 'SAVAGE!' },
  { pts: 180, label: 'S', color: '#ff8a4d', word: 'BRUTAL!' },
  { pts: 280, label: 'SS', color: '#ff5c8a', word: 'RELENTLESS!' },
  { pts: 400, label: 'SSS', color: '#ff2d55', word: 'GODLIKE!!' },
];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = { groundY: GROUND_Y, arenaW: ARENA_W, viewH: VIEW_H };
    this.state = 'menu';
    this.player = new Player(this);
    this.enemies = [];
    this.orbs = []; this.waves = []; this.shockwaves = []; this.pickups = [];
    this.camX = ARENA_W / 2 - 640;
    this.trauma = 0; this.hitstopT = 0;
    this.timescale = 1; this.tsTarget = 1; this.slowmoT = 0;
    this.t = 0;
    this.score = 0; this.combo = 0; this.comboT = 0;
    this.stylePts = 0; this.styleGrace = 0; this.rankIdx = 0; this.lastSource = null;
    this.wave = 0; this.spawnQueue = []; this.spawnT = 0; this.waveDelay = 0; this.waveActive = false;
    this.stats = { kills: 0, maxCombo: 0, dmg: 0, time: 0 };
    this.best = this.loadBest();
    this.bg = new Background(this.world);
    this.hud = new HUD(this);
    this.deathTimer = -1;
    this.cinematic = false;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => { if (this.state === 'playing') this.pause(true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.pause(true); });
    this.hud.bindMenus();
    this.hud.setBest(this.best);
    if ('ontouchstart' in window) document.body.classList.add('touch');
  }

  loadBest() {
    try { return JSON.parse(localStorage.getItem('neonreaper_best')) || { score: 0, wave: 0 }; }
    catch { return { score: 0, wave: 0 }; }
  }
  saveBest() {
    try { localStorage.setItem('neonreaper_best', JSON.stringify(this.best)); } catch {}
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    const cw = this.canvas.width, ch = this.canvas.height;
    // keep a sane horizontal view (never tighter than 760 world px, never wider than 1580)
    const natural = cw / (ch / VIEW_H);
    this.viewW = clamp(natural, 760, 1580);
    this.scale = cw / this.viewW;
    // anchor the ground line at 88% of the screen height
    this.offsetY = ch * 0.88 - GROUND_Y * this.scale;
    this.viewTop = -this.offsetY / this.scale;
    this.viewBottom = (ch - this.offsetY) / this.scale;
  }

  // ── state transitions ─────────────────────────────────────
  startGame() {
    A.unlock(); A.ui();
    this.state = 'playing';
    this.player.reset();
    this.enemies = []; this.orbs = []; this.waves = []; this.shockwaves = []; this.pickups = [];
    FX.clear();
    this.score = 0; this.combo = 0; this.stylePts = 0; this.rankIdx = 0;
    this.stats = { kills: 0, maxCombo: 0, dmg: 0, time: 0 };
    this.wave = 0; this.spawnQueue = []; this.waveActive = false; this.waveDelay = 1.2;
    this.timescale = 1; this.tsTarget = 1; this.slowmoT = 0; this.hitstopT = 0; this.trauma = 0;
    this.deathTimer = -1;
    this.setCinematic(false);
    this.hud.hideOverlays();
    this.hud.banner('GET READY', 'the hunt begins', 1.4);
    A.intensity = 0.2;
  }

  pause(on) {
    if (this.state === 'playing' && on) {
      this.state = 'paused';
      this.hud.show('pause');
      A.ui();
    } else if (this.state === 'paused' && !on) {
      this.state = 'playing';
      this.hud.hide('pause');
      A.ui();
    }
  }
  togglePause() {
    if (this.state === 'playing') this.pause(true);
    else if (this.state === 'paused') this.pause(false);
  }

  onPlayerDeath() {
    this.deathTimer = 1.7;
    this.setCinematic(true);
  }

  gameOver() {
    this.state = 'over';
    this.setCinematic(false);
    const newBest = this.score > this.best.score;
    if (newBest) { this.best = { score: Math.round(this.score), wave: this.wave }; this.saveBest(); }
    this.hud.showGameOver({
      score: Math.round(this.score), wave: this.wave, kills: this.stats.kills,
      maxCombo: this.stats.maxCombo, time: this.stats.time, newBest,
    });
    this.hud.setBest(this.best);
    A.intensity = 0;
  }

  // ── camera / feel ─────────────────────────────────────────
  shake(amount) { this.trauma = clamp(this.trauma + amount, 0, 1); }
  hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); }
  slowmo(target, dur) { this.tsTarget = target; this.slowmoT = dur; }
  setCinematic(on) {
    this.cinematic = on;
    document.body.classList.toggle('cinematic', on);
    if (!on && this.slowmoT > 50) { this.tsTarget = 1; this.slowmoT = 0.5; }
  }
  damageFlash() { this.hud.damageFlash(); }

  // ── spawning ──────────────────────────────────────────────
  spawnEnemy(Type, x, tier) {
    const e = new Type(this, x, tier ?? this.wave);
    this.enemies.push(e);
    return e;
  }
  spawnOrb(x, y, vx, vy, dmg, color, r) {
    this.orbs.push({ x, y, vx, vy, dmg, color, r, t: 0, life: 4.2, dead: false });
  }
  spawnPlayerWave(x, y, dir) {
    this.waves.push({ x, y, vx: dir * 980, dir, t: 0, life: 0.85, hit: new Set(), rot: 0 });
  }
  spawnShockwave(x, dir) {
    this.shockwaves.push({ x, dir, t: 0, life: 1.15, hit: false });
  }
  spawnPickup(x, y, kind) {
    this.pickups.push({ x, y, vy: -rand(160, 260), vx: rand(-80, 80), kind, t: 0, life: 9 });
  }

  nearestEnemy(x, y, maxDist = Infinity) {
    let best = null, bd = maxDist * maxDist;
    for (const e of this.enemies) {
      if (e.dead || e.spawning) continue;
      const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // ── combat resolution ─────────────────────────────────────
  hitArc(cx, cy, r, arc, dmg, opts) {
    const [a0, a1] = arc;
    const mid = (a0 + a1) / 2, half = (a1 - a0) / 2 + 0.4;
    for (const e of this.enemies) {
      if (e.dead || e.spawning) continue;
      if (opts.hitSet && opts.hitSet.has(e)) continue;
      const ex = e.x, ey = e.y - e.h * 0.5;
      const d = dist(cx, cy, ex, ey);
      if (d > r + e.radius * 0.7) continue;
      const ang = Math.atan2(ey - cy, ex - cx);
      if (d > 46 && Math.abs(angDiff(mid, ang)) > half) continue;
      if (opts.hitSet) opts.hitSet.add(e);
      this.damageEnemy(e, dmg, opts);
    }
    // slice enemy orbs out of the air
    for (const o of this.orbs) {
      if (o.dead) continue;
      const d = dist(cx, cy, o.x, o.y);
      if (d < r + 10) {
        const ang = Math.atan2(o.y - cy, o.x - cx);
        if (d < 50 || Math.abs(angDiff(mid, ang)) <= half) this.popOrb(o, true);
      }
    }
  }

  hitRadius(x, y, r, dmg, opts) {
    for (const e of this.enemies) {
      if (e.dead || e.spawning) continue;
      if (opts.hitSet && opts.hitSet.has(e)) continue;
      if (dist(x, y, e.x, e.y - e.h * 0.5) < r + e.radius * 0.7) {
        if (opts.hitSet) opts.hitSet.add(e);
        this.damageEnemy(e, dmg, opts);
      }
    }
  }

  destroyOrbs(x, y, r) {
    for (const o of this.orbs) {
      if (!o.dead && dist(x, y, o.x, o.y) < r) this.popOrb(o, true);
    }
  }

  popOrb(o, byPlayer) {
    o.dead = true;
    FX.hitBurst(o.x, o.y, o.color, false);
    if (byPlayer) { this.score += 15; this.addStyle(2, 'blade'); }
  }

  damageEnemy(e, dmg, opts = {}) {
    if (e.dead || e.spawning) return;
    const crit = chance(0.12);
    const final = Math.round(dmg * (crit ? 1.6 : 1));
    e.hp -= final;
    e.flash = 1;
    const hx = e.x + rand(-10, 10), hy = e.y - e.h * 0.5 + rand(-14, 14);
    const col = opts.source === 'ult' ? '#ff5c8a' : opts.source === 'slam' ? '#ffb84d' : opts.source === 'whirl' ? '#b46bff' : '#8ef6ff';
    FX.hitBurst(hx, hy, col, opts.big || crit);
    FX.number(hx, hy - e.h * 0.3, final, { crit, color: crit ? '#ffb84d' : '#ffe9a8', size: opts.big ? 26 : 21 });
    A.slashHit(this.combo % 3, crit);
    e.applyKnockback(opts);
    if (opts.hs) this.hitstop(opts.hs);
    this.shake(opts.big ? 0.3 : 0.12);
    // rewards
    this.combo++; this.comboT = 4;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    this.stats.dmg += final;
    const mult = 1 + Math.min(this.combo, 100) * 0.02;
    this.score += final * mult;
    this.addStyle(opts.style || 5, opts.source);
    this.player.gainHit(4, 2.1);
    if (e.hp <= 0) this.killEnemy(e, opts);
    this.hud.pulseCombo();
  }

  killEnemy(e, opts = {}) {
    e.dead = true;
    this.stats.kills++;
    const mult = 1 + Math.min(this.combo, 100) * 0.02;
    this.score += e.scoreValue * mult;
    this.addStyle(e.isBoss ? 60 : 15, opts.source);
    this.player.gainHit(9, e.isBoss ? 30 : 6);
    A.enemyDie();
    const cx = e.x, cy = e.y - e.h * 0.5;
    FX.shards(cx, cy, e.glowColor, e.isBoss ? 46 : 16, e.isBoss ? 760 : 470);
    FX.flash(cx, cy, e.glowColor, e.isBoss ? 300 : 110, e.isBoss ? 0.5 : 0.25);
    FX.ring(cx, cy, e.glowColor, e.isBoss ? 340 : 100, 0.4, 5);
    FX.ember(cx, cy, '#ffffff', e.isBoss ? 18 : 6, 200);
    FX.spark(cx, cy, '#ffffff', e.isBoss ? 30 : 10, 620);
    this.combo++; this.comboT = 4;
    this.hud.pulseCombo();
    // drops
    if (!e.isBoss) {
      if (chance(0.22)) this.spawnPickup(cx, cy, 'energy');
      else if (chance(0.12)) this.spawnPickup(cx, cy, 'hp');
    } else {
      this.spawnPickup(cx - 40, cy, 'hp');
      this.spawnPickup(cx + 40, cy, 'energy');
      this.spawnPickup(cx, cy - 40, 'hp');
      this.slowmo(0.25, 1.0);
      this.shake(1);
      this.hitstop(0.14);
      this.hud.banner('TITAN SLAIN', `+${formatNum(e.scoreValue * mult)} pts`, 2.2, 'gold');
      A.waveClear();
      A.intensity = 0.3;
    }
    // last enemy of the wave → dramatic slowmo
    const remaining = this.enemies.filter(x => !x.dead).length;
    if (remaining === 0 && this.spawnQueue.length === 0 && this.waveActive && !e.isBoss) {
      this.slowmo(0.3, 0.55);
    }
  }

  breakCombo() {
    if (this.combo >= 10) FX.text(this.player.x, this.player.y - 150, 'COMBO LOST', '#8ea4d8', 20);
    this.combo = 0;
    this.stylePts *= 0.45;
    this.styleGrace = 0;
  }

  addStyle(pts, source) {
    const variety = source && this.lastSource && source !== this.lastSource ? 1.5 : 1;
    this.lastSource = source;
    this.stylePts = clamp(this.stylePts + pts * variety, 0, 460);
    this.styleGrace = 2.4;
    let idx = 0;
    for (let i = 0; i < RANKS.length; i++) if (this.stylePts >= RANKS[i].pts) idx = i;
    if (idx > this.rankIdx) {
      const r = RANKS[idx];
      if (r.word) {
        this.hud.announce(r.word, r.color);
        A.rankUp();
      }
      this.hud.pulseRank();
    }
    this.rankIdx = idx;
  }

  // ── wave director ─────────────────────────────────────────
  buildWave(n) {
    const q = [];
    const isBoss = n % 5 === 0;
    let budget = Math.round(4 + n * 2.4);
    if (isBoss) budget = Math.round(budget * 0.45);
    const options = [{ T: Ripper, cost: 1 }];
    if (n >= 2) options.push({ T: Vile, cost: 1.6 });
    if (n >= 3) options.push({ T: Shade, cost: 1.6 });
    if (n >= 4) options.push({ T: Crusher, cost: 2.6 });
    if (isBoss) q.push({ T: GoreTitan, delay: 0.8 });
    while (budget > 0) {
      const affordable = options.filter(o => o.cost <= budget + 0.5);
      const o = pick(affordable.length ? affordable : options);
      budget -= o.cost;
      q.push({ T: o.T, delay: rand(0.2, 1.0) });
    }
    // group delays into bursts
    let acc = isBoss ? 2.2 : 0.5;
    for (let i = isBoss ? 1 : 0; i < q.length; i++) {
      acc += q[i].delay;
      if (i % 3 === 2) acc += rand(1.2, 2.2);
      q[i].delay = acc;
    }
    return q;
  }

  startWave(n) {
    this.wave = n;
    this.waveActive = true;
    this.spawnQueue = this.buildWave(n);
    this.spawnT = 0;
    const isBoss = n % 5 === 0;
    if (isBoss) {
      this.hud.banner(`WAVE ${n}`, '☠ GORE TITAN APPROACHES ☠', 2.4, 'boss');
      A.waveStart(true);
      A.intensity = 1;
    } else {
      const subs = ['they hunger', 'no mercy', 'survive the night', 'blood moon rising', 'steel yourself', 'the horde grows'];
      this.hud.banner(`WAVE ${n}`, pick(subs), 1.8);
      A.waveStart(false);
      A.intensity = clamp(0.2 + n * 0.06, 0.2, 0.8);
    }
  }

  updateWaves(dt) {
    if (!this.waveActive) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) this.startWave(this.wave + 1);
      return;
    }
    this.spawnT += dt;
    const maxAlive = Math.min(6 + Math.floor(this.wave * 0.7), 11);
    const alive = this.enemies.filter(e => !e.dead).length;
    while (this.spawnQueue.length && this.spawnQueue[0].delay <= this.spawnT && alive < maxAlive) {
      const s = this.spawnQueue.shift();
      const side = chance(0.5) ? -1 : 1;
      let x = side < 0 ? this.camX - rand(40, 140) : this.camX + this.viewW + rand(40, 140);
      x = clamp(x, 50, ARENA_W - 50);
      // avoid spawning right on top of the player
      if (Math.abs(x - this.player.x) < 220) x = clamp(this.player.x - side * 420, 50, ARENA_W - 50);
      this.spawnEnemy(s.T, x, this.wave);
    }
    if (this.spawnQueue.length === 0 && this.enemies.every(e => e.dead)) {
      // wave cleared
      this.waveActive = false;
      this.waveDelay = 2.6;
      const bonus = 250 + this.wave * 120;
      this.score += bonus;
      this.player.hp = clamp(this.player.hp + 14, 0, this.player.maxHp);
      this.player.energy = this.player.maxEnergy;
      this.hud.banner('WAVE CLEARED', `+${formatNum(bonus)} bonus · vitals restored`, 2.0, 'gold');
      A.waveClear();
    }
  }

  // ── main loop ─────────────────────────────────────────────
  frame(rdtRaw) {
    const rdt = clamp(rdtRaw, 0, 1 / 20);
    this.t += rdt;

    // global input
    if (Input.consume('mute')) { const m = A.toggleMute(); this.hud.setMute(m); }
    if (Input.consume('pause')) {
      if (this.state === 'playing' || this.state === 'paused') this.togglePause();
    }
    if (Input.consume('confirm')) {
      if (this.state === 'menu' || this.state === 'over') this.startGame();
      else if (this.state === 'paused') this.pause(false);
    }

    // timescale easing
    if (this.slowmoT > 0 && this.slowmoT < 50) {
      this.slowmoT -= rdt;
      if (this.slowmoT <= 0) this.tsTarget = 1;
    }
    this.timescale = damp(this.timescale, this.tsTarget, 9, rdt);
    this.trauma = Math.max(0, this.trauma - rdt * 1.5);

    let dt = rdt * this.timescale;
    if (this.hitstopT > 0) {
      this.hitstopT -= rdt;
      dt = 0;
    }

    if (this.state === 'playing') {
      this.stats.time += rdt;
      this.update(dt, rdt);
    } else if (this.state === 'menu' || this.state === 'over') {
      // idle scene behind menus
      this.player.idleT += rdt;
      if (this.state === 'menu') {
        this.player.updateVisuals(rdt);
      }
      FX.update(rdt);
    }

    this.updateCamera(rdt);
    this.render();
    this.hud.update(rdt);
    Input.endFrame();
  }

  update(dt, rdt) {
    if (dt > 0) {
      this.player.update(dt, rdt);
      for (const e of this.enemies) if (!e.dead) e.update(dt);
      // separation so monsters don't stack
      for (let i = 0; i < this.enemies.length; i++) {
        const a = this.enemies[i];
        if (a.dead || a.fly || a.spawning) continue;
        for (let j = i + 1; j < this.enemies.length; j++) {
          const b = this.enemies[j];
          if (b.dead || b.fly || b.spawning) continue;
          const dx = b.x - a.x;
          const minD = (a.radius + b.radius) * 0.7;
          if (Math.abs(dx) < minD && Math.abs(a.y - b.y) < 60) {
            const push = (minD - Math.abs(dx)) * 0.5 * sign(dx || 1);
            a.x -= push * 0.5; b.x += push * 0.5;
          }
        }
      }
      this.enemies = this.enemies.filter(e => !e.dead);
      this.updateProjectiles(dt);
      this.updatePickups(dt);
      this.updateWaves(dt);
      FX.update(dt);
      // style decay
      this.styleGrace = Math.max(0, this.styleGrace - dt);
      if (this.styleGrace === 0) {
        this.stylePts = Math.max(0, this.stylePts - 70 * dt);
        let idx = 0;
        for (let i = 0; i < RANKS.length; i++) if (this.stylePts >= RANKS[i].pts) idx = i;
        this.rankIdx = idx;
      }
      // combo timeout
      this.comboT = Math.max(0, this.comboT - dt);
      if (this.comboT === 0 && this.combo > 0) this.combo = 0;
    }
    // death → game over countdown (real time)
    if (this.deathTimer > 0) {
      this.deathTimer -= rdt;
      if (this.deathTimer <= 0) this.gameOver();
    }
  }

  updateProjectiles(dt) {
    const p = this.player;
    // enemy orbs
    for (const o of this.orbs) {
      if (o.dead) continue;
      o.t += dt;
      o.vy += 1150 * dt;
      o.x += o.vx * dt; o.y += o.vy * dt;
      FX.trailDot(o.x, o.y, o.color, o.r * 0.45, 0.22);
      if (o.y >= GROUND_Y - 4) {
        // splash
        FX.hitBurst(o.x, GROUND_Y - 8, o.color, false);
        FX.ring(o.x, GROUND_Y - 6, o.color, 60, 0.3, 3);
        if (p.alive && !p.invuln && dist(o.x, GROUND_Y - 10, p.x, p.y - 40) < 62) p.takeDamage(o.dmg, o.x);
        o.dead = true;
        continue;
      }
      if (o.t > o.life) { o.dead = true; continue; }
      if (p.alive && !p.invuln && dist(o.x, o.y, p.x, p.y - 50) < o.r + 30) {
        p.takeDamage(o.dmg, o.x);
        FX.hitBurst(o.x, o.y, o.color, false);
        o.dead = true;
      }
    }
    this.orbs = this.orbs.filter(o => !o.dead);

    // player wave slashes
    for (const w of this.waves) {
      w.t += dt; w.rot += dt * 14;
      w.x += w.vx * dt;
      FX.trailDot(w.x - w.dir * rand(10, 30), w.y + rand(-22, 22), '#8ef6ff', rand(2, 4), 0.2);
      this.hitRadius(w.x, w.y, 62, 26, { dir: w.dir, kb: 380, kby: -180, style: 9, hs: 0.04, hitSet: w.hit, source: 'wave' });
      for (const o of this.orbs) if (!o.dead && dist(w.x, w.y, o.x, o.y) < 72) this.popOrb(o, true);
      if (w.t > w.life || w.x < 10 || w.x > ARENA_W - 10) w.dead = true;
    }
    this.waves = this.waves.filter(w => !w.dead);

    // boss ground shockwaves
    for (const s of this.shockwaves) {
      s.t += dt;
      s.x += s.dir * 540 * dt;
      if (chance(0.6)) FX.trailDot(s.x + rand(-8, 8), GROUND_Y - rand(4, 30), '#ff3b5c', rand(2, 5), 0.2);
      if (!s.hit && p.alive && !p.invuln && p.onGround && Math.abs(s.x - p.x) < 42) {
        p.takeDamage(18, s.x);
        s.hit = true;
      }
      if (s.t > s.life || s.x < 20 || s.x > ARENA_W - 20) s.dead = true;
    }
    this.shockwaves = this.shockwaves.filter(s => !s.dead);
  }

  updatePickups(dt) {
    const p = this.player;
    for (const k of this.pickups) {
      k.t += dt;
      k.vy += 900 * dt;
      k.x += k.vx * dt; k.y += k.vy * dt;
      if (k.y > GROUND_Y - 12) { k.y = GROUND_Y - 12; k.vy *= -0.4; k.vx *= 0.7; }
      const d = dist(k.x, k.y, p.x, p.y - 50);
      if (d < 170 && p.alive) {
        const a = Math.atan2(p.y - 50 - k.y, p.x - k.x);
        k.vx = damp(k.vx, Math.cos(a) * 620, 8, dt);
        k.vy = damp(k.vy, Math.sin(a) * 620, 8, dt);
      }
      if (d < 44 && p.alive) {
        k.dead = true;
        if (k.kind === 'energy') { p.energy = clamp(p.energy + 18, 0, p.maxEnergy); FX.text(p.x, p.y - 120, '+ENERGY', '#59d8ff', 15); }
        else { p.hp = clamp(p.hp + 12, 0, p.maxHp); FX.text(p.x, p.y - 120, '+VITALS', '#7dff6a', 15); }
        A.pickup(k.kind);
        FX.ember(k.x, k.y, k.kind === 'energy' ? '#59d8ff' : '#7dff6a', 6, 130);
      }
      if (k.t > k.life) k.dead = true;
    }
    this.pickups = this.pickups.filter(k => !k.dead);
  }

  updateCamera(rdt) {
    let target;
    if (this.state === 'menu') {
      target = ARENA_W / 2 - this.viewW / 2 + Math.sin(this.t * 0.13) * 120;
    } else {
      target = this.player.x - this.viewW / 2 + this.player.facing * 70 + this.player.vx * 0.08;
    }
    if (this.viewW < ARENA_W) target = clamp(target, 0, ARENA_W - this.viewW);
    else target = -(this.viewW - ARENA_W) / 2;
    this.camX = damp(this.camX, target, 5, rdt);
    const sh = this.trauma * this.trauma;
    this.shakeX = sh * 26 * Math.sin(this.t * 61.3);
    this.shakeY = sh * 20 * Math.cos(this.t * 47.7);
  }

  // ── render ────────────────────────────────────────────────
  render() {
    const ctx = this.ctx, W = this.viewW, H = this.viewBottom;
    // base fill covers any area the world doesn't reach (tall screens)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    bg.addColorStop(0, '#04040e');
    bg.addColorStop(0.6, '#080a1a');
    bg.addColorStop(1, '#05060f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, this.offsetY);
    ctx.clearRect(0, this.viewTop, W, H - this.viewTop);
    const cam = this.camX;

    this.bg.renderSky(ctx, cam, this.t, W, H, this.scale, this.viewTop);

    // reflection of entities on the wet ground
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.clip();
    ctx.translate(this.shakeX, GROUND_Y * 2 + 10 + this.shakeY);
    ctx.scale(1, -1);
    ctx.translate(-cam, 0);
    ctx.globalAlpha = 0.16;
    this.renderEntities(ctx, true);
    ctx.restore();

    this.bg.renderGround(ctx, cam, this.t, W, H);
    this.bg.renderEmbers(ctx, cam, this.t, 1 / 60);

    // world
    ctx.save();
    ctx.translate(-cam + this.shakeX, this.shakeY);
    FX.renderDecals(ctx);
    this.renderEntities(ctx, false);
    FX.render(ctx);
    ctx.restore();

    this.bg.renderFrontFog(ctx, this.t, W, H);
  }

  renderEntities(ctx, reflection) {
    for (const k of this.pickups) {
      const col = k.kind === 'energy' ? '#59d8ff' : '#7dff6a';
      const bob = Math.sin(k.t * 5) * 4;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, k.x, k.y + bob, 16, col, 0.8);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(k.x, k.y + bob, 4, 0, TAU); ctx.fill();
      ctx.restore();
    }
    for (const s of this.shockwaves) {
      const k = 1 - s.t / s.life;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const hgt = (34 + i * 16) * k;
        drawGlow(ctx, s.x - s.dir * i * 12, GROUND_Y - hgt * 0.5, 16 + i * 5, '#ff3b5c', 0.5 * k);
      }
      ctx.restore();
    }
    for (const e of this.enemies) e.render(ctx);
    if (this.state !== 'over' || this.player.deadT < 1.2) this.player.render(ctx);
    for (const o of this.orbs) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, o.x, o.y, o.r * 2.6, o.color, 0.9);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 0.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    for (const w of this.waves) {
      const k = 1 - w.t / w.life;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const a0 = w.rot, a1 = w.rot + 2.2;
      const grad = ctx.createRadialGradient(w.x, w.y, 20, w.x, w.y, 58);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.6, 'rgba(120,235,255,0.8)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = k;
      ctx.beginPath();
      ctx.arc(w.x, w.y, 58, a0, a1);
      ctx.arc(w.x, w.y, 30, a1, a0, true);
      ctx.closePath(); ctx.fill();
      drawGlow(ctx, w.x, w.y, 34, '#8ef6ff', 0.5 * k);
      ctx.restore();
    }
  }
}

// ── HUD: DOM bindings ────────────────────────────────────────────────────
class HUD {
  constructor(game) {
    this.g = game;
    const $ = (id) => document.getElementById(id);
    this.el = {
      hp: $('hp-fill'), hpChip: $('hp-chip'), en: $('en-fill'), ult: $('ult-fill'), ultSlot: null,
      score: $('score'), best: $('best-score'), combo: $('combo'), comboWrap: $('combo-wrap'),
      rank: $('rank'), announcer: $('announcer'),
      banner: $('banner'), bannerTitle: $('banner-title'), bannerSub: $('banner-sub'),
      bossbar: $('bossbar'), bossFill: $('boss-fill'), bossName: $('boss-name'),
      waveNum: $('wave-num'),
      menu: $('menu'), pause: $('pause'), over: $('gameover'),
      flash: $('damage-flash'), hud: $('hud'),
      muteBtn: $('mute-btn'),
      slots: {},
    };
    document.querySelectorAll('.slot').forEach(s => { this.el.slots[s.dataset.slot] = s; });
    this.el.ultSlot = this.el.slots['ult'];
    this.bannerT = 0;
    this.announceT = 0;
    this.chipVal = 100;
    this.lastCombo = 0;
    this.comboPulse = 0;
    this.rankPulse = 0;
  }

  bindMenus() {
    const g = this.g;
    document.getElementById('start-btn').addEventListener('click', () => g.startGame());
    document.getElementById('retry-btn').addEventListener('click', () => g.startGame());
    document.getElementById('resume-btn').addEventListener('click', () => g.pause(false));
    document.getElementById('quit-btn').addEventListener('click', () => {
      g.state = 'menu'; this.hideOverlays(); this.show('menu'); A.ui();
    });
    document.getElementById('pause-btn').addEventListener('click', () => g.togglePause());
    this.el.muteBtn.addEventListener('click', () => { A.unlock(); this.setMute(A.toggleMute()); });
    const mm = document.getElementById('menu-mute');
    if (mm) {
      this.el.menuMute = mm;
      mm.addEventListener('click', () => { A.unlock(); this.setMute(A.toggleMute()); });
    }
  }

  show(name) { this.el[name]?.classList.add('show'); }
  hide(name) { this.el[name]?.classList.remove('show'); }
  hideOverlays() { ['menu', 'pause', 'over'].forEach(n => this.hide(n)); }

  setBest(best) {
    const txt = best.score > 0 ? `BEST ${formatNum(best.score)} · WAVE ${best.wave}` : 'NO RECORD YET';
    this.el.best.textContent = txt;
    const mb = document.getElementById('menu-best');
    if (mb) mb.textContent = best.score > 0 ? `★ ${txt} ★` : '';
  }
  setMute(m) {
    this.el.muteBtn.textContent = m ? '🔇' : '🔊';
    this.el.muteBtn.classList.toggle('muted', m);
    const mm = this.el.menuMute;
    if (mm) {
      mm.textContent = m ? '🔇 SOUND: OFF' : '🔊 SOUND: ON';
      mm.classList.toggle('on', !m);
    }
  }

  banner(title, sub, dur = 2, cls = '') {
    this.el.bannerTitle.textContent = title;
    this.el.bannerSub.textContent = sub;
    this.el.banner.className = `show ${cls}`;
    this.bannerT = dur;
  }

  announce(word, color) {
    this.el.announcer.textContent = word;
    this.el.announcer.style.color = color;
    this.el.announcer.style.textShadow = `0 0 18px ${color}`;
    this.el.announcer.classList.remove('pop');
    void this.el.announcer.offsetWidth;
    this.el.announcer.classList.add('pop');
    this.announceT = 1.1;
  }

  pulseCombo() { this.comboPulse = 1; }
  pulseRank() { this.rankPulse = 1; }
  flashSlot(name) {
    const s = this.el.slots[name];
    if (!s) return;
    s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash');
  }
  flashEnergy() {
    const bar = document.getElementById('en-bar');
    bar.classList.remove('flash'); void bar.offsetWidth; bar.classList.add('flash');
  }
  damageFlash() {
    this.el.flash.classList.remove('hit'); void this.el.flash.offsetWidth; this.el.flash.classList.add('hit');
  }

  showGameOver(s) {
    document.getElementById('final-score').textContent = formatNum(s.score);
    document.getElementById('final-wave').textContent = s.wave;
    document.getElementById('final-kills').textContent = s.kills;
    document.getElementById('final-combo').textContent = s.maxCombo;
    const m = Math.floor(s.time / 60), sec = Math.floor(s.time % 60);
    document.getElementById('final-time').textContent = `${m}:${sec.toString().padStart(2, '0')}`;
    document.getElementById('new-best').style.display = s.newBest ? 'inline-block' : 'none';
    this.show('over');
  }

  update(rdt) {
    const g = this.g, p = g.player;
    this.bannerT -= rdt;
    if (this.bannerT <= 0) this.el.banner.className = '';
    this.announceT -= rdt;
    if (this.announceT <= 0) this.el.announcer.classList.remove('pop');

    // bars
    const hpPct = (p.hp / p.maxHp) * 100;
    this.chipVal = Math.max(hpPct, this.chipVal - rdt * 40);
    this.el.hp.style.width = hpPct + '%';
    this.el.hpChip.style.width = this.chipVal + '%';
    this.el.en.style.width = (p.energy / p.maxEnergy) * 100 + '%';
    this.el.ult.style.width = p.ult + '%';
    this.el.ultSlot.classList.toggle('ready', p.ult >= 100);

    // score / combo / rank
    this.el.score.textContent = formatNum(g.score);
    this.el.waveNum.textContent = g.wave > 0 ? `WAVE ${g.wave}` : '';
    if (g.combo > 1) {
      this.el.comboWrap.classList.add('show');
      this.el.combo.textContent = g.combo;
    } else {
      this.el.comboWrap.classList.remove('show');
    }
    this.comboPulse = Math.max(0, this.comboPulse - rdt * 5);
    this.el.combo.style.transform = `scale(${1 + this.comboPulse * 0.25})`;
    const rank = RANKS[g.rankIdx];
    this.el.rank.textContent = rank.label;
    this.el.rank.style.color = rank.color;
    this.el.rank.style.textShadow = `0 0 22px ${rank.color}, 0 0 46px ${rank.color}`;
    this.rankPulse = Math.max(0, this.rankPulse - rdt * 3);
    this.el.rank.style.transform = `scale(${1 + this.rankPulse * 0.4}) rotate(${this.rankPulse * -6}deg)`;

    // ability slots: cooldown sweep + affordability
    const cdMap = { dash: p.cds.dash, wave: p.cds.wave, slam: p.cds.slam, whirl: p.cds.whirl, grasp: p.cds.grasp, flurry: p.cds.flurry };
    for (const name in this.el.slots) {
      const slot = this.el.slots[name];
      const ov = slot.querySelector('.cd');
      if (name === 'ult') {
        const pct = 100 - p.ult;
        ov.style.background = pct > 0.5 ? `conic-gradient(rgba(4,8,20,0.82) ${pct}%, transparent 0)` : 'none';
        continue;
      }
      if (name === 'attack') { ov.style.background = 'none'; continue; }
      const cd = cdMap[name] || 0;
      const max = ABILITIES[name].cd;
      const pct = max > 0 ? (cd / max) * 100 : 0;
      ov.style.background = pct > 0.5 ? `conic-gradient(rgba(4,8,20,0.82) ${pct}%, transparent 0)` : 'none';
      const cost = ABILITIES[name].cost;
      slot.classList.toggle('dim', cost > 0 && p.energy < cost);
    }

    // boss bar
    const boss = g.enemies.find(e => e.isBoss && !e.dead);
    if (boss) {
      this.el.bossbar.classList.add('show');
      this.el.bossFill.style.width = (boss.hp / boss.maxHp) * 100 + '%';
      this.el.bossName.textContent = boss.phase2 ? 'GORE TITAN — ENRAGED' : 'GORE TITAN';
      this.el.bossbar.classList.toggle('enraged', boss.phase2);
    } else {
      this.el.bossbar.classList.remove('show');
    }

    // hide HUD in menus
    this.el.hud.classList.toggle('hidden', g.state === 'menu');
  }
}
