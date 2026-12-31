import * as THREE from 'three';
import { Blueprint } from '../engine/blueprint';
import { lin, ramp } from '../engine/math';
import { Sketch } from '../engine/sketch';
import { ACCENT } from '../engine/thread';
import { capsule, satellite, station } from '../models/cargo';
import { EARLY, lights, still, xyz, type Example } from './flight';
import { Globe } from './future';
import { SITE } from './world';

/** One block is what Falcon 9 costs per kilogram. The Shuttle cost twenty of them: 54,500 / 2,720. */
const BLOCKS = 20, STEP = 3.9, WIDE = 17, BASE = -40, SHUTTLE = -8, FALCON = 17;

/** What reused boosters carry, then what a kilogram costs to launch. */
export function usesScene(start: number): Example {
  const C = SITE.uses, group = new THREE.Group(), root = new THREE.Group();
  const earth = new Globe(`${import.meta.env.BASE_URL}textures/earth.webp`, 60, 0.985, 0.55, 1.5, 1.4);
  earth.mesh.position.copy(C).add(new THREE.Vector3(14, -92, -20));
  root.position.copy(C);
  const sheet = new Blueprint(root, -60, 60);
  const put = (o: THREE.Group, x: number, y: number, turn: [number, number, number], s: number, middle = 0) => {
    const h = new THREE.Group();
    o.position.y = -middle;
    h.add(o); h.position.set(x, y, 0); h.rotation.set(...turn); h.scale.setScalar(s);
    root.add(h);
    return sheet.add(h, { skipEdges: () => true });
  };
  const parts = [put(satellite(), 3, 38, [-0.4, 0.42, 0.42], 1.12), put(capsule(), -29, 25, [0.12, 0.3, -0.42], 2.9, 4), put(station(), -7, -9, [0.3, -0.34, 0.07], 0.52)];
  group.add(earth.mesh, root);

  const white = new THREE.MeshBasicMaterial({ color: 0xb9bec5 }), orange = new THREE.MeshBasicMaterial({ color: new THREE.Color(ACCENT).multiplyScalar(1.45) });
  const block = new THREE.PlaneGeometry(WIDE, STEP * 0.76);
  const blocks = Array.from({ length: BLOCKS + 1 }, (_, i) => {
    const o = new THREE.Mesh(block, i < BLOCKS ? white : orange);
    o.position.set(C.x + (i < BLOCKS ? SHUTTLE : FALCON), C.y + BASE + STEP * ((i % BLOCKS) + 0.5), 0);
    group.add(o);
    return o;
  });
  const floor = new Sketch([{ pts: [[SHUTTLE - WIDE, 0], [FALCON + WIDE / 2 + 1, 0]], alpha: 0.6 }], ([x]) => new THREE.Vector3(C.x + x, C.y + BASE - 0.6, 0), 1.6);
  group.add(floor.mesh);

  const orbit = (u: number, o: THREE.Vector3) => { const a = Math.PI * (0.74 - 0.5 * u); o.set(C.x + 14 + Math.cos(a) * 73, C.y - 92 + Math.sin(a) * 73, -24); };
  const spot: Record<string, [number, number]> = { satellite: [12, 39.6], crew: [-24.6, 22], cargo: [18, -9], shuttle: [SHUTTLE + WIDE / 2, BASE + STEP * (BLOCKS - 0.5)], falcon: [FALCON + WIDE / 2, BASE + STEP / 2] };
  const view = { t: xyz(C), d: 212, az: 0, el: 0, shift: [0.13, 0] as [number, number] };
  return {
    group, sheets: [sheet], from: start - EARLY, to: start + 2.97,
    axis: orbit, direct: true,
    anchors: { column: [0.765, 0.79], point: (n, o) => o.set(C.x + spot[n][0], C.y + spot[n][1], 0) },
    keys: [{ at: start + 0.2, ...view, d: 178, az: -8, el: 4, flow: true }, ...still(start, 0.95, 2.76, view)],
    light: (t, p, d) => { p.copy(C); d.set(-0.7, 0.6, 0.7); return { power: 2.2 * lights(t), radius: 60, room: 1.1 }; },
    thread: (t) => ({ from: orbit, width: 1.6, opacity: 0.6 * (1 - ramp(1.74, 1.9, t)) }),
    update(t) {
      const out = lights(t), sky = 1 - ramp(1.74, 1.98, t);
      sheet.set(1, 1);
      parts.forEach((p, i) => { p.fade.value = ramp(0.2 + 0.14 * i, 0.5 + 0.14 * i, t) * sky; });
      earth.light.value = ramp(-0.1, 0.4, t) * sky;
      earth.mesh.visible = earth.light.value > 0.002;
      // The Shuttle's price stacks up block by block. Falcon 9's is the first block, and stays there.
      const n = lin(2, 2.34, t) * BLOCKS;
      blocks.forEach((o, i) => { o.visible = (i < BLOCKS ? n > i : n > 0) && out > 0.01; });
      white.color.setHex(0xb9bec5).multiplyScalar(out);
      orange.color.setHex(ACCENT).multiplyScalar(1.45 * out);
      floor.set(ramp(1.9, 2.1, t), out);
    },
  };
}
