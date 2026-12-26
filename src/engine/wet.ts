import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

/** Things on this layer are too small or too soft to miss in a reflection, so it leaves them out. */
export const UNREFLECTED = 1;

/** Damp concrete: a broken, blurred reflection laid over a pool of light. Draws the scene twice, so use it sparingly. */
export class Wet {
  readonly mesh: Reflector;
  /** Off on slow machines. */
  on = true;
  private u: Record<string, THREE.IUniform>;
  constructor(x: number, y: number, radius: number, private strength = 1) {
    this.mesh = new Reflector(new THREE.PlaneGeometry(radius * 4, radius * 4), {
      textureWidth: 960, textureHeight: 540, multisample: 0,
      shader: {
        name: 'Wet',
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uPower: { value: 0 }, uRadius: { value: radius } },
        vertexShader: `uniform mat4 textureMatrix; varying vec4 vT; varying vec3 vW; varying vec2 vQ;
          void main(){ vT = textureMatrix * vec4(position, 1.); vQ = position.xy; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D tDiffuse; uniform float uPower, uRadius; varying vec4 vT; varying vec3 vW; varying vec2 vQ;
          float h(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 45758.5453); }
          float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          void main(){
            vec2 uv = vT.xy / vT.w;
            float damp = smoothstep(.3, .72, n(vW.xz * .11) * .65 + n(vW.xz * .31) * .35);
            vec2 rough = (vec2(n(vW.xz * 1.7), n(vW.xz * 1.7 + 31.)) - .5) * .006;
            float spread = mix(.014, .005, damp);
            vec3 c = vec3(0.);
            for (int i = -4; i <= 4; i++) {
              float k = float(i) / 4.;
              c += min(texture2D(tDiffuse, uv + rough + vec2(k * spread * .3 * (mod(float(i), 2.) * 2. - 1.), k * spread)).rgb, vec3(4.));
            }
            c /= 9.;
            vec3 v = normalize(cameraPosition - vW);
            float glance = .25 + .75 * pow(1. - abs(v.y), 3.);
            float edge = exp(-dot(vQ, vQ) / (uRadius * uRadius) * 1.6);
            gl_FragColor = vec4(c * (.25 + .75 * damp) * glance * edge * uPower, 1.);
          }`,
      },
    });
    const camera = this.mesh.getReflectionCamera;
    this.mesh.getReflectionCamera = function (c) { const r = camera.call(this, c); r.layers.set(0); return r; };
    const m = this.mesh.material as THREE.ShaderMaterial;
    m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending;
    this.u = m.uniforms;
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(x, y + 0.03, 0);
    this.mesh.visible = false;
  }
  set(power: number) {
    this.u.uPower.value = power * this.strength;
    this.mesh.visible = this.on && power > 0.002;
  }
}
