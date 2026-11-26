// ── The REAPER: player entity, combat & abilities ───────────────────────
import { TAU, clamp, lerp, damp, rand, sign, dist, angleTo, angDiff, easeOutCubic, easeInOut } from './util.js';
import { spec, computePose, toWorld, mirrorArc, idlePose, runPose, airPose, drawStickman } from './stickman.js';
import { FX, drawGlow } from './fx.js';
import { AudioEngine as A } from './audio.js';
import { Input } from './input.js';

const GRAV = 2600;

// melee combo definitions (angles in local space, 0 = forward, +y down)
const COMBO = [
  { windup: 0.07, active: 0.11, recover: 0.16, r: 128, a0: -1.9, a1: 0.6, dmg: 12, kb: 280, kby: -60, style: 6, lunge: 200, hs: 0.045 },
  { windup: 0.06, active: 0.11, recover: 0.17, r: 134, a0: 1.0, a1: -1.7, dmg: 14, kb: 320, kby: -90, style: 7, lunge: 230, hs: 0.05 },
  { windup: 0.10, active: 0.14, recover: 0.27, r: 165, a0: -2.7, a1: 1.25, dmg: 24, kb: 540, kby: -300, style: 12, lunge: 330, hs: 0.09, big: true },
];
const AIR_ATK = { windup: 0.06, active: 0.12, recover: 0.15, r: 135, a0: -0.4, a1: 1.9, dmg: 13, kb: 240, kby: 300, style: 8, lunge: 60, hs: 0.05 };
const WAVE_CAST = { windup: 0.08, active: 0.1, recover: 0.2, r: 0, a0: -1.4, a1: 0.5, dmg: 0, style: 0, lunge: 0, hs: 0, special: 'wave' };

export const ABILITIES = {
  dash:  { cd: 1.0, cost: 0 },
  wave:  { cd: 0.55, cost: 22 },
  slam:  { cd: 2.4, cost: 30 },
  whirl: { cd: 3.6, cost: 35 },
  grasp: { cd: 5.0, cost: 26 },
  flurry:{ cd: 5.4, cost: 34 },
  ult:   { cd: 0, cost: 0 },
};

export class Player {
  constructor(game) {
    this.game = game;
    this.s = spec(100);
    this.reset();
  }

  reset() {
    this.x = this.game.world.arenaW / 2; this.y = this.game.world.groundY;
    this.vx = 0; this.vy = 0; this.facing = 1; this.onGround = true;
    this.hp = 100; this.maxHp = 100;
    this.energy = 100; this.maxEnergy = 100;
    this.ult = 0;
    this.state = 'idle';
    this.jumps = 0;
    this.iframes = 0; this.hurtT = 0; this.flash = 0;
    this.runPhase = 0; this.idleT = 0;
    this.atk = null; this.comboStage = 0; this.comboResetT = 0;
    this.dashT = 0; this.dashDir = 1; this.dashHit = null;
    this.slamMode = null; this.slamDone = false;
    this.whirlT = 0; this.whirlTick = 0; this.whirlAng = 0;
    this.ultSeq = null;
    this.flurryT = 0; this.flurryTarget = null;
    this.cds = { dash: 0, wave: 0, slam: 0, whirl: 0, grasp: 0, flurry: 0 };
    this.trail = [];
    this.scarf = [];
    for (let i = 0; i < 9; i++) this.scarf.push({ x: this.x, y: this.y - 78 });
    this.joints = null;
    this.buf = {};
    this.deadT = 0;
    this.landVfx = 0;
  }

  get alive() { return this.state !== 'dead'; }
  get busy() { return ['attack', 'dash', 'slam', 'whirl', 'grasp', 'flurry', 'ult', 'hurt'].includes(this.state); }
  get invuln() { return this.iframes > 0 || this.state === 'dash' || this.state === 'ult'; }
  get chest() { return { x: this.x, y: this.y - this.s.h * 0.55 }; }

  // ── input buffering: presses survive a few frames so they never get
  //    swallowed while the player is mid-swing ───────────────
  pollInputs(dt) {
    const keys = ['attack', 'dash', 'wave', 'slam', 'whirl', 'grasp', 'flurry', 'ult', 'jump', 'down'];
    for (const k of keys) {
      if (Input.pressed[k]) { this.buf[k] = k === 'attack' ? 0.24 : 0.18; Input.pressed[k] = false; }
      if (this.buf[k] > 0) this.buf[k] = Math.max(0, this.buf[k] - dt);
    }
  }
  take(a) {
    if (this.buf[a] > 0) { this.buf[a] = 0; return true; }
    return false;
  }

  // ── main update ───────────────────────────────────────────
  update(dt, rdt) {
    const g = this.game, w = g.world;
    this.idleT += dt;
    this.pollInputs(rdt);
    this.iframes = Math.max(0, this.iframes - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.flash = Math.max(0, this.flash - dt * 6);
    this.landVfx = Math.max(0, this.landVfx - dt);
    for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
    this.comboResetT = Math.max(0, this.comboResetT - dt);
    if (this.comboResetT === 0 && !this.atk) this.comboStage = 0;
    if (this.state !== 'ult') this.energy = clamp(this.energy + 11 * dt, 0, this.maxEnergy);

    if (this.state === 'dead') {
      this.deadT += rdt;
      this.vy += GRAV * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.y > w.groundY) { this.y = w.groundY; this.vy = 0; this.vx *= 0.9; }
      this.updateVisuals(dt);
      return;
    }

    switch (this.state) {
      case 'ult': this.updateUlt(rdt); break;
      case 'dash': this.updateDash(dt); break;
      case 'attack': this.updateAttack(dt); break;
      case 'slam': this.updateSlam(dt); break;
      case 'whirl': this.updateWhirl(dt); break;
      case 'grasp': this.updateGrasp(dt); break;
      case 'flurry': this.updateFlurry(dt); break;
      case 'hurt':
        this.hurtT -= 0; // decremented above
        if (this.hurtT <= 0) this.state = this.onGround ? 'idle' : 'air';
        this.applyPhysics(dt, 0);
        break;
      default: this.updateFree(dt);
    }

    this.updateVisuals(dt);
  }

  // ── free movement ─────────────────────────────────────────
  updateFree(dt) {
    const g = this.game;
    const move = (Input.held.left ? -1 : 0) + (Input.held.right ? 1 : 0);
    const speed = 430;
    const accel = this.onGround ? 22 : 10;
    if (move !== 0) {
      this.vx = damp(this.vx, move * speed, accel, dt);
      this.facing = move;
      if (this.onGround) this.state = 'run';
    } else {
      this.vx = damp(this.vx, 0, this.onGround ? 18 : 2, dt);
      if (this.onGround) this.state = 'idle';
    }
    if (!this.onGround) this.state = 'air';

    // jump (double)
    if (this.take('jump')) {
      if (this.onGround || this.jumps < 2) {
        if (!this.onGround && this.jumps === 0) this.jumps = 1; // walked off edge
        this.jumps++;
        this.vy = this.jumps === 1 ? -920 : -820;
        this.onGround = false; this.state = 'air';
        A.jump();
        if (this.jumps === 2) {
          FX.ring(this.x, this.y, '#8ef6ff', 60, 0.3, 3);
          FX.ember(this.x, this.y, '#8ef6ff', 6, 120);
          this.flipT = 0.4; // double jump flip
        }
      }
    }
    this.flipT = Math.max(0, (this.flipT || 0) - dt);

    this.tryActions();
    this.applyPhysics(dt, 1);
  }

  tryActions() {
    const g = this.game;
    if (this.take('attack') || (Input.attackHeld && this.onGround)) {
      this.startAttack(); return;
    }
    if (this.take('dash')) { this.tryDash(); return; }
    if (this.take('wave')) { this.tryWave(); return; }
    if (this.take('slam') || (this.take('down') && !this.onGround)) { this.trySlam(); return; }
    if (this.take('whirl')) { this.tryWhirl(); return; }
    if (this.take('grasp')) { this.tryGrasp(); return; }
    if (this.take('flurry')) { this.tryFlurry(); return; }
    if (this.take('ult')) { this.tryUlt(); return; }
  }

  applyPhysics(dt, control) {
    const w = this.game.world;
    const hang = this.atk && this.atk.phase === 'active' && !this.onGround;
    this.vy += GRAV * (hang ? 0.25 : 1) * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = clamp(this.x, 30, w.arenaW - 30);
    if (this.y >= w.groundY) {
      if (!this.onGround && this.vy > 700) {
        FX.smoke(this.x, w.groundY, '#8ea4d8', 4, 90);
        A.land();
        this.landVfx = 0.15;
      }
      this.y = w.groundY; this.vy = 0; this.onGround = true; this.jumps = 0;
    } else {
      this.onGround = false;
    }
  }

  // ── melee combo ───────────────────────────────────────────
  startAttack() {
    // auto-face nearest enemy within reach
    const near = this.game.nearestEnemy(this.x, this.y, 280);
    if (near) this.facing = sign(near.x - this.x) || 1;
    const def = this.onGround ? COMBO[this.comboStage] : AIR_ATK;
    this.atk = { def, phase: 'windup', t: 0, hit: new Set(), buffered: false, crescent: false, id: Math.random() };
    this.state = 'attack';
    if (this.onGround) this.vx *= 0.3;
  }

  updateAttack(dt) {
    if (!this.atk) { this.state = this.onGround ? 'idle' : 'air'; return; }
    const a = this.atk, d = a.def;
    a.t += dt;
    if (this.take('attack') || Input.attackHeld) a.buffered = true;

    if (a.phase === 'windup' && a.t >= d.windup) {
      a.phase = 'active'; a.t = 0;
      A.whoosh(d.special ? 1 : this.comboStage);
      if (this.onGround) this.vx = this.facing * (d.lunge || 0);
      if (d.special === 'wave') {
        this.game.spawnPlayerWave(this.x + this.facing * 30, this.y - this.s.h * 0.55, this.facing);
      } else {
        const [w0, w1] = mirrorArc(d.a0, d.a1, this.facing);
        const c = this.chest;
        FX.slash(c.x, c.y, d.r * 0.92, w0, w1, d.big ? 'rgba(255,120,200,0.95)' : 'rgba(120,235,255,0.9)',
          { thick: d.big ? 0.24 : 0.18, life: d.big ? 0.32 : 0.24, edge: '#ffffff', grow: 1.18 });
      }
    } else if (a.phase === 'active') {
      if (!d.special) {
        // melee hit sweep
        const k = clamp(a.t / d.active, 0, 1);
        const ang = lerp(d.a0, d.a1, k);
        const c = this.chest;
        this.game.hitArc(c.x, c.y, d.r, mirrorArc(d.a0, ang, this.facing), d.dmg, {
          dir: this.facing, kb: d.kb, kby: d.kby, style: d.style, hs: d.hs, big: d.big,
          hitSet: a.hit, source: 'blade',
        });
        if (!this.onGround && a.hit.size > 0) this.vy = Math.min(this.vy, -330); // juggle bounce
      }
      if (a.t >= d.active) { a.phase = 'recover'; a.t = 0; }
    } else if (a.phase === 'recover') {
      if (this.onGround) this.vx = damp(this.vx, 0, 10, dt);
      const canChain = a.t >= d.recover * 0.55;
      if (canChain && a.buffered && !d.special && this.onGround) {
        this.comboStage = (this.comboStage + 1) % COMBO.length;
        this.comboResetT = 0.9;
        this.startAttack();
        return;
      }
      if (a.t >= d.recover) {
        this.atk = null;
        this.comboResetT = 0.9;
        if (!d.special && this.onGround) this.comboStage = (this.comboStage + 1) % COMBO.length;
        this.state = this.onGround ? 'idle' : 'air';
      }
    }
    // allow dash-cancel out of recover
    if (a.phase === 'recover') {
      const cancels = [['dash', () => this.tryDash()], ['wave', () => this.tryWave()],
        ['slam', () => this.trySlam()], ['whirl', () => this.tryWhirl()],
        ['grasp', () => this.tryGrasp()], ['flurry', () => this.tryFlurry()], ['ult', () => this.tryUlt()]];
      for (const [key, fn] of cancels) {
        if (this.buf[key] > 0) {
          this.buf[key] = 0;
          if (fn()) { this.atk = null; return; }
        }
      }
    }
    this.applyPhysics(dt, 0.3);
  }

  // ── dash ──────────────────────────────────────────────────
  tryDash() {
    if (this.cds.dash > 0) { A.denied(); return false; }
    this.cds.dash = ABILITIES.dash.cd;
    this.state = 'dash'; this.dashT = 0;
    const move = (Input.held.left ? -1 : 0) + (Input.held.right ? 1 : 0);
    this.dashDir = move !== 0 ? move : this.facing;
    this.facing = this.dashDir;
    this.dashHit = new Set();
    this.vy = 0;
    A.dash();
    FX.ring(this.x, this.y - 50, '#8ef6ff', 70, 0.25, 3);
    return true;
  }

  updateDash(dt) {
    this.dashT += dt;
    const DUR = 0.17;
    this.vx = this.dashDir * 1500;
    this.vy = 0;
    this.x += this.vx * dt;
    this.x = clamp(this.x, 30, this.game.world.arenaW - 30);
    // slice through enemies
    this.game.hitRadius(this.x, this.y - 50, 80, 16, {
      dir: this.dashDir, kb: 340, kby: -140, style: 8, hs: 0.04, hitSet: this.dashHit, source: 'dash',
    });
    if (this.dashT % 0.03 < dt) this.pushGhost('#59d8ff');
    FX.trailDot(this.x - this.dashDir * rand(10, 40), this.y - rand(20, 80), '#8ef6ff', rand(2, 4), 0.25);
    if (this.dashT >= DUR) {
      this.vx = this.dashDir * 320;
      this.state = this.onGround ? 'idle' : 'air';
    }
  }

  // ── wave slash (projectile) ───────────────────────────────
  tryWave() {
    if (this.cds.wave > 0) { A.denied(); return false; }
    if (!this.spend(ABILITIES.wave.cost)) return false;
    this.cds.wave = ABILITIES.wave.cd;
    const near = this.game.nearestEnemy(this.x, this.y, 420);
    if (near) this.facing = sign(near.x - this.x) || 1;
    this.atk = { def: WAVE_CAST, phase: 'windup', t: 0, hit: new Set(), buffered: false, id: Math.random() };
    this.state = 'attack';
    A.waveCast();
    return true;
  }

  // ── ground slam ───────────────────────────────────────────
  trySlam() {
    if (this.cds.slam > 0) { A.denied(); return false; }
    if (!this.spend(ABILITIES.slam.cost)) return false;
    this.cds.slam = ABILITIES.slam.cd;
    this.state = 'slam';
    this.slamDone = false;
    if (this.onGround) {
      this.slamMode = 'leap';
      this.vy = -760; this.vx *= 0.4;
      this.onGround = false;
      FX.ring(this.x, this.y, '#ffb84d', 70, 0.3, 4);
    } else {
      this.slamMode = 'plunge';
      this.vy = 1900; this.vx = 0;
    }
    A.whoosh(2);
    return true;
  }

  updateSlam(dt) {
    if (this.slamMode === 'leap') {
      this.vy += GRAV * dt;
      this.y += this.vy * dt; this.x += this.vx * dt;
      if (this.vy > -60) { this.slamMode = 'plunge'; this.vy = 1950; this.vx = 0; A.whoosh(2); }
    } else {
      this.y += this.vy * dt;
      FX.trailDot(this.x + rand(-8, 8), this.y - rand(30, 90), '#ffb84d', rand(3, 5), 0.2);
      if (this.y >= this.game.world.groundY) {
        this.y = this.game.world.groundY; this.vy = 0; this.onGround = true;
        this.slamImpact();
        this.state = 'idle';
      }
    }
    this.x = clamp(this.x, 30, this.game.world.arenaW - 30);
  }

  slamImpact() {
    const g = this.game;
    A.slam();
    g.shake(0.7); g.hitstop(0.09);
    FX.flash(this.x, this.y - 20, '#ffb84d', 160, 0.25);
    FX.ring(this.x, this.y - 10, '#ffb84d', 230, 0.45, 8);
    FX.ring(this.x, this.y - 10, '#ffffff', 150, 0.3, 4);
    FX.spark(this.x, this.y - 10, '#ffb84d', 22, 700, -Math.PI / 2, 2.4);
    FX.smoke(this.x, this.y, '#c9a06a', 8, 160);
    FX.cracks(this.x, this.y, '#ffb84d', 8, 120);
    g.hitRadius(this.x, this.y - 30, 200, 42, { kb: 420, kby: -560, style: 14, hs: 0.08, big: true, source: 'slam', dir: 0 });
    g.destroyOrbs(this.x, this.y - 30, 220);
  }

  // ── whirlwind ─────────────────────────────────────────────
  tryWhirl() {
    if (this.cds.whirl > 0) { A.denied(); return false; }
    if (!this.spend(ABILITIES.whirl.cost)) return false;
    this.cds.whirl = ABILITIES.whirl.cd;
    this.state = 'whirl'; this.whirlT = 0; this.whirlTick = 0; this.whirlAng = 0;
    A.whirl();
    return true;
  }

  updateWhirl(dt) {
    const DUR = 0.75;
    this.whirlT += dt;
    this.whirlAng += dt * 26;
    this.whirlTick -= dt;
    const move = (Input.held.left ? -1 : 0) + (Input.held.right ? 1 : 0);
    this.vx = damp(this.vx, move * 170, 8, dt);
    if (this.whirlTick <= 0) {
      this.whirlTick = 0.085;
      A.whirl();
      const a = this.whirlAng % TAU;
      FX.slash(this.x, this.y - 55, 145, a, a + 1.9, 'rgba(190,120,255,0.9)', { life: 0.17, thick: 0.13, edge: '#f0e0ff' });
      this.game.hitRadius(this.x, this.y - 55, 150, 7, { kb: 150, kby: -120, style: 4, hs: 0.02, pull: 70, source: 'whirl', dir: 0 });
      this.pushGhost('#b46bff');
    }
    this.applyPhysics(dt, 0.3);
    if (this.whirlT >= DUR) this.state = this.onGround ? 'idle' : 'air';
  }

  // ── VOID GRASP: pull + hold a zone ───────────────────────
  tryGrasp() {
    if (this.cds.grasp > 0) { A.denied(); return false; }
    if (!this.spend(ABILITIES.grasp.cost)) return false;
    this.cds.grasp = ABILITIES.grasp.cd;
    this.state = 'grasp'; this.graspT = 0;
    const cx = this.x + this.facing * 120, cy = this.y - 70;
    this.graspAt = { x: cx, y: cy };
    A.waveCast();
    FX.flash(cx, cy, '#b46bff', 130, 0.3);
    FX.ring(cx, cy, '#b46bff', 190, 0.45, 7);
    FX.implode(cx, cy, '#c98aff', 26, 240, 0.45);
    FX.text(cx, cy - 110, 'VOID GRASP', '#c98aff', 18);
    return true;
  }

  updateGrasp(dt) {
    this.graspT += dt;
    const R = 190;
    for (const e of this.game.enemies) {
      if (e.dead || e.spawning) continue;
      const d = dist(this.graspAt.x, this.graspAt.y, e.x, e.y - e.h * 0.5);
      if (d < R) {
        const a = Math.atan2(this.graspAt.y - (e.y - e.h * 0.5), this.graspAt.x - e.x);
        const pull = (1 - d / R) * 1300;
        e.vx += Math.cos(a) * pull * dt;
        e.vy += Math.sin(a) * pull * dt * (e.fly ? 1 : 0.25);
        e.slowT = 0.6;
        e.flash = Math.max(e.flash, 0.35);
        if (Math.random() < 0.25) FX.trailDot(e.x + rand(-10, 10), e.y - e.h * 0.5 + rand(-10, 10), '#c98aff', rand(2, 4), 0.25);
      }
    }
    if (Math.random() < 0.7) {
      const a = rand(TAU), d = rand(60, R);
      FX.ember(this.graspAt.x + Math.cos(a) * d, this.graspAt.y + Math.sin(a) * d, '#c98aff', 1, 40);
    }
    // pull enemy orbs into the void too
    for (const o of this.game.orbs) {
      if (o.dead) continue;
      if (dist(this.graspAt.x, this.graspAt.y, o.x, o.y) < R) this.game.popOrb(o, true);
    }
    if (this.graspT >= 0.75) {
      // detonate
      A.slam();
      this.game.shake(0.5);
      FX.flash(this.graspAt.x, this.graspAt.y, '#b46bff', 240, 0.3);
      FX.ring(this.graspAt.x, this.graspAt.y, '#b46bff', 260, 0.5, 8);
      FX.spark(this.graspAt.x, this.graspAt.y, '#e0c8ff', 26, 780);
      this.game.hitRadius(this.graspAt.x, this.graspAt.y, 220, 34, {
        kb: 200, kby: -420, style: 12, hs: 0.06, big: true, source: 'grasp', dir: 0,
      });
      this.state = this.onGround ? 'idle' : 'air';
    }
    this.applyPhysics(dt, 0.1);
  }

  // ── THOUSAND CUTS: blink-flurry on the nearest target ─────
  tryFlurry() {
    if (this.cds.flurry > 0) { A.denied(); return false; }
    if (!this.spend(ABILITIES.flurry.cost)) return false;
    const target = this.game.nearestEnemy(this.x, this.y, 460);
    if (!target) {
      A.denied();
      FX.text(this.x, this.y - 130, 'NO TARGET', '#8ea4d8', 18);
      return false;
    }
    this.cds.flurry = ABILITIES.flurry.cd;
    this.state = 'flurry';
    this.flurryT = 0;
    this.flurryTarget = target;
    this.flurryCount = 0;
    this.flurrySide = 1;
    this.facing = sign(target.x - this.x) || 1;
    A.ultCharge();
    FX.text(this.x, this.y - 140, 'THOUSAND CUTS', '#8ef6ff', 22);
    return true;
  }

  updateFlurry(dt) {
    this.flurryT += dt;
    const g = this.game;
    const target = this.flurryTarget && !this.flurryTarget.dead ? this.flurryTarget : null;
    const every = 0.085;
    if (target && this.flurryCount < 9) {
      if (this.flurryT >= every) {
        this.flurryT = 0;
        this.flurryCount++;
        const ox = this.x, oy = this.y;
        this.flurrySide *= -1;
        this.x = clamp(target.x + this.flurrySide * (target.radius + 40), 30, g.world.arenaW - 30);
        this.y = Math.min(g.world.groundY, target.y);
        this.onGround = this.y >= g.world.groundY - 2;
        this.facing = sign(target.x - this.x) || 1;
        const steps = 4;
        for (let i = 1; i <= steps; i++) {
          this.pushGhostAt(lerp(ox, this.x, i / steps), lerp(oy, this.y, i / steps), '#8ef6ff', 0.22);
        }
        const cy = target.y - target.h * 0.5;
        const base = rand(-2.6, 0.4);
        const [w0, w1] = mirrorArc(base, base + 1.9, this.facing);
        FX.slash(target.x, cy, target.h * 0.62, w0, w1, 'rgba(140,240,255,0.95)', { thick: 0.14, life: 0.24, edge: '#ffffff' });
        g.hitRadius(target.x, cy, target.h * 0.55 + 40, 16, {
          dir: this.facing, kb: 90, kby: -60, style: 7, hs: 0.03, source: 'flurry',
        });
        A.slashHit(this.flurryCount % 3, this.flurryCount === 8);
        g.shake(0.12);
        if (this.flurryCount === 9) {
          FX.flash(target.x, cy, '#8ef6ff', 150, 0.25);
          g.shake(0.4);
        }
      }
      return;
    }
    // done
    this.vy = Math.min(this.vy, -220);
    this.state = this.onGround ? 'idle' : 'air';
  }

  // ── BLADE STORM (ultimate) ────────────────────────────────
  tryUlt() {
    const g = this.game;
    if (this.ult < 100) { A.denied(); g.hud.flashSlot('ult'); return false; }
    const targets = g.enemies.filter(e => !e.dead);
    if (targets.length === 0) { A.denied(); FX.text(this.x, this.y - 130, 'NO TARGET', '#8ea4d8', 20); return false; }
    this.ult = 0;
    this.atk = null;
    this.state = 'ult';
    this.ultSeq = { phase: 'charge', t: 0, strikes: 0, maxStrikes: 14, side: 1 };
    g.setCinematic(true);
    g.slowmo(0.22, 99); // held until ult ends
    A.ultCharge();
    FX.flash(this.x, this.y - 55, '#ff5c8a', 200, 0.5);
    FX.ring(this.x, this.y - 55, '#ff5c8a', 260, 0.6, 6);
    FX.text(this.x, this.y - 150, 'BLADE STORM', '#ff5c8a', 30);
    return true;
  }

  updateUlt(rdt) {
    const g = this.game, u = this.ultSeq;
    u.t += rdt;
    if (u.phase === 'charge') {
      this.pushGhost('#ff5c8a');
      FX.trailDot(this.x + rand(-40, 40), this.y - rand(0, 110), '#ff5c8a', rand(2, 5), 0.3);
      if (u.t >= 0.55) { u.phase = 'strike'; u.t = 0; }
      return;
    }
    if (u.phase === 'strike') {
      if (u.t >= 0.085) {
        u.t = 0;
        const targets = g.enemies.filter(e => !e.dead && !e.spawning);
        if (targets.length === 0 || u.strikes >= u.maxStrikes) {
          u.phase = 'finish'; u.t = 0;
          return;
        }
        const target = targets[(Math.random() * targets.length) | 0];
        const oldX = this.x, oldY = this.y;
        u.side *= -1;
        this.x = clamp(target.x + u.side * 70, 40, g.world.arenaW - 40);
        this.y = target.y;
        this.facing = sign(target.x - this.x) || 1;
        this.onGround = this.y >= g.world.groundY - 2;
        // ghost bridge between positions
        const steps = 5;
        for (let i = 1; i <= steps; i++) {
          const k = i / steps;
          this.pushGhostAt(lerp(oldX, this.x, k), lerp(oldY, this.y, k), '#ff5c8a', 0.25);
        }
        const a = rand(-2.4, 0.6);
        const [w0, w1] = mirrorArc(a, a + 2.6, this.facing);
        const cy = this.y - this.s.h * 0.55;
        FX.slash(target.x, target.y - target.h * 0.5, target.h * 0.9 + 60, w0, w1, 'rgba(255,92,138,0.95)', { thick: 0.17, life: 0.32, edge: '#ffffff' });
        g.hitRadius(target.x, target.y - target.h * 0.5, target.h * 0.7 + 60, 45, {
          dir: this.facing, kb: 200, kby: -200, style: 10, hs: 0.05, big: true, source: 'ult',
        });
        A.ultStrike(u.strikes);
        g.shake(0.3);
        u.strikes++;
      }
      return;
    }
    if (u.phase === 'finish') {
      if (u.t >= 0.12) {
        // final explosion
        A.ultFinish();
        g.shake(1); g.hitstop(0.12);
        FX.flash(this.x, this.y - 60, '#ffffff', 320, 0.35);
        FX.flash(this.x, this.y - 60, '#ff5c8a', 420, 0.5);
        FX.ring(this.x, this.y - 60, '#ff5c8a', 420, 0.6, 10);
        FX.ring(this.x, this.y - 60, '#ffffff', 300, 0.45, 5);
        FX.spark(this.x, this.y - 60, '#ff5c8a', 34, 900);
        FX.cracks(this.x, this.y, '#ff5c8a', 9, 150);
        g.hitRadius(this.x, this.y - 60, 300, 60, { kb: 640, kby: -620, style: 20, hs: 0.1, big: true, source: 'ult', dir: 0 });
        g.destroyOrbs(this.x, this.y - 60, 340);
        g.setCinematic(false);
        g.slowmo(1, 0.6);
        this.ultSeq = null;
    this.flurryT = 0; this.flurryTarget = null;
        this.state = this.onGround ? 'idle' : 'air';
        this.vy = Math.min(this.vy, -200);
      }
    }
  }

  // ── economy / damage ──────────────────────────────────────
  spend(cost) {
    if (this.energy < cost) {
      A.denied();
      FX.text(this.x, this.y - 130, 'LOW ENERGY', '#59d8ff', 16);
      this.game.hud.flashEnergy();
      return false;
    }
    this.energy -= cost;
    return true;
  }

  gainHit(energy, ultGain) {
    this.energy = clamp(this.energy + energy, 0, this.maxEnergy);
    const was = this.ult;
    this.ult = clamp(this.ult + ultGain, 0, 100);
    if (was < 100 && this.ult >= 100) {
      A.rankUp();
      FX.text(this.x, this.y - 140, 'STORM READY [R]', '#ff5c8a', 22);
      this.game.hud.flashSlot('ult');
    }
  }

  takeDamage(dmg, fromX) {
    if (this.invuln || !this.alive) return;
    const g = this.game;
    this.hp = Math.max(0, this.hp - dmg);
    this.iframes = 0.9;
    this.hurtT = 0.28;
    this.flash = 1;
    this.state = 'hurt';
    this.atk = null;
    this.vx = sign(this.x - fromX) * 380;
    this.vy = -280;
    this.onGround = false;
    A.hurt();
    g.shake(0.55);
    g.hitstop(0.06);
    g.damageFlash();
    g.breakCombo();
    FX.hitBurst(this.x, this.y - 55, '#ff3b5c', true);
    FX.number(this.x, this.y - 110, dmg, { color: '#ff6b8a', size: 24 });
    if (this.hp <= 0) this.die();
  }

  die() {
    this.state = 'dead';
    this.deadT = 0;
    this.vy = -520; this.vx = -this.facing * 160;
    const g = this.game;
    g.slowmo(0.25, 1.4);
    g.shake(0.9);
    A.gameOver();
    FX.flash(this.x, this.y - 55, '#ff3b5c', 220, 0.5);
    FX.shards(this.x, this.y - 55, '#e8f4ff', 24, 520);
    FX.spark(this.x, this.y - 55, '#59d8ff', 20, 700);
    g.onPlayerDeath();
  }

  // ── visuals ───────────────────────────────────────────────
  pushGhost(color) { this.pushGhostAt(this.x, this.y, color, 0.3); }
  pushGhostAt(x, y, color, life) {
    if (!this.joints) return;
    // re-anchor joints snapshot to x,y
    const dx = x - this.x, dy = y - this.y;
    const j = {};
    for (const k of ['hip', 'neck', 'head', 'elbowL', 'handL', 'elbowR', 'handR', 'kneeL', 'footL', 'kneeR', 'footR']) {
      j[k] = { x: this.joints[k].x + dx, y: this.joints[k].y + dy };
    }
    j.headR = this.joints.headR;
    j.sword = this.joints.sword ? { ...this.joints.sword, x1: this.joints.sword.x1 + dx, y1: this.joints.sword.y1 + dy, x2: this.joints.sword.x2 + dx, y2: this.joints.sword.y2 + dy } : null;
    FX.ghost({ joints: j, color, width: 5, life });
  }

  currentPose() {
    const s = this.s;
    if (this.state === 'dead') {
      return { crouch: 0.9, lean: -1.2, legL: { a: 0.2, b: 0.3 }, legR: { a: 0.6, b: 0.2 }, armL: { a: 2.6, b: 0.2 }, armR: { a: 2.2, b: 0.3 }, swordAngle: 2.8 };
    }
    if (this.state === 'ult') {
      const u = this.ultSeq;
      if (u && u.phase === 'charge') return { crouch: 0.35, lean: 0.1, armL: { a: Math.PI / 2 + 0.6, b: -0.4 }, armR: { a: -1.9, b: 0.2 }, swordAngle: -1.7, legL: { a: Math.PI / 2 - 0.3, b: 0.4 }, legR: { a: Math.PI / 2 + 0.35, b: 0.4 } };
      const a = rand(-2.4, 0.8);
      return { lean: 0.3, crouch: 0.15, armL: { a: Math.PI / 2 + 0.8, b: -0.4 }, armR: { a: a + 0.15, b: 0.12 }, swordAngle: a, legL: { a: Math.PI / 2 - 0.5, b: 0.8 }, legR: { a: Math.PI / 2 + 0.4, b: 0.5 } };
    }
    if (this.state === 'dash') {
      return { lean: 0.7, crouch: 0.25, legL: { a: Math.PI / 2 - 0.9, b: 1.2 }, legR: { a: Math.PI / 2 + 0.7, b: 0.6 }, armL: { a: Math.PI / 2 + 1.2, b: -0.5 }, armR: { a: 0.1, b: 0.1 }, swordAngle: -0.15 };
    }
    if (this.state === 'slam') {
      if (this.slamMode === 'leap') return { lean: -0.1, legL: { a: Math.PI / 2 - 0.7, b: 1.4 }, legR: { a: Math.PI / 2 + 0.3, b: 0.9 }, armL: { a: -2.2, b: 0.3 }, armR: { a: -1.8, b: 0.2 }, swordAngle: -1.6 };
      return { lean: 0.25, crouch: 0.1, legL: { a: Math.PI / 2 - 0.2, b: 0.5 }, legR: { a: Math.PI / 2 + 0.2, b: 0.5 }, armL: { a: 1.2, b: 0.2 }, armR: { a: 1.35, b: 0.1 }, swordAngle: 1.5 };
    }
    if (this.state === 'grasp') {
      const k = clamp(this.graspT / 0.75, 0, 1);
      return {
        lean: 0.34 + k * 0.1, crouch: 0.2, armL: { a: 0.35, b: 0.15 }, armR: { a: 0.55, b: 0.2 },
        legL: { a: Math.PI / 2 - 0.5, b: 0.45 }, legR: { a: Math.PI / 2 + 0.45, b: 0.4 },
        swordAngle: 0.45, headTilt: -0.1,
      };
    }
    if (this.state === 'flurry') {
      const a = rand(-2.4, 0.6);
      return {
        lean: 0.45, crouch: 0.18, armL: { a: Math.PI / 2 + 0.7, b: -0.4 },
        armR: { a: a + 0.1, b: 0.1 }, swordAngle: a,
        legL: { a: Math.PI / 2 - 0.6, b: 0.9 }, legR: { a: Math.PI / 2 + 0.5, b: 0.5 },
      };
    }
    if (this.state === 'whirl') {
      const a = this.whirlAng % TAU;
      return { lean: 0.05, crouch: 0.18, bob: Math.sin(this.whirlT * 30) * 2, legL: { a: Math.PI / 2 - 0.4, b: 0.7 }, legR: { a: Math.PI / 2 + 0.4, b: 0.7 }, armL: { a: a + Math.PI, b: 0.1 }, armR: { a: a, b: 0.08 }, swordAngle: a };
    }
    if (this.state === 'hurt') {
      return { lean: -0.35, crouch: 0.2, legL: { a: Math.PI / 2 - 0.5, b: 0.6 }, legR: { a: Math.PI / 2 + 0.6, b: 0.3 }, armL: { a: -2.4, b: 0.4 }, armR: { a: -1.9, b: 0.5 }, swordAngle: -2.2, headTilt: -0.3 };
    }
    if (this.state === 'attack' && this.atk) {
      const a = this.atk, d = a.def;
      let swordA;
      if (a.phase === 'windup') swordA = d.a0;
      else if (a.phase === 'active') swordA = lerp(d.a0, d.a1, easeInOut(clamp(a.t / d.active, 0, 1)));
      else swordA = d.a1;
      const lean = a.phase === 'active' ? 0.4 : 0.15;
      return {
        lean, crouch: this.onGround ? 0.16 : 0.05,
        legL: { a: Math.PI / 2 - 0.45, b: this.onGround ? 0.5 : 1.1 },
        legR: { a: Math.PI / 2 + 0.5, b: this.onGround ? 0.35 : 0.7 },
        armL: { a: Math.PI / 2 + 0.9, b: -0.4 },
        armR: { a: swordA + 0.12, b: 0.1 },
        swordAngle: swordA,
        headTilt: -0.1,
      };
    }
    if (!this.onGround) {
      if (this.flipT > 0) {
        // double-jump front flip: rotate whole pose via lean is not enough; approximate tuck
        return { crouch: 0.5, lean: 0.9, legL: { a: Math.PI / 2 - 1.2, b: 2.0 }, legR: { a: Math.PI / 2 - 0.8, b: 1.8 }, armL: { a: 1.8, b: -0.6 }, armR: { a: 0.6, b: 0.4 }, swordAngle: 0.2 };
      }
      return airPose(s, this.vy);
    }
    if (Math.abs(this.vx) > 40) {
      return runPose(s, this.runPhase, clamp(Math.abs(this.vx) / 430, 0.4, 1));
    }
    return idlePose(s, this.idleT);
  }

  updateVisuals(dt) {
    if (this.state === 'run') this.runPhase += Math.abs(this.vx) * 0.024 * dt;
    const pose = this.currentPose();
    const local = computePose(this.s, pose);
    this.joints = toWorld(local, this.x, this.y, this.facing);

    // sword trail ribbon
    const trailActive = this.joints.sword && (
      (this.state === 'attack' && this.atk && this.atk.phase === 'active') ||
      this.state === 'dash' || this.state === 'whirl' ||
      (this.state === 'ult' && this.ultSeq && this.ultSeq.phase !== 'charge')
    );
    if (trailActive) {
      const sw = this.joints.sword;
      this.trail.push({ x1: sw.x1, y1: sw.y1, x2: sw.x2, y2: sw.y2, t: 0 });
    }
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].t += dt;
      if (this.trail[i].t > 0.16) this.trail.splice(i, 1);
    }

    // scarf physics
    const neck = this.joints.neck;
    this.scarf[0].x = neck.x - this.facing * 3; this.scarf[0].y = neck.y + 2;
    for (let i = 1; i < this.scarf.length; i++) {
      const p = this.scarf[i], q = this.scarf[i - 1];
      const segLen = 7.5;
      const wind = -this.facing * 26 - this.vx * 0.35 + Math.sin(this.idleT * 6 + i) * 14;
      const targX = q.x + wind * 0.016 * i * 0.4 - this.facing * segLen * 0.55;
      const targY = q.y + segLen * 0.35 + Math.sin(this.idleT * 5 + i * 0.8) * 1.4 - this.vy * 0.004;
      p.x = damp(p.x, targX, 26, dt);
      p.y = damp(p.y, targY, 26, dt);
      // constrain length
      const dx = p.x - q.x, dy = p.y - q.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > segLen) { p.x = q.x + (dx / d) * segLen; p.y = q.y + (dy / d) * segLen; }
    }
  }

  render(ctx) {
    const j = this.joints;
    if (!j) return;

    // sword trail ribbon (behind body)
    if (this.trail.length > 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < this.trail.length; i++) {
        const a = this.trail[i - 1], b = this.trail[i];
        const fade = 1 - b.t / 0.16;
        ctx.globalAlpha = fade * 0.4;
        const grad = ctx.createLinearGradient(b.x1, b.y1, b.x2, b.y2);
        grad.addColorStop(0, 'rgba(89,216,255,0.1)');
        grad.addColorStop(1, this.state === 'ult' ? '#ff8aa8' : '#bff4ff');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(a.x1, a.y1); ctx.lineTo(a.x2, a.y2);
        ctx.lineTo(b.x2, b.y2); ctx.lineTo(b.x1, b.y1);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // scarf
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,77,109,0.3)'; ctx.lineWidth = 9;
    scarfPath(ctx, this.scarf); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 1; i < this.scarf.length; i++) {
      const k = 1 - i / this.scarf.length;
      ctx.strokeStyle = i % 2 ? '#ff4d6d' : '#e63a58';
      ctx.lineWidth = 2 + k * 5;
      ctx.beginPath();
      ctx.moveTo(this.scarf[i - 1].x, this.scarf[i - 1].y);
      ctx.lineTo(this.scarf[i].x, this.scarf[i].y);
      ctx.stroke();
    }
    ctx.restore();

    // body (blink during iframes)
    const blink = this.iframes > 0 && this.state !== 'dash' && this.state !== 'ult' && Math.sin(this.idleT * 40) > 0;
    drawStickman(ctx, j, {
      color: '#eaf6ff', glow: this.state === 'ult' ? '#ff5c8a' : '#59d8ff',
      width: 5.5, visor: true, eyeColor: this.state === 'ult' ? '#ff5c8a' : '#61f4ff',
      headDark: '#060b18', accent: '#59d8ff', headHalo: 2.1, crest: true,
      swordColor: this.state === 'ult' ? '#ff8aa8' : '#8ef6ff',
      alpha: blink ? 0.35 : 1, flash: this.flash,
    });

    // void grasp ring
    if (this.state === 'grasp' && this.graspAt) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const k = clamp(this.graspT / 0.75, 0, 1);
      const rr = 190 * (1 - k * 0.55);
      drawGlow(ctx, this.graspAt.x, this.graspAt.y, rr * 1.1, 'rgba(180,107,255,0.55)', 0.5);
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = '#d8b6ff';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const a0 = this.idleT * (3 + i) + i * 2.1;
        ctx.beginPath();
        ctx.arc(this.graspAt.x, this.graspAt.y, rr * (0.42 + i * 0.24), a0, a0 + 2.4);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ult aura
    if (this.state === 'ult') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, this.x, this.y - 55, 120 + Math.sin(this.idleT * 20) * 15, 'rgba(255,92,138,0.5)', 0.5);
      ctx.restore();
    }
  }
}

function scarfPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
}
