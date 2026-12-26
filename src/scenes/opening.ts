import * as THREE from 'three';
import type { Blueprint } from '../engine/blueprint';
import { Pool } from '../engine/ground';
import { hash, lin, pulse, ramp } from '../engine/math';
import { flash } from '../engine/fire';
import { Glow, Plume } from '../engine/plume';
import { Wet } from '../engine/wet';
import { Smoke } from '../engine/smoke';
import { GENERIC, type GenericRocket } from '../models/generic';
import { SITE, type SceneRig } from './world';

const DECK = -4.2;
export const ascent = (pos: number) => 1250 * Math.pow(lin(0.9, 1.62, pos), 2.35);

export function opening(rocket: GenericRocket, sheet: Blueprint): SceneRig {
  const group = new THREE.Group();
  const pool = new Pool(900);
  pool.mesh.position.y = DECK;
  pool.u.uRadius.value = 42;
  const plume = new Plume('methane', 2.1, 62);
  const flare = new Glow(0x6db8ff);
  const wet = new Wet(SITE.pad.x, DECK, 42, 3);
  group.add(pool.mesh, plume.mesh, flare.mesh, wet.mesh);

  // Cold vapour curling off the vehicle before launch, then the launch cloud.
  const vapour = new Smoke(64, (i, t, p) => {
    const h = hash(i), k = hash(i + 90), a = h * Math.PI * 2;
    const life = (hash(i + 7) + t * 0.55) % 1;
    const r = 5 + 17 * k + life * 9;
    p.x = Math.cos(a) * r; p.z = Math.sin(a) * r * 0.8;
    p.y = DECK + 1 + 3.2 * hash(i + 31) + life * 3;
    p.size = 5 + 7 * hash(i + 12) + life * 4;
    p.alpha = (p.z > 0 ? 0.13 : 0.34) * Math.sin(life * Math.PI) * (1 - ramp(0.86, 1.0, t));
    p.spin = h * 6 + life * 0.7;
  });
  const cloud = new Smoke(120, (i, t, p) => {
    const birth = 0.835 + 0.24 * (i / 120), age = lin(birth, birth + 0.75, t);
    if (age <= 0) return;
    const a = hash(i + 3) * Math.PI * 2, k = hash(i + 55);
    const push = 1 - Math.pow(1 - age, 3.2);
    const r = 3 + push * (34 + 66 * k);
    p.x = Math.cos(a) * r; p.z = Math.sin(a) * r * 0.75;
    p.y = DECK + 1.5 + push * (5 + 20 * hash(i + 21)) * (0.45 + k);
    p.size = 4 + push * (13 + 17 * hash(i + 8));
    p.alpha = ramp(0, 0.08, age) * 0.62 * (1 - ramp(0.45, 1, age));
    p.spin = a + age * (k - 0.5) * 2.2;
  });
  group.add(vapour.mesh, cloud.mesh);

  return {
    group, from: -1, to: 1.72,
    setSmoke(d) { cloud.density = Math.max(0.5, d); vapour.density = Math.max(0.6, d); wet.on = d > 0.4; },
    update(pos) {
      const y = ascent(pos);
      rocket.root.position.set(SITE.pad.x, y, SITE.pad.z);
      rocket.root.rotation.set(0, 0.35, 0);
      rocket.lower.position.set(0, 0, 0); rocket.lower.rotation.set(0, 0, 0);
      rocket.upper.position.set(0, 0, 0); rocket.upper.rotation.set(0, 0, 0);
      const burn = ramp(0.82, 0.92, pos);
      sheet.set(1, 1);
      const dark = 1 - ramp(1.5, 1.66, pos);
      plume.mesh.position.set(0, y + GENERIC.nozzle, 0);
      plume.set(burn * dark, 0.35 + 0.65 * ramp(0.86, 1.05, pos), pos * 5);
      flare.mesh.position.set(0, y + GENERIC.nozzle - 3, 0);
      flare.set(burn * 0.85 * dark, 34 + 16 * burn, 2.4);
      const near = 1 / (1 + Math.pow(y / 46, 2));
      flash.value = pulse(0.82, 0.87, 0.89, 1.05, pos);
      const gone = 1 - ramp(1.12, 1.42, pos);
      pool.u.uLight.value = gone;
      wet.set(gone);
      for (const s of [cloud, vapour]) {
        s.u.uFade.value = 1 - ramp(1.2, 1.5, pos);
        s.u.uFire.value.set(0, Math.max(y + GENERIC.nozzle - 6, DECK + 3), 0);
        s.u.uFirePower.value = burn * (0.5 + near * 2.1);
        s.u.uFireRange.value = 42;
      }
      vapour.update(pos);
      cloud.update(pos);
    },
  };
}
