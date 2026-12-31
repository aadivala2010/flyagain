import * as THREE from 'three';
import { Blueprint } from '../engine/blueprint';
import { lin, ramp } from '../engine/math';
import { Sketch } from '../engine/sketch';
import { ACCENT } from '../engine/thread';
import { mats } from '../models/craft';
import { Kit, lathe, place } from '../models/kit';
import { EARLY, lights, still, xyz, type Example } from './flight';
import { Globe } from './future';
import { SITE } from './world';

/** One block is what Falcon 9 costs per kilogram. The Shuttle cost twenty of them: 54,500 / 2,720. */
const BLOCKS = 20, STEP = 3.9, WIDE = 17, BASE = -40, SHUTTLE = -8, FALCON = 17;

/** What reused boosters carry, then what a kilogram costs to launch. */
export function usesScene(start: number): Example {
  const C = SITE.uses, group = new THREE.Group(), root = new THREE.Group(), m = mats();
  const earth = new Globe(`${import.meta.env.BASE_URL}textures/earth.webp`, 60, 0.985, 0.55, 0, 1.3);
  earth.mesh.position.copy(C).add(new THREE.Vector3(14, -92, -20));
  root.position.copy(C);
  const sheet = new Blueprint(root, -60, 60);
  const put = (k: Kit, x: number, y: number, turn: [number, number, number], s: number) => {
    const h = new THREE.Group(), o = k.build();
    h.add(o); h.position.set(x, y, 0); h.rotation.set(...turn); h.scale.setScalar(s);
    root.add(h);
    return sheet.add(o, { skipEdges: () => true });
  };
  const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const panel = (k: Kit, w: number, h: number, x: number, y: number) => {
    k.add(m.blue, box(w, h, 0.12, x, y, 0));
    const n = Math.round(w / 1.6);
    for (let i = 0; i <= n; i++) k.add(m.quietMetal, box(0.08, h, 0.18, x - w / 2 + (w * i) / n, y));
    for (const e of [-0.5, 0, 0.5]) k.add(m.quietMetal, box(w, 0.08, 0.18, x, y + h * e));
  };
  // An internet satellite: a flat body and one long solar panel.
  const sat = new Kit();
  sat.add(m.white, box(5, 0.5, 3)); sat.add(m.metal, box(0.4, 2, 0.4, 0, 1.2));
  for (const x of [-1.5, 0, 1.5]) sat.add(m.dark, box(1.1, 0.12, 2.4, x, -0.3));
  panel(sat, 4, 13, 0, 8.6);
  // A crew capsule with its trunk.
  const cap = new Kit();
  cap.add(m.white, lathe([[0, 6.2], [0.9, 6.1], [1.3, 5.6], [2.3, 1.6], [2.3, 0.9], [2, 0.4], [0, 0.2]], 72), lathe([[1.95, 0.4], [2, 0.3], [2, -3.4], [1.9, -3.4]], 72));
  for (const a of [-0.5, 0.35, 1.2]) cap.add(m.glass, place(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 28), Math.sin(a) * 1.86, 3.5, Math.cos(a) * 1.86, Math.PI / 2 - 0.24, 0, -a));
  for (const x of [-1, 1]) cap.add(m.quietDark, box(1.5, 2.8, 0.1, x * 2.6, -1.8));
  // A space station: modules in a row under a truss with four pairs of panels.
  const sta = new Kit();
  for (const [x, l] of [[-4.6, 4], [0, 4.6], [4.8, 4.2]]) sta.add(m.white, place(new THREE.CapsuleGeometry(1.15, l - 1.4, 8, 32), x, 0, 0, 0, 0, Math.PI / 2));
  sta.add(m.white, place(new THREE.CapsuleGeometry(0.95, 2.4, 8, 32), 0, -2.6, 0)); sta.add(m.metal, box(32, 0.6, 0.6, 0, 2.2));
  for (const x of [-14.5, -10.5, 10.5, 14.5]) for (const y of [7.6, -3.2]) panel(sta, 3.2, 9, x, y);
  const parts = [put(sat, 6, 27, [0.5, 0.5, -0.5], 1.05), put(cap, -21, 14, [0.15, -0.3, -0.5], 1.7), put(sta, 2, -4, [0.45, -0.35, 0.1], 0.85)];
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
  const spot: Record<string, [number, number]> = { satellite: [9.5, 33], crew: [-17, 15], cargo: [15, -2], shuttle: [SHUTTLE + WIDE / 2, BASE + STEP * (BLOCKS - 0.5)], falcon: [FALCON + WIDE / 2, BASE + STEP / 2] };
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
