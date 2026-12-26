import * as THREE from 'three';

/** Pixel-width lines, drawn as instanced quads. Used for blueprints and the thread. */

export const lineResolution = { value: new THREE.Vector2(1920, 1080) };

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, 1, 0, 1, -1, 0], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
};

/** `pairs` is a flat list: ax ay az bx by bz ... */
export function lineGeometry(pairs: Float32Array): THREE.InstancedBufferGeometry {
  const g = quad();
  const buf = new THREE.InstancedInterleavedBuffer(pairs, 6, 1);
  g.setAttribute('aStart', new THREE.InterleavedBufferAttribute(buf, 3, 0));
  g.setAttribute('aEnd', new THREE.InterleavedBufferAttribute(buf, 3, 3));
  g.instanceCount = pairs.length / 6;
  return g;
}

export const LINE_VERTEX = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aEnd;
  uniform vec2 uRes;
  uniform float uWidth;
  varying float vSide;
  varying float vHalf;
  varying float vAlong;
  varying float vId;
  vec4 lineClip(vec3 a, vec3 b) {
    vec4 va = modelViewMatrix * vec4(a, 1.0);
    vec4 vb = modelViewMatrix * vec4(b, 1.0);
    float zn = -0.2;
    if (va.z > zn && vb.z > zn) return vec4(0.0, 0.0, 2.0, 1.0);
    if (va.z > zn) va = mix(vb, va, (vb.z - zn) / (vb.z - va.z));
    if (vb.z > zn) vb = mix(va, vb, (va.z - zn) / (va.z - vb.z));
    vec4 ca = projectionMatrix * va;
    vec4 cb = projectionMatrix * vb;
    vec2 pa = ca.xy / ca.w * uRes * 0.5;
    vec2 pb = cb.xy / cb.w * uRes * 0.5;
    vec2 d = pb - pa;
    float len = max(length(d), 1e-4);
    d /= len;
    vec2 n = vec2(-d.y, d.x);
    vHalf = uWidth * 0.5 + 0.75;
    vSide = position.y * vHalf;
    vec4 c = position.x < 0.5 ? ca : cb;
    vec2 off = n * vSide + d * (position.x * 2.0 - 1.0) * 0.35;
    c.xy += off / (uRes * 0.5) * c.w;
    return c;
  }
`;

export const LINE_COVERAGE = /* glsl */ `
  varying float vSide;
  varying float vHalf;
  varying float vAlong;
  varying float vId;
  float coverage() { return 1.0 - smoothstep(vHalf - 1.25, vHalf, abs(vSide)); }
`;
