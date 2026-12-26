import * as THREE from 'three';
import { FIRE, fire } from './fire';

/**
 * Pools of light. The world is black; ground only exists where a lamp or an
 * engine happens to reach it.
 */
const FLAT = (() => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; })();

const NOISE = /* glsl */ `
  float gh(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 45758.5453); }
  float gn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }
  float gf(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*gn(p); p=p*2.1+3.7; a*=.5; } return s; }
`;

/** Concrete with a soft circle of light, optional runway paint, and real shadows. */
export class Pool {
  readonly mesh: THREE.Mesh;
  readonly u = {
    uCentre: { value: new THREE.Vector2() },
    uRadius: { value: 60 },
    uLight: { value: 1 },
    uHeading: { value: new THREE.Vector2(0, 1) },
    uPaint: { value: 0 },
    uPaintFar: { value: 500 },
  };
  constructor(size: number) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x8b8e93, roughness: 0.62, metalness: 0, envMapIntensity: 0.05 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, fire);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvGw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vGw; uniform vec2 uCentre, uHeading; uniform float uRadius, uLight, uPaint, uPaintFar;
        ${FIRE}
        ${NOISE}`)
        .replace('#include <opaque_fragment>', /* glsl */ `#include <opaque_fragment>
          {
            vec2 q = vGw.xz - uCentre;
            float r = length(q);
            float pool = exp(-pow(r / uRadius, 2.0) * 2.2);
            float grit = 0.72 + 0.5 * gf(vGw.xz * 0.35) + 0.12 * (gn(vGw.xz * 6.0) - 0.5);
            vec3 c = gl_FragColor.rgb * pool * grit * uLight;
            c += fireAt(vGw, vec3(0.0, 1.0, 0.0), 0.0) * grit * 0.55;
            if (uPaint > 0.0) {
              vec2 h = normalize(uHeading);
              float along = dot(q, h), across = dot(q, vec2(-h.y, h.x));
              float aw = fwidth(across), lw = fwidth(along);
              float fade = exp(-pow(along / uPaintFar, 2.0) * 3.0);
              float side = 1.0 - smoothstep(0.35, 0.35 + aw * 1.2, abs(abs(across) - 28.0));
              float dash = smoothstep(0.58, 0.58 - lw / 40.0, abs(fract(along / 40.0) - 0.5) * 2.0);
              float mid = (1.0 - smoothstep(0.32, 0.32 + aw * 1.2, abs(across))) * dash;
              float wear = 0.65 + 0.35 * gn(vGw.xz * 2.3);
              float cover = clamp(0.7 / max(aw, 0.7), 0.0, 1.0);
              c += vec3(0.62) * max(side, mid) * fade * wear * uPaint * cover * (0.35 + pool);
            }
            gl_FragColor.rgb = c;
          }`);
    };
    this.mesh = new THREE.Mesh(FLAT, mat);
    this.mesh.scale.set(size, 1, size);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = -1;
  }
}

/** Night sea: black water that only shows where the lamp glints off the swell. */
export class Sea {
  readonly mesh: THREE.Mesh;
  readonly u = {
    uCentre: { value: new THREE.Vector2() },
    uRadius: { value: 130 },
    uLight: { value: 0 },
    uPhase: { value: 0 },
    uSplash: { value: new THREE.Vector3(0, 0, 0) },
    uRing: { value: 0 },
    uFire: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  constructor(size: number) {
    this.mesh = new THREE.Mesh(FLAT, new THREE.ShaderMaterial({
      uniforms: { ...this.u, ...fire },
      vertexShader: `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW; uniform vec2 uCentre; uniform vec3 uSplash; uniform vec4 uFire; uniform float uRadius, uLight, uPhase, uRing;
        ${FIRE}
        ${NOISE}
        float swell(vec2 p){
          float w = gf(p * .055 + vec2(uPhase * .5, uPhase * .3)) * 5. + gf(p * .22 - vec2(uPhase * .8, 0.)) * 1.3 + gn(p * .9 + uPhase * 2.) * .22;
          float r = length(p - uSplash.xy);
          float edge = uRing * 62.;
          w += uRing > 0. ? sin((r - edge) * .55) * exp(-pow((r - edge) / 13., 2.)) * 2.4 * (1. - uRing) : 0.;
          return w;
        }
        void main(){
          vec2 p = vW.xz; float e = .7;
          float h = swell(p);
          vec3 n = normalize(vec3(h - swell(p + vec2(e, 0.)), e * 2.1, h - swell(p + vec2(0., e))));
          vec3 v = normalize(cameraPosition - vW);
          vec3 l = normalize(vec3(-.62, .5, -.6));
          float spec = pow(max(dot(n, normalize(l + v)), 0.), 90.) * 1.6 + pow(max(dot(n, normalize(l + v)), 0.), 14.) * .05;
          float fres = pow(1. - max(dot(n, v), 0.), 4.);
          vec2 q = p - uCentre;
          float pool = exp(-dot(q, q) / (uRadius * uRadius) * 1.6);
          vec3 c = (vec3(.7, .86, 1.05) * spec * 2.2 + vec3(.016, .028, .044) * (.6 + fres * 3.5)) * pool;
          float r = length(p - uSplash.xy);
          float foam = smoothstep(.42, .8, gf(p * .55) + .25 * gn(p * 2.4)) * exp(-pow(r / (7. + 26. * uRing), 2.)) * uSplash.z;
          c += vec3(.42, .47, .52) * foam;
          vec3 fd = vec3(uFire.x, uFire.y, uFire.z) - vW;
          c += vec3(1., .42, .12) * uFire.w * pow(max(dot(n, normalize(normalize(fd) + v)), 0.), 30.) * .9 * exp(-length(fd.xz) / 90.);
          // Engines overhead leave a long broken streak on the water.
          for (int i = 0; i < 6; i++) {
            if (uFires[i].w <= 0.) continue;
            vec3 to = uFires[i].xyz - vW;
            c += uFireTints[i] * pow(max(dot(n, normalize(normalize(to) + v)), 0.), 40.) * .9 / (1. + dot(to, to) / (uFires[i].w * uFires[i].w * 9.));
          }
          gl_FragColor = vec4(c * uLight, 1.);
        }`,
    }));
    this.mesh.scale.set(size, 1, size);
    this.mesh.renderOrder = -1;
  }
}
