import * as THREE from 'three';

/** A black photo studio with a few long softboxes: gives metal its bright vertical streaks. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const card = (w: number, h: number, az: number, el: number, power: number, color = 0xffffff, dist = 10) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
    );
    const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
    m.position.set(Math.sin(a) * Math.cos(e) * dist, Math.sin(e) * dist, Math.cos(a) * Math.cos(e) * dist);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  // Azimuth 0 is behind the camera, positive to the right.
  card(1.9, 22, -52, 6, 8);
  card(0.5, 22, -30, 4, 1.4, 0xdfe9ff);
  card(0.9, 22, 74, 4, 9, 0xd6e4ff);
  card(2.2, 20, 122, 8, 2.4, 0xc4d6ff);
  card(2.0, 20, -124, 8, 1.4, 0xc4d6ff);
  card(8, 3.2, -20, 76, 2.6);
  card(16, 3, 0, -62, 0.12, 0xb8ccff);
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(30, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x040506, side: THREE.BackSide }),
  );
  scene.add(room);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.012, 0.1, 100).texture;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  });
  pmrem.dispose();
  return tex;
}
