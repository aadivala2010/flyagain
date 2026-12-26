import * as THREE from 'three';
import { FIRE, FIRE_GLOW, FIRE_VERTEX, fire } from './fire';
import { UNREFLECTED } from './wet';
import { LINE_COVERAGE, LINE_VERTEX, lineGeometry, lineResolution } from './lines';

/**
 * Blueprint: draws a model as white technical lines, then sweeps real metal up
 * through it. Two fronts travel along the model's own up axis:
 *   draw  0..1  the lines appear
 *   fill  0..1  the lines become the finished surface
 */

interface Shared {
  uRootInv: { value: THREE.Matrix4 };
  uRange: { value: THREE.Vector2 };
  uDraw: { value: number };
  uFill: { value: number };
  uInk: { value: number };
  uGhost: { value: number };
}

export interface Part {
  object: THREE.Object3D;
  /** 1 = fully lit, 0 = gone to black. */
  fade: { value: number };
}

const AXIAL_VERTEX = /* glsl */ `
  uniform mat4 uRootInv;
  uniform vec2 uRange;
`;

export class Blueprint {
  readonly shared: Shared;
  private parts: Part[] = [];
  private inks: THREE.Mesh[] = [];
  private inv = new THREE.Matrix4();

  constructor(readonly root: THREE.Object3D, min: number, max: number) {
    this.shared = {
      uRootInv: { value: this.inv },
      uRange: { value: new THREE.Vector2(min, max) },
      uDraw: { value: 0 },
      uFill: { value: 0 },
      uInk: { value: 1 },
      uGhost: { value: 0 },
    };
  }

  /** `ink` is extra line work (seams, rings) in the object's own space. */
  add(object: THREE.Object3D, opts: { edge?: number; ink?: number[]; width?: number; skipEdges?: (m: THREE.Mesh) => boolean } = {}): Part {
    const part: Part = { object, fade: { value: 1 } };
    object.updateWorldMatrix(true, true);
    const toObject = new THREE.Matrix4().copy(object.matrixWorld).invert();
    const pairs: number[] = opts.ink ? [...opts.ink] : [];
    const cache = new Map<THREE.Material, THREE.Material>();
    const v = new THREE.Vector3();
    const m = new THREE.Matrix4();

    object.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const src = mesh.material as THREE.MeshStandardMaterial;
      if (!cache.has(src)) cache.set(src, this.patch(src.clone() as THREE.MeshStandardMaterial, part));
      mesh.material = cache.get(src)!;
      if (src.name.startsWith('quiet')) mesh.layers.set(UNREFLECTED);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (opts.skipEdges?.(mesh)) return;
      const edges = new THREE.EdgesGeometry(mesh.geometry, opts.edge ?? 28);
      const pos = edges.getAttribute('position');
      const inst = mesh as unknown as THREE.InstancedMesh;
      const copies = inst.isInstancedMesh ? inst.count : 1;
      for (let c = 0; c < copies; c++) {
        m.multiplyMatrices(toObject, mesh.matrixWorld);
        if (inst.isInstancedMesh) {
          const im = new THREE.Matrix4();
          inst.getMatrixAt(c, im);
          m.multiply(im);
        }
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(m);
          pairs.push(v.x, v.y, v.z);
        }
      }
      edges.dispose();
    });

    const lines = new THREE.Mesh(lineGeometry(new Float32Array(pairs)), this.inkMaterial(part, opts.width ?? 1.15));
    lines.frustumCulled = false;
    lines.renderOrder = 2;
    object.add(lines);
    this.inks.push(lines);
    this.parts.push(part);
    return part;
  }

  set(draw: number, fill: number, ink = 1) {
    this.shared.uDraw.value = draw;
    this.shared.uFill.value = fill;
    this.shared.uInk.value = ink;
    this.root.visible = draw > 0.001 && ink > 0.001;
    for (const p of this.parts) p.object.visible = true;
    // Once the metal covers them the lines cost time and show nothing.
    for (const l of this.inks) l.visible = fill < 1;
  }

  /** Call once per rendered frame, after the root has moved. */
  sync() {
    for (const p of this.parts) if (p.fade.value <= 0.002) p.object.visible = false;
    this.root.updateWorldMatrix(true, false);
    this.inv.copy(this.root.matrixWorld).invert();
  }

  private patch(mat: THREE.MeshStandardMaterial, part: Part) {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = 1;
    mat.polygonOffsetUnits = 1;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared, fire, { uFade: part.fade });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${AXIAL_VERTEX}\nvarying float vAx; varying vec3 vRp; varying vec3 vFireW;`)
        .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
          vec4 axp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            axp = instanceMatrix * axp;
          #endif
          axp = uRootInv * modelMatrix * axp;
          vRp = axp.xyz;
          vAx = (axp.y - uRange.x) / (uRange.y - uRange.x);
          ${FIRE_VERTEX}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', /* glsl */ `#include <common>
          varying float vAx; varying vec3 vRp; varying vec3 vFireW;
          ${FIRE}
          uniform float uDraw, uFill, uInk, uFade, uGhost;`)
        .replace('#include <opaque_fragment>', /* glsl */ `#include <opaque_fragment>
          {
            float drawn = uDraw >= 1.0 ? 1.0 : step(vAx, uDraw * 1.04 - 0.02);
            if (drawn < 0.5) discard;
            float wob = (sin(vRp.x * 2.3 + vRp.z * 3.1) + sin(vRp.z * 5.7 - vRp.x * 4.3)) * 0.0012;
            float front = uFill * 1.12 - 0.06;
            float f = uFill >= 1.0 ? 1.0 : (uFill <= 0.0 ? 0.0 : 1.0 - smoothstep(front - 0.05, front, vAx + wob));
            float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
            float rim = ndv / max(fwidth(ndv), 1e-5);
            float sil = 1.0 - smoothstep(1.6, 3.2, rim);
            vec3 ink = vec3(sil * 1.1 * uInk);
            float scan = (uFill > 0.0 && uFill < 1.0) ? exp(-abs(vAx + wob - front) * 160.0) : 0.0;
            ${FIRE_GLOW}
            vec3 lit = (gl_FragColor.rgb + fireGlow) * (1.0 - uGhost);
            gl_FragColor.rgb = (mix(ink, lit, f) + vec3(0.75, 0.88, 1.0) * scan * 1.0) * uFade;
          }`);
    };
    mat.customProgramCacheKey = () => 'blueprint';
    return mat;
  }

  private inkMaterial(part: Part, width: number) {
    return new THREE.ShaderMaterial({
      uniforms: { ...this.shared, uFade: part.fade, uRes: lineResolution, uWidth: { value: width } },
      vertexShader: /* glsl */ `
        ${LINE_VERTEX}
        ${AXIAL_VERTEX}
        varying float vAx;
        void main() {
          gl_Position = lineClip(aStart, aEnd);
          vec4 p = uRootInv * modelMatrix * vec4(position.x < 0.5 ? aStart : aEnd, 1.0);
          vAx = (p.y - uRange.x) / (uRange.y - uRange.x);
          vId = fract(sin(dot(aStart.xz + aEnd.yx, vec2(12.9898, 78.233))) * 43758.5453);
          vAlong = position.x;
        }`,
      fragmentShader: /* glsl */ `
        ${LINE_COVERAGE}
        uniform float uDraw, uFill, uInk, uFade;
        varying float vAx;
        void main() {
          float jitter = vId * 0.22;
          if (uDraw < 1.0 && vAx + jitter > uDraw * 1.26 - 0.02) discard;
          float front = uFill * 1.12 - 0.06;
          float f = uFill >= 1.0 ? 1.0 : (uFill <= 0.0 ? 0.0 : 1.0 - smoothstep(front - 0.02, front + 0.01, vAx));
          float a = coverage() * (1.0 - f) * uInk;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vec3(0.95) * uFade, a);
        }`,
      transparent: true,
      depthWrite: false,
    });
  }
}
