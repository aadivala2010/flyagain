import * as THREE from 'three';
import { clamp } from './math';

/**
 * One continuous camera move for the whole film. Each key orbits a target:
 * the camera sits `d` metres away at azimuth `az` and elevation `el` (degrees).
 * Two equal keys in a row make a perfectly still hold.
 */
export interface CameraKey {
  at: number;
  t: [number, number, number];
  d: number;
  az: number;
  el: number;
  fov?: number;
  /** Slides the subject across the frame, as a fraction of its size. */
  shift?: [number, number];
  /** Pass through without stopping. */
  flow?: boolean;
}

const channels = (k: CameraKey) => [...k.t, Math.log(k.d), k.az, k.el, k.fov ?? 28, ...(k.shift ?? [0, 0])];

export class CameraTrack {
  private keys: CameraKey[];
  private v: number[][];
  private m: number[][];

  constructor(keys: CameraKey[]) {
    this.keys = [...keys].sort((a, b) => a.at - b.at);
    this.v = this.keys.map(channels);
    this.m = this.keys.map((k, i) => {
      if (!k.flow || i === 0 || i === this.keys.length - 1) return this.v[i].map(() => 0);
      const dt = this.keys[i + 1].at - this.keys[i - 1].at;
      return this.v[i].map((_, c) => (this.v[i + 1][c] - this.v[i - 1][c]) / dt);
    });
  }

  apply(pos: number, cam: THREE.PerspectiveCamera, w: number, h: number, target: THREE.Vector3) {
    const K = this.keys;
    let i = 0;
    while (i < K.length - 2 && pos >= K[i + 1].at) i++;
    const span = K[i + 1].at - K[i].at;
    const t = clamp((pos - K[i].at) / span);
    const t2 = t * t, t3 = t2 * t;
    const out = this.v[i].map((a, c) => {
      const b = this.v[i + 1][c];
      return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * span * this.m[i][c]
        + (3 * t2 - 2 * t3) * b + (t3 - t2) * span * this.m[i + 1][c];
    });
    const [x, y, z, ld, az, el, fov, sx, sy] = out;
    const d = Math.exp(ld), a = az * Math.PI / 180, e = el * Math.PI / 180;
    target.set(x, y, z);
    cam.position.set(x + Math.sin(a) * Math.cos(e) * d, y + Math.sin(e) * d, z + Math.cos(a) * Math.cos(e) * d);
    cam.up.set(0, 1, 0);
    cam.lookAt(target);
    cam.fov = fov;
    cam.near = Math.max(0.5, d * 0.02);
    cam.far = d * 30 + 1500;
    cam.setViewOffset(w, h, -sx * w, sy * h, w, h);
    cam.updateMatrixWorld();
  }
}
