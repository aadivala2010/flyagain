import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import * as THREE from 'three';
import './style.css';
import { Blueprint } from './engine/blueprint';
import { CameraTrack } from './engine/camera';
import { clamp, lerp, pulse, ramp } from './engine/math';
import { flash } from './engine/fire';
import { Overlay } from './engine/overlay';
import { bakeSmoke } from './engine/smoke';
import { collectFires } from './engine/plume';
import { QualityMonitor, Stage, TIERS } from './engine/stage';
import { Thread } from './engine/thread';
import { content, type SceneId } from './content';
import { chapterStarts, film as scenes, filmLength, scrollLength, span, stops, toFilm, toScroll } from './film';
import { GENERIC, buildGeneric } from './models/generic';
import { SHUTTLE, loadShuttle } from './models/shuttle';
import { cameraKeys, chapterKeys } from './scenes/camera';
import { closingScene } from './scenes/closing';
import { finaleScene, type Finale } from './scenes/finale';
import { opening } from './scenes/opening';
import { problem } from './scenes/problem';
import { shuttleScene } from './scenes/shuttle';
import { chapterDrawings, threadScript } from './scenes/threads';
import { cast } from './scenes/cast';
import type { Example } from './scenes/flight';
import type { SceneRig } from './scenes/world';

gsap.registerPlugin(ScrollTrigger);
const params = new URLSearchParams(location.search);
history.scrollRestoration = 'manual';

const loader = document.getElementById('loader')!;
const bar = loader.querySelector<HTMLElement>('.bar')!, ship = loader.querySelector<HTMLElement>('.ship')!;
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));
const loaded = async (p: number) => {
  const w = loader.querySelector<HTMLElement>('.track')!.clientWidth - 120;
  bar.style.transform = `scaleX(${(p * w) / (w + 120)})`;
  ship.style.transform = `translateX(${p * w}px)`;
  await breathe();
};

async function start() {
  await loaded(0.02);
  // The rockets carry painted lettering, so the typeface has to be there first.
  await document.fonts.load('200 100px Geist');
  await document.fonts.ready;
  const stage = new Stage(document.getElementById('stage') as HTMLCanvasElement);
  await loaded(0.15);
  bakeSmoke(stage.renderer);
  await loaded(0.22);

  // ---- Models ----
  const skipEdges = (m: THREE.Mesh) => (m.material as THREE.Material).name.startsWith('quiet');
  const rocket = buildGeneric();
  await loaded(0.36);
  const sheet = new Blueprint(rocket.root, GENERIC.nozzle, GENERIC.top);
  sheet.add(rocket.lower, { ink: rocket.ink.lower, skipEdges });
  sheet.add(rocket.upper, { ink: rocket.ink.upper, skipEdges });
  await loaded(0.46);
  const ghost = buildGeneric();
  const lines = new Blueprint(ghost.root, GENERIC.nozzle, GENERIC.top);
  lines.add(ghost.lower, { ink: ghost.ink.lower, skipEdges });
  lines.add(ghost.upper, { ink: ghost.ink.upper, skipEdges });
  await loaded(0.56);
  const shuttle = await loadShuttle(`${import.meta.env.BASE_URL}models/shuttle.glb`);
  await loaded(0.68);
  const stack = new Blueprint(shuttle.root, 0, SHUTTLE.height);
  const parts = {
    orbiter: stack.add(shuttle.orbiter, { edge: 24 }),
    tank: stack.add(shuttle.tank, { edge: 32 }),
    left: stack.add(shuttle.boosters[0], { edge: 32 }),
    right: stack.add(shuttle.boosters[1], { edge: 32 }),
  };
  await loaded(0.72);

  // ---- Scenes ----
  const S = { problem: span('problem').start, shuttle: span('shuttle').start };
  const s1 = opening(rocket, sheet);
  const s3 = problem(rocket, sheet, ghost, lines, S.problem);
  const s5 = shuttleScene(shuttle, stack, parts, S.shuttle);
  const rigs: SceneRig[] = [s1, s3, s5];
  const examples: Partial<Record<SceneId, Example>> = {};
  let finale: Finale | undefined;
  const players: typeof cast = [
    ...cast,
    ['finale', (at) => (finale = finaleScene(at, examples, shuttle, stack, () => s5.update(S.shuttle + 1.2)))],
    ['closing', closingScene(rocket, sheet)],
  ];
  for (let i = 0; i < players.length; i++) {
    const [id, make] = players[i], at = span(id).start, e = make(at, examples);
    examples[id] = e;
    rigs.push({ group: e.group, from: e.from, to: e.to, update: (p) => { e.update(p - at); for (const b of e.sheets) if (b.root.visible) b.sync(); }, scrim: e.scrim && ((p) => e.scrim!(p - at)), setSmoke: e.setSmoke });
    await loaded(0.72 + (0.1 * (i + 1)) / players.length);
  }
  const drawings = chapterDrawings(), drawThread = threadScript(examples, s5);
  const thread = new Thread();
  stage.scene.add(rocket.root, ghost.root, shuttle.root, thread.group, drawings.group, ...rigs.map((r) => r.group));
  stage.onTier = (d) => rigs.forEach((r) => r.setSmoke?.(d));

  const track = new CameraTrack([...cameraKeys, ...chapterKeys, ...Object.values(examples).flatMap((e) => e.keys)]);
  const overlay = new Overlay({ problem: s3.anchors, shuttle: s5.anchors, ...Object.fromEntries(Object.entries(examples).map(([k, e]) => [k, e.anchors])) }, chapterStarts, filmLength);

  // ---- One frame of film, entirely decided by `pos` ----
  const scrim = document.getElementById('scrim')!;
  const focus = new THREE.Vector3(), lightAt = new THREE.Vector3(), lightDir = new THREE.Vector3();
  const draw = (pos: number) => {
    const w = innerWidth, h = innerHeight;
    rocket.root.visible = ghost.root.visible = shuttle.root.visible = false;
    rocket.legs!.visible = false;
    flash.value = 0;
    if (pos < finale!.from || pos > finale!.to) finale!.release();
    for (const r of rigs) {
      r.group.visible = pos >= r.from && pos <= r.to;
      if (r.group.visible) r.update(pos);
    }
    for (const b of [sheet, lines, stack]) if (b.root.visible) b.sync();
    collectFires();
    track.apply(pos, stage.camera, w, h, focus);
    drawThread(thread, pos);
    drawings.update(pos);

    // The key light follows the subject.
    let room = 0.9;
    // The scene we are in lights itself. Between two of them, the next one does.
    const i = Math.max(0, scenes.filter((s) => pos > s.start - 0.05).length - 1), here = examples[scenes[i].id], next = examples[scenes[i + 1]?.id];
    const [lit, from] = here?.group.visible ? [here, scenes[i].start] : content[scenes[i].id].kind !== 'example' && next?.group.visible ? [next, scenes[i + 1].start] : [];
    if (lit) {
      const l = lit.light(pos - from!, lightAt, lightDir);
      stage.light(lightAt, lightDir, l.power, l.radius);
      room = l.room ?? 0.9 * Math.min(1, l.power / 1.5);
    } else if (pos < S.problem - 0.3) {
      lightAt.copy(rocket.root.position).add(new THREE.Vector3(0, 32, 0));
      stage.light(lightAt, lightDir.set(-0.95, 0.35, 0.3), 1.7, 48);
    } else if (pos < S.shuttle - 0.3) {
      lightAt.copy(rocket.root.position).add(new THREE.Vector3(0, 10, 0));
      stage.light(lightAt, lightDir.set(-0.95, 0.38, 0.35), 1.7, 90);
    } else {
      const k = ramp(1.9, 2.1, pos - S.shuttle);
      if (k > 0.5) shuttle.orbiter.getWorldPosition(lightAt); else lightAt.copy(shuttle.root.position).add(new THREE.Vector3(0, 28, 0));
      stage.light(lightAt, lightDir.set(lerp(-0.7, -0.35, k), lerp(0.5, 0.9, k), lerp(0.75, 0.25, k)), lerp(1.5, 1.9, k), k > 0.5 ? 30 : 44);
    }
    stage.scene.environmentIntensity = room;
    let shade = 0;
    for (const r of rigs) if (r.group.visible && r.scrim) shade = Math.max(shade, r.scrim(pos));
    // Launch smoke rolls towards the words: keep them on black.
    for (const s of scenes) if (content[s.id].kind === 'example' && s.length >= 3) shade = Math.max(shade, pulse(s.start + 1.7, s.start + 1.76, s.start + 1.96, s.start + 2.04, pos));
    // As a scene leaves, keep whatever passes behind the words black until they have gone.
    for (const s of scenes) if (content[s.id].kind === 'example') {
      const end = s.start + s.length;
      if (pos > end - 0.25 && pos < end + 0.02) shade = Math.max(shade * (1 - ramp(end - 0.1, end - 0.04, pos)), pulse(end - 0.25, end - 0.18, end - 0.09, end + 0.02, pos));
    }
    scrim.style.opacity = shade.toFixed(3);
    overlay.update(pos, stage.camera, w, h);
    stage.render();
  };

  // ---- Size ----
  const spacer = document.getElementById('spacer')!;
  let screen = innerHeight, position = 0, dirty = true;
  const size = () => {
    screen = innerHeight;
    spacer.style.height = `${(scrollLength + 1) * screen}px`;
    stage.resize(innerWidth, innerHeight);
    overlay.resize(innerWidth, innerHeight);
    dirty = true;
  };
  size();

  // Warm every scene once behind the loading bar, so nothing compiles mid-talk.
  const tour = [0, 0.95, 1.2,
    ...scenes.slice(1).flatMap((s) => (content[s.id].kind === 'chapter' ? [s.start + 0.5] : [s.start + 1.2, s.start + 1.85, s.start + 2.1, s.start + s.length - 0.7, s.start + s.length - 0.4]))];
  for (let i = 0; i < tour.length; i++) {
    draw(tour[i]);
    await loaded(0.82 + (0.18 * (i + 1)) / tour.length);
  }
  if (params.has('q')) { stage.setTier(clamp(Number(params.get('q')) || 0, 0, TIERS.length - 1)); }

  // ---- Scroll ----
  scrollTo(0, 0);
  const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  const film = ScrollTrigger.create({
    trigger: spacer, start: 0, end: () => scrollLength * innerHeight, invalidateOnRefresh: true,
    onUpdate: (s) => { position = toFilm(s.progress * scrollLength); },
  });
  gsap.ticker.lagSmoothing(0);

  const monitor = new QualityMonitor(stage);
  monitor.enabled = !params.has('q');
  const readout = document.getElementById('fps')!;
  let last = -1;
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
    const moving = Math.abs(position - last) > 1e-6;
    monitor.frame(performance.now(), moving);
    if (!moving && !dirty) return; // nothing moved: hold the frame, rest the GPU
    draw(position);
    last = position;
    dirty = false;
    if (!readout.hidden) readout.textContent = `${monitor.fps.toFixed(0)} fps  ${TIERS[stage.tier].name}  ${position.toFixed(2)}`;
  });

  // Keep the same moment on screen when the window (or fullscreen) changes size.
  let settle = 0;
  addEventListener('resize', () => {
    const keep = position;
    size();
    lenis.resize();
    ScrollTrigger.refresh();
    lenis.scrollTo(toScroll(keep) * screen, { immediate: true, force: true });
    position = keep;
    clearTimeout(settle);
    settle = window.setTimeout(() => { lenis.resize(); film.refresh(); lenis.scrollTo(toScroll(keep) * innerHeight, { immediate: true, force: true }); dirty = true; }, 180);
  });

  // ---- Presenting keys ----
  let goal: number | null = null;
  const glide = (dir: 1 | -1) => {
    const from = goal ?? position;
    const next = dir > 0 ? stops.find((s) => s > from + 0.02) ?? filmLength : [...stops].reverse().find((s) => s < from - 0.02) ?? 0;
    goal = next;
    const distance = Math.abs(toScroll(next) - toScroll(position));
    const flight = distance - Math.abs(next - position); // the extra scrolling a launch adds
    lenis.scrollTo(toScroll(next) * screen, {
      duration: clamp(1.1 + (distance + flight) * 1.5, 1.2, 10),
      easing: (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
      force: true,
      onComplete: () => { goal = null; },
    });
  };
  addEventListener('wheel', () => { goal = null; }, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); if (!e.repeat) glide(1); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); if (!e.repeat) glide(-1); }
    else if (e.key === 'Home') { e.preventDefault(); goal = null; lenis.scrollTo(0, { duration: 2.5, force: true }); }
    else if (e.key.toLowerCase() === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
    else if (e.key.toLowerCase() === 'd') { readout.hidden = !readout.hidden; dirty = true; }
  });
  let idle = 0;
  addEventListener('mousemove', () => {
    document.body.classList.remove('presenting');
    clearTimeout(idle);
    idle = window.setTimeout(() => document.body.classList.add('presenting'), 1500);
  });

  if (import.meta.env.DEV || params.has('test')) {
    // Lets the screenshot checks jump to an exact moment.
    Object.assign(window, { filmAt: (p: number) => { position = p; last = p; draw(p); }, film: { length: filmLength, scrollLength, toFilm, toScroll, stops, stage, lenis, position: () => position } });
  }
  draw(0);
  loader.classList.add('done');
  setTimeout(() => { loader.remove(); document.getElementById('progress')!.style.opacity = '1'; }, 750);
  document.documentElement.dataset.ready = 'true';
}

start().catch((err) => {
  console.error(err);
  loader.innerHTML = '<p style="font-size:24px">This film needs WebGL 2. Try a current version of Chrome, Edge, Safari or Firefox.</p>';
});
