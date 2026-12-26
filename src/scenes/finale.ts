import * as THREE from 'three';
import { Pool } from '../engine/ground';
import { lerp, lin, ramp } from '../engine/math';
import { Glow, Plume, type Fuel } from '../engine/plume';
import { Sketch, type Pt, type Stroke } from '../engine/sketch';
import { Thread } from '../engine/thread';
import type { SceneId } from '../content';
import { span } from '../film';
import { falconLegs, swing } from '../models/boosters';
import type { Built } from '../models/craft';
import type { Shuttle } from '../models/shuttle';
import type { Blueprint } from '../engine/blueprint';
import { EARLY, dust, lights, type Example } from './flight';
import { SITE } from './world';

const LENGTH = span('finale').length;
/** Metres across the picture in the wide shot, and where the ground sits below its middle. */
const WIDE = 313, EYE = 61.7, FAR = 353;
/** Left to right, smallest first: place across the picture, when each is drawn, and the turn that shows its best side. */
const PLACE: [SceneId, number, number, number][] = [
  ['spaceshipone', 0.1, -0.22, -10], ['dcx', 0.19, -0.02, 16], ['electron', 0.285, 0.14, -20], ['newshepard', 0.385, 0.24, 18],
  ['shuttle', 0.5, 0.42, -27], ['falcon', 0.61, 0.58, 18], ['longmarch', 0.71, 0.68, -16], ['newglenn', 0.81, 0.78, 20], ['starship', 0.915, 0.9, 26],
];
const OUT = 2.32, TURN = 2.78, DOWN = 3.3;
/** Between the last two moves the film's own line changes from the ground to the last way home. */
const HAND = 3.5;

interface Flyer {
  id: SceneId;
  fuel: Fuel; radius: number; length: number; nozzle: number;
  /** Top and half-width of its path. The small ones never went as far, and their lines say so. */
  top: number; wide: number;
  /** How high its base sits once it is home: on its legs, or hanging where it was caught. */
  rest: number;
  legs(b: Built, k: number): void;
}
const none = () => {};
const FLYERS: Flyer[] = [
  { id: 'dcx', fuel: 'hydrogen', radius: 0.8, length: 9, nozzle: 0.6, top: 46, wide: 6, rest: 0, legs: none },
  { id: 'newshepard', fuel: 'hydrogen', radius: 0.62, length: 13, nozzle: 0, top: 74, wide: 7, rest: 0.38, legs: (b, k) => swing(b.get, 'leg', 4, -2.4 * k) },
  { id: 'falcon', fuel: 'kerosene', radius: 1.7, length: 40, nozzle: -0.8, top: 200, wide: 10, rest: 2.5, legs: (b, k) => falconLegs(b.get, k) },
  { id: 'longmarch', fuel: 'kerosene', radius: 2.2, length: 46, nozzle: -1.2, top: 200, wide: 10, rest: 7, legs: (b, k) => swing(b.get, 'hook', 4, -1.06 * k) },
  { id: 'newglenn', fuel: 'methane', radius: 3.1, length: 62, nozzle: -1, top: 200, wide: 10, rest: 2.6, legs: (b, k) => swing(b.get, 'leg', 6, -2.2 * k) },
  { id: 'starship', fuel: 'methane', radius: 4.1, length: 80, nozzle: -1, top: 200, wide: 10, rest: 12, legs: none },
];

export interface Finale extends Example {
  /** Give every borrowed model back to its own scene. */
  release(): void;
}

/**
 * Everything side by side at one scale, then the ones that came home upright
 * all fly at once. The models are borrowed from their own scenes.
 */
export function finaleScene(start: number, examples: Partial<Record<SceneId, Example>>, shuttle: Shuttle, stack: Blueprint, poseShuttle: () => void): Finale {
  const C = SITE.finale, group = new THREE.Group(), at = (f: number) => C.x + (f - 0.5) * WIDE;
  const spot = new Map(PLACE.map(([id, f]) => [id, at(f)]));

  // ---- Borrowed models ----
  const loans = PLACE.map(([id, , when, face]) => {
    const b = examples[id]?.built, root = b?.root ?? shuttle.root, sheet = b?.sheet ?? stack;
    return { id, b, root, sheet, when, face: THREE.MathUtils.degToRad(face), home: root.position.clone(), turn: root.rotation.clone(), scale: root.scale.x, parent: null as THREE.Object3D | null };
  });
  // From this far away the shadows of small fittings cannot be seen, and there are a great many of them.
  const fittings: THREE.Mesh[] = [];
  for (const l of loans) l.root.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh && m.castShadow && ((m.material as THREE.Material).name ?? '').startsWith('quiet')) fittings.push(m); });
  let held = false;
  const borrow = () => {
    if (held) return;
    held = true;
    for (const m of fittings) m.castShadow = false;
    for (const l of loans) {
      if (l.b) examples[l.id]!.update(1.2); else poseShuttle();
      l.parent = l.root.parent;
      group.add(l.root);
      l.root.scale.setScalar(1);
      if (l.id === 'spaceshipone') l.b!.get('body').position.set(0, 1.6, 0);
    }
  };
  const release = () => {
    if (!held) return;
    held = false;
    for (const m of fittings) m.castShadow = true;
    for (const l of loans) {
      l.parent!.add(l.root);
      l.root.position.copy(l.home);
      l.root.rotation.copy(l.turn);
      l.root.scale.setScalar(l.scale);
      if (l.b) for (const p of Object.values(l.b.part)) p.fade.value = 1;
    }
  };

  // ---- The stage ----
  const pool = new Pool(3000);
  pool.mesh.position.set(C.x, C.y, 0);
  pool.u.uRadius.value = 230;
  const someone = person();
  someone.position.set(at(0.1) - 7.5, C.y, 0);
  group.add(pool.mesh, someone);

  // Plain drawings of what caught the two that have no legs: a tower, and cables on a frame.
  const S = spot.get('starship')! - C.x, L = spot.get('longmarch')! - C.x, grip = 12 + 63.6, net = 7 + 37.4;
  const zig = (x: number, w: number, h: number, step: number): Pt[] => Array.from({ length: Math.round(h / step) + 1 }, (_, i): Pt => [x + (i % 2 ? w : 0), i * step]);
  const strokes: Stroke[] = [
    { pts: [[S + 9, 0], [S + 9, 140], [S + 18, 140], [S + 18, 0]], to: 0.8 },
    { pts: zig(S + 9, 9, 140, 10), to: 0.9, alpha: 0.5 },
    { pts: [[S + 9, grip + 2], [S - 6.5, grip + 0.6], [S - 6.5, grip - 0.6], [S + 9, grip - 2.4]], from: 0.5, to: 1 },
    { pts: [[L - 15, 0], [L - 15, net + 1.5], [L + 15, net + 1.5], [L + 15, 0]], to: 0.8 },
    { pts: [[L - 15, net + 1.5], [L - 2.6, net - 0.6], [L + 2.6, net - 0.6], [L + 15, net + 1.5]], from: 0.6, to: 1 },
  ];
  const catchers = new Sketch(strokes, ([x, y]) => new THREE.Vector3(C.x + x, C.y + y, -7), 1.5);
  const floor = new Sketch([{ pts: [[-WIDE * 0.55, 0], [WIDE * 0.55, 0]] }], ([x, y]) => new THREE.Vector3(C.x + x, C.y + y, 0), 1.4);
  group.add(catchers.mesh, floor.mesh);

  // ---- The flights ----
  const flights = FLYERS.map((f, i) => {
    const x = spot.get(f.id)!, b = examples[f.id]!.built!, stand = f.id === 'dcx' ? 0 : -b.craft.min;
    const plume = new Plume(f.fuel, f.radius, f.length), flare = new Glow({ hydrogen: 0x8fa6ff, kerosene: 0xff9a4a, methane: 0x6db8ff, solid: 0, reentry: 0 }[f.fuel]);
    const path = (u: number, o: THREE.Vector3) => { const a = u * Math.PI * 2; return o.set(x - f.wide * Math.sin(a) ** 3, C.y + (f.top * (1 - Math.cos(a))) / 2, 0); };
    // Its line runs behind it, and stops where it stopped.
    const hang = { y: 0 }, drawn = (u: number, o: THREE.Vector3) => { path(u, o); o.z = -9; o.y = Math.max(o.y, C.y + hang.y); };
    const lag = 0.012 * i, size = 6 + f.radius * 2.4, reach = 9 + f.radius * 7;
    const up = dust(34, new THREE.Vector3(x, C.y, 0), OUT - 0.01 + lag, reach, size, 0.5), down = dust(30, new THREE.Vector3(x, C.y, 0), DOWN - 0.13 + lag, reach * 0.9, size, 0.4);
    const line = new Thread();
    for (const d of [up, down]) d.u.uFireColor.value.set(f.fuel === 'kerosene' ? 0xffa455 : 0x9fc4ff);
    group.add(plume.mesh, flare.mesh, up.mesh, down.mesh, line.group);
    const progress = (t: number) => 0.5 * Math.pow(lin(OUT + lag, TURN + lag, t), 1.25) + 0.5 * (1 - Math.pow(1 - lin(TURN + lag, DOWN + lag, t), 1.3));
    return { ...f, b, x, stand, plume, flare, path, drawn, hang, up, down, line, lag, progress };
  });
  const flying = new Set(FLYERS.map((f) => f.id)), p = new THREE.Vector3();

  const wide = { t: [C.x, C.y + EYE, 0] as [number, number, number], d: FAR, az: 0, el: 1.5 };
  return {
    group, sheets: loans.map((l) => l.sheet), from: start - EARLY, to: start + LENGTH - 0.03, release,
    axis: (u, o) => o.set(C.x + (u - 0.5) * WIDE * 1.1, C.y, 0), direct: true,
    anchors: { column: [0, 0], point: (n, o) => o.set(spot.get(n as SceneId)!, C.y, 0) },
    keys: [
      { at: start + 0.12, t: [at(0.095), C.y + 5, 0], d: 36, az: -24, el: 4, flow: true },
      { at: start + 0.45, t: [at(0.23), C.y + 9, 0], d: 74, az: -20, el: 3, flow: true },
      { at: start + 0.8, t: [at(0.4), C.y + 28, 0], d: 168, az: -13, el: 2, flow: true },
      { at: start + 1.12, t: [at(0.49), C.y + 50, 0], d: 280, az: -5, el: 1.5, flow: true },
      { at: start + 1.46, ...wide }, { at: start + 2.26, ...wide },
      { at: start + 2.78, t: [C.x, C.y + 142, 0], d: 640, az: 0, el: 0, flow: true },
      { at: start + 3.33, ...wide }, { at: start + LENGTH - 0.24, ...wide },
    ],
    light: (t, o, d) => {
      const k = ramp(0.2, 1.4, t);
      o.set(lerp(at(0.12), C.x, k), C.y + lerp(8, 50, k), 0); d.set(-0.7, 0.55, 0.7);
      return { power: 1.9 * lights(t, LENGTH), radius: lerp(40, 178, k) };
    },
    thread: (t) => (t >= HAND ? { from: flights[5].drawn, homeAt: 0.5, width: 2.2 } : { from: (u, o) => { o.set(C.x + (u - 0.5) * WIDE * 1.1, C.y, 0); }, width: 1.4, opacity: 1 - 0.45 * ramp(0, 1, t) }),
    setSmoke: (d) => { for (const f of flights) f.up.density = f.down.density = Math.max(0.6, d); },
    update(t) {
      borrow();
      const out = lights(t, LENGTH);
      for (const l of loans) {
        // The ones that came home another way step back to outlines while the others fly.
        const rest = flying.has(l.id) ? 0 : ramp(2.24, 2.5, t), d = lin(l.when, l.when + 0.32, t);
        l.sheet.set(ramp(0, 1, d) * 0.35 + d * 0.65, lin(l.when + 0.22, l.when + 0.55, t) * (1 - rest), out * (1 - 0.68 * rest));
        l.root.position.set(spot.get(l.id)!, C.y + (l.b && l.id !== 'dcx' && l.id !== 'spaceshipone' ? -l.b.craft.min : 0), 0);
        l.root.rotation.set(0, l.face, 0);
      }
      for (const f of flights) {
        const u = f.progress(t), home = ramp(0.5, 0.97, u), apart = lin(0.3, 0.5, u);
        f.path(u, p);
        f.b.root.position.set(p.x, p.y + lerp(f.stand, f.rest, home), 0);
        // The top part carries on. Only the part that flies back is there on the way down.
        if (f.id !== 'dcx') { f.b.get('upper').position.set(0, 60 * apart * apart * (f.top / 200), 0); f.b.part.upper.fade.value = 1 - ramp(0.45, 1, apart); }
        f.legs(f.b, ramp(0.86, 0.96, u));
        const go = ramp(OUT - 0.03 + f.lag, OUT + f.lag, t) * (1 - ramp(0.36, 0.42, u)), brake = ramp(0.76, 0.82, u) * (1 - ramp(DOWN - 0.012 + f.lag, DOWN + 0.012 + f.lag, t));
        f.plume.mesh.position.copy(f.b.root.position).setY(f.b.root.position.y + f.nozzle);
        f.plume.set(go + brake * 0.85, 0.5 + 0.5 * go * ramp(0, 0.1, u), t * 6);
        f.flare.mesh.position.copy(f.plume.mesh.position);
        f.flare.set((go + brake) * 0.5, 8 + f.radius * 6, 2.4);
        const h = f.b.root.position.y - C.y;
        for (const [s, burn] of [[f.up, go], [f.down, brake]] as const) {
          s.u.uFire.value.set(f.x, C.y + 4, 0);
          s.u.uFirePower.value = (burn * 1.4) / (1 + Math.pow(h / 24, 2));
          s.u.uFade.value = out;
          s.update(Math.min(t, 3.6));
        }
        f.hang.y = f.rest * ramp(0.88, 0.98, u);
        f.line.set({ from: f.drawn, b: u, homeAt: 0.5, width: 2.2, opacity: f.id === 'starship' && t >= HAND ? 0 : out * ramp(OUT + f.lag, OUT + 0.05 + f.lag, t) });
      }
      catchers.set(ramp(2.7, 3.1, t), 0.6 * out);
      floor.set(t >= HAND ? 1 : 0, 0.55 * out);
      someone.visible = t < 2.4;
      const lit = ramp(0.1, 0.6, t) * out;
      pool.mesh.visible = lit > 0.002;
      pool.u.uLight.value = lit * 0.55;
      pool.u.uCentre.value.set(lerp(at(0.14), C.x, ramp(0.2, 1.4, t)), 0);
    },
  };
}

/** Someone 1.8 m tall, so the first shot has a size everyone knows. */
function person() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xe8eaee, roughness: 0.7 });
  const add = (geo: THREE.BufferGeometry, x: number, y: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); o.castShadow = true; g.add(o); };
  add(new THREE.SphereGeometry(0.12, 20, 16).scale(0.9, 1.12, 1), 0, 1.66);
  add(new THREE.CapsuleGeometry(0.15, 0.36, 6, 16).scale(1.15, 1, 0.75), 0, 1.16);
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.075, 0.7, 5, 12), s * 0.1, 0.43);
    add(new THREE.CapsuleGeometry(0.05, 0.52, 5, 12).rotateZ(s * 0.12), s * 0.255, 1.08);
  }
  return g;
}
