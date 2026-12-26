/**
 * Every word on screen lives in this file.
 *
 * Edit the text freely. Keep example sentences to 15 words or fewer so they
 * can be read from the back of a room. `at` names a point on the model and is
 * the only thing here that is not text.
 */

export interface Callout {
  /** Small grey line. */
  label: string;
  /** Larger white line. */
  value: string;
  /** Anchor point on the model (do not rename). */
  at: string;
}

export interface OpeningCopy { kind: 'opening'; lines: string[] }
export interface ChapterCopy { kind: 'chapter'; number: string; title: string[] }
export interface ExampleCopy {
  kind: 'example';
  name: string[];
  year: string;
  /** How far it went: "Orbital", "Suborbital", "Test hops"... */
  reach: string;
  sentence: string;
  /** Shown in the first hold, beside the finished rocket. */
  callouts: Callout[];
  /** Shown in the second hold, once it has come home (or been lost). */
  after: Callout[];
  /** Label on the height bracket, if the height is verified. */
  height?: string;
}
export type Copy = OpeningCopy | ChapterCopy | ExampleCopy;

export const content = {
  opening: {
    kind: 'opening',
    lines: ['Reusable', 'Rockets'],
  },

  chapter1: { kind: 'chapter', number: '1', title: ['The Problem'] },

  problem: {
    kind: 'example',
    name: ['Fly once,', 'throw away'],
    year: '',
    reach: '',
    sentence: 'Traditional rockets fly once. Stages fall into the ocean or burn up.',
    callouts: [
      { label: 'Upper stage', value: 'Burns up', at: 'upper' },
      { label: 'First stage', value: 'Falls into the ocean', at: 'lower' },
    ],
    after: [
      { label: 'Next launch', value: 'New tanks', at: 'tanks' },
      { label: 'Next launch', value: 'New engines', at: 'engines' },
    ],
  },

  chapter2: { kind: 'chapter', number: '2', title: ['First Tries'] },

  shuttle: {
    kind: 'example',
    name: ['Space', 'Shuttle'],
    year: '1981',
    reach: 'Orbital',
    sentence: 'The orbiter flew again and again, but each return meant months of work.',
    callouts: [
      { label: 'Fuel tank', value: 'Lost every flight', at: 'tank' },
      { label: 'Boosters', value: 'Recovered, reused', at: 'booster' },
      { label: 'Orbiter', value: 'Reused', at: 'orbiter' },
    ],
    after: [
      { label: 'Planned turnaround', value: '160 hours', at: 'fin' },
      { label: 'Actual average', value: '87 days', at: 'engines' },
    ],
    height: '56 m',
  },
} satisfies Record<string, Copy>;

export type SceneId = keyof typeof content;
