import * as THREE from 'three';
import { Sea } from '../engine/ground';
import { clamp, lerp, ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { longMarch, newGlenn, swing } from '../models/boosters';
import { beam, build } from '../models/craft';
import { cableFrame, landingShip } from '../models/places';
import { EARLY, Flight, LaunchPad, axisLine, dust, follow, lights, on, reveal, stand, still, xyz, type Example } from './flight';
import { SEA, SITE } from './world';

/** New Glenn: down onto the deck of a ship. */
export function newGlennScene(start: number): Example {
  const S = SITE.newglenn, b = build(newGlenn()), k = b.craft.k;
  const group = new THREE.Group();
  b.root.position.copy(S);
  group.add(b.root);
  const DECK = SEA + 6.4, LAND = 22, foot = 2.6 * k;
  const f = new Flight(S, [[0, 0], [0, 70], [4, 140], [12, 172], [19, 135], [LAND, 60], [LAND, DECK - S.y + foot + 26], [LAND, DECK - S.y + foot]], 1.73, 2.38, 2.3, 2.5);
  const SEP = 1.91;
  const jet = new Plume('methane', 3.1, 62), kick = new Plume('hydrogen', 1.7, 34);
  jet.mesh.position.set(0, -1, 0);
  kick.mesh.position.set(0, 53.4, 0);
  b.get('booster').add(jet.mesh);
  b.get('upper').add(kick.mesh);
  jet.u.uGround.value = DECK;
  const ship = landingShip(116, 46);
  ship.scale.setScalar(k);
  ship.position.set(S.x + LAND - Math.cos(0.85) * 6 * k, DECK, -Math.sin(0.85) * 6 * k);
  ship.rotation.y = -0.85;
  const sea = seaAt(S.x + LAND, 120);
  const blast = dust(80, new THREE.Vector3(S.x + LAND, DECK, 0), 2.24, 40, 13, 0.4);
  const pad = new LaunchPad(S, 0x7cc4ff);
  group.add(ship, sea.mesh, blast.mesh, pad.group);
  const at = new THREE.Vector3(), up = new THREE.Vector3(), v = new THREE.Vector3();
  const point: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    upper: on(b, 'upper', 3.5, 80, 0), booster: on(b, 'booster', 3.5, 34, 0), engine: on(b, 'booster', 3.2, -0.6, 0), ship: (o) => ship.localToWorld(o.set(50, -2.5, 8)),
  };
  return {
    group, built: b, sheets: [b.sheet], from: start - EARLY, to: start + 2.96,
    axis: axisLine(S, -8, 98 * k + 7),
    anchors: { column: [0.785, 0.8], rise: [0, 0.05], point: (n, o) => point[n](o), height: { bottom: S.clone().setY(S.y - 1.2), top: S.clone().setY(S.y + 98 * k), left: S.clone().setX(S.x - 7.4 * k) } },
    keys: [
      { at: start + 0.1, t: xyz(S, 0, 32), d: 104, az: -36, el: 9, shift: [0.13, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, 30.5), d: 152, az: -20, el: 3, shift: [0.13, 0] }),
      ...follow(start, [1.83, 1.91, 1.99, 2.06], (t) => ({ t: xyz(f.at(t, at), 0, lerp(30, 19, ramp(1.95, 2.24, t))), d: lerp(170, 178, ramp(1.8, 2.2, t)), az: lerp(-16, -4, ramp(1.8, 2.24, t)), el: lerp(0, 8, ramp(2, 2.24, t)), shift: [0.13, 0] })),
      // Low over the deck as the legs swing out and it settles
      ...follow(start, [2.19, 2.28], (t) => ({ t: xyz(f.at(t, at), 0, 13), d: lerp(100, 88, ramp(2.19, 2.28, t)), az: lerp(-22, -12, ramp(2.19, 2.28, t)), el: 17, shift: [0.15, 0] })),
      ...still(start, 2.41, 2.76, { t: [S.x + LAND, DECK + 14, 0], d: 152, az: 6, el: 10, shift: [0.15, 0] }),
    ],
    light: (t, p, d) => { b.get('booster').getWorldPosition(p).add(v.set(0, 24, 0)); d.set(-0.8, 0.55, 0.5); return { power: 1.7 * lights(t), radius: 62 }; },
    scrim: (t) => ramp(2.05, 2.3, t),
    thread: (t) => f.drawn(t, true),
    setSmoke: (d) => { blast.density = pad.smoke.density = Math.max(0.6, d); },
    update(t) {
      reveal(b, t);
      f.at(t, at);
      stand(b, 'booster', at, f.lean(t, 0.42), 0.5);
      f.onward(t, SEP, 2600, up);
      stand(b, 'upper', t < SEP ? at : up, f.lean(Math.min(t, SEP), 0.42) - 0.25 * ramp(SEP, SEP + 0.2, t), 0.5);
      b.part.upper.fade.value = 1 - ramp(SEP + 0.14, SEP + 0.24, t);
      const go = ramp(1.705, 1.735, t) * (1 - ramp(SEP - 0.04, SEP - 0.015, t)), brake = ramp(2.17, 2.21, t) * (1 - ramp(2.365, 2.392, t));
      jet.set(go + brake * 0.8, 0.55 + 0.45 * go, t * 6);
      kick.set(0.9 * ramp(SEP + 0.015, SEP + 0.04, t) * (1 - ramp(SEP + 0.12, SEP + 0.19, t)), 1, t * 6);
      pad.update(t, at.y - S.y, go);
      swing(b.get, 'leg', 6, -2.2 * ramp(2.24, 2.33, t));
      ship.visible = t > 1.98;
      tide(sea, t);
      splashLight(blast, at, DECK, brake, t);
    },
  };
}

/** Long March 10B: no legs. Hooks near the top catch steel cables strung over a ship. */
export function longMarchScene(start: number): Example {
  const S = SITE.longmarch, b = build(longMarch()), k = b.craft.k;
  const group = new THREE.Group();
  b.root.position.copy(S);
  group.add(b.root);
  const DECK = SEA + 6.4, LAND = 20, FRAME = 45, REACH = 5.3, HOOK = 37.4;
  const rest = DECK - S.y + (FRAME - HOOK - 1.3) * k; // hanging, engines clear of the deck
  const f = new Flight(S, [[0, 0], [0, 70], [4, 140], [12, 172], [18, 140], [LAND, 80], [LAND, rest + 26], [LAND, rest]], 1.73, 2.39, 2.3, 2.5);
  const SEP = 1.91;
  const jet = new Plume('kerosene', 2.2, 46), kick = new Plume('kerosene', 1.1, 24);
  jet.mesh.position.set(0, -1.2, 0);
  kick.mesh.position.set(0, 41.4, 0);
  b.get('booster').add(jet.mesh);
  b.get('upper').add(kick.mesh);

  const deck = new THREE.Group(), YAW = -0.42;
  deck.add(landingShip(150, 52, false));
  deck.children[0].position.x = 25;
  deck.add(cableFrame(38, FRAME));
  deck.scale.setScalar(k);
  deck.position.set(S.x + LAND, DECK, 0);
  deck.rotation.y = YAW;
  // Four cables, two each way, riding on rails so they can close in on the booster.
  const cables = [0, 1, 2, 3].map((i) => {
    const half = [0, 1].map(() => {
      const m = new THREE.Mesh(beam([0, 0, 0], [0, 1, 0], 0.17, 8), new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.6, roughness: 0.35 }));
      m.castShadow = true;
      deck.add(m);
      return m;
    });
    return { half, along: i < 2 ? 0 : 1, side: i % 2 ? 1 : -1 };
  });
  const sea = seaAt(S.x + LAND, 130);
  const blast = dust(70, new THREE.Vector3(S.x + LAND, DECK, 0), 2.24, 34, 12, 0.34);
  blast.u.uFireColor.value.set(0xffa455);
  const pad = new LaunchPad(S, 0xffa455);
  group.add(deck, sea.mesh, blast.mesh, pad.group);
  const at = new THREE.Vector3(), up = new THREE.Vector3(), v = new THREE.Vector3(), a = new THREE.Vector3(), e = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const point: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    upper: on(b, 'upper', 2.6, 60, 0), hook: on(b, 'booster', 2.7, 37.4, 0), base: on(b, 'booster', 2.6, 1.4, 0), booster: on(b, 'booster', 2.5, 20, 0),
    net: (o) => deck.localToWorld(o.set(13, FRAME - 0.9, REACH)),
  };
  return {
    group, built: b, sheets: [b.sheet], from: start - EARLY, to: start + 2.96,
    axis: axisLine(S, -8, 70.2 * k + 7),
    anchors: { column: [0.785, 0.845], rise: [0, 0.03], point: (n, o) => point[n](o) },
    keys: [
      { at: start + 0.1, t: xyz(S, 0, 32), d: 104, az: 34, el: 8, shift: [0.13, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, 30), d: 152, az: 16, el: 3, shift: [0.13, 0] }),
      ...follow(start, [1.83, 1.91, 1.99, 2.07, 2.15, 2.24], (t) => ({ t: xyz(f.at(t, at), 0, lerp(30, 22, ramp(1.95, 2.24, t))), d: lerp(170, 160, ramp(1.8, 2.2, t)), az: lerp(14, 6, ramp(1.8, 2.24, t)), el: lerp(0, 9, ramp(2, 2.24, t)), shift: [0.13, 0] })),
      ...still(start, 2.42, 2.76, { t: [S.x + LAND, DECK + 23, 0], d: 150, az: 4, el: 13, shift: [0.155, 0] }),
    ],
    light: (t, p, d) => { b.get('booster').getWorldPosition(p).add(v.set(0, 24, 0)); d.set(-0.75, 0.6, 0.55); return { power: 1.7 * lights(t), radius: 62 }; },
    scrim: (t) => ramp(2.05, 2.3, t),
    thread: (t) => f.drawn(t, true),
    setSmoke: (d) => { blast.density = pad.smoke.density = Math.max(0.6, d); },
    update(t) {
      reveal(b, t);
      f.at(t, at);
      stand(b, 'booster', at, f.lean(t, 0.42), lerp(0.5, YAW, ramp(1.95, 2.15, t)));
      f.onward(t, SEP, 2600, up);
      stand(b, 'upper', t < SEP ? at : up, f.lean(Math.min(t, SEP), 0.42) - 0.25 * ramp(SEP, SEP + 0.2, t), 0.5);
      b.part.upper.fade.value = 1 - ramp(SEP + 0.14, SEP + 0.24, t);
      const go = ramp(1.705, 1.735, t) * (1 - ramp(SEP - 0.04, SEP - 0.015, t)), brake = ramp(2.17, 2.21, t) * (1 - ramp(2.365, 2.395, t));
      jet.set(go + brake * 0.8, 0.5 + 0.5 * go, t * 6);
      kick.set(0.9 * ramp(SEP + 0.015, SEP + 0.04, t) * (1 - ramp(SEP + 0.12, SEP + 0.19, t)), 1, t * 6);
      pad.update(t, at.y - S.y, go);
      swing(b.get, 'hook', 4, -1.06 * ramp(2.1, 2.22, t));
      // The hooks take the cables down with them for the last part of the drop.
      const tip = (at.y - DECK) / k + HOOK, y = clamp(tip, 0, FRAME), gap = lerp(12.5, REACH, ramp(2.12, 2.3, t)), h = 19;
      for (const c of cables) c.half.forEach((m, j) => {
        const s = j ? 1 : -1;
        if (c.along) { a.set(s * h, FRAME, c.side * gap); e.set(0, y, c.side * gap); } else { a.set(c.side * gap, FRAME, s * h); e.set(c.side * gap, y, 0); }
        v.copy(e).sub(a);
        m.position.copy(a);
        m.scale.set(1, v.length(), 1);
        m.quaternion.setFromUnitVectors(Y, v.normalize());
      });
      deck.visible = t > 1.98;
      tide(sea, t);
      splashLight(blast, at, DECK, brake, t);
    },
  };
}

function seaAt(x: number, radius: number) {
  const sea = new Sea(1600);
  sea.mesh.position.set(x, SEA, 0);
  sea.u.uCentre.value.set(x, 0);
  sea.u.uRadius.value = radius;
  return sea;
}
function tide(sea: Sea, t: number) {
  const l = ramp(1.98, 2.22, t) * lights(t);
  sea.mesh.visible = l > 0.002;
  sea.u.uLight.value = l;
  sea.u.uPhase.value = Math.min(t, 2.42) * 6;
}
function splashLight(s: ReturnType<typeof dust>, at: THREE.Vector3, deck: number, burn: number, t: number) {
  s.u.uFire.value.set(at.x, deck + 5, 0);
  s.u.uFirePower.value = burn * 1.3 / (1 + Math.pow((at.y - deck) / 28, 2));
  s.u.uFade.value = lights(t);
  s.update(Math.min(t, 2.42));
}
