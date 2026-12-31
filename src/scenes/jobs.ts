import * as THREE from 'three';
import type { SceneId } from '../content';
import { Blueprint } from '../engine/blueprint';
import { ease, ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { folded, satellite, slot } from '../models/cargo';
import { Kit } from '../models/kit';
import { mats } from '../models/craft';
import { GLOBE, astronaut, hls, legs, marsTop, moonTop } from '../models/lander';
import { copy } from './ahead';
import { EARLY, V, lights, still, xyz, type Example } from './flight';
import { Globe } from './future';
import { SITE } from './world';

/** Heights on the ship, metres: its foot, its middle, the slot. */
const FOOT = 72.35, MIDDLE = 98.4, SLOT = 101;
/** How far the hull stands off the ground on its legs. */
const STAND = 2.6;
/** Where each world's ground is, and how much bigger the worlds are than on "The road ahead". */
const MARS = V(-22.5, -9), MOON = V(5.5, -43), WIDE = 1.22;
/** How far each packed satellite has gone from the middle of the ship. */
const GONE = [4.7, 18, 32];

/** What Starship is for: satellites now. Then the same ship flies on to Mars, and its Moon version stands on the Moon. */
export function jobsScene(start: number, made: Partial<Record<SceneId, Example>>): Example {
  const C = SITE.jobs, group = new THREE.Group(), root = new THREE.Group();
  root.position.copy(C);
  const sheet = new Blueprint(root, -60, 60), earth = new Globe(`${import.meta.env.BASE_URL}textures/earth.webp`, 60, 0.985, 0.55, 3.6, 1.4);
  earth.mesh.position.copy(C).add(V(0, -97, -24));
  group.add(root, earth.mesh);
  const stage = () => { const g = new THREE.Group(); root.add(g); return g; };
  const pose = (nose: THREE.Vector3, out: THREE.Vector3) => { nose.normalize(); out.normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(out, nose, out.clone().cross(nose))); };

  // The ship: +y to the nose, +x out of the slot
  const ship = stage(), hull = copy(made.starship!.built!, 'upper'), door = slot(), feet = new Kit(), gear = new THREE.Group();
  hull.position.y = -MIDDLE; hull.rotation.y = -Math.PI / 2;
  door.position.y = SLOT - MIDDLE;
  legs(feet);
  const HIP = 6.6, stand = feet.build();
  stand.position.y = -HIP; gear.position.y = FOOT - STAND - MIDDLE + HIP;
  gear.add(stand); ship.add(hull, door, gear);
  // Nose tipped towards us, so the satellites show their faces
  const NOSE = V(-0.34, 0.85, 0.36).normalize(), side = V(0.8, 0.46, 0.6), OUT = side.addScaledVector(NOSE, -side.dot(NOSE)).normalize(), flying = pose(NOSE, OUT), landed = pose(V(0, 1), V(0.45, 0, 0.9));
  const from = V(-20, 6), to = MARS.clone().add(V(0, STAND + MIDDLE - FOOT));

  // Its satellites: packed ones sliding out, and one that has opened its wings
  const packed = stage(), door0 = V(0, SLOT - MIDDLE).applyQuaternion(flying).add(from);
  const slabs = GONE.map(() => { const o = folded(); o.quaternion.copy(flying); packed.add(o); return o; });
  const open = stage(), sat = satellite();
  sat.scale.setScalar(2); sat.rotation.set(-0.5, 0.86, 0.34); sat.position.set(3, 35, -14); open.add(sat);

  // The two worlds. `down` is how far their ground has curved away at a point.
  const down = (x: number, z: number) => GLOBE * WIDE - Math.sqrt((GLOBE * WIDE) ** 2 - x * x - z * z) - 0.2;
  const mars = stage(), moon = stage(), lander = hls();
  for (const [g, o, at, tip] of [[mars, marsTop(), MARS, 0.14], [moon, moonTop(), MOON, 0.06]] as const) { o.scale.setScalar(WIDE); o.position.copy(at).add(V(0, -GLOBE * WIDE + 0.2)); o.rotation.x = tip; g.add(o); }
  lander.position.copy(MOON); lander.rotation.y = -0.62; moon.add(lander);
  for (const [x, z, a] of [[9.6, 8.4, -0.5], [12, 7.2, -1.1]]) { const p = astronaut(); p.position.copy(MOON).add(V(x, -down(x, z), z)); p.rotation.y = a; moon.add(p); }
  const crates = new Kit(), m = mats();
  for (const [x, z, a, h] of [[7.4, 10.4, 0.5, 2.1], [11.4, 7.4, -0.25, 1.7], [3.2, 12.4, 0.1, 1.5]]) {
    const at = (g: THREE.BufferGeometry) => g.rotateY(a).translate(MARS.x + x, MARS.y - down(x, z) + h / 2 - 0.1, MARS.z + z);
    crates.add(m.quietWhite, at(new THREE.BoxGeometry(h * 1.4, h, h)));
    for (const e of [-0.55, 0, 0.55]) crates.add(m.quietDark, at(new THREE.BoxGeometry(0.14, h * 1.04, h * 1.04).translate(e * h, 0, 0)));
  }
  mars.add(crates.build());

  const parts = [ship, packed, open, mars, moon].map((g) => sheet.add(g, { skipEdges: () => true }));
  const jet = new Plume('methane', 2.3, 34);
  jet.mesh.position.y = FOOT - MIDDLE - 0.6;
  jet.u.uGround.value = C.y + MARS.y;
  ship.add(jet.mesh); // after the sheet, which only knows solid things

  const orbit = (u: number, o: THREE.Vector3) => { const a = Math.PI * (0.76 - 0.52 * u); o.set(C.x + Math.cos(a) * 74, C.y - 97 + Math.sin(a) * 74, -28); };
  const point: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    open: (o) => sat.localToWorld(o.set(9, 0, 0)), packed: (o) => slabs[2].localToWorld(o.set(1.2, 0.3, 0)), slot: (o) => ship.localToWorld(o.set(4.5, SLOT - MIDDLE - 1, 2)),
    mars: (o) => ship.localToWorld(o.set(4.4, 12, 0)), hls: (o) => lander.localToWorld(o.set(2.6, 43, 2.4)), lift: (o) => lander.localToWorld(o.set(7.4, 16.4, 0)),
  };
  const view = { t: xyz(C), d: 212, az: 0, el: 0, shift: [0.13, 0] as [number, number] };
  return {
    group, sheets: [sheet], from: start - EARLY, to: start + 2.97,
    axis: orbit, direct: true,
    anchors: { column: [0.765, 0.765], point: (n, o) => point[n](o) },
    keys: [{ at: start + 0.2, ...view, d: 172, az: -10, el: 5, flow: true }, ...still(start, 0.95, 2.76, view)],
    light: (t, p, d) => { p.copy(C); d.set(-0.55, 0.55, 0.8); return { power: 2.3 * lights(t), radius: 62, room: 1.15 }; },
    thread: (t) => ({ from: orbit, width: 1.6, opacity: 0.6 * (1 - ramp(1.74, 1.9, t)) }),
    update(t) {
      const out = lights(t), sky = 1 - ramp(1.74, 1.98, t), go = ease(1.74, 2.3, t);
      sheet.set(1, 1);
      [ramp(0.1, 0.4, t) * out, ramp(0.3, 0.4, t) * (1 - ramp(1.72, 1.86, t)), ramp(0.55, 0.85, t) * (1 - ramp(1.72, 1.86, t)), ramp(1.92, 2.2, t) * out, ramp(2, 2.28, t) * out].forEach((f, i) => { parts[i].fade.value = f; });
      earth.light.value = ramp(-0.1, 0.4, t) * sky;
      earth.mesh.visible = earth.light.value > 0.002;
      // The last to leave is still halfway out of the slot.
      slabs.forEach((o, i) => o.position.copy(door0).addScaledVector(OUT, GONE[i] * ease(0.62 - 0.16 * i, 0.94, t)));
      ship.position.lerpVectors(from, to, go).add(V(0, 5 * Math.sin(Math.PI * go)));
      ship.quaternion.slerpQuaternions(flying, landed, ease(1.74, 2.1, t));
      gear.scale.setScalar(Math.max(0.01, ease(1.98, 2.2, t)));
      jet.set(0.7 * ramp(1.98, 2.06, t) * (1 - ramp(2.27, 2.31, t)), 0.7, t * 6);
    },
  };
}
