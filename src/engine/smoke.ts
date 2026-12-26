import * as THREE from 'three';
import { UNREFLECTED } from './wet';

/** Four lit puffs baked once into a texture: rg = surface direction, b = thickness. */
let atlas: THREE.Texture | null = null;
export function bakeSmoke(renderer: THREE.WebGLRenderer) {
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
      float density(vec2 p, float seed){
        float r = length(p);
        float w = fbm(vec3(p*1.6, seed));
        float d = fbm(vec3(p*2.6 + w*1.3, seed*3.1));
        return smoothstep(.0, .75, (1. - r*1.12) + (d-.5)*1.15) * smoothstep(1., .72, r);
      }
      void main(){
        vec2 cell = floor(vUv*2.); vec2 p = fract(vUv*2.)*2.-1.;
        float seed = cell.x*5.3 + cell.y*11.7 + 2.;
        float e = .035;
        float d = density(p, seed);
        vec2 g = vec2(density(p-vec2(e,0.),seed)-density(p+vec2(e,0.),seed), density(p-vec2(0.,e),seed)-density(p+vec2(0.,e),seed));
        g = g*1.9 + p*.35*d;
        gl_FragColor = vec4(clamp(g*.5+.5, 0., 1.), d, 1.);
      }`,
  });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  renderer.setRenderTarget(rt);
  renderer.render(scene, new THREE.Camera());
  renderer.setRenderTarget(null);
  mat.dispose();
  atlas = rt.texture;
}

export interface Puff { x: number; y: number; z: number; size: number; alpha: number; spin: number }

/**
 * A field of puffs. `place` gives each puff's state for the current scroll
 * position, so smoke scrubs forwards and backwards exactly.
 */
export class Smoke {
  readonly mesh: THREE.Mesh;
  readonly u: Record<string, THREE.IUniform>;
  private a: THREE.InstancedBufferAttribute;
  private b: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry;
  private puff: Puff = { x: 0, y: 0, z: 0, size: 1, alpha: 0, spin: 0 };
  density = 1;

  constructor(readonly count: number, private place: (i: number, t: number, p: Puff) => void) {
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    const q = new THREE.PlaneGeometry(2, 2);
    g.index = q.index;
    g.setAttribute('position', q.getAttribute('position'));
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    g.setAttribute('aPos', this.a);
    g.setAttribute('aLook', this.b);
    this.u = {
      uAtlas: { value: atlas },
      uKeyDir: { value: new THREE.Vector3(-0.7, 0.55, 0.45) },
      uKey: { value: new THREE.Color(0.30, 0.34, 0.40) },
      uFill: { value: new THREE.Color(0.018, 0.022, 0.03) },
      uFire: { value: new THREE.Vector3() },
      uFireColor: { value: new THREE.Color(0x7cc4ff) },
      uFirePower: { value: 0 },
      uFireRange: { value: 40 },
      uFade: { value: 1 },
      uFloor: { value: -1e6 },
    };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 aPos; attribute vec3 aLook;
        varying vec2 vUv; varying vec3 vW; varying float vA; varying vec2 vRot; varying vec3 vR, vU;
        void main(){
          float s = sin(aLook.y), c = cos(aLook.y); vRot = vec2(s, c);
          vec2 p = position.xy;
          vec2 q = mat2(c, s, -s, c) * p;
          vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 w = (modelMatrix * vec4(aPos.xyz, 1.)).xyz + (vR * q.x + vU * q.y) * aPos.w;
          vW = w; vA = aLook.x;
          float cell = aLook.z;
          vUv = (p * .5 + .5 + vec2(mod(cell, 2.), floor(cell / 2.))) * .5;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform vec3 uKeyDir, uKey, uFill, uFire, uFireColor; uniform float uFirePower, uFireRange, uFade, uFloor;
        varying vec2 vUv; varying vec3 vW; varying float vA; varying vec2 vRot; varying vec3 vR, vU;
        void main(){
          vec4 t = texture2D(uAtlas, vUv);
          float a = t.b * vA * uFade * smoothstep(uFloor - 0.5, uFloor + 7.0, vW.y);
          if (a < .003) discard;
          vec2 g = t.rg * 2. - 1.;
          g = mat2(vRot.y, vRot.x, -vRot.x, vRot.y) * g;
          vec3 F = cross(vR, vU);
          vec3 n = normalize(vR * g.x + vU * g.y + F * .55);
          float k = max(dot(n, normalize(uKeyDir)) * .75 + .25, 0.);
          vec3 fl = uFire - vW; float d = length(fl);
          float fw = max(dot(n, fl / max(d, .01)) * .6 + .4, 0.) / (1. + pow(d / uFireRange, 2.) * 6.);
          vec3 c = uFill + uKey * k * (.35 + .65 * t.b) + uFireColor * fw * uFirePower;
          gl_FragColor = vec4(c * uFade, a);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.layers.set(UNREFLECTED);
  }

  update(t: number) {
    const n = Math.round(this.count * this.density);
    const A = this.a.array as Float32Array, B = this.b.array as Float32Array;
    let live = 0;
    for (let i = 0; i < n; i++) {
      const p = this.puff;
      p.alpha = 0;
      this.place(i, t, p);
      if (p.alpha < 0.004) continue;
      A.set([p.x, p.y, p.z, p.size], live * 4);
      B.set([p.alpha, p.spin, i % 4], live * 3);
      live++;
    }
    this.geo.instanceCount = live;
    this.a.needsUpdate = this.b.needsUpdate = true;
    this.mesh.visible = live > 0;
  }
}
