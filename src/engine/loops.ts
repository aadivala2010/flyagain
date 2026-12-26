import * as THREE from 'three';
import { LINE_COVERAGE, LINE_VERTEX, lineGeometry, lineResolution } from './lines';
import { ACCENT } from './thread';

/** Many flights at once. Each loop is one flight: white going, orange coming home. */
export class Loops {
  readonly mesh: THREE.Mesh;
  private u: Record<string, THREE.IUniform>;

  constructor(readonly count: number, shape: (i: number, u: number, out: THREE.Vector3) => void, opts: { width?: number; homeAt?: number; dashFrom?: number; fade?: number; steps?: number } = {}) {
    const M = opts.steps ?? 160, data = new Float32Array(count * M * 6), p = new THREE.Vector3();
    for (let i = 0; i < count; i++) for (let j = 0; j < M; j++) for (const e of [0, 1]) {
      shape(i, (j + e) / M, p);
      p.toArray(data, (i * M + j) * 6 + e * 3);
    }
    this.u = {
      uRes: lineResolution, uWidth: { value: opts.width ?? 1.6 }, uDraw: { value: 0 }, uOpacity: { value: 1 }, uOverlap: { value: 1.6 },
      uHome: { value: opts.homeAt ?? 0.5 }, uDashFrom: { value: opts.dashFrom ?? count }, uFade: { value: opts.fade ?? 0 },
      uAccent: { value: new THREE.Color(ACCENT).multiplyScalar(1.45) },
    };
    this.mesh = new THREE.Mesh(lineGeometry(data), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `${LINE_VERTEX}
        void main(){ gl_Position = lineClip(aStart, aEnd); vId = float(gl_InstanceID / ${M}); vAlong = (float(gl_InstanceID % ${M}) + position.x) / ${M}.0; }`,
      fragmentShader: `${LINE_COVERAGE}
        uniform float uDraw, uOpacity, uOverlap, uHome, uDashFrom, uFade; uniform vec3 uAccent;
        void main(){
          float n = ${count}.0, i = floor(vId + 0.5);
          float seen = clamp((uDraw * (n - 1.0 + uOverlap) - i) / uOverlap, 0.0, 1.0);
          if (vAlong > seen || seen <= 0.0) discard;
          float a = coverage() * uOpacity * (1.0 - uFade * i / max(n - 1.0, 1.0));
          if (i >= uDashFrom - 0.5) a *= smoothstep(0.62, 0.56, fract(vAlong * (34.0 + 16.0 * i)));
          if (a < 0.004) discard;
          gl_FragColor = vec4(mix(vec3(0.95), uAccent, smoothstep(uHome - 0.012, uHome + 0.012, vAlong)), a);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }
  set(draw: number, opacity = 1, overlap = 1.6) {
    this.u.uDraw.value = draw; this.u.uOpacity.value = opacity; this.u.uOverlap.value = overlap;
    this.mesh.visible = draw > 0.0005 && opacity > 0.003;
  }
}
