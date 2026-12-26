import * as THREE from 'three';
import { clamp } from './math';
import { Glow } from './plume';
import { LINE_COVERAGE, LINE_VERTEX, lineGeometry, lineResolution } from './lines';

/**
 * The thread: one line that runs through the whole film. It is the exhaust
 * trail, then a chapter's drawing, then a rocket's centre line, then a flight
 * path. White while things are leaving, orange only when something comes home.
 */
const N = 320;
export type Shape = (u: number, out: THREE.Vector3) => void;

export const ACCENT = 0xff6a1f;

export interface ThreadState {
  from: Shape;
  to?: Shape;
  mix?: number;
  a?: number;
  b?: number;
  opacity?: number;
  /** 0 = white, 1 = accent. */
  accent?: number;
  /** From this point on the line is always accent-coloured: the way home. */
  homeAt?: number;
  /** Dashes along the whole line; 0 = solid. */
  dash?: number;
  /** From this point on the line breaks into ever shorter dashes. */
  fray?: number;
  /** Share of each dash that is drawn; above 1 the line is solid. */
  duty?: number;
  tip?: number;
  tipSize?: number;
  width?: number;
}

export class Thread {
  readonly group = new THREE.Group();
  private data = new Float32Array(N * 6);
  private pts = Array.from({ length: N + 1 }, () => new THREE.Vector3());
  private u: Record<string, THREE.IUniform>;
  private line: THREE.Mesh;
  private tip = new Glow(0xffffff);
  private q = new THREE.Vector3();
  private white = new THREE.Color(1.05, 1.05, 1.05);
  private accent = new THREE.Color(ACCENT).multiplyScalar(1.45);

  constructor() {
    this.u = {
      uRes: lineResolution, uWidth: { value: 1.6 }, uA: { value: 0 }, uB: { value: 1 },
      uColor: { value: new THREE.Color() }, uOpacity: { value: 1 }, uDash: { value: 0 }, uFray: { value: 1 }, uDuty: { value: 0.6 }, uHome: { value: 1 }, uHomeColor: { value: this.accent },
    };
    this.line = new THREE.Mesh(lineGeometry(this.data), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `${LINE_VERTEX}
        void main(){ gl_Position = lineClip(aStart, aEnd); vAlong = (float(gl_InstanceID) + position.x) / ${N}.0; vId = 0.0; }`,
      fragmentShader: `${LINE_COVERAGE}
        uniform float uA, uB, uOpacity, uDash, uFray, uDuty, uHome; uniform vec3 uColor, uHomeColor;
        void main(){
          if (vAlong < uA || vAlong > uB) discard;
          float d = uDash > 0.0 ? smoothstep(uDuty + 0.02, uDuty - 0.04, fract(vAlong * uDash)) : 1.0;
          if (uFray < 1.0 && vAlong > uFray) {
            float k = (vAlong - uFray) / (1.0 - uFray);
            float duty = mix(0.96, 0.04, pow(k, 0.7));
            d *= smoothstep(duty + 0.03, duty - 0.03, fract((vAlong - uFray) * 74.0)) * (1.0 - k * k);
          }
          float a = coverage() * uOpacity * d;
          if (a < 0.004) discard;
          gl_FragColor = vec4(uHome < 1.0 ? mix(uColor, uHomeColor, smoothstep(uHome - 0.012, uHome + 0.012, vAlong)) : uColor, a);
        }`,
    }));
    this.line.frustumCulled = false;
    this.line.renderOrder = 3;
    this.group.add(this.line, this.tip.mesh);
  }

  set(s: ThreadState) {
    const { from, to, a = 0, b = 1, opacity = 1, accent = 0, homeAt = 1, dash = 0, fray = 1, duty = 0.6, tip = 0, tipSize = 1, width = 1.6 } = s;
    const m = clamp(s.mix ?? 0);
    this.group.visible = opacity > 0.003 || tip > 0.003;
    if (!this.group.visible) return;
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = this.pts[i];
      from(u, p);
      if (to && m > 0) { to(u, this.q); p.lerp(this.q, m); }
    }
    for (let i = 0; i < N; i++) {
      this.pts[i].toArray(this.data, i * 6);
      this.pts[i + 1].toArray(this.data, i * 6 + 3);
    }
    (this.line.geometry.getAttribute('aStart') as THREE.InterleavedBufferAttribute).data.needsUpdate = true;
    this.u.uA.value = a; this.u.uB.value = b; this.u.uDash.value = dash; this.u.uFray.value = fray; this.u.uDuty.value = duty; this.u.uHome.value = homeAt;
    this.u.uOpacity.value = opacity; this.u.uWidth.value = width;
    (this.u.uColor.value as THREE.Color).copy(this.white).lerp(this.accent, accent);
    const f = clamp(b) * N, i = Math.min(N - 1, Math.floor(f));
    this.tip.mesh.position.copy(this.pts[i]).lerp(this.pts[i + 1], f - i);
    this.tip.set(tip, tipSize, 3.2);
  }

  /** Position along the most recent shape. */
  point(u: number, out: THREE.Vector3) {
    const f = clamp(u) * N, i = Math.min(N - 1, Math.floor(f));
    return out.copy(this.pts[i]).lerp(this.pts[i + 1], f - i);
  }
}
