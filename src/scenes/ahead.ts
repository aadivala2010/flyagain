import * as THREE from 'three';
import type { SceneId } from '../content';
import { Blueprint } from '../engine/blueprint';
import { Loops } from '../engine/loops';
import { ramp } from '../engine/math';
import { Plume } from '../engine/plume';
import { Sketch, type Pt } from '../engine/sketch';
import { span } from '../film';
import { mats, type Built } from '../models/craft';
import { Kit } from '../models/kit';
import { astronaut, horizon, lander } from '../models/lander';
import { EARLY, V, lights, still, xyz, type Example } from './flight';
import { Globe } from './future';
import { SITE } from './world';

const LENGTH = span('ahead').length;
/** The stops on the road, bottom to top. Each has a small scene beside it, `ACROSS` to the right. */
const STOPS: Record<string, Pt> = { refuel: [-40, -36], moon: [-35, -12], reuse: [-32, 12], mars: [-31, 36] };
const ACROSS = 20, LABEL = 41;
/** Radius of each world, how far below its stop the ground is, and how much of the globe shows (1 = none). */
const R = 30, GROUND = -7, LOW = 0.88;
const PLANNED = ['refuel', 'moon'];

/** A copy of a rocket from its own scene, without its flames and drawing lines. */
function copy(b: Built, piece: string) {
  const g = b.get(piece).clone(), extra: THREE.Object3D[] = [];
  g.position.set(0, 0, 0); g.quaternion.identity();
  g.traverse((o) => { if (((o as THREE.Mesh).material as THREE.Material)?.type === 'ShaderMaterial') extra.push(o); });
  extra.forEach((o) => o.removeFromParent());
  return g;
}

/** What comes after today. The road is dashed, because none of it has happened. */
export function aheadScene(start: number, made: Partial<Record<SceneId, Example>>): Example {
  const C = SITE.ahead, group = new THREE.Group(), root = new THREE.Group(), base = import.meta.env.BASE_URL, starship = made.starship!.built!;
  root.position.copy(C);
  const sheet = new Blueprint(root, -60, 60);
  /** An empty stage for each stop, its origin beside the road. */
  const spot = (id: string) => { const g = new THREE.Group(); g.position.set(STOPS[id][0] + ACROSS, STOPS[id][1], 0); root.add(g); return g; };
  const set = (g: THREE.Object3D, o: THREE.Object3D, x: number, y: number, s: number, turn: [number, number, number] = [0, 0, 0]) => { o.position.set(x, y, 0); o.rotation.set(...turn); o.scale.setScalar(s); g.add(o); return o; };
  const refuel = spot('refuel'), moon = spot('moon'), reuse = spot('reuse'), mars = spot('mars');

  // Two ships side by side, joined by the pipes that pass the fuel across
  const SIZE = 0.44, MID = 98, APART = 6.6, pair = new THREE.Group(), pipes = new Kit(), m = mats();
  for (const s of [1, -1]) {
    const ship = copy(starship, 'upper'), turn = new THREE.Group();
    ship.position.y = -MID;
    turn.add(ship); turn.rotation.y = s > 0 ? Math.PI / 2 + 0.12 : -Math.PI / 2 - 0.75; turn.position.x = s * APART;
    pair.add(turn);
  }
  for (const y of [-19, -6, 6]) pipes.add(m.quietWhite, new THREE.CylinderGeometry(0.75, 0.75, 4.6, 24).rotateZ(Math.PI / 2).translate(0, y, 0)).add(m.quietDark, ...[-1.4, 1.4].map((x) => new THREE.CylinderGeometry(1.15, 1.15, 0.7, 24).rotateZ(Math.PI / 2).translate(x, y, 0)));
  pair.add(pipes.build());
  set(refuel, pair, 0, 2, SIZE, [0.5, -0.25, -1.42]);
  const earth = new Globe(`${base}textures/earth.webp`, R, 0.96, 0.7, 1.75, 1.5, LOW);
  earth.mesh.position.copy(C).add(refuel.position).add(V(0, GROUND - R));

  // A lander on the Moon with its crew outside
  const land = (g: THREE.Object3D, o: THREE.Mesh, tip = 0) => { o.position.y = GROUND - R; o.rotation.x = tip; g.add(o); };
  land(moon, horizon(R, `${base}textures/moon.webp`, (n) => [0.5 + n.x * 0.42, 0.52 - n.z * 0.42], [[-8, 7, 2.4], [8.6, 5, 1.7], [4.4, 9.5, 2.6], [-3.4, 10.6, 1.5], [-10.6, 1, 1.3], [10.8, -1, 1.6], [-5.4, 4.4, 0.8], [6.6, 2.4, 0.7], [0.6, 8, 0.9], [-12, 5, 1]], [1.05, 1.05, 1.05], 0.34, LOW));
  set(moon, lander(), -1, GROUND - 0.45, 1.5, [0, 0.4, 0]);
  for (const [x, z, a] of [[5.4, 2.6, -0.5], [7.4, 1.6, -1.1]]) { const p = astronaut(); set(moon, p, x, GROUND - 0.95, 1.5, [0, a, 0]); p.position.z = z; }

  // A whole rocket, going round again and again
  const stack = new THREE.Group();
  stack.add(copy(starship, 'booster'), copy(starship, 'upper'));
  set(reuse, stack, 0, GROUND - 1.5, 0.125, [0, 0.2 + Math.PI, 0]);
  const foot = C.clone().add(reuse.position).add(V(0, GROUND - 1.5)), LOOPS = 5;
  const loops = new Loops(LOOPS, (i, u, o) => { const a = u * Math.PI * 2, r = 5 + i * 1.05; o.set(foot.x - r * 1.12 * Math.sin(a), foot.y + r * (1 - Math.cos(a)), foot.z - 2); }, { width: 1.7, dashFrom: 0, fade: 0.35 });

  // A ship coming down on Mars
  land(mars, horizon(R, `${base}textures/mars.webp`, (n) => [0.3 + Math.atan2(n.x, n.y) / (2 * Math.PI), 0.47 - Math.asin(n.z) / Math.PI], [[-7.6, 6, 1.5], [6.5, 8, 2], [9.6, 3, 1.1], [-3, 9.4, 1.1], [-11, 2, 0.9], [3.6, 4.6, 0.6]], [2.7, 1.75, 1.3], 0.5, LOW), 0.2); // tipped towards us, because we look up at it
  const ship = copy(starship, 'upper'), HULL = 0.29, down = new THREE.Group();
  ship.position.y = -72.4; down.add(ship);
  set(mars, down, 0, GROUND + 3, HULL, [0, 0.2 + Math.PI, 0]);
  const jet = new Plume('methane', 1.6, 24);
  jet.mesh.position.set(0, 0.5, 0);

  const parts = [refuel, moon, reuse, mars].map((g) => sheet.add(g, { skipEdges: () => true }));
  down.add(jet.mesh); // after the sheet, which only knows solid things
  jet.u.uGround.value = C.y + mars.position.y + GROUND;
  group.add(root, earth.mesh, loops.mesh);

  // Stops: a full dot is planned, an open ring is a prediction
  const ring = (x: number, y: number, r: number): Pt[] => Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  const dot = new THREE.MeshBasicMaterial({ color: 0xffffff }), hole = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const marks = Object.entries(STOPS).map(([id, [x, y]]) => {
    const s = new Sketch([{ pts: ring(x, y, 1) }], ([a, b]) => V(C.x + a, C.y + b, 0.3), 2.2), o = new THREE.Mesh(new THREE.CircleGeometry(1, 40), PLANNED.includes(id) ? dot : hole);
    o.position.set(C.x + x, C.y + y, 0.2);
    s.mesh.renderOrder = 6; o.renderOrder = 5;
    group.add(s.mesh, o);
    return { s, o };
  });
  const road = new THREE.CatmullRomCurve3(([[-49, -56], ...Object.values(STOPS), [-30.6, 56]] as Pt[]).map(([x, y]) => V(C.x + x, C.y + y, -1)), false, 'centripetal');
  const view = { d: 212, az: 0, el: 0, shift: [0.13, 0] as [number, number] };
  return {
    group, sheets: [sheet], from: start - EARLY, to: start + LENGTH - 0.03,
    axis: (u, o) => road.getPointAt(u, o), direct: true,
    anchors: { column: [0, 0], point: (n, o) => o.set(C.x + STOPS[n][0] + LABEL, C.y + STOPS[n][1], 0) },
    keys: [{ at: start + 0.2, t: xyz(C, -14, -14), ...view, d: 176, flow: true }, ...still(start, 0.95, LENGTH - 0.24, { t: xyz(C), ...view })],
    light: (t, p, d) => { p.copy(C).add(V(-14, 0)); d.set(-0.8, 0.5, 0.55); return { power: 2.3 * lights(t, LENGTH), radius: 58, room: 1.15 * lights(t, LENGTH) }; },
    thread: () => ({ from: (u, o) => road.getPointAt(u, o), dash: 44, duty: 0.56, width: 2.2 }),
    update(t) {
      const out = lights(t, LENGTH), on = (i: number) => ramp(0.12 + 0.15 * i, 0.5 + 0.15 * i, t);
      sheet.set(1, 1);
      parts.forEach((p, i) => { p.fade.value = on(i) * out; });
      earth.light.value = on(0) * out;
      earth.mesh.visible = earth.light.value > 0.002;
      loops.set(on(2), out);
      jet.set(0.42 * on(3) * out, 0.6, t * 6);
      marks.forEach(({ s, o }, i) => { s.set(on(i), out); o.visible = on(i) * out > 0.01; });
      dot.color.setScalar(out);
    },
  };
}
