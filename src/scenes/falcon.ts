import * as THREE from 'three';
import { Pool } from '../engine/ground';
import { Loops } from '../engine/loops';
import { lerp, ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { Wet } from '../engine/wet';
import { falcon9, falconLegs } from '../models/boosters';
import { build } from '../models/craft';
import { EARLY, Flight, LaunchPad, axisLine, dust, follow, lights, on, reveal, stand, still, xyz, type Example } from './flight';
import { SITE } from './world';

/** The verified flight count of the most-flown booster. Each flight is one loop. */
const FLIGHTS = 37;
const LENGTH = 3.3;

/** Falcon 9: lands on its legs, then every flight of one booster is drawn as a loop. */
export function falconScene(start: number): Example {
  const S = SITE.falcon, b = build(falcon9()), k = b.craft.k;
  const group = new THREE.Group();
  b.root.position.copy(S);
  group.add(b.root);
  const DECK = S.y - 8, LAND = 22, foot = 2.5 * k;
  const f = new Flight(S, [[0, 0], [0, 80], [4, 150], [12, 184], [19, 148], [LAND, 80], [LAND, 20 + foot - 8], [LAND, foot - 8]], 1.73, 2.36, 2.3, 2.5);
  const SEP = 1.91;
  const jet = new Plume('kerosene', 1.7, 40), kick = new Plume('kerosene', 1.2, 26);
  jet.mesh.position.set(0, -0.8, 0);
  kick.mesh.position.set(0, 44.2, 0);
  b.get('booster').add(jet.mesh);
  b.get('upper').add(kick.mesh);
  jet.u.uGround.value = DECK;
  const pool = new Pool(1800);
  pool.mesh.position.set(S.x, DECK, 0);
  pool.u.uCentre.value.set(S.x + LAND, 0);
  pool.u.uRadius.value = 62;
  const blast = dust(80, new THREE.Vector3(S.x + LAND, DECK, 0), 2.22, 48, 15, 0.4);
  blast.u.uFireColor.value.set(0xffa455);

  const R = (i: number) => 17 + 0.82 * i;
  const ringAt = (i: number, u: number, o: THREE.Vector3) => { const a = u * Math.PI * 2; return o.set(S.x + LAND - R(i) * 0.92 * Math.sin(a), DECK + 0.4 + R(i) * (1 - Math.cos(a)), -5); };
  const loops = new Loops(FLIGHTS, ringAt, { width: 1.5, fade: 0.35, steps: 120 });
  const pad = new LaunchPad(S, 0xffa455), wet = new Wet(S.x + LAND, DECK, 62);
  group.add(pool.mesh, blast.mesh, loops.mesh, pad.group, wet.mesh);
  const at = new THREE.Vector3(), up = new THREE.Vector3(), v = new THREE.Vector3();
  const point: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    upper: on(b, 'upper', 2.6, 61, 0), grid: on(b, 'booster', 2.9, 45.6, 0), leg: on(b, 'booster', 2.1, 6, 0), booster: on(b, 'booster', 1.9, 20, 0),
    loop: (o) => ringAt(FLIGHTS - 1, 0.62, o),
  };
  return {
    group, built: b, sheets: [b.sheet], from: start - EARLY, to: start + LENGTH - 0.04,
    axis: axisLine(S, -8, 69.8 * k + 7),
    anchors: { column: [0.785, 0.865], rise: [0, 0.02], point: (n, o) => point[n](o), height: { bottom: S.clone().setY(S.y - 1.2), top: S.clone().setY(S.y + 69.8 * k), left: S.clone().setX(S.x - 3.4) } },
    keys: [
      { at: start + 0.1, t: xyz(S, 0, 32), d: 104, az: -34, el: 8, shift: [0.13, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, 30), d: 152, az: -18, el: 3, shift: [0.13, 0] }),
      ...follow(start, [1.83, 1.91, 1.99, 2.06], (t) => ({ t: xyz(f.at(t, at), 0, lerp(30, 20, ramp(1.95, 2.24, t))), d: lerp(170, 160, ramp(1.8, 2.2, t)), az: lerp(-14, -4, ramp(1.8, 2.24, t)), el: lerp(0, 4, ramp(2, 2.24, t)), shift: [0.13, 0] })),
      // Looking down the body as the legs open and the ground comes up
      ...follow(start, [2.2, 2.27, 2.34], (t) => ({ t: xyz(f.at(t, at), 0, 9), d: lerp(92, 78, ramp(2.2, 2.34, t)), az: lerp(-30, -20, ramp(2.2, 2.34, t)), el: lerp(34, 26, ramp(2.2, 2.34, t)), shift: [0.15, 0] })),
      ...still(start, 2.7, LENGTH - 0.24, { t: [S.x + LAND, DECK + 42, 0], d: 214, az: 2, el: 4, shift: [0.13, 0] }),
    ],
    light: (t, p, d) => { b.get('booster').getWorldPosition(p).add(v.set(0, 24, 0)); d.set(-0.8, 0.55, 0.5); return { power: 1.7 * lights(t, LENGTH), radius: 58 }; },
    scrim: (t) => ramp(2.05, 2.3, t),
    thread: (t) => (t < 2.5
      ? { ...f.drawn(t, true), opacity: ramp(1.73, 1.77, t) * (1 - ramp(2.34, 2.48, t)) }
      : { from: (u, o) => { ringAt(0, u, o); }, homeAt: 0.5, width: 1.5, opacity: ramp(2.5, 2.6, t) }),
    setSmoke: (d) => { blast.density = pad.smoke.density = Math.max(0.6, d); wet.on = d > 0.4; },
    update(t) {
      if (b.root.parent !== group) group.add(b.root); // the first chapter borrows it
      b.part.booster.fade.value = 1;
      reveal(b, t);
      f.at(t, at);
      stand(b, 'booster', at, f.lean(t, 0.42), 0.5);
      f.onward(t, SEP, 2600, up);
      stand(b, 'upper', t < SEP ? at : up, f.lean(Math.min(t, SEP), 0.42) - 0.25 * ramp(SEP, SEP + 0.2, t), 0.5);
      b.part.upper.fade.value = 1 - ramp(SEP + 0.14, SEP + 0.24, t);
      const go = ramp(1.705, 1.735, t) * (1 - ramp(SEP - 0.04, SEP - 0.015, t)), brake = ramp(2.15, 2.19, t) * (1 - ramp(2.35, 2.375, t));
      jet.set(go + brake * 0.85, 0.55 + 0.45 * go, t * 6);
      kick.set(0.9 * ramp(SEP + 0.015, SEP + 0.04, t) * (1 - ramp(SEP + 0.12, SEP + 0.22, t)), 1, t * 6);
      pad.update(t, at.y - S.y, go);
      falconLegs(b.get, ramp(2.22, 2.32, t));
      const gone = lights(t, LENGTH);
      pool.mesh.visible = t > 1.98;
      pool.u.uLight.value = ramp(2.04, 2.26, t) * gone;
      wet.set(pool.mesh.visible ? pool.u.uLight.value : 0);
      loops.set(ramp(2.3, 2.68, t), gone * 0.85, 9);
      blast.u.uFire.value.set(at.x, DECK + 5, 0);
      blast.u.uFirePower.value = brake * 1.3 / (1 + Math.pow((at.y - DECK) / 28, 2));
      blast.u.uFade.value = gone;
      blast.update(Math.min(t, 2.68));
    },
  };
}
