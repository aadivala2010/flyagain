import * as THREE from 'three';
import { ease, lerp, lin, ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { build } from '../models/craft';
import { feather, spaceShipOne } from '../models/planes';
import { EARLY, Flight, V, axisLine, follow, lights, reveal, still, xyz, type Example } from './flight';
import { SITE } from './world';

/** SpaceShipOne: rocket up, fold the tail, fall like a shuttlecock, unfold, glide. */
export function spaceShipOneScene(start: number): Example {
  const S = SITE.spaceshipone, b = build(spaceShipOne()), k = b.craft.k;
  const group = new THREE.Group(), body = b.get('body');
  b.root.position.copy(S);
  group.add(b.root);
  const MID = 4, base = 0.95 * k + 3; // the ship turns about its own middle
  const f = new Flight(S, [[0, base + MID * k], [0, base + 70], [2, base + 150], [10, base + 200], [21, base + 190], [27, base + 130], [30, base + 72], [30, base + 36]], 1.73, 2.4, 2.4, 2.2);
  const fire = new Plume('kerosene', 0.44, 9);
  fire.mesh.position.set(0, 0.05, 0);
  body.add(fire.mesh);

  const basis = (nose: THREE.Vector3, up: THREE.Vector3) => {
    const y = nose.clone().normalize(), z = up.clone().addScaledVector(y, -up.dot(y)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  };
  const show = basis(V(0, 1, 0), V(-0.45, 0, 1)), climb = basis(V(0.12, 1, 0), V(-0.45, 0, 1)), fall = basis(V(0.86, -0.1, 0.5), V(0, 1, 0)), glide = basis(V(0.95, -0.12, 0.2), V(0, 1, 0));
  const at = new THREE.Vector3(), q = new THREE.Quaternion(), off = new THREE.Vector3(), end = f.path.getPointAt(1);
  const local = (x: number, y: number, z: number) => (o: THREE.Vector3) => body.localToWorld(o.set(x, y, z));
  const point: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    cabin: local(0.45, 6.35, 0.45), wing: local(1.7, 3.0, 0.44), engine: local(0.3, 0.1, 0),
    tail: (o) => b.get('tail').children[0].localToWorld(o.set(2.68, -2.6, 0.5)), nose: local(0, 8.3, 0),
  };
  return {
    group, built: b, sheets: [b.sheet], from: start - EARLY, to: start + 2.97,
    axis: axisLine(S, 0, base + 8.5 * k + 7),
    anchors: { column: [0.808, 0.795], rise: [0, 0.03], point: (n, o) => point[n](o) },
    keys: [
      { at: start + 0.1, t: xyz(S, 0, 26), d: 92, az: 28, el: 14, shift: [0.13, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, base + 20), d: 122, az: 10, el: 6, shift: [0.13, 0] }),
      ...follow(start, [1.82, 1.92, 2.02, 2.12, 2.24], (t) => ({ t: xyz(f.at(t, at), 0, 0), d: lerp(150, 142, ramp(1.82, 2.2, t)), az: lerp(8, 18, ramp(1.8, 2.3, t)), el: lerp(2, 9, ramp(1.8, 2.3, t)), shift: [0.13, 0] })),
      ...still(start, 2.41, 2.76, { t: xyz(end, 0, 8), d: 146, az: 20, el: 9, shift: [0.145, 0] }),
    ],
    light: (t, p, d) => { p.copy(body.getWorldPosition(p)); d.set(-0.7, 0.55, 0.6); return { power: 1.6 * lights(t), radius: 42 }; },
    scrim: (t) => ramp(1.9, 2.1, t) * 0.9,
    thread: (t) => ({ ...f.drawn(t, true), opacity: ramp(1.74, 1.78, t) }),
    update(t) {
      reveal(b, t);
      f.at(t, at);
      q.copy(show).slerp(climb, ramp(1.73, 1.85, t)).slerp(fall, ease(1.9, 2.16, t));
      // After the hold the tail comes down again and it glides away.
      const go = ramp(2.77, 2.98, t);
      q.slerp(glide, go);
      at.addScaledVector(V(1, -0.16, 0.1), 46 * Math.pow(lin(2.77, 3, t), 1.7));
      off.set(0, MID * k, 0).applyQuaternion(q);
      body.quaternion.copy(q);
      body.position.copy(at).sub(off).sub(S).divideScalar(k);
      feather(b.get('tail'), ease(1.97, 2.2, t) * (1 - ramp(2.77, 2.92, t)));
      const burn = ramp(1.705, 1.735, t) * (1 - ramp(1.88, 1.92, t));
      fire.set(burn, 0.5 + 0.5 * ramp(1.72, 1.8, t), t * 6);
    },
  };
}
