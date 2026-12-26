import * as THREE from 'three';
import { around, beam, engine, lattice, mats, spun, type Craft, type Piece } from './craft';
import { Kit, fin, lathe, ogive, place, ring, seam } from './kit';

/** Rockets whose lower stage comes home. Dimensions in metres, from published figures. */

const pipes = (k: Kit, m: THREE.Material, r: number, y0: number, y1: number, w: number, at: number[]) => {
  for (const a of at) k.add(m, spun(new THREE.BoxGeometry(w * 0.45, y1 - y0, w).translate(r + w * 0.12, (y0 + y1) / 2, 0), a));
};
const seams = (ink: number[], r: number, y0: number, y1: number, n: number, off = 0.2, pieces = 6) => {
  for (let i = 0; i < n; i++) seam(r, y0, y1, (i / n) * Math.PI * 2 + off, ink, pieces);
};
/** A piece hinged at `hinge`, turned to face azimuth `a`. Its own +x points outwards. */
const hinged = (g: THREE.Group, r: number, y: number, a: number) => {
  const outer = new THREE.Group();
  outer.rotation.y = -a;
  outer.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
  const inner = new THREE.Group();
  inner.name = 'hinge';
  inner.add(g);
  outer.add(inner);
  return outer;
};
/** Swing every hinge in a named family: 0 = stowed, 1 = out. */
export function swing(get: (n: string) => THREE.Group, name: string, n: number, angle: number) {
  for (let i = 0; i < n; i++) get(`${name}${i}`).children[0].rotation.z = angle;
}

/** Falcon 9: 70 m tall, 3.7 m across, nine engines, four legs, four lattice fins. */
export function falcon9(): Craft {
  const m = mats(), r = 1.83, top = 47.7;
  const b = new Kit(), ink: number[] = [];
  b.add(m.soot, lathe([[r, 2.2], [r, 22]]));
  b.add(m.white, lathe([[r, 22], [r, 41.2]]));
  b.add(m.black, lathe([[r + 0.02, 41.2], [r + 0.02, top], [r - 0.1, top], [r - 0.1, 42]]));
  b.add(m.dark, lathe([[r + 0.06, 0.15], [r + 0.06, 2.2], [r, 2.25]]), lathe([[0, 0.5], [r, 0.2]]));
  pipes(b, m.white, r, 3, 41, 0.42, [2.4]);
  engine(b, 0, 0.1, 0, 0.47, 1.35);
  for (const p of around(8, 1.25, 0.39)) engine(b, p.x, 0.1, p.z, 0.47, 1.35);
  for (const y of [2.2, 13, 22, 26, 41.2, 44.5]) ring(r + 0.02, y, 64, ink);
  seams(ink, r, 2.2, 41, 4, 0.3, 9);
  const u = new Kit(), uk: number[] = [];
  u.add(m.white, lathe([[r, top + 0.02], [r, 56.7]]));
  u.add(m.white, lathe([[r, 56.4], [r + 0.02, 56.7], [2.6, 58.6], [2.6, 63.9], ...ogive(2.6, 63.9, 5.9, 0.35).slice(1)]));
  u.add(m.metal, lathe([[0.2, top - 0.5], [r - 0.2, top + 0.02]]));
  engine(u, 0, top - 0.8, 0, 1.25, 2.9);
  for (const y of [top + 1, 52, 56.6, 58.6, 63.9]) ring(y > 57 ? 2.6 : r, y, 64, uk);
  seams(uk, 2.6, 58.6, 63.9, 2, 0.5, 5);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: u.build(), ink: uk } };
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const l = new Kit(); // folded flat against the tank, foot up
    const s = new THREE.Shape([[-0.95, 0], [0.95, 0], [0.62, 5], [0.34, 9.2], [-0.34, 9.2], [-0.62, 5]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
    l.add(m.black, g.rotateY(Math.PI / 2).translate(0.02, 0, 0));
    l.add(m.dark, place(new THREE.CylinderGeometry(0.5, 0.42, 0.24, 24), 0.12, 9.25, 0, 0, 0, Math.PI / 2 - 0.35));
    pieces[`leg${i}`] = { group: hinged(l.build(), r + 0.06, 1.25, a), on: 'booster' };
    const st = new Kit();
    st.add(m.metal, new THREE.CylinderGeometry(0.13, 0.13, 1, 12).translate(0, 0.5, 0));
    pieces[`strut${i}`] = { group: hinged(st.build(), r + 0.06, 6.2, a), on: 'booster' };
    const gf = new Kit();
    lattice(gf, m.metal, 1.35, 1.15, 0.22, 6);
    gf.add(m.metal, new THREE.BoxGeometry(0.34, 0.3, 0.4).translate(-0.05, 0, 0));
    pieces[`grid${i}`] = { group: hinged(gf.build(), r + 0.12, 45.6, a), on: 'booster' };
  }
  return { root: new THREE.Group(), pieces, min: -1.4, max: 69.8, k: 0.88 };
}
/** Legs down (0..1), with the strut always reaching from tank to leg. */
export function falconLegs(get: (n: string) => THREE.Group, k: number) {
  const open = k * 1.98;
  for (let i = 0; i < 4; i++) {
    get(`leg${i}`).children[0].rotation.z = -open;
    // attachment two thirds of the way down the leg, seen from the strut's own hinge
    const x = Math.sin(open) * 6, y = 1.25 + Math.cos(open) * 6 - 6.2;
    const h = get(`strut${i}`).children[0];
    h.rotation.z = -Math.atan2(x, y);
    h.scale.y = Math.max(0.02, Math.hypot(x, y));
    get(`strut${i}`).visible = k > 0.03;
  }
}

/** New Glenn: 98 m tall, 7 m across, seven engines, six legs, four fins, two strakes. */
export function newGlenn(): Craft {
  const m = mats(), r = 3.5, top = 57.5;
  const b = new Kit(), ink: number[] = [];
  b.add(m.white, lathe([[r, 10.6], [r, 50.6]]));
  b.add(m.dark, lathe([[r + 0.02, 50.6], [r + 0.02, top], [r - 0.2, top], [r - 0.2, 52]]));
  // wider aft module that carries engines and legs
  b.add(m.white, lathe([[4.25, 0.6], [4.25, 7.8], [r, 10.6]]));
  b.add(m.dark, lathe([[4.3, 0], [4.3, 0.6], [4.25, 0.62]]), lathe([[0, 0.8], [4.2, 0.1]]));
  engine(b, 0, 0.6, 0, 0.95, 2.5);
  for (const p of around(6, 2.6, 0.2)) engine(b, p.x, 0.6, p.z, 0.95, 2.5);
  for (const a of [0.0, Math.PI]) { // strakes give lift on the way down
    const s = fin([[0, 17.5], [3.1, 7.2], [3.1, 1.1], [0, 1.1]], 0.36).translate(4.05, 0, 0);
    b.add(m.white, spun(s, a));
  }
  pipes(b, m.white, r, 11, 50, 0.7, [1.2, 1.2 + Math.PI]);
  for (const y of [7.8, 10.6, 20, 30, 40, 50.6]) ring(y < 8 ? 4.26 : r, y, 72, ink);
  seams(ink, r, 10.6, 50.6, 6, 0.4, 8);
  const u = new Kit(), uk: number[] = [];
  u.add(m.white, lathe([[r, top + 0.03], [r, 78.4]]), lathe([[r, 78.4], [r, 86], ...ogive(r, 86, 12, 0.4).slice(1)]));
  u.add(m.metal, lathe([[0.4, top - 1], [r - 0.3, top + 0.03]]));
  for (const x of [-1.5, 1.5]) engine(u, x, top - 1.2, 0, 1.15, 2.8);
  for (const y of [top + 1.4, 66, 73, 78.4, 86]) ring(r + 0.01, y, 72, uk);
  seams(uk, r, top + 1, 78, 6, 0.4, 5); seams(uk, r, 79, 86, 2, 0.9, 4);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: u.build(), ink: uk } };
  for (let i = 0; i < 4; i++) {
    const f = new Kit();
    f.add(m.white, fin([[0, -1.9], [3.3, -1.5], [3.3, 0.4], [0, 1.9]], 0.3));
    pieces[`fin${i}`] = { group: hinged(f.build(), r + 0.05, 53.6, (i / 4) * Math.PI * 2 + Math.PI / 4), on: 'booster' };
  }
  for (let i = 0; i < 6; i++) {
    const l = new Kit(); // folds up flat against the aft module
    l.add(m.dark, new THREE.BoxGeometry(0.42, 6.2, 1.25).translate(0.12, 3.1, 0), place(new THREE.CylinderGeometry(0.85, 0.7, 0.4, 24), 0.2, 6.35, 0, 0, 0, Math.PI / 2 - 0.5));
    pieces[`leg${i}`] = { group: hinged(l.build(), 4.24, 1.2, (i / 6) * Math.PI * 2 + Math.PI / 6), on: 'booster' };
  }
  return { root: new THREE.Group(), pieces, min: -2, max: 98, k: 0.64 };
}

/** Long March 10B: 5 m across, seven engines, lattice fins, and hooks instead of legs. */
export function longMarch(): Craft {
  const m = mats(), r = 2.5, top = 45;
  const b = new Kit(), ink: number[] = [];
  b.add(m.white, lathe([[r, 2.6], [r, 39.2]]));
  b.add(m.metal, lathe([[r + 0.01, 39.2], [r + 0.01, top], [r - 0.15, top], [r - 0.15, 40]]));
  b.add(m.dark, lathe([[r + 0.12, 0.2], [r + 0.12, 2.4], [r, 2.65]]), lathe([[0, 0.5], [r, 0.25]]));
  engine(b, 0, 0.2, 0, 0.72, 2);
  for (const p of around(6, 1.68, 0.1)) engine(b, p.x, 0.2, p.z, 0.72, 2);
  pipes(b, m.white, r, 3, 39, 0.55, [1.1, 1.1 + Math.PI]);
  for (const y of [2.6, 12, 21, 30, 39.2, 42]) ring(r + 0.01, y, 64, ink);
  seams(ink, r, 2.6, 39, 5, 0.4, 8);
  const u = new Kit(), uk: number[] = [];
  u.add(m.white, lathe([[r, top + 0.03], [r, 57], [2.62, 57.4], [2.62, 63], ...ogive(2.62, 63, 7.2, 0.45).slice(1)]));
  u.add(m.metal, lathe([[0.4, top - 1], [r - 0.3, top + 0.03]]));
  engine(u, 0, top - 1.2, 0, 1.1, 2.6);
  for (const y of [top + 1, 51, 57.2, 63]) ring(y > 57 ? 2.63 : r, y, 64, uk);
  seams(uk, r, top + 1, 57, 5, 0.4, 4); seams(uk, 2.63, 57.4, 63, 2, 0.8, 4);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: u.build(), ink: uk } };
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const gf = new Kit();
    lattice(gf, m.metal, 2, 1.7, 0.26, 6);
    pieces[`grid${i}`] = { group: hinged(gf.build(), r + 0.12, 42.6, a), on: 'booster' };
    const h = new Kit(); // arm with an upturned hook at the end
    h.add(m.metal, new THREE.BoxGeometry(0.36, 3.1, 0.6).translate(0.05, 1.55, 0), new THREE.BoxGeometry(0.95, 0.42, 0.6).translate(-0.28, 3.1, 0), new THREE.BoxGeometry(0.3, 0.9, 0.6).translate(-0.72, 2.7, 0));
    pieces[`hook${i}`] = { group: hinged(h.build(), r + 0.2, 36.2, (i / 4) * Math.PI * 2), on: 'booster' };
  }
  return { root: new THREE.Group(), pieces, min: -2, max: 70.2, k: 0.88 };
}

/** Electron: 1.2 m across, nine engines, carbon black with a pale oxygen tank. */
export function electron(): Craft {
  const m = mats(), r = 0.6, top = 12.1;
  const b = new Kit(), ink: number[] = [];
  b.add(m.carbon, lathe([[r, 0.35], [r, 4.4]]), lathe([[r, 10], [r, top], [r - 0.04, top], [r - 0.04, 10.6]]));
  b.add(m.white, lathe([[r + 0.002, 4.4], [r + 0.002, 10]]));
  b.add(m.dark, lathe([[r + 0.03, 0], [r + 0.03, 0.34], [r, 0.36]]), lathe([[0, 0.1], [r, 0.02]]));
  pipes(b, m.black, r, 0.5, 11.6, 0.15, [1.3, 1.3 + Math.PI]);
  for (const p of around(8, 0.4, 0.2).slice(1)) engine(b, p.x, 0.02, p.z, 0.13, 0.36);
  engine(b, 0, 0.02, 0, 0.13, 0.36);
  for (const y of [0.35, 2.4, 4.4, 7.2, 10, 11.2]) ring(r + 0.004, y, 64, ink);
  seams(ink, r, 0.4, 11.8, 3, 0.4, 9);
  const u = new Kit(), uk: number[] = [];
  u.add(m.carbon, lathe([[r, top + 0.01], [r, 14.5], [r + 0.02, 14.6], [r + 0.02, 15.4], ...ogive(r + 0.02, 15.4, 1.65, 0.07).slice(1)]));
  u.add(m.metal, lathe([[0.08, top - 0.2], [r - 0.05, top + 0.01]]));
  engine(u, 0, top - 0.25, 0, 0.3, 0.8);
  for (const y of [top + 0.2, 13.3, 14.55, 15.4]) ring(r + 0.02, y, 64, uk);
  seams(uk, r + 0.02, 14.6, 15.4, 2, 0.8, 3);
  // The one engine whose story continues.
  const one = new Kit(), p = around(8, 0.4, 0.2)[0];
  engine(one, 0, 0, 0, 0.13, 0.36);
  one.add(m.metal, new THREE.CylinderGeometry(0.035, 0.035, 0.22, 14).translate(0.09, 0.1, 0), new THREE.CylinderGeometry(0.035, 0.035, 0.22, 14).translate(-0.09, 0.1, 0));
  const og = one.build();
  const g = new THREE.Group();
  g.position.set(p.x, 0.02, p.z);
  g.add(og);
  return { root: new THREE.Group(), pieces: { booster: { group: b.build(), ink }, upper: { group: u.build(), ink: uk }, one: { group: g } }, min: -0.36, max: 17.05, k: 3.55 };
}

/** New Shepard: booster with ring fin and four legs, crew capsule on top. */
export function newShepard(): Craft {
  const m = mats(), r = 1.9, top = 15.2;
  const b = new Kit(), ink: number[] = [];
  b.add(m.white, lathe([[r, 1.6], [r, 12.2]]));
  b.add(m.dark, lathe([[r, 0.9], [r, 1.6]]), lathe([[0, 1.2], [r, 0.9]]), lathe([[r, 12.2], [r - 0.5, 12.9], [r - 0.5, 14.6], [0, 14.6]]));
  // ring fin held on wedge fins round the top
  b.add(m.white, lathe([[r + 0.02, 13.5], [r + 0.02, top], [r - 0.14, top], [r - 0.14, 13.5], [r + 0.02, 13.5]]));
  for (const p of around(8, 0, 0.2)) b.add(m.metal, spun(new THREE.BoxGeometry(0.7, 1.9, 0.16).translate(r - 0.4, 13.4, 0), p.a));
  for (const p of around(4, 0, 0)) b.add(m.white, spun(fin([[0, 4.6], [1.25, 3.2], [1.25, 1.5], [0, 1.3]], 0.16).translate(r - 0.03, 0, 0), p.a));
  engine(b, 0, 1.3, 0, 0.55, 1.4);
  pipes(b, m.white, r, 2, 12, 0.34, [0.9, 0.9 + Math.PI]);
  for (const y of [1.6, 4.8, 8.4, 12.2]) ring(r + 0.005, y, 64, ink);
  seams(ink, r, 1.8, 12, 4, 0.4, 6);
  const c = new Kit(), ck: number[] = [];
  c.add(m.white, lathe([[0, top + 0.02], [1.6, top + 0.04], ...new THREE.CatmullRomCurve3([[1.6, 0.04], [1.88, 0.32], [1.9, 0.8], [1.66, 2.3], [1.22, 3.35], [0.62, 3.87], [0, 4]].map(([x, y]) => new THREE.Vector3(x, top + y, 0))).getPoints(48).map((p): [number, number] => [p.x, p.y]).slice(1)]));
  for (const p of around(6, 0, 0.26)) { // very large windows
    const w = new THREE.Shape();
    w.absellipse(0, 0, 0.42, 0.62, 0, Math.PI * 2);
    c.add(m.glass, spun(place(new THREE.ExtrudeGeometry(w, { depth: 0.07, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.03 }), 1.72, top + 1.75, 0, 0, Math.PI / 2, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(1.7, top + 1.75, 0).multiply(new THREE.Matrix4().makeRotationZ(0.17)).multiply(new THREE.Matrix4().makeTranslation(-1.72, -top - 1.75, 0))), p.a));
  }
  ring(1.9, top + 0.5, 64, ck); ring(1.13, top + 3.5, 48, ck); ring(1.65, top + 2.4, 56, ck);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: c.build(), ink: ck } };
  for (let i = 0; i < 4; i++) {
    const l = new Kit();
    l.add(m.metal, new THREE.BoxGeometry(0.16, 2.5, 0.34).translate(0.02, 1.25, 0), place(new THREE.CylinderGeometry(0.34, 0.28, 0.12, 20), 0.05, 2.55, 0, 0, 0, Math.PI / 2 - 0.55));
    pieces[`leg${i}`] = { group: hinged(l.build(), r + 0.02, 1.5, (i / 4) * Math.PI * 2 + Math.PI / 4), on: 'booster' };
  }
  return { root: new THREE.Group(), pieces, min: -0.1, max: 19.2, k: 3.1 };
}

/** Starship: 124.4 m tall, 9 m across, 33 engines below, flaps and heat tiles above. */
export function starship(): Craft {
  const m = mats(), r = 4.5, top = 72.3;
  const b = new Kit(), ink: number[] = [];
  b.add(m.steel, lathe([[r, 3.4], [r, 67.6]]));
  b.add(m.dark, lathe([[r + 0.08, 0.2], [r + 0.08, 3.4], [r, 3.5]]), lathe([[0, 0.6], [r, 0.3]]));
  // open truss between the stages
  b.add(m.metal, lathe([[r, 67.6], [r + 0.06, 67.7], [r + 0.06, 68.1], [r - 0.2, 68.1]]), lathe([[r - 0.2, 71.9], [r + 0.04, 71.9], [r + 0.04, top], [r - 0.2, top]]), lathe([[0, 69.6], [2.4, 69.2], [r - 0.2, 67.8]]));
  const tr = around(24, r - 0.1);
  tr.forEach((p, i) => { const q = tr[(i + 1) % 24]; b.add(m.quietMetal, i % 2 ? beam([p.x, 68, p.z], [q.x, 72, q.z], 0.13) : beam([p.x, 72, p.z], [q.x, 68, q.z], 0.13)); });
  for (const [n, rr, o] of [[3, 0.85, 0], [10, 2.35, 0.1], [20, 3.85, 0]] as const) for (const p of around(n, rr, o)) engine(b, p.x, 0.5, p.z, 0.58, 1.9, true, 20);
  for (const a of [0.55, 2.59, 3.69, 5.73]) b.add(m.steel, spun(new THREE.CapsuleGeometry(0.62, 19, 4, 14).scale(0.75, 1, 1).translate(r + 0.12, 12.6, 0), a));
  for (const a of [0, Math.PI]) b.add(m.metal, spun(new THREE.BoxGeometry(2.1, 0.7, 0.9).translate(r + 0.95, 63.6, 0), a)); // the pins the tower holds
  pipes(b, m.steel, r, 4, 66, 0.6, [Math.PI / 2]);
  for (let y = 3.4; y < 67; y += 7.1) ring(r, y, 80, ink);
  seams(ink, r, 3.4, 67, 5, 0.3, 14);

  const s = new Kit(), sk: number[] = [], sb = top + 0.05, nose = sb + 33.5;
  const hull: [number, number][] = [[r, sb], [r, nose], ...ogive(r, nose, 18.55, 1.1).slice(1)];
  const half = (from: number) => new THREE.LatheGeometry(hull.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), 48, from, Math.PI);
  s.add(m.steel, half(-Math.PI / 2 + Math.PI));  // LatheGeometry measures from +z towards +x
  s.add(m.tiles, half(-Math.PI / 2));
  s.add(m.dark, lathe([[0, sb + 1.6], [r - 0.2, sb + 0.3]]));
  for (const p of around(3, 1.05, 0.5)) engine(s, p.x, sb + 1.3, p.z, 0.6, 1.9);
  for (const p of around(3, 2.75, 1.55)) engine(s, p.x, sb + 1.6, p.z, 1.15, 2.9);
  for (const y of [sb + 1.5, sb + 9, sb + 17, sb + 25, nose]) ring(r, y, 80, sk);
  seam(r, sb, nose, 0, sk, 9); seam(r, sb, nose, Math.PI, sk, 9);
  seams(sk, r, sb, nose, 4, 0.8, 9);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: s.build(), ink: sk } };
  for (let i = 0; i < 3; i++) { // three lattice fins, uneven spacing
    const g = new Kit();
    lattice(g, m.metal, 4.6, 3.9, 0.55, 6);
    pieces[`grid${i}`] = { group: hinged(g.build(), r + 0.1, 64.9, [Math.PI / 2, -0.42, Math.PI + 0.42][i]), on: 'booster' };
  }
  [0, 1].forEach((i) => {
    const aft = new Kit(), fwd = new Kit();
    const A: [number, number][] = [[0, 13.6], [1.9, 11], [4.3, 5.2], [4.3, 0], [0, 0]], F: [number, number][] = [[0, 7.8], [1.5, 6.4], [2.7, 2.6], [2.7, 0], [0, 0]];
    // tiles on the belly side, bare steel on the back
    const z = i ? -0.17 : 0.17;
    aft.add(m.tiles, fin(A, 0.32).translate(0, 0, z)); aft.add(m.steel, fin(A, 0.32).translate(0, 0, -z));
    fwd.add(m.tiles, fin(F, 0.26).translate(0, 0, z * 0.8)); fwd.add(m.steel, fin(F, 0.26).translate(0, 0, -z * 0.8));
    const a = i ? Math.PI : 0;
    pieces[`aft${i}`] = { group: hinged(aft.build(), r - 0.02, sb + 1, a), on: 'upper' };
    pieces[`fwd${i}`] = { group: hinged(fwd.build(), r - 0.55, sb + 36.4, a), on: 'upper' };
  });
  return { root: new THREE.Group(), pieces, min: -1.5, max: 124.4, k: 0.52 };
}
