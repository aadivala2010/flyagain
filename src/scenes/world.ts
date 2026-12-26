import * as THREE from 'three';

/** Where each scene stands. The film travels left to right along +x. */
export const SITE = {
  pad: new THREE.Vector3(0, 0, 0),
  chapter1: new THREE.Vector3(0, 420, 0),
  problem: new THREE.Vector3(165, 420, 0),
  chapter2: new THREE.Vector3(330, 430, 0),
  shuttle: new THREE.Vector3(490, 420, 0),
  dcx: new THREE.Vector3(640, 420, 0),
  chapter3: new THREE.Vector3(815, 430, 0),
  spaceshipone: new THREE.Vector3(980, 420, 0),
  newshepard: new THREE.Vector3(1120, 420, 0),
  electron: new THREE.Vector3(1260, 420, 0),
  newglenn: new THREE.Vector3(1405, 420, 0),
  longmarch: new THREE.Vector3(1560, 420, 0),
  chapter4: new THREE.Vector3(1730, 430, 0),
  falcon: new THREE.Vector3(1895, 420, 0),
  starship: new THREE.Vector3(2065, 420, 0),
  chapter5: new THREE.Vector3(2255, 430, 0),
  future: new THREE.Vector3(2420, 420, 0),
  /** Middle of the line-up, on the ground. */
  finale: new THREE.Vector3(2716, 380, 0),
  closing: new THREE.Vector3(3010, 150, 0),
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
