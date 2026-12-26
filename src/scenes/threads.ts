import * as THREE from 'three';
import { lin, ramp } from '../engine/math';
import type { Shape, Thread } from '../engine/thread';
import { GENERIC } from '../models/generic';
import { SHUTTLE } from '../models/shuttle';
import { ascent } from './opening';
import { fallPath } from './problem';
import { SITE } from './world';

/** Half the visible height at a chapter camera (300 m away, 28 degree lens). */
const H = 300 * Math.tan((14 * Math.PI) / 180);
const chapter = (site: THREE.Vector3, fn: (u: number) => [number, number]): Shape => (u, out) => {
  const [x, y] = fn(u);
  out.set(site.x + x * H, site.y + y * H, 0);
};

/** 1: goes up, never comes back. */
const away = chapter(SITE.chapter1, (u) => {
  const x = 0.86 + 0.82 * Math.pow(u, 1.9);
  return [x, -1.08 + 1.98 * Math.sin(Math.min(u * 1.08, 1) * Math.PI * 0.5) - 0.06 * u * u];
});
/** 2: bends back towards the ground, but falls apart on the way. */
const broken = chapter(SITE.chapter2, (u) => {
  const a = Math.PI * (1.04 - 1.12 * u);
  return [1.24 + 0.4 * Math.cos(a), -1.08 + 1.86 * Math.pow(Math.max(Math.sin(Math.max(a, 0)), 0), 0.72) - (a < 0 ? -a * 0.4 : 0)];
});
const axis = (site: THREE.Vector3, y0: number, y1: number): Shape => (u, out) => out.set(site.x, site.y + y0 + (y1 - y0) * u, 0);
const axisProblem = axis(SITE.problem, GENERIC.nozzle - 9, GENERIC.top + 9);
const axisShuttle = axis(SITE.shuttle, -8, SHUTTLE.height + 8);

export function drawThread(th: Thread, pos: number, S: { problem: number; shuttle: number }, home: { path: THREE.CatmullRomCurve3; homeAt: number; progress(p: number): number }) {
  const p = pos - S.problem, s = pos - S.shuttle;
  if (pos < 1.04) return th.set({ from: axisProblem, opacity: 0 });

  if (pos < 1.8) {
    // The exhaust trail thins into a line, and the line becomes the chapter's drawing.
    const top = ascent(pos) + GENERIC.nozzle;
    const trail: Shape = (u, out) => out.set(0, Math.max(0, top - 700) + Math.min(top, 700) * u, 0);
    const m = ramp(1.3, 1.78, pos);
    return th.set({ from: trail, to: away, mix: m, opacity: ramp(1.04, 1.3, pos), tip: ramp(1.35, 1.6, pos) * 5, tipSize: 3.4, fray: lerpTo(1, 0.8, m), width: 2.8 });
  }
  if (p < 1) {
    const m = ramp(2.2, 2.7, pos);
    return th.set({ from: away, to: axisProblem, mix: m, fray: lerpTo(0.8, 1, m), tip: (1 - ramp(2.2, 2.4, pos)) * 5, tipSize: 3.4, dash: 0, width: 2.8 - 1.4 * m, opacity: 1 - ramp(0.42, 0.7, p) });
  }
  if (p < 2.75) {
    // Where the first stage went.
    const u = Math.pow(lin(1.74, 2.1, p), 1.15);
    return th.set({ from: fallPath, b: u, dash: 46, opacity: ramp(1.76, 1.84, p) * 0.75, width: 1.6 });
  }
  if (s < -0.8) {
    const m = ramp(2.76, 3.3, p);
    return th.set({ from: fallPath, to: broken, mix: m, dash: 46, duty: lerpTo(0.6, 1.1, m), fray: lerpTo(1, 0.56, m), opacity: 0.75 + 0.25 * m, width: 1.6 + 1.2 * m });
  }
  if (s < 1) {
    const m = ramp(-0.3, 0.2, s);
    return th.set({ from: broken, to: axisShuttle, mix: m, fray: lerpTo(0.56, 1, m), width: 2.8 - 1.4 * m, opacity: 1 - ramp(0.42, 0.7, s) });
  }
  // The way home, in the one accent colour.
  const u = home.progress(pos), lead = 13.5 / home.path.getLength();
  const way: Shape = (k, out) => { home.path.getPointAt(home.homeAt + (1 - home.homeAt) * k, out); out.y -= 3.2; };
  const b = Math.max(0, (u - lead - home.homeAt) / (1 - home.homeAt));
  th.set({ from: way, b, accent: 1, opacity: ramp(0, 0.02, b) * (1 - ramp(2.77, 2.93, s)), width: 2.6 });
}

const lerpTo = (a: number, b: number, t: number) => a + (b - a) * t;
