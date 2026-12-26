import * as THREE from 'three';
import { Kit, bell, fin, lathe, ogive, place, ring, seam, surface, tube, valueNoise } from './kit';

/**
 * The film's own rocket. Deliberately not any real vehicle: bare-metal stages,
 * a ribbed interstage, four swept tail fins and a wider bulb nose.
 * Units are metres; the engine plane is y = 0.
 */
export const GENERIC = { r: 2.3, split: 37, top: 66, nozzle: -2.6 };

let mats: ReturnType<typeof materials> | null = null;
function materials() {
  const n1 = valueNoise(7, 512, 512, 1), n2 = valueNoise(31, 512, 512, 2), n3 = valueNoise(90, 512, 512, 3);
  // Rolled sheet: horizontal weld every quarter tile, vertical weld per half tile, faint rivets.
  const panel = surface(512, 512, [4, 9], (x, y) => {
    const wy = Math.abs(((y + 64) % 128) - 64), wx = Math.abs(((x + (Math.floor(y / 128) % 2) * 128 + 128) % 256) - 128);
    let h = n1(x, y) * 0.22 + n2(x, y) * 0.045;
    if (wy < 2) h += 0.16;
    if (wx < 1.5) h -= 0.12;
    if (Math.abs(wy - 7) < 1.5 && x % 12 < 3) h += 0.12;
    return h;
  }, (x, y) => 0.72 + n1(x, y) * 0.28 + (n3(x, y) - 0.5) * 0.12 + (Math.abs(((y + 64) % 128) - 64) < 2 ? 0.25 : 0), 1.6);
  const paint = surface(256, 256, [6, 8], (x, y) => (y % 128 < 2 ? -0.18 : 0) + (x % 128 < 1.5 ? -0.12 : 0), (x, y) => 0.8 + n1(x * 2, y * 2) * 0.2, 1.4);
  return {
    steel: new THREE.MeshStandardMaterial({ color: 0xc9cdd3, metalness: 1, roughness: 0.3, ...panel }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xd9dbde, metalness: 0, roughness: 0.55, clearcoat: 1, clearcoatRoughness: 0.12, ...paint }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.2, roughness: 0.5 }),
    ribs: new THREE.MeshStandardMaterial({ name: 'ribs', color: 0x7c8189, metalness: 1, roughness: 0.4 }),
    rib: new THREE.MeshStandardMaterial({ color: 0x7c8189, metalness: 1, roughness: 0.4 }),
    bell: new THREE.MeshStandardMaterial({ color: 0x6b6a6c, metalness: 1, roughness: 0.32, side: THREE.DoubleSide }),
    inner: new THREE.MeshStandardMaterial({ color: 0x1c1a1a, metalness: 0.7, roughness: 0.7, side: THREE.DoubleSide }),
  };
}

function engine(kit: Kit, m: NonNullable<typeof mats>, x: number, y: number, z: number, s: number, vac = 1) {
  const b = lathe([...bell(0.16, 0.62 * vac, 1.75 * vac)], 48);
  const lip = lathe([[0.62 * vac, -1.75 * vac], [0.65 * vac, -1.75 * vac], [0.65 * vac, -1.68 * vac], [0.6 * vac, -1.68 * vac]], 48);
  const chamber = lathe([[0.16, 0], [0.24, 0.12], [0.3, 0.22], [0.3, 0.62], [0.2, 0.74], [0, 0.76]], 32);
  const pump = place(new THREE.CylinderGeometry(0.17, 0.17, 0.75, 20), 0.42, 0.35, 0);
  const pipe = tube([[0.42, 0.7, 0], [0.4, 0.95, 0.1], [0.1, 0.92, 0.1], [0, 0.7, 0]], 0.07);
  const pipe2 = tube([[0.42, 0, 0], [0.45, -0.25, 0.05], [0.3, -0.35, 0.1], [0.24, -0.3, 0.05]], 0.06);
  const manifold = place(new THREE.TorusGeometry(0.3, 0.06, 10, 36), 0, -0.3, 0, Math.PI / 2);
  for (const g of [b, lip, manifold]) kit.add(m.bell, place(g, x, y, z, 0, 0, 0, s));
  for (const g of [chamber, pump, pipe, pipe2]) kit.add(m.rib, place(g, x, y, z, 0, 0, 0, s));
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
  const m = (mats ??= materials());
  const { r, split } = GENERIC;

  // ---- First stage ----
  const a = new Kit();
  a.add(m.steel, lathe([[r, 3.4], [r, 31.4]]));
  a.add(m.dark, lathe([[r + 0.02, 14.6], [r + 0.02, 15.5]]), lathe([[r + 0.02, 30.2], [r + 0.02, 31.4]]));
  // engine section skirt and heat shield
  a.add(m.white, lathe([[r + 0.32, 0.1], [r + 0.32, 0.5], [r + 0.3, 0.5], [r, 3.4]]));
  a.add(m.rib, lathe([[0, 0.25], [r + 0.3, 0.1]]));
  // ribbed interstage
  a.add(m.dark, lathe([[r, 31.4], [r, split], [r - 0.12, split], [r - 0.12, 31.4]]));
  const rib = new THREE.BoxGeometry(0.09, split - 31.9, 0.12);
  for (let i = 0; i < 56; i++) {
    const t = (i / 56) * Math.PI * 2;
    a.add(m.ribs, place(rib.clone(), Math.cos(t) * (r + 0.04), (split + 31.4) / 2, Math.sin(t) * (r + 0.04), 0, -t, 0));
  }
  a.add(m.rib, lathe([[r, 31.4], [r + 0.1, 31.42], [r + 0.1, 31.7], [r, 31.72]]), lathe([[r, split - 0.3], [r + 0.1, split - 0.28], [r + 0.1, split], [r - 0.1, split]]));
  // cable raceways
  for (const t of [0.9, 0.9 + Math.PI]) {
    a.add(m.white, place(new THREE.BoxGeometry(0.22, 27.5, 0.5), Math.cos(t) * (r + 0.06), 17.2, Math.sin(t) * (r + 0.06), 0, -t, 0));
  }
  // fins
  for (let i = 0; i < 4; i++) {
    const f = fin([[0, 7.2], [2.9, 2.2], [2.9, -0.4], [0, 0.4]], 0.14);
    f.translate(r - 0.05, 0, 0);
    a.add(m.white, place(f, 0, 0, 0, 0, (i / 4) * Math.PI * 2 + Math.PI / 4, 0));
  }
  engine(a, m, 0, -0.55, 0, 1.15);
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * Math.PI * 2 + 0.3;
    engine(a, m, Math.cos(t) * 1.52, -0.55, Math.sin(t) * 1.52, 1.05);
  }

  // ---- Upper stage and nose ----
  const b = new Kit();
  b.add(m.steel, lathe([[r, split + 0.02], [r, 47.2]]));
  b.add(m.dark, lathe([[r + 0.02, 44.6], [r + 0.02, 45.4]]));
  b.add(m.rib, lathe([[0.3, split - 0.6], [r - 0.2, split + 0.02]]), lathe([[r, 47.2], [r + 0.08, 47.22], [r + 0.08, 47.5], [r, 47.52]]));
  const bulge = 2.75;
  b.add(m.white, lathe([[r, 47.4], [r + 0.02, 47.6], [bulge, 49.4], [bulge, 56.2], ...ogive(bulge, 56.2, GENERIC.top - 56.2, 0.2).slice(1)]));
  b.add(m.white, place(new THREE.BoxGeometry(0.2, 8.8, 0.42), Math.cos(0.9) * (r + 0.05), 42.6, Math.sin(0.9) * (r + 0.05), 0, -0.9, 0));
  engine(b, m, 0, split - 1.4, 0, 1.25, 1.25);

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
  const m = (mats ??= materials()), group = new THREE.Group(), hinges: THREE.Group[] = [], struts: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const turn = new THREE.Group(), hinge = new THREE.Group();
    turn.rotation.y = (i / 4) * Math.PI * 2;
    hinge.position.set(GENERIC.r + 0.25, 1.1, 0);
    const leg = new THREE.Mesh(fin([[-0.42, 0], [0.42, 0], [0.24, 6.6], [-0.24, 6.6]], 0.26).rotateY(Math.PI / 2).translate(0.12, 0, 0), m.white);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.26, 28).rotateZ(-0.62).translate(0.12, 6.7, 0), m.dark);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 12).translate(0, 0.5, 0), m.rib);
    strut.position.set(GENERIC.r + 0.1, 4.6, 0);
    hinge.add(leg, foot);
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
