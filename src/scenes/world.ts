import * as THREE from 'three';

/** Where each scene stands. The film travels left to right along +x. */
export const SITE = {
  pad: new THREE.Vector3(0, 0, 0),
  chapter1: new THREE.Vector3(0, 420, 0),
  problem: new THREE.Vector3(230, 420, 0),
  chapter2: new THREE.Vector3(520, 430, 0),
  shuttle: new THREE.Vector3(800, 420, 0),
  dcx: new THREE.Vector3(1100, 420, 0),
  chapter3: new THREE.Vector3(1400, 430, 0),
  spaceshipone: new THREE.Vector3(1690, 420, 0),
  newshepard: new THREE.Vector3(1980, 420, 0),
  electron: new THREE.Vector3(2270, 420, 0),
  newglenn: new THREE.Vector3(2560, 420, 0),
  longmarch: new THREE.Vector3(2850, 420, 0),
  chapter4: new THREE.Vector3(3150, 430, 0),
  falcon: new THREE.Vector3(3440, 420, 0),
  starship: new THREE.Vector3(3740, 420, 0),
  chapter5: new THREE.Vector3(4050, 430, 0),
  future: new THREE.Vector3(4350, 420, 0),
  closing: new THREE.Vector3(4640, 470, 0),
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
