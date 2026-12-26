import * as THREE from 'three';

/** Where each scene stands. The film travels left to right along +x. */
export const SITE = {
  pad: new THREE.Vector3(0, 0, 0),
  chapter1: new THREE.Vector3(0, 420, 0),
  problem: new THREE.Vector3(230, 420, 0),
  chapter2: new THREE.Vector3(520, 430, 0),
  shuttle: new THREE.Vector3(800, 420, 0),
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
