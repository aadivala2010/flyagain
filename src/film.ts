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
/** Extra scrolling for scenes with more to show, less for the one that is a single picture. It is spent before the second hold. */
const EXTRA: Partial<Record<SceneId, number>> = { falcon: 0.3, starship: 0.5, future: -1.2 };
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
  'chapter1', 'problem',
  'chapter2', 'shuttle', 'dcx',
  'chapter3', 'spaceshipone', 'newshepard', 'electron', 'newglenn', 'longmarch',
  'chapter4', 'falcon', 'starship',
  'chapter5', 'future',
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
export const span = (id: SceneId): SceneSpan => film.find((s) => s.id === id)!;

/** Where the clicker stops: just inside each hold, so nothing is moving. */
export const stops: number[] = film.flatMap((s) =>
  s.holds.map(([a, b]) => (a === 0 ? 0 : content[s.id].kind === 'closing' ? b : a + (b - a) * 0.4)),
);

/** Chapter boundaries for the thin progress line. */
export const chapterStarts: number[] = film
  .filter((s) => content[s.id].kind === 'chapter')
  .map((s) => s.start);
