import * as THREE from 'three';

/**
 * Light from the engines. Every flame reports itself once a frame, and rockets,
 * towers, ships, ground and sea all read the same short list.
 */
const MAX = 6;
export const fire = {
  /** Middle of each flame in the world, and how far its light carries. No reach = unused. */
  uFires: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
  uFireTints: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) },
};
/** 0..1: how hard ignition is flaring the exposure in this frame. */
export const flash = { value: 0 };

export const FIRE = /* glsl */ `
  uniform vec4 uFires[${MAX}]; uniform vec3 uFireTints[${MAX}];
  // wrap: how far light creeps round to faces turned away. A flame is wide, not a point.
  vec3 fireAt(vec3 p, vec3 n, float wrap){
    vec3 s = vec3(0.);
    for (int i = 0; i < ${MAX}; i++) {
      float r = uFires[i].w;
      if (r <= 0.) continue;
      vec3 l = uFires[i].xyz - p; float d = length(l);
      s += uFireTints[i] * max(dot(n, l / max(d, .01)) * (1. - wrap) + wrap, 0.) / (1. + d * d / (r * r));
    }
    return s;
  }
`;

export interface Flame { at: THREE.Vector3; reach: number; power: number; tint: THREE.Color }

/** Fill the list. Flames of one colour that sit side by side count as one, so four small jets are not four suns. */
export function setFires(flames: Flame[]) {
  const groups: { at: THREE.Vector3; reach: number; power: number; sum: number; tint: THREE.Color }[] = [];
  for (const f of flames) {
    const g = groups.find((o) => o.tint.equals(f.tint) && o.at.distanceTo(f.at) < Math.min(o.reach, f.reach));
    if (!g) { groups.push({ at: f.at.clone(), reach: f.reach, power: f.power, sum: f.power, tint: f.tint }); continue; }
    g.sum += f.power;
    g.at.lerp(f.at, f.power / g.sum);
    g.power = Math.max(g.power, f.power);
    g.reach = Math.max(g.reach, f.reach);
  }
  groups.sort((a, b) => b.power * b.reach - a.power * a.reach);
  for (let i = 0; i < MAX; i++) {
    const g = groups[i];
    if (!g) { fire.uFires.value[i].w = 0; continue; }
    fire.uFires.value[i].set(g.at.x, g.at.y, g.at.z, g.reach);
    fire.uFireTints.value[i].set(g.tint.r, g.tint.g, g.tint.b).multiplyScalar(g.power);
  }
}

/** Shader edits for a standard material. `fireGlow` is then ready to add to its colour. */
export const FIRE_VERTEX = /* glsl */ `
  { vec4 fw = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      fw = instanceMatrix * fw;
    #endif
    vFireW = (modelMatrix * fw).xyz; }`;
export const FIRE_GLOW = /* glsl */ `
  vec3 fireN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 fireGlow = 2.4 * fireAt(vFireW, fireN, 0.4) * (diffuseColor.rgb + 0.22 * pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0));`;

/** Towers, ships and other plain metal. Rockets get the same lines in blueprint.ts. */
export function fireLit<T extends THREE.Material>(mat: T): T {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, fire);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFireW;')
      .replace('#include <project_vertex>', `#include <project_vertex>\n${FIRE_VERTEX}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFireW;\n${FIRE}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n{ ${FIRE_GLOW} gl_FragColor.rgb += fireGlow; }`);
  };
  mat.customProgramCacheKey = () => 'firelit';
  return mat;
}
