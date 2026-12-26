import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
  const c = [[118, 107.2, 0], [-195, 107.2, 0], [-195, 109.4, -96], [118, 109.4, -96]];
  const p: number[] = [], n: number[] = [], u: number[] = [];
  for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...c[i]); n.push(0, 1, 0.03); u.push(U(c[i][0]), V(c[i][2])); }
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

/** Simple tricycle gear: twin nose wheels, twin wheels per main leg. Inches. */
function landingGear() {
  const g = new THREE.Group();
  g.name = 'gear';
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.9, roughness: 0.35 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111112, roughness: 0.75 });
  const door = new THREE.MeshStandardMaterial({ color: 0x131315, roughness: 0.5, side: THREE.DoubleSide });
  const G = -264;
  const leg = (x: number, y: number, top: number, d: number, w: number, gap: number) => {
    const L = new THREE.Group();
    const h = top - (G + d / 2);
    const strut = place(new THREE.CylinderGeometry(6.5, 6.5, h * 0.62, 20).rotateX(Math.PI / 2), 0, 0, h * 0.69 + G + d / 2);
    const piston = place(new THREE.CylinderGeometry(4.2, 4.2, h * 0.5, 20).rotateX(Math.PI / 2), 0, 0, h * 0.22 + G + d / 2);
    const axle = place(new THREE.CylinderGeometry(3.4, 3.4, gap + w, 16), 0, 0, G + d / 2);
    const brace = new THREE.CylinderGeometry(2.6, 2.6, h * 0.8, 12).rotateX(Math.PI / 2).rotateY(0.55);
    place(brace, 20, 0, h * 0.62 + G + d / 2);
    L.add(new THREE.Mesh(mergeGeometries([strut, piston, axle, brace]), metal));
    const r = d / 2;
    const tyre = () => lathe([[r * 0.52, -w / 2], [r * 0.9, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.9, w / 2], [r * 0.52, w / 2]], 40);
    const hub = () => new THREE.CylinderGeometry(r * 0.54, r * 0.54, w * 0.8, 28);
    L.add(new THREE.Mesh(mergeGeometries([-1, 1].map((s) => place(tyre(), 0, s * gap / 2, G + r))), rubber));
    L.add(new THREE.Mesh(mergeGeometries([-1, 1].map((s) => place(hub(), 0, s * gap / 2, G + r))), metal));
    L.position.set(x, y, 0);
    g.add(L);
    return L;
  };
  leg(612, 0, -95, 32, 8.8, 22);
  leg(-178, 136, -100, 44.5, 16, 36);
  leg(-178, -136, -100, 44.5, 16, 36);
  const flap = (x: number, y: number, l: number, h: number, z: number) => {
    const d = new THREE.Mesh(new THREE.BoxGeometry(l, 2, h), door);
    d.position.set(x, y, z - h / 2);
    g.add(d);
  };
  flap(640, 24, 90, 34, -122); flap(640, -24, 90, 34, -122);
  flap(-160, 100, 150, 50, -136); flap(-160, -100, 150, 50, -136);
  return g;
}
