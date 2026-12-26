import * as THREE from 'three';
import { around, mats, spun } from './craft';
import { Kit, fin, lathe, ogive, place, ring, seam } from './kit';
import { baseplate, block, bolts, hoop, motor, raceway, rod, shell, telescope, thrusters, wrap } from './parts';
import { Skin, soot, speck } from './skin';

/**
 * The film's own rocket. Deliberately not any real vehicle: bare-metal stages,
 * a ribbed interstage, four swept tail fins and a wider bulb nose.
 * Units are metres; the engine plane is y = 0.
 */
export const GENERIC = { r: 2.3, split: 37, top: 66, nozzle: -2.6 };

type Paint = ReturnType<typeof paint>;
let cached: Paint | null = null;
/** Bare metal rings and white covers, each painted once and shared by every copy. */
function paint() {
  const { r, split, top } = GENERIC, bulge = 2.75;
  const metal = (y0: number, y1: number, h: number, seed: number) => {
    const s = new Skin(r, y0, y1, '#c6cace', 0.34, 1024, h), step = 1.9;
    for (let y = y0, i = 0; y < y1; y += step, i++) { const g = 192 + Math.round(speck(i + seed) * 16), e = Math.min(y1, y + step); s.band(y, e, `rgb(${g},${g + 2},${g + 5})`, 0.3 + speck(i + seed + 60) * 0.08).line(speck(i + seed + 90) * 6.28, y, e, 0.25, 1, 0.1); }
    for (let y = y0 + step; y < y1 - 0.3; y += step) s.ring(y, 0.55, 2, 0.16).rivets(y + 0.16, 0.13).rivets(y - 0.16, 0.13);
    for (let i = 0; i < h / 110; i++) s.patch(speck(i + seed + 120) * 6.28, y0 + 1 + speck(i + seed + 160) * (y1 - y0 - 2), 0.3 + speck(i + seed + 200) * 0.6, 0.3 + speck(i + seed + 240) * 0.6, { depth: 0.24, round: 0.25, edge: 0.28 });
    return s.grime((u, y, n) => 0.1 * n.streak(u, y), [120, 114, 108]);
  };
  const tank = metal(3.4, 31.4, 2048, 11).band(14.6, 15.5, '#1b1d20', 0.5).band(30.2, 31.4, '#1b1d20', 0.5).grime(soot(3.4, 9, 0.3, 0.5), [90, 78, 68]);
  const second = metal(split, 47.2, 1024, 71).band(44.6, 45.4, '#1b1d20', 0.5);
  const nose = new Skin(bulge, 47.4, top, '#dcdee0', 0.42, 1024, 1024).line(0.4, 49.4, top, -0.8, 2, 0.32).line(0.4 + Math.PI, 49.4, top, -0.8, 2, 0.32).ring(49.4, -0.7, 2, 0.26).ring(56.2, -0.5, 1, 0.16).ring(63, -0.5, 1, 0.16).rivets(49.7, 0.18).rivets(56.5, 0.18).rings(51.6, 55, 1.7, -0.3, 1, 0.08);
  for (const p of around(8, 0, 0.1)) nose.patch(p.a, 50.6, 0.4, 0.4, { depth: -0.35, round: 1, edge: 0.3 }).line(p.a + 0.2, 49.4, 56.2, -0.25, 1, 0.07);
  nose.patch(1.3, 53.4, 0.9, 1.2, { depth: 0.3, round: 0.2, edge: 0.35 });
  const skirt = new Skin(r + 0.3, 0.1, 3.4, '#d6d8da', 0.5, 1024, 256).rivets(0.7, 0.13).rivets(3.2, 0.13).ring(1.9, -0.4, 1, 0.16);
  for (const p of around(12, 0, 0.13)) skirt.line(p.a, 0.5, 3.4, -0.4, 1, 0.14).patch(p.a + 0.26, 1.2, 0.6, 0.7, { depth: 0.2, round: 0.15, edge: 0.3 });
  skirt.grime(soot(0.1, 3.2, 0.6, 0.4), [60, 52, 46]);
  const c = { metalness: 1, relief: 1.1, wear: 0.03 }, gloss = { clearcoat: 0.8, clearcoatRoughness: 0.16 };
  return {
    tank: tank.material(c), second: second.material(c), nose: nose.material(gloss), skirt: skirt.material({ clearcoat: 0.4 }),
    ribs: new THREE.MeshStandardMaterial({ name: 'quiet-ribs', color: 0x7c8189, metalness: 1, roughness: 0.4 }),
  };
}

export interface GenericRocket {
  root: THREE.Group;
  lower: THREE.Group;
  upper: THREE.Group;
  ink: { lower: number[]; upper: number[] };
  /** Only shown in the last scene. */
  legs?: THREE.Group;
}

export function buildGeneric(): GenericRocket {
  const m = mats(), p = (cached ??= paint());
  const { r, split } = GENERIC;

  // ---- First stage ----
  const a = new Kit();
  a.add(p.tank, shell([[r, 3.4], [r, 31.4]], 3.4, 31.4, 112));
  a.add(p.skirt, shell([[r + 0.32, 0.1], [r + 0.32, 0.5], [r + 0.3, 0.5], [r, 3.4]], 0.1, 3.4, 112));
  const engines = [{ x: 0, z: 0 }, ...around(5, 1.52, 0.3)];
  baseplate(a, r + 0.28, 0.12, engines, 0.72, 10);
  for (const e of engines) motor(a, e.x, -0.35, e.z, { exit: 0.66, len: 1.95, bands: [0.42, 0.58, 0.74, 0.9], manifold: 0.18, tubes: true });
  // ribbed interstage
  a.add(m.dark, lathe([[r, 31.4], [r, split], [r - 0.12, split], [r - 0.12, 31.4]], 96));
  const rib = new THREE.BoxGeometry(0.09, split - 31.9, 0.12);
  for (let i = 0; i < 72; i++) { const t = (i / 72) * Math.PI * 2; a.add(p.ribs, place(rib.clone(), Math.cos(t) * (r + 0.04), (split + 31.4) / 2, Math.sin(t) * (r + 0.04), 0, -t, 0)); }
  a.add(m.metal, lathe([[r, 31.4], [r + 0.1, 31.42], [r + 0.1, 31.7], [r, 31.72]], 96), lathe([[r, split - 0.3], [r + 0.1, split - 0.28], [r + 0.1, split], [r - 0.1, split]], 96));
  a.add(m.quietMetal, hoop(r + 0.03, 33.3, 0.16, 0.1), hoop(r + 0.03, 35.1, 0.16, 0.1));
  bolts(a, r + 0.12, 31.56, 64, 0.035); bolts(a, r + 0.12, split - 0.15, 64, 0.035);
  for (const t of [0.9, 0.9 + Math.PI]) raceway(a, m.quietWhite, r, 3.6, 30, 0.5, t, 1.9);
  raceway(a, m.quietWhite, r, 16, 30, 0.22, 2.3, 1.9);
  for (const t of [0.2, 0.2 + Math.PI]) thrusters(a, r + 0.02, 30.8, t, 0.5);
  // fins: skinned, with leading-edge caps and root fairings
  for (const q of around(4, 0, Math.PI / 4)) {
    a.add(m.white, spun(fin([[0, 7.2], [2.9, 2.2], [2.9, -0.4], [0, 0.4]], 0.14).translate(r - 0.05, 0, 0), q.a));
    a.add(m.quietMetal, spun(rod([r, 7.16, 0], [r + 2.85, 2.2, 0], 0.075), q.a), spun(rod([r + 2.85, 2.2, 0], [r + 2.85, -0.36, 0], 0.075), q.a));
    for (const [y, l] of [[1.2, 2.7], [2.6, 2.4], [4, 1.6], [5.4, 0.85]]) a.add(m.quietDark, spun(new THREE.BoxGeometry(l, 0.025, 0.17).translate(r + l / 2, y, 0), q.a));
    a.add(m.quietWhite, block(r + 0.05, 3.6, q.a, 0.14, 6, 0.42, 0.05));
  }

  // ---- Upper stage and nose ----
  const b = new Kit();
  b.add(p.second, shell([[r, split + 0.02], [r, 47.2]], split, 47.2, 112));
  b.add(m.metal, lathe([[0.3, split - 0.6], [r - 0.2, split + 0.02]], 72), lathe([[r, 47.2], [r + 0.08, 47.22], [r + 0.08, 47.5], [r, 47.52]], 96));
  bolts(b, r + 0.1, 47.36, 64, 0.03);
  const bulge = 2.75;
  b.add(p.nose, shell([[r, 47.4], [r + 0.02, 47.6], [bulge, 49.4], [bulge, 56.2], ...ogive(bulge, 56.2, GENERIC.top - 56.2, 0.2).slice(1)], 47.4, GENERIC.top, 112));
  raceway(b, m.quietWhite, r, split + 0.4, 47, 0.42, 0.9, 1.9);
  motor(b, 0, split - 0.9, 0, { exit: 1.05, len: 2.6, throat: 0.24, bands: [0.4, 0.65], vac: true });

  const ink = { lower: [] as number[], upper: [] as number[] };
  for (const y of [3.4, 7, 10.8, 14.6, 15.5, 19.2, 23, 26.6, 30.2]) ring(r, y, 72, ink.lower);
  for (let i = 0; i < 6; i++) seam(r, 3.4, 30.2, (i / 6) * Math.PI * 2 + 0.2, ink.lower, 8);
  ring(r, 31.4, 72, ink.lower); ring(r, split, 72, ink.lower);
  for (let i = 0; i < 18; i++) seam(r + 0.08, 31.9, split - 0.4, (i / 18) * Math.PI * 2, ink.lower, 1);
  for (const y of [40.6, 44.6, 45.4]) ring(r, y, 72, ink.upper);
  for (const y of [49.4, 56.2]) ring(bulge, y, 72, ink.upper);
  for (let i = 0; i < 6; i++) seam(r, split, 47, (i / 6) * Math.PI * 2 + 0.2, ink.upper, 4);
  for (const t of [0.4, 0.4 + Math.PI]) seam(bulge, 49.4, 56.2, t, ink.upper, 5);

  const root = new THREE.Group(), lower = a.build(), upper = b.build();
  // The upper stage pivots about its own middle once it is free.
  root.add(lower, upper);
  return { root, lower, upper, ink };
}

/** Fold-out landing legs, for the last scene. Returned closed; call the setter with 0..1. */
export function genericLegs() {
  const m = mats(), group = new THREE.Group(), hinges: THREE.Group[] = [], struts: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const turn = new THREE.Group(), hinge = new THREE.Group(), l = new Kit(), s = new Kit();
    turn.rotation.y = (i / 4) * Math.PI * 2;
    hinge.position.set(GENERIC.r + 0.25, 1.1, 0);
    l.add(m.white, wrap([[0, 0.42, 0, 0.16], [0.5, 0.6, 0, 0.24], [1.8, 0.62, 0, 0.3], [4.4, 0.42, 0, 0.26], [6.3, 0.26, 0, 0.2], [6.6, 0.18, 0, 0.14]], GENERIC.r + 0.2, 12, 0.25));
    for (const z of [1, -1]) l.add(m.quietMetal, rod([0.05, 0.05, z * 0.44], [0.07, 6.4, z * 0.12], 0.06));
    for (const y of [1, 2.2, 3.4, 4.6]) l.add(m.quietMetal, rod([0.05, y, -0.36 + y * 0.04], [0.05, y, 0.36 - y * 0.04], 0.035));
    l.add(m.quietMetal, place(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 18), 0.04, 0.03, 0, Math.PI / 2, 0, 0));
    l.add(m.quietDark, place(lathe([[0, 0.24], [0.16, 0.22], [0.2, 0.1], [0.54, 0.08], [0.6, 0], [0.54, -0.05], [0, -0.05]], 32), 0.1, 6.66, 0, 0, 0, 2.42));
    telescope(s, 0.13, 3);
    hinge.add(l.build());
    const strut = s.build();
    strut.position.set(GENERIC.r + 0.1, 4.6, 0);
    turn.add(hinge, strut);
    group.add(turn);
    hinges.push(hinge); struts.push(strut);
  }
  group.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  const open = (k: number) => {
    const a = k * 2.42;
    for (const h of hinges) h.rotation.z = -a;
    const x = 0.15 + Math.sin(a) * 4.2, y = 1.1 + Math.cos(a) * 4.2 - 4.6;
    for (const s of struts) { s.rotation.z = -Math.atan2(x, y); s.scale.y = Math.max(0.01, Math.hypot(x, y)); s.visible = k > 0.02; }
  };
  open(0);
  return { group, open };
}
