import type { SceneId } from '../content';
import { aheadScene } from './ahead';
import { dcxScene } from './dcx';
import { electronScene } from './electron';
import { falconScene } from './falcon';
import { fictionScene } from './fiction';
import type { Example } from './flight';
import { futureScene } from './future';
import { howtoScene } from './howto';
import { jobsScene } from './jobs';
import { newShepardScene } from './newshepard';
import { longMarchScene, newGlennScene } from './ships';
import { spaceShipOneScene } from './spaceshipone';
import { starshipScene } from './starship';
import { usesScene } from './uses';

/** Every scene that brings its own model, in order. Later ones may borrow from `made`. */
export const cast: [SceneId, (start: number, made: Partial<Record<SceneId, Example>>) => Example][] = [
  ['fiction', fictionScene],
  ['howto', howtoScene],
  ['dcx', dcxScene],
  ['spaceshipone', spaceShipOneScene],
  ['newshepard', newShepardScene],
  ['electron', electronScene],
  ['newglenn', newGlennScene],
  ['longmarch', longMarchScene],
  ['falcon', falconScene],
  ['uses', usesScene],
  ['starship', starshipScene],
  ['jobs', jobsScene],
  ['future', futureScene],
  ['ahead', aheadScene],
];
