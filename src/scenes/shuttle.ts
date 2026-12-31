import * as THREE from 'three';
import type { Blueprint, Part } from '../engine/blueprint';
import { Pool } from '../engine/ground';
import { ease, lerp, lin, ramp } from '../engine/math';
import type { Anchors } from '../engine/overlay';
import { Plume } from '../engine/plume';
import { SHUTTLE, type Shuttle } from '../models/shuttle';
import { EARLY, LaunchPad, drawing } from './flight';
import { SITE, type SceneRig } from './world';

const S = SITE.shuttle;
const DECK = S.y - 12;
/** Where the orbiter rolls to a stop, and the way it is pointing. */
const STOP = new THREE.Vector3(S.x + 6, DECK, 46);
const HEADING = new THREE.Vector3(-0.46, 0, 0.888).normalize();
export const WHEELS = -SHUTTLE.ground - 20 * 0.0254;

const back = (d: number, h: number) => STOP.clone().addScaledVector(HEADING, -d).add(new THREE.Vector3(0, WHEELS + h, 0));

export interface ShuttleParts { orbiter: Part; tank: Part; left: Part; right: Part }

export function shuttleScene(m: Shuttle, sheet: Blueprint, parts: ShuttleParts, start: number): SceneRig & { anchors: Anchors; path: THREE.CatmullRomCurve3; homeAt: number; progress(pos: number): number } {
  const group = new THREE.Group();
  m.root.position.copy(S);
  m.root.updateMatrixWorld(true);
  const homePos = new THREE.Vector3(), homeQ = new THREE.Quaternion(), one = new THREE.Vector3();
  new THREE.Matrix4().makeTranslation(S).multiply(m.home).decompose(homePos, homeQ, one);

  // Up and away, round, and home. Drawn in one curve so it can be scrubbed.
  const path = new THREE.CatmullRomCurve3([
    homePos.clone(),
    homePos.clone().add(new THREE.Vector3(2, 40, 4)),
    new THREE.Vector3(S.x + 14, S.y + 118, -36),
    new THREE.Vector3(S.x + 50, S.y + 150, -210),
    new THREE.Vector3(S.x + 52, S.y + 150, -430),
    new THREE.Vector3(S.x + 92, S.y + 134, -505),
    new THREE.Vector3(S.x + 128, S.y + 102, -420),
    new THREE.Vector3(S.x + 130, S.y + 58, -315),
    new THREE.Vector3(S.x + 98, S.y + 20, -205),
    back(140, 4), back(98, 0), back(50, 0), back(0, 0),
  ], false, 'centripetal');
  path.arcLengthDivisions = 600;
  path.getLengths();
  const total = path.getLength();
  const homeAt = 1 - 590 / total;      // the orange part starts as it turns for home
  const touch = 1 - 100 / total;

  const pool = new Pool(2400);
  pool.mesh.position.y = DECK;
  pool.u.uCentre.value.set(STOP.x, STOP.z);
  pool.u.uRadius.value = 58;
  pool.u.uHeading.value.set(HEADING.x, HEADING.z);
  pool.u.uPaintFar.value = 620;
  group.add(pool.mesh);

  // Runway edge lights
  const N = 64;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.5), transparent: true }), N);
  const across = new THREE.Vector3(-HEADING.z, 0, HEADING.x), M = new THREE.Matrix4(), p = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    p.copy(STOP).addScaledVector(HEADING, 90 - Math.floor(i / 2) * 30).addScaledVector(across, i % 2 ? 31 : -31);
    p.y = DECK + 0.4;
    bulbs.setMatrixAt(i, M.makeTranslation(p));
  }
  bulbs.frustumCulled = false;
  group.add(bulbs);

  // Solid boosters burn orange; the main engines are almost clear blue.
  const srb = [m.boosters[0], m.boosters[1]].map((b) => {
    const f = new Plume('solid', 2.0, 70);
    f.mesh.position.set(-22.4, 0, 0);
    f.mesh.rotation.z = -Math.PI / 2;
    b.add(f.mesh);
    return f;
  });
  const ssme = new Plume('hydrogen', 1.9, 26);
  ssme.mesh.position.set(-11.6, 0, 0.2);
  ssme.mesh.rotation.z = -Math.PI / 2;
  m.orbiter.add(ssme.mesh);

  const pad = new LaunchPad(S, 0xffb068, 1.71, 5, 160);
  group.add(pad.group);

  const frame = m.orbiter.parent!;
  const pose = (o: THREE.Object3D) => ({ p: o.position.clone(), q: o.quaternion.clone() });
  const rest = [pose(m.boosters[0]), pose(m.boosters[1]), pose(m.tank)];
  const home = pose(m.orbiter);
  const stackQ = frame.getWorldQuaternion(new THREE.Quaternion()).invert();
  const fwd = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3(), q = new THREE.Quaternion(), basis = new THREE.Matrix4(), gone = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), turn = new THREE.Quaternion();

  /** Moments of the flight, in screens. Boosters go first, then the tank. */
  const LIFT = 1.76, BOOSTERS_OFF = 1.895, TANK_OFF = 1.955, STOPPED = 2.4;
  const progress = (pos: number) => {
    // Slow lift-off, quick loop, long quiet roll-out.
    const x = lin(LIFT, STOPPED, pos - start);
    return x < 0.5 ? 0.5 * Math.pow(x * 2, 3.2) : 1 - 0.5 * Math.pow((1 - x) * 2, 3.2);
  };

  /** Where the orbiter is, and how it is turned, `u` of the way round. In the stack's own frame. */
  const fly = (u: number, at: THREE.Vector3, q: THREE.Quaternion) => {
    path.getPointAt(Math.min(u, 1), at);
    path.getTangentAt(Math.min(Math.max(u, 0.0001), 0.9999), fwd);
    const landed = ramp(touch - 0.012, touch + 0.05, u);
    const settle = ramp(touch + 0.01, touch + 0.075, u);
    if (u > homeAt) {
      // Nose-high glide, then the nose comes gently down.
      const flare = ramp(0.8, touch, u) * (1 - settle);
      fwd.lerp(HEADING, landed).normalize();
      fwd.y = lerp(fwd.y, 0.19, flare) - 0.055 * settle; fwd.normalize();
      at.y -= 0.12 * settle; // it rests nose-down, turning about a point ahead of the main wheels
    }
    up.copy(Z).lerp(Y, ease(0.1, 0.4, u));
    up.addScaledVector(fwd, -up.dot(fwd)).normalize();
    side.crossVectors(up, fwd);
    q.setFromRotationMatrix(basis.makeBasis(fwd, side, up));
    q.premultiply(stackQ);
    q.copy(turn.copy(home.q).slerp(q, ramp(0, 0.09, u)));
    frame.worldToLocal(at);
  };
  /** Keep a part bolted to the orbiter at the given pose. */
  const ride = (o: THREE.Object3D, r: { p: THREE.Vector3; q: THREE.Quaternion }, at: THREE.Vector3, q: THREE.Quaternion) => {
    turn.copy(home.q).invert().premultiply(q);
    o.position.copy(r.p).sub(home.p).applyQuaternion(turn).add(at);
    o.quaternion.copy(r.q).premultiply(turn);
  };

  const named: Record<string, [THREE.Object3D, THREE.Vector3]> = {
    tank: [m.tank, new THREE.Vector3(17, -2.2, 3.3)],
    orbiter: [m.orbiter, new THREE.Vector3(1, -2.6, 1.6)],
    booster: [m.boosters[0], new THREE.Vector3(9, -1.2, 1.4)],
    fin: [m.orbiter, new THREE.Vector3(-14.2, 0, 10.2)],
    engines: [m.orbiter, new THREE.Vector3(-8.5, 2.6, 3.4)],
  };
  const anchors: Anchors = {
    column: [0.785, 0.8],
    rise: [0, 0.135],
    point: (name, out) => named[name][0].localToWorld(out.copy(named[name][1])),
    height: {
      bottom: S.clone(), top: S.clone().add(new THREE.Vector3(0, SHUTTLE.height, 0)),
      left: S.clone().add(new THREE.Vector3(-12.2, 0, 0)),
    },
  };

  return {
    group, anchors, path, homeAt, progress, from: start - EARLY, to: start + 3.02,
    setSmoke: (d) => { pad.smoke.density = Math.max(0.6, d); },
    scrim: (pos) => ramp(1.98, 2.24, pos - start),
    update(pos) {
      const t = pos - start;
      sheet.set(...drawing(t));
      const out = 1 - ramp(2.77, 2.95, t);

      // Boosters, tank and orbiter climb as one; then each part lets go in turn.
      const burn = ramp(1.71, 1.74, t);
      const sep = lin(BOOSTERS_OFF, BOOSTERS_OFF + 0.2, t);
      fly(progress(start + Math.min(t, BOOSTERS_OFF)), at, q);
      m.boosters.forEach((b, i) => {
        const s = i ? 1 : -1;
        ride(b, rest[i], at, q);
        b.position.x -= 120 * Math.pow(sep, 1.4); // the stack's own frame: +x is up, y is sideways
        b.position.y += s * 20 * Math.pow(sep, 0.75);
        b.quaternion.premultiply(turn.setFromAxisAngle(Z, -s * 0.6 * sep));
      });
      const drop = lin(TANK_OFF, TANK_OFF + 0.2, t);
      fly(progress(start + Math.min(t, TANK_OFF)), at, q);
      ride(m.tank, rest[2], at, q);
      m.tank.position.x -= 170 * Math.pow(drop, 1.35);
      m.tank.position.z -= 14 * drop;
      m.tank.quaternion.premultiply(turn.setFromAxisAngle(Y, 0.7 * drop));
      parts.left.fade.value = parts.right.fade.value = 1 - ramp(2.0, 2.08, t);
      parts.tank.fade.value = 1 - ramp(1.985, 2.045, t);
      srb.forEach((f) => f.set(burn * (1 - ramp(BOOSTERS_OFF - 0.03, BOOSTERS_OFF, t)), 1, t * 6));
      ssme.set(burn * 0.42 * (1 - ramp(TANK_OFF - 0.03, TANK_OFF + 0.01, t)), 1, t * 6);

      const u = progress(pos);
      fly(u, at, q);
      pad.update(t, m.orbiter.parent!.localToWorld(gone.copy(at)).y - homePos.y, burn);
      m.orbiter.position.copy(at);
      m.orbiter.quaternion.copy(q);
      const legs = ramp(0.84, 0.91, u);
      m.gear.visible = legs > 0;
      m.gear.scale.z = 0.35 + 0.65 * legs;
      m.gear.position.z = -110 * (1 - m.gear.scale.z);
      parts.orbiter.fade.value = out;

      const ground = ramp(1.98, 2.24, t) * out;
      pool.mesh.visible = bulbs.visible = ground > 0.002;
      pool.u.uLight.value = ground;
      pool.u.uPaint.value = ground;
      (bulbs.material as THREE.MeshBasicMaterial).opacity = ground;
    },
  };
}
