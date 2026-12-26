import * as THREE from 'three';
import { LINE_COVERAGE, LINE_VERTEX, lineGeometry, lineResolution } from './lines';

export type Pt = [number, number];
export interface Stroke { pts: Pt[]; /** When it is drawn, 0..1. */ from?: number; to?: number; /** Dash length; 0 = solid. */ dash?: number; alpha?: number }

/** A flat line drawing that draws itself stroke by stroke. */
export class Sketch {
  readonly mesh: THREE.Mesh;
  private u: Record<string, THREE.IUniform>;

  constructor(strokes: Stroke[], place: (p: Pt) => THREE.Vector3, width = 2.2) {
    const pairs: number[] = [], time: number[] = [], look: number[] = [];
    for (const { pts, from = 0, to = 1, dash = 0, alpha = 1 } of strokes) {
      const run = [0];
      for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const total = run[run.length - 1] || 1;
      // Whole dashes only, so outlines close cleanly.
      const n = dash ? Math.max(1, Math.round(total / dash)) : 0;
      for (let i = 1; i < pts.length; i++) {
        pairs.push(...place(pts[i - 1]).toArray(), ...place(pts[i]).toArray());
        time.push(from + ((to - from) * run[i - 1]) / total, from + ((to - from) * run[i]) / total);
        look.push((run[i - 1] / total) * n, (run[i] / total) * n, n ? 1 : 0, alpha);
      }
    }
    const g = lineGeometry(new Float32Array(pairs));
    g.setAttribute('aTime', new THREE.InstancedBufferAttribute(new Float32Array(time), 2));
    g.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(look), 4));
    this.u = { uRes: lineResolution, uWidth: { value: width }, uDraw: { value: 0 }, uOpacity: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `${LINE_VERTEX}
        attribute vec2 aTime; attribute vec4 aLook; varying float vDash; varying vec2 vLook;
        void main(){ gl_Position = lineClip(aStart, aEnd); vId = 0.0; vAlong = mix(aTime.x, aTime.y, position.x); vDash = mix(aLook.x, aLook.y, position.x); vLook = aLook.zw; }`,
      fragmentShader: `${LINE_COVERAGE}
        uniform float uDraw, uOpacity; varying float vDash; varying vec2 vLook;
        void main(){
          if (vAlong > uDraw) discard;
          float a = coverage() * uOpacity * vLook.y;
          if (vLook.x > 0.5) a *= smoothstep(0.62, 0.54, fract(vDash));
          if (a < 0.004) discard;
          gl_FragColor = vec4(vec3(0.98), a);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }
  set(draw: number, opacity: number) {
    this.u.uDraw.value = draw; this.u.uOpacity.value = opacity;
    this.mesh.visible = draw > 0.0005 && opacity > 0.003;
  }
}

/** One simple rocket, no real one. `x`,`y` is the middle of its base, `tilt` leans it to the right. */
export function rocketStrokes(x: number, y: number, h: number, o: { tilt?: number; legs?: boolean; from?: number; to?: number; dash?: number; alpha?: number } = {}): Stroke[] {
  const { tilt = 0, legs = false, from = 0, to = 1, dash = 0, alpha = 1 } = o, c = Math.cos(tilt), s = Math.sin(tilt);
  const at = ([a, b]: Pt): Pt => [x + (a * c + b * s) * h, y + (b * c - a * s) * h];
  const w = 0.085, side: Pt[] = [];
  for (let i = 0; i <= 16; i++) { const k = i / 16; side.push([w * Math.sqrt(Math.max(0, 1 - Math.pow(k, 1.7))), 0.7 + 0.3 * k]); }
  const both = (p: Pt[]): Pt[][] => [p, p.map(([a, b]): Pt => [-a, b])];
  const parts: Pt[][] = [
    [[-w, 0.14], [w, 0.14], ...side, ...[...side].reverse().map(([a, b]): Pt => [-a, b]), [-w, 0.14]],
    [[-0.042, 0.14], [-0.068, 0.05], [0.068, 0.05], [0.042, 0.14]],
    [[-w, 0.7], [w, 0.7]], [[-w, 0.45], [w, 0.45]], [[-w, 0.41], [w, 0.41]],
    ...(legs
      ? [...both([[w, 0.2], [0.21, 0]]), ...both([[w, 0.38], [0.165, 0.075]]), ...both([[0.165, 0], [0.255, 0]])]
      : both([[w, 0.36], [0.185, 0.17], [0.185, 0.07], [w, 0.14]])),
  ];
  return parts.map((p, i) => ({ pts: p.map(at), from: i ? from + (to - from) * 0.45 : from, to, dash: dash && i < 1 ? dash : dash ? dash * 0.8 : 0, alpha }));
}
