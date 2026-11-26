// ── Monsters: Ripper, Crusher, Vile, Shade + GORE TITAN boss ────────────
import { TAU, clamp, lerp, damp, rand, randInt, sign, dist, chance, pick } from './util.js';
import { spec, computePose, toWorld, idlePose, runPose, drawStickman, clawExtras } from './stickman.js';
import { FX, drawGlow } from './fx.js';
import { AudioEngine as A } from './audio.js';

const GRAV = 2600;

export class Enemy {
  constructor(game, x, tier) {
    this.game = game;
    this.tier = tier;
    this.x = x; this.y = game.world.groundY;
    this.vx = 0; this.vy = 0;
    this.facing = sign(game.player.x - x) || 1;
    this.state = 'spawn'; this.t = 0;
    this.flash = 0; this.dead = false;
    this.fly = false; this.superArmor = false; this.kbResist = 1;
    this.onGround = true;
    this.atkCd = rand(0.4, 1.2);
    this.slowT = 0;
    this.animT = rand(10); this.runPhase = rand(TAU);
    this.hitPlayer = false;
    this.spawnDur = 0.7;
    FX.ring(x, this.y, this.glowColor || '#ff3b5c', 80, 0.5, 4);
    FX.ember(x, this.y - 10, this.glowColor || '#ff3b5c', 8, 140);
  }

  get spawning() { return this.state === 'spawn'; }
  get chest() { return { x: this.x, y: this.y - this.h * 0.5 }; }
  get radius() { return this.h * 0.42; }

  applyKnockback(o) {
    const dir = o.dir !== undefined && o.dir !== 0 ? o.dir : sign(this.x - this.game.player.x) || 1;
    this.vx += dir * (o.kb || 0) * this.kbResist;
    this.vy += (o.kby || 0) * this.kbResist;
    if (o.pull) {
      const d = sign(this.game.player.x - this.x);
      this.vx += d * o.pull;
    }
    if (this.vy < -50 && !this.fly) this.onGround = false;
    if (!this.superArmor && this.state !== 'die') {
      this.state = 'hurt'; this.t = 0; this.hurtDur = 0.22;
    }
  }

  baseUpdate(dt) {
    this.animT += dt;
    this.flash = Math.max(0, this.flash - dt * 7);
    this.t += dt;
    this.atkCd = Math.max(0, this.atkCd - dt);

    if (this.state === 'spawn') {
      if (this.t >= this.spawnDur) { this.state = 'chase'; this.t = 0; }
      return;
    }
    if (this.state === 'hurt') {
      if (this.t >= this.hurtDur) { this.state = 'chase'; this.t = 0; }
    } else {
      this.act(dt);
    }
    // void-grasp slow
    if (this.slowT > 0) { this.slowT -= dt; this.vx *= 0.8; }

    // physics
    if (!this.fly) {
      this.vy += GRAV * dt;
      this.y += this.vy * dt;
      if (this.y >= this.game.world.groundY) {
        this.y = this.game.world.groundY; this.vy = 0; this.onGround = true;
      } else this.onGround = false;
    } else {
      this.y += this.vy * dt;
      this.y = clamp(this.y, 110, this.game.world.groundY - 20);
    }
    this.x += this.vx * dt;
    this.x = clamp(this.x, 26, this.game.world.arenaW - 26);
    if (this.state === 'hurt' || this.state === 'recover') this.vx = damp(this.vx, 0, 6, dt);
  }

  update(dt) { this.baseUpdate(dt); }

  facePlayer() { this.facing = sign(this.game.player.x - this.x) || 1; }
  distToPlayer() { return dist(this.x, this.y, this.game.player.x, this.game.player.y); }
  dxToPlayer() { return this.game.player.x - this.x; }

  touchPlayer(r, dmg) {
    if (this.hitPlayer) return;
    const p = this.game.player;
    if (dist(this.x, this.y - this.h * 0.5, p.x, p.y - 50) < r + 34) {
      if (!p.invuln && p.alive) {
        this.hitPlayer = true;
        p.takeDamage(dmg, this.x);
      }
    }
  }

  monsterPose(base) {
    // shared hunched monster idle/run
    if (Math.abs(this.vx) > 30 && this.onGround) {
      const p = runPose(this.s, this.runPhase, clamp(Math.abs(this.vx) / 300, 0.4, 1.2));
      p.lean += 0.25; p.headTilt = 0.5;
      p.armL = { a: Math.PI / 2 - 0.5 + Math.sin(this.runPhase) * 0.2, b: -0.4 };
      p.armR = { a: Math.PI / 2 - 0.7 - Math.sin(this.runPhase) * 0.2, b: -0.3 };
      p.swordAngle = null;
      return p;
    }
    const br = Math.sin(this.animT * 3);
    return {
      crouch: 0.22 + br * 0.02, lean: 0.42, bob: br * 1.5, headTilt: 0.45,
      legL: { a: Math.PI / 2 - 0.25, b: 0.35 }, legR: { a: Math.PI / 2 + 0.3, b: 0.4 },
      armL: { a: Math.PI / 2 - 0.35 + br * 0.06, b: -0.5 },
      armR: { a: Math.PI / 2 - 0.55 - br * 0.06, b: -0.4 },
      swordAngle: null,
      ...base,
    };
  }

  render(ctx) {
    const pose = this.pose();
    const local = computePose(this.s, pose);
    let oy = 0, alpha = 1;
    if (this.state === 'spawn') {
      const k = clamp(this.t / this.spawnDur, 0, 1);
      oy = (1 - k) * this.h * 1.1;
      alpha = k;
    }
    const j = toWorld(local, this.x, this.y + oy, this.facing);
    this.joints = j;
    drawStickman(ctx, j, this.drawOpts(alpha));
    // telegraph glow
    if (this.state === 'windup') {
      const k = clamp(this.t / this.windupDur, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, this.x, this.y - this.h * 0.55, this.h * (0.5 + k * 0.5), this.telegraphColor || 'rgba(255,80,80,0.55)', 0.35 + k * 0.4);
      ctx.restore();
    }
  }

  drawOpts(alpha) {
    return {
      color: this.color, glow: this.glowColor, width: this.width || 5,
      eyes: true, eyeColor: this.eyeColor || this.glowColor,
      alpha, flash: this.flash, extras: clawExtras(this.glowColor),
      eyeGlow: this.state === 'windup' ? 1.6 : 1, rimAlpha: 0.34, jaw: true, headHalo: 1.5,
    };
  }
}

// ── RIPPER: fast lunging crawler ─────────────────────────────────────────
export class Ripper extends Enemy {
  constructor(game, x, tier) {
    super(game, x, tier);
    this.h = 74; this.s = spec(this.h);
    this.color = '#8f4463'; this.glowColor = '#ff5c8a'; this.eyeColor = '#ff2d55';
    this.maxHp = this.hp = 30 + tier * 4;
    this.speed = Math.min(300 + tier * 7, 430);
    this.width = 4.5;
    this.type = 'ripper'; this.scoreValue = 100;
  }
  act(dt) {
    const dx = this.dxToPlayer();
    if (this.state === 'chase') {
      this.facePlayer();
      this.vx = damp(this.vx, sign(dx) * this.speed, 8, dt);
      this.runPhase += Math.abs(this.vx) * 0.03 * dt;
      if (Math.abs(dx) < 130 && this.atkCd <= 0 && this.game.player.alive) {
        this.state = 'windup'; this.t = 0; this.windupDur = 0.32;
        this.vx *= 0.2;
      }
    } else if (this.state === 'windup') {
      if (this.t >= this.windupDur) {
        this.state = 'attack'; this.t = 0; this.hitPlayer = false;
        this.vx = this.facing * 760; this.vy = -180;
        A.whoosh(0);
      }
    } else if (this.state === 'attack') {
      this.touchPlayer(46, 12);
      FX.trailDot(this.x - this.facing * 16, this.y - rand(15, 55), this.glowColor, 2.5, 0.2);
      if (this.t >= 0.26) { this.state = 'recover'; this.t = 0; this.atkCd = rand(0.9, 1.6); }
    } else if (this.state === 'recover') {
      if (this.t >= 0.5) { this.state = 'chase'; this.t = 0; }
    }
  }
  pose() {
    if (this.state === 'windup') return this.monsterPose({ crouch: 0.55, lean: 0.7, headTilt: 0.3 });
    if (this.state === 'attack') return this.monsterPose({ lean: 0.85, crouch: 0.15, legL: { a: Math.PI / 2 - 1.0, b: 0.9 }, legR: { a: Math.PI / 2 + 0.6, b: 0.5 }, armL: { a: 0.2, b: -0.2 }, armR: { a: -0.1, b: -0.15 } });
    return this.monsterPose();
  }
}

// ── CRUSHER: armored brute with ground smash ────────────────────────────
export class Crusher extends Enemy {
  constructor(game, x, tier) {
    super(game, x, tier);
    this.h = 138; this.s = spec(this.h); this.s.headR *= 0.72;
    this.color = '#8a5a2a'; this.glowColor = '#ffa14d'; this.eyeColor = '#ff8a2d';
    this.maxHp = this.hp = 130 + tier * 18;
    this.speed = 115 + tier * 2;
    this.superArmor = true; this.kbResist = 0.22;
    this.width = 8.5;
    this.type = 'crusher'; this.scoreValue = 260;
    this.telegraphColor = 'rgba(255,161,77,0.6)';
  }
  act(dt) {
    const dx = this.dxToPlayer();
    if (this.state === 'chase') {
      this.facePlayer();
      this.vx = damp(this.vx, sign(dx) * this.speed, 5, dt);
      this.runPhase += Math.abs(this.vx) * 0.02 * dt;
      if (Math.abs(dx) < 165 && this.atkCd <= 0 && this.game.player.alive) {
        this.state = 'windup'; this.t = 0; this.windupDur = 0.68;
        this.vx = 0;
      }
    } else if (this.state === 'windup') {
      if (this.t >= this.windupDur) {
        this.state = 'attack'; this.t = 0; this.hitPlayer = false;
        const ix = this.x + this.facing * 75;
        A.slam();
        this.game.shake(0.45);
        FX.flash(ix, this.y - 15, this.glowColor, 110, 0.2);
        FX.ring(ix, this.y - 8, this.glowColor, 150, 0.4, 6);
        FX.cracks(ix, this.y, this.glowColor, 6, 90);
        FX.smoke(ix, this.y, '#a87b4a', 5, 120);
        const p = this.game.player;
        if (dist(ix, this.y - 20, p.x, p.y - 50) < 135 && p.onGround) p.takeDamage(22, ix);
        this.game.destroyOrbs(ix, this.y - 20, 140);
      }
    } else if (this.state === 'attack') {
      if (this.t >= 0.25) { this.state = 'recover'; this.t = 0; this.atkCd = rand(1.6, 2.4); }
    } else if (this.state === 'recover') {
      if (this.t >= 0.85) { this.state = 'chase'; this.t = 0; }
    }
  }
  pose() {
    if (this.state === 'windup') {
      const k = clamp(this.t / this.windupDur, 0, 1);
      return this.monsterPose({ crouch: 0.15, lean: -0.15, armL: { a: -1.9 - k * 0.3, b: 0.3 }, armR: { a: -1.7 - k * 0.3, b: 0.35 }, headTilt: -0.2 });
    }
    if (this.state === 'attack') return this.monsterPose({ crouch: 0.5, lean: 0.75, armL: { a: 1.1, b: 0.15 }, armR: { a: 1.25, b: 0.1 }, headTilt: 0.5 });
    return this.monsterPose({ lean: 0.3 });
  }
  drawOpts(alpha) {
    const o = super.drawOpts(alpha);
    o.extras = (ctx, j, opts) => {
      clawExtras(this.glowColor)(ctx, j, opts);
      // shoulder spikes
      ctx.strokeStyle = opts.flash > 0 ? '#fff' : this.glowColor;
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const bx = lerp(j.neck.x, j.hip.x, 0.12 + i * 0.1), by = lerp(j.neck.y, j.hip.y, 0.12 + i * 0.1);
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.lineTo(bx - (j.facing || 1) * (12 + i * 3), by - 10 - i * 4);
        ctx.stroke();
      }
    };
    return o;
  }
}

// ── VILE: ranged acid spitter ────────────────────────────────────────────
export class Vile extends Enemy {
  constructor(game, x, tier) {
    super(game, x, tier);
    this.h = 88; this.s = spec(this.h); this.s.headR *= 1.4;
    this.color = '#3f7a3a'; this.glowColor = '#7dff6a'; this.eyeColor = '#52ff3d';
    this.maxHp = this.hp = 45 + tier * 6;
    this.speed = 175;
    this.width = 4.5;
    this.type = 'vile'; this.scoreValue = 180;
    this.telegraphColor = 'rgba(125,255,106,0.55)';
    this.atkCd = rand(1.0, 1.8);
  }
  act(dt) {
    const dx = this.dxToPlayer(), adx = Math.abs(dx);
    if (this.state === 'chase') {
      this.facePlayer();
      let want = 0;
      if (adx < 320) want = -sign(dx) * this.speed;
      else if (adx > 540) want = sign(dx) * this.speed;
      else want = Math.sin(this.animT * 1.3) * 60;
      this.vx = damp(this.vx, want, 6, dt);
      this.runPhase += Math.abs(this.vx) * 0.03 * dt;
      if (this.atkCd <= 0 && adx < 760 && this.game.player.alive) {
        this.state = 'windup'; this.t = 0; this.windupDur = 0.5;
      }
    } else if (this.state === 'windup') {
      this.vx = damp(this.vx, 0, 8, dt);
      const k = this.t / this.windupDur;
      FX.trailDot(this.x + this.facing * 12, this.y - this.h * 0.95, this.glowColor, 2 + k * 4, 0.15);
      if (this.t >= this.windupDur) {
        this.state = 'recover'; this.t = 0; this.atkCd = rand(2.0, 2.9);
        A.spit();
        const p = this.game.player;
        const tx = p.x + p.vx * 0.35;
        const flight = clamp(Math.abs(tx - this.x) / 480, 0.5, 1.1);
        const vx = (tx - this.x) / flight;
        const vy = -420 - flight * 120;
        this.game.spawnOrb(this.x + this.facing * 14, this.y - this.h * 0.95, vx, vy, 10, this.glowColor, 9);
      }
    } else if (this.state === 'recover') {
      if (this.t >= 0.45) { this.state = 'chase'; this.t = 0; }
    }
  }
  pose() {
    if (this.state === 'windup') return this.monsterPose({ lean: -0.1, headTilt: -0.55, crouch: 0.15 });
    return this.monsterPose({ headTilt: 0.25 });
  }
}

// ── SHADE: flying wraith diver ───────────────────────────────────────────
export class Shade extends Enemy {
  constructor(game, x, tier) {
    super(game, x, tier);
    this.h = 82; this.s = spec(this.h);
    this.color = '#5a3f8a'; this.glowColor = '#b46bff'; this.eyeColor = '#c98aff';
    this.maxHp = this.hp = 38 + tier * 5;
    this.speed = 240;
    this.fly = true;
    this.y = game.world.groundY - 200;
    this.width = 4.5;
    this.type = 'shade'; this.scoreValue = 200;
    this.side = chance(0.5) ? 1 : -1;
    this.telegraphColor = 'rgba(180,107,255,0.6)';
    this.atkCd = rand(1.4, 2.4);
    this.diveVX = 0; this.diveVY = 0;
  }
  act(dt) {
    const p = this.game.player;
    if (this.state === 'chase') {
      this.facePlayer();
      const tx = p.x + this.side * 170;
      const ty = p.y - 175 + Math.sin(this.animT * 2.2) * 26;
      this.vx = damp(this.vx, clamp((tx - this.x) * 2.4, -this.speed, this.speed), 4, dt);
      this.vy = damp(this.vy, clamp((ty - this.y) * 3, -260, 260), 4, dt);
      if (this.atkCd <= 0 && Math.abs(this.x - p.x) < 340 && p.alive) {
        this.state = 'windup'; this.t = 0; this.windupDur = 0.38;
      }
    } else if (this.state === 'windup') {
      this.vx = damp(this.vx, 0, 6, dt); this.vy = damp(this.vy, 0, 6, dt);
      if (this.t >= this.windupDur) {
        this.state = 'attack'; this.t = 0; this.hitPlayer = false;
        const a = Math.atan2((p.y - 50) - (this.y - this.h * 0.4), p.x - this.x);
        this.diveVX = Math.cos(a) * 880; this.diveVY = Math.sin(a) * 880;
        A.whoosh(1);
      }
    } else if (this.state === 'attack') {
      this.vx = this.diveVX; this.vy = this.diveVY;
      this.touchPlayer(42, 14);
      FX.trailDot(this.x, this.y - this.h * 0.4, this.glowColor, rand(2, 4), 0.3);
      if (this.t >= 0.42 || this.y > this.game.world.groundY - 40) {
        this.state = 'recover'; this.t = 0; this.atkCd = rand(1.8, 2.8);
        this.side *= -1;
      }
    } else if (this.state === 'recover') {
      this.vx = damp(this.vx, 0, 4, dt);
      this.vy = damp(this.vy, -220, 4, dt);
      if (this.t >= 0.7) { this.state = 'chase'; this.t = 0; }
    }
  }
  pose() {
    const t = this.animT;
    const base = {
      tail: { len: this.h * 0.5 },
      lean: this.state === 'attack' ? 0.9 : 0.15,
      armL: { a: Math.PI / 2 - 0.6 + Math.sin(t * 3) * 0.15, b: -0.5 },
      armR: { a: Math.PI / 2 - 0.9 + Math.cos(t * 3) * 0.15, b: -0.4 },
      swordAngle: null, headTilt: 0.2,
      crouch: 0, bob: Math.sin(t * 2.5) * 3,
    };
    if (this.state === 'windup') { base.lean = -0.2; base.headTilt = -0.3; }
    if (this.state === 'attack') { base.armL = { a: 0.3, b: -0.2 }; base.armR = { a: 0.1, b: -0.1 }; }
    return base;
  }
  drawOpts(alpha) {
    const o = super.drawOpts(alpha * 0.92);
    o.tailT = this.animT;
    return o;
  }
  render(ctx) {
    super.render(ctx);
    if (this.joints && this.state !== 'spawn') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, this.x, this.y - this.h * 0.3, this.h * 0.55, 'rgba(180,107,255,0.3)', 0.4);
      ctx.restore();
    }
  }
}

// ── GORE TITAN: boss ─────────────────────────────────────────────────────
export class GoreTitan extends Enemy {
  constructor(game, x, tier) {
    super(game, x, tier);
    this.bossTier = Math.max(1, Math.round(tier / 5));
    this.h = 235; this.s = spec(this.h); this.s.headR *= 0.66;
    this.color = '#7a2033'; this.glowColor = '#ff3b5c'; this.eyeColor = '#ff1e40';
    this.maxHp = this.hp = 850 + this.bossTier * 480;
    this.speed = 125 + this.bossTier * 8;
    this.superArmor = true; this.kbResist = 0.06;
    this.width = 12;
    this.type = 'titan'; this.scoreValue = 2000;
    this.isBoss = true;
    this.spawnDur = 1.5;
    this.telegraphColor = 'rgba(255,59,92,0.6)';
    this.phase2 = false;
    this.pattern = ['smash', 'charge', 'smash', 'summon'];
    this.patIdx = 0;
    this.chargeDir = 1;
    this.atkCd = 1.2;
    A.bossRoar();
    game.shake(0.6);
  }
  act(dt) {
    const p = this.game.player;
    if (!this.phase2 && this.hp < this.maxHp * 0.5) {
      this.phase2 = true;
      A.bossRoar();
      this.game.shake(0.7);
      FX.flash(this.x, this.y - this.h * 0.5, this.glowColor, 260, 0.5);
      FX.ring(this.x, this.y - this.h * 0.5, this.glowColor, 320, 0.6, 8);
      FX.text(this.x, this.y - this.h - 30, 'ENRAGED', '#ff3b5c', 30);
      this.pattern = ['smash', 'charge', 'barrage', 'smash', 'charge', 'summon'];
      this.patIdx = 0;
    }
    const spdK = this.phase2 ? 1.3 : 1;
    const windK = this.phase2 ? 0.72 : 1;
    const dx = this.dxToPlayer();

    if (this.state === 'chase') {
      this.facePlayer();
      this.vx = damp(this.vx, sign(dx) * this.speed * spdK, 4, dt);
      this.runPhase += Math.abs(this.vx) * 0.014 * dt;
      if (this.atkCd <= 0 && p.alive) {
        const move = this.pattern[this.patIdx % this.pattern.length];
        this.patIdx++;
        this.move = move;
        this.state = 'windup'; this.t = 0;
        this.windupDur = (move === 'charge' ? 0.75 : move === 'summon' ? 0.9 : move === 'barrage' ? 0.7 : 0.8) * windK;
        this.vx = 0;
        if (move === 'summon' || move === 'barrage') A.bossRoar();
      }
    } else if (this.state === 'windup') {
      if (this.t >= this.windupDur) {
        this.state = 'attack'; this.t = 0; this.hitPlayer = false;
        this.execMove();
      }
    } else if (this.state === 'attack') {
      if (this.move === 'charge') {
        this.vx = this.chargeDir * 950 * spdK;
        this.touchPlayer(95, 30);
        FX.trailDot(this.x - this.chargeDir * rand(20, 60), this.y - rand(20, 160), this.glowColor, rand(3, 6), 0.25);
        this.game.shake(0.12);
        const hitWall = this.x <= 60 || this.x >= this.game.world.arenaW - 60;
        if (hitWall || this.t >= 1.5) {
          if (hitWall) {
            this.game.shake(0.8); A.slam();
            FX.flash(this.x, this.y - 60, this.glowColor, 180, 0.3);
            FX.cracks(this.x, this.y, this.glowColor, 8, 130);
            FX.smoke(this.x, this.y - 40, '#a86a7a', 8, 170);
          }
          this.state = 'recover'; this.t = 0;
          this.recoverDur = hitWall ? 1.5 : 0.8;
          this.vx = 0;
        }
      } else if (this.t >= 0.3) {
        this.state = 'recover'; this.t = 0;
        this.recoverDur = (this.move === 'summon' ? 1.0 : 0.9) / spdK;
      }
    } else if (this.state === 'recover') {
      if (this.t >= (this.recoverDur || 0.9)) {
        this.state = 'chase'; this.t = 0;
        this.atkCd = rand(0.7, 1.4) / spdK;
      }
    }
  }
  execMove() {
    const g = this.game, p = g.player;
    if (this.move === 'smash') {
      const ix = this.x + this.facing * 120;
      A.slam(); g.shake(0.7); g.hitstop(0.05);
      FX.flash(ix, this.y - 20, this.glowColor, 170, 0.25);
      FX.ring(ix, this.y - 10, this.glowColor, 220, 0.5, 8);
      FX.cracks(ix, this.y, this.glowColor, 8, 140);
      FX.smoke(ix, this.y, '#a86a7a', 7, 150);
      if (dist(ix, this.y - 30, p.x, p.y - 50) < 185 && p.onGround) p.takeDamage(26, ix);
      g.spawnShockwave(ix, 1); g.spawnShockwave(ix, -1);
      g.destroyOrbs(ix, this.y - 30, 190);
    } else if (this.move === 'charge') {
      this.chargeDir = sign(this.dxToPlayer()) || 1;
      this.facing = this.chargeDir;
      A.dash(); A.bossRoar();
    } else if (this.move === 'summon') {
      FX.ring(this.x, this.y - this.h * 0.5, this.glowColor, 260, 0.6, 6);
      const n = this.phase2 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const sx = clamp(this.x + rand(-320, 320), 60, g.world.arenaW - 60);
        g.spawnEnemy(Ripper, sx, this.tier);
      }
    } else if (this.move === 'barrage') {
      A.spit();
      const cx = this.x, cy = this.y - this.h * 0.8;
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i - 4.5) * 0.22;
        g.spawnOrb(cx, cy, Math.cos(a) * rand(380, 520), Math.sin(a) * rand(420, 560), 12, '#ff5c8a', 10);
      }
    }
  }
  pose() {
    if (this.state === 'windup') {
      const k = clamp(this.t / this.windupDur, 0, 1);
      if (this.move === 'charge') return this.monsterPose({ lean: 0.55 + k * 0.2, crouch: 0.4, headTilt: 0.3 });
      if (this.move === 'smash') return this.monsterPose({ lean: -0.2, armL: { a: -2.0 - k * 0.3, b: 0.3 }, armR: { a: -1.8 - k * 0.3, b: 0.3 }, headTilt: -0.3 });
      return this.monsterPose({ lean: -0.25, armL: { a: -2.4, b: -0.3 }, armR: { a: -2.2, b: -0.3 }, headTilt: -0.5, crouch: 0.1 });
    }
    if (this.state === 'attack') {
      if (this.move === 'charge') return this.monsterPose({ lean: 0.95, crouch: 0.3, legL: { a: Math.PI / 2 - 1.0, b: 1.1 }, legR: { a: Math.PI / 2 + 0.7, b: 0.6 } });
      if (this.move === 'smash') return this.monsterPose({ lean: 0.85, crouch: 0.55, armL: { a: 1.15, b: 0.1 }, armR: { a: 1.3, b: 0.1 }, headTilt: 0.6 });
      return this.monsterPose({ lean: -0.15, armL: { a: -2.5, b: -0.4 }, armR: { a: -2.3, b: -0.4 }, headTilt: -0.6 });
    }
    return this.monsterPose({ lean: 0.28 });
  }
  drawOpts(alpha) {
    const o = super.drawOpts(alpha);
    o.eyeGlow = this.phase2 ? 1.6 : 1.1;
    o.extras = (ctx, j, opts) => {
      clawExtras(this.glowColor)(ctx, j, opts);
      const f = j.facing || 1;
      ctx.strokeStyle = opts.flash > 0 ? '#fff' : this.glowColor;
      ctx.lineCap = 'round';
      // horns
      ctx.lineWidth = 5;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(j.head.x + s * j.headR * 0.5, j.head.y - j.headR * 0.6);
        ctx.quadraticCurveTo(j.head.x + s * j.headR * 1.6, j.head.y - j.headR * 1.7, j.head.x + s * j.headR * 1.1 + f * 6, j.head.y - j.headR * 2.4);
        ctx.stroke();
      }
      // back spikes
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const bx = lerp(j.neck.x, j.hip.x, 0.1 + i * 0.16), by = lerp(j.neck.y, j.hip.y, 0.1 + i * 0.16);
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.lineTo(bx - f * (22 + i * 5), by - 14 - i * 5);
        ctx.stroke();
      }
      // chest core
      ctx.globalCompositeOperation = 'lighter';
      const cx = lerp(j.neck.x, j.hip.x, 0.35), cy = lerp(j.neck.y, j.hip.y, 0.35);
      const pulse = 0.7 + 0.3 * Math.sin(this.animT * (this.phase2 ? 9 : 4));
      drawGlow(ctx, cx, cy, 26 * pulse, this.phase2 ? '#ff1e40' : '#ff5c8a', 0.9);
      ctx.globalCompositeOperation = 'source-over';
    };
    return o;
  }
  render(ctx) {
    super.render(ctx);
    if (this.phase2 && this.joints && this.state !== 'spawn') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, this.x, this.y - this.h * 0.45, this.h * 0.7, 'rgba(255,30,64,0.35)', 0.3 + 0.15 * Math.sin(this.animT * 6));
      ctx.restore();
    }
  }
}

export const ENEMY_TYPES = { ripper: Ripper, crusher: Crusher, vile: Vile, shade: Shade, titan: GoreTitan };
