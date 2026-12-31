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

export interface OpeningCopy { kind: 'opening'; lines: string[]; tagline: string }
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
  /** Shown in the second hold, written right beside points of a drawing. `value` is the step, `label` explains it. */
  steps?: Callout[];
  /** Where the facts come from: small, bottom left. */
  source?: string;
  /** Label on the height bracket, if the height is verified. */
  height?: string;
}
export interface ClosingCopy { kind: 'closing'; lines: string[]; sources: string; credits: string }
export interface FinaleCopy {
  kind: 'finale';
  /** Over the line-up, then over the landings. */
  first: { name: string; sentence: string };
  then: { name: string; sentence: string };
  /** One name under each craft. `back` ones also fly, land and keep their name. */
  names: { text: string; at: string; back?: boolean }[];
}
export type Copy = OpeningCopy | ChapterCopy | ExampleCopy | FinaleCopy | ClosingCopy;

export const content = {
  opening: {
    kind: 'opening',
    lines: ['Reusable', 'Rockets'],
    tagline: 'Once science fiction. Now real.',
  },

  dream: { kind: 'chapter', number: '1', title: ['Science', 'Fiction'] },

  fiction: {
    kind: 'example',
    name: ['The dream'],
    year: '1865\u20131954',
    reach: 'Fiction',
    sentence: 'Storybook rockets flew to the Moon, landed upright and came home.',
    callouts: [
      { label: 'Jules Verne, 1865', value: 'A Moon trip from Florida', at: 'nose' },
      { label: 'Tintin, 1954', value: 'Flips, then engine brakes', at: 'body' },
      { label: 'Destination Moon, 1950', value: 'Lands tail first', at: 'fin' },
    ],
    after: [
      { label: 'In fiction, 1950', value: 'Landed upright', at: 'story' },
      { label: 'Falcon 9, 2015', value: 'Did it for real', at: 'real' },
    ],
    source: 'Verne, From the Earth to the Moon (1865). Destination Moon, film (1950). Herg\u00e9, Explorers on the Moon (1954).',
  },

  chapter1: { kind: 'chapter', number: '2', title: ['The Problem'] },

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

  howto: {
    kind: 'example',
    name: ['The fix:', 'fly it home'],
    year: '',
    reach: '',
    sentence: 'Save some fuel, turn around, and use the engines as brakes.',
    callouts: [],
    after: [],
    steps: [
      { label: 'The top part flies on', value: '1  Separate', at: 'separate' },
      { label: 'Small jets turn it around', value: '2  Flip', at: 'flip' },
      { label: 'Engines push against the fall', value: '3  Slow down', at: 'slow' },
      { label: 'Fins guide it', value: '4  Steer', at: 'steer' },
      { label: 'One last burn, legs out', value: '5  Land', at: 'land' },
    ],
    source: 'Blackmore, \u201cAutonomous Precision Landing of Space Rockets,\u201d National Academies (2016). Simplified, not to scale.',
  },

  chapter2: { kind: 'chapter', number: '3', title: ['First Tries'] },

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
      { label: 'Average by 1991', value: 'About 160 days', at: 'engines' },
    ],
    source: 'NASA, STS Ground Operations (NTRS 19850008617). GAO, Space Shuttle report NSIAD-92-32 (1991).',
    height: '56 m',
  },

  dcx: {
    kind: 'example',
    name: ['DC-X'],
    year: '1993',
    reach: 'Test hops',
    sentence: 'It took off, hovered and landed upright. It never went to space.',
    callouts: [
      { label: 'Body flaps', value: 'Helped it steer', at: 'flap' },
      { label: 'Engines', value: 'Four, burning hydrogen', at: 'engine' },
      { label: 'Legs', value: 'Four', at: 'leg' },
    ],
    after: [
      { label: 'First hop', value: '59 seconds', at: 'top' },
      { label: '24 days later', value: 'Flew again', at: 'leg' },
    ],
    source: 'Wikipedia, \u201cMcDonnell Douglas DC-X.\u201d',
    height: '12 m',
  },

  chapter3: { kind: 'chapter', number: '4', title: ['Breakthroughs'] },

  spaceshipone: {
    kind: 'example',
    name: ['SpaceShip', 'One'],
    year: '2004',
    reach: 'Suborbital',
    sentence: 'A private spaceplane reached space twice in five days.',
    callouts: [
      { label: 'Cabin', value: 'One pilot on board', at: 'cabin' },
      { label: 'Highest flight', value: '112 km', at: 'wing' },
      { label: 'Engine', value: 'Burns rubber', at: 'engine' },
    ],
    after: [
      { label: 'Tail', value: 'Folds up as a brake', at: 'tail' },
      { label: 'Then', value: 'Glides to a runway', at: 'nose' },
    ],
    source: 'Wikipedia, \u201cSpaceShipOne.\u201d',
  },

  newshepard: {
    kind: 'example',
    name: ['New', 'Shepard'],
    year: '2015',
    reach: 'Suborbital',
    sentence: 'It went to space, landed upright, then flew again two months later.',
    callouts: [
      { label: 'Capsule', value: 'Rides on top', at: 'capsule' },
      { label: 'Ring fin', value: 'Keeps it steady', at: 'ring' },
      { label: 'Engine', value: 'One, burning hydrogen', at: 'engine' },
    ],
    after: [
      { label: 'Capsule', value: 'Lands by parachute', at: 'capsule' },
      { label: 'Booster', value: 'Lands on its engine', at: 'booster' },
    ],
    source: 'Space.com, \u201cBlue Origin Launches Rocket Into Space and Lands It Safely for 2nd Time\u201d (Jan 2016).',
  },

  electron: {
    kind: 'example',
    name: ['Electron'],
    year: '2020\u20132023',
    reach: 'Orbital',
    sentence: 'Boosters parachuted into the sea. One recovered engine flew again.',
    callouts: [
      { label: 'Upper stage', value: 'Not recovered', at: 'upper' },
      { label: 'Body', value: 'Carbon fiber', at: 'body' },
      { label: 'Engines', value: 'Nine', at: 'engine' },
    ],
    after: [
      { label: 'One engine', value: 'Flew again in 2023', at: 'one' },
      { label: 'Booster', value: 'Recovered, not reflown', at: 'booster' },
    ],
    source: 'Space.com, \u201cRocket Lab launches booster with preflown engine for 1st time\u201d (Aug 2023).',
  },

  newglenn: {
    kind: 'example',
    name: ['New Glenn'],
    year: '2025',
    reach: 'Orbital',
    sentence: 'A booster built for orbital missions landed on a ship.',
    callouts: [
      { label: 'Upper stage', value: 'Not recovered', at: 'upper' },
      { label: 'Booster', value: 'Comes back', at: 'booster' },
      { label: 'Engines', value: 'Seven, burning methane', at: 'engine' },
    ],
    after: [
      { label: 'Same booster', value: 'Flew again in 2026', at: 'booster' },
      { label: 'Landing ship', value: '600 km offshore', at: 'ship' },
    ],
    source: 'Space.com, \u201cBlue Origin reuses huge New Glenn rocket for 1st time\u201d (Apr 2026). Wikipedia, \u201cNew Glenn.\u201d',
    height: '98 m',
  },

  longmarch: {
    kind: 'example',
    name: ['Long March', '10B'],
    year: '2026',
    reach: 'Orbital',
    sentence: 'No landing legs. A net on a ship caught the booster.',
    callouts: [
      { label: 'Upper stage', value: 'Not recovered', at: 'upper' },
      { label: 'Hooks', value: 'Grab the net', at: 'hook' },
      { label: 'Landing legs', value: 'None', at: 'base' },
    ],
    after: [
      { label: 'Net', value: 'Steel cables', at: 'net' },
      { label: 'Booster, caught', value: 'Not yet reflown', at: 'booster' },
    ],
    source: 'Astronomy, \u201cChina catches its first reusable booster\u201d (2026). Checked December 2026.',
  },

  chapter4: { kind: 'chapter', number: '5', title: ['The New', 'Normal'] },

  falcon: {
    kind: 'example',
    name: ['Falcon 9'],
    year: 'Since 2015',
    reach: 'Orbital',
    sentence: 'Landing is routine. Single boosters have flown more than 30 times.',
    callouts: [
      { label: 'Upper stage', value: 'Not recovered', at: 'upper' },
      { label: 'Grid fins', value: 'Steer it down', at: 'grid' },
      { label: 'Legs', value: 'Fold out to land', at: 'leg' },
    ],
    after: [
      { label: 'Each loop', value: 'One flight', at: 'loop' },
      { label: 'One booster', value: '37 flights', at: 'booster' },
    ],
    source: 'Wikipedia, \u201cList of Falcon 9 first-stage boosters.\u201d Checked December 2026.',
    height: '70 m',
  },

  uses: {
    kind: 'example',
    name: ['What it', 'carries'],
    year: 'Today',
    reach: 'Falcon 9',
    sentence: 'Reused boosters launch satellites, crews and cargo, at far lower prices.',
    callouts: [
      { label: 'Satellites', value: 'Internet from orbit', at: 'satellite' },
      { label: 'Crews, since 2021', value: 'Ride reused boosters', at: 'crew' },
      { label: 'Cargo', value: 'Space station supplies', at: 'cargo' },
    ],
    after: [
      { label: 'Space Shuttle, per kg', value: '$54,500', at: 'shuttle' },
      { label: 'Falcon 9, per kg', value: '$2,720', at: 'falcon' },
    ],
    source: 'Jones, NASA Ames, ICES-2018-81: cost to low Earth orbit. Reuse is one reason for the drop, not the only one.',
  },

  starship: {
    kind: 'example',
    name: ['Starship'],
    year: '2026',
    reach: 'Orbital',
    sentence: 'Both stages were caught. Flying both again routinely is still ahead.',
    callouts: [
      { label: 'Ship', value: 'Comes back too', at: 'ship' },
      { label: 'Booster', value: '33 engines', at: 'booster' },
    ],
    after: [
      { label: 'Ship', value: 'Caught Dec 22', at: 'ship' },
      { label: 'Booster', value: 'Caught Dec 21', at: 'booster' },
    ],
    source: 'ABC News, \u201cSpaceX completes historic \u2018double catch\u2019\u201d (Dec 2026).',
    height: '124 m',
  },

  jobs: {
    kind: 'example',
    name: ['What it', 'does'],
    year: 'Now and next',
    reach: 'Starship',
    sentence: 'It already launches Starlink satellites. Moon and Mars landings are still plans.',
    callouts: [
      { label: 'Starlink, internet from space', value: '10 times the old capacity', at: 'open' },
      { label: 'First load, Sept 2026', value: '26 satellites', at: 'packed' },
      { label: 'Slot in the side', value: 'Slides them out', at: 'slot' },
    ],
    after: [
      { label: 'Mars', value: 'No crew at first', at: 'mars' },
      { label: 'Moon version, called HLS', value: 'Built to land astronauts', at: 'hls' },
      { label: 'Elevator', value: 'Carries crew 35 m down', at: 'lift' },
    ],
    source: 'Light Reading (Sept 2026). NASA and its Inspector General (2026). The Sun Daily (Dec 2026). NASA also funds a Blue Origin lander.',
  },

  chapter5: { kind: 'chapter', number: '6', title: ['What\u2019s Next'] },

  future: {
    kind: 'example',
    name: ['Future', 'plans'],
    year: '',
    reach: '',
    sentence: 'Recover every stage, refly fast, and go farther.',
    callouts: [],
    after: [
      { label: 'Mars', value: 'No date yet', at: 'mars' },
      { label: 'Moon, with crew', value: 'Landing planned 2028', at: 'moon' },
    ],
    source: 'NASA, Artemis IV plan (2026). Distances and sizes not to scale.',
  },

  ahead: {
    kind: 'example',
    name: ['The road', 'ahead'],
    year: '',
    reach: '',
    sentence: 'Two steps are planned. Two are our predictions.',
    callouts: [],
    after: [],
    steps: [
      { label: 'Prediction: after that', value: 'Reused ships reach Mars', at: 'mars' },
      { label: 'Prediction: 2030s', value: 'Whole rockets refly routinely', at: 'reuse' },
      { label: 'Planned: 2028', value: 'Crew lands on the Moon', at: 'moon' },
      { label: 'Planned: 2027', value: 'Starships refuel in orbit', at: 'refuel' },
    ],
    source: 'NASA schedule for Artemis IV and the Starship propellant transfer test (Oct 2026). Dates may slip.',
  },

  finale: {
    kind: 'finale',
    first: { name: 'True size', sentence: 'Every real craft in this story, side by side at one scale.' },
    then: { name: 'Home again', sentence: 'Four landed on their legs. Two were caught. All came back upright.' },
    names: [
      { text: 'SpaceShipOne', at: 'spaceshipone' },
      { text: 'DC-X', at: 'dcx', back: true },
      { text: 'Electron', at: 'electron' },
      { text: 'New Shepard', at: 'newshepard', back: true },
      { text: 'Space Shuttle', at: 'shuttle' },
      { text: 'Falcon 9', at: 'falcon', back: true },
      { text: 'Long March 10B', at: 'longmarch', back: true },
      { text: 'New Glenn', at: 'newglenn', back: true },
      { text: 'Starship', at: 'starship', back: true },
    ],
  },

  closing: {
    kind: 'closing',
    lines: ['Fly', 'Again'],
    sources: 'Listed on each scene. Also NASA, ESA, Blue Origin, Spaceflight Now, SpaceNews, The Space Review, Space.com, Scientific American, Astronomy, and Wikipedia\u2019s page on each vehicle. Checked December 2026.',
    credits: 'Space Shuttle model and photographs of Earth, the Moon and Mars: NASA. All other rockets modeled for this film from published dimensions. Typeface: Geist. NASA does not endorse this film.',
  },
} satisfies Record<string, Copy>;

export type SceneId = keyof typeof content;
