import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { beam } from './craft';
import { lathe, place } from './kit';

/**
 * Space Shuttle from NASA's own free models (see tools/build-shuttle.mjs).
 * The parts are in inches in orbiter axes: +x nose, +z top. Positions come from
 * published station numbers: x = 1001 - Xo, z = Zo - 400, tank centre Zt = 400.
 */
const IN = 0.0254;
export const SHUTTLE = { height: 56.1, ground: -264 * IN };
/** Orbiter pivot, near its centre of mass, in inches. */
const PIVOT = new THREE.Vector3(-90, 0, -20);

export interface Shuttle {
  /** Stack, nose up, resting on y = 0, orbiter facing +z. */
  root: THREE.Group;
  /** Moves and turns about the orbiter's centre of mass. +x nose, +z top, metres. */
  orbiter: THREE.Group;
  home: THREE.Matrix4;
  gear: THREE.Group;
  tank: THREE.Group;
  boosters: [THREE.Group, THREE.Group];
}

const HIDDEN = /^shut-(bay|bay-fwd|bay-aft|cam|handrails)|evarail|doorlatc|bay-win-(ins|sid)/;

export async function loadShuttle(url: string): Promise<Shuttle> {
  const gltf = await new GLTFLoader().loadAsync(url);
  const get = (n: string) => gltf.scene.getObjectByName(n)!;
  gltf.scene.updateWorldMatrix(true, true);

  const orbiter = new THREE.Group();
  const shell = new THREE.Group();
  shell.scale.setScalar(IN);
  orbiter.add(shell);
  const body = new THREE.Group();
  body.position.copy(PIVOT).negate();
  shell.add(body);

  const src = [get('orbiter'), get('doorL'), get('doorR')];
  for (const o of src) o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh && HIDDEN.test((m.material as THREE.Material).name)) m.visible = false;
  });
  repairSides(src[0]);
  body.add(...src);
  const engine = get('engine');
  const throat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.8 });
  for (const [y, z, pitch, yaw] of [[0, 43, 16, 0], [53, -57, 10, 3.5], [-53, -57, 10, -3.5]]) {
    const e = engine.clone();
    e.position.set(-446, y, z);
    e.rotation.set(0, THREE.MathUtils.degToRad(pitch), THREE.MathUtils.degToRad(yaw));
    const plug = new THREE.Mesh(new THREE.CircleGeometry(20, 32).rotateY(-Math.PI / 2), throat);
    plug.position.x = -30;
    e.add(plug);
    body.add(e);
  }
  // Windows are open holes in the source: line the hull with black so nothing shows through.
  const lining = new THREE.MeshStandardMaterial({ name: 'quiet-lining', color: 0x030304, roughness: 1, envMapIntensity: 0, side: THREE.BackSide });
  const hull: THREE.Mesh[] = [];
  src.forEach((o) => o.traverse((n) => { if ((n as THREE.Mesh).isMesh && n.visible) hull.push(n as THREE.Mesh); }));
  for (const m of hull) m.add(new THREE.Mesh(m.geometry, lining));
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), lining.clone());
  (cabin.material as THREE.Material).side = THREE.FrontSide; // so one window never looks out of another
  cabin.scale.set(60, 52, 38);
  cabin.position.set(505, 0, 35);
  const hatch = new THREE.Mesh(new THREE.CircleGeometry(21, 48), new THREE.MeshStandardMaterial({ name: 'quiet-hatch', color: 0xb9bbbd, roughness: 0.6 }));
  const pane = new THREE.Mesh(new THREE.CircleGeometry(5.5, 32).translate(0, 0, 0.4), new THREE.MeshStandardMaterial({ name: 'quiet-pane', color: 0x07090c, roughness: 0.1 }));
  hatch.add(pane);
  hatch.rotation.set(-Math.PI / 2, 0.083, 0);
  hatch.position.set(479, 103.2, -35);
  // A black wall behind the cabin, cut to the hull. Two nose panels wear the wrong picture: cover them.
  const span = [134, 137, 145, 147, 120, 107, 103, 103, 95, 94, 94, 94, 91], rim = [...span, ...span.slice(1, -1).reverse()].map((d, i) => { const a = (i / 12 - 0.5) * Math.PI; return new THREE.Vector2(Math.sin(a) * d * 0.97, Math.cos(a) * d * 0.97); });
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(rim)).rotateY(-Math.PI / 2), lining.clone());
  (wall.material as THREE.Material).side = THREE.DoubleSide;
  wall.position.set(455, 0, 10);
  const T = [567.5, -25, 44.75, 549.25, -29.25, 58.5, 536.25, -44.75, 57.5], [a, b, c, d] = [[534.25, -93, -3], [567, -86.75, -14.75], [567.5, -83.5, 1.5], [535, -89.25, 13.5]];
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute([...T, ...a, ...b, ...c, ...a, ...c, ...d, ...a, ...b, ...d, ...b, ...c, ...d], 3));
  sheet.computeVertexNormals();
  const at = sheet.getAttribute('position'), nr = sheet.getAttribute('normal');
  for (let i = 0; i < at.count; i++) { const s = nr.getY(i) > 0 ? -1 : 1; nr.setXYZ(i, nr.getX(i) * s, nr.getY(i) * s, nr.getZ(i) * s); at.setXYZ(i, at.getX(i) + nr.getX(i) * 0.6, at.getY(i) + nr.getY(i) * 0.6, at.getZ(i) + nr.getZ(i) * 0.6); }
  const cover = new THREE.Mesh(sheet, new THREE.MeshStandardMaterial({ name: 'quiet-cover', color: 0xdcdcdc, roughness: 0.62, side: THREE.DoubleSide }));
  body.add(cabin, hatch, wall, cover);
  const gear = landingGear();
  body.add(gear);
  prune(body);

  const root = new THREE.Group();
  const stack = new THREE.Group(); // inches, orbiter axes -> metres, nose up
  stack.rotation.z = Math.PI / 2;
  stack.position.set(0, 791 * IN, 190 * IN);
  root.add(stack);

  const tank = new THREE.Group();
  tank.position.set(480 * IN, 0, -336.5 * IN);
  const t = get('tank');
  t.rotation.x = Math.PI / 2;
  const tw = new THREE.Group();
  tw.scale.setScalar(IN);
  tw.add(t);
  tank.add(tw);
  stack.add(tank);

  const boosters = [-250.5, 250.5].map((y) => {
    const g = new THREE.Group(), w = new THREE.Group(), b = get('booster').clone();
    w.scale.setScalar(IN);
    if (y > 0) b.rotation.x = Math.PI;
    w.add(b);
    g.add(w);
    g.position.set(104 * IN, y * IN, -336.5 * IN);
    stack.add(g);
    return g;
  }) as [THREE.Group, THREE.Group];

  orbiter.position.copy(PIVOT).multiplyScalar(IN);
  stack.add(orbiter);
  root.updateMatrixWorld(true);
  const home = orbiter.matrixWorld.clone();
  return { root, orbiter, home, gear, tank, boosters };
}

function prune(o: THREE.Object3D) {
  const dead: THREE.Object3D[] = [];
  o.traverse((n) => { if (!n.visible) dead.push(n); });
  dead.forEach((n) => n.removeFromParent());
}

/**
 * The source file uses one side texture on both flanks (so one flank reads
 * backwards) and is missing a panel on the port side. Re-split by side, add it.
 */
function repairSides(orbiter: THREE.Object3D) {
  const sides: THREE.Mesh[] = [];
  orbiter.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh && /^side (prt|stb)$/.test((m.material as THREE.Material).name)) sides.push(m);
  });
  const mats = { prt: null, stb: null } as Record<'prt' | 'stb', THREE.Material | null>;
  for (const m of sides) mats[(m.material as THREE.Material).name.slice(5) as 'prt' | 'stb'] = m.material as THREE.Material;
  const bins = { prt: [] as THREE.BufferGeometry[], stb: [] as THREE.BufferGeometry[] };
  const parent = sides[0].parent!;
  for (const m of sides) {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    const p = g.getAttribute('position'), nrm = g.getAttribute('normal'), uv = g.getAttribute('uv');
    const out = { prt: { p: [] as number[], n: [] as number[], u: [] as number[] }, stb: { p: [] as number[], n: [] as number[], u: [] as number[] } };
    for (let i = 0; i < p.count; i += 3) {
      const o = out[p.getY(i) + p.getY(i + 1) + p.getY(i + 2) < 0 ? 'stb' : 'prt'];
      for (let k = i; k < i + 3; k++) {
        o.p.push(p.getX(k), p.getY(k), p.getZ(k));
        o.n.push(nrm.getX(k), nrm.getY(k), nrm.getZ(k));
        o.u.push(uv.getX(k), uv.getY(k));
      }
    }
    for (const s of ['prt', 'stb'] as const) if (out[s].p.length) bins[s].push(make(out[s].p, out[s].n, out[s].u));
    m.visible = false;
  }
  const U = (x: number) => 0.408 + 0.000785 * x, V = (z: number) => 0.744 + 0.00551 * z;
  const p: number[] = [], n: number[] = [], u: number[] = [];
  // The panel itself, then a wedge behind it, set just under the skin around it.
  for (const c of [[[118, 107.2, 0], [-195, 107.2, 0], [-195, 109.4, -96], [118, 109.4, -96]], [[-190, 107.4, -30], [-330, 107.4, -30], [-330, 108.6, -98], [-190, 108.6, -98]]])
    for (const i of [0, 2, 1, 0, 3, 2]) { p.push(...c[i]); n.push(0, 1, 0.03); u.push(U(c[i][0]), V(c[i][2])); }
  bins.prt.push(make(p, n, u));
  for (const s of ['prt', 'stb'] as const) parent.add(new THREE.Mesh(mergeGeometries(bins[s]), mats[s]!));
}
const make = (p: number[], n: number[], u: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  return g;
};

/** Tricycle gear: twin wheels on a shock strut, braced into the well, with doors hinged on the hull. Inches. */
function landingGear() {
  const g = new THREE.Group();
  g.name = 'gear';
  const S = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const paint = S({ color: 0xd4d6d9, metalness: 0.15, roughness: 0.45 }), chrome = S({ color: 0xe6e8ea, metalness: 1, roughness: 0.16 }), steel = S({ color: 0x6d7178, metalness: 0.8, roughness: 0.42 });
  const rubber = S({ color: 0x1a1a1b, roughness: 0.88 }), tile = S({ color: 0x141416, roughness: 0.5 });
  type P3 = [number, number, number];
  const add = (o: THREE.Object3D, mat: THREE.Material, list: THREE.BufferGeometry[]) => o.add(new THREE.Mesh(mergeGeometries(list.map((q) => (q.index ? q.toNonIndexed() : q))), mat));
  const post = (r: number, z0: number, z1: number, x = 0) => new THREE.CylinderGeometry(r, r, z1 - z0, 28).rotateX(Math.PI / 2).translate(x, 0, (z0 + z1) / 2);
  /** `side`: which way is outboard, 0 for the nose leg. `aft`: which way the drag brace runs. */
  const leg = (x: number, y: number, hull: number, d: number, w: number, gap: number, R: number, side: number, aft: number, G = -264) => {
    const L = new THREE.Group(), r = d / 2, A = G + r, top = hull + 22, mid = A + (hull - A) * 0.42;
    // Shock strut: a painted outer cylinder with collars, a bright piston, and the axle
    add(L, paint, [
      post(R, mid, top), post(R * 1.2, mid, mid + R * 0.7), post(R * 1.16, hull - R * 1.7, hull - R * 0.8), post(R * 1.05, A - R * 0.5, A + R * 0.9),
      beam([0, 0, mid + R], [aft * (hull - mid) * 1.05, 0, top], R * 0.42), // drag brace
      ...(side ? [beam([0, 0, mid + R * 1.4], [0, -side * (hull - mid) * 0.8, top], R * 0.36)] : [-1, 1].map((s) => beam([0, 0, mid + R * 1.4], [0, s * 15, top], R * 0.36))),
    ]);
    add(L, chrome, [post(R * 0.68, A, mid + 2)]);
    // Torque links: the scissor that stops the wheels turning about the strut
    const knee: P3 = [-aft * R * 2.5, 0, (A + mid) / 2 + R * 0.4];
    add(L, steel, [
      ...[-1, 1].flatMap((s) => [beam([-aft * R * 0.7, s * R * 0.45, mid + R * 0.3], [knee[0], s * R * 0.2, knee[2]], R * 0.17), beam([-aft * R * 0.7, s * R * 0.45, A + R * 0.5], [knee[0], s * R * 0.2, knee[2]], R * 0.17)]),
      place(new THREE.CylinderGeometry(R * 0.24, R * 0.24, R * 0.9, 14), ...knee),
      place(new THREE.CylinderGeometry(R * 0.46, R * 0.46, gap + w * 0.9, 20), 0, 0, A),
      ...[-1, 1].map((s) => place(new THREE.CylinderGeometry(r * 0.46, r * 0.46, w * 0.34, 32), 0, s * (gap / 2 - w * 0.5), A)), // brakes
      beam([aft * R * 0.95, R * 0.5, A + R], [aft * R * 1.05, R * 0.5, hull], R * 0.09), // brake line
    ]);
    // Rounded tyres with grooves, on dished wheels with bolts
    const h = w / 2, tyre: [number, number][] = [[r * 0.56, -h * 0.72], [r * 0.7, -h * 0.98], [r * 0.84, -h], [r * 0.94, -h * 0.84], [r * 0.985, -h * 0.6]];
    for (const c of [-0.42, -0.14, 0.14, 0.42]) tyre.push([r, h * (c - 0.09)], [r * 0.972, h * (c - 0.035)], [r * 0.972, h * (c + 0.035)], [r, h * (c + 0.09)]);
    tyre.push([r * 0.985, h * 0.6], [r * 0.94, h * 0.84], [r * 0.84, h], [r * 0.7, h * 0.98], [r * 0.56, h * 0.72]);
    const rim: [number, number][] = [[0, h * 0.62], [r * 0.13, h * 0.62], [r * 0.15, h * 0.42], [r * 0.3, h * 0.3], [r * 0.44, h * 0.42], [r * 0.5, h * 0.8], [r * 0.58, h * 0.84], [r * 0.58, h * 0.6]];
    const rims: THREE.BufferGeometry[] = [], bolts: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const at = s * gap / 2;
      for (const f of [-1, 1]) rims.push(lathe([...rim].reverse(), 48).rotateX(f > 0 ? 0 : Math.PI).translate(0, at, A));
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; bolts.push(new THREE.CylinderGeometry(r * 0.05, r * 0.05, w * 0.12, 8).translate(Math.cos(a) * r * 0.3, at + s * h * 0.34, A + Math.sin(a) * r * 0.3)); }
    }
    add(L, rubber, [-1, 1].map((s) => place(lathe(tyre, 64), 0, s * gap / 2, A)));
    add(L, paint, rims);
    add(L, steel, bolts);
    L.position.set(x, y, 0);
    g.add(L);
  };
  leg(612, 0, -116, 32, 9.5, 21, 6.2, 0, 1, -220.6); // shorter: the orbiter rests nose-down
  for (const s of [1, -1]) leg(-178, s * 136, -130, 44.5, 17, 38, 9.5, s, 1);
  /** Hinged along its top edge at the hull: black tile outside, white inside, a stiffening frame between. */
  const flap = (x: number, y: number, z: number, long: number, deep: number, out: number, open: number) => {
    const D = new THREE.Group(), s = new THREE.Shape(), c = deep * 0.22, a = long / 2;
    s.moveTo(-a, 3); s.lineTo(a, 3); s.lineTo(a, c - deep); s.lineTo(a - c, -deep); s.lineTo(c - a, -deep); s.lineTo(-a, c - deep); s.closePath();
    const sheet = (t: number, k: number) => new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).rotateX(Math.PI / 2).scale(k, 1, k);
    add(D, tile, [sheet(2.6, 1).translate(0, out > 0 ? 2.6 : 0, 0)]);
    add(D, paint, [sheet(0.8, 0.94).translate(0, out > 0 ? 0 : 0.8, -deep * 0.03),
      ...[-0.32, 0, 0.32].map((k) => new THREE.BoxGeometry(3, 2.2, deep * 0.8).translate(k * long, -out * 1.2, -deep * 0.5)), new THREE.BoxGeometry(long * 0.86, 2.2, 3).translate(0, -out * 1.2, -deep * 0.5)]);
    D.rotation.x = out * open;
    D.position.set(x, y, z);
    g.add(D);
  };
  for (const s of [1, -1]) { flap(630, s * 21, -115, 108, 25, s, 0.12); flap(-160, s * 176, -126, 150, 58, s, 0.16); }
  return g;
}
