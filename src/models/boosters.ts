import * as THREE from 'three';
import { around, mats, spun, type Craft, type Piece } from './craft';
import { Kit, fin, lathe, ogive, place, ring, seam } from './kit';
import { baseplate, block, bolts, gridFin, hoop, motor, raceway, rod, shell, telescope, thrusters, torus, wrap } from './parts';
import { Skin, soot, speck, unwrap } from './skin';

/**
 * Rockets whose lower stage comes home. Dimensions in metres, from published
 * figures; surface detail follows photographs of flown vehicles.
 */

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

/** Falcon 9: 70 m tall, 3.7 m across, nine engines, four legs, four lattice fins. Shown as a much-flown booster. */
export function falcon9(): Craft {
  const m = mats(), r = 1.83, top = 47.7;
  const b = new Kit(), ink: number[] = [];
  // Tanks: soot low down, a cleaner band where frost sat, then grey streaks to the top.
  const tank = new Skin(r, 2.2, 41.2, '#dcdcda', 0.4, 512, 4096)
    .rings(4.6, 40, 2.95, 0.5, 2, 0.14).ring(14.6, -0.7, 3, 0.35).ring(17.2, -0.7, 3, 0.35).ribs(2.4, 4.4, 128, 0.25)
    .text('SPACEX', 2.4, 25.5, 2.5, { up: 1, color: '#2a3c5c', weight: 700, gap: 0.14 });
  for (let i = 0; i < 26; i++) tank.patch(speck(i) * 6.28, 3 + speck(i + 40) * 37, 0.25 + speck(i + 80) * 0.4, 0.3 + speck(i + 120) * 0.5, { depth: 0.2, edge: 0.22, round: 0.3 });
  tank.grime(soot(2.2, 14.6, 1.02, 0.25)).grime(soot(41, 20.4, 0.66, 0.9), [58, 54, 51]).grime(soot(41.2, 33, 0.55, 0.5), [30, 28, 27])
    .grime((u, y, n) => (y > 14 && y < 21 ? 0.2 * n.streak(u, y) : 0), [120, 112, 104]);
  b.add(tank.material({ clearcoat: 0.35, clearcoatRoughness: 0.35 }), shell([[r, 2.2], [r, 41.2]], 2.2, 41.2));
  const inter = new Skin(r, 41.2, top, '#17181a', 0.5, 512, 512).rivets(41.6, 0.12).rivets(44.4, 0.12).rivets(47.2, 0.12).ring(44.2, -0.5, 2, 0.3);
  for (const a of [0.2, 1.8, 3.3, 5]) inter.patch(a, 43.2, 0.7, 0.9, { depth: 0.3, round: 0.3, edge: 0.4 });
  inter.flag(2.4, 46.2, 1.5).grime(soot(41.2, 47.7, 0.4, 0.2), [70, 66, 62]);
  b.add(inter.material({ clearcoat: 0.6, clearcoatRoughness: 0.35 }), shell([[r + 0.02, 41.2], [r + 0.02, top]], 41.2, top));
  b.add(m.black, lathe([[r + 0.02, top], [r - 0.1, top], [r - 0.1, 42]]));
  bolts(b, r + 0.03, top - 0.1, 48, 0.03); bolts(b, r + 0.03, 41.35, 48, 0.03);
  // Engine section
  const aft = new Skin(r + 0.06, 0.1, 2.25, '#1b1c1e', 0.62, 512, 256).rivets(2.1, 0.1).rivets(0.3, 0.1).ring(1.2, -0.5, 1, 0.3);
  for (const p of around(8, 0, 0.39)) aft.patch(p.a, 1.2, 1.1, 1.5, { depth: 0.25, edge: 0.4 });
  aft.grime(soot(0.1, 2.2, 0.7), [60, 54, 50]);
  b.add(aft.material(), shell([[r + 0.06, 0.1], [r + 0.06, 2.2], [r, 2.25]], 0.1, 2.25));
  const holes = [{ x: 0, z: 0 }, ...around(8, 1.25, 0.39)];
  baseplate(b, r + 0.05, 0.12, holes, 0.5);
  for (const p of holes) motor(b, p.x, 0.12, p.z, { exit: 0.47, len: 1.38, bands: [0.55, 0.8], manifold: 0.24 });
  // Conduits, thruster packs, leg latches, camera pods
  raceway(b, m.soot, r, 2.6, 41, 0.42, 1.5); raceway(b, m.soot, r, 17.5, 40.6, 0.2, 5.5, 2.2);
  for (const a of [0, Math.PI]) thrusters(b, r + 0.02, 43.1, a, 0.52, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.add(m.quietDark, block(r, 10.75, a, 0.22, 0.4, 0.7), block(r, 6.3, a - 0.24, 0.18, 0.5, 0.2), block(r, 6.3, a + 0.24, 0.18, 0.5, 0.2), block(r + 0.05, 1.25, a - 0.3, 0.2, 0.5, 0.26), block(r + 0.05, 1.25, a + 0.3, 0.2, 0.5, 0.26));
    b.add(m.quietMetal, block(r, 45.6, a, 0.12, 0.9, 0.9, 0.1));
  }
  for (const a of [1.6, 4.4]) b.add(m.quietWhite, block(r, 39.6, a, 0.16, 0.4, 0.22, 0.05));
  for (const y of [2.2, 14.6, 17.2, 26, 34, 41.2, 44.3]) ring(r + 0.02, y, 64, ink);
  seams(ink, r, 2.2, 41, 4, 0.3, 9);
  // Upper stage and fairing
  const u = new Kit(), uk: number[] = [];
  const s2 = new Skin(r, top, 56.7, '#e2e3e4', 0.36, 512, 512).rings(top + 0.6, 56, 1.35, 0.35, 1, 0.09).rivets(top + 0.2, 0.12).rivets(56.4, 0.12);
  u.add(s2.material({ clearcoat: 0.7, clearcoatRoughness: 0.2 }), shell([[r, top + 0.02], [r, 56.7]], top, 56.7));
  const fr = new Skin(2.6, 56.4, 69.8, '#e6e7e8', 0.34, 512, 512).line(1.0, 58.6, 69.6, -0.8, 2, 0.35).line(1.0 + Math.PI, 58.6, 69.6, -0.8, 2, 0.35).ring(58.6, -0.6, 2, 0.25).rivets(58.8, 0.2).rings(60.4, 64, 1.8, -0.3, 1, 0.07);
  for (const p of around(10, 0, 0.1)) fr.patch(p.a, 59.5, 0.34, 0.34, { depth: -0.35, round: 1, edge: 0.3 });
  fr.flag(2.4, 62.3, 1.9);
  u.add(fr.material({ clearcoat: 0.8, clearcoatRoughness: 0.16 }), shell([[r, 56.4], [r + 0.02, 56.7], [2.6, 58.6], [2.6, 63.9], ...ogive(2.6, 63.9, 5.9, 0.35).slice(1)], 56.4, 69.8));
  raceway(u, m.quietWhite, r, top + 0.5, 56.2, 0.26, 1.5);
  u.add(m.quietMetal, lathe([[0.2, top - 0.5], [r - 0.2, top + 0.02]]));
  motor(u, 0, top - 0.8, 0, { exit: 1.25, len: 2.9, throat: 0.24, bands: [0.4, 0.7], vac: true });
  for (const y of [top + 1, 52, 56.6, 58.6, 63.9]) ring(y > 57 ? 2.6 : r, y, 64, uk);
  seams(uk, 2.6, 58.6, 63.9, 2, 0.35, 5);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: u.build(), ink: uk } };
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const l = new Kit(); // folded against the tank, foot up: a hollow shell over two long beams
    l.add(m.carbon, wrap([[0, 0.34, 0.02, 0.2], [0.35, 0.7, 0.02, 0.28], [1.2, 0.98, 0.02, 0.36], [2.6, 1.0, 0.02, 0.4], [4.6, 0.8, 0.02, 0.38], [7, 0.54, 0.02, 0.32], [8.6, 0.38, 0.02, 0.26], [9.2, 0.24, 0.02, 0.2]], r + 0.06, 16, 0.2));
    for (const s of [1, -1]) l.add(m.quietMetal, rod([0.06, 0.1, s * 0.62], [0.1, 8.8, s * 0.16], 0.075));
    for (const y of [1.4, 2.8, 4.2, 5.6, 7]) { const w = 0.6 - y * 0.05; l.add(m.quietMetal, rod([0.07, y, -w], [0.07, y, w], 0.04), rod([0.07, y, -w], [0.07, y + 1.3, w - 0.06], 0.026)); }
    l.add(m.quietDark, place(lathe([[0, 0.3], [0.2, 0.28], [0.24, 0.12], [0.5, 0.1], [0.56, 0], [0.5, -0.05], [0, -0.05]], 30), 0.1, 9.25, 0, 0, 0, 1.98));
    l.add(m.quietMetal, place(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 18), 0.04, 0.05, 0, Math.PI / 2, 0, 0));
    pieces[`leg${i}`] = { group: hinged(l.build(), r + 0.06, 1.25, a), on: 'booster' };
    const st = new Kit();
    telescope(st, 0.17, 4);
    pieces[`strut${i}`] = { group: hinged(st.build(), r + 0.06, 6.2, a), on: 'booster' };
    const gf = new Kit();
    gridFin(gf, m.titanium, 1.62, 1.3, 0.26, 5, 0.12);
    pieces[`grid${i}`] = { group: hinged(gf.build(), r + 0.14, 45.6, a), on: 'booster' };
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
  const m = mats(), r = 3.5, top = 57.5, blue = '#24457f';
  const b = new Kit(), ink: number[] = [];
  const tank = new Skin(r, 10.6, 50.6, '#dadcde', 0.42, 512, 2048).rings(12.4, 50, 2.35, 0.45, 1, 0.1).ring(27.6, -0.7, 3, 0.25).ring(31, -0.7, 3, 0.25)
    .text('BLUE ORIGIN', 2.4, 33, 3, { up: 1, color: blue, weight: 700, gap: 0.1 }).flag(2.4, 47.6, 3);
  for (let i = 0; i < 18; i++) tank.patch(speck(i) * 6.28, 12 + speck(i + 40) * 37, 0.5 + speck(i + 80) * 0.7, 0.5 + speck(i + 120) * 0.8, { depth: 0.18, edge: 0.16, round: 0.25 });
  tank.grime(soot(10.6, 22, 0.42, 0.8), [112, 96, 82]).grime(soot(50.6, 36, 0.2, 0.6), [120, 112, 104]);
  b.add(tank.material({ clearcoat: 0.5, clearcoatRoughness: 0.25 }), shell([[r, 10.6], [r, 50.6]], 10.6, 50.6));
  const fwd = new Skin(r, 50.6, top, '#26282c', 0.55, 512, 512).rivets(51, 0.24).rivets(57.1, 0.24).rings(52.2, 56.8, 1.5, -0.4, 1, 0.2);
  for (const p of around(12, 0, 0.1)) fwd.patch(p.a, 55.6, 0.9, 1.4, { depth: 0.22, round: 0.2, edge: 0.35 });
  b.add(fwd.material({ clearcoat: 0.3, clearcoatRoughness: 0.4 }), shell([[r + 0.02, 50.6], [r + 0.02, top]], 50.6, top));
  b.add(m.black, lathe([[r + 0.02, top], [r - 0.2, top], [r - 0.2, 52]]));
  bolts(b, r + 0.04, top - 0.18, 60, 0.06); b.add(m.quietWhite, hoop(r, 50.6, 0.5, 0.07));
  // Cork-covered engine section, wider than the tanks, with a door for every leg
  const aft = new Skin(4.25, 0, 10.6, '#8b7a68', 0.86, 1024, 512).rings(1.1, 7.8, 1.12, -0.35, 1, 0.12).ring(7.8, -0.7, 2, 0.35);
  for (let i = 0; i < 36; i++) aft.line((i / 36) * 6.283, 0.6, 7.8, -0.35, 1, 0.1);
  for (const p of around(6, 0, Math.PI / 6)) aft.patch(p.a, 4.3, 1.7, 6.9, { depth: -0.5, color: '#4a4038', edge: 0.6 });
  aft.band(8, 10.6, '#cfd0d0', 0.5).rivets(8.1, 0.3).rivets(10.3, 0.3)
    .grime(soot(0, 7.8, 0.65, 0.3), [44, 36, 30]).grime((u, y, n) => (y > 7.8 ? 0.35 * n.streak(u, y) : 0), [120, 104, 90]);
  b.add(aft.material(), shell([[4.3, 0], [4.3, 0.6], [4.25, 0.62], [4.25, 7.8], [r, 10.6]], 0, 10.6, 120));
  const holes = [{ x: 0, z: 0 }, ...around(6, 2.6, 0.2)];
  baseplate(b, 4.25, 0.1, holes, 1.04, 12);
  for (const p of holes) motor(b, p.x, 0.5, p.z, { exit: 0.95, len: 2.5, bands: [0.4, 0.55, 0.7, 0.85], manifold: 0.16, tubes: true });
  for (const a of [0, Math.PI]) { // strakes give lift on the way down
    b.add(m.cork, spun(fin([[0, 18.4], [0.5, 17.4], [3.1, 7.6], [3.2, 6.8], [3.2, 1.1], [0, 1.1]], 0.42).translate(4.02, 0, 0), a));
    for (const y of [2.6, 4.6, 6.6]) b.add(m.quietDark, spun(new THREE.BoxGeometry(3, 0.05, 0.62).translate(5.6, y, 0), a));
  }
  raceway(b, m.quietWhite, r, 11, 50.2, 0.8, 1.75, 2.4); raceway(b, m.quietWhite, r, 11, 50.2, 0.8, 1.75 + Math.PI, 2.4); raceway(b, m.quietWhite, r, 11, 50.2, 0.34, 0.2, 3);
  for (const a of [0.45, 0.45 + Math.PI]) thrusters(b, r, 52.4, a, 0.9);
  for (const y of [7.8, 10.6, 20, 27.6, 31, 40, 50.6]) ring(y < 8 ? 4.26 : r, y, 72, ink);
  seams(ink, r, 10.6, 50.6, 6, 0.4, 8);
  const u = new Kit(), uk: number[] = [];
  const s2 = new Skin(r, top, 78.4, '#dddfe1', 0.4, 512, 1024).rings(top + 1.4, 78, 2.1, 0.4, 1, 0.1).rivets(top + 0.4, 0.24).ring(68, -0.7, 2, 0.25)
    .text('NEW GLENN', 2.4, 69.5, 2.4, { up: 1, color: blue, weight: 600, gap: 0.12 });
  u.add(s2.material({ clearcoat: 0.6, clearcoatRoughness: 0.22 }), shell([[r, top + 0.03], [r, 78.4]], top, 78.4));
  const fr = new Skin(r, 78.4, 98, '#e4e5e7', 0.34, 512, 1024).line(0.3, 78.6, 97.8, -0.8, 2, 0.32).line(0.3 + Math.PI, 78.6, 97.8, -0.8, 2, 0.32).ring(78.8, -0.8, 2, 0.3).rivets(79.1, 0.26).rings(82, 88, 3, -0.3, 1, 0.08);
  for (const p of around(12, 0, 0.1)) fr.patch(p.a, 80.4, 0.6, 0.4, { depth: -0.3, round: 0.3, edge: 0.25 });
  u.add(fr.material({ clearcoat: 0.8, clearcoatRoughness: 0.16 }), shell([[r, 78.4], [r, 86], ...ogive(r, 86, 12, 0.4).slice(1)], 78.4, 98));
  raceway(u, m.quietWhite, r, top + 0.6, 78, 0.6, 1.75, 2.4);
  u.add(m.quietMetal, lathe([[0.4, top - 1], [r - 0.3, top + 0.03]]));
  for (const x of [-1.5, 1.5]) motor(u, x, top - 1.2, 0, { exit: 1.15, len: 2.8, bands: [0.3, 0.6], vac: true });
  for (const y of [top + 1.4, 68, 78.4, 86]) ring(r + 0.01, y, 72, uk);
  seams(uk, r, 79, 86, 2, 0.3, 4);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: u.build(), ink: uk } };
  for (let i = 0; i < 4; i++) {
    const f = new Kit();
    f.add(m.white, fin([[0.25, -1.95], [3.1, -1.6], [3.35, -1.3], [3.35, 0.3], [2.9, 0.85], [0.25, 1.95]], 0.36));
    f.add(m.quietDark, place(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 24), 0.1, 0, 0, 0, 0, Math.PI / 2), new THREE.BoxGeometry(0.4, 2.2, 0.8), place(new THREE.BoxGeometry(2.9, 0.05, 0.56), 1.75, -0.4, 0), place(new THREE.BoxGeometry(0.05, 2.4, 0.56), 2, -0.35, 0));
    pieces[`fin${i}`] = { group: hinged(f.build(), r + 0.05, 53.6, (i / 4) * Math.PI * 2 + Math.PI / 4), on: 'booster' };
  }
  for (let i = 0; i < 6; i++) {
    const l = new Kit(); // white truss that folds up into its bay
    for (const s of [1, -1]) {
      l.add(m.quietWhite, rod([0.1, 0, s * 0.62], [0.16, 6.1, s * 0.2], 0.13), rod([0.5, 0.2, s * 0.4], [0.26, 6, s * 0.12], 0.09));
      for (let j = 0; j < 5; j++) { const y = 0.5 + j * 1.1, w = 0.58 - y * 0.068; l.add(m.quietWhite, rod([0.12, y, s * w], [0.44 - y * 0.035, y + 1, s * w * 0.6], 0.045)); }
    }
    for (let j = 0; j < 6; j++) { const y = 0.4 + j * 1.05, w = 0.6 - y * 0.068; l.add(m.quietWhite, rod([0.12, y, -w], [0.12, y, w], 0.055), rod([0.12, y, -w], [0.12, y + 1, w * 0.84], 0.04)); }
    l.add(m.quietMetal, place(new THREE.CylinderGeometry(0.2, 0.2, 1.7, 20), 0.12, 0, 0, Math.PI / 2, 0, 0), rod([0.7, 0.6, 0], [0.42, 3.4, 0], 0.16), rod([0.42, 3.4, 0], [0.24, 5.6, 0], 0.1));
    l.add(m.quietDark, place(lathe([[0, 0.34], [0.26, 0.32], [0.3, 0.14], [0.78, 0.1], [0.86, 0], [0.8, -0.08], [0, -0.08]], 34), 0.2, 6.35, 0, 0, 0, 2.2));
    pieces[`leg${i}`] = { group: hinged(l.build(), 4.24, 1.2, (i / 6) * Math.PI * 2 + Math.PI / 6), on: 'booster' };
  }
  return { root: new THREE.Group(), pieces, min: -2, max: 98, k: 0.64 };
}

/** Long March 10B: 5 m across, seven engines, lattice fins, and hooks instead of legs. */
export function longMarch(): Craft {
  const m = mats(), r = 2.5, top = 45;
  const b = new Kit(), ink: number[] = [];
  const red = (s: Skin, a: number, y: number, w: number) => s.draw(a, y, (g) => {
    const h = w * 0.66, star = (x: number, z: number, q: number, t: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const p = -Math.PI / 2 + t + (i * Math.PI) / 5, R = i % 2 ? q * 0.38 : q; g.lineTo(x + Math.cos(p) * R, z + Math.sin(p) * R); } g.closePath(); g.fill(); };
    g.fillStyle = '#b3201d'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#e8c33c';
    star(-w * 0.33, -h * 0.25, w * 0.1, 0);
    for (const [x, z, t] of [[-0.17, -0.4, 0.4], [-0.1, -0.3, 0.8], [-0.1, -0.15, 0], [-0.17, -0.05, 0.4]]) star(w * x, h * z, w * 0.033, t);
  });
  const tank = new Skin(r, 2.6, 39.2, '#dadbdb', 0.42, 512, 2048).rings(4.4, 39, 1.95, 0.45, 1, 0.11).ring(15.6, -0.7, 3, 0.28).ring(18.6, -0.7, 3, 0.28)
    .ribs(15.8, 18.4, 110, 0.35).text('CZ-10B', 1.78, 30.6, 2, { up: 1, color: '#20417c', weight: 700, gap: 0.1 });
  for (let i = 0; i < 16; i++) tank.patch(speck(i + 7) * 6.28, 4 + speck(i + 47) * 33, 0.35 + speck(i + 87) * 0.5, 0.35 + speck(i + 127) * 0.6, { depth: 0.2, edge: 0.18, round: 0.3 });
  tank.grime(soot(2.6, 15.6, 0.6, 0.4), [52, 48, 45]).grime(soot(39.2, 26, 0.26, 0.8), [96, 90, 84]);
  b.add(tank.material({ clearcoat: 0.45, clearcoatRoughness: 0.28 }), shell([[r, 2.6], [r, 39.2]], 2.6, 39.2));
  const inter = new Skin(r, 39.2, top, '#8f9398', 0.42, 512, 512).ribs(39.6, 44.6, 96, 0.5).ring(39.5, -0.6, 2, 0.3).ring(44.7, -0.6, 2, 0.3).ring(42, 0.6, 3, 0.1).rivets(39.7, 0.16).rivets(44.5, 0.16);
  for (const p of around(6, 0, 0.5)) inter.patch(p.a, 40.8, 0.8, 1, { depth: 0.4, round: 0.25, edge: 0.4, color: '#84888d' });
  b.add(inter.material({ metalness: 0.75 }), shell([[r + 0.01, 39.2], [r + 0.01, top]], 39.2, top));
  b.add(m.dark, lathe([[r + 0.01, top], [r - 0.15, top], [r - 0.15, 40]]));
  bolts(b, r + 0.03, top - 0.12, 54, 0.04);
  const aft = new Skin(r + 0.12, 0.2, 2.65, '#2a2b2e', 0.66, 512, 256).rivets(2.3, 0.14).rivets(0.4, 0.14);
  for (const p of around(12, 0, 0.2)) aft.patch(p.a, 1.35, 1.0, 1.6, { depth: 0.25, edge: 0.4 });
  aft.grime(soot(0.2, 2.6, 0.6), [70, 62, 56]);
  b.add(aft.material(), shell([[r + 0.12, 0.2], [r + 0.12, 2.4], [r, 2.65]], 0.2, 2.65));
  const holes = [{ x: 0, z: 0 }, ...around(6, 1.68, 0.1)];
  baseplate(b, r + 0.1, 0.24, holes, 0.78);
  for (const p of holes) motor(b, p.x, 0.3, p.z, { exit: 0.72, len: 2, bands: [0.4, 0.6, 0.8], manifold: 0.2 });
  raceway(b, m.quietWhite, r, 3, 39, 0.6, 2.7, 1.9); raceway(b, m.quietWhite, r, 3, 39, 0.6, 2.7 + Math.PI, 1.9); raceway(b, m.quietWhite, r, 18.8, 39, 0.26, 0.45, 2.2);
  for (const a of [0.25, 0.25 + Math.PI]) thrusters(b, r, 40.9, a, 0.62);
  for (const y of [2.6, 9, 15.6, 18.6, 30, 39.2, 42]) ring(r + 0.01, y, 64, ink);
  seams(ink, r, 2.6, 39, 5, 0.4, 8);
  const u = new Kit(), uk: number[] = [];
  const s2 = new Skin(r, top, 57.4, '#dedfe0', 0.4, 512, 512).rings(top + 1, 57, 1.6, 0.4, 1, 0.1).rivets(top + 0.3, 0.16).ring(51, -0.7, 2, 0.25);
  u.add(s2.material({ clearcoat: 0.6, clearcoatRoughness: 0.22 }), shell([[r, top + 0.03], [r, 57], [2.62, 57.4]], top, 57.4));
  const fr = new Skin(2.62, 57.4, 70.2, '#e3e4e5', 0.36, 512, 512).line(0.4, 57.6, 70, -0.8, 2, 0.3).line(0.4 + Math.PI, 57.6, 70, -0.8, 2, 0.3).ring(57.7, -0.8, 2, 0.3).rivets(57.95, 0.2).ring(63, -0.4, 1, 0.12);
  for (const p of around(8, 0, 0.1)) fr.patch(p.a, 58.8, 0.36, 0.36, { depth: -0.35, round: 1, edge: 0.28 });
  red(fr, 1.78, 61.4, 2);
  u.add(fr.material({ clearcoat: 0.75, clearcoatRoughness: 0.18 }), shell([[2.62, 57.4], [2.62, 63], ...ogive(2.62, 63, 7.2, 0.45).slice(1)], 57.4, 70.2));
  raceway(u, m.quietWhite, r, top + 0.5, 56.6, 0.5, 2.7, 1.9);
  u.add(m.quietMetal, lathe([[0.4, top - 1], [r - 0.3, top + 0.03]]));
  motor(u, 0, top - 1.2, 0, { exit: 1.1, len: 2.6, bands: [0.35, 0.65], vac: true });
  for (const y of [top + 1, 51, 57.2, 63]) ring(y > 57 ? 2.63 : r, y, 64, uk);
  seams(uk, 2.63, 57.4, 63, 2, 0.4, 4);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: u.build(), ink: uk } };
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const gf = new Kit();
    gridFin(gf, m.titanium, 2.1, 1.75, 0.32, 5, 0.12);
    pieces[`grid${i}`] = { group: hinged(gf.build(), r + 0.14, 42.6, a), on: 'booster' };
    const h = new Kit(); // boxed arm, braced, with an upturned hook
    for (const z of [-0.24, 0.24]) {
      const s = new THREE.Shape([[-0.12, -0.1], [0.24, -0.1], [0.3, 2.9], [0.12, 3.35], [-0.8, 3.35], [-0.95, 3.2], [-0.95, 2.35], [-0.72, 2.35], [-0.68, 2.92], [-0.16, 2.92], [-0.12, 2.6]].map(([x, y]) => new THREE.Vector2(x, y)));
      h.add(m.metal, new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 1 }).translate(0, 0, z - 0.045));
    }
    for (const y of [0.4, 1, 1.6, 2.2]) h.add(m.quietMetal, new THREE.BoxGeometry(0.24, 0.12, 0.44).translate(0.08, y, 0), rod([0.08, y, -0.2], [0.08, y + 0.5, 0.2], 0.035));
    h.add(m.quietMetal, place(new THREE.CylinderGeometry(0.15, 0.15, 0.9, 18), 0.02, 0, 0, Math.PI / 2, 0, 0), place(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 16), -0.84, 2.42, 0, Math.PI / 2, 0, 0), rod([0.02, 0.9, 0], [-0.06, 2.3, 0], 0.09));
    pieces[`hook${i}`] = { group: hinged(h.build(), r + 0.2, 36.2, (i / 4) * Math.PI * 2), on: 'booster' };
    b.add(m.quietDark, block(r, 36.2, (i / 4) * Math.PI * 2, 0.2, 0.7, 1));
  }
  return { root: new THREE.Group(), pieces, min: -2, max: 70.2, k: 0.88 };
}

/** Electron: 1.2 m across, nine engines, carbon black with a pale oxygen tank. */
export function electron(): Craft {
  const m = mats(), r = 0.6, top = 12.1, tape = '#c4c7ca';
  const b = new Kit(), ink: number[] = [];
  const tank = new Skin(r, 0.35, top, '#141518', 0.34, 512, 2048).band(2.32, 2.78, tape, 0.3).band(6.2, 10.1, '#dfe1e3', 0.55).band(11.1, 11.34, tape, 0.3)
    .ring(2.32, -0.7, 2, 0.4).ring(2.78, -0.7, 2, 0.4).ring(6.2, -0.7, 2, 0.4).ring(10.1, -0.7, 2, 0.4).rings(6.9, 9.8, 0.72, -0.3, 1, 0.06).rivets(0.5, 0.05).rivets(2.4, 0.05).rivets(2.7, 0.05).rivets(10.2, 0.05).rivets(11.9, 0.05)
    .text('ELECTRON', 1.62, 4.5, 0.46, { stack: true, color: '#c9ccd0', weight: 500 }).flag(1.62, 1.55, 0.5);
  for (const [a, y, w, h] of [[2.2, 2.55, 0.12, 0.2], [0.3, 1.5, 0.2, 0.34], [2.6, 1.3, 0.24, 0.24], [0.2, 11.6, 0.2, 0.26], [1.9, 10.6, 0.2, 0.3]]) tank.patch(a, y, w, h, { depth: 0.3, round: 0.5, edge: 0.5 });
  tank.grime((u, y, n) => (y > 6.2 && y < 10.1 ? 0.22 * n.cloud(u, y * 2) : 0), [170, 178, 186]).grime(soot(0.35, 1.6, 0.35, 0.2), [70, 58, 48]);
  b.add(tank.material({ clearcoat: 0.9, clearcoatRoughness: 0.18, wear: 0.09 }), shell([[r, 0.35], [r, top]], 0.35, top, 120));
  b.add(m.black, lathe([[r, top], [r - 0.04, top], [r - 0.04, 10.6]]));
  b.add(m.quietDark, lathe([[r + 0.03, 0], [r + 0.03, 0.34], [r, 0.36]], 96));
  bolts(b, r + 0.012, top - 0.04, 40, 0.012);
  const eng = around(8, 0.4, 0.2);
  baseplate(b, r + 0.02, 0.05, [{ x: 0, z: 0 }, ...eng], 0.14);
  for (const p of [...eng.slice(1), { x: 0, z: 0, a: 0 }]) motor(b, p.x, 0.03, p.z, { exit: 0.13, len: 0.36, manifold: 0.2, bands: [0.7] });
  raceway(b, m.black, r, 0.7, 11.7, 0.13, 0.85, 0.6); raceway(b, m.black, r, 0.7, 11.7, 0.13, 0.85 + Math.PI, 0.6);
  b.add(m.quietWhite, block(r, 1.5, 1.1, 0.05, 0.75, 0.1, 0.012));
  thrusters(b, r, 11.7, 0.5, 0.13); thrusters(b, r, 11.7, 0.5 + Math.PI, 0.13);
  for (const y of [0.35, 2.32, 4.4, 6.2, 10.1, 11.2]) ring(r + 0.004, y, 64, ink);
  seams(ink, r, 0.4, 11.8, 3, 0.4, 9);
  const u = new Kit(), uk: number[] = [];
  const s2 = new Skin(r, top, 14.6, '#141518', 0.34, 512, 512).band(12.5, 13.5, '#dfe1e3', 0.5).ring(12.5, -0.7, 2, 0.4).ring(13.5, -0.7, 2, 0.4).rivets(12.2, 0.05).rivets(14.3, 0.05).band(14.36, 14.44, tape, 0.3).patch(1.0, 14, 0.24, 0.24, { depth: 0.3, round: 1, edge: 0.5 });
  u.add(s2.material({ clearcoat: 0.9, clearcoatRoughness: 0.18, wear: 0.09 }), shell([[r, top + 0.01], [r, 14.5], [r + 0.02, 14.6]], top, 14.6, 120));
  const fr = new Skin(0.62, 14.6, 17.05, '#17181b', 0.3, 512, 512).line(0.4, 14.6, 17, -0.8, 2, 0.5).line(0.4 + Math.PI, 14.6, 17, -0.8, 2, 0.5).rivets(14.7, 0.05).ring(14.66, -0.8, 2, 0.5).patch(1.15, 15.1, 0.16, 0.2, { depth: 0.3, round: 0.5, edge: 0.5 });
  u.add(fr.material({ clearcoat: 1, clearcoatRoughness: 0.12, wear: 0.08 }), shell([[r + 0.02, 14.6], [r + 0.02, 15.4], ...ogive(r + 0.02, 15.4, 1.65, 0.07).slice(1)], 14.6, 17.05, 120));
  raceway(u, m.black, r, top + 0.1, 14.3, 0.1, 0.85, 0.5);
  u.add(m.quietMetal, lathe([[0.08, top - 0.2], [r - 0.05, top + 0.01]]));
  motor(u, 0, top - 0.25, 0, { exit: 0.3, len: 0.8, bands: [0.5], vac: true });
  for (const y of [top + 0.2, 13.5, 14.55, 15.4]) ring(r + 0.02, y, 64, uk);
  seams(uk, r + 0.02, 14.6, 15.4, 2, 0.4, 3);
  // The one engine whose story continues, with its two electric pumps.
  const one = new Kit(), p = eng[0];
  motor(one, 0, 0, 0, { exit: 0.13, len: 0.36, manifold: 0.2, bands: [0.45, 0.7], full: true, az: 0 });
  const og = one.build();
  const g = new THREE.Group();
  g.position.set(p.x, 0.02, p.z);
  g.add(og);
  return { root: new THREE.Group(), pieces: { booster: { group: b.build(), ink }, upper: { group: u.build(), ink: uk }, one: { group: g } }, min: -0.36, max: 17.05, k: 3.55 };
}

/** New Shepard: booster with ring fin and four legs, crew capsule on top. */
export function newShepard(): Craft {
  const m = mats(), r = 1.9, top = 15.2, blue = '#24457f';
  const b = new Kit(), ink: number[] = [];
  const tank = new Skin(r, 0.9, 12.2, '#d7d9da', 0.46, 1024, 1024).rings(2.6, 12, 1.2, -0.4, 1, 0.12).ring(7.2, 0.6, 3, 0.16)
    .text('BLUE ORIGIN', 2.25, 7.2, 1.15, { up: 1, color: blue, weight: 700, gap: 0.08 }).flag(3.0, 10.6, 1.1).band(0.9, 1.6, '#2b2b2d', 0.7);
  for (let i = 0; i < 24; i++) tank.line((i / 24) * 6.283, 1.6, 12.2, -0.25, 1, 0.06);
  for (const y of [1.7, 4.9, 8.5, 12]) tank.rivets(y, 0.1);
  for (const p of around(4, 0, 0.55)) tank.patch(p.a, 3.2, 0.6, 0.8, { depth: 0.25, round: 0.2, edge: 0.3 });
  tank.grime(soot(1.2, 6.4, 0.72, 0.5), [96, 78, 62]).grime(soot(12.2, 5, 0.34, 0.6), [110, 104, 98]);
  b.add(tank.material({ clearcoat: 0.35, clearcoatRoughness: 0.35 }), shell([[r, 0.9], [r, 12.2]], 0.9, 12.2));
  // narrow neck with drag-brake panels and plumbing under the ring fin
  b.add(m.dark, lathe([[r, 12.2], [r - 0.5, 12.9], [r - 0.5, 14.6], [r - 0.75, 14.75], [0, 14.75]], 72));
  bolts(b, r - 0.35, 12.72, 36, 0.03);
  for (const p of around(8, 0, 0.59)) { b.add(m.quietWhite, block(r - 0.5, 13.55, p.a, 0.08, 1.0, 0.62, 0.03)); b.add(m.quietMetal, spun(rod([r - 0.42, 13, 0.36], [r - 0.42, 14.2, 0.36], 0.025), p.a)); }
  const hoopSkin = new Skin(r + 0.02, 13.5, top, '#d5d7d9', 0.5, 512, 256).rivets(13.6, 0.1).rivets(15.1, 0.1);
  for (let i = 0; i < 16; i++) hoopSkin.line((i / 16) * 6.283, 13.5, top, -0.5, 1, 0.16);
  hoopSkin.grime(soot(13.5, 15.2, 0.4), [104, 96, 88]);
  const hm = hoopSkin.material({ clearcoat: 0.3 });
  b.add(hm, shell([[r - 0.14, 13.62], [r - 0.06, 13.5], [r + 0.02, 13.62], [r + 0.02, top - 0.1], [r - 0.04, top], [r - 0.14, top - 0.08], [r - 0.14, 13.62]], 13.5, top));
  for (const p of around(8, 0, 0.2)) b.add(m.white, spun(fin([[-0.52, -1.1], [0.3, -0.7], [0.3, 0.8], [-0.52, 0.8]], 0.09).translate(r - 0.18, 14, 0), p.a));
  for (const p of around(4, 0, 0)) {
    b.add(m.white, spun(fin([[0, 4.9], [0.35, 4.5], [1.3, 3.1], [1.36, 2.8], [1.36, 1.55], [1.2, 1.35], [0, 1.2]], 0.2).translate(r - 0.03, 0, 0), p.a));
    b.add(m.quietDark, spun(new THREE.BoxGeometry(1.2, 0.03, 0.3).translate(r + 0.68, 2.1, 0), p.a), block(r, 1.7, p.a, 0.16, 0.5, 0.5));
  }
  baseplate(b, r - 0.02, 1.0, [{ x: 0, z: 0 }], 0.66, 12);
  motor(b, 0, 1.3, 0, { exit: 0.55, len: 1.4, throat: 0.14, bands: [0.3, 0.45, 0.6, 0.75, 0.9], manifold: 0.94, tubes: true });
  raceway(b, m.quietWhite, r, 1.9, 12, 0.36, 1.6, 0.9); raceway(b, m.quietWhite, r, 1.9, 12, 0.36, 1.6 + Math.PI, 0.9);
  for (const y of [1.6, 4.8, 7.2, 12.2]) ring(r + 0.005, y, 64, ink);
  seams(ink, r, 1.8, 12, 4, 0.4, 6);
  const c = new Kit(), ck: number[] = [];
  const curve = new THREE.CatmullRomCurve3([[1.6, 0.04], [1.88, 0.32], [1.9, 0.8], [1.68, 2.3], [1.24, 3.35], [0.62, 3.87], [0, 4]].map(([x, y]) => new THREE.Vector3(x, top + y, 0))).getPoints(60);
  const cap = new Skin(1.9, top, top + 4, '#dfe0e2', 0.34, 1024, 512).band(top + 0.62, top + 0.72, blue).ring(top + 0.5, -0.7, 2, 0.35).ring(top + 3.35, -0.7, 2, 0.3).ring(top + 3.0, -0.35, 1, 0.12).rivets(top + 0.42, 0.12);
  for (const p of around(6, 0, 0.26 + Math.PI / 6)) cap.line(p.a, top + 0.7, top + 3.35, -0.55, 1, 0.2);
  for (const [i, p] of around(3, 0, 0.26 + Math.PI / 6).entries()) cap.text(['BLUE', 'ORIGIN', 'BLUE'][i], p.a, top + 2.95, 0.3, { color: blue, weight: 700, gap: 0.05 });
  cap.grime((u, y, n) => (y < top + 1.2 ? 0.22 * n.streak(u, y) : 0), [120, 110, 100]);
  c.add(cap.material({ clearcoat: 0.8, clearcoatRoughness: 0.18 }), shell([[0, top + 0.02], ...curve.map((p): [number, number] => [p.x, p.y])], top, top + 4, 128));
  // Tall rounded windows, each following the wall, in a raised frame
  const rad = (y: number) => { let i = curve.findIndex((p) => p.y > y && p.x < 1.89); i = Math.max(1, i); const A = curve[i - 1], B = curve[i]; return A.x + ((B.x - A.x) * (y - A.y)) / (B.y - A.y || 1); };
  const pane = (hw: number, hh: number, off: number, yc: number, a0: number) => {
    const pos: number[] = [], idx: number[] = [], n = 40, rows = 8;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2, q = j / rows, e = 0.42, cx = Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), e), cy = Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), e);
      const y = yc + cy * hh * q, R = rad(y) + off, a = a0 + (cx * hw * q * (1 - cy * 0.07)) / R;
      pos.push(Math.cos(a) * R, y, Math.sin(a) * R);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i; idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
    // face outwards
    const N = g.getAttribute('normal'), P = g.getAttribute('position');
    if (N.getX(n + 2) * P.getX(n + 2) + N.getZ(n + 2) * P.getZ(n + 2) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); }
    return g;
  };
  for (const p of around(6, 0, 0.26)) { // very large windows
    c.add(m.quietDark, pane(0.45, 0.78, 0.012, top + 1.72, p.a));
    c.add(m.glass, pane(0.38, 0.7, 0.024, top + 1.72, p.a));
  }
  c.add(m.quietDark, hoop(1.62, top + 0.12, 0.2, 0.05), torus(0.42, 0.03, top + 3.93));
  ring(1.9, top + 0.5, 64, ck); ring(1.24, top + 3.35, 48, ck);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: c.build(), ink: ck } };
  for (let i = 0; i < 4; i++) {
    const l = new Kit();
    l.add(m.quietWhite, wrap([[0, 0.2, 0, 0.1], [0.3, 0.26, 0, 0.12], [1.8, 0.2, 0, 0.12], [2.4, 0.15, 0, 0.1]], r, 6, 0.6));
    for (const s of [1, -1]) l.add(m.quietMetal, rod([0.05, 0.05, s * 0.2], [0.07, 2.5, s * 0.06], 0.045), rod([-0.02, 0.6, s * 0.14], [0.04, 2, 0], 0.028));
    l.add(m.quietMetal, rod([-0.04, 0.3, 0], [0.05, 1.5, 0], 0.06), place(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 16), 0.04, 0.04, 0, Math.PI / 2, 0, 0));
    l.add(m.quietDark, place(lathe([[0, 0.16], [0.09, 0.15], [0.11, 0.06], [0.34, 0.04], [0.37, 0], [0.34, -0.03], [0, -0.03]], 28), 0.07, 2.6, 0, 0, 0, 2.4));
    pieces[`leg${i}`] = { group: hinged(l.build(), r + 0.02, 1.5, (i / 4) * Math.PI * 2 + Math.PI / 4), on: 'booster' };
  }
  return { root: new THREE.Group(), pieces, min: -0.1, max: 19.2, k: 3.1 };
}

/** Hexagonal heat tiles: true near the gaps. `s` is the size across flats, in metres. */
const hex = (x: number, y: number, s: number) => {
  const h = s * 0.8660254, row = Math.round(y / h);
  let best = 9, second = 9, id = 0;
  for (let j = row - 1; j <= row + 1; j++) { const o = j & 1 ? s / 2 : 0, i = Math.round((x - o) / s); for (let q = i - 1; q <= i + 1; q++) { const d = Math.hypot(x - o - q * s, y - j * h); if (d < best) { second = best; best = d; id = q * 57.1 + j * 131.7; } else if (d < second) second = d; } }
  return { gap: second - best, id };
};

/** Starship: 124.4 m tall, 9 m across, 33 engines below, flaps and heat tiles above. */
export function starship(): Craft {
  const m = mats(), r = 4.5, top = 72.3;
  const b = new Kit(), ink: number[] = [];
  // Stainless barrels: every ring takes the light a little differently, with one upright weld each.
  const steel = (y0: number, y1: number, h: number, seed: number) => {
    const s = new Skin(r, y0, y1, '#c2c5c9', 0.3, 512, h), step = 1.83;
    for (let y = y0, i = 0; y < y1; y += step, i++) {
      const g = 190 + Math.round(speck(i + seed) * 14);
      s.band(y, Math.min(y1, y + step), `rgb(${g},${g + 2},${g + 5})`, 0.33 + speck(i + seed + 60) * 0.07).line(speck(i + seed + 90) * 6.28, y, Math.min(y1, y + step), 0.3, 1, 0.1);
    }
    for (let y = y0 + step; y < y1 - 0.2; y += step) s.ring(y, 0.8, 2, 0.24);
    return s;
  };
  const tank = steel(3.4, 67.6, 4096, 3).ribs(3.6, 9.2, 120, 0.3).ribs(33, 38.6, 120, 0.22);
  for (let i = 0; i < 30; i++) tank.patch(speck(i + 5) * 6.28, 5 + speck(i + 45) * 61, 0.4 + speck(i + 85) * 0.8, 0.3 + speck(i + 125) * 0.7, { depth: 0.22, round: 0.2, edge: 0.22 });
  tank.grime(soot(3.4, 13, 0.4, 0.5), [92, 80, 70]).grime(soot(67.6, 60, 0.42, 0.3), [84, 72, 62]).grime((u, y, n) => 0.14 * n.streak(u, y * 0.5), [120, 112, 104]);
  b.add(tank.material({ metalness: 1, relief: 1.2, wear: 0.03 }), shell([[r, 3.4], [r, 67.6]], 3.4, 67.6, 120));
  const aft = new Skin(r + 0.08, 0.2, 3.5, '#4a4b4e', 0.55, 512, 256).rivets(3.2, 0.22).rivets(0.5, 0.22);
  for (const p of around(20, 0, 0.1)) aft.patch(p.a, 1.8, 1.15, 2.3, { depth: 0.25, edge: 0.4 });
  aft.grime(soot(0.2, 3.4, 0.7), [40, 36, 34]);
  b.add(aft.material({ metalness: 0.6 }), shell([[r + 0.08, 0.2], [r + 0.08, 3.4], [r, 3.5]], 0.2, 3.5, 120));
  baseplate(b, r, 0.34, [], 0.6, 20);
  // open truss between the stages, over a shielded dome
  b.add(m.metal, lathe([[r, 67.6], [r + 0.08, 67.7], [r + 0.08, 68.2], [r - 0.25, 68.2]], 96), lathe([[r - 0.25, 71.8], [r + 0.06, 71.8], [r + 0.06, top], [r - 0.25, top]], 96));
  b.add(m.quietNiobium, lathe([[0, 70.1], [1.4, 69.9], [2.9, 69.2], [r - 0.3, 67.8]], 72));
  const tr = around(30, r - 0.12);
  tr.forEach((p, i) => { const q = tr[(i + 1) % 30]; b.add(m.quietMetal, rod([p.x, 68, p.z], [q.x, 72, q.z], 0.12), rod([q.x, 68, q.z], [p.x, 72, p.z], 0.12)); b.add(m.quietDark, new THREE.BoxGeometry(0.34, 0.34, 0.34).translate(p.x, 68.3, p.z), new THREE.BoxGeometry(0.34, 0.34, 0.34).translate(p.x, 71.7, p.z)); });
  bolts(b, r + 0.09, 67.95, 72, 0.05);
  for (const [n, rr, o] of [[3, 0.85, 0], [10, 2.35, 0.1], [20, 3.85, 0]] as const) for (const p of around(n, rr, o)) motor(b, p.x, 0.5, p.z, { exit: 0.58, len: 1.9, manifold: 0.2, bands: [0.92], lite: true });
  // chines over tanks and avionics, catch pins, vents and conduits
  for (const a of [0.55, 2.59, 3.69, 5.73]) {
    b.add(m.metal, spun(new THREE.CapsuleGeometry(0.72, 20, 8, 20).scale(0.62, 1, 1).translate(r + 0.05, 13.4, 0), a));
    for (let y = 4.5; y < 23; y += 1.9) b.add(m.quietDark, block(r, y, a, 0.5, 0.07, 1.52, 0.02));
  }
  for (const a of [0, Math.PI]) { // the pins the tower holds
    b.add(m.metal, spun(place(new THREE.CylinderGeometry(0.42, 0.5, 2, 28), r + 0.9, 63.6, 0, 0, 0, Math.PI / 2), a), block(r, 63.6, a, 0.4, 1.7, 1.7, 0.12));
    b.add(m.quietMetal, spun(place(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 28), r + 1.9, 63.6, 0, 0, 0, Math.PI / 2), a));
  }
  raceway(b, m.steel, r, 4, 66, 0.8, Math.PI / 2 + 0.35, 1.83); raceway(b, m.steel, r, 24, 66, 0.36, -0.9, 3.66);
  for (const a of [1.05, 2.1, 4.2, 5.25]) b.add(m.quietDark, block(r, 58.4, a, 0.22, 0.7, 0.7, 0.1), block(r, 40, a, 0.16, 0.4, 0.4, 0.08));
  for (const a of [Math.PI / 2, -0.42, Math.PI + 0.42]) b.add(m.quietDark, block(r, 64.9, a, 0.3, 1.8, 1.8, 0.15));
  for (let y = 3.4; y < 67; y += 7.32) ring(r, y, 80, ink);
  seams(ink, r, 3.4, 67, 5, 0.3, 14);

  const s = new Kit(), sk: number[] = [], sb = top + 0.05, nose = sb + 33.5, tip = nose + 18.55;
  const hull: [number, number][] = [[r, sb], [r, nose], ...ogive(r, nose, 18.55, 1.1).slice(1)];
  const half = (from: number) => unwrap(new THREE.LatheGeometry(hull.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), 60, from, Math.PI), sb, tip);
  const back = steel(sb, tip, 2048, 40).ribs(sb + 0.3, sb + 5.4, 120, 0.3);
  for (const [a, y, w, h] of [[-1.2, sb + 28, 2.6, 0.7], [-1.9, sb + 13, 0.8, 0.8], [-1.0, sb + 20, 0.6, 0.6], [-2.1, sb + 24, 0.7, 0.5]]) back.patch(a, y, w, h, { depth: 0.3, round: 0.2, edge: 0.4 });
  back.grime((u, y, n) => 0.16 * n.streak(u, y * 0.5), [116, 108, 100]).grime(soot(sb, sb + 6, 0.35), [90, 78, 68]);
  s.add(back.material({ metalness: 1, relief: 1.2, wear: 0.03 }), half(Math.PI / 2));  // LatheGeometry measures from +z towards +x
  const shield = new Skin(r, sb, tip, '#2b2d32', 0.46, 1024, 2048), across = shield.w / shield.sx;
  let cell = { gap: 0, id: 0 };
  shield.grime((u, y) => { cell = hex(u * across, y, 0.5); return cell.gap < 0.07 ? 0.75 : 0; }, [2, 2, 3], 0.25)
    .grime(() => speck(Math.round(cell.id)) * 0.3, [86, 88, 94], -0.16)
    .grime((u, y, n) => 0.16 * n.streak(u, y * 0.4), [108, 100, 94]);
  const tiles = shield.material({ relief: 1, wear: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.38 });
  s.add(tiles, half(-Math.PI / 2));
  s.add(m.quietSoot, lathe([[0, sb + 1.6], [r - 0.2, sb + 0.3]]));
  for (const p of around(3, 1.05, 0.5)) motor(s, p.x, sb + 1.3, p.z, { exit: 0.6, len: 1.9, manifold: 0.2, lite: true });
  for (const p of around(3, 2.75, 1.55)) motor(s, p.x, sb + 1.6, p.z, { exit: 1.15, len: 2.9, bands: [0.5, 0.75, 0.95], lite: true, vac: true });
  raceway(s, m.steel, r, sb + 1, nose - 1, 0.6, -Math.PI / 2 + 0.3, 1.83);
  for (const y of [sb + 1.5, sb + 9, sb + 17, sb + 25, nose]) ring(r, y, 80, sk);
  seam(r, sb, nose, 0, sk, 9); seam(r, sb, nose, Math.PI, sk, 9);
  seams(sk, r, sb, nose, 4, 0.8, 9);
  const pieces: Record<string, Piece> = { booster: { group: b.build(), ink }, upper: { group: s.build(), ink: sk } };
  for (let i = 0; i < 3; i++) { // three lattice fins, uneven spacing
    const g = new Kit();
    gridFin(g, m.dark, 4.8, 4.1, 0.75, 5, 0.18);
    const a = [Math.PI / 2, -0.42, Math.PI + 0.42][i];
    pieces[`grid${i}`] = { group: hinged(g.build(), r + 0.1, 64.9, a), on: 'booster' };
  }
  [0, 1].forEach((i) => {
    const aft = new Kit(), fwd = new Kit();
    const A: [number, number][] = [[0, 13.9], [0.5, 13.5], [1.9, 11.2], [4.0, 5.9], [4.35, 4.8], [4.35, 0.4], [4.0, 0], [0, 0]], F: [number, number][] = [[0, 7.9], [0.4, 7.6], [1.5, 6.4], [2.6, 3.2], [2.75, 2.5], [2.75, 0.3], [2.5, 0], [0, 0]];
    // tiles on the belly side, bare steel on the back
    const z = i ? -0.17 : 0.17;
    const plank = (o: [number, number][], th: number) => { const g = fin(o, th), p = g.getAttribute('position'), uv = g.getAttribute('uv'); for (let q = 0; q < p.count; q++) uv.setXY(q, p.getX(q) / 28.3, p.getY(q) / 52); return g; };
    aft.add(tiles, plank(A, 0.32).translate(0, 0, z)); aft.add(m.steel, fin(A, 0.32).translate(0, 0, -z));
    fwd.add(tiles, plank(F, 0.26).translate(0, 0, z * 0.8)); fwd.add(m.steel, fin(F, 0.26).translate(0, 0, -z * 0.8));
    // hinge fairings and stiffeners on the back
    aft.add(m.quietMetal, place(new THREE.CapsuleGeometry(0.52, 12.6, 6, 18), 0.05, 6.7, 0));
    fwd.add(m.quietMetal, place(new THREE.CapsuleGeometry(0.36, 6.6, 6, 18), 0.05, 3.6, 0));
    for (const y of [1.6, 3.6, 5.6]) aft.add(m.quietMetal, new THREE.BoxGeometry(3.7, 0.12, 0.1).translate(2, y, -z * 2.2));
    for (const y of [1.2, 2.8]) fwd.add(m.quietMetal, new THREE.BoxGeometry(2.2, 0.1, 0.1).translate(1.25, y, -z * 1.8));
    const a = i ? Math.PI : 0;
    pieces[`aft${i}`] = { group: hinged(aft.build(), r - 0.02, sb + 1, a), on: 'upper' };
    pieces[`fwd${i}`] = { group: hinged(fwd.build(), r - 0.55, sb + 36.4, a), on: 'upper' };
  });
  return { root: new THREE.Group(), pieces, min: -1.5, max: 124.4, k: 0.52 };
}
