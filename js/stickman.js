// ── Procedural stickman skeleton: poses → joints → neon renderer ────────
import { TAU, lerp, clamp, rand } from './util.js';
import { drawGlow } from './fx.js';

// proportions for a stickman of height h (origin at feet, +x = facing dir)
export function spec(h) {
  return {
    h,
    headR: h * 0.115,
    torso: h * 0.32,
    hipY: -h * 0.46,
    upperArm: h * 0.175,
    foreArm: h * 0.175,
    thigh: h * 0.235,
    shin: h * 0.235,
    swordLen: h * 0.78,
  };
}

const P = (x, y) => ({ x, y });

// params: crouch 0..1, lean rad (+forward), bob px, legs [{a,b}x2] or 'tail',
// arms [{a,b}x2], swordAngle (local rad) or null
export function computePose(s, p) {
  const crouch = p.crouch || 0, lean = p.lean || 0, bob = p.bob || 0;
  const hip = P(Math.sin(lean) * 4, s.hipY + crouch * s.h * 0.13 + bob);
  const neck = P(hip.x + Math.sin(lean) * s.torso, hip.y - Math.cos(lean) * s.torso);
  const head = P(neck.x + Math.sin(lean + (p.headTilt || 0)) * (s.headR + 3), neck.y - Math.cos(lean + (p.headTilt || 0)) * (s.headR + 3));
  const shoulder = P(lerp(neck.x, hip.x, 0.05), lerp(neck.y, hip.y, 0.05));

  const arm = (a) => {
    const elbow = P(shoulder.x + Math.cos(a.a) * s.upperArm, shoulder.y + Math.sin(a.a) * s.upperArm);
    const hand = P(elbow.x + Math.cos(a.a + a.b) * s.foreArm, elbow.y + Math.sin(a.a + a.b) * s.foreArm);
    return { elbow, hand };
  };
  const leg = (l) => {
    const knee = P(hip.x + Math.cos(l.a) * s.thigh, hip.y + Math.sin(l.a) * s.thigh);
    const foot = P(knee.x + Math.cos(l.a + l.b) * s.shin, knee.y + Math.sin(l.a + l.b) * s.shin);
    return { knee, foot };
  };

  const aL = arm(p.armL || { a: Math.PI / 2 + 0.12, b: 0.15 });
  const aR = arm(p.armR || { a: Math.PI / 2 - 0.2, b: 0.3 });
  const lL = leg(p.legL || { a: Math.PI / 2 - 0.1, b: 0.08 });
  const lR = leg(p.legR || { a: Math.PI / 2 + 0.12, b: 0.1 });

  const j = {
    hip, neck, head, headR: s.headR,
    elbowL: aL.elbow, handL: aL.hand,
    elbowR: aR.elbow, handR: aR.hand,
    kneeL: lL.knee, footL: lL.foot,
    kneeR: lR.knee, footR: lR.foot,
    tail: p.tail || null, sword: null,
  };
  if (p.swordAngle !== undefined && p.swordAngle !== null) {
    const a = p.swordAngle;
    j.sword = {
      x1: aR.hand.x, y1: aR.hand.y,
      x2: aR.hand.x + Math.cos(a) * s.swordLen, y2: aR.hand.y + Math.sin(a) * s.swordLen,
      angle: a, len: s.swordLen,
    };
  }
  return j;
}

// transform local joints into world space
export function toWorld(j, x, y, facing) {
  const out = {};
  for (const k of ['hip', 'neck', 'head', 'elbowL', 'handL', 'elbowR', 'handR', 'kneeL', 'footL', 'kneeR', 'footR']) {
    out[k] = { x: x + j[k].x * facing, y: y + j[k].y };
  }
  out.headR = j.headR;
  out.tail = j.tail ? { ...j.tail } : null;
  if (j.sword) {
    out.sword = {
      x1: x + j.sword.x1 * facing, y1: y + j.sword.y1,
      x2: x + j.sword.x2 * facing, y2: y + j.sword.y2,
      angle: facing === 1 ? j.sword.angle : Math.PI - j.sword.angle,
      len: j.sword.len,
    };
  }
  out.facing = facing; out.x = x; out.y = y;
  return out;
}

// mirror a local arc into world angles (returns ordered a0<a1)
export function mirrorArc(a0, a1, facing) {
  if (facing === 1) return [Math.min(a0, a1), Math.max(a0, a1)];
  const m0 = Math.PI - a0, m1 = Math.PI - a1;
  return [Math.min(m0, m1), Math.max(m0, m1)];
}

// ── pose presets ─────────────────────────────────────────────────────────
// angles: 0 = forward, PI/2 = down, -PI/2 = up (all in facing space)
export function idlePose(s, t, ready = true) {
  const br = Math.sin(t * 2.0);
  return {
    crouch: 0.12 + br * 0.02, lean: 0.10, bob: br * 1.6,
    // bladed stance: front leg forward, back leg planted wide
    legL: { a: Math.PI / 2 - 0.42, b: 0.30 },
    legR: { a: Math.PI / 2 + 0.34, b: 0.24 },
    armL: { a: Math.PI / 2 + 0.55 + br * 0.03, b: 0.55 },
    armR: ready ? { a: 0.78 + br * 0.02, b: 0.62 } : { a: Math.PI / 2 + 0.1, b: 0.2 },
    swordAngle: ready ? 0.12 + br * 0.02 : null,
    headTilt: -0.04,
  };
}

export function runPose(s, phase, speedK = 1) {
  const swing = 0.78 * speedK;
  const bendL = 0.22 + Math.max(0, Math.sin(phase + 1.3)) * 1.25;
  const bendR = 0.22 + Math.max(0, Math.sin(phase + Math.PI + 1.3)) * 1.25;
  return {
    lean: 0.40 * speedK, crouch: 0.14, bob: -Math.abs(Math.cos(phase)) * s.h * 0.04,
    legL: { a: Math.PI / 2 - Math.sin(phase) * swing, b: bendL },
    legR: { a: Math.PI / 2 - Math.sin(phase + Math.PI) * swing, b: bendR },
    // ninja arms: one trailing, one guarding the blade
    armL: { a: Math.PI / 2 + 1.05 + Math.sin(phase) * 0.22, b: -0.55 },
    armR: { a: 0.85 - Math.sin(phase) * 0.18, b: 0.7 },
    swordAngle: 0.5 + Math.sin(phase) * 0.09,
    headTilt: -0.2,
  };
}

export function airPose(s, vy) {
  const rising = vy < 0;
  return {
    lean: 0.2, crouch: 0,
    legL: { a: Math.PI / 2 - (rising ? 1.0 : 0.4), b: rising ? 1.7 : 0.8 },
    legR: { a: Math.PI / 2 + (rising ? 0.3 : 0.6), b: rising ? 1.1 : 0.45 },
    armL: { a: Math.PI / 2 + (rising ? 1.4 : 1.7), b: -0.45 },
    armR: { a: 0.3, b: 0.5 },
    swordAngle: rising ? -0.7 : 0.9,
    headTilt: rising ? -0.25 : 0.1,
  };
}

// ── renderer ─────────────────────────────────────────────────────────────
// j: world joints. opts: { color, glow, width, eyes, eyeColor, swordColor,
//   alpha, extras(ctx,j,opts), tailT, flash (0..1 white hit flash) }
export function drawStickman(ctx, j, o) {
  const w = o.width || 5;
  const body = o.flash > 0 ? '#ffffff' : (o.color || '#e8f4ff');
  const glow = o.flash > 0 ? '#ffffff' : (o.glow || o.color || '#59d8ff');
  const alpha = o.alpha ?? 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // dark backing so the bright line art reads against the sky
  if (o.backing !== false) {
    ctx.strokeStyle = 'rgba(2,3,10,0.85)';
    ctx.lineWidth = w * 2.0;
    skeletonPath(ctx, j);
    ctx.stroke();
  }

  // soft neon bloom around the limbs
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = glow;
  ctx.globalAlpha = alpha * (o.rimAlpha ?? 0.2);
  ctx.lineWidth = w * 2.6;
  skeletonPath(ctx, j);
  ctx.stroke();

  // halo behind the head (never a ring around it)
  drawGlow(ctx, j.head.x - (j.facing || 1) * j.headR * 0.1, j.head.y, j.headR * (o.headHalo ?? 1.9), glow, alpha * 0.22);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;

  // tail (wraiths) instead of legs
  if (j.tail) {
    const t = o.tailT || 0;
    ctx.strokeStyle = body; ctx.lineWidth = w * 0.85;
    for (let s2 = -1; s2 <= 1; s2++) {
      ctx.beginPath();
      ctx.moveTo(j.hip.x + s2 * 4, j.hip.y);
      const len = j.tail.len;
      for (let i = 1; i <= 5; i++) {
        const k = i / 5;
        ctx.lineTo(
          j.hip.x + s2 * (4 + k * 9) + Math.sin(t * 5 + k * 4 + s2 * 2) * 7 * k,
          j.hip.y + k * len
        );
      }
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = body; ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(j.hip.x, j.hip.y); ctx.lineTo(j.kneeL.x, j.kneeL.y); ctx.lineTo(j.footL.x, j.footL.y);
    ctx.moveTo(j.hip.x, j.hip.y); ctx.lineTo(j.kneeR.x, j.kneeR.y); ctx.lineTo(j.footR.x, j.footR.y);
    ctx.stroke();
    // feet marks
    ctx.lineWidth = w * 0.8;
    ctx.beginPath();
    ctx.moveTo(j.footL.x - 4, j.footL.y); ctx.lineTo(j.footL.x + 6, j.footL.y);
    ctx.moveTo(j.footR.x - 4, j.footR.y); ctx.lineTo(j.footR.x + 6, j.footR.y);
    ctx.stroke();
  }

  // torso plate (subtle, just breaks up the stick silhouette)
  const f0 = j.facing || 1;
  const midX = lerp(j.neck.x, j.hip.x, 0.42), midY = lerp(j.neck.y, j.hip.y, 0.42);
  ctx.strokeStyle = o.accent || glow;
  ctx.globalAlpha = alpha * 0.5;
  ctx.lineWidth = Math.max(1.2, w * 0.35);
  ctx.beginPath();
  ctx.moveTo(j.neck.x + f0 * j.headR * 0.55, j.neck.y + 2);
  ctx.lineTo(midX + f0 * j.headR * 0.35, midY);
  ctx.stroke();
  // belt
  ctx.beginPath();
  ctx.moveTo(j.hip.x - j.headR * 0.7, j.hip.y - 1);
  ctx.lineTo(j.hip.x + j.headR * 0.7, j.hip.y - 1);
  ctx.stroke();
  ctx.globalAlpha = alpha;

  // torso + arms
  ctx.strokeStyle = body; ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(j.hip.x, j.hip.y); ctx.lineTo(j.neck.x, j.neck.y);
  ctx.moveTo(j.neck.x, j.neck.y); ctx.lineTo(j.elbowL.x, j.elbowL.y); ctx.lineTo(j.handL.x, j.handL.y);
  ctx.moveTo(j.neck.x, j.neck.y); ctx.lineTo(j.elbowR.x, j.elbowR.y); ctx.lineTo(j.handR.x, j.handR.y);
  ctx.stroke();

  // head crest / fin sweeping back
  if (o.crest) {
    const f = j.facing || 1;
    ctx.fillStyle = o.crestColor || o.accent || glow;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * 0.85;
    ctx.beginPath();
    // swept blade-fin, tip angled up and back
    ctx.moveTo(j.head.x + f * j.headR * 0.3, j.head.y - j.headR * 0.85);
    ctx.quadraticCurveTo(
      j.head.x - f * j.headR * 1.1, j.head.y - j.headR * 2.05,
      j.head.x - f * j.headR * 2.15, j.head.y - j.headR * 2.05);
    ctx.quadraticCurveTo(
      j.head.x - f * j.headR * 1.15, j.head.y - j.headR * 1.25,
      j.head.x - f * j.headR * 0.45, j.head.y - j.headR * 0.35);
    ctx.closePath(); ctx.fill();
    drawGlow(ctx, j.head.x - f * j.headR * 2.0, j.head.y - j.headR * 2.0, j.headR * 0.5, o.crestColor || o.accent || glow, 0.8 * alpha);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
  }

  // head: dark shell with a bright rim so the visor reads
  ctx.fillStyle = o.headFill || (o.headDark ?? '#0a1020');
  ctx.beginPath(); ctx.arc(j.head.x, j.head.y, j.headR, 0, TAU); ctx.fill();
  if (o.jaw) {
    const f = j.facing || 1;
    ctx.beginPath();
    ctx.moveTo(j.head.x - j.headR * 0.5, j.head.y + j.headR * 0.35);
    ctx.lineTo(j.head.x + f * j.headR * 1.45, j.head.y + j.headR * 0.55);
    ctx.lineTo(j.head.x + f * j.headR * 0.9, j.head.y + j.headR * 1.05);
    ctx.lineTo(j.head.x - j.headR * 0.35, j.head.y + j.headR * 1.0);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = glow; ctx.globalAlpha = alpha * 0.55;
  ctx.lineWidth = Math.max(1.1, w * 0.3);
  ctx.beginPath(); ctx.arc(j.head.x, j.head.y, j.headR, 0, TAU); ctx.stroke();
  ctx.globalAlpha = alpha;

  // eyes / visor
  if (o.visor) {
    const f = j.facing || 1;
    const ec = o.eyeColor || '#61f4ff';
    ctx.globalCompositeOperation = 'lighter';
    // slim visor slit with a hot tip
    ctx.strokeStyle = ec;
    ctx.lineWidth = Math.max(2, (o.width || 5) * 0.45);
    ctx.beginPath();
    ctx.moveTo(j.head.x + f * j.headR * 0.12, j.head.y - j.headR * 0.16);
    ctx.lineTo(j.head.x + f * j.headR * 0.98, j.head.y - j.headR * 0.30);
    ctx.stroke();
    drawGlow(ctx, j.head.x + f * j.headR * 0.85, j.head.y - j.headR * 0.27, j.headR * 0.42, ec, 0.85 * alpha);
    ctx.globalCompositeOperation = 'source-over';
  } else if (o.eyes) {
    const f = j.facing || 1;
    const ec = o.eyeColor || '#ff3b5c';
    const eg = (o.eyeGlow ?? 1) * (o.flash > 0 ? 0.3 : 1);
    const cy = j.head.y - j.headR * 0.06;
    ctx.globalCompositeOperation = 'lighter';
    // two narrow burning slits
    for (let i = 0; i < 2; i++) {
      const ex = j.head.x + f * (j.headR * 0.62 - i * j.headR * 0.42);
      drawGlow(ctx, ex, cy, j.headR * 0.34 * eg, ec, 0.55 * alpha);
      ctx.fillStyle = ec;
      ctx.save();
      ctx.translate(ex, cy);
      ctx.rotate(f * -0.22 + i * 0.12);
      const el = ctx;
      el.beginPath();
      el.ellipse(0, 0, j.headR * 0.19 * eg, Math.max(0.8, j.headR * 0.06 * eg), 0, 0, TAU);
      el.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ffffff';
    const hx = j.head.x + f * j.headR * 0.62;
    ctx.beginPath(); ctx.arc(hx, cy, Math.max(0.8, j.headR * 0.055), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  // sword: glowing tapered blade
  if (j.sword) {
    const sw = j.sword;
    const sc = o.swordColor || '#8ef6ff';
    const dx = sw.x2 - sw.x1, dy = sw.y2 - sw.y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const halfW = Math.max(1.6, (o.width || 5) * 0.42);
    const tipW = 0.35;
    ctx.globalCompositeOperation = 'lighter';
    // bloom
    ctx.strokeStyle = sc; ctx.globalAlpha = alpha * 0.3; ctx.lineWidth = halfW * 5;
    ctx.beginPath(); ctx.moveTo(sw.x1, sw.y1); ctx.lineTo(sw.x2, sw.y2); ctx.stroke();
    // blade shape (tapered quad)
    ctx.globalAlpha = alpha * 0.95;
    const grad = ctx.createLinearGradient(sw.x1, sw.y1, sw.x2, sw.y2);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, sc);
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sw.x1 + nx * halfW, sw.y1 + ny * halfW);
    ctx.lineTo(sw.x2 + nx * halfW * tipW, sw.y2 + ny * halfW * tipW);
    ctx.lineTo(sw.x2 + ux * halfW * 2.2, sw.y2 + uy * halfW * 2.2);
    ctx.lineTo(sw.x2 - nx * halfW * tipW, sw.y2 - ny * halfW * tipW);
    ctx.lineTo(sw.x1 - nx * halfW, sw.y1 - ny * halfW);
    ctx.closePath(); ctx.fill();
    // hot core
    ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.8;
    ctx.lineWidth = Math.max(1, halfW * 0.55);
    ctx.beginPath();
    ctx.moveTo(sw.x1 + ux * len * 0.12, sw.y1 + uy * len * 0.12);
    ctx.lineTo(sw.x2 - ux * len * 0.02, sw.y2 - uy * len * 0.02);
    ctx.stroke();
    // guard
    ctx.strokeStyle = '#dfe9ff'; ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.4, halfW * 0.8);
    ctx.beginPath();
    ctx.moveTo(sw.x1 + nx * halfW * 2.2, sw.y1 + ny * halfW * 2.2);
    ctx.lineTo(sw.x1 - nx * halfW * 2.2, sw.y1 - ny * halfW * 2.2);
    ctx.stroke();
    drawGlow(ctx, sw.x2, sw.y2, halfW * 3.4, sc, 0.6 * alpha);
    ctx.globalCompositeOperation = 'source-over';
  }

  if (o.extras) o.extras(ctx, j, o);
  ctx.restore();
}

function skeletonPath(ctx, j) {
  ctx.beginPath();
  ctx.moveTo(j.hip.x, j.hip.y); ctx.lineTo(j.neck.x, j.neck.y);
  ctx.moveTo(j.neck.x, j.neck.y); ctx.lineTo(j.elbowL.x, j.elbowL.y); ctx.lineTo(j.handL.x, j.handL.y);
  ctx.moveTo(j.neck.x, j.neck.y); ctx.lineTo(j.elbowR.x, j.elbowR.y); ctx.lineTo(j.handR.x, j.handR.y);
  if (!j.tail) {
    ctx.moveTo(j.hip.x, j.hip.y); ctx.lineTo(j.kneeL.x, j.kneeL.y); ctx.lineTo(j.footL.x, j.footL.y);
    ctx.moveTo(j.hip.x, j.hip.y); ctx.lineTo(j.kneeR.x, j.kneeR.y); ctx.lineTo(j.footR.x, j.footR.y);
  }
}

// claws on both hands (monsters)
export function clawExtras(color) {
  return (ctx, j, o) => {
    ctx.strokeStyle = o.flash > 0 ? '#fff' : color;
    ctx.lineWidth = (o.width || 5) * 0.42;
    ctx.lineCap = 'round';
    for (const hand of [j.handL, j.handR]) {
      const base = Math.atan2(hand.y - j.hip.y, hand.x - j.hip.x);
      for (let i = -1; i <= 1; i++) {
        const a = base + i * 0.38;
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(hand.x + Math.cos(a) * j.headR * 1.15, hand.y + Math.sin(a) * j.headR * 1.15);
        ctx.stroke();
      }
    }
  };
}
