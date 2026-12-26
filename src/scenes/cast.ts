import type { SceneId } from '../content';
import { dcxScene } from './dcx';
import { electronScene } from './electron';
import { falconScene } from './falcon';
import type { Example } from './flight';
import { futureScene } from './future';
import { newShepardScene } from './newshepard';
import { longMarchScene, newGlennScene } from './ships';
import { spaceShipOneScene } from './spaceshipone';

import { starshipScene } from './starship';

/** Every rocket after the Shuttle, in order. */
export const cast: [SceneId, (start: number) => Example][] = [
  ['dcx', dcxScene],
  ['spaceshipone', spaceShipOneScene],
  ['newshepard', newShepardScene],
  ['electron', electronScene],
  ['newglenn', newGlennScene],
  ['longmarch', longMarchScene],
  ['falcon', falconScene],
  ['starship', starshipScene],
  ['future', futureScene],
];
