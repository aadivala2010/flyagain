import * as THREE from 'three';
import { ramp } from '../engine/math';
import { around, beam, mats, spun } from './craft';
import { Kit, lathe, place, surface, valueNoise } from './kit';
import { block, motor, torus } from './parts';
import { Skin } from './skin';

/** Our own lander, not a real one: who will carry the crew down is not settled. Metres, feet at y = 0. */
export function lander(): THREE.Group {
  const m = mats(), k = new Kit(), n = valueNoise(40, 256, 256, 71), n2 = valueNoise(90, 256, 256, 72);
  const foil = new THREE.MeshStandardMaterial({ name: 'quiet-foil', color: 0xb08d57, metalness: 0.9, roughness: 0.42, ...surface(256, 256, [3, 1], (x, y) => n(x, y) * 0.9 + n2(x, y) * 0.5, (x, y) => 0.6 + n(x, y) * 0.4, 3) });
  // Lower stage: a foil-wrapped drum with tanks, one engine and four legs
  k.add(foil, lathe([[0, 1.9], [2.2, 1.9], [2.35, 2.05], [2.35, 3.5], [2.2, 3.65], [0, 3.65]], 8).toNonIndexed());
  for (const y of [2.05, 3.5]) k.add(m.quietMetal, new THREE.TorusGeometry(2.37, 0.05, 8, 8).rotateX(Math.PI / 2).translate(0, y, 0));
  motor(k, 0, 1.75, 0, { exit: 0.62, len: 1.15, bands: [0.6, 0.95] });
  for (const { a } of around(4, 0, Math.PI / 4)) {
    const at = (g: THREE.BufferGeometry) => spun(g, a);
    k.add(m.quietWhite, at(new THREE.SphereGeometry(0.72, 32, 20).translate(2.35, 2.75, 1.1)), at(beam([2.2, 3.3, 0], [4.1, 0.55, 0], 0.13, 16)));
    k.add(m.metal, at(beam([4.02, 0.67, 0], [4.32, 0.18, 0], 0.09, 16)));
    for (const z of [-1, 1]) k.add(m.quietMetal, at(beam([1.9, 2.05, z], [3.72, 1.1, 0], 0.065)));
    k.add(m.quietMetal, at(lathe([[0, 0.16], [0.24, 0.13], [0.62, 0.05], [0.66, 0], [0.5, 0], [0, 0.03]], 36).translate(4.36, 0, 0)));
  }
  // Cabin
  const s = new Skin(1.85, 3.65, 8.2, '#dcdee1', 0.42, 1024, 512), F = Math.PI / 2;
  for (const y of [4.1, 5.3, 6.6]) s.ring(y, -0.7, 2, 0.28);
  for (let i = 0; i < 10; i++) s.line((i / 10) * 6.283 + 0.2, 3.7, 6.6, -0.5, 2, 0.16);
  s.patch(F, 4.75, 1.2, 1.7, { round: 0.3, depth: 0.4, edge: 0.6 }).patch(F + 0.24, 4.75, 0.1, 0.3, { color: '#4a4d52' }).flag(F - 0.75, 4.7, 0.6);
  for (const a of [F - 0.42, F + 0.42]) s.patch(a, 6, 0.86, 0.86, { color: '#17191c', round: 0.35, rough: 0.6, edge: 0.6 });
  const wall: [number, number][] = [[1.7, 3.65], [1.85, 3.85], [1.85, 6.6], [1.7, 7.05], [1.3, 7.45], [0.8, 7.62], [0.8, 8.1], [0.7, 8.2], [0, 8.2]];
  const g = lathe(wall, 96), uv = g.getAttribute('uv'), p = g.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setY(i, (p.getY(i) - 3.65) / 4.55);
  k.add(s.material({ relief: 1.3, wear: 0.04, clearcoat: 0.6, clearcoatRoughness: 0.25 }), g);
  for (const a of [F - 0.42, F + 0.42]) k.add(m.glass, spun(new THREE.CircleGeometry(0.33, 6).rotateY(Math.PI / 2).translate(1.875, 6, 0), a));
  k.add(m.quietDark, torus(0.8, 0.07, 8.12, 40), torus(1.86, 0.05, 6.62, 72));
  for (const { a } of around(4, 0)) { // steering jets
    k.add(m.quietWhite, block(1.82, 6.2, a, 0.4, 0.5, 0.44, 0.05));
    for (const [y, r] of [[0.36, Math.PI], [-0.36, 0]]) k.add(m.quietBell, spun(place(new THREE.CylinderGeometry(0.05, 0.12, 0.24, 16, 1, true), 2.1, 6.2 + y, 0, r), a));
  }
  // porch, ladder, dish and a mast
  k.add(m.quietMetal, new THREE.BoxGeometry(1.7, 0.08, 0.9).translate(0, 3.7, 2.45)); for (const x of [-0.8, 0.8]) k.add(m.quietMetal, beam([x, 3.7, 2.88], [x, 4.6, 2.88], 0.03), beam([x, 4.6, 2.05], [x, 4.6, 2.88], 0.03));
  for (const x of [-0.27, 0.27]) k.add(m.quietMetal, beam([x, 3.7, 2.9], [x, 0.3, 3.5], 0.04)); for (let i = 0; i < 9; i++) { const f = (i + 0.5) / 9; k.add(m.quietMetal, beam([-0.27, 3.7 - 3.4 * f, 2.9 + 0.6 * f], [0.27, 3.7 - 3.4 * f, 2.9 + 0.6 * f], 0.03)); }
  k.add(m.quietWhite, place(lathe([[0, -0.02], [0.3, 0.05], [0.56, 0.2], [0.58, 0.2], [0.31, 0.02], [0, -0.06]], 40), -1.7, 8.1, 0.2, 0.7, 0, 0.6)); k.add(m.quietMetal, beam([-1.1, 7.4, 0.1], [-1.7, 8.05, 0.2], 0.05), beam([1, 7.4, 0], [1.25, 9.2, 0], 0.025));
  return k.build();
}

/** Somebody in a spacesuit, 1.9 m tall, facing +z. */
export function astronaut(): THREE.Group {
  const m = mats(), k = new Kit(), limb = (a: [number, number, number], b: [number, number, number], r: number) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return new THREE.CapsuleGeometry(r, d, 6, 16).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()), new THREE.Vector3(1, 1, 1))); };
  k.add(m.quietWhite, limb([0, 0.95, 0], [0, 1.32, 0], 0.24), new THREE.SphereGeometry(0.2, 28, 20).translate(0, 1.7, 0), new THREE.BoxGeometry(0.46, 0.66, 0.26).translate(0, 1.3, -0.3));
  for (const s of [1, -1]) k.add(m.quietWhite, limb([s * 0.12, 0.85, 0], [s * 0.15, 0.2, s * 0.08], 0.115), limb([s * 0.29, 1.38, 0], [s * 0.4, 1.08, 0.06], 0.085), limb([s * 0.4, 1.06, 0.06], [s * 0.32, 0.86, 0.24], 0.075), new THREE.SphereGeometry(0.12, 16, 12).scale(1, 0.7, 1.5).translate(s * 0.15, 0.08, s * 0.08 + 0.06));
  k.add(m.glass, new THREE.SphereGeometry(0.165, 28, 20).scale(1, 0.92, 1).translate(0, 1.7, 0.07));
  return k.build();
}

/**
 * The top of a world: real relief that throws shadows, fading to black below the
 * horizon. `hits` are craters [x, z, radius]. `at` says where on the picture a point lies.
 */
export function horizon(R: number, url: string, at: (n: THREE.Vector3) => [number, number], hits: [number, number, number][], tone: [number, number, number], rough: number, low: number): THREE.Mesh {
  const g = new THREE.SphereGeometry(R, 260, 110, 0, Math.PI * 2, 0, Math.acos(low)), p = g.getAttribute('position'), uv = g.getAttribute('uv');
  const n = new THREE.Vector3(), col = new Float32Array(p.count * 3), f = valueNoise(24, 256, 256, 81), h = valueNoise(80, 256, 256, 82);
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(p, i).normalize();
    const x = n.x * R, z = n.z * R, u = (x / R + 1) * 128, v = (z / R + 1) * 128;
    let y = (f(u, v) - 0.5) * rough + (h(u, v) - 0.5) * rough * 0.35;
    for (const [cx, cz, r] of hits) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 2) y += r * (d < 1 ? 0.2 * (d * d - 1) + 0.09 * d ** 6 : 0.09 * (1 - ramp(1, 2, d))); }
    p.setXYZ(i, n.x * (R + y), n.y * (R + y), n.z * (R + y));
    uv.setXY(i, ...at(n));
    const lit = ramp(low, low + (1 - low) * 0.66, n.y);
    tone.forEach((c, k) => { col[i * 3 + k] = c * lit; });
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const map = new THREE.TextureLoader().load(url);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
  const o = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ map, vertexColors: true, roughness: 1, specularIntensity: 0 }));
  o.receiveShadow = true;
  return o;
}
