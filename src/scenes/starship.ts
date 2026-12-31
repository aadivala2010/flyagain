import * as THREE from 'three';
import { Pool } from '../engine/ground';
import { ease, lerp, ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { starship } from '../models/boosters';
import { build } from '../models/craft';
import { catchTower, launchMount } from '../models/places';
import { EARLY, Flight, LaunchPad, V, axisLine, dust, follow, lights, on, reveal, stand, still, xyz, type Example } from './flight';
import { SITE } from './world';

const LENGTH = 3.5;
/** Turned so the bare steel faces us and the black heat tiles wrap round the far side. */
const YAW = 0.44;
/** Heights on the vehicle, metres: catch pins, bottom of the ship, middle of the ship, ship's catch points. */
const PINS = 63.6, MIDDLE = 98, GRIP = 105;

/** Starship: the tower catches the booster, sets it aside, then catches the ship. */
export function starshipScene(start: number): Example {
  const S = SITE.starship, b = build(starship()), k = b.craft.k;
  const group = new THREE.Group();
  b.root.position.copy(S);
  group.add(b.root);
  const DECK = S.y - 60, X = S.x + 24, ARMS = DECK + 104 * k, MOUNT = 20;
  const hang = ARMS + 2.9 * k - PINS * k, parkedX = X + 30;
  const f = new Flight(S, [[0, 0], [0, 90], [4, 165], [12, 200], [20, 165], [24, 110], [24, hang - S.y + 26], [24, hang - S.y]], 1.73, 2.33, 2.3, 2.4);
  const SEP = 1.9;
  const shipEnd = ARMS + 2.9 * k - (GRIP - MIDDLE) * k;
  const g = new Flight(new THREE.Vector3(X, 0, 0), [[60, shipEnd + 210, -40], [34, shipEnd + 130, -20], [10, shipEnd + 66, -5], [0.5, shipEnd + 26], [0, shipEnd + 10], [0, shipEnd]], 2.42, 2.88, 1.15, 3);

  const jet = new Plume('methane', 4.1, 88), land = new Plume('methane', 1.9, 58), kick = new Plume('methane', 2.9, 46);
  jet.mesh.position.set(0, -1, 0);
  land.mesh.position.set(0, -1, 0);
  kick.mesh.position.set(0, 71.4, 0);
  b.get('booster').add(jet.mesh, land.mesh);
  b.get('upper').add(kick.mesh);

  const pool = new Pool(1800);
  pool.mesh.position.set(S.x, DECK, 0);
  pool.u.uCentre.value.set(X + 14, 0);
  pool.u.uRadius.value = 74;
  const tower = catchTower(146);
  tower.root.scale.setScalar(k);
  tower.root.position.set(X - 23.4 * k, DECK, 0);
  const mount = launchMount(MOUNT, 4.7), rest = launchMount(MOUNT, 4.7);
  for (const [m, x] of [[mount, X], [rest, parkedX]] as const) { m.scale.setScalar(k); m.position.set(x, DECK, 0); }
  const pad = new LaunchPad(S, 0x7cc4ff, 1.705, 5, 150), blast = dust(90, new THREE.Vector3(X, DECK, 0), 2.13, 56, 17, 0.42);
  group.add(pool.mesh, tower.root, mount, rest, pad.group, blast.mesh);

  const at = new THREE.Vector3(), up = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion();
  const basis = (nose: THREE.Vector3, tiles: THREE.Vector3) => { const y = nose.clone().normalize(), z = tiles.clone().addScaledVector(y, -tiles.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); };
  const flop = basis(V(0.95, 0.12, 0.25), V(0.05, -1, 0.1)), upright = basis(V(0, 1, 0), V(0.74, 0, -0.67));
  const point: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    ship: (o) => (b.get('upper').localToWorld(o.set(0, 112, 0)).add(v.set(4.2 * k, 0, 0))), booster: on(b, 'booster', 4.6, 34, 0),
  };
  return {
    group, built: b, sheets: [b.sheet], from: start - EARLY, to: start + LENGTH - 0.04,
    axis: axisLine(S, -8, 124.4 * k + 7),
    anchors: { column: [0.785, 0.805], rise: [0, 0], point: (n, o) => point[n](o), height: { bottom: S.clone().setY(S.y - 0.8), top: S.clone().setY(S.y + 124.4 * k), left: S.clone().setX(S.x - 8.6 * k) } },
    keys: [
      { at: start + 0.1, t: xyz(S, 0, 34), d: 106, az: -36, el: 8, shift: [0.13, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, 32), d: 156, az: -20, el: 3, shift: [0.13, 0] }),
      ...follow(start, [1.82, 1.89, 1.96, 2.03], (t) => ({ t: xyz(f.at(t, at), 0, lerp(32, 20, ramp(1.95, 2.18, t))), d: lerp(175, 180, ramp(1.8, 2.2, t)), az: lerp(-16, -6, ramp(1.8, 2.2, t)), el: 0, shift: [0.13, 0] })),
      // Beside the arms as they close on it
      { at: start + 2.21, t: [X - 3, ARMS - 2, 0], d: 92, az: 30, el: 13, shift: [0.15, 0], flow: true },
      { at: start + 2.34, t: [X - 3, ARMS - 4, 0], d: 80, az: 38, el: 15, shift: [0.15, 0], flow: true },
      { at: start + 2.6, t: [X + 6, DECK + 46, 0], d: 196, az: 6, el: 4, shift: [0.13, 0], flow: true },
      ...still(start, 2.9, LENGTH - 0.24, { t: [X + 8, DECK + 40, 0], d: 196, az: 10, el: 5, shift: [0.13, 0] }),
    ],
    light: (t, p, d) => { if (t < 2.05) b.get('booster').getWorldPosition(p).add(v.set(0, 32, 0)); else p.set(X + 8, DECK + 48, 0); d.set(-0.7, 0.5, 0.65); return { power: 2.6 * lights(t, LENGTH), radius: t < 2.05 ? 52 : 78, room: 1.5 * lights(t, LENGTH) }; },
    scrim: (t) => ramp(2.05, 2.25, t),
    setSmoke: (d) => { blast.density = pad.smoke.density = Math.max(0.6, d); },
    // First the booster's way home, then the ship's.
    thread: (t) => (t < 2.44
      ? { ...f.drawn(t, true), opacity: ramp(1.73, 1.77, t) * (1 - ramp(2.36, 2.43, t)) }
      : { from: g.shape(), b: g.progress(t), accent: 1, width: 2.4, opacity: ramp(2.44, 2.5, t) }),
    update(t) {
      reveal(b, t);
      f.at(t, at);
      f.onward(t, SEP, 2600, up);
      // Caught; lowered onto the mount; moved aside so the arms are free again.
      const lower = ease(2.36, 2.46, t), aside = ease(2.46, 2.62, t);
      at.y = lerp(at.y, DECK + (MOUNT + 0.4) * k, lower);
      at.x = lerp(at.x, parkedX, aside);
      stand(b, 'booster', at, f.lean(t, 0.3), lerp(YAW, Math.PI / 2, ramp(1.95, 2.15, t)));
      if (t < 2.3) {
        stand(b, 'upper', t < SEP ? at : up, f.lean(Math.min(t, SEP), 0.3) - 0.25 * ramp(SEP, SEP + 0.2, t), YAW + Math.PI);
        b.part.upper.fade.value = 1 - ramp(SEP + 0.14, SEP + 0.24, t);
      } else {
        // Belly first through the air, then upright at the last moment.
        const piece = b.get('upper');
        q.copy(flop).slerp(upright, ease(2.65, 2.81, t));
        g.at(t, up);
        piece.quaternion.copy(q);
        piece.position.copy(up).sub(v.set(0, MIDDLE * k, 0).applyQuaternion(q)).sub(S).divideScalar(k);
        b.part.upper.fade.value = ramp(2.42, 2.5, t);
      }
      const go = ramp(1.705, 1.735, t) * (1 - ramp(SEP - 0.04, SEP - 0.015, t));
      jet.set(go, 1, t * 6);
      f.at(t, v);
      pad.update(t, v.y - S.y, go);
      const brake = ramp(2.12, 2.16, t) * (1 - ramp(2.32, 2.345, t));
      land.set(brake, 0.62, t * 6);
      blast.u.uFire.value.set(X, v.y - 10, 0);
      blast.u.uFirePower.value = brake * 1.4 / (1 + Math.pow((v.y - DECK) / 70, 2));
      blast.u.uFade.value = lights(t, LENGTH);
      blast.update(Math.min(t, 2.8));
      const flip = ramp(2.66, 2.7, t) * (1 - ramp(2.865, 2.89, t));
      kick.set(0.9 * ramp(SEP + 0.015, SEP + 0.04, t) * (1 - ramp(SEP + 0.12, SEP + 0.22, t)) + 0.8 * flip, flip > 0 ? 0.6 : 1, t * 6);

      const down = lower - ease(2.5, 2.64, t);
      tower.carriage.position.y = (ARMS - DECK) / k - down * ((hang - DECK) / k - MOUNT - 0.4);
      const shut = Math.max(ramp(2.22, 2.32, t) * (1 - ramp(2.45, 2.49, t)), ramp(2.76, 2.86, t));
      tower.left.rotation.y = 0.42 * (1 - shut);
      tower.right.rotation.y = -0.42 * (1 - shut);
      const gone = lights(t, LENGTH);
      tower.root.visible = mount.visible = rest.visible = pool.mesh.visible = t > 1.97;
      pool.u.uLight.value = ramp(2, 2.24, t) * gone;
    },
  };
}
