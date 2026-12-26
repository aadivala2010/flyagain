import * as THREE from 'three';
import { setFires, type Flame } from './fire';

/** Engine exhaust. An axis-aligned sheet that always faces the camera. */

export type Fuel = 'methane' | 'kerosene' | 'hydrogen' | 'solid' | 'reentry';
const FUEL: Record<Fuel, [number, number, number]> = {
  // hot core, body, outer glow
  methane: [0xf4fbff, 0x59b4ff, 0x1246c8],
  kerosene: [0xfff3da, 0xff9a3c, 0xc2380c],
  hydrogen: [0xeaf3ff, 0x8fb4ff, 0x3a49b8],
  solid: [0xfff6e0, 0xffb45a, 0xd9540f],
  reentry: [0xfff2dc, 0xff8a33, 0xb32a08],
};

const GEO = (() => {
  const g = new THREE.PlaneGeometry(2, 1, 1, 24);
  g.translate(0, -0.5, 0); // y runs 0..-1
  return g;
})();

const all: { p: Plume; tint: THREE.Color; radius: number; length: number }[] = [];

/** Tell everything else where the fire is. Call once a frame, after the scenes have moved. */
export function collectFires() {
  const list: Flame[] = [];
  for (const { p, tint, radius, length } of all) {
    let o: THREE.Object3D | null = p.mesh;
    while (o && o.visible) o = o.parent;
    if (o) continue; // it, or something it belongs to, is hidden
    p.mesh.updateWorldMatrix(true, false);
    const m = p.mesh.matrixWorld, axis = new THREE.Vector3().setFromMatrixColumn(m, 1), s = axis.length();
    const at = new THREE.Vector3().setFromMatrixPosition(m).addScaledVector(axis, -0.12 * length * p.u.uThrottle.value);
    list.push({ at, tint, reach: radius * s * 9, power: p.u.uPower.value });
  }
  setFires(list);
}

export class Plume {
  readonly mesh: THREE.Mesh;
  readonly u: Record<string, THREE.IUniform>;

  constructor(fuel: Fuel, radius: number, length: number, streaks = 1) {
    const [hot, mid, cool] = FUEL[fuel].map((c) => new THREE.Color(c));
    this.u = {
      uHot: { value: hot }, uMid: { value: mid }, uCool: { value: cool },
      uRadius: { value: radius }, uLength: { value: length },
      uPower: { value: 0 }, uThrottle: { value: 1 }, uPhase: { value: 0 },
      uStreaks: { value: streaks }, uSpread: { value: 1 },
      uGround: { value: -1e6 }, // height of a floor the flame splashes on, so it is never cut off flat
    };
    this.mesh = new THREE.Mesh(GEO, new THREE.ShaderMaterial({
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform float uRadius, uLength, uThrottle;
        varying vec2 vP; varying float vY;
        void main() {
          vec3 o = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec3 ax = normalize((modelMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz);
          float s = length((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 side = normalize(cross(ax, cameraPosition - o));
          float along = -position.y * 1.12 - 0.06;
          vP = vec2(position.x * 4.0, along);
          vec3 w = o + ax * along * uLength * uThrottle * s + side * position.x * 4.0 * uRadius * s;
          vY = w.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uHot, uMid, uCool;
        uniform float uPower, uPhase, uStreaks, uSpread, uGround;
        varying vec2 vP; varying float vY;
        float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
        float n2(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          float a = i.x + i.y * 57.0;
          return mix(mix(h1(a), h1(a+1.0), f.x), mix(h1(a+57.0), h1(a+58.0), f.x), f.y);
        }
        void main() {
          float y = vP.y;
          float r = 0.86 + uSpread * (0.55 * smoothstep(0.0, 0.5, y) + 0.5 * y * y);
          float wob = (n2(vec2(vP.x * 1.4, y * 7.0 - uPhase * 9.0)) - 0.5) * 0.55 * smoothstep(0.05, 0.9, y);
          float x = (vP.x + wob) / r;
          float ax = abs(x);
          float fall = pow(max(1.0 - y, 0.0), 1.35) * smoothstep(-0.05, 0.004, y);
          float streak = mix(1.0, 0.62 + 0.76 * n2(vec2(vP.x * 7.0, y * 3.2 - uPhase * 14.0)), uStreaks * smoothstep(0.0, 0.2, y));
          float core = exp(-pow(ax * 1.35, 4.0)) * pow(max(1.0 - y * 1.12, 0.0), 1.1);
          float dia = 1.0 + 0.45 * uStreaks * exp(-y * 7.0) * cos(y * 95.0) * exp(-ax * ax * 3.0);
          float body = exp(-pow(ax * 0.98, 2.6));
          float halo = exp(-ax * ax * 0.55) * 0.35 + exp(-ax * 1.1) * 0.12;
          vec3 c = uHot * core * 4.4 * dia * streak
                 + uMid * body * 2.0 * fall * streak
                 + uCool * halo * 0.75 * fall;
          c *= smoothstep(-0.05, 0.004, y) * smoothstep(4.0, 2.6, abs(vP.x));
          gl_FragColor = vec4(c * uPower * smoothstep(uGround, uGround + 6.0, vY), 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    // Re-entry is glowing air: it has its own light in the scene that uses it.
    if (fuel !== 'reentry') all.push({ p: this, tint: mid, radius, length });
  }

  set(power: number, throttle = 1, phase = 0) {
    this.u.uPower.value = power;
    this.u.uThrottle.value = throttle;
    this.u.uPhase.value = phase;
    this.mesh.visible = power > 0.002;
  }
}

/** A soft round light, used for ignition glow and the moving point on the thread. */
export class Glow {
  readonly mesh: THREE.Mesh;
  private u: Record<string, THREE.IUniform>;
  constructor(color: number) {
    this.u = { uColor: { value: new THREE.Color(color) }, uPower: { value: 0 }, uSize: { value: 1 }, uSharp: { value: 2 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uSize; varying vec2 vP; void main(){ vP = position.xy; vec4 c = modelViewMatrix * vec4(0.,0.,0.,1.); c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uPower, uSharp; varying vec2 vP; void main(){ float r = length(vP); float a = pow(max(1.0 - r, 0.0), uSharp); gl_FragColor = vec4(uColor * a * uPower, 1.0); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  set(power: number, size: number, sharp = 2) {
    this.u.uPower.value = power; this.u.uSize.value = size; this.u.uSharp.value = sharp;
    this.mesh.visible = power > 0.002;
  }
}
