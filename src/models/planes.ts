import * as THREE from 'three';
import { mats, spun, type Craft, type Piece } from './craft';
import { Kit, place, ring } from './kit';
import { bolts, foil, motor, pipe, rod, shell, smooth } from './parts';
import { Skin, soot, speck, unwrap } from './skin';

/** Loft: closed cross-sections stacked along y. Each section is a rounded square. */
function loft(rows: { y: number; w: number; n: number }[], seg = 96) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  rows.forEach((s, j) => {
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
      const f = 1 / Math.pow(Math.pow(Math.abs(c), s.n) + Math.pow(Math.abs(d), s.n), 1 / s.n);
      pos.push(c * f * s.w, s.y, d * f * s.w);
      uv.push(i / seg, j / (rows.length - 1));
    }
  });
  const w = seg + 1;
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * w + i;
    idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** DC-X: 12 m tall, 4.1 m across the base, a rounded square narrowing to a blunt tip. */
export const dcxWidth = (y: number) => (y < 3.2 ? 2.05 - y * 0.055 : y < 10.2 ? 1.874 - (y - 3.2) * 0.165 : 0.719 * Math.sqrt(Math.max(0.00001, 1 - Math.pow((y - 10.2) / 1.8, 1.3))));
export function dcx(): Craft {
  const m = mats(), k = new Kit(), ink: number[] = [], Q = Math.PI / 2;
  const sq = (y: number) => 5.5 - 3.4 * Math.min(1, y / 9.5);
  const skin = new Skin(1.9, 0.5, 12, '#d9dadb', 0.46, 1024, 1024);
  for (const y of [1.0, 2.5, 4.05, 5.6, 7.1, 8.5, 9.8]) skin.ring(y, -0.6, 2, 0.2).rivets(y + 0.09, 0.12).rivets(y - 0.09, 0.12);
  for (let i = 0; i < 4; i++) {
    const f = i * Q, e = f + Q / 2;
    skin.line(f - 0.34, 0.5, 8.5, -0.45, 1, 0.12).line(f + 0.34, 0.5, 8.5, -0.45, 1, 0.12);
    // black strips running down the corners from the nose
    skin.draw(e, 9.9, (g) => { g.fillStyle = '#141416'; g.beginPath(); g.moveTo(-0.3, -1.25); g.lineTo(0.3, -1.25); g.lineTo(0.34, 1.5); g.lineTo(0.16, 1.9); g.lineTo(-0.16, 1.9); g.lineTo(-0.34, 1.5); g.closePath(); g.fill(); });
    skin.patch(f, 1.72, 1.55, 1.3, { color: '#1c1d20', depth: -0.3, round: 0.06, edge: 0.6, rough: 0.6 }); // body flap in its recess
    skin.patch(f - 0.62, 3.2, 0.5, 0.7, { depth: 0.25, round: 0.2, edge: 0.35 }).patch(f + 0.5, 4.8, 0.36, 0.36, { depth: 0.25, round: 1, edge: 0.35 }).patch(f, 6.35, 0.8, 0.9, { depth: 0.25, round: 0.15, edge: 0.35 }).patch(f - 0.1, 9.1, 0.44, 0.3, { depth: 0.3, round: 0.3, edge: 0.4 });
    skin.patch(e, 0.9, 0.9, 0.7, { color: '#26272a', depth: -0.3, edge: 0.5 });
  }
  skin.flag(Q - 0.02, 7.75, 0.78);
  skin.grime(soot(0.5, 3.4, 0.5, 0.35), [74, 62, 54]).grime((u, y, n) => 0.12 * n.streak(u, y) * (1 - y / 14), [120, 110, 100]);
  const N = 34, rows = [...Array.from({ length: 30 }, (_, i) => 0.5 + (9.7 * i) / 30), ...Array.from({ length: N + 1 }, (_, i) => 10.2 + 1.8 * (1 - Math.pow(1 - i / N, 2)))];
  k.add(skin.material({ clearcoat: 0.45, clearcoatRoughness: 0.3 }), unwrap(loft(rows.map((y) => ({ y, w: dcxWidth(y), n: sq(y) })), 128), 0.5, 12));
  // base: heat shield with a scalloped recess for each engine
  k.add(m.quietSoot, loft([{ y: 0.52, w: 2.022, n: 5.4 }, { y: 0.24, w: 1.94, n: 5 }, { y: 0.34, w: 1.7, n: 4 }, { y: 0.36, w: 0.01, n: 4 }]));
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    motor(k, x * 0.86, 0.42, z * 0.86, { exit: 0.5, len: 1.0, bands: [0.45, 0.62, 0.8], manifold: 0.94, tubes: true });
    k.add(m.quietDark, new THREE.TorusGeometry(0.6, 0.05, 10, 44).rotateX(Q).translate(x * 0.86, 0.3, z * 0.86));
  }
  for (let i = 0; i < 4; i++) {
    const f = i * Q, c = f + Q / 2, tilt = 0.055;
    // flap plate with stiffeners and hinge line; it stands a little proud
    k.add(m.quietDark, spun(place(new THREE.BoxGeometry(0.05, 1.16, 1.38), 1.965, 1.7, 0, 0, 0, tilt), f));
    for (const z of [-0.45, 0, 0.45]) k.add(m.quietBlack, spun(place(new THREE.BoxGeometry(0.04, 1.06, 0.06), 2.0, 1.7, z, 0, 0, tilt), f));
    k.add(m.quietMetal, spun(place(new THREE.CylinderGeometry(0.035, 0.035, 1.42, 14), 1.955, 2.32, 0, Q, 0, 0), f));
    for (const z of [-0.5, 0.5]) k.add(m.quietMetal, spun(place(new THREE.BoxGeometry(0.1, 0.16, 0.1), 1.96, 2.32, z), f));
    // thruster ports and vents
    for (const z of [-0.22, 0.22]) k.add(m.quietBell, spun(place(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 18, 1, true), dcxWidth(8.8) + 0.02, 8.8, z, 0, 0, -Q), f));
    // landing gear: piston, braces and a round pad
    const q = (r: number, y: number, o = 0): [number, number, number] => [Math.cos(c) * r - Math.sin(c) * o, y, Math.sin(c) * r + Math.cos(c) * o];
    k.add(m.metal, rod(q(1.98, 0.5), q(2.3, -0.5), 0.11), rod(q(2.2, -0.3), q(2.44, -1.06), 0.068));
    for (const o of [-0.3, 0.3]) k.add(m.quietMetal, rod(q(1.5, 0.34, o), q(2.3, -0.52, 0), 0.036));
    k.add(m.quietDark, place(new THREE.TorusGeometry(0.115, 0.025, 8, 24), ...q(2.3, -0.5), 0, 0, 0));
    k.add(m.quietDark, place(new THREE.CylinderGeometry(0.12, 0.2, 0.12, 24), ...q(2.45, -1.06)), place(new THREE.CylinderGeometry(0.33, 0.36, 0.08, 32), ...q(2.45, -1.18)));
    k.add(m.quietMetal, pipe([q(2.05, 0.4, 0.1), q(2.32, -0.05, 0.16), q(2.42, -0.5, 0.1), q(2.42, -0.9, 0.06)], 0.018));
  }
  // air data probe at the very tip
  k.add(m.quietMetal, new THREE.CylinderGeometry(0.018, 0.035, 0.62, 14).translate(0, 12.26, 0), new THREE.CylinderGeometry(0.07, 0.1, 0.1, 20).translate(0, 11.99, 0));
  const spot = (a: number, y: number) => { const n = sq(y), c = Math.cos(a), d = Math.sin(a), f = dcxWidth(y) / Math.pow(Math.abs(c) ** n + Math.abs(d) ** n, 1 / n); return [c * f, y, d * f]; };
  for (const y of [0.5, 2.5, 4.05, 5.6, 7.1, 8.5, 10.2]) for (let i = 0; i < 72; i++) ink.push(...spot((i / 72) * Math.PI * 2, y), ...spot(((i + 1) / 72) * Math.PI * 2, y));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 15; j++) for (const t of [0, 0.72]) ink.push(...spot(i * Q + Q / 2, 0.5 + (j + t) * 0.65));
  return { root: new THREE.Group(), pieces: { body: { group: k.build(), ink } }, min: -1.24, max: 12, k: 3.8 };
}

/**
 * SpaceShipOne: 8.5 m long, 8.2 m span, 1.52 m body. Modelled nose up, belly
 * towards -z. The rear half of the wing and both tail booms fold about one hinge.
 */
export const SS1 = { hingeY: 2.05, hingeZ: 0.34 };
/** Ablative coating on the leading edges: dusty red, crossed by black lines. */
function ablative() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#8d4640'; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${speck(i) > 0.5 ? '60,24,24' : '176,104,92'},.14)`; g.beginPath(); g.ellipse(speck(i + 300) * 512, speck(i + 600) * 128, 5 + speck(i + 900) * 26, 3 + speck(i + 1200) * 9, 0.4, 0, 7); g.fill(); }
  g.strokeStyle = '#151213'; g.lineWidth = 5;
  for (let i = -3; i < 19; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 64, 128); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.repeat.set(4, 4);
  return new THREE.MeshPhysicalMaterial({ name: 'quiet-ablative', map: t, roughness: 0.66 });
}
/** Flat marking: draws on a clear sheet `w` by `h` metres. */
function decal(w: number, h: number, f: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = Math.round(w * 400); c.height = Math.round(h * 400);
  const g = c.getContext('2d')!; g.scale(400, 400); f(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshPhysicalMaterial({ name: 'quiet-decal', map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
}
export function spaceShipOne(): Craft {
  const m = mats(), b = new Kit(), ink: number[] = [], R = 0.76, UP = Math.PI / 2, red = ablative();
  const curve = new THREE.CatmullRomCurve3(([[0.4, 0.55], [0.46, 0.9], [0.56, 1.6], [0.68, 2.5], [R, 3.4], [R, 4.6], [0.745, 5.4], [0.69, 6.2], [0.585, 6.95], [0.44, 7.6], [0.3, 8.1], [0.17, 8.37], [0.085, 8.47], [0.001, 8.5]] as [number, number][]).map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const pts = curve.getPoints(120).map((p): [number, number] => [p.x, p.y]);
  const radius = (y: number) => { let i = pts.findIndex((p) => p[1] > y); i = Math.max(1, i); const [A, B] = [pts[i - 1], pts[i]]; return A[0] + ((B[0] - A[0]) * (y - A[1])) / (B[1] - A[1] || 1); };
  const sag = (y: number) => (y > 5.6 ? -0.2 * Math.pow((y - 5.6) / 2.9, 2) : 0); // the nose droops
  const droop = (g: THREE.BufferGeometry) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + sag(p.getY(i))); return g; };

  const s = new Skin(R, 0.55, 8.5, '#dadad7', 0.36, 1024, 1024);
  for (const y of [1.5, 3.05, 4.7, 5.3, 7.35]) s.ring(y, -0.5, 1, 0.2);
  s.line(UP, 1.5, 5.3, -0.4, 1, 0.12).line(0, 0.6, 7.3, -0.3, 1, 0.1).line(Math.PI, 0.6, 7.3, -0.3, 1, 0.1);
  s.patch(0.05, 5.05, 0.72, 0.72, { depth: 0.2, round: 1, edge: 0.35 }).patch(Math.PI - 0.05, 5.05, 0.72, 0.72, { depth: 0.2, round: 1, edge: 0.35 });
  s.patch(-UP + 0.35, 3.3, 0.36, 1.1, { depth: 0.2, edge: 0.4 }).patch(-UP - 0.35, 3.3, 0.36, 1.1, { depth: 0.2, edge: 0.4 }).patch(-UP, 6.9, 0.2, 0.7, { depth: 0.2, edge: 0.35 });
  // blue shards and white stars wrapped round the underside of the nose
  s.draw(-UP, 7.45, (g) => {
    for (let i = 0; i < 230; i++) {
      const x = (speck(i + 11) * 2 - 1) * 1.55, edge = 0.62 - 0.36 * Math.abs(x), y = -0.75 + speck(i + 311) * (edge + 0.75), q = 0.05 + speck(i + 611) * 0.13, a = speck(i + 911) * 6.28;
      g.fillStyle = speck(i + 77) > 0.24 ? '#1c3f94' : '#16306f';
      g.beginPath(); g.moveTo(x + Math.cos(a) * q * 1.7, y + Math.sin(a) * q * 1.7); g.lineTo(x + Math.cos(a + 1.9) * q, y + Math.sin(a + 1.9) * q); g.lineTo(x + Math.cos(a + 3.3) * q * 0.9, y + Math.sin(a + 3.3) * q * 0.9); g.lineTo(x + Math.cos(a + 4.8) * q * 0.6, y + Math.sin(a + 4.8) * q * 0.6); g.closePath(); g.fill();
    }
    g.fillStyle = '#e4e4e2';
    for (let i = 0; i < 44; i++) {
      const x = (speck(i + 1500) * 2 - 1) * 1.4, y = -0.7 + speck(i + 1600) * (1.2 - 0.36 * Math.abs(x)), q = 0.035 + speck(i + 1700) * 0.06, t = speck(i + 1800) * 6;
      g.beginPath(); for (let j = 0; j < 10; j++) { const p = t + (j * Math.PI) / 5, r = j % 2 ? q * 0.4 : q; g.lineTo(x + Math.cos(p) * r, y + Math.sin(p) * r); } g.closePath(); g.fill();
    }
  });
  // scorched cap over the tip, running further back underneath
  s.grime((u, y, n) => { const under = 0.5 - 0.5 * Math.cos((u - 0) * Math.PI * 2), e = 8.24 - 0.62 * under; return THREE.MathUtils.smoothstep(y, e - 0.03, e + 0.03) * (0.9 + 0.1 * n.cloud(u, y)); }, [74, 46, 38], 0.2)
    .grime((u, y, n) => (y > 7.5 ? 0.55 * n.fine(u, y * 3) * THREE.MathUtils.smoothstep(y, 8.1, 8.3) : 0), [28, 20, 18]).grime(soot(0.55, 1.5, 0.6), [40, 36, 34]).grime((u, y, n) => 0.08 * n.streak(u, y), [120, 112, 104]);
  b.add(s.material({ clearcoat: 0.7, clearcoatRoughness: 0.2 }), droop(shell(pts, 0.55, 8.5, 128)));
  motor(b, 0, 0.72, 0, { exit: 0.37, len: 0.95, throat: 0.13, bands: [0.5], vac: true });
  b.add(m.quietSoot, new THREE.RingGeometry(0.12, 0.41, 48).rotateX(UP).translate(0, 0.6, 0));
  bolts(b, 0.47, 0.88, 26, 0.009);
  // Portholes follow the curve of the hull: dark seal, glass, and a thin bright rim.
  const disc = (y: number, a: number, q: number, off: number, inner = 0) => {
    const pos: number[] = [], idx: number[] = [], n = 36, rings = 5;
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2, f = inner + (1 - inner) * (j / rings), yy = y + Math.sin(t) * q * f * 1.12, r = radius(yy) + off, aa = a + (Math.cos(t) * q * f) / r;
      pos.push(Math.cos(aa) * r, yy, Math.sin(aa) * r);
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i; idx.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(idx); g.computeVertexNormals();
    const e = n * 3 + 8, P = g.getAttribute('position'), M = g.getAttribute('normal');
    if (P.getX(e) * M.getX(e) + P.getZ(e) * M.getZ(e) < 0) { g.setIndex(idx.reverse()); g.computeVertexNormals(); }
    return droop(g);
  };
  const ports: [number, number, number][] = [[7.42, 0.52, 0.12], [7.2, 1.45, 0.12], [7.28, 2.3, 0.1], [6.78, 0.36, 0.135], [6.72, 1.06, 0.135], [6.6, 1.78, 0.135], [6.05, 0.62, 0.135], [6.0, 1.32, 0.135], [5.95, 2.05, 0.125], [5.5, 1.02, 0.12]];
  for (const [y, a, q] of ports) for (const side of [1, -1]) {
    b.add(m.quietMetal, disc(y, UP + side * a, q * 1.16, 0.003));
    b.add(m.quietBlack, disc(y, UP + side * a, q * 1.08, 0.006));
    b.add(m.glass, disc(y, UP + side * a, q, 0.01));
  }
  // One wing, cut along the hinge: everything ahead of it is fixed.
  const wing = (side: number): [number, number, number, number, number][] => [[side * 0.2, 4.62, 0.78, 0, 0.085], [side * 0.7, 4.28, 0.8, 0, 0.09], [side * 1.6, 3.5, 0.86, 0.01, 0.1], [side * 2.5, 2.8, 0.92, 0.02, 0.11]];
  const cut = (g: THREE.BufferGeometry, front: boolean) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setY(i, front ? Math.max(SS1.hingeY + 0.012, p.getY(i)) : Math.min(SS1.hingeY - 0.012, p.getY(i))); g.computeVertexNormals(); return smooth(g, 30); };
  const edge = (secs: [number, number, number, number, number][], c: number) => foil(secs.map(([x, le, te, z, t]) => [x, le + 0.014, te, z, t * 1.06]), 0, c, 10);
  for (const side of [1, -1]) {
    b.add(m.white, cut(foil(wing(side), 0, 1, 44), true).translate(0, 0, SS1.hingeZ));
    b.add(red, edge(wing(side), 0.075).translate(0, 0, SS1.hingeZ));
    b.add(m.quietDark, rod([side * 0.72, 3.9, SS1.hingeZ + 0.16], [side * 0.72, 2.1, SS1.hingeZ + 0.19], 0.008), rod([side * 1.6, 3.2, SS1.hingeZ + 0.128], [side * 1.6, 2.1, SS1.hingeZ + 0.148], 0.007));
  }
  for (let x = -2.2; x <= 2.21; x += 0.55) b.add(m.quietMetal, place(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 14), x, SS1.hingeY + 0.01, SS1.hingeZ + 0.1, 0, 0, UP));
  // nose skid and the little probe on top
  b.add(m.quietMetal, rod([0, 7.3, -radius(7.3) + sag(7.3) + 0.02], [0, 7.08, -radius(7.1) + sag(7.1) - 0.1], 0.03), rod([0, 5.25, radius(5.25)], [0, 5.32, radius(5.25) + 0.16], 0.012));
  for (const y of [1.5, 3.05, 4.7, 5.4]) ring(radius(y), y, 56, ink);

  const t = new Kit(); // tail: origin on the hinge line
  for (const side of [1, -1]) {
    t.add(m.white, cut(foil(wing(side), 0, 1, 44), false).translate(0, -SS1.hingeY, 0));
    const x = side * 2.6;
    // Boom: a deep blade that narrows at the waist and spreads into fin and rudder.
    const o = new THREE.Shape();
    o.moveTo(0.16, 0.62); o.bezierCurveTo(0.3, 0.3, 0.3, -0.3, 0.27, -0.9); o.bezierCurveTo(0.26, -1.5, 0.4, -2.0, 0.72, -2.62); o.lineTo(0.7, -3.0); o.lineTo(-0.3, -2.86);
    o.bezierCurveTo(-0.36, -2.4, -0.16, -1.7, -0.17, -1.2); o.bezierCurveTo(-0.2, -0.6, -0.42, -0.4, -0.46, 0.05); o.bezierCurveTo(-0.4, 0.35, -0.1, 0.62, 0.16, 0.62);
    const blade = new THREE.ExtrudeGeometry(o, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.075, bevelSize: 0.13, bevelOffset: -0.13, bevelSegments: 8, curveSegments: 28 }).translate(0, 0, -0.01).rotateY(-UP);
    t.add(m.white, blade.translate(x, 0, 0));
    t.add(m.quietDark, rod([x + side * 0.088, -2.42, -0.2], [x + side * 0.088, -2.34, 0.44], 0.007), rod([x - side * 0.088, -2.42, -0.2], [x - side * 0.088, -2.34, 0.44], 0.007));
    // stabiliser reaching outboard, with its hinge line and actuator
    const st: [number, number, number, number, number][] = [[side * 2.62, -1.42, -2.55, 0.02, 0.1], [side * 3.3, -1.66, -2.52, 0.03, 0.1], [side * 4.08, -1.95, -2.48, 0.04, 0.09]];
    t.add(m.white, foil(st, 0, 1, 26)); t.add(red, edge(st, 0.09));
    t.add(m.quietDark, rod([side * 2.7, -2.18, 0.066], [side * 4.02, -2.26, 0.066], 0.008), rod([side * 2.7, -2.18, -0.022], [side * 4.02, -2.26, -0.01], 0.008));
    t.add(m.quietMetal, rod([x + side * 0.12, -1.75, 0.1], [x + side * 0.12, -2.2, 0.12], 0.026), rod([side * 2.2, 0.0, 0.1], [side * 2.2, -0.5, 0.11], 0.035));
    const mark = (w: number, h: number, y: number, z: number, f: (g: CanvasRenderingContext2D) => void) => t.add(decal(w, h, f), new THREE.PlaneGeometry(w, h).rotateZ(-UP).rotateY(side * UP).translate(x + side * 0.0895, y, z));
    mark(0.7, 0.2, -2.72, 0.2, (g) => { g.fillStyle = '#1b1d21'; g.font = '600 0.16px Geist, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N328KF', 0.35, 0.1); });
    mark(0.34, 0.19, -2.5, 0.18, (g) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#e8e8e8' : '#a3202c'; g.fillRect(0, (i * 0.19) / 13, 0.34, 0.016); } g.fillStyle = '#25305c'; g.fillRect(0, 0, 0.14, 0.1); });
  }
  const inner = new THREE.Group(), tail = new THREE.Group();
  inner.name = 'hinge';
  inner.add(t.build());
  tail.add(inner);
  tail.position.set(0, SS1.hingeY, SS1.hingeZ);
  const pieces: Record<string, Piece> = { body: { group: b.build(), ink }, tail: { group: tail, on: 'body' } };
  return { root: new THREE.Group(), pieces, min: -0.95, max: 8.5, k: 5.2 };
}
/** 0 = gliding, 1 = folded up 70 degrees for the fall. */
export const feather = (tail: THREE.Group, k: number) => { tail.children[0].rotation.x = -k * THREE.MathUtils.degToRad(70); };
