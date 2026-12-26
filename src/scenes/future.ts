import * as THREE from 'three';
import { Loops } from '../engine/loops';
import { lin, ramp } from '../engine/math';
import type { Shape } from '../engine/thread';
import { build, type Craft } from '../models/craft';
import { mats } from '../models/craft';
import { Kit, fin, lathe, ogive, ring, seam } from '../models/kit';
import { axisLine, lights, on, still, xyz, type Example } from './flight';
import { SITE } from './world';

/** Neutron, 42.8 m tall and 7 m across. It has not flown, so it stays a drawing. */
function neutron(): Craft {
  const m = mats(), k = new Kit(), ink: number[] = [], r = (y: number) => 3.5 - 0.022 * y;
  k.add(m.carbon, lathe([[0, 0.6], [3.4, 0.2], [3.5, 0.6], [r(31), 31], ...ogive(r(31), 31, 11.8, 0.7).slice(1)]));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, M = new THREE.Matrix4().makeRotationY(-a);
    k.add(m.carbon, fin([[0, 17], [0.9, 14], [1.35, 3], [2.5, -1.6], [1.9, -1.6], [0, 1.4]], 0.9).translate(3.2, 0, 0).applyMatrix4(M));
  }
  for (const a of [0, Math.PI]) k.add(m.carbon, fin([[0, 31.6], [1.9, 30.2], [1.9, 28.4], [0, 28]], 0.4).translate(2.75, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(-a)));
  for (const y of [4, 17.5, 26, 31]) ring(r(y), y, 72, ink);
  for (let i = 0; i < 4; i++) seam(3.2, 17.5, 26, (i / 4) * Math.PI * 2 + 0.3, ink, 4);
  // the line where the nose opens like a mouth
  for (const s of [0, Math.PI]) for (let i = 0; i < 24; i++) for (const e of [0, 1]) {
    const p = ogive(r(31), 31, 11.8, 0.7), j = Math.min(p.length - 1, Math.round(((i + e * 0.6) / 24) * (p.length - 1)));
    ink.push(Math.cos(s + Math.PI / 2) * p[j][0], p[j][1], Math.sin(s + Math.PI / 2) * p[j][0]);
  }
  return { root: new THREE.Group(), pieces: { body: { group: k.build(), ink } }, min: -1.7, max: 42.8, k: 1.34 };
}

/** A lit globe. Earth and Moon are photographs of one side; Mars is a full map. */
class Globe {
  readonly mesh: THREE.Mesh;
  readonly light = { value: 0 };
  constructor(url: string, radius: number, photo: number, air: number, turn: number, gain: number) {
    const map = new THREE.TextureLoader().load(url);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.wrapS = THREE.RepeatWrapping;
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uLight: this.light, uPhoto: { value: photo }, uAir: { value: air }, uTurn: { value: turn }, uGain: { value: gain } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uLight, uPhoto, uAir, uTurn, uGain; varying vec3 vN, vV; varying vec2 vUv;
        void main(){
          vec3 n = normalize(vN), v = normalize(vV);
          vec3 right = normalize(cross(vec3(0., 1., 0.), v)), up = cross(v, right);
          vec2 disc = vec2(dot(n, right), dot(n, up)) * uPhoto * .5 + .5;
          vec3 c = texture2D(uMap, uPhoto > 0. ? disc : vec2(vUv.x + uTurn, vUv.y)).rgb;
          vec3 l = normalize(vec3(-.72, .42, .55));
          float d = smoothstep(-.12, .75, dot(n, l));
          float rim = pow(1. - max(dot(n, v), 0.), 3.);
          c = c * d * uGain + vec3(.2, .45, 1.) * rim * uAir * smoothstep(-.1, .6, dot(n, l));
          gl_FragColor = vec4(c * uLight, 1.);
        }`,
    }));
  }
}

/** What is planned: one next rocket as a drawing, then dashed lines to the Moon and Mars. */
export function futureScene(start: number): Example {
  const S = SITE.future, b = build(neutron()), k = b.craft.k;
  const group = new THREE.Group();
  b.root.position.copy(S);
  b.root.rotation.y = 0.5;
  group.add(b.root);
  const C = S.clone().add(new THREE.Vector3(0, 230, 0)), base = import.meta.env.BASE_URL;
  const earth = new Globe(`${base}textures/earth.webp`, 27, 0.985, 0.55, 0, 1.5), moon = new Globe(`${base}textures/moon.webp`, 7.4, 0.97, 0, 0, 1.35), mars = new Globe(`${base}textures/mars.webp`, 10, 0, 0.0, 0.2, 1.35);
  const E = C.clone().add(new THREE.Vector3(-20, -36, 0)), L = C.clone().add(new THREE.Vector3(4.6, 0.8, 8)), M = C.clone().add(new THREE.Vector3(-6, 36, 0));
  earth.mesh.position.copy(E); moon.mesh.position.copy(L); mars.mesh.position.copy(M);

  /** Out from Earth, behind the target, and back to the same place. */
  const trip = (to: THREE.Vector3, r: number, wide: number): Shape => {
    const d = to.clone().sub(E), n = d.clone().normalize(), a = E.clone().addScaledVector(n, 27.4), far = to.clone().addScaledVector(n, r * 1.45), g = far.clone().sub(a), side = new THREE.Vector3(-n.y, n.x, 0);
    return (u, o) => { const p = u * Math.PI * 2; o.copy(a).addScaledVector(g, (1 - Math.cos(p)) / 2).addScaledVector(side, Math.sin(p) * wide * (0.35 + 0.65 * (1 - Math.cos(p)) / 2)); };
  };
  const toMoon = trip(L, 7.4, 13), toMars = trip(M, 10, 17);
  const second = new Loops(1, (_, u, o) => toMars(u, o), { width: 2.2, dashFrom: 0, steps: 240 });
  group.add(earth.mesh, moon.mesh, mars.mesh, second.mesh);
  const point: Record<string, (o: THREE.Vector3) => THREE.Vector3> = {
    neutron: on(b, 'body', 3.1, 20, 0), nose: on(b, 'body', 2.2, 36.6, 0), moon: (o) => o.copy(L).add(new THREE.Vector3(3.4, 0.6, 6)), mars: (o) => o.copy(M).add(new THREE.Vector3(4.6, 0.8, 8)),
  };
  return {
    group, sheets: [b.sheet], from: start - 0.03, to: start + 2.97,
    axis: axisLine(S, -9, 42.8 * k + 8),
    anchors: { column: [0.745, 0.775], rise: [0, 0], point: (n, o) => point[n](o) },
    keys: [
      { at: start + 0.2, t: xyz(S, 0, 30), d: 100, az: 30, el: 8, shift: [0.1, 0], flow: true },
      ...still(start, 0.98, 1.7, { t: xyz(S, 0, 28), d: 142, az: 14, el: 3, shift: [0.1, 0] }),
      { at: start + 2.02, t: xyz(S, 0, 150), d: 200, az: 6, el: 0, shift: [0.12, 0], flow: true },
      ...still(start, 2.38, 2.76, { t: xyz(C, 0, 0), d: 212, az: 0, el: 0, shift: [0.13, 0] }),
    ],
    light: (t, p, d) => { p.copy(S).add(new THREE.Vector3(0, 28, 0)); d.set(-0.9, 0.4, 0.3); return { power: 1.6 * lights(t), radius: 46 }; },
    thread: (t) => ({ from: toMoon, b: ramp(2.04, 2.34, t), homeAt: 0.5, dash: 40, duty: 0.56, width: 2.2, opacity: ramp(2.0, 2.06, t) }),
    update(t) {
      const draw = lin(0.02, 0.62, t);
      b.sheet.set(ramp(0, 1, draw) * 0.35 + draw * 0.65, 0, 1 - ramp(1.82, 2.02, t));
      const on = ramp(1.86, 2.16, t) * lights(t);
      for (const g of [earth, moon, mars]) { g.light.value = on; g.mesh.visible = on > 0.002; }
      second.set(ramp(2.1, 2.38, t), lights(t), 1);
    },
  };
}
