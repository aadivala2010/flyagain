import * as THREE from 'three';
import { Pool } from '../engine/ground';
import { lin, ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { dcx } from '../models/planes';
import { build } from '../models/craft';
import { EARLY, Flight, axisLine, dust, lights, on, reveal, stand, still, xyz, follow, type Example } from './flight';
import { SITE } from './world';

/** DC-X: up, hover, sideways, down. The whole hop stays in frame. */
export function dcxScene(start: number): Example {
  const S = SITE.dcx, b = build(dcx()), k = b.craft.k, foot = 1.24 * k;
  const group = new THREE.Group();
  b.root.position.copy(S);
  group.add(b.root);
  const LAND = 40;
  const f = new Flight(S, [[0, foot], [0, foot + 18], [2, foot + 37], [13, foot + 45], [LAND - 13, foot + 45], [LAND - 2, foot + 37], [LAND, foot + 18], [LAND, foot]], 1.74, 2.37, 1.9);

  const pool = new Pool(1600);
  pool.mesh.position.set(S.x, S.y, S.z);
  pool.u.uRadius.value = 62;
  pool.u.uFireColor.value.set(0xa9b8ff);
  const jets = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => {
    const p = new Plume('hydrogen', 0.42, 6.5);
    p.mesh.position.set(x * 0.86, -0.6, z * 0.86);
    b.get('body').add(p.mesh);
    return p;
  });
  const lift = dust(60, S.clone(), 1.73, 46, 17, 0.42), land = dust(70, S.clone().setX(S.x + LAND), 2.24, 44, 15, 0.42);
  group.add(pool.mesh, lift.mesh, land.mesh);
  const at = new THREE.Vector3();
  const anchors: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    flap: on(b, 'body', 1.75, 2.2, 0.9), engine: on(b, 'body', 1.0, -0.3, 0.8), leg: on(b, 'body', 2.3, -0.9, 0.6), top: on(b, 'body', 0.9, 9.4, 0),
  };
  return {
    group, built: b, sheets: [b.sheet], from: start - EARLY, to: start + 2.96,
    axis: axisLine(S, -6, 13.24 * k + 7),
    anchors: { column: [0.79, 0.83], rise: [0.12, 0.06], point: (n, o) => anchors[n](o), height: { bottom: S.clone(), top: S.clone().setY(S.y + 13.24 * k), left: S.clone().setX(S.x - 11) } },
    keys: [
      { at: start + 0.1, t: xyz(S, 0, 26), d: 96, az: -30, el: 10, shift: [0.13, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, 25), d: 132, az: -16, el: 4, shift: [0.13, 0] }),
      ...follow(start, [2.04], () => ({ t: xyz(S, 13, 38), d: 215, az: -6, el: 3, shift: [0.13, 0] })),
      ...still(start, 2.39, 2.76, { t: xyz(S, 24, 34), d: 196, az: 4, el: 4, shift: [0.13, 0] }),
    ],
    light: (t, p, d) => { p.copy(S).add(new THREE.Vector3(LAND / 2, 30, 0)); d.set(-0.75, 0.6, 0.5); return { power: 1.6 * lights(t), radius: 78 }; },
    scrim: (t) => ramp(0.55, 0.9, t),
    thread: (t) => f.drawn(t),
    setSmoke: (d) => { lift.density = land.density = Math.max(0.6, d); },
    update(t) {
      reveal(b, t);
      f.at(t, at);
      const u = f.progress(t);
      stand(b, 'body', at, -0.1 * Math.sin(lin(0.36, 0.64, u) * Math.PI * 2), 0.42);
      const burn = ramp(1.71, 1.74, t) * (1 - ramp(2.355, 2.385, t));
      jets.forEach((j, i) => j.set(burn * 0.85, 0.8 + 0.12 * Math.sin(t * 40 + i), t * 6));
      const h = at.y - S.y - foot;
      pool.u.uCentre.value.set(S.x + LAND * ramp(1.72, 2.2, t) * 0.55, 0);
      pool.u.uLight.value = ramp(0.5, 0.95, t) * lights(t);
      pool.mesh.visible = t > 0.5; // its floor is solid black: keep it out of the last scene
      pool.u.uFire.value = 0;
      for (const [s, x] of [[lift, 0], [land, LAND]] as const) {
        s.u.uFire.value.set(S.x + x, S.y + 6, 0);
        s.u.uFireColor.value.set(0x9fb2ff);
        s.u.uFirePower.value = burn * 1.1 / (1 + Math.pow(h / 26, 2)) * (Math.abs(at.x - S.x - x) < 25 ? 1 : 0);
        s.u.uFade.value = lights(t);
        s.update(Math.min(t, 2.4));
      }
    },
  };
}
