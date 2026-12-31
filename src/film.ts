import { content, type SceneId } from './content';

/**
 * The scroll map. One unit is one screen height of scrolling.
 * Everything in the film is a pure function of this position.
 */
export interface SceneSpan {
  id: SceneId;
  start: number;
  length: number;
  /** Still, readable zones, in absolute units. */
  holds: [number, number][];
}

const LENGTH = { opening: 1.5, chapter: 1, example: 3, finale: 4, closing: 2 } as const;
/** Extra scrolling for scenes with more to show, less for those that are a single picture. It is spent before the second hold. */
const EXTRA: Partial<Record<SceneId, number>> = { falcon: 0.3, starship: 0.5, howto: -1.2, future: -1.2, ahead: -1.2 };
const HOLDS: Record<keyof typeof LENGTH, [number, number][]> = {
  opening: [[0, 0.8]],
  chapter: [[0.3, 0.7]],
  example: [[1, 1.7], [2.4, 2.75]],
  finale: [[1.5, 2.24], [3.4, 3.75]],
  closing: [[1.2, 2]],
};

/** Exact running order. */
const ORDER: SceneId[] = [
  'opening',
  'dream', 'fiction',
  'chapter1', 'problem', 'howto',
  'chapter2', 'shuttle', 'dcx',
  'chapter3', 'spaceshipone', 'newshepard', 'electron', 'newglenn', 'longmarch',
  'chapter4', 'falcon', 'uses', 'starship', 'jobs',
  'chapter5', 'future', 'ahead',
  'finale',
  'closing',
];

let cursor = 0;
export const film: SceneSpan[] = ORDER.map((id) => {
  const kind = content[id].kind;
  const start = cursor;
  const extra = EXTRA[id] ?? 0;
  cursor += LENGTH[kind] + extra;
  return {
    id,
    start,
    length: LENGTH[kind] + extra,
    holds: HOLDS[kind].map(([a, b], i): [number, number] => [start + a + (i ? extra : 0), start + b + (i ? extra : 0)]).slice(extra < 0 ? 1 : 0),
  };
});

export const filmLength = cursor;

/** How many times more scrolling every launch and landing takes. Raise it for slower flights. */
const SLOW = 2.5;
/** The flights: from one still zone to the next. The opening's launch runs into the first chapter. */
const flights = film.flatMap((s, i): [number, number][] => {
  if (s.id === 'uses' || s.id === 'jobs') return []; // no launch or landing to slow down
  const h = content[s.id].kind === 'opening' ? [...s.holds, ...film[i + 1].holds] : s.holds;
  return h.slice(1).map(([a], k) => [h[k][1], a]);
});
/** Film position to scroll position, in screens. */
export const toScroll = (pos: number) => flights.reduce((s, [a, b]) => s + (SLOW - 1) * Math.min(Math.max(pos - a, 0), b - a), pos);
/** Scroll position to film position: the exact inverse. */
export const toFilm = (scroll: number) => flights.reduce((p, [a, b]) => p - (SLOW - 1) * Math.min(Math.max(p - a, 0) / SLOW, b - a), scroll);
export const scrollLength = toScroll(filmLength);
export const span = (id: SceneId): SceneSpan => film.find((s) => s.id === id)!;

/** Where the clicker stops: just inside each hold, so nothing is moving. */
export const stops: number[] = film.flatMap((s) =>
  s.holds.map(([a, b]) => (a === 0 ? 0 : content[s.id].kind === 'closing' ? b : a + (b - a) * 0.4)),
);

/** Chapter boundaries for the thin progress line. */
export const chapterStarts: number[] = film
  .filter((s) => content[s.id].kind === 'chapter')
  .map((s) => s.start);
