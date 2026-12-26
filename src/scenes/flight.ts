import * as THREE from 'three';
import type { Blueprint } from '../engine/blueprint';
import type { CameraKey } from '../engine/camera';
import { flash } from '../engine/fire';
import { Pool } from '../engine/ground';
import { clamp, hash, lerp, lin, pulse, ramp } from '../engine/math';
import type { Anchors } from '../engine/overlay';
import type { Smoke } from '../engine/smoke';
import { Smoke as SmokeField } from '../engine/smoke';
import type { Shape, ThreadState } from '../engine/thread';
import type { Built } from '../models/craft';
import type { SceneRig } from './world';

/** A scene about one rocket. Its functions take screens since the scene started. */
export interface Example extends SceneRig {
  anchors: Anchors;
  /** Centre line the thread becomes while the blueprint is drawn. */
  axis: Shape;
  /** The thread once the words are up: the flight, white out and orange home. */
  thread(t: number): ThreadState;
  /** The line goes straight into the flight: there is no blueprint to draw first. */
  direct?: boolean;
  keys: CameraKey[];
  sheets: Blueprint[];
  /** Its model, so the finale can borrow it. */
  built?: Built;
  light(t: number, at: THREE.Vector3, dir: THREE.Vector3): { power: number; radius: number; room?: number };
}

export const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
export const axisLine = (site: THREE.Vector3, y0: number, y1: number): Shape => (u, out) => out.set(site.x, site.y + y0 + (y1 - y0) * u, site.z);

/** Scenes overlap by this much: the next outline is already being drawn as the last one leaves. */
export const EARLY = 0.25;
/** Lines first, then metal: how far each has got. */
export const drawing = (t: number): [number, number] => { const d = lin(-0.23, 0.32, t); return [ramp(0, 1, d) * 0.35 + d * 0.65, lin(0.34, 0.8, t)]; };
/** The same reveal for every rocket. */
export function reveal(b: Built, t: number) {
  b.sheet.set(...drawing(t));
}
/** House lights: down at the end of a scene. */
export const lights = (t: number, length = 3) => 1 - ramp(length - 0.23, length - 0.04, t);

/** A flight: up, over and down along one smooth curve, eased at both ends. */
export class Flight {
  readonly path: THREE.CatmullRomCurve3;
  readonly homeAt: number;
  readonly length: number;
  constructor(readonly site: THREE.Vector3, points: [number, number, number?][], readonly lift: number, readonly down: number, private soft = 2.6, private softEnd = soft) {
    this.path = new THREE.CatmullRomCurve3(points.map(([x, y, z = 0]) => V(site.x + x, site.y + y, site.z + z)), false, 'centripetal');
    this.path.arcLengthDivisions = 500;
    this.length = this.path.getLength();
    let best = -1e9, at = 0.5;
    const p = V(0, 0);
    for (let i = 0; i <= 400; i++) { this.path.getPointAt(i / 400, p); if (p.y > best) { best = p.y; at = i / 400; } }
    this.homeAt = at;
  }
  progress(t: number) {
    const x = lin(this.lift, this.down, t);
    return x < 0.5 ? 0.5 * Math.pow(x * 2, this.soft) : 1 - 0.5 * Math.pow((1 - x) * 2, this.softEnd);
  }
  at(t: number, out: THREE.Vector3) { return this.path.getPointAt(this.progress(t), out); }
  /** Tilt in the picture plane: nose first going up, engines first coming down. */
  lean(t: number, most = 0.55) {
    const u = clamp(this.progress(t), 0.0005, 0.9995), g = this.path.getTangentAt(u);
    const up = clamp(-Math.atan2(g.x, Math.max(g.y, 0.05)), -most, most), dn = clamp(Math.atan2(g.x, Math.max(-g.y, 0.05)), -most, most);
    return lerp(up, dn, ramp(this.homeAt - 0.12, this.homeAt + 0.14, u)) * ramp(0, 0.04, u) * (1 - ramp(0.9, 0.985, u));
  }
  /** The upper stage carries straight on after `sep`. */
  onward(t: number, sep: number, push: number, out: THREE.Vector3) {
    const u = this.progress(sep), e = 0.004, v = ((this.progress(sep + e) - this.progress(sep - e)) / (2 * e)) * this.length, dt = Math.max(0, t - sep);
    const g = this.path.getTangentAt(u);
    return this.path.getPointAt(u, out).addScaledVector(g, v * dt + push * dt * dt);
  }
  shape(): Shape { return (u, out) => this.path.getPointAt(clamp(u), out); }
  /** Thread along the flight, drawn just behind the rocket. */
  drawn(t: number, trim = false, from = this.lift): ThreadState {
    const u = this.progress(t);
    return { from: this.shape(), a: trim ? this.homeAt * ramp(2.02, 2.24, t) : 0, b: u, homeAt: this.homeAt, opacity: ramp(from, from + 0.04, t), width: 2.4 };
  }
}

const Z = V(0, 0, 1), Y = V(0, 1, 0), q = new THREE.Quaternion();
/** Stand a piece at a world point, tilted by `lean`, turned by `yaw`. */
export function stand(b: Built, piece: string, at: THREE.Vector3, lean: number, yaw: number) {
  const g = b.get(piece);
  g.position.copy(at).sub(b.root.position).divideScalar(b.craft.k);
  g.quaternion.setFromAxisAngle(Z, lean).multiply(q.setFromAxisAngle(Y, yaw));
}
/** A point on a piece, ignoring how it is turned: x is always to the right on screen. */
export const on = (b: Built, piece: string, x: number, y: number, z = 0) => (out: THREE.Vector3) => b.root.localToWorld(out.set(x, y, z).add(b.get(piece).position));

/** Gas hitting a flat surface and rolling outwards. */
export function dust(n: number, centre: THREE.Vector3, from: number, reach: number, size: number, alpha = 0.5): Smoke {
  const s = new SmokeField(n, (i, t, p) => {
    const birth = from + 0.12 * (i / n), age = lin(birth, birth + 0.26, t);
    if (age <= 0) return;
    const a = hash(i + 3) * Math.PI * 2, k = hash(i + 55), push = 1 - Math.pow(1 - age, 2.6);
    const r = 3 + push * reach * (0.35 + 0.65 * k);
    p.x = centre.x + Math.cos(a) * r; p.z = centre.z + Math.sin(a) * r * 0.85;
    p.y = centre.y + 0.8 + push * size * 0.5 * hash(i + 21);
    p.size = size * (0.25 + push * (0.55 + 0.6 * hash(i + 8)));
    p.alpha = ramp(0, 0.1, age) * alpha * (1 - ramp(0.1, 0.72, age));
    p.spin = a + age * (k - 0.5) * 2;
  });
  s.u.uFloor.value = centre.y;
  return s;
}

/**
 * Lift-off from the ground: a floor that only the engine lights, and the cloud
 * it throws out. Gone again before the camera comes back down for the landing.
 */
export class LaunchPad {
  readonly group = new THREE.Group();
  readonly smoke: SmokeField;
  private floor = new Pool(420);
  constructor(readonly site: THREE.Vector3, tint: number, private at = 1.705, drop = 5, count = 120) {
    const y = site.y - drop;
    this.floor.mesh.position.set(site.x, y, site.z);
    this.floor.u.uLight.value = 0;
    this.smoke = new SmokeField(count, (i, t, p) => {
      const birth = at + 0.13 * (i / count), age = lin(birth, birth + 0.3, t);
      if (age <= 0) return;
      const a = hash(i + 3) * Math.PI * 2, k = hash(i + 55), push = 1 - Math.pow(1 - age, 3);
      const r = 2 + push * (16 + 46 * k);
      p.x = site.x + Math.cos(a) * r; p.z = site.z + Math.sin(a) * r * 0.75;
      p.y = y + 1.5 + push * (4 + 17 * hash(i + 21)) * (0.45 + k);
      p.size = 3 + push * (9 + 13 * hash(i + 8));
      p.alpha = ramp(0, 0.08, age) * 0.6 * (1 - ramp(0.5, 1, age));
      p.spin = a + age * (k - 0.5) * 2.2;
    });
    this.smoke.u.uFloor.value = y;
    this.smoke.u.uFireColor.value.set(tint);
    this.smoke.u.uFireRange.value = 42;
    this.group.add(this.floor.mesh, this.smoke.mesh);
  }
  /** `height` of the engines above the start, and how hard they burn. */
  update(t: number, height: number, burn: number) {
    this.group.visible = t > this.at - 0.01 && t < this.at + 0.3;
    if (!this.group.visible) return;
    const near = 1 / (1 + Math.pow(height / 40, 2)), u = this.smoke.u;
    u.uFire.value.set(this.site.x, this.site.y + height - 4, this.site.z);
    u.uFirePower.value = burn * (0.4 + near * 1.7);
    u.uFade.value = 1 - ramp(this.at + 0.2, this.at + 0.29, t);
    this.floor.mesh.visible = t < this.at + 0.24;
    this.smoke.update(t);
    flash.value = Math.max(flash.value, pulse(this.at, this.at + 0.022, this.at + 0.032, this.at + 0.12, t));
  }
}

/** Camera keys that travel with a moving point. */
export function follow(start: number, times: number[], look: (t: number) => Omit<CameraKey, 'at' | 'flow'>): CameraKey[] {
  return times.map((t) => ({ at: start + t, flow: true, ...look(t) }));
}
/** Two equal keys: a perfectly still hold. */
export const still = (start: number, a: number, b: number, k: Omit<CameraKey, 'at'>): CameraKey[] => [{ at: start + a, ...k }, { at: start + b, ...k }];
export const xyz = (v: THREE.Vector3, dx = 0, dy = 0, dz = 0): [number, number, number] => [v.x + dx, v.y + dy, v.z + dz];
