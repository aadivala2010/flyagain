import * as THREE from 'three';
import { Pool } from '../engine/ground';
import { lerp, lin, ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { newShepard, swing } from '../models/boosters';
import { build } from '../models/craft';
import { parachute } from '../models/places';
import { EARLY, Flight, LaunchPad, axisLine, dust, follow, lights, on, reveal, stand, still, xyz, type Example } from './flight';
import { SITE } from './world';

/** New Shepard: straight up, capsule and booster part, both come home their own way. */
export function newShepardScene(start: number): Example {
  const S = SITE.newshepard, b = build(newShepard()), k = b.craft.k;
  const group = new THREE.Group();
  b.root.position.copy(S);
  group.add(b.root);
  const DECK = S.y - 2, LAND = 14, foot = 0.38 * k + 0.6;
  const f = new Flight(S, [[0, 0], [0, 80], [1, 170], [7, 212], [13, 170], [LAND, 80], [LAND, foot - 2]], 1.74, 2.38, 2.3, 2.5);
  const SEP = 1.99;
  const pool = new Pool(1600);
  pool.mesh.position.set(S.x, DECK, 0);
  pool.u.uCentre.value.set(S.x + 22, 0);
  pool.u.uRadius.value = 58;
  const jet = new Plume('hydrogen', 0.62, 13);
  jet.mesh.position.set(0, 0.05, 0);
  b.get('booster').add(jet.mesh);
  const land = dust(80, new THREE.Vector3(S.x + LAND, DECK, 0), 2.25, 46, 15, 0.4);
  const chutes = [0, 1, 2].map((i) => {
    const c = parachute(2.5, 14, 0xd6dae0, 0x9db4d6), a = (i / 3) * Math.PI * 2 + 0.5;
    c.group.position.y = 19;
    c.group.rotation.set(Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36);
    b.get('upper').add(c.group);
    return c;
  });
  const pad = new LaunchPad(S, 0xa9b8ff);
  group.add(pool.mesh, land.mesh, pad.group);
  const at = new THREE.Vector3(), cap = new THREE.Vector3(), sepAt = f.at(SEP, new THREE.Vector3());
  const CAP = new THREE.Vector3(S.x + 46, DECK + 40, -22);
  const point: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    capsule: on(b, 'upper', 1.75, 17, 0), ring: on(b, 'booster', 1.9, 14.4, 0), engine: on(b, 'booster', 0.5, 0.5, 0), booster: on(b, 'booster', 1.9, 6, 0),
  };
  return {
    group, built: b, sheets: [b.sheet], from: start - EARLY, to: start + 2.96,
    axis: axisLine(S, -6, 19.2 * k + 7),
    anchors: { column: [0.79, 0.8], rise: [0, 0], point: (n, o) => point[n](o) },
    keys: [
      { at: start + 0.1, t: xyz(S, 0, 34), d: 104, az: -34, el: 8, shift: [0.13, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, 29), d: 142, az: -18, el: 4, shift: [0.13, 0] }),
      ...follow(start, [1.84, 1.93, 2.02, 2.11, 2.2], (t) => ({ t: xyz(f.at(t, at), lerp(0, 8, ramp(1.95, 2.2, t)), 30), d: lerp(170, 215, ramp(1.8, 2.05, t)), az: lerp(-14, 0, ramp(1.8, 2.2, t)), el: 0, shift: [0.13, 0] })),
      ...still(start, 2.4, 2.76, { t: xyz(S, 24, 34), d: 190, az: 3, el: 4, shift: [0.13, 0] }),
    ],
    light: (t, p, d) => { b.get('booster').getWorldPosition(p).add(new THREE.Vector3(12, 30, -8)); d.set(-0.8, 0.5, 0.5); return { power: 1.6 * lights(t), radius: 62 }; },
    scrim: (t) => ramp(2.1, 2.34, t),
    thread: (t) => f.drawn(t),
    setSmoke: (d) => { land.density = pad.smoke.density = Math.max(0.6, d); },
    update(t) {
      reveal(b, t);
      f.at(t, at);
      stand(b, 'booster', at, f.lean(t, 0.1), 0.42);
      // The capsule drifts clear, then floats down behind under three parachutes.
      const s = lin(SEP, 2.42, t);
      if (s > 0) {
        const away = 1 - Math.pow(1 - s, 2);
        cap.lerpVectors(sepAt, CAP.clone().addScaledVector(new THREE.Vector3(0, -15.2 * k, 0), 1), away);
        cap.y = lerp(sepAt.y, CAP.y - 15.2 * k, Math.pow(s, 1.35)) + 34 * Math.sin(Math.min(1, s * 1.6) * Math.PI) * (1 - s);
      } else cap.copy(at);
      const sway = 0.07 * Math.sin(s * 9) * s * (1 - s);
      stand(b, 'upper', cap, s > 0 ? sway : f.lean(t, 0.1), 0.42);
      chutes.forEach((c) => c.open(ramp(2.12, 2.24, t), lights(t)));
      swing(b.get, 'leg', 4, -2.4 * ramp(2.24, 2.33, t));
      const up = ramp(1.71, 1.745, t) * (1 - ramp(1.92, 1.96, t)), dn = ramp(2.19, 2.22, t) * (1 - ramp(2.365, 2.395, t));
      jet.set(up + dn * 0.9, 0.65 + 0.35 * up, t * 6);
      pad.update(t, at.y - S.y, up);
      const h = at.y - DECK;
      pool.mesh.visible = t > 2;
      pool.u.uLight.value = ramp(2.06, 2.3, t) * lights(t);
      land.u.uFire.value.set(at.x, DECK + 5, 0);
      land.u.uFireColor.value.set(0xa9b8ff);
      land.u.uFirePower.value = dn * 1.2 / (1 + Math.pow(h / 30, 2));
      land.u.uFade.value = lights(t);
      land.update(Math.min(t, 2.42));
    },
  };
}
