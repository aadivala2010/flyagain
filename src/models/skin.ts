import * as THREE from 'three';
import { clamp, hash, ramp } from '../engine/math';
import { valueNoise } from './kit';

/**
 * A painted skin for a round body. Everything is laid out in metres: `az` is the
 * angle round the body (0 = +x, a quarter turn = +z), `y` the height. It holds
 * colour, relief and roughness, so seams, rivets, soot and lettering stay sharp
 * and line up with the parts bolted on top.
 */
export type Grime = (u: number, y: number, n: Noise) => number;
interface Noise { fine(u: number, y: number): number; streak(u: number, y: number): number; cloud(u: number, y: number): number }
const TAU = Math.PI * 2;
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c.getContext('2d', { willReadFrequently: true })!;
};
/** Noise looked up from small tiling tables, so a whole fleet can be painted quickly. */
const table = (cells: number, seed: number) => {
  const f = valueNoise(cells, 512, 512, seed), d = new Float32Array(512 * 512);
  for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) d[j * 512 + i] = f(i, j);
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = (j & 511) * 512, b = ((j + 1) & 511) * 512, p = i & 511, q = (i + 1) & 511;
    return (d[a + p] * (1 - u) + d[a + q] * u) * (1 - v) + (d[b + p] * (1 - u) + d[b + q] * u) * v;
  };
};
const n1 = table(64, 21), n2 = table(150, 22), n3 = table(9, 23), n4 = table(24, 24);

export class Skin {
  private c: CanvasRenderingContext2D;
  private b: CanvasRenderingContext2D;
  private r: CanvasRenderingContext2D;
  private grimes: { f: Grime; tint: [number, number, number]; rough: number }[] = [];
  readonly sx: number;
  readonly sy: number;
  constructor(readonly radius: number, readonly y0: number, readonly y1: number, base = '#d9dbde', rough = 0.45, readonly w = 512, readonly h = 2048) {
    this.c = canvas(w, h); this.b = canvas(w, h); this.r = canvas(w, h);
    this.sx = w / (TAU * radius);
    this.sy = h / (y1 - y0);
    this.fill(this.c, base, 0, 0, w, h);
    this.fill(this.b, 'rgb(128,128,128)', 0, 0, w, h);
    this.fill(this.r, this.grey(rough), 0, 0, w, h);
  }
  private grey = (v: number) => { const g = Math.round(clamp(v) * 255); return `rgb(${g},${g},${g})`; };
  private fill(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, h: number) { g.fillStyle = s; g.fillRect(x, y, w, h); }
  private px(az: number) { return ((((Math.PI / 2 - az) / TAU) % 1) + 1) % 1 * this.w; }
  private py(y: number) { return ((this.y1 - y) / (this.y1 - this.y0)) * this.h; }
  /** Draw three times so nothing is cut where the skin wraps round. */
  private wrap(f: (ox: number) => void) { for (const o of [-this.w, 0, this.w]) f(o); }

  /** A band of paint right round the body. */
  band(a: number, b: number, color: string, rough?: number) {
    const y = this.py(b), h = this.py(a) - y;
    this.fill(this.c, color, 0, y, this.w, h);
    if (rough !== undefined) this.fill(this.r, this.grey(rough), 0, y, this.w, h);
    return this;
  }
  /** A groove (or weld, if raised) right round. */
  ring(y: number, depth = -0.5, wide = 1, shade = 0.16) {
    const p = Math.round(this.py(y));
    this.fill(this.b, this.grey(0.5 + depth * 0.5), 0, p - wide / 2, this.w, wide);
    if (shade) this.fill(this.c, `rgba(0,0,0,${shade})`, 0, p - wide / 2, this.w, wide);
    return this;
  }
  rings(a: number, b: number, step: number, depth = -0.4, wide = 1, shade = 0.12) {
    for (let y = a; y <= b + 1e-6; y += step) this.ring(y, depth, wide, shade);
    return this;
  }
  line(az: number, a: number, b: number, depth = -0.5, wide = 1, shade = 0.14) {
    const x = Math.round(this.px(az)), y = this.py(b), h = this.py(a) - y;
    this.fill(this.b, this.grey(0.5 + depth * 0.5), x - wide / 2, y, wide, h);
    if (shade) this.fill(this.c, `rgba(0,0,0,${shade})`, x - wide / 2, y, wide, h);
    return this;
  }
  /** Fine upright ribs: stringers, or tube-wall cooling channels. */
  ribs(a: number, b: number, n: number, depth = 0.35) {
    const y = this.py(b), h = this.py(a) - y, s = this.w / n;
    for (let i = 0; i < n; i++) this.fill(this.b, this.grey(0.5 + depth * 0.5), i * s, y, Math.max(1, s * 0.45), h);
    return this;
  }
  rivets(y: number, spacing = 0.18, size = 1) {
    const p = this.py(y), n = Math.round((TAU * this.radius) / spacing);
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * this.w; this.fill(this.b, this.grey(0.86), x, p, size, size); this.fill(this.c, 'rgba(0,0,0,.13)', x, p + size, size, size); }
    return this;
  }
  /** Flat or raised patch: hatches, doors, repairs, tape. Centre `az`,`y`, size in metres. */
  patch(az: number, y: number, wide: number, high: number, o: { color?: string; depth?: number; round?: number; edge?: number; rough?: number } = {}) {
    const x = this.px(az), W = wide * this.sx, H = high * this.sy, p = this.py(y), R = Math.min(W, H) / 2 * (o.round ?? 0);
    this.wrap((ox) => {
      const path = (g: CanvasRenderingContext2D) => { g.beginPath(); g.roundRect(x + ox - W / 2, p - H / 2, W, H, R); };
      if (o.color) { path(this.c); this.c.fillStyle = o.color; this.c.fill(); }
      if (o.rough !== undefined) { path(this.r); this.r.fillStyle = this.grey(o.rough); this.r.fill(); }
      if (o.depth) { path(this.b); this.b.fillStyle = this.grey(0.5 + o.depth * 0.5); this.b.fill(); }
      if (o.edge !== 0) {
        path(this.b); this.b.strokeStyle = this.grey(0.14); this.b.lineWidth = 1; this.b.stroke();
        path(this.c); this.c.strokeStyle = `rgba(0,0,0,${o.edge ?? 0.3})`; this.c.lineWidth = 1; this.c.stroke();
      }
    });
    return this;
  }
  /** Lettering. `up` runs it along the body, reading upwards or downwards. */
  text(s: string, az: number, y: number, size: number, o: { color?: string; up?: 1 | -1 | 0; stack?: boolean; weight?: number; gap?: number; font?: string } = {}) {
    const g = this.c, x = this.px(az), p = this.py(y), px = 100;
    this.wrap((ox) => {
      g.save();
      g.translate(x + ox, p);
      g.scale((size * this.sx) / px, (size * this.sy) / px);
      if (o.up) g.rotate(-o.up * Math.PI / 2);
      g.font = `${o.weight ?? 600} ${px}px ${o.font ?? 'Geist, Arial, sans-serif'}`;
      g.letterSpacing = `${(o.gap ?? 0.04) * px}px`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = o.color ?? '#1b1d21';
      if (o.stack) [...s].forEach((ch, i) => g.fillText(ch, 0, (i - (s.length - 1) / 2) * px * 1.12));
      else g.fillText(s, 0, 0);
      g.restore();
    });
    return this;
  }
  /** United States flag, `wide` metres across. */
  flag(az: number, y: number, wide: number, up: 0 | 1 = 0) {
    const g = this.c, W = 190, H = 100;
    this.wrap((ox) => {
      g.save();
      g.translate(this.px(az) + ox, this.py(y));
      g.scale((wide * this.sx) / W, (wide * this.sy) / W);
      if (up) g.rotate(-Math.PI / 2);
      g.translate(-W / 2, -H / 2);
      for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#e6e6e6' : '#a3202c'; g.fillRect(0, (i * H) / 13, W, H / 13 + 0.4); }
      g.fillStyle = '#25305c'; g.fillRect(0, 0, W * 0.4, (H * 7) / 13);
      g.fillStyle = '#e8e8ea';
      for (let j = 0; j < 9; j++) for (let i = 0; i < (j % 2 ? 5 : 6); i++) { g.beginPath(); g.arc(6.4 + i * 12.6 + (j % 2 ? 6.3 : 0), 5.4 + j * 5.4, 1.9, 0, 7); g.fill(); }
      g.restore();
    });
    return this;
  }
  /** Free drawing in metres: x to the right round the body, y down, centred on a point. */
  draw(az: number, y: number, f: (g: CanvasRenderingContext2D) => void, relief = false) {
    for (const g of relief ? [this.c, this.b] : [this.c]) this.wrap((ox) => { g.save(); g.translate(this.px(az) + ox, this.py(y)); g.scale(this.sx, this.sy); f(g); g.restore(); });
    return this;
  }
  /** Soot, stains and heat marks: `f` gives 0..1 cover for a point on the skin. */
  grime(f: Grime, tint: [number, number, number] = [26, 24, 23], rough = 0.3) { this.grimes.push({ f, tint, rough }); return this; }

  /** Bake to a material. `relief` is how deep the seams look. */
  material(o: THREE.MeshPhysicalMaterialParameters & { relief?: number; wear?: number } = {}): THREE.MeshPhysicalMaterial {
    const { relief = 1, wear = 0.05, ...rest } = o, { w, h } = this;
    const C = this.c.getImageData(0, 0, w, h), B = this.b.getImageData(0, 0, w, h).data, R = this.r.getImageData(0, 0, w, h).data;
    const N: Noise = {
      fine: (u, y) => n2(u * 512, y * 40),
      streak: (u, y) => n1(u * 512, y * 3.2) * 0.6 + n2(u * 512, y * 6) * 0.4,
      cloud: (u, y) => n3(u * 512, y * 14) * 0.6 + n4(u * 512, y * 14) * 0.4,
    };
    const nd = new Uint8Array(w * h * 4), rd = new Uint8Array((w >> 1) * (h >> 1) * 4), d = C.data;
    for (let j = 0; j < h; j++) {
      const y = this.y1 - ((j + 0.5) / h) * (this.y1 - this.y0), up = Math.max(0, j - 1) * w, dn = Math.min(h - 1, j + 1) * w, row = j * w;
      for (let i = 0; i < w; i++) {
        const k = (row + i) * 4, u = (i + 0.5) / w, cloud = N.cloud(u, y);
        let rough = R[k] / 255;
        const tone = 1 + (cloud - 0.5) * wear * 2;
        d[k] *= tone; d[k + 1] *= tone; d[k + 2] *= tone;
        for (const q of this.grimes) {
          const a = clamp(q.f(u, y, N));
          if (a <= 0) continue;
          d[k] += (q.tint[0] - d[k]) * a; d[k + 1] += (q.tint[1] - d[k + 1]) * a; d[k + 2] += (q.tint[2] - d[k + 2]) * a;
          rough += q.rough * a;
        }
        const dx = (B[(row + ((i + 1) % w)) * 4] - B[(row + ((i + w - 1) % w)) * 4]) / 255, dy = (B[(up + i) * 4] - B[(dn + i) * 4]) / 255;
        const nx = -dx * relief * 1.6 + (n2(i, j) - 0.5) * 0.02, ny = -dy * relief * 1.6 + (n1(i, j) - 0.5) * 0.02, l = 1 / Math.hypot(nx, ny, 1);
        nd[k] = (nx * l * 0.5 + 0.5) * 255; nd[k + 1] = (ny * l * 0.5 + 0.5) * 255; nd[k + 2] = (l * 0.5 + 0.5) * 255; nd[k + 3] = 255;
        if (!(i & 1) && !(j & 1)) { const e = ((j >> 1) * (w >> 1) + (i >> 1)) * 4; rd[e] = 255; rd[e + 1] = clamp(rough + (cloud - 0.5) * 0.14) * 255; rd[e + 2] = 255; rd[e + 3] = 255; }
      }
    }
    // Canvas rows run downwards; textures run upwards.
    const tex = (data: Uint8Array | Uint8ClampedArray, w: number, h: number, srgb = false) => {
      const out = new Uint8Array(data.length), s = w * 4;
      for (let j = 0; j < h; j++) out.set(data.subarray(j * s, (j + 1) * s), (h - 1 - j) * s);
      const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
      t.wrapS = THREE.RepeatWrapping;
      t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true; t.anisotropy = 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    };
    const m = new THREE.MeshPhysicalMaterial({ roughness: 1, clearcoat: 0, ...rest, map: tex(d, w, h, true), normalMap: tex(nd, w, h), roughnessMap: tex(rd, w >> 1, h >> 1) });
    for (const g of [this.c, this.b, this.r]) g.canvas.width = g.canvas.height = 0; // free the drawing surfaces
    return m;
  }
}

/** Give any geometry the layout a Skin expects: u round the axis, v by height. */
export function unwrap(g: THREE.BufferGeometry, y0: number, y1: number) {
  const f = g.index ? g.toNonIndexed() : g, p = f.getAttribute('position'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const u = [0, 1, 2].map((k) => { const x = p.getX(i + k), z = p.getZ(i + k); return Math.hypot(x, z) < 1e-3 ? NaN : (((Math.atan2(x, z) / TAU) % 1) + 1) % 1; });
    const ref = u.find((v) => !Number.isNaN(v)) ?? 0;
    for (let k = 0; k < 3; k++) {
      let v = Number.isNaN(u[k]) ? ref : u[k];
      if (v - ref > 0.5) v -= 1; else if (ref - v > 0.5) v += 1;
      uv[(i + k) * 2] = v;
      uv[(i + k) * 2 + 1] = (p.getY(i + k) - y0) / (y1 - y0);
    }
  }
  f.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return f;
}
/** Re-entry soot between two heights: dense at `a`, fading towards `b`, always streaked. */
export const soot = (a: number, b: number, strength: number, edge = 0.4): Grime => (u, y, n) => {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  if (y < lo - edge || y > hi + edge) return 0;
  const k = (y - a) / (b - a), s = n.streak(u, y);
  return strength * ramp(lo - edge, lo + edge, y) * (1 - ramp(hi - edge, hi + edge, y)) * clamp((1.05 - k * 0.75) * (0.45 + 0.75 * s) + (n.cloud(u, y) - 0.5) * 0.3);
};
export const speck = (i: number) => hash(i);
