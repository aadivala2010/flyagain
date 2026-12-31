import * as THREE from 'three';

/** Where each scene stands. The film travels left to right along +x. */
export const SITE = {
  pad: new THREE.Vector3(0, 0, 0),
  dream: new THREE.Vector3(0, 420, 0),
  fiction: new THREE.Vector3(165, 420, 0),
  chapter1: new THREE.Vector3(330, 420, 0),
  problem: new THREE.Vector3(495, 420, 0),
  howto: new THREE.Vector3(650, 420, 0),
  chapter2: new THREE.Vector3(815, 430, 0),
  shuttle: new THREE.Vector3(975, 420, 0),
  dcx: new THREE.Vector3(1125, 420, 0),
  chapter3: new THREE.Vector3(1300, 430, 0),
  spaceshipone: new THREE.Vector3(1465, 420, 0),
  newshepard: new THREE.Vector3(1605, 420, 0),
  electron: new THREE.Vector3(1745, 420, 0),
  newglenn: new THREE.Vector3(1890, 420, 0),
  longmarch: new THREE.Vector3(2045, 420, 0),
  chapter4: new THREE.Vector3(2215, 430, 0),
  falcon: new THREE.Vector3(2380, 420, 0),
  uses: new THREE.Vector3(2545, 420, 0),
  starship: new THREE.Vector3(2715, 420, 0),
  jobs: new THREE.Vector3(2890, 420, 0),
  chapter5: new THREE.Vector3(3070, 430, 0),
  future: new THREE.Vector3(3235, 420, 0),
  ahead: new THREE.Vector3(3395, 420, 0),
  /** Middle of the line-up, on the ground. */
  finale: new THREE.Vector3(3691, 380, 0),
  closing: new THREE.Vector3(3985, 150, 0),
};
export const SEA = 348;

export interface SceneRig {
  group: THREE.Object3D;
  /** Active range on the scroll map. */
  from: number;
  to: number;
  update(pos: number): void;
  /** 0..1: how much to darken behind the words. */
  scrim?(pos: number): number;
  setSmoke?(density: number): void;
}
