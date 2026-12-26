import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { flash } from './fire';
import { lineResolution } from './lines';
import { studioEnvironment } from './studio';
import { UNREFLECTED } from './wet';

/** Quality steps, best first. The monitor only ever steps down. */
export const TIERS = [
  { name: 'high', dpr: 1.5, samples: 4, bloom: 0.5, shadow: 2048, smoke: 1 },
  { name: 'medium', dpr: 1, samples: 4, bloom: 0.25, shadow: 1024, smoke: 0.7 },
  { name: 'low', dpr: 0.85, samples: 2, bloom: 0.22, shadow: 0, smoke: 0.45 },
  { name: 'lowest', dpr: 0.66, samples: 0, bloom: 0.2, shadow: 0, smoke: 0.3 },
] as const;

const Finish = {
  uniforms: { tDiffuse: { value: null }, uExposure: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uExposure; varying vec2 vUv;
    vec3 aces(vec3 x){
      const mat3 A = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
      const mat3 B = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
      x = A * x;
      x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081);
      return clamp(B * x, 0.0, 1.0);
    }
    void main(){
      vec3 c = aces(max(texture2D(tDiffuse, vUv).rgb, 0.0) * uExposure);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c));
      // Fixed-pattern dither: hides banding in dark gradients, never moves.
      float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      c += (n - 0.5) / 255.0 * step(0.002, max(c.r, max(c.g, c.b)));
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(28, 16 / 9, 1, 4000);
  readonly key = new THREE.DirectionalLight(0xffffff, 2.2);
  tier = 0;
  width = 1;
  height = 1;
  onTier: (smoke: number) => void = () => {};
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private finish!: ShaderPass;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.environment = studioEnvironment(this.renderer);
    this.scene.environmentIntensity = 1;
    this.camera.layers.enable(UNREFLECTED);
    this.key.castShadow = true;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.06;
    this.scene.add(this.key, this.key.target);
    this.build();
  }

  private build() {
    const t = TIERS[this.tier];
    this.composer?.dispose();
    this.bloom?.dispose();
    const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: t.samples });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.24, 0.5, 1.35);
    this.composer.addPass(this.bloom);
    this.composer.addPass((this.finish = new ShaderPass(Finish)));
    this.key.castShadow = t.shadow > 0;
    if (t.shadow) {
      this.key.shadow.mapSize.set(t.shadow, t.shadow);
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
    }
  }

  setTier(tier: number) {
    if (tier === this.tier || tier >= TIERS.length) return;
    this.tier = tier;
    this.build();
    this.resize(this.width, this.height);
    this.onTier(TIERS[tier].smoke);
  }

  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    const t = TIERS[this.tier];
    // Never shade more than ~4.2 million pixels, whatever the display.
    const cap = Math.sqrt(4.2e6 / (w * h));
    const dpr = Math.min(window.devicePixelRatio || 1, t.dpr, Math.max(0.6, cap)) * (t.dpr < 1 ? 1 : 1);
    const ratio = t.dpr < 1 ? Math.min(t.dpr, cap) : dpr;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
    this.bloom.setSize(w * ratio * t.bloom * 2, h * ratio * t.bloom * 2);
    lineResolution.value.set(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Point the key light (and its shadow box) at whatever is on stage. */
  light(target: THREE.Vector3, dir: THREE.Vector3, intensity: number, radius: number) {
    this.key.target.position.copy(target);
    this.key.position.copy(dir).normalize().multiplyScalar(radius * 3).add(target);
    this.key.intensity = intensity;
    const c = this.key.shadow.camera;
    if (c.right !== radius) {
      c.left = c.bottom = -radius;
      c.right = c.top = radius;
      c.near = radius * 0.5;
      c.far = radius * 6;
      c.updateProjectionMatrix();
    }
  }

  render() {
    this.finish.uniforms.uExposure.value = 1 + 0.5 * flash.value;
    this.composer.render();
  }
}

/** Watches real frame times while the film is moving and steps quality down if needed. */
export class QualityMonitor {
  private samples: number[] = [];
  private last = 0;
  private skip = 20;
  enabled = true;
  fps = 0;

  constructor(private stage: Stage) {}

  frame(now: number, moving: boolean) {
    const dt = now - this.last;
    this.last = now;
    if (!moving || dt > 250) {
      this.skip = Math.max(this.skip, 3);
      return;
    }
    if (this.skip-- > 0) return;
    this.samples.push(dt);
    if (this.samples.length < 40) return;
    const mid = [...this.samples].sort((a, b) => a - b)[20];
    this.fps = 1000 / mid;
    this.samples.length = 0;
    if (this.enabled && mid > 20.5) {
      this.stage.setTier(this.stage.tier + 1);
      this.skip = 20;
    }
  }
}
