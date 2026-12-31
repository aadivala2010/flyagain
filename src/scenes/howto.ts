import * as THREE from 'three';
import { Blueprint } from '../engine/blueprint';
import { Pool } from '../engine/ground';
import { ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { span } from '../film';
import { GENERIC, buildGeneric, genericLegs } from '../models/generic';
import { EARLY, V, lights, still, xyz, type Example } from './flight';
import { SITE } from './world';

const LENGTH = span('howto').length, K = 0.42, FLOOR = -44;
/** The same booster five times along one flight: middle of the body, lean (+ is nose left), engine. */
const POSES: { x: number; y: number; lean: number; burn: number }[] = [
  { x: -31, y: 0, lean: -0.24, burn: 0 },
  { x: -3, y: 36, lean: 1.2, burn: 0 },
  { x: 15, y: 17, lean: 0.42, burn: 0.8 },
  { x: 23, y: -10, lean: 0.14, burn: 0 },
  { x: 26, y: FLOOR + 10, lean: 0, burn: 0 },
];

/** How a booster gets home, as one still picture. */
export function howtoScene(start: number): Example {
  const C = SITE.howto, group = new THREE.Group(), root = new THREE.Group(), g = buildGeneric();
  root.position.copy(C);
  const sheet = new Blueprint(root, -60, 60), bare = { skipEdges: () => true };
  const place = (o: THREE.Object3D, middle: number, x: number, y: number, lean: number) => {
    const h = new THREE.Group(), inner = new THREE.Group();
    inner.add(o); inner.position.y = -middle; inner.rotation.y = 0.35;
    const spin = new THREE.Group(); spin.add(inner); spin.position.y = 0;
    h.add(spin); h.position.set(x, y, 0); h.rotation.z = lean; h.scale.setScalar(K);
    root.add(h);
    return inner;
  };
  const jets: Plume[] = [], legs: THREE.Object3D[] = [];
  const parts = POSES.map((p, i) => {
    const o = g.lower.clone(), inner = place(o, 17, p.x, p.y, p.lean);
    if (p.burn) { const j = new Plume('methane', 2, 34); j.mesh.position.y = GENERIC.nozzle; inner.add(j.mesh); jets.push(j); }
    if (i === POSES.length - 1) { const l = genericLegs(); l.open(1); inner.add(l.group); legs.push(l.group); }
    return sheet.add(o, bare);
  });
  const top = g.upper.clone();
  const kick = new Plume('methane', 1, 16);
  kick.mesh.position.y = GENERIC.split - 3.4;
  place(top, 51, -25.5, 22, -0.3).add(kick.mesh);
  const upper = sheet.add(top, bare);

  const pool = new Pool(900);
  pool.mesh.position.set(C.x, C.y + FLOOR, 0);
  pool.u.uCentre.value.set(C.x + 14, 0);
  pool.u.uRadius.value = 46;
  group.add(root, pool.mesh);

  const path = new THREE.CatmullRomCurve3([[-34, FLOOR], [-34, -22], [-31, 0], [-22, 22], [-3, 36], [15, 17], [23, -10], [26, -28], [26, FLOOR]].map(([x, y]) => V(C.x + x, C.y + y, -4)), false, 'centripetal');
  path.arcLengthDivisions = 400;
  const p = V(0, 0);
  let homeAt = 0.5, best = -1e9;
  for (let i = 0; i <= 300; i++) { path.getPointAt(i / 300, p); if (p.y > best) { best = p.y; homeAt = i / 300; } }
  const words: Record<string, [number, number]> = { separate: [-22, 1], flip: [9, 39], slow: [25, 18], steer: [32, -9], land: [36, -34] };
  const view = { d: 212, az: 0, el: 1.5, shift: [0.13, 0] as [number, number] };
  return {
    group, sheets: [sheet], from: start - EARLY, to: start + LENGTH - 0.03,
    axis: (u, o) => path.getPointAt(u, o), direct: true,
    anchors: { column: [0, 0], point: (n, o) => o.set(C.x + words[n][0], C.y + words[n][1], 0) },
    keys: [
      { at: start + 0.2, t: xyz(C, -8, -8), ...view, d: 184, az: -7, el: 3, flow: true },
      ...still(start, 0.95, LENGTH - 0.24, { t: xyz(C), ...view }),
    ],
    light: (t, o, d) => { o.copy(C); d.set(-0.8, 0.5, 0.6); return { power: 1.7 * lights(t, LENGTH), radius: 62 }; },
    scrim: (t) => 0.8 * ramp(0.4, 0.8, t),
    thread: () => ({ from: (u, o) => path.getPointAt(u, o), homeAt, width: 2 }),
    update(t) {
      const out = lights(t, LENGTH);
      sheet.set(1, 1);
      // One after another, in the order they happen.
      const seen = parts.map((part, i) => (part.fade.value = ramp(0.1 + 0.15 * i, 0.3 + 0.15 * i, t) * out));
      upper.fade.value = seen[0];
      kick.set(0.8 * seen[0], 0.8, 2);
      jets.forEach((j) => j.set(0.85 * seen[2], 0.6, 2));
      for (const l of legs) l.visible = seen[4] > 0.5;
      pool.u.uLight.value = 0.8 * ramp(0.2, 0.8, t) * out;
      pool.mesh.visible = pool.u.uLight.value > 0.002;
    },
  };
}
