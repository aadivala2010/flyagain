import * as THREE from 'three';
import { clamp, lerp, lin, ramp } from '../engine/math';
import { Loops } from '../engine/loops';
import { Sketch, rocketStrokes, type Pt, type Stroke } from '../engine/sketch';
import type { Shape, Thread, ThreadState } from '../engine/thread';
import type { SceneId } from '../content';
import { content } from '../content';
import { film, span } from '../film';
import { GENERIC } from '../models/generic';
import { SHUTTLE } from '../models/shuttle';
import { STORYBOOK_FIN, storybookHull } from '../models/storybook';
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
const chapter = (site: THREE.Vector3, fn: (u: number) => Pt): Shape => (u, out) => {
  const [x, y] = fn(u);
  out.set(site.x + x * H, site.y + y * H, 0);
};
/** A loop that leaves the ground at (x, y) and comes back to the same spot. */
const loop = (x: number, y: number, r: number) => (u: number): Pt => [x - r * Math.sin(u * Math.PI * 2), y + r * (1 - Math.cos(u * Math.PI * 2))];
const curve = (pts: Pt[]) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'), v = new THREE.Vector3();
  return (u: number): Pt => { c.getPointAt(clamp(u), v); return [v.x, v.y]; };
};

/**
 * Chapter drawings. First the dream, all in dashes. Then the same plain rocket
 * on the same ground, five times, and each time a little more has come true.
 */
const G = -0.78, TALL = 0.52;

/** 1: it comes home, but only on paper. */
const DREAMT: Pt = [1.2, G];
const DREAM = curve([[0.52, G], [0.53, -0.2], [0.62, 0.4], [0.86, 0.74], [1.1, 0.62], [1.19, 0.4], [1.2, 0.2]]);
const dreamt = chapter(SITE.dream, DREAM);
/** 2: it leaves for good. Where rockets stood there are only empty outlines. */
const AWAY: Pt = [1.56, 0.3];
const away = chapter(SITE.chapter1, curve([[1.36, G], [1.37, -0.45], [1.43, -0.05], [AWAY[0] + 0.012, AWAY[1] + 0.03]]));
/** 3: it comes back, but falls over. The way home breaks up. */
const TOPPLE = 0.62, FELL: Pt = [1.3, G + 0.08];
const broken = chapter(SITE.chapter2, curve([[0.6, G], [0.63, -0.15], [0.8, 0.5], [1.07, 0.74], [1.36, 0.52], [1.55, 0.1], [1.6, -0.24]]));
/** 4: it stands where it landed. */
const STAND: Pt = [1.5, G];
const LANDED = curve([[1.1, G], [1.11, -0.2], [1.17, 0.42], [1.3, 0.74], [1.43, 0.42], [1.495, 0], [1.5, G + TALL]]);
const landed = chapter(SITE.chapter3, LANDED);
/** 5: the same rocket, flight after flight. */
const HOME: Pt = [0.95, G], RING = (i: number) => 0.3 + 0.06 * i;
const again = chapter(SITE.chapter4, loop(...HOME, RING(0)));
/** 6: it stands on another world. Only a plan, so the way there and back is dashed. */
const WORLD = { x: 1.24, y: -2.08, r: 1.48 }, MOONED: Pt = [WORLD.x, WORLD.y + WORLD.r], EARTH = { x: 0.74, y: 0.55, r: 0.15 };
const NOSE: Pt = [MOONED[0], MOONED[1] + TALL];
const FURTHER = curve([[0.9, 0.6], [1.08, 0.64], [1.23, 0.5], [1.285, 0.24], NOSE, [1.17, 0.13], [1.03, 0.3], [0.84, 0.44]]);
const further = chapter(SITE.chapter5, FURTHER);
/** How far along a path something is truest: where the way home begins. */
const where = (f: (u: number) => Pt, score: (p: Pt) => number) => { let best = -1e9, at = 0; for (let i = 0; i <= 500; i++) { const s = score(f(i / 500)); if (s > best) { best = s; at = i / 500; } } return at; };

const arc = (x: number, y: number, rx: number, ry: number, a: number, b: number, n = 48): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + rx * Math.cos(t), y + ry * Math.sin(t)]; });
const ground = (x0: number, x1: number): Stroke => ({ pts: [[x0, G], [x1, G]], from: 0, to: 0.4, alpha: 0.6 });
const crater = (x: number, down: number, r: number): Stroke => ({ pts: arc(x, WORLD.y + Math.sqrt(WORLD.r ** 2 - (x - WORLD.x) ** 2) - down, r, r * 0.26, 0, Math.PI * 2), from: 0.35, to: 0.7, alpha: 0.6 });
/** The storybook rocket, flat: hull, a fin each side and one facing us, and two portholes. */
const storybook = ([x, y]: Pt, h: number): Stroke[] => {
  const k = h / 62, at = ([a, b]: Pt): Pt => [x + a * k, y + b * k], flip = (p: Pt[]) => p.map(([a, b]): Pt => [-a, b]), hull = storybookHull();
  return [
    [...hull, ...flip([...hull].reverse()), hull[0]], STORYBOOK_FIN, flip(STORYBOOK_FIN), [[0, 22], [0.7, 16], [0.8, 0], [-0.8, 0], [-0.7, 16], [0, 22]] as Pt[],
    arc(0, 41, 1.9, 1.9, 0, Math.PI * 2, 28), arc(0, 34, 1.4, 1.4, 0, Math.PI * 2, 24),
  ].map((pts, i): Stroke => ({ pts: pts.map(at), dash: 0.022, from: i ? 0.4 : 0.1, to: i ? 1 : 0.7 }));
};
const DRAWN: [SceneId, Stroke[]][] = [
  ['dream', [ground(0.4, 1.72), ...storybook(DREAMT, 0.98)]],
  ['chapter1', [
    ground(0.7, 1.7),
    ...[0.84, 1.1, 1.36].flatMap((x, i) => rocketStrokes(x, G, TALL, { dash: 0.022, alpha: 0.42 + 0.14 * i, from: 0.1 + 0.12 * i, to: 0.55 + 0.12 * i })),
    ...rocketStrokes(...AWAY, TALL, { tilt: 0.34, from: 0.45, to: 1 }),
  ]],
  ['chapter2', [ground(0.42, 1.72), ...rocketStrokes(...FELL, TALL, { tilt: TOPPLE, legs: true, from: 0.4, to: 1 })]],
  ['chapter3', [ground(1.05, 1.72), ...rocketStrokes(...STAND, TALL, { legs: true, from: 0.3, to: 1 })]],
  ['chapter4', [ground(0.2, 1.72), ...rocketStrokes(...HOME, TALL, { legs: true, from: 0.1, to: 0.7 })]],
  ['chapter5', [
    { pts: arc(WORLD.x, WORLD.y, WORLD.r, WORLD.r, 2.06, 1.0, 96), from: 0, to: 0.5, alpha: 0.75 },
    crater(0.92, 0.07, 0.075), crater(1.46, 0.09, 0.1), crater(1.16, 0.16, 0.05), crater(1.7, 0.05, 0.04),
    ...rocketStrokes(...MOONED, TALL, { legs: true, from: 0.3, to: 0.9 }),
    { pts: arc(EARTH.x, EARTH.y, EARTH.r, EARTH.r, 0, Math.PI * 2), from: 0.2, to: 0.7 },
    // a globe: the equator, two parallels and two meridians
    ...[0, 0.5, -0.5].map((k): Stroke => ({ pts: arc(EARTH.x, EARTH.y + EARTH.r * k, EARTH.r * Math.sqrt(1 - k * k), EARTH.r * 0.16, Math.PI, Math.PI * 2), from: 0.4, to: 0.8, alpha: 0.55 })),
    ...[0.42].flatMap((k) => [1, -1].map((s): Stroke => ({ pts: arc(EARTH.x, EARTH.y, EARTH.r * k * s, EARTH.r, -Math.PI / 2, Math.PI / 2), from: 0.4, to: 0.8, alpha: 0.55 }))),
  ]],
];

export interface Extras { group: THREE.Group; update(pos: number): void }
export function chapterDrawings(): Extras {
  const group = new THREE.Group();
  const on = (site: THREE.Vector3) => ([x, y]: Pt) => new THREE.Vector3(site.x + x * H, site.y + y * H, 0);
  const all = DRAWN.map(([id, strokes]) => ({ at: span(id).start, s: new Sketch(strokes, on(SITE[id as keyof typeof SITE])) }));
  const many = new Loops(9, (i, u, o) => { o.copy(on(SITE.chapter4)(loop(...HOME, RING(i))(u))); }, { width: 2.4, fade: 0.5 });
  group.add(many.mesh, ...all.map((a) => a.s.mesh));
  const loops = span('chapter4').start;
  return {
    group,
    update(pos) {
      for (const { at, s } of all) s.set(ramp(-0.2, 0.2, pos - at), 1 - ramp(0.72, 0.9, pos - at));
      many.set(ramp(-0.12, 0.26, pos - loops), 1 - ramp(0.72, 0.9, pos - loops), 3);
    },
  };
}

/** How the line looks by the time it has reached a scene. */
const ARRIVE: Record<string, Partial<ThreadState>> = { example: { width: 1.4 }, closing: { width: 2.6, accent: 1 } };

interface Beat { arrive: ThreadState; leave(t: number): ThreadState }
const CHAPTER: Partial<Record<SceneId, ThreadState>> = {
  dream: { from: dreamt, homeAt: where(DREAM, (p) => p[1]), dash: 40, width: 2.6 },
  chapter1: { from: away, width: 2.8 },
  chapter2: { from: broken, fray: 0.5, width: 2.8 },
  chapter3: { from: landed, homeAt: where(LANDED, (p) => p[1]), width: 2.8 },
  chapter4: { from: again, homeAt: 0.5, width: 2.4 },
  chapter5: { from: further, homeAt: where(FURTHER, (p) => -Math.hypot(p[0] - NOSE[0], p[1] - NOSE[1])), dash: 46, width: 2.6 },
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
  for (const [id, e] of Object.entries(examples)) beats[id as SceneId] = { arrive: e!.direct ? e!.thread(0) : { from: e!.axis }, leave: (t) => e!.thread(t) };
  for (const [id, s] of Object.entries(CHAPTER)) beats[id as SceneId] = { arrive: s!, leave: () => s! };

  /** When each scene lets go of the line, and when the next one has it. */
  const release = (i: number) => { const s = film[i], k = content[s.id].kind; return s.start + (k === 'opening' ? 1.3 : k === 'chapter' ? 0.7 : s.length - 0.24); };
  const grab = (i: number) => film[i].start + (content[film[i].id].kind === 'chapter' ? 0.18 : 0.12);

  const alone = (i: number, pos: number): ThreadState => {
    const s = film[i], t = pos - s.start, b = beats[s.id]!, kind = content[s.id].kind;
    if (kind === 'example' && t < 1 && !examples[s.id]?.direct) return { ...b.arrive, width: 1.4, opacity: 1 - ramp(0.42, 0.7, t) };
    return b.leave(t);
  };
  return (th: Thread, pos: number) => {
    let i = film.length - 1;
    while (i > 0 && pos < release(i - 1)) i--;
    // `i` is the scene that owns the line, or is taking hold of it.
    if (i > 0 && pos < grab(i)) return th.set(blend(alone(i - 1, pos), { ...ARRIVE[content[film[i].id].kind], ...beats[film[i].id]!.arrive }, ramp(release(i - 1), grab(i), pos)));
    th.set(alone(i, pos));
  };
}
