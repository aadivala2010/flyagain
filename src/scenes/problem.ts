import * as THREE from 'three';
import type { Blueprint } from '../engine/blueprint';
import { Sea } from '../engine/ground';
import { ease, hash, lin, ramp } from '../engine/math';
import type { Anchors } from '../engine/overlay';
import { Glow, Plume } from '../engine/plume';
import { Smoke } from '../engine/smoke';
import { GENERIC, type GenericRocket } from '../models/generic';
import { SEA, SITE, type SceneRig } from './world';

const B = SITE.problem;
const YAW = 0.35;
const SPLASH = new THREE.Vector3(B.x + 34, SEA, 10);

/** First stage: falls away, tumbling, into the sea. */
export const fallPath = (u: number, out: THREE.Vector3) => {
  const x = B.x + (SPLASH.x - B.x) * u;
  const y = B.y + 18 + 5 * Math.sin(Math.min(u * 4, Math.PI)) * (1 - u) - (B.y + 18 - SEA + 26) * u * u;
  return out.set(x, y, SPLASH.z * u);
};
/** Upper stage: carries on, then comes back too fast and burns. */
const BURN_FROM = new THREE.Vector3(B.x + 20, 516, -40), BURN_TO = new THREE.Vector3(B.x + 104, 414, 0);

export function problem(a: GenericRocket, sheet: Blueprint, ghost: GenericRocket, lines: Blueprint, start: number): SceneRig & { anchors: Anchors } {
  const group = new THREE.Group();
  const sea = new Sea(1600);
  sea.mesh.position.set(B.x, SEA, 0);
  sea.u.uCentre.value.set(B.x + 20, 0);
  sea.u.uSplash.value.set(SPLASH.x, SPLASH.z, 0);
  const plume = new Plume('methane', 2.1, 46);
  const kick = new Plume('methane', 0.95, 26);
  const fire = Array.from({ length: 9 }, (_, i) => new Plume('reentry', i ? 0.5 + hash(i) * 0.7 : 2.0, i ? 14 + 20 * hash(i + 4) : 58, 0.5));
  const head = new Glow(0xff9a4a);
  group.add(sea.mesh, plume.mesh, kick.mesh, head.mesh, ...fire.map((f) => f.mesh));

  const spray = new Smoke(110, (i, t, p) => {
    const age = lin(2.03 + 0.05 * hash(i + 2), 2.5 + 0.1 * hash(i), t);
    if (age <= 0) return;
    const ang = hash(i + 14) * Math.PI * 2, k = hash(i + 40), up = i < 64;
    const reach = (up ? 9 : 30) * (0.3 + k) * (1 - Math.pow(1 - age, 2));
    p.x = SPLASH.x + Math.cos(ang) * reach; p.z = SPLASH.z + Math.sin(ang) * reach * 0.7;
    const v = up ? 14 + 92 * Math.pow(hash(i + 70), 1.6) * (1 - k * 0.7) : 6 + 8 * k;
    p.y = SEA + 0.6 + Math.max(0, v * age * (1 - age) * 1.7);
    p.size = (up ? 1.5 : 3) + age * (up ? 5 : 9);
    p.alpha = ramp(0, 0.06, age) * (1 - ramp(0.35, 0.95, age)) * (up ? 0.5 : 0.34);
    p.spin = ang + age * 2 * (k - 0.5);
  });
  const trail = new Smoke(90, (i, t, p) => {
    const u = i / 90, seen = ramp(1.98 + u * 0.28, 2.03 + u * 0.28, t);
    p.x = BURN_FROM.x + (BURN_TO.x - BURN_FROM.x) * u; p.y = BURN_FROM.y + (BURN_TO.y - BURN_FROM.y) * u + (hash(i) - 0.5) * 2;
    p.z = BURN_FROM.z * (1 - u);
    p.size = 2.4 + 2 * hash(i + 5) + 2.6 * ramp(2.1, 2.5, t) * u;
    p.alpha = seen * 0.13 * (1 - 0.65 * ramp(2.2, 2.5, t)) * Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.02));
    p.spin = hash(i) * 6 + t;
  });
  group.add(spray.mesh, trail.mesh);

  const v = new THREE.Vector3(), w = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  const anchors: Anchors = {
    column: [0.795, 0.735],
    point(name, out) {
      const at: Record<string, [number, number, number]> = {
        upper: [GENERIC.r, 42.5, 0], lower: [GENERIC.r, 21, 0], tanks: [GENERIC.r, 24, 0], engines: [1.8, -1.2, 0],
      };
      return out.set(...at[name]).add(B);
    },
  };

  return {
    group, anchors, from: start - 0.05, to: start + 3.02,
    setSmoke(d) { spray.density = trail.density = Math.max(0.6, d); },
    update(pos) {
      const t = pos - start;
      a.root.position.copy(B);
      a.root.rotation.set(0, YAW, 0);
      const draw = lin(0.02, 0.5, t), fill = lin(0.42, 0.84, t);
      sheet.set(ramp(0, 1, draw) * 0.35 + draw * 0.65, fill);

      // Staging
      const part = ease(1.72, 2.06, t);
      const f = lin(1.74, 2.1, t);
      fallPath(Math.pow(f, 1.15), v);
      const spin = -2.75 * Math.pow(f, 1.4);
      tumble(a.lower, spin, 0.35 * f, YAW);
      placeAbout(a.lower, new THREE.Vector3(0, 18, 0), v, B, YAW);
      a.lower.visible = f < 1;
      const climb = Math.pow(lin(1.74, 2.12, t), 1.8);
      a.upper.position.set(climb * 26, climb * 150, -climb * 40);
      a.upper.rotation.set(0, 0, -0.22 * climb);
      a.upper.visible = climb < 1;

      const burn = ramp(1.7, 1.725, t) * (1 - ramp(1.75, 1.78, t));
      plume.mesh.position.copy(B).add(w.set(0, GENERIC.nozzle, 0));
      plume.set(burn * 0.55, 0.6, t * 5);
      const k = ramp(1.78, 1.84, t) * (1 - ramp(2.02, 2.1, t));
      a.root.updateMatrixWorld(true);
      a.upper.localToWorld(kick.mesh.position.set(0, GENERIC.split - 3.4, 0));
      a.upper.getWorldQuaternion(kick.mesh.quaternion);
      kick.set(k * 0.9, 0.5 + 0.5 * part, t * 5);

      // Upper stage burning up
      const s = lin(1.97, 2.3, t), glow = ramp(1.97, 2.03, t) * (1 - ramp(2.17, 2.32, t));
      w.copy(BURN_TO).sub(BURN_FROM);
      const q = new THREE.Quaternion().setFromUnitVectors(down, w.clone().normalize().negate());
      fire.forEach((p, i) => {
        const lag = i ? 0.03 + 0.2 * hash(i + 9) * ramp(0.25, 1, s) : 0;
        const u = Math.max(0, s - lag);
        p.mesh.position.lerpVectors(BURN_FROM, BURN_TO, u);
        const off = i ? (hash(i + 33) - 0.5) * 24 * ramp(0.3, 1, s) : 0;
        p.mesh.position.x += off * 0.6; p.mesh.position.y += off * 0.5 - Math.abs(off) * 0.15;
        p.mesh.quaternion.copy(q);
        const on = i ? ramp(0.22 + 0.05 * i, 0.32 + 0.05 * i, s) * 0.8 : 1;
        p.set(glow * on, 0.35 + 0.65 * ramp(0, 0.4, s), t * 6 + i);
        if (!i) head.mesh.position.copy(p.mesh.position);
      });
      head.set(glow * 0.8, 15, 2.4);

      // Sea
      const ring = lin(2.05, 2.62, t);
      sea.u.uLight.value = ramp(1.74, 2.0, t) * (1 - ramp(2.76, 2.97, t));
      sea.mesh.visible = sea.u.uLight.value > 0.002;
      sea.u.uPhase.value = Math.min(t, 2.42) * 6;
      sea.u.uRing.value = t < 2.42 ? ring : lin(2.05, 2.62, 2.42);
      sea.u.uSplash.value.z = ramp(2.05, 2.1, t) * (1 - 0.45 * ramp(2.15, 2.42, t));
      sea.u.uFire.value.set(head.mesh.position.x, head.mesh.position.y, head.mesh.position.z, glow * 1.6);
      // Everything rests between the two hold markers.
      const still = Math.min(t, 2.42) + Math.max(0, t - 2.75);
      spray.u.uFade.value = trail.u.uFade.value = 1 - ramp(2.76, 2.9, t);
      spray.update(still); trail.update(still);

      // The next launch starts from a blank sheet: same rocket, only lines.
      ghost.root.position.copy(B); ghost.root.rotation.set(0, YAW, 0);
      const again = lin(2.12, 2.4, t);
      lines.set(again, 0, 0.8 * (1 - ramp(2.76, 2.85, t)));
    },
  };
}

/** Tumble in the screen plane, however the rocket itself is turned. */
function tumble(o: THREE.Object3D, spin: number, lean: number, yaw: number) {
  o.quaternion.setFromAxisAngle(new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw)), spin)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lean));
}
/** Put `pivot` (object space) at world point `at`, for a child of a root at `base` turned by `yaw`. */
function placeAbout(o: THREE.Object3D, pivot: THREE.Vector3, at: THREE.Vector3, base: THREE.Vector3, yaw: number) {
  const local = at.clone().sub(base).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
  o.position.copy(local).sub(pivot.applyQuaternion(o.quaternion));
}
