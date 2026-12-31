import * as THREE from 'three';
import { ramp } from '../engine/math';
import { Sketch, rocketStrokes, type Pt, type Stroke } from '../engine/sketch';
import { span } from '../film';
import { EARLY, V, lights, still, xyz, type Example } from './flight';
import { SITE } from './world';

const LENGTH = span('ahead').length;
/** The stops on the road, bottom to top. Each has a small drawing beside it. */
const STOPS: Record<string, Pt> = { refuel: [-38, -36], moon: [-33, -12], reuse: [-30, 12], mars: [-29, 36] };
const arc = (x: number, y: number, rx: number, ry: number, a = 0, b = Math.PI * 2, n = 56): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + rx * Math.cos(t), y + ry * Math.sin(t)]; });
/** The arrow that closes the loop: where its tip is, and one side of its head. */
const TIP = -0.6, barb = (x: number, y: number, turn: number): Pt => { const a = TIP + Math.PI / 2 + turn; return [x + 8.4 * Math.cos(TIP) + 2.8 * Math.cos(a), y + 8.4 * Math.sin(TIP) + 2.8 * Math.sin(a)]; };

const DRAW: Record<string, (x: number, y: number) => Stroke[]> = {
  // two ships side by side, joined
  refuel: (x, y) => [...rocketStrokes(x - 3.6, y - 8, 16), ...rocketStrokes(x + 3.6, y - 8, 16), { pts: [[x - 2.2, y + 0.6], [x + 2.2, y + 0.6]] }, { pts: [[x - 2.2, y - 0.6], [x + 2.2, y - 0.6]] }],
  moon: (x, y) => [{ pts: arc(x, y - 26, 21, 21, 1.98, 1.16), alpha: 0.8 }, { pts: arc(x - 5.4, y - 7.4, 1.6, 0.5), alpha: 0.6 }, { pts: arc(x + 4.6, y - 7.6, 2, 0.6), alpha: 0.6 }, ...rocketStrokes(x, y - 5, 13, { legs: true })],
  // round and round
  reuse: (x, y) => [{ pts: arc(x, y, 8.4, 8.4, TIP, TIP + 5.6) }, { pts: [barb(x, y, 0.55), [x + 8.4 * Math.cos(TIP), y + 8.4 * Math.sin(TIP)], barb(x, y, -0.65)] }, ...rocketStrokes(x, y - 5.4, 11, { legs: true })],
  mars: (x, y) => [{ pts: arc(x, y, 7.4, 7.4) }, { pts: arc(x - 2.4, y + 2.4, 1.8, 1.2), alpha: 0.6 }, { pts: arc(x + 2.6, y - 1.6, 2.3, 1.5), alpha: 0.6 }, { pts: arc(x - 2.6, y - 3.6, 1, 0.7), alpha: 0.6 }],
};

/** What comes after today. The road is dashed, because none of it has happened. */
export function aheadScene(start: number): Example {
  const C = SITE.ahead, group = new THREE.Group();
  const icons = Object.entries(STOPS).map(([id, [x, y]]) => {
    const s = new Sketch([{ pts: arc(x, y, 0.9, 0.9, 0, Math.PI * 2, 20) }, ...DRAW[id](x + 13, y)], ([a, b]) => V(C.x + a, C.y + b), 1.9);
    group.add(s.mesh);
    return s;
  });
  const road = new THREE.CatmullRomCurve3(([[-47, -56], ...Object.values(STOPS), [-28.6, 56]] as Pt[]).map(([x, y]) => V(C.x + x, C.y + y, -1)), false, 'centripetal');
  const view = { d: 212, az: 0, el: 0, shift: [0.13, 0] as [number, number] };
  return {
    group, sheets: [], from: start - EARLY, to: start + LENGTH - 0.03,
    axis: (u, o) => road.getPointAt(u, o), direct: true,
    anchors: { column: [0, 0], point: (n, o) => o.set(C.x + STOPS[n][0] + 26, C.y + STOPS[n][1], 0) },
    keys: [{ at: start + 0.2, t: xyz(C, -14, -14), ...view, d: 176, flow: true }, ...still(start, 0.95, LENGTH - 0.24, { t: xyz(C), ...view })],
    light: (_, p, d) => { p.copy(C); d.set(-0.9, 0.4, 0.3); return { power: 0, radius: 46 }; },
    thread: () => ({ from: (u, o) => road.getPointAt(u, o), dash: 44, duty: 0.56, width: 2.2 }),
    update(t) {
      const out = lights(t, LENGTH);
      icons.forEach((s, i) => s.set(ramp(0.15 + 0.15 * i, 0.5 + 0.15 * i, t), out));
    },
  };
}
