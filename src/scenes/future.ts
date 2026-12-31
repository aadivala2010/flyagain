import * as THREE from 'three';
import { Loops } from '../engine/loops';
import { ramp } from '../engine/math';
import type { Shape } from '../engine/thread';
import { span } from '../film';
import { EARLY, lights, still, xyz, type Example } from './flight';
import { SITE } from './world';

/** A lit globe. Earth and Moon are photographs of one side; Mars is a full map. `turn` rolls a photograph, or spins a map. With `low`, only its top shows, fading out below. */
export class Globe {
  readonly mesh: THREE.Mesh;
  readonly light = { value: 0 };
  constructor(url: string, radius: number, photo: number, air: number, turn: number, gain: number, low = -1) {
    const map = new THREE.TextureLoader().load(url);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.wrapS = THREE.RepeatWrapping;
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uLight: this.light, uPhoto: { value: photo }, uAir: { value: air }, uTurn: { value: turn }, uGain: { value: gain }, uLow: { value: low } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uLight, uPhoto, uAir, uTurn, uGain, uLow; varying vec3 vN, vV; varying vec2 vUv;
        void main(){
          vec3 n = normalize(vN), v = normalize(vV);
          vec3 right = normalize(cross(vec3(0., 1., 0.), v)), up = cross(v, right);
          vec2 disc = mat2(cos(uTurn), sin(uTurn), -sin(uTurn), cos(uTurn)) * vec2(dot(n, right), dot(n, up)) * uPhoto * .5 + .5;
          vec3 c = texture2D(uMap, uPhoto > 0. ? disc : vec2(vUv.x + uTurn, vUv.y)).rgb;
          vec3 l = normalize(vec3(-.72, .42, .55));
          float d = smoothstep(-.12, .75, dot(n, l));
          float rim = pow(1. - max(dot(n, v), 0.), 3.);
          c = c * d * uGain + vec3(.2, .45, 1.) * rim * uAir * smoothstep(-.1, .6, dot(n, l));
          gl_FragColor = vec4(c * uLight * (uLow > 0. ? smoothstep(uLow, mix(uLow, 1., .66), n.y) : 1.), 1.);
        }`,
    }));
  }
}

const LENGTH = span('future').length;

/** What is planned: dashed lines from Earth to the Moon and Mars, and back. */
export function futureScene(start: number): Example {
  const C = SITE.future, group = new THREE.Group(), base = import.meta.env.BASE_URL;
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
    moon: (o) => o.copy(L).add(new THREE.Vector3(3.4, 0.6, 6)), mars: (o) => o.copy(M).add(new THREE.Vector3(4.6, 0.8, 8)),
  };
  const view = { d: 212, az: 0, el: 0, shift: [0.13, 0] as [number, number] };
  return {
    group, sheets: [], from: start - EARLY, to: start + LENGTH - 0.03,
    axis: toMoon, direct: true,
    anchors: { column: [0.775, 0.775], rise: [0, 0], point: (n, o) => point[n](o) },
    keys: [
      { at: start + 0.2, t: xyz(C, -4, -6), ...view, d: 186, az: -7, el: 2, flow: true },
      ...still(start, 0.95, LENGTH - 0.24, { t: xyz(C), ...view }),
    ],
    light: (_, p, d) => { p.copy(C); d.set(-0.9, 0.4, 0.3); return { power: 0, radius: 46 }; },
    // The chapter's dashed line becomes the real trip to the Moon.
    thread: () => ({ from: toMoon, homeAt: 0.5, dash: 40, duty: 0.56, width: 2.2 }),
    update(t) {
      const out = lights(t, LENGTH), on = ramp(-0.22, 0.2, t) * out;
      for (const g of [earth, moon, mars]) { g.light.value = on; g.mesh.visible = on > 0.002; }
      second.set(ramp(0.4, 0.95, t), out, 1);
    },
  };
}
