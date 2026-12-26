import * as THREE from 'three';
import { around, beam, mats, spun } from './craft';
import { Kit, lathe, place } from './kit';
import { speck } from './skin';

/** Where they land. Simplified stand-ins, sized like the real thing. Metres. */

const shade = <T extends THREE.Object3D>(g: T) => { g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); return g; };
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Steel deck: plates, tyre marks, and the scorch left by earlier landings. */
function deckPaint(length: number, beamW: number, mark: boolean, cx: number) {
  const s = 1024 / length, c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(beamW * s);
  const g = c.getContext('2d')!, W = c.width, H = c.height, X = (length / 2 + cx) * s, Y = H / 2;
  g.fillStyle = '#5c6066'; g.fillRect(0, 0, W, H);
  for (let y = 0; y * 3 * s < H; y++) for (let x = 0; x * 9 * s < W; x++) { const v = speck(x * 31 + y * 7); g.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '0,0,0'},${0.05 * speck(x * 13 + y * 57)})`; g.fillRect(x * 9 * s, y * 3 * s, 9 * s, 3 * s); }
  g.strokeStyle = 'rgba(10,12,14,.4)'; g.lineWidth = 1;
  for (let x = 0; x < W; x += 9 * s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y < H; y += 3 * s) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  if (mark) {
    g.strokeStyle = '#d5d8db'; g.lineWidth = 0.55 * s; for (const r of [9, 15]) { g.beginPath(); g.arc(X, Y, r * s, 0, 7); g.stroke(); }
    for (let i = 0; i < 4; i++) { const q = (i * Math.PI) / 2; g.beginPath(); g.moveTo(X + Math.cos(q) * 15 * s, Y + Math.sin(q) * 15 * s); g.lineTo(X + Math.cos(q) * 19 * s, Y + Math.sin(q) * 19 * s); g.stroke(); }
  }
  g.strokeStyle = 'rgba(214,176,60,.75)'; g.lineWidth = 0.3 * s; g.setLineDash([2 * s, 1.4 * s]); g.strokeRect(14 * s, 2 * s, W - 34 * s, H - 4 * s); g.setLineDash([]);
  if (mark) {
    const burn = g.createRadialGradient(X, Y, 0, X, Y, 17 * s); burn.addColorStop(0, 'rgba(12,11,10,.86)'); burn.addColorStop(0.45, 'rgba(20,18,17,.5)'); burn.addColorStop(1, 'rgba(20,18,17,0)');
    g.fillStyle = burn; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { const q = speck(i + 3000) * 6.28, r = (4 + speck(i + 3100) * 6) * s, e = r + (4 + speck(i + 3200) * 12) * s; g.strokeStyle = `rgba(14,12,11,${0.05 + speck(i + 3300) * 0.12})`; g.lineWidth = (0.3 + speck(i + 3400)) * s; g.beginPath(); g.moveTo(X + Math.cos(q) * r, Y + Math.sin(q) * r); g.lineTo(X + Math.cos(q) * e, Y + Math.sin(q) * e); g.stroke(); }
  }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(92,56,34,${0.05 + speck(i + 3500) * 0.1})`; g.beginPath(); g.ellipse(speck(i + 3600) * W, speck(i + 3700) * H, (1 + speck(i + 3800) * 4) * s, (0.4 + speck(i + 3900)) * s, 0, 0, 7); g.fill(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.72, metalness: 0.15 });
}

/** Flat-deck landing ship; deck surface at y = 0, bow towards +x. Twin deckhouses at the stern. */
export function landingShip(length: number, beamW: number, mark = true) {
  const m = mats(), k = new Kit(), L = length / 2, B = beamW / 2;
  const s = new THREE.Shape([[-L, -B], [L * 0.72, -B], [L * 0.93, -B * 0.55], [L, 0], [L * 0.93, B * 0.55], [L * 0.72, B], [-L, B]].map(([x, y]) => new THREE.Vector2(x, y)));
  k.add(m.hull, new THREE.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, -0.35, 0));
  k.add(m.dark, new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.1, bevelSegments: 1 }).rotateX(Math.PI / 2).translate(0, -0.12, 0));
  const top = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, 0.02, 0), uv = top.getAttribute('uv'), tp = top.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (tp.getX(i) + L) / length, 0.5 - tp.getZ(i) / beamW);
  k.add(deckPaint(length, beamW, mark, 6), top);
  // hull: rubbing strake, fenders, draught of ballast ports, anchor pockets
  for (const z of [-1, 1]) {
    k.add(m.dark, box(L * 1.72, 0.5, 0.5, -L * 0.14, -1.3, z * (B + 0.12)), box(L * 1.72, 0.3, 0.3, -L * 0.14, -4.2, z * (B + 0.08)));
    for (let x = -L + 4; x < L * 0.7; x += 6) k.add(m.black, place(new THREE.CapsuleGeometry(0.42, 1.8, 4, 12), x, -2.6, z * (B + 0.35)));
    // railing along the edge, broken where lines go over the side
    for (let x = -L + 1; x < L * 0.7; x += 2) k.add(m.quietMetal, new THREE.CylinderGeometry(0.045, 0.045, 1.15, 6).translate(x, 0.6, z * (B - 0.35)));
    for (const y of [0.45, 0.8, 1.15]) k.add(m.quietMetal, box(L * 1.69, 0.05, 0.05, -L * 0.145, y, z * (B - 0.35)));
    for (let x = -L + 24; x < L * 0.66; x += 13) k.add(m.dark, new THREE.CylinderGeometry(0.32, 0.36, 0.9, 14).translate(x, 0.45, z * (B - 1.4)), new THREE.CylinderGeometry(0.32, 0.36, 0.9, 14).translate(x + 1.3, 0.45, z * (B - 1.4)));
  }
  // twin deckhouses with a lower block between them
  const x = -L + 10, w = beamW * 0.27;
  k.add(m.white, box(8, 3.6, beamW * 0.4, x - 3, 1.8, 0));
  for (const z of [-1, 1]) {
    const c = z * (B - w / 2 - 1.2);
    k.add(m.white, box(11, 4.4, w, x, 2.2, c), box(9, 3, w * 0.84, x - 0.6, 7.6, c)); k.add(m.blue, box(11.1, 1.7, w + 0.1, x, 5.25, c));
    k.add(m.glass, box(0.12, 1.15, w * 0.74, x + 3.94, 8, c)); for (const q of [-1, 1]) k.add(m.glass, box(7.4, 1.05, 0.12, x - 0.8, 8, c + q * w * 0.42));
    k.add(m.quietMetal, box(9.6, 0.16, w * 0.92, x - 0.6, 9.2, c), box(11.6, 0.14, w + 0.8, x, 6.15, c));
    for (let i = 0; i < 6; i++) k.add(m.quietMetal, box(0.05, 0.9, 0.05, x + 5.7, 6.6, c - w / 2 + (i * w) / 5)); k.add(m.quietMetal, box(0.05, 0.05, w + 0.6, x + 5.7, 7.05, c));
    k.add(m.quietDark, box(0.1, 2.2, 1.1, x + 5.52, 1.15, c - w * 0.25), box(0.1, 0.8, 0.8, x + 5.52, 2.9, c + w * 0.2), box(0.1, 0.8, 0.8, x + 5.52, 2.9, c + w * 0.36));
    // mast with yards, radar and domes
    k.add(m.truss, beam([x - 1, 9, c], [x - 1, 19, c], 0.2, 12), beam([x - 2.2, 9, c], [x - 1, 15, c], 0.1, 8), beam([x + 0.2, 9, c], [x - 1, 15, c], 0.1, 8));
    for (const [y, l] of [[13, 2.4], [15.4, 1.8], [17.4, 1.2]]) k.add(m.quietMetal, beam([x - 1, y, c - l], [x - 1, y, c + l], 0.07, 8), box(0.25, 0.4, 0.25, x - 1, y + 0.3, c - l), box(0.25, 0.4, 0.25, x - 1, y + 0.3, c + l));
    k.add(m.quietWhite, box(0.3, 0.35, 3, x - 0.6, 16.3, c), new THREE.SphereGeometry(0.95, 24, 16).translate(x - 3.6, 10.4, c), new THREE.SphereGeometry(0.55, 20, 14).translate(x + 1.8, 10, c + 1.2));
  }
  // winches, vents and a crane pedestal forward
  for (const z of [-1, 1]) k.add(m.dark, place(new THREE.CylinderGeometry(0.7, 0.7, 2.2, 20), L * 0.8, 0.9, z * B * 0.35, Math.PI / 2, 0, 0), box(1.8, 0.5, 2.8, L * 0.8, 0.25, z * B * 0.35));
  for (let i = 0; i < 4; i++) k.add(m.quietWhite, box(2.4, 1.5, 1.6, x + 8.4, 0.75, -6 + i * 4));
  return shade(k.build());
}

/** Square lattice mast. */
function latticeMast(k: Kit, mat: THREE.Material, x: number, z: number, y0: number, y1: number, w: number, r: number) {
  const n = Math.max(2, Math.round((y1 - y0) / w)), s = (y1 - y0) / n, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (a * w) / 2, z + (b * w) / 2]);
  c.forEach(([px, pz], i) => {
    const [qx, qz] = c[(i + 1) % 4];
    k.add(mat, beam([px, y0, pz], [px, y1, pz], r, 10));
    for (let j = 0; j < n; j++) { const f = (j + i) % 2; k.add(mat, beam([px, y0 + j * s, pz], [qx, y0 + j * s, qz], r * 0.55, 6), beam([f ? px : qx, y0 + j * s, f ? pz : qz], [f ? qx : px, y0 + (j + 1) * s, f ? qz : pz], r * 0.5, 6)); }
  });
}

/** Four lattice posts carrying a grid of tensioned wires; the wires are drawn separately so they can sag. */
export function cableFrame(size: number, height: number) {
  const m = mats(), k = new Kit(), h = size / 2;
  for (const x of [-h, h]) for (const z of [-h, h]) {
    latticeMast(k, m.truss, x, z, 0.8, height + 1.4, 2.1, 0.17);
    k.add(m.dark, box(4, 0.8, 4, x, 0.4, z), box(2.7, 0.35, 2.7, x, height + 1.55, z));
    k.add(m.metal, beam([x, 0.8, z * 0.56], [x, height * 0.62, z], 0.24, 14), beam([x * 0.56, 0.8, z], [x, height * 0.62, z], 0.24, 14));
    // winch drum and sheaves that keep the wires tight
    k.add(m.quietDark, place(new THREE.CylinderGeometry(0.55, 0.55, 1.7, 22), x, height + 2.3, z, Math.PI / 2, 0, 0));
    for (const q of [-0.8, 0.8]) k.add(m.quietMetal, place(new THREE.CylinderGeometry(0.8, 0.8, 0.1, 26), x, height + 2.3, z + q, Math.PI / 2, 0, 0));
    for (let y = 1; y < height; y += 0.5) k.add(m.quietMetal, box(0.05, 0.05, 0.5, x + Math.sign(x) * 1.15, y, z));
  }
  for (const s of [-h, h]) for (const o of [-0.5, 0.5]) for (const v of [-0.6, 0.6]) k.add(m.truss, box(size, 0.22, 0.22, 0, height + v, s + o), box(0.22, 0.22, size, s + o, height + v, 0));
  const n = 20;
  for (const s of [-h, h]) for (let i = 0; i < n; i++) {
    const a = -h + (i * size) / n, b = a + size / n, f = i % 2 ? 0.6 : -0.6;
    for (const o of [-0.5, 0.5]) k.add(m.quietMetal, beam([a, height + f, s + o], [b, height - f, s + o], 0.07, 6), beam([s + o, height + f, a], [s + o, height - f, b], 0.07, 6));
    k.add(m.quietDark, place(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 14), a + 0.9, height + 0.85, s, 0, 0, Math.PI / 2), place(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 14), s, height + 0.85, a + 0.9, Math.PI / 2, 0, 0));
  }
  return shade(k.build());
}

/** Launch and catch tower. Base at y = 0; the arms reach along +x. */
export function catchTower(height: number, w = 12) {
  const m = mats(), k = new Kit(), h = w / 2, n = Math.round(height / 10), s = height / n;
  for (const x of [-h, h]) for (const z of [-h, h]) { k.add(m.truss, box(1.3, height, 1.3, x, height / 2, z)); for (let i = 1; i < n; i++) k.add(m.quietMetal, box(1.6, 0.35, 1.6, x, i * s - s / 2, z)); }
  for (let i = 0; i <= n; i++) {
    const y = Math.min(height - 0.4, i * s + 0.4);
    for (const q of [-h, h]) k.add(m.truss, box(w, 0.8, 0.6, 0, y, q), box(0.6, 0.8, w, q, y, 0));
    k.add(m.quietDark, box(w - 1, 0.12, w - 1, 0, y + 0.3, 0)); // floor grating
    if (i < n) for (const q of [-h, h]) {
      // K-bracing with gusset plates
      k.add(m.truss, beam([-h, y, q], [0, y + s, q], 0.26, 10), beam([h, y, q], [0, y + s, q], 0.26, 10), beam([q, y, -h], [q, y + s, 0], 0.26, 10), beam([q, y, h], [q, y + s, 0], 0.26, 10));
      k.add(m.quietMetal, box(1.8, 1, 0.2, 0, y + s - 0.3, q), box(0.2, 1, 1.8, q, y + s - 0.3, 0));
      for (let j = -5; j <= 5; j++) k.add(m.quietMetal, box(0.05, 1, 0.05, j, y + 0.8, q)); k.add(m.quietMetal, box(w - 1, 0.06, 0.06, 0, y + 1.3, q));
    }
    if (i < n) { // stair flights up the back, zig-zagging
      const f = i % 2 ? 1 : -1; k.add(m.quietMetal, beam([-h + 1, y, -3 * f], [-h + 1, y + s, 3 * f], 0.14, 6), beam([-h + 2, y, -3 * f], [-h + 2, y + s, 3 * f], 0.14, 6));
      for (let j = 1; j < 14; j++) k.add(m.quietMetal, box(1, 0.06, 0.3, -h + 1.5, y + (j * s) / 14, -3 * f + (6 * f * j) / 14));
    }
  }
  // lift shaft, propellant risers and cable trays, rails for the carriage
  k.add(m.dark, box(2.6, height - 2, 2.6, -1.5, height / 2, 2.6));
  for (const [z, r] of [[-4.4, 0.42], [-3.2, 0.42], [-2.2, 0.26], [-1.5, 0.2]]) k.add(m.quietWhite, beam([-1, 1, z], [-1, height - 6, z], r, 16));
  for (const z of [-h, h]) k.add(m.metal, box(0.5, height - 4, 0.9, h + 0.85, height / 2, z));
  // crown: pulleys, floodlights, lightning mast
  k.add(m.metal, box(w + 3, 1.4, 2, 1, height + 0.7, 0), box(3, 2.6, w * 0.7, 0, height + 1.8, 0));
  for (const z of [-3, 0, 3]) k.add(m.quietDark, place(new THREE.CylinderGeometry(1.3, 1.3, 0.4, 30), h + 0.8, height + 1.6, z, Math.PI / 2, 0, 0));
  latticeMast(k, m.quietMetal, 0, 0, height + 3, height + 9, 1.1, 0.1); k.add(m.metal, beam([0, height + 9, 0], [0, height + 15, 0], 0.1, 8));
  const tower = k.build();
  // Two long arms on one carriage. z is the gap between them.
  const arm = () => {
    const a = new Kit(), L = 27, n = 12, d = L / n, tall = (x: number) => 2.3 - 0.9 * (x / L);
    for (const z of [-0.85, 0.85]) {
      a.add(m.metal, beam([0, 2.1, z], [L, 2.1, z], 0.34, 14), beam([0, -tall(0), z], [L, -tall(L) + 0.6, z], 0.3, 14));
      for (let i = 0; i < n; i++) { const x = i * d, lo = (q: number) => -tall(q) + (0.6 * q) / L; a.add(m.truss, beam([x, lo(x), z], [x + d / 2, 2.1, z], 0.16, 8), beam([x + d / 2, 2.1, z], [x + d, lo(x + d), z], 0.16, 8)); }
    }
    for (let i = 0; i <= n; i++) a.add(m.quietMetal, box(0.26, 0.26, 1.7, i * d, 2.1, 0), box(0.22, 0.22, 1.7, i * d, -tall(i * d) + (0.6 * i * d) / L, 0), beam([i * d, 2.1, -0.85], [Math.min(L, i * d + d), 2.1, 0.85], 0.08, 6));
    // landing rail on shock absorbers, walkway and lights
    a.add(m.dark, box(18, 0.5, 1.3, 17, 3.3, 0)); a.add(m.metal, box(18, 0.22, 1.7, 17, 3.62, 0));
    for (let i = 0; i < 10; i++) a.add(m.quietMetal, new THREE.CylinderGeometry(0.2, 0.2, 0.9, 14).translate(8.8 + i * 1.82, 2.7, 0), new THREE.TorusGeometry(0.27, 0.05, 8, 18).rotateX(Math.PI / 2).translate(8.8 + i * 1.82, 2.75, 0));
    a.add(m.quietDark, box(L, 0.1, 0.8, L / 2, -0.4, 1.4)); for (let i = 0; i < 14; i++) a.add(m.quietMetal, box(0.05, 1, 0.05, i * 2, 0.1, 1.8)); a.add(m.quietMetal, box(L, 0.05, 0.05, L / 2, 0.6, 1.8));
    a.add(m.metal, beam([-0.4, -3.1, 0], [-0.4, 3.1, 0], 0.62, 20)); // hinge post
    return a.build();
  };
  const carriage = new THREE.Group(), left = new THREE.Group(), right = new THREE.Group();
  left.add(arm()); right.add(arm());
  left.position.set(h + 0.6, 0, -6); right.position.set(h + 0.6, 0, 6);
  const c = new Kit();
  for (const y of [-3, 3]) c.add(m.metal, box(2, 0.9, w + 4, h + 0.2, y, 0)); for (const z of [-7, -2.4, 2.4, 7]) c.add(m.metal, box(1.6, 6, 0.8, h + 0.2, 0, z));
  for (const z of [-1, 1]) c.add(m.metal, beam([h + 0.6, -2.6, z * 7], [h + 0.6, 2.6, z * 2.6], 0.24, 10), beam([h + 1.2, 0, z * 1.6], [h + 5.4, 0, z * 5.2], 0.34, 16), beam([h + 1.2, 0, z * 1.6], [h + 8.2, 0, z * 5.4], 0.2, 16));
  for (const z of [-2, 0, 2]) c.add(m.quietDark, beam([h + 1.05, 3, z], [h + 1.05, 40, z], 0.06, 6)); // hoist cables
  carriage.add(left, right, c.build());
  const root = new THREE.Group();
  root.add(tower, carriage);
  return { root: shade(root), carriage, left, right };
}
/** Launch mount: a clamped ring on legs, with feed lines and a water-cooled plate below. */
export function launchMount(h: number, r: number) {
  const m = mats(), k = new Kit();
  k.add(m.truss, lathe([[r + 2.6, h - 3], [r + 2.8, h - 2.8], [r + 2.8, h - 0.3], [r + 2.5, h], [r + 0.3, h], [r + 0.3, h - 3], [r + 2.6, h - 3]], 72));
  for (const y of [h - 2.5, h - 1.5, h - 0.6]) k.add(m.quietDark, lathe([[r + 2.8, y - 0.1], [r + 2.95, y - 0.1], [r + 2.95, y + 0.1], [r + 2.8, y + 0.1]], 72));
  for (const p of around(20, r + 0.5)) k.add(m.quietDark, spun(box(0.7, 0.6, 0.5, r + 0.6, h + 0.2, 0), p.a), spun(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 12).rotateZ(Math.PI / 2).translate(r + 1.4, h + 0.2, 0), p.a));
  const legs = around(6, r + 1.5);
  legs.forEach((p, i) => {
    const q = legs[(i + 1) % 6];
    k.add(m.truss, new THREE.CylinderGeometry(0.85, 0.95, h - 3, 26).translate(p.x, (h - 3) / 2, p.z)); k.add(m.dark, new THREE.CylinderGeometry(1.4, 1.5, 0.7, 26).translate(p.x, 0.35, p.z), new THREE.CylinderGeometry(1.15, 1.15, 0.4, 26).translate(p.x, h - 3.1, p.z));
    k.add(m.quietMetal, beam([p.x, h * 0.3, p.z], [q.x, h * 0.3, q.z], 0.2, 10), beam([p.x, h * 0.3, p.z], [q.x, h - 3.4, q.z], 0.16, 8), beam([p.x, h - 3.4, p.z], [q.x, h * 0.3, q.z], 0.16, 8));
    k.add(m.quietWhite, beam([p.x * 1.16, 0.4, p.z * 1.16], [p.x * 1.16, h - 1.4, p.z * 1.16], 0.17, 12));
  });
  k.add(m.metal, new THREE.CylinderGeometry(r + 0.8, r + 1, 0.3, 48).translate(0, 0.15, 0));
  return shade(k.build());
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
