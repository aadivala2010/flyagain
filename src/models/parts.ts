import * as THREE from 'three';
import { around, beam, mats, spun } from './craft';
import { Kit, lathe, place, tube } from './kit';
import { unwrap } from './skin';

/** Hardware shared by the rockets: engines, legs, lattice fins, struts, conduits. Metres. */
type P3 = [number, number, number];
const TAU = Math.PI * 2;

/** Body of revolution laid out for a Skin running from y0 to y1. */
export const shell = (pts: [number, number][], y0: number, y1: number, seg = 96) => unwrap(lathe(pts, seg), y0, y1);
export const torus = (r: number, t: number, y: number, seg = 48, tseg = 10) => new THREE.TorusGeometry(r, t, tseg, seg).rotateX(Math.PI / 2).translate(0, y, 0);
export const pipe = (pts: P3[], r: number, seg = 28) => tube(pts, r, seg);
export const rod = beam;
/** Box centred at height y on the surface of a body of radius r, facing outwards at azimuth a. */
export const block = (r: number, y: number, a: number, out: number, high: number, wide: number, bevel = 0.04) => {
  const s = new THREE.Shape(), w = wide / 2 - bevel, h = high / 2 - bevel;
  s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, h); s.lineTo(-w, h);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, out - bevel), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  return spun(g.rotateY(Math.PI / 2).translate(r - 0.02, y, 0), a);
};

/** Bell profile from throat (y = 0) to exit (y = -len). */
const contour = (rt: number, re: number, len: number, n: number, off = 0): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [rt + (re - rt) * (1 - Math.pow(1 - t, 1.95)) + off, -len * t]; });

export interface Motor { exit: number; len: number; throat?: number; az?: number; bands?: number[]; manifold?: number; lite?: boolean; vac?: boolean; full?: boolean; tubes?: boolean }
/** A rocket engine hanging from (x, y, z): walled bell, stiffening bands, exhaust manifold, chamber and pumps. */
export function motor(k: Kit, x: number, y: number, z: number, o: Motor) {
  const m = mats(), { exit: re, len } = o, rt = o.throat ?? re * 0.3, n = o.lite ? 12 : 26, seg = o.lite ? 28 : 56, az = o.az ?? Math.atan2(z, x);
  const wall = Math.max(0.008, re * 0.02), at = (g: THREE.BufferGeometry) => spun(g, az).translate(x, y, z);
  k.add(o.vac ? m.quietNiobium : o.tubes ? m.quietTubes : m.quietBell, at(lathe(contour(rt, re, len, n, wall), seg)));
  k.add(m.quietSoot, at(lathe(contour(rt, re, len, n).reverse(), seg)), at(new THREE.CircleGeometry(rt * 1.02, 24).rotateX(Math.PI / 2).translate(0, -len * 0.02, 0)));
  k.add(m.quietMetal, at(lathe([[re, -len], [re + wall * 2.2, -len], [re + wall * 2.2, -len * 0.975], [re + wall * 0.6, -len * 0.965]], seg)));
  const rAt = (t: number) => rt + (re - rt) * (1 - Math.pow(1 - t, 1.95)) + wall;
  for (const b of o.bands ?? []) k.add(m.quietMetal, at(torus(rAt(b) + wall * 0.4, wall * 0.9, -len * b, seg, 6)));
  if (o.manifold !== undefined) {
    const b = o.manifold, t = re * 0.085;
    k.add(m.quietMetal, at(torus(rAt(b) + t * 0.7, t, -len * b, seg, o.lite ? 8 : 12)));
    if (!o.lite) k.add(m.quietMetal, at(pipe([[rAt(b) + t, -len * b, 0], [rAt(b) + t * 3, -len * b * 0.4, 0.02], [rt * 2.6, len * 0.16, 0.03]], t * 0.8)));
  }
  // chamber, injector dome and gimbal block
  k.add(m.quietMetal, at(lathe([[rt + wall, 0], [rt * 1.5, len * 0.07], [rt * 1.62, len * 0.12], [rt * 1.62, len * 0.3], [rt * 1.95, len * 0.31], [rt * 1.95, len * 0.35], [rt * 1.3, len * 0.42], [rt * 0.6, len * 0.45], [rt * 0.6, len * 0.52], [0, len * 0.52]], o.lite ? 16 : 32)));
  if (o.lite) return;
  k.add(m.quietMetal, at(torus(rt * 1.75, rt * 0.2, len * 0.1, 36)), at(torus(rt * 1.72, rt * 0.14, len * 0.24, 36)));
  // turbopump alongside, feed lines and actuators
  const px = rt * 3.4;
  k.add(m.quietDark, at(lathe([[0, -len * 0.04], [rt * 0.62, -len * 0.03], [rt * 0.62, len * 0.1], [rt * 0.95, len * 0.12], [rt * 0.95, len * 0.2], [rt * 0.7, len * 0.22], [rt * 0.7, len * 0.34], [rt * 0.4, len * 0.37], [0, len * 0.37]], 26).translate(px, 0, 0)));
  k.add(m.quietMetal, at(pipe([[px, len * 0.36, 0], [px * 0.9, len * 0.5, 0], [rt * 0.9, len * 0.5, 0.0]], rt * 0.3)), at(pipe([[px, 0.02 * len, rt * 0.6], [px * 0.85, -len * 0.07, rt * 1.2], [rt * 1.6, len * 0.09, rt * 0.7]], rt * 0.2)));
  for (const s of [1, -1]) k.add(m.quietMetal, at(rod([rAt(0.3) * 0.9 * Math.cos(2.4), -len * 0.3, s * rAt(0.3) * 0.9 * Math.sin(2.4)], [rt * 3 * Math.cos(2.4), len * 0.45, s * rt * 3 * Math.sin(2.4)], rt * 0.16)));
  if (o.full) {
    // extra plumbing for an engine seen on its own
    for (let i = 0; i < 6; i++) { const a = 0.9 + i * 0.8, c = Math.cos(a), s = Math.sin(a); k.add(i % 2 ? m.quietMetal : m.quietCopper, at(pipe([[c * rt * 1.95, len * 0.33, s * rt * 1.95], [c * rt * 2.5, len * 0.2, s * rt * 2.5], [c * (rt * 1.9), -len * 0.03, s * (rt * 1.9)], [c * rAt(0.18), -len * 0.18, s * rAt(0.18)]], rt * 0.07))); }
    for (const p of around(16, rt * 1.85)) k.add(m.quietMetal, at(new THREE.CylinderGeometry(rt * 0.09, rt * 0.09, len * 0.06, 6).translate(p.x, len * 0.335, p.z)));
    // second pump with its electric motor, as on Rutherford
    for (const s of [1, -1]) {
      const X = -rt * 1.4, Z = s * rt * 2.9;
      k.add(m.quietDark, at(lathe([[0, len * 0.02], [rt * 0.85, len * 0.02], [rt * 0.85, len * 0.36], [rt * 0.6, len * 0.4], [0, len * 0.4]], 28).translate(X, 0, Z)));
      k.add(m.quietMetal, at(torus(rt * 0.87, rt * 0.06, len * 0.1, 28).translate(X, 0, Z)), at(torus(rt * 0.87, rt * 0.06, len * 0.28, 28).translate(X, 0, Z)));
      k.add(m.quietMetal, at(lathe([[0, -len * 0.1], [rt * 0.6, -len * 0.08], [rt * 0.95, -len * 0.03], [rt * 0.6, len * 0.02], [0, len * 0.02]], 28).translate(X, 0, Z)));
      k.add(m.quietMetal, at(pipe([[X, -len * 0.09, Z], [X * 0.3, -len * 0.14, Z * 0.9], [rt * 0.6, len * 0.1, Z * 0.55]], rt * 0.22)));
    }
  }
}

/** Conduit running up the outside, with clamps and a tapered end. */
export function raceway(k: Kit, mat: THREE.Material, r: number, y0: number, y1: number, w: number, a: number, clamp = 1.5) {
  const m = mats(), d = w * 0.42, g = new THREE.Shape();
  g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.lineTo(w * 0.36, d); g.lineTo(-w * 0.36, d);
  // shape x -> round the body, shape y -> outwards, depth -> up
  k.add(mat, spun(new THREE.ExtrudeGeometry(g, { depth: y1 - y0 - w * 2, bevelEnabled: false }).applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1)).translate(r - 0.02, y0 + w, 0), a));
  for (const [y, s] of [[y0 + w, -1], [y1 - w, 1]] as const) k.add(mat, block(r, y + s * w * 0.45, a, d * 0.55, w * 0.9, w * 0.72, w * 0.1));
  for (let y = y0 + w * 1.5; y < y1 - w; y += clamp) k.add(m.quietMetal, block(r, y, a, d * 1.12, w * 0.14, w * 1.18, w * 0.03));
}

/**
 * Plate that wraps a round body. Rows are [height, half width, stand-off, thickness at the centre].
 * Hinge frame: +x points outwards, origin on the surface of a body of radius r.
 */
export function wrap(rows: [number, number, number, number][], r: number, cols = 14, edge = 0.25) {
  const pos: number[] = [], idx: number[] = [], w = cols + 1, R = rows.length;
  for (const side of [1, 0]) for (const [y, hw, off, th] of rows) for (let i = 0; i <= cols; i++) {
    const s = (i / cols) * 2 - 1, a = (s * hw) / r, rr = r + off + side * th * (edge + (1 - edge) * Math.sqrt(1 - s * s * 0.96));
    pos.push(Math.cos(a) * rr - r, y, Math.sin(a) * rr);
  }
  for (const side of [0, 1]) for (let j = 0; j < R - 1; j++) for (let i = 0; i < cols; i++) {
    const a = side * R * w + j * w + i, q = [a, a + w, a + 1, a + 1, a + w, a + w + 1];
    idx.push(...(side ? [q[0], q[2], q[1], q[3], q[5], q[4]] : q));
  }
  const wallTo = (a: number, b: number) => { const A = a + R * w, B = b + R * w; idx.push(a, b, A, b, B, A); };
  for (let j = 0; j < R - 1; j++) { wallTo((j + 1) * w, j * w); wallTo(j * w + cols, (j + 1) * w + cols); }
  for (let i = 0; i < cols; i++) { wallTo(i, i + 1); wallTo((R - 1) * w + i + 1, (R - 1) * w + i); }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [pos[i + 2] * 0.2, pos[i + 1] * 0.2])), 2));
  g.setIndex(idx);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  return smooth(g, 40);
}
/** Average normals across faces that meet at less than `deg`. */
export function smooth(g: THREE.BufferGeometry, deg: number) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), map = new Map<string, number[]>(), lim = Math.cos((deg * Math.PI) / 180);
  const key = (i: number) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); (map.get(k) ?? map.set(k, []).get(k)!).push(i); }
  const out = new Float32Array(p.count * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(n, i); s.set(0, 0, 0);
    for (const j of map.get(key(i))!) { b.fromBufferAttribute(n, j); if (b.dot(a) > lim) s.add(b); }
    s.normalize(); s.toArray(out, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}

/** Telescoping strut, one unit long: nested tubes with collars. Stretch it with scale.y. */
export function telescope(k: Kit, r: number, stages = 4) {
  const m = mats(), pts: [number, number][] = [];
  for (let i = 0; i < stages; i++) {
    const a = i / stages, b = (i + 1) / stages, q = r * (1 - i * 0.13);
    pts.push([q, a], [q, b - 0.018], [q * 1.12, b - 0.016], [q * 1.12, b], [q * 0.87, b]);
  }
  k.add(m.quietMetal, lathe([[0, 0], ...pts, [0, 1]], 24));
}

/** Titanium lattice fin: waffle grid in a frame, bowed to sit against the tank, hinge shaft on the inside. */
export function gridFin(k: Kit, mat: THREE.Material, w: number, h: number, d: number, n: number, bow = 0.1) {
  const t = Math.min(w, h) * 0.02, geos: THREE.BufferGeometry[] = [];
  const bar = (x0: number, z0: number, x1: number, z1: number, th: number, dd: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    geos.push(place(new THREE.BoxGeometry(L, dd, th, Math.max(2, Math.ceil(L / (h / 6))), 1, 1), (x0 + x1) / 2, 0, (z0 + z1) / 2, 0, -Math.atan2(z1 - z0, x1 - x0), 0));
  };
  const step = h / n;
  for (const s of [1, -1]) for (let i = -n * 3; i <= n * 4; i++) {
    const c = i * step;
    let a = -h / 2, b = h / 2;
    const p = -c / s, q = (w - c) / s;
    a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q));
    if (b - a < step * 0.1) continue;
    bar(c + s * a, a, c + s * b, b, t, d * 0.82);
  }
  bar(0, -h / 2, w, -h / 2, t * 1.8, d); bar(0, h / 2, w, h / 2, t * 1.8, d);
  bar(0, -h / 2, 0, h / 2, t * 2.4, d); bar(w, -h / 2, w, h / 2, t * 1.6, d);
  bar(0, 0, w * 0.55, 0, t * 3, d * 0.95); // spine that carries the hinge load
  for (const g of geos) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - 0.35 * (p.getX(i) / w)) - bow * (p.getZ(i) / (h / 2)) ** 2);
    g.computeVertexNormals();
  }
  k.add(mat, ...geos);
  k.add(mats().quietMetal, place(new THREE.CylinderGeometry(d * 0.75, d * 0.95, w * 0.3, 20), -w * 0.02, 0, 0, 0, 0, Math.PI / 2), place(new THREE.BoxGeometry(w * 0.16, d * 1.5, h * 0.36), 0, 0, 0));
}

/** Small thruster pack: a box with a row of nozzles. */
export function thrusters(k: Kit, r: number, y: number, a: number, s: number, dirs: [number, number][] = [[0, 1], [0, -1], [1, 0]]) {
  const m = mats();
  k.add(m.quietWhite, block(r, y, a, s * 0.55, s * 1.3, s, s * 0.12));
  for (const [tz, ty] of dirs) {
    const cone = new THREE.CylinderGeometry(s * 0.07, s * 0.17, s * 0.3, 18, 1, true);
    if (ty) cone.rotateX(ty > 0 ? Math.PI : 0).translate(s * 0.32, ty * s * 0.72, 0); else cone.rotateX(-tz * Math.PI / 2).translate(s * 0.32, 0, tz * s * 0.6);
    k.add(m.quietBell, spun(cone.translate(r, y, 0), a));
  }
}

/** Heat shield under the engines: panels, a collar round each engine, and the bolts. */
export function baseplate(k: Kit, r: number, y: number, holes: { x: number; z: number }[], hr: number, spokes = 8) {
  const m = mats();
  k.add(m.quietSoot, lathe([[0, y], [r, y - 0.02], [r, y + 0.25]].map(([a, b]): [number, number] => [a, b]).reverse() as [number, number][], 72));
  for (const p of holes) {
    k.add(m.quietDark, lathe([[hr * 1.02, y - 0.16], [hr * 1.1, y - 0.17], [hr * 1.22, y - 0.03], [hr * 1.24, y + 0.02]], 40).translate(p.x, 0, p.z));
    for (const q of around(12, hr * 1.18)) k.add(m.quietMetal, new THREE.CylinderGeometry(hr * 0.035, hr * 0.035, 0.05, 6).translate(p.x + q.x, y - 0.05, p.z + q.z));
  }
  for (const p of around(spokes, 0, TAU / spokes / 2)) k.add(m.quietDark, spun(new THREE.BoxGeometry(r * 0.94, 0.05, 0.05).translate(r * 0.5, y - 0.03, 0), p.a));
}
/** Row of evenly spaced bolts round a flange. */
export function bolts(k: Kit, r: number, y: number, n: number, s: number) {
  const m = mats();
  for (const p of around(n, r)) k.add(m.quietMetal, new THREE.CylinderGeometry(s, s, s * 1.6, 6).translate(p.x, y, p.z));
}
/** Ring frame standing proud of the skin. */
export const hoop = (r: number, y: number, h: number, out: number, seg = 96) => lathe([[r - 0.01, y - h / 2], [r + out, y - h / 2 + out * 0.4], [r + out, y + h / 2 - out * 0.4], [r - 0.01, y + h / 2]], seg);

/** Cross-sections of an aerofoil between chord fractions c0 and c1. Sections: [x along the span, leading y, trailing y, z, thickness ratio]. */
export function foil(secs: [number, number, number, number, number][], c0 = 0, c1 = 1, n = 22) {
  const thick = (c: number) => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
  const loop: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const c = c0 + (c1 - c0) * (0.5 - 0.5 * Math.cos((i / n) * Math.PI)); loop.push([c, thick(c)]); }
  for (let i = n; i >= 0; i--) { const c = c0 + (c1 - c0) * (0.5 - 0.5 * Math.cos((i / n) * Math.PI)); loop.push([c, -thick(c) * 0.75]); }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], w = loop.length;
  for (const [x, le, te, z, t] of secs) for (const [c, h] of loop) { pos.push(x, le + (te - le) * c, z + h * t * (le - te)); uv.push(x * 0.25, (le + (te - le) * c) * 0.25); }
  const flip = secs[secs.length - 1][0] < secs[0][0];
  const tri = (a: number, b: number, c: number) => idx.push(...(flip ? [a, c, b] : [a, b, c]));
  for (let j = 0; j < secs.length - 1; j++) for (let i = 0; i < w; i++) { const a = j * w + i, b = j * w + ((i + 1) % w); tri(a, a + w, b); tri(b, a + w, b + w); }
  for (let i = 1; i < w - 1; i++) { tri(0, i, i + 1); const e = (secs.length - 1) * w; tri(e, e + i + 1, e + i); }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  return smooth(g, 35);
}
