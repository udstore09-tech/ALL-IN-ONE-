// Tiny software Canvas2D subset → PNG, so rendered frames can be inspected
// headlessly. Approximates gradients with flat colours (enough for layout &
// silhouette checks, not for colour accuracy).
import zlib from 'node:zlib';
import fs from 'node:fs';

const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

function parseColor(c) {
  if (!c || typeof c !== 'string') return null;
  if (c[0] === '#') {
    let h = c.slice(1);
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1].split(',').map(s => parseFloat(s));
    return [p[0] | 0, p[1] | 0, p[2] | 0, p[3] ?? 1];
  }
  return [255, 255, 255, 1];
}

class Grad {
  constructor(kind, args) { this.kind = kind; this.args = args; this.stops = []; this.rgb = [120, 140, 255, 1]; }
  at(x, y) {
    let t = 0;
    if (this.kind === 'lin') {
      const [x0, y0, x1, y1] = this.args;
      const dx = x1 - x0, dy = y1 - y0;
      const len2 = dx * dx + dy * dy || 1;
      t = ((x - x0) * dx + (y - y0) * dy) / len2;
    } else {
      const [x0, y0, r0, x1, y1, r1] = this.args;
      const d = Math.hypot(x - x0, y - y0);
      t = (d - r0) / ((r1 - r0) || 1);
    }
    t = Math.max(0, Math.min(1, t));
    const st = this.stops;
    if (!st.length) return this.rgb;
    if (st.length === 1) return st[0][1];
    let i = 0;
    while (i < st.length - 1 && t > st[i + 1][0]) i++;
    const a = st[i], b = st[Math.min(i + 1, st.length - 1)];
    const span = (b[0] - a[0]) || 1;
    const k = Math.max(0, Math.min(1, (t - a[0]) / span));
    return [
      a[1][0] + (b[1][0] - a[1][0]) * k,
      a[1][1] + (b[1][1] - a[1][1]) * k,
      a[1][2] + (b[1][2] - a[1][2]) * k,
      (a[1][3] ?? 1) + ((b[1][3] ?? 1) - (a[1][3] ?? 1)) * k,
    ];
  }
  addColorStop(t, c) { this.stops.push([t, parseColor(c)]); this._mix(); }
  _mix() {
    if (!this.stops.length) return;
    const lit = this.stops.filter(s => s[1][3] > 0.2);
    const use = lit.length ? lit : this.stops;
    const acc = [0, 0, 0, 0];
    for (const s of use) { acc[0] += s[1][0]; acc[1] += s[1][1]; acc[2] += s[1][2]; acc[3] += s[1][3]; }
    this.rgb = [acc[0] / use.length, acc[1] / use.length, acc[2] / use.length, acc[3] / use.length];
  }
}

export class Surface {
  constructor(w = 300, h = 150) {
    this._w = w; this._h = h; this.data = new Uint8Array(w * h * 4);
    this.clientWidth = w; this.clientHeight = h; this._avg = null; this.style = {};
  }
  get width() { return this._w; }
  set width(v) { this._w = v | 0; this.data = new Uint8Array(Math.max(1, this._w * this._h) * 4); }
  get height() { return this._h; }
  set height(v) { this._h = v | 0; this.data = new Uint8Array(Math.max(1, this._w * this._h) * 4); }
  getContext() { return new Ctx(this); }
}

export class Ctx {
  constructor(surf) {
    this.surf = surf;
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack = [];
    this.paths = [];
    this.cur = null;
    this.lineWidth = 1; this.lineCap = 'butt'; this.globalAlpha = 1;
    this.strokeStyle = '#fff'; this.fillStyle = '#fff';
    this.globalCompositeOperation = 'source-over';
    this.font = '10px sans-serif'; this.canvas = surf;
    this.shadowBlur = 0; this.shadowColor = '';
  }
  save() { this.stack.push({ m: this.m.slice(), lw: this.lineWidth, a: this.globalAlpha, ss: this.strokeStyle, fs: this.fillStyle, gco: this.globalCompositeOperation, lc: this.lineCap }); }
  restore() { const s = this.stack.pop(); if (s) { this.m = s.m; this.lineWidth = s.lw; this.globalAlpha = s.a; this.strokeStyle = s.ss; this.fillStyle = s.fs; this.globalCompositeOperation = s.gco; this.lineCap = s.lc; } }
  translate(x, y) { this.m = mul(this.m, [1, 0, 0, 1, x, y]); }
  scale(x, y) { this.m = mul(this.m, [x, 0, 0, y, 0, 0]); }
  rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.m = mul(this.m, [c, s, -s, c, 0, 0]); }
  setTransform(a, b, c, d, e, f) { this.m = [a, b, c, d, e, f]; }
  resetTransform() { this.m = [1, 0, 0, 1, 0, 0]; }
  createLinearGradient(x0, y0, x1, y1) {
    const a = apply(this.m, x0, y0), b = apply(this.m, x1, y1);
    return new Grad('lin', [a[0], a[1], b[0], b[1]]);
  }
  createRadialGradient(x0, y0, r0, x1, y1, r1) {
    const a = apply(this.m, x0, y0), b = apply(this.m, x1, y1);
    const sc = Math.hypot(this.m[0], this.m[1]);
    return new Grad('rad', [a[0], a[1], r0 * sc, b[0], b[1], r1 * sc]);
  }
  createPattern() { return null; }

  beginPath() { this.paths = []; this.cur = null; }
  closePath() { if (this.cur) this.cur.closed = true; }
  moveTo(x, y) { const p = apply(this.m, x, y); this.cur = { pts: [p], closed: false }; this.paths.push(this.cur); }
  lineTo(x, y) { if (!this.cur) return this.moveTo(x, y); this.cur.pts.push(apply(this.m, x, y)); }
  quadraticCurveTo(cx, cy, x, y) {
    if (!this.cur) return this.moveTo(x, y);
    const from = this.cur.pts[this.cur.pts.length - 1];
    const c = apply(this.m, cx, cy), e = apply(this.m, x, y);
    for (let i = 1; i <= 12; i++) {
      const t = i / 12, u = 1 - t;
      this.cur.pts.push([u * u * from[0] + 2 * u * t * c[0] + t * t * e[0], u * u * from[1] + 2 * u * t * c[1] + t * t * e[1]]);
    }
  }
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) {
    if (!this.cur) return this.moveTo(x, y);
    const from = this.cur.pts[this.cur.pts.length - 1];
    const p1 = apply(this.m, c1x, c1y), p2 = apply(this.m, c2x, c2y), e = apply(this.m, x, y);
    for (let i = 1; i <= 16; i++) {
      const t = i / 16, u = 1 - t;
      this.cur.pts.push([
        u * u * u * from[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * e[0],
        u * u * u * from[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * e[1],
      ]);
    }
  }
  arc(cx, cy, r, a0, a1, ccw = false) {
    const steps = Math.max(8, Math.min(64, Math.round(Math.abs(a1 - a0) * r * 0.5)));
    const span = a1 - a0;
    const start = this.cur ? null : apply(this.m, cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
    if (!this.cur) this.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
    for (let i = 1; i <= steps; i++) {
      const a = a0 + (span * i) / steps;
      this.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  }
  ellipse(cx, cy, rx, ry, rot, a0, a1) {
    const steps = 48;
    if (!this.cur) this.moveTo(cx + Math.cos(a0) * rx, cy + Math.sin(a0) * ry);
    for (let i = 1; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      this.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    }
  }
  rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
  arcTo() {}

  _color(style) {
    if (style instanceof Grad) return style.rgb;
    return parseColor(style) || [255, 255, 255, 1];
  }
  _colorAt(style, x, y) {
    if (style instanceof Grad) return style.at(x, y);
    return parseColor(style) || [255, 255, 255, 1];
  }
  _blend(px, py, c, alpha) {
    const s = this.surf;
    if (px < 0 || py < 0 || px >= s.width || py >= s.height) return;
    const i = (py * s.width + px) * 4;
    const a = alpha * (c[3] ?? 1);
    if (a <= 0) return;
    if (this.globalCompositeOperation === 'lighter') {
      s.data[i] = Math.min(255, s.data[i] + c[0] * a);
      s.data[i + 1] = Math.min(255, s.data[i + 1] + c[1] * a);
      s.data[i + 2] = Math.min(255, s.data[i + 2] + c[2] * a);
      s.data[i + 3] = Math.min(255, s.data[i + 3] + 255 * a);
    } else {
      s.data[i] = s.data[i] * (1 - a) + c[0] * a;
      s.data[i + 1] = s.data[i + 1] * (1 - a) + c[1] * a;
      s.data[i + 2] = s.data[i + 2] * (1 - a) + c[2] * a;
      s.data[i + 3] = Math.min(255, s.data[i + 3] * (1 - a) + 255 * a);
    }
  }
  stroke() {
    const style = this.strokeStyle;
    const w = Math.max(0.6, this.lineWidth / 2);
    for (const p of this.paths) {
      const pts = p.pts;
      const n = p.closed ? pts.length : pts.length - 1;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const minx = Math.max(0, Math.floor(Math.min(a[0], b[0]) - w - 1));
        const maxx = Math.min(this.surf.width - 1, Math.ceil(Math.max(a[0], b[0]) + w + 1));
        const miny = Math.max(0, Math.floor(Math.min(a[1], b[1]) - w - 1));
        const maxy = Math.min(this.surf.height - 1, Math.ceil(Math.max(a[1], b[1]) + w + 1));
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const len2 = dx * dx + dy * dy || 1;
        for (let y = miny; y <= maxy; y++) {
          for (let x = minx; x <= maxx; x++) {
            const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
            const px = a[0] + dx * t, py = a[1] + dy * t;
            const d = Math.hypot(x - px, y - py);
            const cov = Math.max(0, Math.min(1, w + 0.5 - d));
            if (cov > 0) this._blend(x, y, this._colorAt(style, x, y), cov * this.globalAlpha);
          }
        }
      }
    }
  }
  fill() {
    const style = this.fillStyle;
    for (const p of this.paths) {
      if (p.pts.length < 3) continue;
      const pts = p.pts;
      let miny = Infinity, maxy = -Infinity, minx = Infinity, maxx = -Infinity;
      for (const q of pts) { miny = Math.min(miny, q[1]); maxy = Math.max(maxy, q[1]); minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); }
      miny = Math.max(0, Math.floor(miny)); maxy = Math.min(this.surf.height - 1, Math.ceil(maxy));
      minx = Math.max(0, Math.floor(minx)); maxx = Math.min(this.surf.width - 1, Math.ceil(maxx));
      for (let y = miny; y <= maxy; y++) {
        const xs = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
            xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
          }
        }
        xs.sort((p1, p2) => p1 - p2);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const x0 = Math.max(minx, Math.ceil(xs[i])), x1 = Math.min(maxx, Math.floor(xs[i + 1]));
          for (let x = x0; x <= x1; x++) this._blend(x, y, this._colorAt(style, x, y), this.globalAlpha);
        }
      }
    }
  }
  fillRect(x, y, w, h) {
    const style = this.fillStyle;
    const p0 = apply(this.m, x, y), p1 = apply(this.m, x + w, y + h);
    const x0 = Math.max(0, Math.floor(Math.min(p0[0], p1[0]))), x1 = Math.min(this.surf.width - 1, Math.ceil(Math.max(p0[0], p1[0])));
    const y0 = Math.max(0, Math.floor(Math.min(p0[1], p1[1]))), y1 = Math.min(this.surf.height - 1, Math.ceil(Math.max(p0[1], p1[1])));
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) this._blend(xx, yy, this._colorAt(style, xx, yy), this.globalAlpha);
  }
  clearRect(x, y, w, h) {
    const p0 = apply(this.m, x, y), p1 = apply(this.m, x + w, y + h);
    const x0 = Math.max(0, Math.floor(Math.min(p0[0], p1[0]))), x1 = Math.min(this.surf.width - 1, Math.ceil(Math.max(p0[0], p1[0])));
    const y0 = Math.max(0, Math.floor(Math.min(p0[1], p1[1]))), y1 = Math.min(this.surf.height - 1, Math.ceil(Math.max(p0[1], p1[1])));
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const i = (yy * this.surf.width + xx) * 4;
      this.surf.data[i] = this.surf.data[i + 1] = this.surf.data[i + 2] = this.surf.data[i + 3] = 0;
    }
  }
  clip() {}
  fillText() {}
  strokeText() {}
  measureText(t) { return { width: (t || '').length * 6 }; }
  putImageData() {}
  createImageData() { return { data: new Uint8ClampedArray(4) }; }
  getImageData() { return { data: new Uint8ClampedArray(4) }; }
  // drawImage: copies real pixels for Surface sources (background layers),
  // approximates gradient-created glow sprites as soft radial blobs.
  drawImage(img, x, y, w, h) {
    if (!img) return;
    const sx0 = 0, sy0 = 0;
    const sw = img.width || img._w || 64, sh = img.height || img._h || 64;
    const dw = w ?? sw, dh = h ?? sh;
    const p0 = apply(this.m, x, y), p1 = apply(this.m, x + dw, y + dh);
    const x0 = Math.max(0, Math.floor(Math.min(p0[0], p1[0]))), x1 = Math.min(this.surf.width - 1, Math.ceil(Math.max(p0[0], p1[0])));
    const y0 = Math.max(0, Math.floor(Math.min(p0[1], p1[1]))), y1 = Math.min(this.surf.height - 1, Math.ceil(Math.max(p0[1], p1[1])));
    if (x1 < x0 || y1 < y0) return;
    const flipped = this.m[3] < 0;
    if (img.data) {
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          const u = (xx - p0[0]) / ((p1[0] - p0[0]) || 1);
          const v = (yy - p0[1]) / ((p1[1] - p0[1]) || 1);
          const ix = Math.min(img.width - 1, Math.max(0, Math.floor(u * img.width)));
          const iy = Math.min(img.height - 1, Math.max(0, Math.floor(v * img.height)));
          const j = (iy * img.width + ix) * 4;
          const a = img.data[j + 3] / 255;
          if (a <= 0.004) continue;
          this._blend(xx, yy, [img.data[j], img.data[j + 1], img.data[j + 2], 1], a * this.globalAlpha);
        }
      }
    } else {
      const c = img._avg || [200, 200, 255, 1];
      const cx = (p0[0] + p1[0]) / 2, cy = (p0[1] + p1[1]) / 2;
      const rx = Math.abs(p1[0] - p0[0]) / 2 || 1, ry = Math.abs(p1[1] - p0[1]) / 2 || 1;
      const R = Math.max(rx, ry);
      for (let yy = Math.max(0, Math.floor(cy - R)); yy <= Math.min(this.surf.height - 1, Math.ceil(cy + R)); yy++) {
        for (let xx = Math.max(0, Math.floor(cx - R)); xx <= Math.min(this.surf.width - 1, Math.ceil(cx + R)); xx++) {
          const d = Math.hypot((xx - cx) / rx, (yy - cy) / ry);
          if (d > 1) continue;
          this._blend(xx, yy, c, (1 - d) * (1 - d) * this.globalAlpha * 0.9);
        }
      }
    }
  }

  // record glow colour when a gradient is used as fill
  _recordGrad() { if (this.fillStyle instanceof Grad) this.surf._avg = this.fillStyle.rgb; }
}

// wrap fill to record the inner stop of radial gradients → glow sprite colour
for (const name of ['fill', 'fillRect']) {
  const orig = Ctx.prototype[name];
  Ctx.prototype[name] = function (...a) {
    if (this.fillStyle instanceof Grad && this.fillStyle.stops.length) {
      this.surf._avg = this.fillStyle.stops[0][1];
    }
    return orig.apply(this, a);
  };
}

// ── PNG writer ─────────────────────────────────────────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
export function writePNG(surf, file) {
  const { width: w, height: h, data } = surf;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w * 4; x++) raw[y * (w * 4 + 1) + 1 + x] = data[y * w * 4 + x];
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(file, png);
  return file;
}
