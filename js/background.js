// ── Parallax neon ruins background + ground ─────────────────────────────
import { TAU, rand, seededRng, clamp, lerp } from './util.js';
import { drawGlow } from './fx.js';

export class Background {
  constructor(world) {
    this.world = world;
    this.layers = [];
    this.stars = [];
    this.embers = [];
    const rng = seededRng(1337);
    for (let i = 0; i < 110; i++) {
      this.stars.push({ x: rng(), y: rng() * 0.55, r: 0.5 + rng() * 1.4, tw: rng() * TAU, sp: 0.5 + rng() * 2 });
    }
    for (let i = 0; i < 42; i++) {
      this.embers.push({ x: rand(world.arenaW), y: rand(world.groundY), vy: -rand(8, 30), vx: rand(-12, 12),
        size: rand(1.5, 4), ph: rand(TAU), color: Math.random() < 0.6 ? '#ff8a4d' : '#59d8ff' });
    }
    this.buildLayers();
    this.fogStrip = this.makeFog();
  }

  makeFog() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    const rng = seededRng(777);
    for (let i = 0; i < 26; i++) {
      const x = rng() * 512, y = 40 + rng() * 60, r = 30 + rng() * 60;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(90,110,190,0.05)');
      grad.addColorStop(1, 'rgba(90,110,190,0)');
      g.fillStyle = grad;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    return c;
  }

  buildLayers() {
    const w = this.world;
    const defs = [
      { par: 0.12, color: '#141830', win: '#2b3f77', hMin: 120, hMax: 300, count: 26, seed: 11, glowWin: false },
      { par: 0.28, color: '#0f1228', win: '#3d5aa8', hMin: 90, hMax: 260, count: 22, seed: 22, glowWin: true, winColors: ['#59d8ff', '#ff8a4d', '#b46bff'] },
      { par: 0.5, color: '#0a0c1e', win: '#233468', hMin: 60, hMax: 210, count: 18, seed: 33, glowWin: true, winColors: ['#59d8ff', '#ff5c8a', '#ffb84d'] },
    ];
    this.layers = defs.map(d => {
      const width = Math.ceil(w.arenaW * d.par + 1600);
      const c = document.createElement('canvas');
      c.width = width; c.height = 480;
      const g = c.getContext('2d');
      const rng = seededRng(d.seed);
      let x = 0;
      while (x < width) {
        const bw = 40 + rng() * 110;
        const bh = d.hMin + rng() * (d.hMax - d.hMin);
        const top = 480 - bh;
        g.fillStyle = d.color;
        g.fillRect(x, top, bw, bh);
        // ruined top: jagged
        g.beginPath();
        g.moveTo(x, top);
        let jx = x;
        while (jx < x + bw) {
          jx += 6 + rng() * 14;
          g.lineTo(Math.min(jx, x + bw), top - rng() * 14);
          g.lineTo(Math.min(jx + 4, x + bw), top + rng() * 10);
          jx += 4;
        }
        g.lineTo(x + bw, top); g.closePath(); g.fill();
        // antenna
        if (rng() < 0.3) {
          g.fillRect(x + bw * 0.5 - 1, top - 26 - rng() * 22, 2, 40);
          if (d.glowWin) { g.fillStyle = '#ff3b5c'; g.fillRect(x + bw * 0.5 - 2, top - 28 - 20, 4, 4); g.fillStyle = d.color; }
        }
        // windows
        const cols = Math.floor(bw / 14), rows = Math.floor(bh / 20);
        for (let cx = 0; cx < cols; cx++) {
          for (let cy = 0; cy < rows; cy++) {
            if (rng() < (d.glowWin ? 0.16 : 0.1)) {
              const wc = d.glowWin && rng() < 0.5 ? d.winColors[(rng() * d.winColors.length) | 0] : d.win;
              g.fillStyle = wc;
              g.globalAlpha = 0.5 + rng() * 0.5;
              g.fillRect(x + 6 + cx * 14, top + 10 + cy * 20, 5, 8);
              g.globalAlpha = 1;
              g.fillStyle = d.color;
            }
          }
        }
        x += bw + rng() * 30;
      }
      return { canvas: c, par: d.par };
    });
  }

  // sky + far layers, drawn before world
  renderSky(ctx, camX, t, W, H, scale, topY = 0) {
    const w = this.world;
    const gy = w.groundY;
    // sky gradient
    const sky = ctx.createLinearGradient(0, topY, 0, gy);
    sky.addColorStop(0, '#050510');
    sky.addColorStop(0.45, '#0d0b26');
    sky.addColorStop(0.8, '#1b1038');
    sky.addColorStop(1, '#2a1445');
    ctx.fillStyle = sky;
    ctx.fillRect(0, topY, W, gy - topY);

    // stars
    ctx.save();
    for (const s of this.stars) {
      const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.sp + s.tw));
      ctx.globalAlpha = tw * 0.8;
      ctx.fillStyle = '#cfe4ff';
      const sx = ((s.x * (W + 200) - camX * 0.03) % (W + 200) + (W + 200)) % (W + 200) - 100;
      ctx.fillRect(sx, s.y * gy, s.r, s.r);
    }
    ctx.restore();

    // blood moon
    const mx = W * 0.72 - camX * 0.05, my = gy * 0.30, mr = 74;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, mx, my, mr * 3.4, 'rgba(255,80,110,0.35)', 0.7);
    ctx.globalCompositeOperation = 'source-over';
    const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    mg.addColorStop(0, '#ffd9e0');
    mg.addColorStop(0.55, '#ff7d95');
    mg.addColorStop(1, '#c92c55');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
    // craters
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#7a1030';
    [[-0.3, -0.15, 0.22], [0.25, 0.3, 0.16], [0.05, -0.4, 0.12], [-0.15, 0.42, 0.1]].forEach(([ox, oy, r]) => {
      ctx.beginPath(); ctx.arc(mx + ox * mr, my + oy * mr, r * mr, 0, TAU); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // ring
    ctx.strokeStyle = 'rgba(255,120,150,0.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(mx, my, mr * 1.7, mr * 0.5, -0.35, 0, TAU); ctx.stroke();
    ctx.restore();

    // city layers
    for (const L of this.layers) {
      const off = -camX * L.par;
      ctx.drawImage(L.canvas, off, gy - 480 + 2);
    }

    // drifting fog band behind ground
    ctx.save();
    ctx.globalAlpha = 0.8;
    const fo = ((t * 14 - camX * 0.4) % 512 + 512) % 512;
    for (let x = -fo; x < W; x += 512) ctx.drawImage(this.fogStrip, x, gy - 150, 512, 160);
    ctx.restore();

    // ground fill
    const gg = ctx.createLinearGradient(0, gy, 0, H);
    gg.addColorStop(0, '#0c0f22');
    gg.addColorStop(1, '#05060f');
    ctx.fillStyle = gg;
    ctx.fillRect(0, gy, W, H - gy);
  }

  // ground details drawn ABOVE reflection, below entities
  renderGround(ctx, camX, t, W, H) {
    const gy = this.world.groundY;
    // fade reflection with depth
    const fade = ctx.createLinearGradient(0, gy, 0, H);
    fade.addColorStop(0, 'rgba(7,8,18,0.18)');
    fade.addColorStop(1, 'rgba(5,6,15,0.96)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, gy, W, H - gy);

    // neon edge
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(89,216,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    ctx.strokeStyle = 'rgba(89,216,255,0.25)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    // scrolling ticks
    ctx.strokeStyle = 'rgba(89,216,255,0.16)'; ctx.lineWidth = 1.5;
    const sp = 90, off = ((-camX % sp) + sp) % sp;
    for (let x = off; x < W; x += sp) {
      ctx.beginPath(); ctx.moveTo(x, gy + 4); ctx.lineTo(x - 14, gy + 26); ctx.stroke();
    }
    ctx.restore();

    // arena walls hint (vertical glow at arena edges)
    const w = this.world;
    for (const wx of [0, w.arenaW]) {
      const sx = wx - camX;
      if (sx > -40 && sx < W + 40) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createLinearGradient(sx - 18, 0, sx + 18, 0);
        grad.addColorStop(0, 'rgba(255,60,90,0)');
        grad.addColorStop(0.5, 'rgba(255,60,90,0.28)');
        grad.addColorStop(1, 'rgba(255,60,90,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - 18, gy - 420, 36, 420);
        ctx.restore();
      }
    }
  }

  renderEmbers(ctx, camX, t, dt) {
    const w = this.world;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of this.embers) {
      e.x += (e.vx + Math.sin(t + e.ph) * 10) * dt;
      e.y += e.vy * dt;
      if (e.y < -10) { e.y = w.groundY + 10; e.x = rand(w.arenaW); }
      if (e.x < 0) e.x += w.arenaW; if (e.x > w.arenaW) e.x -= w.arenaW;
      const sx = e.x - camX;
      if (sx < -20 || sx > ctx.canvas.width + 20) continue;
      const a = 0.35 + 0.3 * Math.sin(t * 2 + e.ph);
      drawGlow(ctx, sx, e.y, e.size * 3, e.color, a);
    }
    ctx.restore();
  }

  renderFrontFog(ctx, t, W, H) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    const fo = ((t * 26) % 512 + 512) % 512;
    for (let x = -fo; x < W; x += 512) ctx.drawImage(this.fogStrip, x, H - 120, 512, 120);
    ctx.restore();
  }
}
