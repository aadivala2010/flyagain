import * as THREE from 'three';
import { Pool } from '../engine/ground';
import { lin, ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { Sketch, type Pt, type Stroke } from '../engine/sketch';
import type { SceneId } from '../content';
import { falconLegs } from '../models/boosters';
import { build } from '../models/craft';
import { storybook } from '../models/storybook';
import { EARLY, V, axisLine, drawing, dust, lights, stand, still, xyz, type Example } from './flight';
import { SITE } from './world';

/** Where the real one lands, beside the drawing. */
const APART = 36, TOUCH = 2.32;

/** A rocket that was only ever drawn. Then a real one comes down and stands beside it. */
export function fictionScene(start: number, made: Partial<Record<SceneId, Example>>): Example {
  const S = SITE.fiction, b = build(storybook()), group = new THREE.Group(), DECK = S.y - 0.2;
  b.root.position.copy(S);
  b.root.rotation.y = 0.3;
  const pool = new Pool(1800);
  pool.mesh.position.set(S.x, DECK, 0);
  pool.u.uCentre.value.set(S.x + 24, 0);
  pool.u.uRadius.value = 64;
  // The Moon it stood on, as a line drawing.
  const R = 210, land = (x: number) => Math.sqrt(R * R - x * x) - R;
  const hill: Pt[] = Array.from({ length: 81 }, (_, i) => { const x = -34 + (i / 80) * 94; return [x, land(x)]; });
  const crater = (x: number, down: number, r: number): Stroke => ({ pts: Array.from({ length: 41 }, (_, i): Pt => { const a = (i / 40) * Math.PI * 2; return [x + r * Math.cos(a), land(x) - down + r * 0.24 * Math.sin(a)]; }), from: 0.4, alpha: 0.55 });
  const moon = new Sketch([{ pts: hill, to: 0.6, alpha: 0.7 }, crater(-19, 6, 4.5), crater(22, 7, 7), crater(-6, 9, 3), crater(37, 5, 2.6)], ([x, y]) => new THREE.Vector3(S.x + x, S.y + y, 0), 1.6);
  const jet = new Plume('kerosene', 1.5, 36);
  const blast = dust(70, V(S.x + APART, DECK, 0), 2.14, 44, 14, 0.4);
  blast.u.uFireColor.value.set(0xffa455);
  group.add(b.root, pool.mesh, moon.mesh, jet.mesh, blast.mesh);

  const foot = 2.5 * 0.88, at = new THREE.Vector3();
  const height = (t: number) => foot + 190 * Math.pow(1 - lin(1.74, TOUCH, t), 2.2);
  const home = (u: number, o: THREE.Vector3) => { o.set(S.x + APART, DECK + 190 * (1 - u) + 46, -3); };
  const real = () => made.falcon!.built!;
  const spot: Record<string, [number, number]> = { nose: [1.6, 58], body: [5.1, 36], fin: [8.6, 12], story: [1.6, 58], real: [APART + 1.7, 24] };
  return {
    group, get sheets() { return [b.sheet, real().sheet]; }, from: start - EARLY, to: start + 2.97,
    axis: axisLine(S, -4, 68),
    anchors: { column: [0.775, 0.815], point: (n, o) => o.set(S.x + spot[n][0], S.y + spot[n][1], 0) },
    keys: [
      { at: start + 0.1, t: xyz(S, 0, 30), d: 118, az: -26, el: 8, shift: [0.13, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, 28), d: 156, az: 0, el: 2, shift: [0.13, 0] }),
      { at: start + 2, t: xyz(S, 16, 38), d: 208, az: 2, el: 3, shift: [0.13, 0], flow: true },
      ...still(start, 2.38, 2.76, { t: xyz(S, 20, 29), d: 182, az: 0, el: 3, shift: [0.13, 0] }),
    ],
    light: (t, p, d) => { p.set(S.x + 26, S.y + 24, 0); d.set(-0.8, 0.55, 0.5); return { power: 1.8 * lights(t), radius: 62 }; },
    scrim: (t) => ramp(2.05, 2.3, t),
    thread: (t) => ({ from: home, b: 1 - Math.min(1, (height(t) - foot) / 190), accent: 1, width: 2.4, opacity: ramp(1.74, 1.8, t) }),
    setSmoke: (d) => { blast.density = Math.max(0.6, d); },
    update(t) {
      const out = lights(t);
      b.sheet.set(drawing(t)[0], 0, out * (1 - 0.15 * ramp(1.7, 2.1, t)));
      moon.set(ramp(0, 0.7, t), 1 - ramp(1.72, 1.95, t));
      // The real one is borrowed from its own scene, which takes it back when it plays.
      const f = real(), on = t > 1.73;
      f.root.visible = on;
      jet.mesh.visible = on;
      if (on) {
        if (f.root.parent !== group) group.add(f.root);
        f.sheet.set(1, 1);
        stand(f, 'booster', at.set(S.x + APART, DECK + height(t), 0), 0, 0.5);
        f.part.upper.fade.value = 0;
        f.part.booster.fade.value = out;
        falconLegs(f.get, ramp(2.12, 2.28, t));
        jet.mesh.position.copy(at).setY(at.y - 0.8);
        jet.set(0.9 * ramp(1.86, 1.94, t) * (1 - ramp(TOUCH - 0.015, TOUCH + 0.015, t)), 0.6, t * 6);
      } else f.sheet.set(0, 0);
      pool.mesh.visible = t > 1.9;
      pool.u.uLight.value = ramp(1.95, 2.25, t) * out;
      blast.u.uFire.value.set(S.x + APART, DECK + 5, 0);
      blast.u.uFirePower.value = (1.3 * ramp(1.9, 2.1, t) * (1 - ramp(TOUCH - 0.01, TOUCH + 0.02, t))) / (1 + Math.pow(height(t) / 28, 2));
      blast.u.uFade.value = out;
      blast.update(Math.min(t, 2.62));
    },
  };
}
