import * as THREE from 'three';
import { beam, engine, mats, spun, type Craft, type Piece } from './craft';
import { Kit, fin, lathe, place, ring } from './kit';

/** Loft: closed cross-sections stacked along y. Each section is a rounded square. */
function loft(rows: { y: number; w: number; n: number }[], seg = 96) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  rows.forEach((s, j) => {
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
      const f = 1 / Math.pow(Math.pow(Math.abs(c), s.n) + Math.pow(Math.abs(d), s.n), 1 / s.n);
      pos.push(c * f * s.w, s.y, d * f * s.w);
      uv.push(i / seg, j / (rows.length - 1));
    }
  });
  const w = seg + 1;
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * w + i;
    idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** DC-X: 12 m tall, 4.1 m across the base, a rounded square that narrows to a blunt cone. */
export const dcxWidth = (y: number) => (y < 3.2 ? 2.05 - y * 0.055 : y < 9.6 ? 1.874 - (y - 3.2) * 0.152 : 0.9 * Math.sqrt(Math.max(0.00001, 1 - Math.pow((y - 9.6) / 2.4, 1.25))) * (1 - 0.18 * (y - 9.6) / 2.4));
export function dcx(): Craft {
  const m = mats(), k = new Kit(), ink: number[] = [];
  const sq = (y: number) => 5.5 - 3.4 * Math.min(1, y / 8.5);
  const span = (a: number, b: number, n: number, o = 0) => loft(Array.from({ length: n + 1 }, (_, i) => { const y = a + ((b - a) * i) / n; return { y, w: dcxWidth(y) + o, n: sq(y) }; }));
  k.add(m.white, span(0.5, 9.6, 26));
  const N = 30; // finer steps towards the tip
  k.add(m.white, loft(Array.from({ length: N + 1 }, (_, i) => { const y = 9.6 + 2.4 * (1 - Math.pow(1 - i / N, 2)); return { y, w: dcxWidth(y), n: 2.1 }; })));
  k.add(m.black, span(9.35, 9.55, 2, 0.012));
  k.add(m.dark, loft([{ y: 0.5, w: 2.022, n: 5.4 }, { y: 0.24, w: 1.92, n: 5 }, { y: 0.2, w: 0.01, n: 5 }]));
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) engine(k, x * 0.86, 0.32, z * 0.86, 0.5, 0.95);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    // body flap beside the base, and a dark access panel above it
    k.add(m.carbon, spun(place(new THREE.BoxGeometry(0.06, 1.35, 1.5), 1.965, 1.5, 0, 0, 0, 0.055), a));
    k.add(m.metal, spun(place(new THREE.BoxGeometry(0.05, 0.5, 0.36), 1.62, 5.2, 0, 0, 0, 0.151), a));
    const c = a + Math.PI / 4, q = (r: number, y: number): [number, number, number] => [Math.cos(c) * r, y, Math.sin(c) * r];
    k.add(m.metal, beam(q(2.0, 0.42), q(2.42, -1.12), 0.075), beam(q(1.55, 0.3), q(2.36, -0.9), 0.05));
    k.add(m.dark, place(new THREE.CylinderGeometry(0.27, 0.34, 0.14, 24), q(2.44, 0)[0], -1.16, q(2.44, 0)[2]));
  }
  for (const y of [0.5, 2.5, 4.6, 6.8, 9.6]) {
    const w = dcxWidth(y), n = sq(y);
    for (let i = 0; i < 72; i++) for (const j of [i, i + 1]) {
      const a = (j / 72) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), f = w / Math.pow(Math.abs(c) ** n + Math.abs(d) ** n, 1 / n);
      ink.push(c * f, y, d * f);
    }
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 14; j++) for (const t of [0, 0.72]) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, y = 0.5 + (j + t) * 0.65, n = sq(y), c = Math.cos(a), d = Math.sin(a), f = dcxWidth(y) / Math.pow(Math.abs(c) ** n + Math.abs(d) ** n, 1 / n);
    ink.push(c * f, y, d * f);
  }
  return { root: new THREE.Group(), pieces: { body: { group: k.build(), ink } }, min: -1.24, max: 12, k: 3.8 };
}

/**
 * SpaceShipOne: 8.5 m long, 8.2 m span, 1.52 m body. Modelled nose up, belly
 * towards -z. The rear half of the wing and both tail booms fold about one hinge.
 */
export const SS1 = { hingeY: 2.05, hingeZ: 0.34 };
export function spaceShipOne(): Craft {
  const m = mats(), b = new Kit(), ink: number[] = [], R = 0.76;
  const prof: [number, number][] = [[0.4, 0.55], [0.46, 0.9], [0.56, 1.6], [0.68, 2.5], [R, 3.4], [R, 4.6], [0.735, 5.4], [0.665, 6.2], [0.55, 6.95], [0.39, 7.6], [0.23, 8.1], [0.09, 8.4], [0.01, 8.5]];
  const curve = new THREE.CatmullRomCurve3(prof.map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const pts = curve.getPoints(70).map((p): [number, number] => [p.x, p.y]);
  const cut = pts.findIndex((p) => p[1] > 7.75);
  b.add(m.white, lathe(pts.slice(0, cut + 1), 72));
  b.add(m.red, lathe(pts.slice(cut), 72));
  b.add(m.dark, lathe([[0, 0.7], [0.4, 0.56]]));
  engine(b, 0, 0.7, 0, 0.36, 0.7);
  const radius = (y: number) => { let i = pts.findIndex((p) => p[1] > y); i = Math.max(1, i); return pts[i][0]; };
  // the round windows that make the nose unmistakable
  for (const [y, a] of [[6.35, 0], [6.35, 0.75], [6.35, -0.75], [6.95, 0.42], [6.95, -0.42], [5.75, 0.4], [5.75, -0.4], [5.75, 1.15], [5.75, -1.15], [6.95, 1.2], [6.95, -1.2], [6.35, 1.5], [6.35, -1.5]]) {
    const r = radius(y), slope = (radius(y + 0.1) - radius(y - 0.1)) / 0.2;
    const g = new THREE.CylinderGeometry(0.125, 0.125, 0.05, 24).rotateZ(Math.PI / 2).applyMatrix4(new THREE.Matrix4().makeRotationZ(-slope)).translate(r - 0.008, y, 0);
    b.add(m.glass, spun(g, Math.PI / 2 + a));
  }
  // fixed front half of the wing, high on the body
  const T = 0.2;
  const wing = (s: number) => fin([[0, 2.05], [s * 2.55, 2.05], [s * 2.55, 2.75], [s * 0.66, 4.35], [0, 4.45]], T).translate(0, 0, SS1.hingeZ);
  b.add(m.white, wing(1), wing(-1));
  for (const s of [1, -1]) b.add(m.red, beam([s * 0.7, 4.34, SS1.hingeZ], [s * 2.55, 2.76, SS1.hingeZ], 0.11));
  for (const y of [1.6, 2.9, 4.1, 5.2, 7.75]) ring(radius(y), y, 56, ink);

  const t = new Kit(); // tail: origin on the hinge line
  t.add(m.white, fin([[-2.55, -0.02], [2.55, -0.02], [2.55, -1.15], [1.1, -1.25], [-1.1, -1.25], [-2.55, -1.15]], T * 0.9));
  for (const s of [1, -1]) {
    const x = s * 2.68;
    t.add(m.white, new THREE.CapsuleGeometry(0.17, 2.9, 6, 18).translate(x, -0.75, 0));
    // tall fins, above and below the boom
    const f = fin([[0.18, 0.2], [0.9, -1.35], [1.16, -2.5], [0.98, -2.95], [0, -2.55], [-0.72, -2.95], [-0.86, -2.55], [-0.3, -1.1], [-0.16, 0.2]], 0.1).rotateY(-Math.PI / 2);
    t.add(m.white, f.translate(x, 0, 0));
    t.add(m.white, fin([[0, -1.35], [s * 1.36, -1.8], [s * 1.36, -2.35], [0, -2.35]], 0.09).translate(x, 0, 0.1));
    t.add(m.red, beam([x + s * 0.12, -1.38, 0.1], [x + s * 1.36, -1.8, 0.1], 0.05));
  }
  const inner = new THREE.Group(), tail = new THREE.Group();
  inner.name = 'hinge';
  inner.add(t.build());
  tail.add(inner);
  tail.position.set(0, SS1.hingeY, SS1.hingeZ);
  const pieces: Record<string, Piece> = { body: { group: b.build(), ink }, tail: { group: tail, on: 'body' } };
  return { root: new THREE.Group(), pieces, min: -0.95, max: 8.5, k: 5.2 };
}
/** 0 = gliding, 1 = folded up 70 degrees for the fall. */
export const feather = (tail: THREE.Group, k: number) => { tail.children[0].rotation.x = -k * THREE.MathUtils.degToRad(70); };
