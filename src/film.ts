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

const LENGTH = { opening: 1.5, chapter: 1, example: 3 } as const;
const HOLDS: Record<keyof typeof LENGTH, [number, number][]> = {
  opening: [[0, 0.8]],
  chapter: [[0.3, 0.7]],
  example: [[1, 1.7], [2.4, 2.75]],
};

/** Exact running order. */
const ORDER: SceneId[] = ['opening', 'chapter1', 'problem', 'chapter2', 'shuttle'];

let cursor = 0;
export const film: SceneSpan[] = ORDER.map((id) => {
  const kind = content[id].kind;
  const start = cursor;
  cursor += LENGTH[kind];
  return {
    id,
    start,
    length: LENGTH[kind],
    holds: HOLDS[kind].map(([a, b]) => [start + a, start + b]),
  };
});

export const filmLength = cursor;
export const span = (id: SceneId): SceneSpan => film.find((s) => s.id === id)!;

/** Where the clicker stops: just inside each hold, so nothing is moving. */
export const stops: number[] = film.flatMap((s) =>
  s.holds.map(([a, b]) => (a === 0 ? 0 : a + (b - a) * 0.4)),
);

/** Chapter boundaries for the thin progress line. */
export const chapterStarts: number[] = film
  .filter((s) => content[s.id].kind === 'chapter')
  .map((s) => s.start);
