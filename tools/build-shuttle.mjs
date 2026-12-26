/**
 * Assembles public/models/shuttle.glb from NASA's free 3D library.
 * Only needed if you want to regenerate the model; the site uses the result.
 *
 *   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions draco3dgltf sharp
 *   node tools/build-shuttle.mjs <folder with the NASA .glb files>
 *
 * Source: github.com/nasa/NASA-3D-Resources, "Space Shuttle (D)" and
 * "Space Shuttle Parts". NASA insignia are painted out, as its media rules ask.
 * The files are modelled in inches and share one origin, so parts are placed
 * from published Shuttle station numbers.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, mergeDocuments, unpartition } from '@gltf-transform/functions';
import draco from 'draco3dgltf';
import sharp from 'sharp';

const dir = process.argv[2], out = process.argv[3] ?? 'public/models/shuttle.glb';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() });
const FILES = { orbiter: 'Space_Shuttle__D_', doorL: 'fix_door-prt', doorR: 'fix_door-stb', engine: 'fix_eng', tank: 'External_tank', booster: 'Solid_Rocket_Booster' };

/** [x, y, w, h] areas holding NASA insignia, in texture pixels, and where to copy clean paint from. */
const INSIGNIA = { wingtop: [[36, 118, 74, 100, 112, 118]], 'side-stb': [[84, 38, 27, 24, 60, 38]], 'side-prt': [[84, 38, 27, 24, 60, 38]] };

/** Flags keep their colour; everything else is neutralised. */
const FLAGS = { wingtop: [58, 410, 112, 490], 'side-stb': [228, 38, 264, 60], 'side-prt': [228, 38, 264, 60] };

const clean = async (name, image) => {
  let { data, info } = await sharp(image).flatten({ background: '#ffffff' }).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  for (const [x, y, pw, ph, sx, sy] of INSIGNIA[name] ?? []) {
    const src = Buffer.from(data);
    for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) for (let k = 0; k < c; k++)
      data[((y + j) * w + x + i) * c + k] = src[((sy + j) * w + sx + (i % 22)) * c + k];
  }
  for (let i = 0; i < data.length; i += c) {
    // The source photos carry teal and purple casts in the blacks. Neutralise them, but keep the flag.
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const l = 0.3 * r + 0.59 * g + 0.11 * b, px = (i / c) % w, py = Math.floor(i / c / w), F = FLAGS[name];
    const flag = F && px >= F[0] && py >= F[1] && px <= F[2] && py <= F[3];
    const keep = name === 'ET ALL' || name === 'SRB_ALL' || flag ? 1 : 0.12;
    for (let k = 0; k < 3; k++) data[i + k] = Math.max(0, Math.min(255, l + (data[i + k] - l) * keep));
  }
  return sharp(data, { raw: { width: w, height: h, channels: c } }).webp({ quality: 92 }).toBuffer();
};

const doc = new Document();
doc.createBuffer();
doc.createExtension(EXTTextureWebP).setRequired(true);
const scene = doc.createScene('shuttle');
for (const [key, file] of Object.entries(FILES)) {
  const src = await io.read(`${dir}/${file}.glb`);
  for (const e of src.getRoot().listExtensionsUsed()) if (!/webp/i.test(e.extensionName)) e.dispose();
  for (const t of src.getRoot().listTextures()) t.setImage(await clean(t.getName(), t.getImage())).setMimeType('image/webp');
  const map = mergeDocuments(doc, src);
  const group = doc.createNode(key);
  for (const s of src.getRoot().listScenes()) {
    const copy = map.get(s);
    for (const n of copy.listChildren()) group.addChild(n);
    copy.dispose();
  }
  scene.addChild(group);
}
doc.getRoot().setDefaultScene(scene);

const look = (m, color, rough, metal = 0) => m.setBaseColorFactor([...color, 1]).setRoughnessFactor(rough).setMetallicFactor(metal);
for (const m of doc.getRoot().listMaterials()) {
  const n = m.getName();
  m.setDoubleSided(false);
  if (m.getBaseColorTexture()) look(m, /ET ALL|et all/.test(n) ? [1, 1, 1] : [0.94, 0.94, 0.94], /belly/.test(n) ? 0.38 : 0.62);
  else if (/^shut-doors|bay (prt|stb) (wedges|edges)|doors edge|fusolage aft fla|OMS pods side|whi/.test(n)) look(m, [0.86, 0.86, 0.85], 0.62);
  else if (/glass|blac|win-out/.test(n)) look(m, [0.01, 0.012, 0.015], 0.08);
  else if (/belly flap|cockpit side|nose tip/.test(n)) look(m, [0.035, 0.035, 0.038], 0.42);
  else if (/eng (in|out)|RCS|pod .* back/.test(n)) look(m, [0.2, 0.19, 0.185], 0.38, 0.9);
  else if (/default#1/.test(n)) look(m, [0.1, 0.1, 0.1], 0.5, 0.6);
  if (/eng in/.test(n)) m.setDoubleSided(true);
}
await doc.transform(prune(), dedup(), unpartition());
await io.write(out, doc);
console.log('wrote', out);
