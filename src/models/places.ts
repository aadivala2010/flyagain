import * as THREE from 'three';
import { around, beam, mats, spun } from './craft';
import { Kit, lathe, place } from './kit';

/** Where they land. Simplified stand-ins, sized like the real thing. Metres. */

/** Flat-deck landing ship; deck surface at y = 0, bow towards +x. */
export function landingShip(length: number, beamW: number, mark = true) {
  const m = mats(), k = new Kit(), L = length / 2, B = beamW / 2;
  const s = new THREE.Shape([[-L, -B], [L * 0.72, -B], [L * 0.93, -B * 0.55], [L, 0], [L * 0.93, B * 0.55], [L * 0.72, B], [-L, B]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hull = new THREE.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, -0.35, 0);
  const deck = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.1, bevelSegments: 1 }).rotateX(Math.PI / 2);
  k.add(m.hull, hull); k.add(m.deck, deck);
  // deckhouse at the stern
  const x = -L + 9;
  k.add(m.white, place(new THREE.BoxGeometry(9, 9, beamW * 0.62), x, 4.5, 0), place(new THREE.BoxGeometry(6.5, 4, beamW * 0.42), x - 0.5, 11, 0));
  k.add(m.glass, place(new THREE.BoxGeometry(0.2, 1.3, beamW * 0.38), x + 2.85, 11.6, 0));
  k.add(m.metal, beam([x - 1, 13, 0], [x - 1, 22, 0], 0.22), beam([x - 1, 18, -3], [x - 1, 18, 3], 0.12), place(new THREE.SphereGeometry(1.1, 20, 14), x - 2.5, 14.2, 5));
  if (mark) for (const r of [9, 14.5]) k.add(m.soot, place(new THREE.RingGeometry(r - 0.35, r + 0.35, 72).rotateX(-Math.PI / 2), 6, 0.14, 0));
  const g = k.build();
  g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  return g;
}

/** Four posts carrying a grid of tensioned wires. Returns the wires separately so they can sag. */
export function cableFrame(size: number, height: number) {
  const m = mats(), k = new Kit(), h = size / 2;
  for (const x of [-h, h]) for (const z of [-h, h]) {
    k.add(m.metal, beam([x, 0, z], [x, height + 2, z], 0.62, 14), place(new THREE.BoxGeometry(2.6, 2.6, 2.6), x, height, z), place(new THREE.BoxGeometry(3.4, 1, 3.4), x, 0.5, z));
    k.add(m.metal, beam([x, 0.4, z * 0.62], [x, height * 0.55, z], 0.26));
  }
  for (const s of [-h, h]) k.add(m.metal, place(new THREE.BoxGeometry(size, 1.1, 1.1), 0, height, s), place(new THREE.BoxGeometry(1.1, 1.1, size), s, height, 0));
  const frame = k.build();
  frame.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  return frame;
}

/** Launch and catch tower. Base at y = 0; the arms reach along +x. */
export function catchTower(height: number, w = 12) {
  const m = mats(), k = new Kit(), h = w / 2, n = Math.round(height / 12), s = height / n;
  for (const x of [-h, h]) for (const z of [-h, h]) k.add(m.truss, place(new THREE.BoxGeometry(1.3, height, 1.3), x, height / 2, z));
  for (let i = 0; i <= n; i++) {
    const y = Math.min(height - 0.4, i * s + 0.4);
    for (const q of [-h, h]) k.add(m.truss, place(new THREE.BoxGeometry(w, 0.8, 0.8), 0, y, q), place(new THREE.BoxGeometry(0.8, 0.8, w), q, y, 0));
    if (i < n) for (const q of [-h, h]) {
      const f = i % 2 ? 1 : -1;
      k.add(m.truss, beam([-h * f, y, q], [h * f, y + s, q], 0.3, 8), beam([q, y, -h * f], [q, y + s, h * f], 0.3, 8));
    }
  }
  k.add(m.metal, beam([0, height, 0], [0, height + 9, 0], 0.25));
  const tower = k.build();
  // Two long arms on one carriage. z is the gap between them.
  const arm = () => {
    const a = new Kit(), L = 27;
    for (const y of [-2.1, 2.1]) for (const z of [-0.8, 0.8]) a.add(m.metal, place(new THREE.BoxGeometry(L, 0.55, 0.55), L / 2, y, z));
    for (let i = 0; i < 9; i++) {
      const x = (i / 9) * L, d = L / 9, f = i % 2 ? 1 : -1;
      for (const z of [-0.8, 0.8]) a.add(m.metal, beam([x, -2.1 * f, z], [x + d, 2.1 * f, z], 0.2, 8));
      a.add(m.metal, place(new THREE.BoxGeometry(0.4, 0.4, 1.6), x, 2.1, 0));
    }
    a.add(m.truss, place(new THREE.BoxGeometry(17, 0.7, 1.7), 17, 2.75, 0));
    return a.build();
  };
  const carriage = new THREE.Group(), left = new THREE.Group(), right = new THREE.Group();
  left.add(arm()); right.add(arm());
  left.position.set(h + 0.6, 0, -6); right.position.set(h + 0.6, 0, 6);
  const c = new Kit();
  c.add(m.metal, place(new THREE.BoxGeometry(2.4, 6.4, w + 4), h + 0.4, 0, 0));
  carriage.add(left, right, c.build());
  const root = new THREE.Group();
  root.add(tower, carriage);
  root.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  return { root, carriage, left, right };
}
/** Launch mount: a ring on legs. */
export function launchMount(h: number, r: number) {
  const m = mats(), k = new Kit();
  k.add(m.truss, lathe([[r + 2.6, h - 3], [r + 2.6, h], [r + 0.3, h], [r + 0.3, h - 3], [r + 2.6, h - 3]], 64));
  for (const p of around(6, r + 1.5)) k.add(m.truss, spun(new THREE.BoxGeometry(1.8, h - 3, 1.8).translate(r + 1.5, (h - 3) / 2, 0), p.a));
  const g = k.build();
  g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  return g;
}

/** Round parachute with gores and lines. Hangs from the origin: canopy above, lines meeting at y = 0. */
export function parachute(r: number, lines: number, color = 0xd8dbe0, accent = 0xd8dbe0) {
  const g = new THREE.Group(), n = lines, seg = n * 6, rows = 14, pos: number[] = [], col: number[] = [], idx: number[] = [];
  const A = new THREE.Color(color), B = new THREE.Color(accent), drop = r * 2.5;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
    const v = 0.06 + (j / rows) * 0.94, a = (i / seg) * Math.PI * 2;
    const puff = 1 + 0.045 * Math.abs(Math.sin((a * n) / 2)) * v;
    const th = v * 1.62, rr = Math.sin(th) * r * puff, y = drop + Math.cos(th) * r * 0.72 * puff;
    pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
    const c = Math.floor(i / 6) % 2 ? A : B;
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i; idx.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, transparent: true, envMapIntensity: 0.55 });
  const canopy = new THREE.Mesh(geo, cloth);
  const lp: number[] = [];
  const end = Math.cos(1.62) * r * 0.72 + drop, er = Math.sin(1.62) * r;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; lp.push(0, 0, 0, Math.cos(a) * er, end, Math.sin(a) * er); }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const cord = new THREE.LineBasicMaterial({ color: 0x9aa0a8, transparent: true, opacity: 0.5 });
  g.add(canopy, new THREE.LineSegments(lg, cord));
  /** 0 = streaming behind, 1 = fully open. */
  const open = (k: number, alpha = 1) => {
    const s = 0.12 + 0.88 * k;
    g.scale.set(s, 0.55 + 0.45 * k, s);
    g.visible = k > 0.002 && alpha > 0.002;
    cloth.opacity = alpha; cord.opacity = 0.5 * alpha;
  };
  return { group: g, open };
}
