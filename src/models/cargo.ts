import * as THREE from 'three';
import { around, beam, mats, spun } from './craft';
import { Kit, fin, lathe, place } from './kit';
import { block, shell, torus } from './parts';
import { Skin, speck } from './skin';

/** What the boosters carry. Metres, from published sizes; the small fittings are simplified. */
type P3 = [number, number, number];
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Cells per side of the repeating picture. */
const N = 8;
/** Solar cells: small dark panes with clipped corners, no two quite the same, on a pale grid. */
function solar(name: string, cell: P3, vary: number, grid: string) {
  const px = 32, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = N * px;
  g.fillStyle = grid; g.fillRect(0, 0, c.width, c.height);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = 1 + (speck(i * 7.1 + j * 13.7) - 0.5) * vary;
    g.fillStyle = `rgb(${cell.map((v) => Math.round(v * k)).join()})`;
    g.beginPath(); g.roundRect(i * px + 1.5, j * px + 1.5, px - 3, px - 3, 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,.09)';
    for (const f of [0.33, 0.66]) g.fillRect((i + f) * px, j * px + 2, 1, px - 4);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.MeshPhysicalMaterial({ name, map, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
}
/** Flat panel facing +z, its cells `size` metres across. */
const pane = (w: number, h: number, size: number) => {
  const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / size / N, (uv.getY(i) * h) / size / N);
  return g;
};

/** Internet satellite: a flat body with its antennas underneath and two folding wings, 30 m from tip to tip. */
export function satellite(): THREE.Group {
  const m = mats(), k = new Kit(), cells = solar('quiet-cells', [44, 76, 160], 0.45, '#aab4c8'), tile = solar('quiet-antenna', [196, 200, 206], 0.1, '#84898f');
  const w = 2.7, d = 4.1; // body: x along the wings, z across, antennas on -y
  k.add(m.white, box(w, 0.2, d)); k.add(m.quietMetal, box(w + 0.1, 0.07, d + 0.1, 0, 0.1), box(w + 0.1, 0.07, d + 0.1, 0, -0.09));
  // four flat antennas, two dishes and three laser links
  for (const x of [-0.66, 0.66]) for (const z of [-1.08, 1.08]) {
    k.add(m.quietWhite, box(1.2, 0.12, 1.7, x, -0.18, z));
    k.add(tile, pane(1.12, 1.62, 0.14).rotateX(Math.PI / 2).translate(x, -0.245, z));
  }
  for (const s of [1, -1]) {
    k.add(m.quietWhite, place(lathe([[0, -0.08], [0.2, -0.05], [0.36, 0.03], [0.45, 0.14], [0.47, 0.14], [0.37, 0], [0.2, -0.1], [0, -0.13]], 40), s * 0.62, -0.62, s * 2.32, Math.PI - 0.35 * s, 0, 0.3));
    k.add(m.quietMetal, beam([s * 0.62, -0.1, s * 2], [s * 0.62, -0.58, s * 2.3], 0.05), beam([s * 0.62, -0.62, s * 2.32], [s * 0.7, -0.9, s * 2.42], 0.025));
  }
  for (const [x, z] of [[1.1, 1.9], [-1.1, -1.9], [1.1, -1.9]]) {
    k.add(m.quietDark, new THREE.CylinderGeometry(0.17, 0.2, 0.34, 24).translate(x, 0.3, z));
    k.add(m.glass, new THREE.SphereGeometry(0.16, 24, 16).translate(x, 0.48, z));
  }
  // top side: radiator ribs, electronics, tank and thruster
  for (let i = 0; i < 9; i++) k.add(m.quietMetal, box(1.5, 0.1, 0.03, 0, 0.17, -1.6 + i * 0.12));
  k.add(m.quietDark, box(0.9, 0.26, 0.7, -0.5, 0.24, 0.2), box(0.5, 0.2, 0.9, 0.7, 0.2, 0.4)); k.add(m.quietMetal, place(new THREE.CapsuleGeometry(0.24, 0.9, 8, 24), 0, 0.34, 1.2, 0, 0, Math.PI / 2));
  k.add(m.quietMetal, place(lathe([[0.1, 0.2], [0.24, 0.2], [0.24, -0.02], [0.17, -0.02], [0.17, 0.08], [0.1, 0.08]], 32), 0, 0, d / 2 + 0.05, -Math.PI / 2)); k.add(m.quietCopper, place(torus(0.2, 0.03, 0, 32, 8), 0, 0, d / 2 + 0.09, Math.PI / 2));
  // Each wing folds like a map, so every panel takes the light a little differently. Cells face +z, antennas -y.
  const n = 14, step = 12.8 / n, half = 2.05, tilt = 0.075;
  for (const s of [1, -1]) {
    const x0 = w / 2 + 0.95, wing: [THREE.Material, THREE.BufferGeometry][] = [];
    for (const z of [-1, 1]) wing.push([m.quietMetal, beam([w / 2, 0, z * 0.3], [x0, 0, z * 1.75], 0.055)]);
    wing.push([m.quietMetal, box(0.12, 0.12, half * 2, x0, 0, 0)], [m.quietDark, new THREE.CylinderGeometry(0.2, 0.2, 0.8, 24).rotateX(Math.PI / 2).translate(w / 2 + 0.05, 0, 0)]);
    for (let i = 0; i < n; i++) {
      const g = (q: THREE.BufferGeometry) => q.rotateZ(i % 2 ? tilt : -tilt).translate(x0 + 0.06 + step * (i + 0.5), 0, 0);
      wing.push([cells, g(pane(step - 0.05, half * 2 - 0.1, step / 2).rotateX(-Math.PI / 2).translate(0, 0.022, 0))], [m.quietDark, g(box(step - 0.03, 0.035, half * 2))]);
      for (const z of [-half, half]) wing.push([m.quietMetal, g(box(step - 0.02, 0.06, 0.05, 0, 0, z))]);
      wing.push([m.quietMetal, box(0.05, 0.06, half * 2, x0 + 0.06 + step * (i + 1), step * tilt * (i % 2 ? 0.5 : -0.5), 0)]);
    }
    for (const [mat, g] of wing) k.add(mat, (s > 0 ? g : g.rotateY(Math.PI)).rotateX(1.25));
  }
  return k.build();
}

/** The same kind of satellite packed flat for launch, only bigger: Starship's are about 7 m long. It leaves the ship along +x. */
export function folded(): THREE.Group {
  const m = mats(), k = new Kit(), cells = solar('quiet-cells', [44, 76, 160], 0.45, '#aab4c8'), tile = solar('quiet-antenna', [196, 200, 206], 0.1, '#84898f');
  k.add(m.quietWhite, box(3.5, 0.16, 7.1)); k.add(m.quietMetal, box(3.6, 0.07, 7.2, 0, 0.1), box(3.6, 0.07, 7.2, 0, -0.1));
  for (const s of [1, -1]) { // each wing is a stack of panels, strapped down
    for (let i = 0; i < 5; i++) k.add(i % 2 ? m.quietDark : m.quietWhite, box(3.1 - i * 0.03, 0.055, 2.5, 0, 0.17 + i * 0.065, s * 2.05));
    k.add(cells, pane(2.86, 2.34, 0.42).rotateX(-Math.PI / 2).translate(0, 0.462, s * 2.05));
    k.add(m.quietWhite, box(3.3, 0.06, 0.16, 0, 0.5, s * 1.4), box(3.3, 0.06, 0.16, 0, 0.5, s * 2.7));
    for (const x of [-0.85, 0.85]) for (const z of [0.95, 2.6]) { k.add(m.quietWhite, box(1.6, 0.1, 1.55, x, -0.18, s * z)); k.add(tile, pane(1.5, 1.45, 0.16).rotateX(Math.PI / 2).translate(x, -0.235, s * z)); }
  }
  k.add(m.quietWhite, box(3.3, 0.05, 1.4, 0, 0.13, 0)); k.add(m.quietDark, box(1.3, 0.3, 1.1, -0.6, 0.27, 0), box(0.7, 0.22, 0.8, 0.9, 0.23, 0)); k.add(m.quietMetal, place(new THREE.CapsuleGeometry(0.2, 0.8, 8, 20), 0.35, 0.34, 0, Math.PI / 2));
  for (const x of [-1.7, 1.7]) for (const z of [-3.4, 3.4]) k.add(m.quietMetal, box(0.22, 0.5, 0.22, x, 0.1, z));
  return k.build();
}

/** The slot in Starship's side that satellites slide out of, for its 4.5 m hull. Faces +x, middle at y = 0, door slid up. */
export function slot(): THREE.Group {
  const m = mats(), k = new Kit(), half = 0.98, F = Math.PI / 2;
  const bent = (pts: [number, number][], h = half) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 72, F - h, h * 2);
  k.add(m.quietSoot, bent([[4.8, -0.75], [4.8, 0.75]]));
  k.add(m.quietMetal, bent([[4.45, -1.2], [4.95, -1.1], [4.95, -0.72], [4.7, -0.72]], half + 0.04), bent([[4.7, 0.72], [4.95, 0.72], [4.95, 1.1], [4.45, 1.2]], half + 0.04));
  for (const a of [-half - 0.02, half + 0.02]) k.add(m.quietMetal, block(4.5, 0, a, 0.46, 2.3, 0.34, 0.05));
  k.add(m.metal, bent([[4.5, 1.3], [4.84, 1.35], [4.84, 2.85], [4.5, 2.9]])); // the door itself
  for (const a of [-half + 0.1, half - 0.1]) k.add(m.quietDark, block(4.5, 1.7, a, 0.5, 2.9, 0.2, 0.04)); // its rails
  return k.build();
}

/** Crew capsule on its trunk: 8.1 m tall, 4 m across. Two windows face +z, the side hatch faces +x. */
export function capsule(): THREE.Group {
  const m = mats(), k = new Kit(), F = Math.PI / 2, TRUNK = 3.6, GLASS = [F - 0.26, F + 0.26, -F - 0.26, -F + 0.26];
  const wall = (y: number) => 1.9 - (y - 4.3) * 0.2776, lean = Math.atan(0.2776);
  const skin = new Skin(1.9, 4.05, 8.1, '#dfe1e3', 0.4, 1024, 768).ring(4.36, -0.7, 3, 0.3).ring(6.8, -0.9, 4, 0.5).ring(6.62, -0.4, 2, 0.18).rivets(4.5, 0.12, 2).rivets(6.5, 0.12, 2);
  for (let i = 0; i < 12; i++) skin.line((i / 12) * Math.PI * 2 + 0.13, 4.36, 6.8, -0.5, 2, 0.16);
  skin.ring(5.42, -0.4, 2, 0.14).patch(0, 5.35, 1.0, 1.25, { round: 0.5, depth: 0.35, edge: 0.55 }).patch(0, 5.35, 0.82, 1.06, { round: 0.5, edge: 0.2 }).patch(0.17, 5.35, 0.1, 0.26, { color: '#5a5e64', round: 0.4 });
  for (const a of GLASS) skin.patch(a, 5.72, 0.72, 0.84, { color: '#17191c', round: 0.55, rough: 0.6, edge: 0.6 });
  for (const a of around(4, 0, F + Math.PI / 4)) for (const [da, y] of [[-0.09, 6.42], [0.09, 6.42]]) skin.patch(a.a + da, y, 0.19, 0.15, { color: '#0b0c0e', round: 1, edge: 0.6 });
  skin.flag(F, 4.85, 0.6);
  k.add(skin.material({ relief: 1.4, wear: 0.035, clearcoat: 0.7, clearcoatRoughness: 0.2 }), shell([[1.88, 4.05], [1.92, 4.2], [1.9, 4.3], [wall(6.79), 6.79], [wall(6.79) - 0.02, 6.8], ...Array.from({ length: 22 }, (_, i): [number, number] => { const q = (i / 21) * F; return [1.2 * Math.cos(q) ** 0.82, 6.86 + 1.24 * Math.sin(q) ** 1.12]; })], 4.05, 8.1, 128));
  k.add(m.quietNiobium, lathe([[0, 3.62], [1.1, 3.65], [1.62, 3.76], [1.83, 3.9], [1.88, 4.05]], 96));
  // windows
  for (const a of GLASS) {
    const on = (g: THREE.BufferGeometry, out: number) => spun(g.scale(1, 1.18, 1).rotateY(Math.PI / 2).rotateZ(lean).translate(wall(5.72) + out, 5.72, 0), a);
    k.add(m.glass, on(new THREE.CircleGeometry(0.27, 40), 0.03)); k.add(m.quietMetal, on(new THREE.TorusGeometry(0.29, 0.025, 10, 48), 0.02));
  }
  // Four pods, each with a pair of escape engines
  for (const { a } of around(4, 0, F + Math.PI / 4)) {
    const at = (g: THREE.BufferGeometry) => spun(g.rotateZ(lean).translate(wall(5.05) - 0.03, 5.05, 0), a);
    k.add(m.white, at(new THREE.SphereGeometry(1, 48, 32).scale(0.27, 1.12, 0.56)));
    for (const z of [-0.24, 0.24]) for (const [mat, r, o] of [[m.quietDark, 0.18, 0], [m.quietSoot, 0.145, 0.012]] as const) k.add(mat, at(new THREE.CylinderGeometry(r, r, 0.1, 32).rotateZ(-1.22).translate(0.17 + o, -0.6 - o * 0.4, z)));
  }
  // Trunk: solar cells round one half, white radiators round the other, open underneath
  const tr = new Skin(1.85, 0, TRUNK, '#d3d5d8', 0.45, 1024, 384).ring(0.16, -0.6, 2, 0.3).ring(3.44, -0.6, 2, 0.3), cell = 0.265, da = cell / 1.85;
  for (let i = 0; i < 6; i++) tr.line(F + 0.5 + (i / 6) * Math.PI, 0.16, 3.44, -0.6, 2, 0.24);
  for (let a = F - 0.12; a > F - 0.12 - Math.PI + da; a -= da) for (let j = 0; j < 12; j++) {
    const v = 0.8 + 0.5 * speck(a * 31 + j * 7);
    tr.patch(a - da / 2, 0.21 + cell * (j + 0.5), cell * 0.9, cell * 0.9, { color: `rgb(${24 * v},${36 * v},${74 * v})`, rough: 0.22, round: 0.25, edge: 0.4 });
  }
  k.add(tr.material({ relief: 1, wear: 0.03, clearcoat: 0.8, clearcoatRoughness: 0.15 }), shell([[1.85, 0], [1.85, TRUNK]], 0, TRUNK, 128));
  k.add(m.quietMetal, lathe([[1.72, 0], [1.87, 0], [1.87, 0.07], [1.85, 0.07]], 96), lathe([[1.85, TRUNK], [1.87, TRUNK - 0.03], [1.87, TRUNK + 0.03], [1.74, TRUNK + 0.03]], 96));
  k.add(m.quietDark, lathe([[1.72, 0.02], [1.72, 3.4], [0, 3.4]], 72).scale(-1, 1, 1)); // lathe runs outwards, so mirror it to face in
  for (const y of [0.7, 1.4, 2.1]) k.add(m.quietMetal, torus(1.69, 0.035, y, 72, 6));
  for (const { a } of around(4, 0, F + Math.PI / 4)) {
    k.add(m.white, spun(fin([[0, 0.12], [0.62, 0.12], [0.74, 0.3], [0.74, 1.7], [0.16, 3.3], [0, 3.3]], 0.07).translate(1.84, 0, 0), a));
    k.add(m.quietDark, spun(box(0.05, 1.42, 0.1, 2.6, 1, 0), a));
  }
  k.add(m.white, block(1.84, 3.72, F + 0.62, 0.24, 1.1, 0.46, 0.07)); // the cable cover between the two
  return k.build();
}

/** The space station: a 109 m row of wings and truss, with the rooms across the middle. x along the truss, y forward, z down to Earth. */
export function station(): THREE.Group {
  const m = mats(), k = new Kit(), wing = solar('quiet-wing', [82, 68, 54], 0.4, '#b5a283'), dark = solar('quiet-blue', [40, 62, 128], 0.4, '#8f9ab0');
  const tan = new THREE.MeshStandardMaterial({ name: 'quiet-tan', color: 0xa9a598, roughness: 0.7 });
  const skin = new Skin(2.2, 0, 12, '#d9dadc', 0.45, 512, 1024);
  for (let y = 1; y < 12; y += 1.22) skin.ring(y, -0.6, 2, 0.34);
  for (let i = 0; i < 40; i++) skin.patch(speck(i + 3) * 6.28, speck(i + 90) * 12, 0.5 + speck(i + 40) * 1.2, 0.4 + speck(i + 70) * 0.7, { color: ['#c4c6c9', '#e6e7e8', '#8f9398'][i % 3], depth: 0.4, edge: 0.4 });
  for (let i = 0; i < 8; i++) skin.line((i / 8) * 6.28, 0, 12, -0.5, 2, 0.26);
  const paint = skin.material({ relief: 1.4, wear: 0.05 });
  /** A round room from one point, `len` long, along a direction. Ends taper to the hatches. */
  const room = (from: P3, dir: P3, len: number, r: number, mat: THREE.Material = paint) => {
    const c = Math.min(0.9, len * 0.12), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir));
    const put = (g: THREE.BufferGeometry) => g.applyQuaternion(q).translate(...from);
    k.add(mat, put(shell([[1.05, 0], [1.1, 0.1], [r, c], [r, len - c], [1.1, len - 0.1], [1.05, len]], 0, 12, 48)));
    k.add(m.quietDark, put(torus(1.02, 0.2, 0, 32, 8)), put(torus(1.02, 0.2, len, 32, 8)));
    for (const { a } of around(4, 0, 0.78)) k.add(m.quietMetal, put(spun(box(0.09, len - c * 2.4, 0.09, r + 0.12, len / 2, 0), a))); // handrails
  };
  const Y: P3 = [0, 1, 0], X: P3 = [1, 0, 0], W: P3 = [-1, 0, 0], Z: P3 = [0, 0, 1];
  room([0, -8, 0], Y, 5.5, 2.28); room([0, -2.4, 0], Y, 8.5, 2.13); room([0, 6.2, 0], Y, 7.2, 2.2); // Unity, Destiny, Harmony
  room([2.3, 9.8, 0], X, 6.9, 2.24); room([-2.3, 9.8, 0], W, 11.2, 2.2); room([-6.5, 9.8, -2.2], [0, 0, -1], 4, 2.1); // Columbus, Kibo and its store
  room([-2.3, -5.4, 0], W, 6.7, 2.2); room([2.3, -5.4, 0], X, 5.6, 1.85); room([0, -5.4, 2.2], Z, 6.4, 2.1); // Tranquility, airlock, cargo module
  k.add(m.quietWhite, box(5, 5.2, 1.4, -16.4, 9.8, 0)); for (const y of [7.8, 9.8, 11.8]) k.add(m.quietDark, box(1.2, 1, 1.6, -17, y, 0.6)); // Kibo's porch
  k.add(m.quietDark, lathe([[1.5, 0], [1.5, 0.5], [0.8, 1.3], [0, 1.3]], 6).rotateX(Math.PI / 2).translate(-5.6, -5.4, 2.1)); // the window dome
  k.add(m.quietDark, lathe([[1.5, 0], [0.8, 1.9], [0.8, 2.2]], 32).translate(0, 13.4, 0), lathe([[0.8, 0], [1.4, 2]], 32).translate(0, -10, 0)); // docking adapters
  // Zarya and Zvezda, with their own small wings, and a supply ship at the back
  k.add(tan, lathe([[1, -10], [1.5, -10.6], [2.05, -11.4], [2.05, -17.6], [1.7, -18.2], [1.7, -21], [1.1, -22.4]].reverse() as [number, number][], 48));
  k.add(m.quietWhite, lathe([[1.1, -22.6], [1.45, -23.4], [1.45, -26.6], [2.07, -28], [2.07, -34.4], [1.4, -35.4]].reverse() as [number, number][], 48));
  k.add(tan, lathe([[1, -36], [1.35, -36.6], [1.35, -39], [1.36, -39.2], [1.36, -42.4], [0.9, -43]].reverse() as [number, number][], 40), torus(2.12, 0.12, -30, 48, 6), torus(2.12, 0.12, -32.4, 48, 6), torus(2.1, 0.1, -13.6, 48, 6), torus(2.1, 0.1, -16, 48, 6));
  for (const s of [1, -1]) for (const [y, l, w] of [[-29.6, 11.5, 3.3], [-40.8, 4, 1.6]]) { k.add(dark, pane(l, w, 0.8).translate(s * (l / 2 + 2.6), y, 0)); k.add(m.quietMetal, beam([0, y, 0], [s * (l + 2.6), y, -0.1], 0.1)); }
  // Truss: four rails, cross-braced, packed with equipment
  const zt = -4.4, h = 1.9, bay = 3.8, bays = 26, x0 = (-bay * bays) / 2;
  for (const y of [-h, h]) for (const z of [-h, h]) k.add(m.truss, box(-x0 * 2, 0.32, 0.32, 0, y, zt + z));
  for (let i = 0; i <= bays; i++) {
    const x = x0 + i * bay, f = i % 2 ? 1 : -1;
    for (const s of [-h, h]) { k.add(m.truss, box(0.26, h * 2, 0.26, x, 0, zt + s), box(0.26, 0.26, h * 2, x, s, zt)); if (i < bays) k.add(m.truss, beam([x, -h * f, zt + s], [x + bay, h * f, zt + s], 0.13, 6), beam([x, s, zt - h * f], [x + bay, s, zt + h * f], 0.13, 6)); }
    if (i < bays && Math.abs(x + bay / 2) < 24) k.add(i % 3 ? m.quietWhite : m.quietDark, box(bay * (0.5 + 0.4 * speck(i)), h * (0.9 + 0.8 * speck(i + 20)), 2.4, x + bay / 2, 0, zt));
  }
  for (const s of [1, -1]) k.add(m.metal, new THREE.CylinderGeometry(2.7, 2.7, 1, 48).rotateZ(Math.PI / 2).translate(s * 26.6, 0, zt));
  k.add(m.quietMetal, beam([0, 0, -2.6], [0, 3, 0], 0.4), beam([0, 0, -2.6], [0, -2, 0], 0.4));
  // Eight wings: two blankets each, either side of a mast, all turned the same way to the Sun
  for (const x of [-48.4, -34.2, 34.2, 48.4]) for (const s of [1, -1]) {
    const at = (g: THREE.BufferGeometry) => g.rotateY(-0.2).translate(x, 0, zt);
    for (const side of [1, -1]) {
      k.add(wing, at(pane(4.7, 31, 1.18).translate(side * 2.9, s * 20.4, 0)));
      for (const y of [4.6, 36.1]) k.add(m.quietWhite, at(box(4.9, 0.6, 0.6, side * 2.9, s * y, 0)));
      for (const e of [0.55, 5.25]) k.add(m.quietMetal, at(box(0.09, 31, 0.12, side * e, s * 20.4, 0)));
    }
    k.add(m.quietMetal, at(box(0.55, 33, 0.55, 0, s * 20, -0.3)), at(new THREE.CylinderGeometry(0.75, 0.75, 3, 20).translate(0, s * 3.4, 0)));
  }
  k.add(m.quietDark, ...[-41.3, 41.3].map((x) => box(5.4, 3, 3, x, 0, zt)));
  // Radiators: white panels folded like a screen, trailing behind
  for (const s of [1, -1]) for (const i of [0, 1, 2]) for (let j = 0; j < 8; j++) k.add(m.quietWhite, box(3.1, 2.78, 0.12).rotateX(j % 2 ? 0.16 : -0.16).translate(s * (11.4 + i * 3.7), -4 - 2.8 * j, zt));
  // The robot arm
  k.add(m.quietWhite, beam([5, 2.2, -2.2], [13, 7, 3.4], 0.3), beam([13, 7, 3.4], [19.5, 2, 4.6], 0.3)); k.add(m.quietMetal, ...([[5, 2.2, -2.2], [13, 7, 3.4], [19.5, 2, 4.6]] as P3[]).map((p) => new THREE.SphereGeometry(0.55, 16, 12).translate(...p)));
  const root = k.build(), docked = capsule();
  docked.position.set(0, 23.6, 0); docked.rotation.z = Math.PI; // nose to the front door
  return root.add(docked);
}
