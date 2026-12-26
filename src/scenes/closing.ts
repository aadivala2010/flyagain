import * as THREE from 'three';
import type { Blueprint } from '../engine/blueprint';
import { Pool } from '../engine/ground';
import { lin, ramp } from '../engine/math';
import { Glow, Plume } from '../engine/plume';
import { Wet } from '../engine/wet';
import { GENERIC, genericLegs, type GenericRocket } from '../models/generic';
import { dust, type Example } from './flight';
import { SITE } from './world';

const TOUCH = 0.92;

/** The rocket from the first frame comes back to the same spot, and stands ready again. */
export function closingScene(rocket: GenericRocket, sheet: Blueprint) {
  return (start: number): Example => {
    const S = SITE.closing, DECK = S.y - 4.2, group = new THREE.Group();
    const pool = new Pool(900);
    pool.mesh.position.set(S.x, DECK, 0);
    pool.u.uCentre.value.set(S.x, 0);
    pool.u.uRadius.value = 42;
    const plume = new Plume('methane', 1.5, 46), flare = new Glow(0x6db8ff), legs = genericLegs();
    rocket.legs = legs.group;
    rocket.lower.add(legs.group);
    const blast = dust(110, new THREE.Vector3(S.x, DECK, 0), 0.68, 62, 19, 0.5);
    const wet = new Wet(S.x, DECK, 42, 3);
    group.add(pool.mesh, plume.mesh, flare.mesh, blast.mesh, wet.mesh);
    const height = (t: number) => { const x = 1 - lin(0.05, TOUCH, t); return 420 * Math.pow(x, 2.3); };
    const view = { d: 126, az: -16, el: -7, fov: 36, shift: [0.2, 0] as [number, number] };
    const line = (y0: number): ((u: number, o: THREE.Vector3) => void) => (u, o) => o.set(S.x, y0 + 700 * (1 - u), 0);
    return {
      group, sheets: [], from: start - 0.1, to: start + 9,
      axis: line(DECK),
      anchors: { column: [0.8, 0.8], point: (_, o) => o },
      keys: [
        { at: start + 0.04, t: [S.x, S.y + 404, 0], d: 184, az: -5, el: -3, fov: 34, shift: [0.2, 0], flow: true },
        { at: start + 0.2, t: [S.x, S.y + 290, 0], d: 176, az: -8, el: -4, fov: 34, shift: [0.2, 0], flow: true },
        { at: start + 0.48, t: [S.x, S.y + 112, 0], d: 156, az: -13, el: -6, fov: 36, shift: [0.2, 0], flow: true },
        { at: start + 0.9, t: [S.x, S.y + 33, 0], ...view },
        { at: start + 2, t: [S.x, S.y + 33, 0], ...view },
      ],
      light: (t, p, d) => { p.set(S.x, S.y + height(t) + 32, 0); d.set(-0.95, 0.35, 0.3); return { power: 1.7 * ramp(-0.08, 0.02, t), radius: 48 }; },
      scrim: (t) => 0.85 * ramp(0.7, 0.95, t),
      thread: (t) => ({ from: line(DECK), b: 1 - (24 / 700) * ramp(0.4, 0.8, t), accent: 1, width: 2.6, opacity: 1 }),
      setSmoke: (d) => { blast.density = Math.max(0.5, d); wet.on = d > 0.4; },
      update(t) {
        const y = height(t);
        rocket.root.position.set(S.x, S.y + y, 0);
        rocket.root.rotation.set(0, 0.35, 0);
        for (const p of [rocket.lower, rocket.upper]) { p.position.set(0, 0, 0); p.rotation.set(0, 0, 0); p.visible = true; }
        sheet.set(1, 1);
        legs.group.visible = true;
        legs.open(ramp(0.6, 0.78, t));
        const burn = ramp(0.16, 0.28, t) * (1 - ramp(TOUCH - 0.02, TOUCH + 0.03, t));
        plume.mesh.position.set(S.x, S.y + y + GENERIC.nozzle, 0);
        plume.set(burn * 0.9, 0.7, t * 5);
        flare.mesh.position.set(S.x, S.y + y + GENERIC.nozzle - 3, 0);
        flare.set(burn * 0.6, 30, 2.4);
        pool.u.uLight.value = ramp(0.42, 0.8, t);
        pool.mesh.visible = t > 0.42;
        wet.set(pool.u.uLight.value);
        blast.u.uFire.value.set(S.x, DECK + 5, 0);
        blast.u.uFirePower.value = burn * 1.9 / (1 + Math.pow(y / 40, 2));
        blast.u.uFireRange.value = 42;
        blast.update(Math.min(t, 1.18));
      },
    };
  };
}
