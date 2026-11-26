// ── Visual FX: particles, slash crescents, trails, shockwaves, numbers ──
import { TAU, clamp, lerp, rand, randInt, pick, damp, easeOutCubic, easeOutQuint, easeOutBack, Pool, angleTo } from './util.js';

// pre-rendered radial glow sprites, cached per color
const glowCache = new Map();
export function glowSprite(color) {
  let c = glowCache.get(color);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, color);
  grad.addColorStop(0.25, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  glowCache.set(color, c);
  return c;
}
export function drawGlow(ctx, x, y, r, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

const particles = new Pool(() => ({}), 900);
const slashes = new Pool(() => ({}), 48);
const rings = new Pool(() => ({}), 28);
const numbers = new Pool(() => ({}), 70);
const ghosts = new Pool(() => ({}), 90);
const decals = new Pool(() => ({}), 26);
const texts = new Pool(() => ({}), 12);
const lines = new Pool(() => ({}), 80);

export const FX = {
  // ── spawners ──────────────────────────────────────────────
  spark(x, y, color, n = 10, speed = 520, dir = null, spread = TAU) {
    for (let i = 0; i < n; i++) {
      const p = particles.get(); if (!p) return;
      const a = dir === null ? rand(TAU) : dir + rand(-spread / 2, spread / 2);
      const s = speed * rand(0.35, 1.15);
      Object.assign(p, { kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rand(0, 120),
        life: rand(0.18, 0.42), t: 0, color, size: rand(1.5, 3.2), grav: 1400, drag: 3.2 });
    }
  },
  ember(x, y, color, n = 6, speed = 160) {
    for (let i = 0; i < n; i++) {
      const p = particles.get(); if (!p) return;
      const a = rand(TAU), s = speed * rand(0.2, 1);
      Object.assign(p, { kind: 'ember', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rand(30, 150),
        life: rand(0.4, 1.1), t: 0, color, size: rand(2, 5), grav: -60, drag: 1.6 });
    }
  },
  shards(x, y, color, n = 16, speed = 460) {
    for (let i = 0; i < n; i++) {
      const p = particles.get(); if (!p) return;
      const a = rand(TAU), s = speed * rand(0.3, 1.2);
      Object.assign(p, { kind: 'shard', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rand(120, 380),
        life: rand(0.5, 1.05), t: 0, color, size: rand(3, 8), rot: rand(TAU), vr: rand(-9, 9), grav: 1900, drag: 0.8 });
    }
  },
  smoke(x, y, color, n = 5, speed = 90) {
    for (let i = 0; i < n; i++) {
      const p = particles.get(); if (!p) return;
      const a = rand(TAU), s = speed * rand(0.2, 1);
      Object.assign(p, { kind: 'smoke', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - rand(20, 80),
        life: rand(0.5, 1.2), t: 0, color, size: rand(10, 22), grav: -140, drag: 2 });
    }
  },
  flash(x, y, color, r = 90, life = 0.22) {
    const p = particles.get(); if (!p) return;
    Object.assign(p, { kind: 'flash', x, y, vx: 0, vy: 0, life, t: 0, color, size: r, grav: 0, drag: 0 });
  },
  trailDot(x, y, color, size = 4, life = 0.3) {
    const p = particles.get(); if (!p) return;
    Object.assign(p, { kind: 'ember', x, y, vx: rand(-20, 20), vy: rand(-30, 10), life, t: 0, color, size, grav: 0, drag: 1 });
  },
  line(x1, y1, x2, y2, color, width = 2, life = 0.14) {
    const l = lines.get(); if (!l) return;
    Object.assign(l, { x1, y1, x2, y2, color, width, life, t: 0 });
  },
  // anime-style crescent slash: a tapered additive arc ribbon
  slash(x, y, r, a0, a1, color, opts = {}) {
    const s = slashes.get(); if (!s) return;
    Object.assign(s, {
      x, y, r, a0, a1, color,
      edge: opts.edge || '#ffffff',
      thick: opts.thick ?? 0.16,
      life: opts.life ?? 0.22, t: 0,
      spin: opts.spin ?? 0, grow: opts.grow ?? 1.14,
      dir: a1 >= a0 ? 1 : -1,
    });
  },
  implode(x, y, color, n = 24, r = 220, life = 0.4) {
    for (let i = 0; i < n; i++) {
      const p = particles.get(); if (!p) return;
      const a = rand(TAU), d = r * rand(0.55, 1);
      Object.assign(p, {
        kind: 'spark', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
        vx: -Math.cos(a) * d * 2.6, vy: -Math.sin(a) * d * 2.6,
        life: life * rand(0.7, 1.15), t: 0, color, size: rand(1.6, 3.4), grav: 0, drag: 0.6,
      });
    }
  },
  ring(x, y, color, maxR = 90, life = 0.35, width = 4) {
    const r = rings.get(); if (!r) return;
    Object.assign(r, { x, y, color, maxR, life, width, t: 0 });
  },
  number(x, y, val, opts = {}) {
    const n = numbers.get(); if (!n) return;
    Object.assign(n, {
      x: x + rand(-8, 8), y, val: typeof val === 'number' ? Math.round(val) : val,
      color: opts.color || '#ffe9a8', size: opts.size || 20, crit: !!opts.crit,
      life: opts.life ?? (opts.crit ? 0.95 : 0.75), t: 0,
      vx: rand(-40, 40), vy: opts.crit ? -230 : -170,
    });
  },
  text(x, y, str, color = '#fff', size = 20, life = 1.1) {
    const t = texts.get(); if (!t) return;
    Object.assign(t, { x, y, str, color, size, life, t: 0 });
  },
  ghost(snap) {
    const g = ghosts.get(); if (!g) return;
    Object.assign(g, {
      joints: snap.joints, color: snap.color || '#8ef6ff', width: snap.width || 4,
      life: snap.life ?? 0.3, t: 0,
    });
  },
  cracks(x, y, color = '#ffb84d', n = 7, len = 110) {
    const d = decals.get(); if (!d) return;
    const lines = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.25, 0.25);
      const pts = [{ x: 0, y: 0 }];
      let cx = 0, cy = 0;
      const steps = 3;
      for (let k = 1; k <= steps; k++) {
        cx += Math.cos(a + rand(-0.3, 0.3)) * (len / steps);
        cy += Math.sin(a + rand(-0.3, 0.3)) * (len / steps) * 0.45;
        pts.push({ x: cx, y: cy });
      }
      lines.push(pts);
    }
    Object.assign(d, { x, y, color, lines, life: 2.4, t: 0 });
  },
  hitBurst(x, y, color, big = false) {
    const n = big ? 16 : 9;
    FX.flash(x, y, color, big ? 62 : 34, big ? 0.16 : 0.1);
    this.spark(x, y, '#ffffff', Math.ceil(n * 0.6), big ? 900 : 560);
    this.spark(x, y, color, n, big ? 700 : 460);
    this.shards(x, y, color, big ? 6 : 3, big ? 520 : 340);
    // radial speed lines
    for (let i = 0; i < (big ? 7 : 4); i++) {
      const a = rand(TAU);
      const len = rand(big ? 40 : 20, big ? 110 : 60);
      this.line(x + Math.cos(a) * 8, y + Math.sin(a) * 8,
        x + Math.cos(a) * len, y + Math.sin(a) * len, '#ffffff', big ? 3 : 2,
        big ? 0.16 : 0.11);
    }
    this.ring(x, y, color, big ? 90 : 56, big ? 0.3 : 0.2, big ? 5 : 3);
  },

  // ── update / render ───────────────────────────────────────
  update(dt) {
    particles.forEach(p => {
      p.t += dt;
      if (p.t >= p.life) { particles.release(p); return; }
      p.vy += (p.grav || 0) * dt;
      if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'shard') p.rot += p.vr * dt;
    });
    slashes.forEach(s => { s.t += dt; if (s.t >= s.life) slashes.release(s); });
    lines.forEach(l => { l.t += dt; if (l.t >= l.life) lines.release(l); });
    rings.forEach(r => { r.t += dt; if (r.t >= r.life) rings.release(r); });
    numbers.forEach(n => {
      n.t += dt; if (n.t >= n.life) { numbers.release(n); return; }
      n.y += n.vy * dt; n.vy = damp(n.vy, -30, 4, dt);
    });
    ghosts.forEach(g => { g.t += dt; if (g.t >= g.life) ghosts.release(g); });
    decals.forEach(d => { d.t += dt; if (d.t >= d.life) decals.release(d); });
    texts.forEach(t => { t.t += dt; if (t.t >= t.life) texts.release(t); });
  },

  renderDecals(ctx) {
    decals.forEach(d => {
      const k = 1 - d.t / d.life;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.globalAlpha = 0.7 * k;
      ctx.strokeStyle = d.color; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (const pts of d.lines) {
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      ctx.restore();
    });
  },

  render(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // afterimage ghosts (skeleton snapshots)
    ghosts.forEach(g => {
      const k = 1 - g.t / g.life;
      ctx.save();
      ctx.globalAlpha = 0.35 * k;
      ctx.strokeStyle = g.color; ctx.lineWidth = g.width ?? 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      drawSkeletonLines(ctx, g.joints);
      ctx.restore();
    });

    // speed lines
    lines.forEach(l => {
      const fade = 1 - l.t / l.life;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade;
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width * fade;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
      ctx.restore();
    });

    // slash crescents — tapered additive ribbons
    slashes.forEach(s => {
      const k = s.t / s.life;
      const fade = (1 - k) * (1 - k * 0.35);
      const r = s.r * lerp(1, s.grow, easeOutQuint(k));
      const rot = s.spin * k;
      const a0 = s.a0 + rot, a1 = s.a1 + rot;
      const N = 26;
      const span = a1 - a0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // wide soft glow behind the blade path
      const midA = a0 + span * 0.5;
      drawGlow(ctx, s.x + Math.cos(midA) * r, s.y + Math.sin(midA) * r, Math.max(18, r * s.thick * 2.4), s.color, fade * 0.4);
      // ribbon: thick in the middle, needle points at both ends
      const outer = [], inner = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const a = a0 + span * u;
        const wAmt = Math.pow(Math.sin(Math.PI * u), 0.55) * Math.min(s.thick * r * 1.7, r * 0.22) * (1 - k * 0.5);
        const ca = Math.cos(a), sa = Math.sin(a);
        outer.push([s.x + ca * (r + wAmt), s.y + sa * (r + wAmt)]);
        inner.push([s.x + ca * (r - wAmt), s.y + sa * (r - wAmt)]);
      }
      const grad = ctx.createLinearGradient(s.x + Math.cos(a0) * r, s.y + Math.sin(a0) * r,
        s.x + Math.cos(a1) * r, s.y + Math.sin(a1) * r);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.16, s.color);
      grad.addColorStop(0.34, s.color);
      grad.addColorStop(0.52, '#ffffff');
      grad.addColorStop(0.70, s.color);
      grad.addColorStop(0.86, s.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(outer[0][0], outer[0][1]);
      for (let i = 1; i <= N; i++) ctx.lineTo(outer[i][0], outer[i][1]);
      for (let i = N; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
      ctx.closePath();
      ctx.fill();
      // white-hot leading edge
      ctx.globalAlpha = Math.min(1, fade * 1.5);
      ctx.strokeStyle = s.edge;
      ctx.lineWidth = Math.max(0.8, 2.2 * (1 - k)) * (0.5 + s.thick);
      ctx.beginPath();
      const lead = s.dir > 0 ? a1 : a0;
      const back = s.dir > 0 ? a1 - span * 0.55 : a0 - span * 0.55;
      ctx.arc(s.x, s.y, r, Math.min(lead, back), Math.max(lead, back));
      ctx.stroke();
      ctx.restore();
    });

    // shockwave rings — white-hot core with a coloured bloom
    rings.forEach(r => {
      const k = r.t / r.life;
      const rad = r.maxR * easeOutQuint(k);
      const fade = 1 - k;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, r.x, r.y, rad * 1.15 + 8, r.color, fade * 0.22);
      ctx.globalAlpha = fade * 0.95;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.8, r.width * fade * 0.55);
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TAU); ctx.stroke();
      ctx.globalAlpha = fade * 0.7;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.width * fade * 1.5);
      ctx.beginPath(); ctx.arc(r.x, r.y, rad * 1.01, 0, TAU); ctx.stroke();
      // arc-ticks for a stylised energy ring
      ctx.globalAlpha = fade * 0.5;
      ctx.lineWidth = Math.max(1, r.width * fade);
      const ticks = 12;
      for (let i = 0; i < ticks; i++) {
        const a = (i / ticks) * TAU + k * 1.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, rad * 1.06, a, a + 0.12);
        ctx.stroke();
      }
      ctx.restore();
    });

    // particles
    particles.forEach(p => {
      const k = p.t / p.life, fade = 1 - k;
      if (p.kind === 'spark') {
        ctx.globalAlpha = fade;
        ctx.strokeStyle = p.color; ctx.lineWidth = p.size * fade + 0.5; ctx.lineCap = 'round';
        const lx = p.vx * 0.03, ly = p.vy * 0.03;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - lx, p.y - ly); ctx.stroke();
      } else if (p.kind === 'ember') {
        drawGlow(ctx, p.x, p.y, p.size * (1 + k) * 3, p.color, fade * 0.85);
      } else if (p.kind === 'flash') {
        const k = p.t / p.life;
        const rr = p.size * (0.5 + easeOutQuint(k) * 0.9);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, p.x, p.y, rr, p.color, (1 - k) * 0.75);
        drawGlow(ctx, p.x, p.y, rr * 0.5, '#ffffff', (1 - k) * 0.55);
        ctx.restore();
      } else if (p.kind === 'smoke') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = fade * 0.16;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.7 + k), 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
      } else if (p.kind === 'shard') {
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.moveTo(p.size, 0); ctx.lineTo(-p.size * 0.6, p.size * 0.5); ctx.lineTo(-p.size * 0.4, -p.size * 0.6);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    // damage numbers (normal blend, readable)
    numbers.forEach(n => {
      const k = n.t / n.life;
      const pop = k < 0.18 ? easeOutBack(k / 0.18) : 1;
      const fade = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.scale(pop, pop);
      ctx.globalAlpha = fade;
      ctx.font = `900 ${n.crit ? n.size * 1.5 : n.size}px Orbitron, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(n.val, 0, 0);
      ctx.fillStyle = n.color;
      ctx.fillText(n.val, 0, 0);
      ctx.restore();
    });

    // floating world texts
    texts.forEach(t => {
      const k = t.t / t.life;
      const pop = k < 0.2 ? easeOutBack(k / 0.2) : 1;
      ctx.save();
      ctx.translate(t.x, t.y - k * 40);
      ctx.scale(pop, pop);
      ctx.globalAlpha = 1 - k * k;
      ctx.font = `900 ${t.size}px Orbitron, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(t.str, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, 0, 0);
      ctx.restore();
    });
  },

  clear() {
    [particles, slashes, rings, numbers, ghosts, decals, texts, lines].forEach(p => p.forEach(o => p.release(o)));
  }
};

function chance2() { return Math.random() < 0.5; }

// draw a skeleton from a joints snapshot (used by afterimages)
export function drawSkeletonLines(ctx, j) {
  ctx.beginPath();
  ctx.moveTo(j.hip.x, j.hip.y); ctx.lineTo(j.neck.x, j.neck.y);
  ctx.moveTo(j.neck.x, j.neck.y); ctx.lineTo(j.elbowL.x, j.elbowL.y); ctx.lineTo(j.handL.x, j.handL.y);
  ctx.moveTo(j.neck.x, j.neck.y); ctx.lineTo(j.elbowR.x, j.elbowR.y); ctx.lineTo(j.handR.x, j.handR.y);
  ctx.moveTo(j.hip.x, j.hip.y); ctx.lineTo(j.kneeL.x, j.kneeL.y); ctx.lineTo(j.footL.x, j.footL.y);
  ctx.moveTo(j.hip.x, j.hip.y); ctx.lineTo(j.kneeR.x, j.kneeR.y); ctx.lineTo(j.footR.x, j.footR.y);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(j.head.x, j.head.y, j.headR, 0, TAU); ctx.stroke();
  if (j.sword) {
    ctx.beginPath(); ctx.moveTo(j.sword.x1, j.sword.y1); ctx.lineTo(j.sword.x2, j.sword.y2); ctx.stroke();
  }
}
