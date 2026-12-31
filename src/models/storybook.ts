import * as THREE from 'three';
import { around, mats, spun, type Craft } from './craft';
import { Kit, fin, lathe, place, ring, seam } from './kit';

/** Outline of the storybook rocket, from its tail to its tip: [radius, height]. */
export const storybookHull = (n = 40): [number, number][] => Array.from({ length: n + 1 }, (_, i) => {
  const k = i / n;
  return [5.6 * Math.pow(Math.sin(Math.PI * (0.16 + 0.84 * k)), 0.8) * (1 - 0.18 * k), 7 + 55 * k];
});
/** One swept fin that is also a leg: [out from the axis, height]. */
export const STORYBOOK_FIN: [number, number][] = [[4.2, 24], [6.6, 20.5], [9.6, 14.5], [11.6, 7.5], [12.4, 0], [10.9, 0], [9.6, 4], [7.4, 7.6], [3.4, 9.4]];

/** The rocket everyone drew before there were any: a cigar on swept fins. Our own shape, not one from a book or film. */
export function storybook(): Craft {
  const m = mats(), k = new Kit(), ink: number[] = [], hull = storybookHull();
  k.add(m.white, lathe(hull, 96));
  k.add(m.dark, lathe([[0.1, 7.2], [2.2, 7], [2.9, 4.6], [2.7, 4.6], [2, 6.8]], 48));
  for (const p of around(4, 0, Math.PI / 4)) k.add(m.red, spun(fin(STORYBOOK_FIN, 0.5), p.a));
  const at = (y: number) => { const i = hull.findIndex((h) => h[1] >= y), [r0, y0] = hull[i - 1], [r1, y1] = hull[i]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); };
  for (const y of [11, 25, 31, 46, 54]) ring(at(y), y, 72, ink);
  for (let i = 0; i < 6; i++) seam(at(28), 25.5, 30.5, (i / 6) * Math.PI * 2, ink, 2);
  // portholes, two of them on the side we see
  for (const [y, r] of [[39.5, 1.5], [34.5, 1.1]]) for (const a of [0.9, 0.9 + Math.PI]) k.add(m.glass, spun(place(new THREE.CylinderGeometry(r, r, 0.4, 36), at(y), y, 0, 0, 0, Math.PI / 2), a));
  return { root: new THREE.Group(), pieces: { hull: { group: k.build(), ink } }, min: 0, max: 62, k: 1 };
}
