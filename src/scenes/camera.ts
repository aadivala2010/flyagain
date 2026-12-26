import type { CameraKey } from '../engine/camera';
import { content } from '../content';
import { film, span } from '../film';
import { SITE } from './world';

const p = span('problem').start, s = span('shuttle').start;
const at = (v: { x: number; y: number; z: number }, dx = 0, dy = 0, dz = 0): [number, number, number] => [v.x + dx, v.y + dy, v.z + dz];

/** The approved first scenes. Later scenes bring their own keys. */
export const cameraKeys: CameraKey[] = [
  // 1. Opening: low and close, looking up at a waiting rocket
  { at: 0, t: at(SITE.pad, 0, 31), d: 122, az: -16, el: -9, fov: 36, shift: [0.2, 0] },
  { at: 0.82, t: at(SITE.pad, 0, 31), d: 122, az: -16, el: -9, fov: 36, shift: [0.2, 0] },
  { at: 1.12, t: at(SITE.pad, 0, 74), d: 150, az: -10, el: -14, fov: 36, shift: [0.2, 0], flow: true },
  { at: 1.45, t: at(SITE.chapter1, 0, -90), d: 260, az: -3, el: -6, fov: 30, shift: [0.08, 0], flow: true },
  // 3. Fly once
  { at: p + 0.1, t: at(SITE.problem, 0, 30), d: 120, az: -34, el: 9, shift: [0.13, 0], flow: true },
  { at: p + 0.98, t: at(SITE.problem, 0, 31.6), d: 172, az: -20, el: 3, shift: [0.13, 0] },
  { at: p + 1.7, t: at(SITE.problem, 0, 31.6), d: 172, az: -20, el: 3, shift: [0.13, 0] },
  // Close on the moment the used half is let go
  { at: p + 1.84, t: at(SITE.problem, 1, 26), d: 112, az: -28, el: 9, shift: [0.15, 0], flow: true },
  { at: p + 1.99, t: at(SITE.problem, 12, -4), d: 235, az: -16, el: 7, shift: [0.13, 0], flow: true },
  { at: p + 2.22, t: at(SITE.problem, 12, 3), d: 300, az: -8, el: 5, shift: [0.13, 0] },
  { at: p + 2.76, t: at(SITE.problem, 12, 3), d: 300, az: -8, el: 5, shift: [0.13, 0] },
  // 5. Shuttle
  { at: s + 0.1, t: at(SITE.shuttle, 0, 24), d: 124, az: 46, el: 8, shift: [0.13, 0], flow: true },
  { at: s + 0.98, t: at(SITE.shuttle, 0, 27.6), d: 146, az: 27, el: 4, shift: [0.13, 0] },
  { at: s + 1.7, t: at(SITE.shuttle, 0, 27.6), d: 146, az: 27, el: 4, shift: [0.13, 0] },
  { at: s + 1.84, t: at(SITE.shuttle, 0, 34), d: 158, az: 32, el: 0, shift: [0.13, 0], flow: true },
  // Close and low as the boosters let go, so they fall past us
  { at: s + 1.92, t: at(SITE.shuttle, 1, 66), d: 100, az: 34, el: -16, shift: [0.15, 0], flow: true },
  { at: s + 1.975, t: at(SITE.shuttle, 5, 100), d: 175, az: 20, el: -9, shift: [0.13, 0], flow: true },
  { at: s + 2.04, t: at(SITE.shuttle, 8, 92), d: 215, az: 10, el: -5, shift: [0.13, 0], flow: true },
  { at: s + 2.24, t: at(SITE.shuttle, 12, 14, 20), d: 150, az: 1, el: 1, shift: [0.13, 0], flow: true },
  { at: s + 2.39, t: at(SITE.shuttle, 8, -1, 38), d: 112, az: 1, el: 5, shift: [0.15, 0] },
  { at: s + 2.76, t: at(SITE.shuttle, 8, -1, 38), d: 112, az: 1, el: 5, shift: [0.15, 0] },
];

/** Every chapter title is seen from the same place. */
export const chapterKeys: CameraKey[] = film.filter((f) => content[f.id].kind === 'chapter').flatMap((f) => [0.2, 0.7].map((o) => (
  { at: f.start + o, t: at(SITE[f.id as keyof typeof SITE]), d: 300, az: 0, el: 0 })));
