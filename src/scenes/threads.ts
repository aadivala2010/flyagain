import * as THREE from 'three';
import { clamp, lerp, lin, ramp } from '../engine/math';
import { Loops } from '../engine/loops';
import type { Shape, Thread, ThreadState } from '../engine/thread';
import type { SceneId } from '../content';
import { content } from '../content';
import { film, span } from '../film';
import { GENERIC } from '../models/generic';
import { SHUTTLE } from '../models/shuttle';
import { axisLine, type Example } from './flight';
import { ascent } from './opening';
import { fallPath } from './problem';
import { SITE } from './world';

/**
 * The thread through the film. Every scene says what the line looks like when
 * it arrives and while it is on stage; the joins between scenes are morphs.
 */

/** Half the visible height at a chapter camera (300 m away, 28 degree lens). */
const H = 300 * Math.tan((14 * Math.PI) / 180);
const chapter = (site: THREE.Vector3, fn: (u: number) => [number, number]): Shape => (u, out) => {
  const [x, y] = fn(u);
  out.set(site.x + x * H, site.y + y * H, 0);
};
/** A loop that leaves the ground at (x, y) and comes back to the same spot. */
const loop = (x: number, y: number, r: number) => (u: number): [number, number] => [x - r * Math.sin(u * Math.PI * 2), y + r * (1 - Math.cos(u * Math.PI * 2))];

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
/** 3: closes for the first time. */
const closed = chapter(SITE.chapter3, loop(0.98, -0.26, 0.56));
/** 4: closes again and again. 5: the loops reach further out, drawn as plans. */
const R4 = (i: number) => 0.18 + 0.0725 * i, R5 = (i: number) => 0.13 * Math.pow(1.46, i);
const again = loop(0.98, -0.86, R4(0)), further = loop(1.12, -0.26, R5(0));

export interface Extras { group: THREE.Group; update(pos: number): void }
export function chapterLoops(): Extras {
  const group = new THREE.Group();
  const four = new Loops(9, (i, u, o) => { const [x, y] = loop(0.98, -0.86, R4(i))(u); o.set(SITE.chapter4.x + x * H, SITE.chapter4.y + y * H, 0); }, { width: 2.4, fade: 0.55 });
  const five = new Loops(8, (i, u, o) => { const [x, y] = loop(1.12, -0.26, R5(i))(u); o.set(SITE.chapter5.x + x * H, SITE.chapter5.y + y * H, 0); }, { width: 2.4, fade: 0.5, dashFrom: 3, steps: 240 });
  group.add(four.mesh, five.mesh);
  const a = span('chapter4').start, b = span('chapter5').start;
  const run = (l: Loops, t: number) => l.set(ramp(0.0, 0.34, t), 1 - ramp(0.7, 0.92, t), 3);
  return { group, update(pos) { run(four, pos - a); run(five, pos - b); } };
}

/** How the line looks by the time it has reached a scene. */
const ARRIVE: Record<string, Partial<ThreadState>> = { example: { width: 1.4 }, closing: { width: 2.6, accent: 1 } };

interface Beat { arrive: ThreadState; leave(t: number): ThreadState }
const CHAPTER: Partial<Record<SceneId, ThreadState>> = {
  chapter1: { from: away, fray: 0.8, tip: 5, tipSize: 3.4, width: 2.8 },
  chapter2: { from: broken, fray: 0.56, width: 2.8 },
  chapter3: { from: closed, homeAt: 0.5, width: 2.8 },
  chapter4: { from: chapter(SITE.chapter4, again), homeAt: 0.5, width: 2.4 },
  chapter5: { from: chapter(SITE.chapter5, further), homeAt: 0.5, width: 2.4 },
};

const full = (s: ThreadState) => ({ a: 0, b: 1, opacity: 1, accent: 0, homeAt: 1, dash: 0, duty: 0.6, fray: 1, tip: 0, tipSize: 1, width: 1.6, ...s });
function blend(p: ThreadState, q: ThreadState, m: number): ThreadState {
  const a = full(p), b = full(q);
  if (m <= 0) return a;
  if (m >= 1) return b;
  const k = (f: 'a' | 'b' | 'opacity' | 'accent' | 'homeAt' | 'fray' | 'tip' | 'width') => lerp(a[f], b[f], m);
  return {
    from: a.from, to: b.from, mix: m, a: k('a'), b: k('b'), opacity: k('opacity'), accent: k('accent'), fray: k('fray'), tip: k('tip'), width: k('width'),
    homeAt: a.homeAt >= 1 && b.homeAt >= 1 ? 1 : k('homeAt'),
    dash: a.dash || b.dash, duty: lerp(a.dash ? a.duty : 1.1, b.dash ? b.duty : 1.1, m), tipSize: Math.max(a.tipSize, b.tipSize),
  };
}

export interface ShuttleHome { path: THREE.CatmullRomCurve3; homeAt: number; progress(p: number): number }

export function threadScript(examples: Partial<Record<SceneId, Example>>, shuttle: ShuttleHome) {
  const problemAxis = axisLine(SITE.problem, GENERIC.nozzle - 9, GENERIC.top + 9), shuttleAxis = axisLine(SITE.shuttle, -8, SHUTTLE.height + 8);
  const shuttleStart = span('shuttle').start, lead = 13.5 / shuttle.path.getLength();
  const way: Shape = (k, out) => { shuttle.path.getPointAt(shuttle.homeAt + (1 - shuttle.homeAt) * k, out); out.y -= 3.2; };

  const beats: Partial<Record<SceneId, Beat>> = {
    opening: {
      arrive: { from: problemAxis, opacity: 0 },
      // The exhaust trail thins into a line.
      leave: (t) => {
        const top = ascent(t) + GENERIC.nozzle;
        return { from: (u, out) => out.set(0, Math.max(0, top - 700) + Math.min(top, 700) * u, 0), opacity: ramp(1.04, 1.3, t), width: 2.8 };
      },
    },
    problem: {
      arrive: { from: problemAxis },
      leave: (t) => ({ from: fallPath, b: Math.pow(lin(1.74, 2.1, t), 1.15), dash: 46, opacity: ramp(1.76, 1.84, t) * 0.75, width: 1.6 }),
    },
    shuttle: {
      arrive: { from: shuttleAxis },
      leave: (t) => {
        const b = clamp((shuttle.progress(shuttleStart + t) - lead - shuttle.homeAt) / (1 - shuttle.homeAt));
        return { from: way, b, accent: 1, opacity: ramp(0, 0.02, b), width: 2.6 };
      },
    },
  };
  for (const [id, e] of Object.entries(examples)) beats[id as SceneId] = { arrive: { from: e!.axis }, leave: (t) => e!.thread(t) };
  for (const [id, s] of Object.entries(CHAPTER)) beats[id as SceneId] = { arrive: s!, leave: () => s! };

  /** When each scene lets go of the line, and when the next one has it. */
  const release = (i: number) => { const s = film[i], k = content[s.id].kind; return s.start + (k === 'opening' ? 1.3 : k === 'chapter' ? 0.7 : s.length - 0.24); };
  const grab = (i: number) => film[i].start + (content[film[i].id].kind === 'chapter' ? 0.28 : 0.2);

  const alone = (i: number, pos: number): ThreadState => {
    const s = film[i], t = pos - s.start, b = beats[s.id]!, kind = content[s.id].kind;
    if (kind === 'example' && t < 1) return { ...b.arrive, width: 1.4, opacity: 1 - ramp(0.42, 0.7, t) };
    return b.leave(t);
  };
  return (th: Thread, pos: number) => {
    let i = film.length - 1;
    while (i > 0 && pos < release(i - 1)) i--;
    // `i` is the scene that owns the line, or is taking hold of it.
    if (i > 0 && pos < grab(i)) return th.set(blend(alone(i - 1, pos), { ...beats[film[i].id]!.arrive, ...ARRIVE[content[film[i].id].kind] }, ramp(release(i - 1), grab(i), pos)));
    th.set(alone(i, pos));
  };
}
