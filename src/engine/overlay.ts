import gsap from 'gsap';
import * as THREE from 'three';
import { content, type Callout, type ExampleCopy } from '../content';
import { film } from '../film';
import { lin, ramp } from './math';

const SVG = 'http://www.w3.org/2000/svg';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', parent?: Element) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.append(e);
  return e;
};
const svg = (tag: string, cls: string, parent: Element) => {
  const e = document.createElementNS(SVG, tag);
  e.setAttribute('class', cls);
  parent.append(e);
  return e;
};
const masked = (parent: Element, tag: 'h1' | 'h2' | 'div', cls: string, lines: string[]) => {
  const h = el(tag, cls, parent);
  return lines.map((t) => {
    const s = el('span', '', el('span', 'mask', h));
    s.textContent = t;
    return s;
  });
};

/** What a scene tells the overlay about its model. */
export interface Anchors {
  /** World position of a named point. */
  point(name: string, out: THREE.Vector3): THREE.Vector3;
  /** Bottom and top of the height bracket, plus the model's left edge. */
  height?: { bottom: THREE.Vector3; top: THREE.Vector3; left: THREE.Vector3 };
  /** Fraction of screen width where callout text starts, per hold. */
  column: [number, number];
  /** Lifts the labels above their anchors, as a fraction of screen height, per hold. */
  rise?: [number, number];
}

interface Tag { box: HTMLElement; path: Element; dot: Element; name: string; h: number; w: number; live: boolean }
interface TagSet { tags: Tag[]; column: number; rise: number; from: number; to: number; anchors: Anchors }
interface Bracket { box: HTMLElement; path: Element; from: number; to: number; anchors: Anchors; w: number }

/** Words written right beside a point of a drawing. */
interface Step { box: HTMLElement; at: string; from: number; to: number; anchors: Anchors; h: number; w: number }

/** A name centred under something. */
interface Name { box: HTMLElement; w: number; at: string; spans: [number, number][]; anchors: Anchors }

export class Overlay {
  readonly timeline = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
  private sets: TagSet[] = [];
  private brackets: Bracket[] = [];
  private names: Name[] = [];
  private steps: Step[] = [];
  private v = new THREE.Vector3();
  private marks = document.getElementById('marks')!;
  private copy = document.getElementById('copy')!;
  private bars: HTMLElement[] = [];
  private u = 1;

  constructor(anchors: Partial<Record<string, Anchors>>, private bounds: number[], private length: number) {
    const tl = this.timeline;
    for (const s of film) {
      const c = content[s.id];
      const box = el('section', `scene ${c.kind}`, this.copy);
      const at = (x: number) => s.start + x;
      const show = (a: number, b: number) => {
        tl.set(box, { visibility: 'visible' }, a);
        tl.set(box, { visibility: 'hidden' }, b);
      };
      if (c.kind === 'opening') {
        const lines = masked(box, 'h1', '', c.lines);
        const tag = el('p', '', box);
        tag.textContent = c.tagline;
        gsap.set(box, { visibility: 'visible' });
        tl.to(tag, { opacity: 0, duration: 0.12, ease: 'power1.in' }, at(0.8));
        tl.set(box, { visibility: 'hidden' }, at(1.12));
        tl.to(lines, { yPercent: -112, duration: 0.24, stagger: 0.04, ease: 'power2.in' }, at(0.8));
      } else if (c.kind === 'chapter') {
        const no = masked(box, 'div', 'no', [c.number]);
        const lines = masked(box, 'h2', '', c.title);
        show(at(-0.05), at(0.96));
        tl.fromTo(no, { yPercent: 112 }, { yPercent: 0, duration: 0.2 }, at(-0.04));
        tl.fromTo(lines, { yPercent: 112 }, { yPercent: 0, duration: 0.23 }, at(-0.03));
        tl.to([...no, ...lines], { yPercent: -128, duration: 0.2, ease: 'power2.in' }, at(0.71));
      } else if (c.kind === 'finale') {
        const say = ({ name, sentence }: { name: string; sentence: string }, a: number, z: number) => {
          const words = el('div', 'words', box), lines = masked(words, 'h2', '', [name]), p = el('p', '', words);
          p.textContent = sentence;
          tl.fromTo(lines, { yPercent: 112 }, { yPercent: 0, duration: 0.2 }, at(a));
          tl.fromTo(p, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.18, ease: 'power1.out' }, at(a + 0.08));
          tl.to(lines, { yPercent: -112, duration: 0.17, ease: 'power2.in' }, at(z));
          tl.to(p, { opacity: 0, duration: 0.12, ease: 'power1.in' }, at(z));
          tl.fromTo(words, { visibility: 'hidden' }, { visibility: 'inherit', duration: 0.001 }, at(a - 0.01));
          tl.to(words, { visibility: 'hidden', duration: 0.001 }, at(z + 0.18));
        };
        say(c.first, 1.2, 2.25);
        say(c.then, 3.12, 3.755);
        show(at(1.18), at(3.94));
        c.names.forEach((n, i) => {
          const t = el('div', 'tag under', this.copy);
          t.textContent = n.text;
          this.names.push({ box: t, w: 0, at: n.at, spans: [[at(1.24 + i * 0.02), at(2.25)], ...(n.back ? [[at(3.24), at(3.76)]] : [])] as [number, number][], anchors: anchors[s.id]! });
        });
      } else if (c.kind === 'closing') {
        const lines = masked(box, 'h1', '', c.lines);
        const foot = el('footer', '', box);
        for (const [k, v] of [['Sources', c.sources], ['Images and models', c.credits]]) {
          const p = el('p', '', foot);
          el('b', '', p).textContent = k;
          p.append(v);
        }
        tl.set(box, { visibility: 'visible' }, at(0.8));
        tl.fromTo(lines, { yPercent: 112 }, { yPercent: 0, duration: 0.26, stagger: 0.04 }, at(0.86));
        tl.fromTo(foot, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'none' }, at(1.0));
      } else {
        this.example(box, c, s.start, s.length - 3, anchors[s.id]!);
        show(at(0.7), at(s.length - 0.04));
      }
    }
    tl.set({}, {}, length);
    this.progress();
  }

  private example(box: HTMLElement, c: ExampleCopy, start: number, extra: number, anchors: Anchors) {
    const tl = this.timeline;
    const words = el('div', 'words', box);
    const meta: HTMLElement[] = [];
    if (c.year) {
      const m = el('div', 'meta', words);
      const mask = el('span', 'mask', m);
      const row = el('span', '', mask);
      el('span', '', row).textContent = c.year;
      row.append('\u2002');
      el('span', '', row).textContent = c.reach;
      (row.lastChild as HTMLElement).style.color = '#b6bbc2';
      meta.push(row);
    }
    const lines = masked(words, 'h2', '', c.name);
    const p = el('p', '', words);
    p.textContent = c.sentence;
    const a = start + 0.72;
    tl.fromTo([...meta, ...lines], { yPercent: 112 }, { yPercent: 0, duration: 0.2, stagger: 0.02 }, a);
    tl.fromTo(p, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.18, ease: 'power1.out' }, a + 0.08);
    const z = start + extra + 2.755;
    tl.to([...meta, ...lines], { yPercent: -112, duration: 0.17, stagger: 0.01, ease: 'power2.in' }, z);
    tl.to(p, { opacity: 0, duration: 0.12, ease: 'power1.in' }, z);

    const make = (list: Callout[], from: number, to: number, column: number, rise: number) => {
      if (!list.length) return;
      this.sets.push({
        from, to, column, rise, anchors,
        tags: list.map((k) => {
          const t = el('div', 'tag', this.copy);
          el('small', '', t).textContent = k.label;
          el('b', '', t).textContent = k.value;
          return { box: t, path: svg('path', 'lead', this.marks), dot: svg('circle', '', this.marks), name: k.at, h: 0, w: 0, live: true };
        }),
      });
    };
    c.steps?.forEach((k, i) => {
      const t = el('div', 'tag', this.copy);
      el('b', '', t).textContent = k.value;
      el('small', '', t).textContent = k.label;
      this.steps.push({ box: t, at: k.at, h: 0, w: 0, from: start + extra + 1.6 + 0.12 * i, to: start + extra + 2.76, anchors });
    });
    if (c.source) {
      const s = el('p', 'source', box);
      s.textContent = `Source: ${c.source}`;
      tl.fromTo(s, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'none' }, a + 0.12);
      tl.to(s, { opacity: 0, duration: 0.12, ease: 'none' }, z);
    }
    make(c.callouts, start + 0.82, start + 1.72, anchors.column[0], anchors.rise?.[0] ?? 0);
    make(c.after, start + extra + 2.24, start + extra + 2.76, anchors.column[1], anchors.rise?.[1] ?? 0);
    if (c.height && anchors.height) {
      const t = el('div', 'tag size', this.copy);
      t.textContent = c.height;
      this.brackets.push({ box: t, path: svg('path', 'brace', this.marks), from: start + 0.82, to: start + 1.72, anchors, w: 0 });
    }
  }

  private progress() {
    const host = document.getElementById('progress')!;
    const edges = [0, ...this.bounds, this.length];
    for (let i = 0; i < edges.length - 1; i++) {
      const b = el('i', '', host);
      b.style.flex = `${edges[i + 1] - edges[i]} 0 0`;
      this.bars.push(b);
    }
  }

  resize(w: number, h: number) {
    // Scale type with the screen, but never below 80% of the 1080p size.
    this.u = Math.max(Math.min(w / 1920, h / 1080), 0.8);
    document.documentElement.style.setProperty('--u', `${this.u}px`);
    document.documentElement.style.setProperty('--s', `${Math.min(w / 1920, h / 1080)}px`);
    this.marks.setAttribute('viewBox', `0 0 ${w} ${h}`);
    for (const s of this.sets) for (const t of s.tags) { t.h = t.box.offsetHeight; t.w = t.box.offsetWidth; }
    for (const s of this.steps) { s.h = s.box.offsetHeight; s.w = s.box.offsetWidth; }
    for (const b of [...this.brackets, ...this.names]) b.w = b.box.offsetWidth;
  }

  private project(cam: THREE.Camera, w: number, h: number) {
    this.v.project(cam);
    return [(this.v.x * 0.5 + 0.5) * w, (0.5 - this.v.y * 0.5) * h] as const;
  }

  update(pos: number, cam: THREE.Camera, w: number, h: number) {
    this.timeline.time(pos, true);
    for (const s of this.sets) {
      const n = s.tags.length;
      const vis = pos > s.from && pos < s.to + 0.09;
      if (!vis) { for (const t of s.tags) this.hide(t); continue; }
      const spots = s.tags.map((t) => { s.anchors.point(t.name, this.v); return this.project(cam, w, h); });
      // Keep the written order top to bottom and never let two labels touch.
      const ys = spots.map((p) => p[1] - s.rise * h);
      const gap = Math.max(...s.tags.map((t) => t.h)) + 26 * this.u;
      for (let k = 0; k < 6; k++) for (let i = 1; i < n; i++) {
        const need = gap - (ys[i] - ys[i - 1]);
        if (need > 0) { ys[i - 1] -= need / 2; ys[i] += need / 2; }
      }
      const x = Math.min(s.column * w, w - Math.max(...s.tags.map((t) => t.w)) - 44 * this.u);
      s.tags.forEach((t, i) => {
        t.live = true;
        const p = ramp(s.from + i * 0.025, s.from + 0.13 + i * 0.025, pos) * (1 - ramp(s.to, s.to + 0.08, pos));
        const [ax, ay] = spots[i];
        const y = Math.min(h - t.h * 0.5 - 24, Math.max(t.h * 0.5 + 24, ys[i]));
        const end = x - 20 * this.u;
        const bend = ax + Math.min(Math.abs(y - ay), (end - ax) * 0.5);
        const l1 = Math.hypot(bend - ax, y - ay), total = l1 + (end - bend), d = p * total;
        const k1 = l1 > 0.5 ? Math.min(1, d / l1) : 1;
        let path = `M${ax} ${ay}L${ax + (bend - ax) * k1} ${ay + (y - ay) * k1}`;
        if (d > l1) path += `L${bend + (d - l1)} ${y}`;
        t.path.setAttribute('d', path);
        t.dot.setAttribute('cx', `${ax}`); t.dot.setAttribute('cy', `${ay}`); t.dot.setAttribute('r', `${3.2 * lin(0, 0.3, p)}`);
        const o = lin(0.55, 1, p);
        t.box.style.opacity = `${o}`;
        t.box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y - t.h * 0.5)}px)`;
        t.box.style.visibility = o > 0 ? 'visible' : 'hidden';
      });
    }
    for (const b of this.brackets) {
      const p = ramp(b.from, b.from + 0.15, pos) * (1 - ramp(b.to, b.to + 0.08, pos));
      if (p <= 0) { b.path.setAttribute('d', ''); b.box.style.visibility = 'hidden'; continue; }
      const H = b.anchors.height!;
      this.v.copy(H.bottom); const y0 = this.project(cam, w, h)[1];
      this.v.copy(H.top); const y1 = this.project(cam, w, h)[1];
      this.v.copy(H.left); const x = this.project(cam, w, h)[0] - 34 * this.u;
      const mid = (y0 + y1) / 2, half = ((y0 - y1) / 2) * p, k = 12 * this.u;
      b.path.setAttribute('d', `M${x + k} ${mid - half}H${x}V${mid + half}H${x + k}`);
      b.box.style.visibility = 'visible';
      b.box.style.opacity = `${lin(0.5, 1, p)}`;
      b.box.style.transform = `translate(${Math.round(x - b.w - 18 * this.u)}px, ${Math.round(mid - 14 * this.u)}px)`;
    }
    for (const s of this.steps) {
      const o = ramp(s.from, s.from + 0.16, pos) * (1 - ramp(s.to, s.to + 0.08, pos));
      s.box.style.visibility = o > 0 ? 'visible' : 'hidden';
      if (o <= 0) continue;
      s.anchors.point(s.at, this.v);
      const [x, y] = this.project(cam, w, h);
      s.box.style.opacity = `${o}`;
      s.box.style.transform = `translate(${Math.round(Math.min(x, w - s.w - 44 * this.u))}px, ${Math.round(y - s.h / 2)}px)`;
    }
    for (const n of this.names) {
      const o = Math.max(...n.spans.map(([a, b]) => ramp(a, a + 0.14, pos) * (1 - ramp(b, b + 0.08, pos))));
      n.box.style.visibility = o > 0 ? 'visible' : 'hidden';
      if (o <= 0) continue;
      n.anchors.point(n.at, this.v);
      const [x, y] = this.project(cam, w, h);
      n.box.style.opacity = `${o}`;
      n.box.style.transform = `translate(${Math.round(x - n.w / 2)}px, ${Math.round(y + 30 * this.u)}px)`;
    }
    const edges = [0, ...this.bounds, this.length];
    this.bars.forEach((e, i) => e.style.setProperty('--p', `${lin(edges[i], edges[i + 1], pos)}`));
  }

  private hide(t: Tag) {
    if (!t.live) return;
    t.live = false;
    t.box.style.visibility = 'hidden';
    t.path.setAttribute('d', '');
    for (const k of ['cx', 'cy', 'r']) t.dot.setAttribute(k, '0');
  }
}
