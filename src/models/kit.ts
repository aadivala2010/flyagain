import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from '../engine/math';

/** Small modelling kit shared by every rocket built from published dimensions. */

export const ring = (r: number, y: number, seg = 72, ink: number[] = []) => {
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
    ink.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(b) * r, y, Math.sin(b) * r);
  }
  return ink;
};
export const seam = (r: number, y0: number, y1: number, az: number, ink: number[] = [], pieces = 6) => {
  for (let i = 0; i < pieces; i++) {
    const a = y0 + ((y1 - y0) * i) / pieces, b = a + ((y1 - y0) / pieces) * 0.72;
    ink.push(Math.cos(az) * r, a, Math.sin(az) * r, Math.cos(az) * r, b, Math.sin(az) * r);
  }
  return ink;
};

/** Surface of revolution from [radius, height] points; keeps hard edges where points repeat. */
export const lathe = (pts: [number, number][], seg = 96) =>
  new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), seg);

/** Tangent ogive from (r, y0) to the tip. */
export const ogive = (r: number, y0: number, len: number, tip = 0.12, n = 28): [number, number][] => {
  const R = (r * r + len * len) / (2 * r), out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const y = (i / n) * len;
    out.push([Math.max(Math.sqrt(R * R - y * y) + r - R, i === n ? 0 : tip * (1 - (i / n) ** 6)), y0 + y]);
  }
  return out;
};

/** Bell nozzle hanging down from y = 0. */
export const bell = (throat: number, exit: number, len: number, n = 22): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push([throat + (exit - throat) * (1 - Math.pow(1 - t, 1.9)) , -len * t]);
  }
  return out;
};

export const place = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)));

export const tube = (pts: [number, number, number][], r: number, seg = 24) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 8);

/** Flat tapered fin in the XY plane, extruded and bevelled. */
export const fin = (pts: [number, number][], thick: number) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: thick * 0.5, bevelThickness: thick * 0.45, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -thick / 2);
  return g;
};

/** Collects geometry by material, then merges it into as few draw calls as possible. */
export class Kit {
  private bins = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(mat: THREE.Material, ...geos: THREE.BufferGeometry[]) {
    if (!this.bins.has(mat)) this.bins.set(mat, []);
    for (const g of geos) {
      const n = g.index ? g.toNonIndexed() : g;
      for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
      this.bins.get(mat)!.push(n);
    }
    return this;
  }
  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [mat, list] of this.bins) group.add(new THREE.Mesh(mergeGeometries(list), mat));
    return group;
  }
}

/** Turns a height field into a normal map and a matching roughness map. */
export function surface(
  w: number, h: number, repeat: [number, number],
  height: (x: number, y: number) => number,
  rough: (x: number, y: number) => number,
  strength = 2,
) {
  const H = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = height(x, y);
  const nd = new Uint8Array(w * h * 4), rd = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const dx = (H[y * w + ((x + 1) % w)] - H[y * w + ((x + w - 1) % w)]) * strength;
    const dy = (H[((y + 1) % h) * w + x] - H[((y + h - 1) % h) * w + x]) * strength;
    const l = 1 / Math.hypot(dx, dy, 1);
    nd[i] = (-dx * l * 0.5 + 0.5) * 255; nd[i + 1] = (-dy * l * 0.5 + 0.5) * 255; nd[i + 2] = (l * 0.5 + 0.5) * 255; nd[i + 3] = 255;
    const r = Math.min(1, Math.max(0, rough(x, y))) * 255;
    rd[i] = 255; rd[i + 1] = r; rd[i + 2] = 255; rd[i + 3] = 255;
  }
  const tex = (d: Uint8Array) => {
    const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, w, h, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  return { normalMap: tex(nd), roughnessMap: tex(rd) };
}

/** Smooth tiling value noise, for stains and hand-worked metal. */
export const valueNoise = (cells: number, w: number, h: number, seed: number) => {
  const g = (x: number, y: number) => hash(((x % cells) + cells) % cells + (((y % cells) + cells) % cells) * 57.3 + seed * 13.7);
  return (px: number, py: number) => {
    const x = (px / w) * cells, y = (py / h) * cells, i = Math.floor(x), j = Math.floor(y);
    let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };
};
