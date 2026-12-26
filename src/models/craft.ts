import * as THREE from 'three';
import { Blueprint, type Part } from '../engine/blueprint';
import { fireLit } from '../engine/fire';
import { Kit, bell, lathe, place, surface, valueNoise } from './kit';

/**
 * Shared shape of every rocket after the Shuttle. Each is modelled in real
 * metres from published dimensions, then shown at a common size on screen;
 * the height bracket carries the true scale.
 */
export interface Piece {
  group: THREE.Group;
  ink?: number[];
  /** Name of the piece it is bolted to. */
  on?: string;
}
export interface Craft {
  root: THREE.Group;
  pieces: Record<string, Piece>;
  /** Lowest and highest point, metres. */
  min: number;
  max: number;
  /** Display units per metre. */
  k: number;
}
export interface Built { craft: Craft; root: THREE.Group; sheet: Blueprint; part: Record<string, Part>; get(n: string): THREE.Group }

/** Attach blueprint ink to each piece, then bolt moving pieces to their parents. */
export function build(craft: Craft): Built {
  const { root, pieces } = craft;
  for (const p of Object.values(pieces)) root.add(p.group);
  const sheet = new Blueprint(root, craft.min, craft.max);
  const part: Record<string, Part> = {};
  for (const [n, p] of Object.entries(pieces)) part[n] = sheet.add(p.group.children[0]?.name === 'hinge' ? p.group.children[0] : p.group, { ink: p.ink, skipEdges: (m) => (m.material as THREE.Material).name.startsWith('quiet') });
  for (const [n, p] of Object.entries(pieces)) if (p.on) {
    pieces[p.on].group.add(p.group);
    // A bolted-on piece fades with whatever carries it.
    Object.defineProperty(part[n].fade, 'value', { get: () => part[p.on!].fade.value, set: () => {} });
  }
  root.scale.setScalar(craft.k);
  return { craft, root, sheet, part, get: (n) => pieces[n].group };
}

let cached: ReturnType<typeof make> | null = null;
function make() {
  const n1 = valueNoise(6, 256, 256, 11), n2 = valueNoise(29, 256, 256, 12), n3 = valueNoise(70, 256, 256, 13);
  const panels = surface(256, 256, [6, 10], (x, y) => (y % 128 < 2 ? -0.16 : 0) + (x % 128 < 1.5 ? -0.1 : 0) + n1(x, y) * 0.06, (x, y) => 0.74 + n1(x, y) * 0.22 + (n3(x, y) - 0.5) * 0.1, 1.4);
  // Welded steel rings: slightly wavy, which breaks the reflections up.
  const rings = surface(256, 256, [5, 12], (x, y) => (y % 64 < 2 ? 0.2 : 0) + n1(x, y) * 0.32 + n2(x, y) * 0.05, (x, y) => 0.7 + n1(x, y) * 0.3 + (y % 64 < 3 ? 0.2 : 0), 1.5);
  const weave = surface(128, 128, [26, 60], (x, y) => (((x >> 3) + (y >> 3)) & 1 ? 0.05 : 0), (x, y) => 0.8 + (((x >> 3) + (y >> 3)) & 1) * 0.14, 1);
  const tiles = surface(256, 256, [7, 26], (x, y) => {
    const row = Math.floor(y / 32), ox = (x + (row % 2) * 16) % 32, oy = y % 32;
    return ox < 2 || oy < 2 ? -0.3 : hTile(Math.floor((x + (row % 2) * 16) / 32), row) * 0.06;
  }, (x, y) => 0.75 + hTile(x >> 5, y >> 5) * 0.25, 1.6);
  const bell = bellSurface();
  const S = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  return {
    white: new THREE.MeshPhysicalMaterial({ color: 0xd9dbde, roughness: 0.55, clearcoat: 1, clearcoatRoughness: 0.14, ...panels }),
    soot: S({ color: 0xa3a09c, roughness: 0.72, ...panels }),
    black: S({ color: 0x131518, roughness: 0.42, metalness: 0.15 }),
    carbon: new THREE.MeshPhysicalMaterial({ color: 0x17191c, roughness: 0.5, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.2, ...weave }),
    steel: S({ color: 0xc3c7cc, metalness: 1, roughness: 0.34, ...rings }),
    tiles: S({ color: 0x1a1b1e, roughness: 0.62, ...tiles }),
    metal: S({ color: 0x858a92, metalness: 1, roughness: 0.4 }),
    dark: S({ color: 0x34373c, metalness: 0.7, roughness: 0.5 }),
    bell: S({ color: 0x74716f, metalness: 1, roughness: 0.34, side: THREE.DoubleSide }),
    quietMetal: S({ name: 'quiet', color: 0x80858c, metalness: 1, roughness: 0.42 }),
    quietBell: S({ name: 'quiet-bell', metalness: 0.95, roughness: 0.33, side: THREE.DoubleSide, map: bell.map }),
    quietTubes: S({ name: 'quiet-tubes', metalness: 0.95, roughness: 0.4, side: THREE.DoubleSide, map: bell.map, normalMap: bell.normalMap }),
    quietDark: S({ name: 'quiet-dark', color: 0x2b2d31, metalness: 0.75, roughness: 0.46 }),
    quietSoot: S({ name: 'quiet-soot', color: 0x111010, metalness: 0.25, roughness: 0.78, side: THREE.DoubleSide }),
    quietWhite: S({ name: 'quiet-white', color: 0xc9ccd0, roughness: 0.5 }),
    quietBlack: S({ name: 'quiet-black', color: 0x0d0e10, roughness: 0.55 }),
    quietCopper: S({ name: 'quiet-copper', color: 0x9a6a4a, metalness: 1, roughness: 0.36 }),
    quietNiobium: S({ name: 'quiet-niobium', color: 0x4c4744, metalness: 0.85, roughness: 0.44, side: THREE.DoubleSide }),
    titanium: S({ color: 0x8d8983, metalness: 0.9, roughness: 0.42 }),
    cork: S({ color: 0x6b5a4a, roughness: 0.86, ...panels }),
    blue: S({ color: 0x1b3f8f, roughness: 0.5 }),
    red: S({ color: 0x9e1f1a, roughness: 0.45 }),
    glass: S({ color: 0x07090c, roughness: 0.06, metalness: 0.4 }),
    deck: S({ color: 0x6a6f77, roughness: 0.7, metalness: 0.1 }),
    hull: S({ color: 0x4a525d, roughness: 0.55, metalness: 0.2 }),
    truss: S({ color: 0x8a9099, metalness: 0.55, roughness: 0.5 }),
  };
}
/** Engine bell: fine cooling tubes, bright near the throat and sooty at the rim. */
function bellSurface() {
  const { normalMap } = surface(512, 32, [1, 1], (x) => ((x % 4) < 2 ? 0.12 : 0), () => 0.5, 1.4), n = valueNoise(20, 64, 128, 31), h = 128, w = 64, d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = y / h, k = (y * w + x) * 4, heat = Math.exp(-(((v - 0.2) / 0.13) ** 2)), dark = 1 - 0.62 * Math.pow(v, 1.6) - 0.2 * n(x, y);
    d[k] = (176 + heat * 14) * dark; d[k + 1] = (172 - heat * 4) * dark; d[k + 2] = (168 - heat * 26) * dark; d[k + 3] = 255;
  }
  const map = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  map.wrapS = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  return { map, normalMap };
}
const hTile = (x: number, y: number) => { const s = Math.sin(x * 12.9 + y * 78.2) * 43758.5; return s - Math.floor(s); };
export const mats = () => {
  if (!cached) { cached = make(); Object.values(cached).forEach(fireLit); }
  return cached;
};

/** One engine: bell below y, short chamber above it. */
export function engine(k: Kit, x: number, y: number, z: number, exit: number, len: number, quiet = false, seg = 36) {
  const m = mats(), b = quiet ? m.quietBell : m.bell, c = quiet ? m.quietMetal : m.metal;
  k.add(b, place(lathe([...bell(exit * 0.28, exit, len, 14), [exit * 1.04, -len], [exit * 1.04, -len * 0.95], [exit * 0.96, -len * 0.92]], seg), x, y, z));
  k.add(c, place(lathe([[exit * 0.28, 0], [exit * 0.5, len * 0.12], [exit * 0.5, len * 0.4], [0, len * 0.44]], 20), x, y, z));
}
/** Points evenly spaced round a circle. */
export const around = (n: number, r: number, off = 0) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 + off;
  return { a, x: Math.cos(a) * r, z: Math.sin(a) * r };
});

/** Lattice fin: an open grid, hinged on its inner edge at x = 0 and sticking out along +x. */
export function lattice(k: Kit, mat: THREE.Material, w: number, h: number, d: number, n: number, frame = true) {
  const t = Math.min(w, h) * 0.028;
  const bar = (len: number, x: number, z: number, rot: number) => {
    const g = new THREE.BoxGeometry(len, d, t);
    k.add(mat, place(g, x, 0, z, 0, rot, 0));
  };
  // Diagonal cells, clipped to the frame.
  const step = (w + h) / n;
  for (const s of [1, -1]) for (let i = -n; i <= n * 2; i++) {
    const c = i * step * 0.72;
    // line x = c + s*z over z in [-h/2, h/2], x in [0, w]
    let z0 = -h / 2, z1 = h / 2;
    const a = (0 - c) / s, b = (w - c) / s;
    z0 = Math.max(z0, Math.min(a, b)); z1 = Math.min(z1, Math.max(a, b));
    if (z1 - z0 < step * 0.12) continue;
    const x0 = c + s * z0, x1 = c + s * z1;
    bar(Math.hypot(x1 - x0, z1 - z0), (x0 + x1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0));
  }
  if (frame) {
    for (const z of [-h / 2, h / 2]) k.add(mat, place(new THREE.BoxGeometry(w, d, t * 2), w / 2, 0, z));
    for (const x of [0, w]) k.add(mat, place(new THREE.BoxGeometry(t * 2, d, h), x, 0, 0));
  }
}

/** Beam between two points. */
export function beam(a: [number, number, number], b: [number, number, number], r: number, seg = 10) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  return g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
}
/** Turn a geometry about the vertical axis. */
export const spun = (g: THREE.BufferGeometry, a: number) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(-a));
