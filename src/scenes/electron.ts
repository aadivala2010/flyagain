import * as THREE from 'three';
import { Sea } from '../engine/ground';
import { ease, hash, lerp, lin, ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { Smoke } from '../engine/smoke';
import { electron } from '../models/boosters';
import { build } from '../models/craft';
import { parachute } from '../models/places';
import { EARLY, Flight, LaunchPad, axisLine, follow, lights, on, reveal, stand, still, xyz, type Example } from './flight';
import { SEA, SITE } from './world';

/** Electron: the booster comes down under a parachute; one engine gets a second flight. */
export function electronScene(start: number): Example {
  const S = SITE.electron, b = build(electron()), k = b.craft.k;
  const group = new THREE.Group();
  b.root.position.copy(S);
  group.add(b.root);
  const LAND = 20, WET = SEA - S.y - 7; // floats engines down, a little under
  const f = new Flight(S, [[0, 0], [0, 70], [3, 140], [11, 176], [18, 140], [LAND, 70], [LAND, WET + 40], [LAND, WET]], 1.73, 2.34, 2.3, 1.7);
  const SEP = 1.92, splashAt = 2.3;
  const jet = new Plume('kerosene', 0.5, 11), kick = new Plume('kerosene', 0.24, 5);
  jet.mesh.position.set(0, -0.3, 0);
  kick.mesh.position.set(0, 11.1, 0);
  b.get('booster').add(jet.mesh);
  b.get('upper').add(kick.mesh);
  const chute = parachute(3.4, 20, 0xdadde2, 0xc9652f);
  group.add(chute.group);

  const sea = new Sea(1600);
  sea.mesh.position.set(S.x, SEA, 0);
  sea.u.uCentre.value.set(S.x + 24, 0);
  sea.u.uSplash.value.set(S.x + LAND, 0, 0);
  const spray = new Smoke(90, (i, t, p) => {
    const age = lin(splashAt + 0.03 * hash(i + 2), splashAt + 0.3 + 0.1 * hash(i), t);
    if (age <= 0) return;
    const a = hash(i + 14) * Math.PI * 2, g = hash(i + 40), r = (6 + 26 * g) * (1 - Math.pow(1 - age, 2));
    p.x = S.x + LAND + Math.cos(a) * r; p.z = Math.sin(a) * r * 0.8;
    p.y = SEA + 0.6 + Math.max(0, (10 + 22 * hash(i + 70)) * age * (1 - age) * 1.6);
    p.size = 2.5 + age * 9;
    p.alpha = ramp(0, 0.08, age) * (1 - ramp(0.2, 0.9, age)) * 0.4;
    p.spin = a + age * (g - 0.5) * 3;
  });
  const pad = new LaunchPad(S, 0xffa455);
  group.add(sea.mesh, spray.mesh, pad.group);

  const at = new THREE.Vector3(), up = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion(), one = b.get('one'), home = one.position.clone();
  // Where the chosen engine ends up, and how large, so everyone can see it.
  const SHOW = new THREE.Vector3(S.x + 47, SEA + 56, 10), BIG = 9.5;
  const point: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    upper: on(b, 'upper', 0.62, 14.2, 0), body: on(b, 'booster', 0.6, 7.2, 0), engine: on(b, 'booster', 0.5, -0.12, 0),
    booster: on(b, 'booster', 0.6, 4.4, 0), one: (o) => o.copy(SHOW).add(v.set(2.6, 1, 0)),
  };
  return {
    group, built: b, sheets: [b.sheet], from: start - EARLY, to: start + 2.96,
    axis: axisLine(S, -8, 17.05 * k + 7),
    anchors: { column: [0.785, 0.8], rise: [0, 0.02], point: (n, o) => point[n](o) },
    keys: [
      { at: start + 0.1, t: xyz(S, 0, 30), d: 98, az: 34, el: 8, shift: [0.13, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, 29.5), d: 146, az: 20, el: 3, shift: [0.13, 0] }),
      ...follow(start, [1.83, 1.91, 1.99, 2.07, 2.15, 2.23], (t) => ({ t: xyz(f.at(t, at), lerp(0, 12, ramp(1.98, 2.24, t)), lerp(28, 42, ramp(1.95, 2.2, t))), d: lerp(165, 225, ramp(1.8, 2.15, t)), az: lerp(16, 4, ramp(1.8, 2.2, t)), el: lerp(0, 5, ramp(2, 2.24, t)), shift: [0.13, 0] })),
      ...still(start, 2.4, 2.76, { t: [S.x + 32, SEA + 36, 0], d: 186, az: 2, el: 6, shift: [0.13, 0] }),
    ],
    // A black rocket needs light from behind to show its edges.
    light: (t, p, d) => { p.copy(b.get('booster').getWorldPosition(p)).add(v.set(8, 30, 0)); d.set(-0.8, 0.5, 0.42); return { power: 2.1 * lights(t), radius: 60, room: 1.5 * lights(t) }; },
    scrim: (t) => ramp(2.05, 2.3, t),
    thread: (t) => f.drawn(t, true),
    setSmoke: (d) => { spray.density = pad.smoke.density = Math.max(0.6, d); },
    update(t) {
      reveal(b, t);
      f.at(t, at);
      const u = f.progress(t), calm = Math.min(t, 2.42);
      stand(b, 'booster', at, f.lean(t, 0.42) + 0.05 * Math.sin(u * 22) * ramp(0.6, 0.7, u) * (1 - ramp(0.9, 1, u)), 0.4);
      f.onward(t, SEP, 2600, up);
      stand(b, 'upper', t < SEP ? at : up, f.lean(Math.min(t, SEP), 0.42) - 0.25 * ramp(SEP, SEP + 0.2, t), 0.4);
      b.part.upper.fade.value = 1 - ramp(SEP + 0.14, SEP + 0.24, t);
      const go = ramp(1.705, 1.735, t) * (1 - ramp(SEP - 0.04, SEP - 0.015, t));
      jet.set(go, 1, t * 6);
      pad.update(t, at.y - S.y, go);
      kick.set(ramp(SEP + 0.015, SEP + 0.04, t) * (1 - ramp(SEP + 0.12, SEP + 0.19, t)), 1, t * 6);

      // Parachute: opens on the way down, then leans away and settles.
      b.get('booster').localToWorld(chute.group.position.set(0, 12, 0));
      chute.group.quaternion.setFromAxisAngle(v.set(0, 0, 1), 0.1 * Math.sin(u * 16) * (1 - ramp(0.95, 1, u)) + 0.62 * ramp(2.28, 2.42, t));
      chute.open(ramp(2.02, 2.14, t) * (1 - 0.3 * ramp(2.3, 2.42, t)), lights(t));
      chute.group.scale.multiplyScalar(k);

      // One engine lifts out, large enough to see from the back row.
      const rise = ease(2.22, 2.4, t);
      if (rise <= 0) {
        b.get('booster').updateMatrix();
        one.position.copy(home).applyQuaternion(b.get('booster').quaternion).add(b.get('booster').position);
        one.quaternion.copy(b.get('booster').quaternion);
        one.scale.setScalar(1);
      } else {
        v.copy(home).applyQuaternion(b.get('booster').quaternion).add(b.get('booster').position).multiplyScalar(k).add(S);
        v.lerp(SHOW, rise); v.y += 16 * Math.sin(rise * Math.PI) * (1 - rise);
        one.position.copy(v).sub(S).divideScalar(k);
        one.quaternion.copy(b.get('booster').quaternion).slerp(q.setFromEuler(new THREE.Euler(-0.2, 0.7, 0.24)), rise);
        one.scale.setScalar(lerp(1, BIG, rise));
      }
      const wet = ramp(1.98, 2.2, t) * lights(t);
      sea.mesh.visible = wet > 0.002;
      sea.u.uLight.value = wet;
      sea.u.uPhase.value = calm * 6;
      sea.u.uRing.value = lin(splashAt, splashAt + 0.45, calm);
      sea.u.uSplash.value.z = ramp(splashAt, splashAt + 0.05, t) * 0.7;
      spray.u.uFade.value = lights(t);
      spray.update(calm);
    },
  };
}
