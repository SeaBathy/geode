// Pixel Pop rules. Blasters go round the picture one lane a tick, so the same taps at the same moments always end
// the same way. Columns are dealt, then played to the end many times; a level only counts once one of those games was
// won, and that game's launches are kept as the proof.
import { count, type Picture, pattern, picture } from "./pictures";

export interface Blaster { c: number; n: number }
export interface Level {
  name: string; w: number; h: number; /** Ink letters; everything else uses the index. */ use: string[];
  /** Colour of each cell by how often it was hit, ending in a layer of nothing (-1). */ pic: Int8Array[];
  blasters: Blaster[]; cols: number[][]; /** Launch order of a winning game. */ order: number[]; wrapped: boolean;
}
export interface Runner { b: number; t: number }
export interface State { n: number[]; cols: number[][]; ammo: number[]; slots: (number | null)[]; run: Runner[]; extra: number }
export interface Shot { b: number; i: number; c: number; t: number }

export const SLOTS = 5, TURN = 2, LEAD = 8, SPACE = 4, /** Shots it can fire down one lane in passing. */ DRILL = 3;
export const lanes = (L: Level) => 2 * (L.w + L.h) + 3 * TURN;
export const colour = (L: Level, s: Pick<State, "n">, i: number) => L.pic[s.n[i]][i];
export const fresh = (L: Level): State => ({ n: Array(L.w * L.h).fill(0), cols: L.cols.map((c) => [...c]), ammo: L.blasters.map((b) => b.n), slots: Array(SLOTS).fill(null), run: [], extra: 0 });
export const copy = (s: State): State => ({ n: [...s.n], cols: s.cols.map((c) => [...c]), ammo: [...s.ammo], slots: [...s.slots], run: s.run.map((r) => ({ ...r })), extra: s.extra });
export const left = (s: State) => s.ammo.reduce((a, b) => a + b, 0);

/** First cell and step of the line a blaster faces: along the bottom to the right, up, back along the top, and down. */
export function lane(L: Level, t: number): [first: number, step: number, many: number] | null {
  const { w, h } = L;
  if (t < 0) return null;
  if (t < w) return [(h - 1) * w + t, -w, h];
  if ((t -= w + TURN) < 0) return null;
  if (t < h) return [(h - t) * w - 1, -1, w];
  if ((t -= h + TURN) < 0) return null;
  if (t < w) return [w - 1 - t, w, h];
  if ((t -= w + TURN) < 0) return null;
  return t < h ? [t * w, 1, w] : null;
}
const tables = new WeakMap<Level, ReturnType<typeof lane>[]>();
const table = (L: Level) => { let t = tables.get(L); if (!t) tables.set(L, (t = Array.from({ length: lanes(L) }, (_, i) => lane(L, i)))); return t; };
/** The outermost block in a lane, or -1. */
export function facing(L: Level, s: Pick<State, "n">, t: number): number {
  const l = table(L)[t]; if (!l) return -1;
  for (let i = l[0], k = 0; k < l[2]; k++, i += l[1]) if (L.pic[s.n[i]][i] >= 0) return i;
  return -1;
}

/** Moves every blaster on the track one lane, firing as it goes. Changes s. Returns the shots. */
export function tick(L: Level, s: State): Shot[] {
  const out: Shot[] = [], end = lanes(L);
  for (const r of s.run) {
    const c = L.blasters[r.b].c;
    for (let k = 0, i; k < DRILL && r.t >= 0 && s.ammo[r.b] > 0 && (i = facing(L, s, r.t)) >= 0 && L.pic[s.n[i]][i] === c; k++) { s.n[i]++; s.ammo[r.b]--; out.push({ b: r.b, i, c, t: r.t }); }
    r.t++;
    if (r.t >= end && s.ammo[r.b] > 0) { const k = s.slots.indexOf(null); if (k >= 0) s.slots[k] = r.b; else s.slots.push(r.b); }
  }
  s.run = s.run.filter((r) => r.t < end && s.ammo[r.b] > 0);
  return out;
}
/** Everything on the track finishes its lap. Changes s. */
export function finish(L: Level, s: State) { while (s.run.length) tick(L, s); return s; }
/** Puts a blaster on the track, behind whoever is there. Changes s. */
export function launch(s: State, b: number) {
  const k = s.slots.indexOf(b); if (k >= 0) s.slots[k] = null; else s.cols.forEach((c) => { const j = c.indexOf(b); if (j >= 0) c.splice(j, 1); });
  s.run.push({ b, t: Math.min(-LEAD, ...s.run.map((r) => r.t - SPACE)) });
  return s;
}
const room = (s: State) => s.slots.length <= SLOTS + s.extra;
/** What sending b would lead to once all is still, or null if somebody would have nowhere to rest. */
export function after(L: Level, s: State, b: number): State | null { const n = finish(L, launch(copy(s), b)); return room(n) ? n : null; }

export const fronts = (s: State) => s.cols.flatMap((c) => (c.length ? [c[0]] : []));
/** Would b hit anything from here? */
const hits = (L: Level, s: State, b: number) => { const c = L.blasters[b].c; for (let t = 0, e = lanes(L); t < e; t++) { const i = facing(L, s, t); if (i >= 0 && L.pic[s.n[i]][i] === c) return true; } return false; };
/** Launches that lead somewhere, when the track is empty: waiting blasters with something to hit, and any front one with a place to rest. */
export function moves(L: Level, s: State): number[] {
  const wait = s.slots.filter((b): b is number => b !== null && hits(L, s, b)), open = s.slots.includes(null);
  return [...wait, ...fronts(s).filter((b) => open || after(L, s, b))];
}
export const won = (s: State) => s.ammo.every((n) => !n);
export const lost = (L: Level, s: State) => !s.run.length && !won(s) && !moves(L, s).length;

/** Launches to win from a quiet board, or null. */
export function solve(L: Level, start: State, ms = 90): number[] | null {
  const rank = new Map(L.order.map((b, i) => [b, i])), end = performance.now() + ms, path: number[] = [], seen = new Set<string>();
  const next = (s: State) => { const waiting = s.slots.find((b) => b !== null && hits(L, s, b)); return waiting !== undefined && waiting !== null ? [waiting] : fronts(s).sort((a, b) => rank.get(a)! - rank.get(b)!); };
  // A waiting blaster with something to hit never hurts: it takes no new place.
  const go = (s: State, wide: boolean): boolean => {
    if (won(s)) return true;
    if (wide && performance.now() > end) return false;
    if (wide) { const k = s.cols.map((c) => c.length).join() + s.ammo.join(); if (seen.has(k)) return false; seen.add(k); }
    let list = next(s); if (wide && list.length > 1) list = list.map((b) => [b, hits(L, s, b) ? 0 : 1] as const).sort((a, b) => a[1] - b[1]).map(([b]) => b);
    for (const b of wide ? list : list.slice(0, 1)) { const n = after(L, s, b); if (!n) continue; path.push(b); if (go(n, wide)) return true; path.pop(); }
    return false;
  };
  if (go(start, false)) return path;
  path.length = 0;
  return ms && go(start, true) ? path : null;
}

// ---- making levels --------------------------------------------------------------------------

/** One game by somebody who sends whatever has something to hit. Returns the launches from the columns if it was won. With no columns, any blaster may go next. */
function play(L: Level, random: () => number): number[] | null {
  const s = fresh(L), loose = !L.cols.length, order: number[] = []; if (loose) s.cols = L.blasters.map((_, i) => [i]);
  for (;;) {
    const w = s.slots.find((b) => b !== null && hits(L, s, b)); let b = w ?? null;
    if (b === null) { const f = fronts(s), g = f.filter((x) => hits(L, s, x)), from = g.length ? g : f; if (!from.length) return won(s) ? order : null; b = from[Math.floor(random() * from.length)]; order.push(b); }
    finish(L, launch(s, b)); if (s.slots.length > SLOTS) return null;
  }
}

export function plan(level: number) {
  const hard = level % 10 === 9 || level % 10 === 4, ease = level > 5 && level % 5 === 1, d = ease ? level * 0.5 : level;
  return { avg: level < 3 ? 12 : d < 12 ? 11 : d < 50 ? 13 : 13 - Math.min(4, (d - 50) / 20), cols: level < 3 ? 2 : d < 22 || level % 7 ? 3 : 4, mess: d < 4 ? 0 : Math.min(1, 0.25 + d / 30), want: d < 4 ? 1 : Math.max(hard ? 0.12 : 0.28, 0.98 - Math.sqrt(d) * 0.1 - (hard ? 0.15 : 0)) };
}

/** Puts rings of fresh colours around a picture, like the edge of a sticker. They hide what is inside until they go. */
function edge(p: Picture, rings: number, random: () => number): Picture {
  for (let k = 0; k < rings; k++) {
    const left = [..."WABPYKGRO"].filter((c) => !p.px.includes(c)), c = left.length ? left[Math.floor(random() * Math.min(4, left.length))] : "W", w = p.w + 2, h = p.h + 2, at = (x: number, y: number) => (x < 1 || y < 1 || x > p.w || y > p.h ? "." : p.px[(y - 1) * p.w + x - 1]);
    p = { ...p, w, h, px: Array.from({ length: w * h }, (_, i) => { const x = i % w, y = Math.floor(i / w), q = at(x, y); if (q !== ".") return q; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) if (at(x + u, y + v) !== ".") return c; return "."; }) };
  }
  return p;
}

/** The picture of a level, and whether it comes wrapped as a present. */
export function scene(level: number, random: () => number): { p: Picture; wrapped: boolean } {
  const rings = (p: Picture) => edge(p, level < 4 ? 0 : level < 12 || Math.max(p.w, p.h) > 19 ? 1 : level % 5 === 1 ? 1 : 2, random), small = (p: Picture) => p.w * p.h <= 330;
  if (level <= count) { const p = picture(level - 1), wrapped = level >= 10 && level % 5 === 0 && small(p); return { p: wrapped ? p : rings(p), wrapped }; }
  const d = level - count;
  if (d % 3) return { p: rings(pattern(random, 12 + Math.floor(random() * Math.min(7, 3 + d / 12)), 4 + Math.floor(random() * 3))), wrapped: false };
  // Old friends again, this time wrapped if they fit.
  const p = picture(9 + Math.floor(random() * (count - 9))); return { p: small(p) ? p : rings(p), wrapped: small(p) };
}
const PAPERS = [["R", "Y"], ["B", "W"], ["P", "Y"], ["G", "R"], ["A", "K"], ["K", "W"], ["B", "O"]];

export function make(level: number, random: () => number): Level {
  const { p, wrapped } = scene(level, random), o = plan(level), size = p.w * p.h;
  const [paper, ribbon] = PAPERS[Math.floor(random() * PAPERS.length)], mid = (k: number, n: number) => Math.abs(k - (n - 1) / 2) <= (n % 2 ? 1 : 0.5);
  const cover = p.px.map((_, i) => (mid(i % p.w, p.w) || mid(Math.floor(i / p.w), p.h) || ((i % p.w) % 4 === 1 && Math.floor(i / p.w) % 4 === 1) ? ribbon : paper)), layers = wrapped ? [cover, p.px] : [p.px];
  const use = [...new Set(layers.flat())].filter((k) => k !== "."), pic = [...layers.map((l) => Int8Array.from(l, (k) => use.indexOf(k))), new Int8Array(size).fill(-1)];
  const total = use.map((_, c) => pic.reduce((t, l) => t + l.reduce((a, k) => a + (k === c ? 1 : 0), 0), 0));
  const base: Level = { name: p.name, w: p.w, h: p.h, use, pic, blasters: [], cols: [], order: [], wrapped }, avg = wrapped ? o.avg * 1.35 : size > 300 ? o.avg * 1.2 : o.avg;
  let best: Level | null = null, off = 9, mess = o.mess;
  for (let t = 0; t < 7 || !best; t++) {
    const L = { ...base, blasters: [] as Blaster[], cols: [] as number[][] };
    // Shots add up to exactly the blocks of each colour.
    total.forEach((n, c) => { let k = Math.max(1, Math.round(n / avg + (random() - 0.5) * 0.4)), rest = n; while (k) { const q = k === 1 ? rest : Math.max(1, Math.min(rest - k + 1, Math.round((rest / k) * (0.7 + random() * 0.6)))); L.blasters.push({ c, n: q }); rest -= q; k--; } });
    const tidy = play(L, random); if (!tidy) { mess = 0; continue; }
    // A game that could take anything gives a kind order; shaking it up makes the columns awkward.
    const key = new Map(tidy.map((b, i) => [b, i + random() * mess * tidy.length * 1.6]));
    L.cols = Array.from({ length: o.cols }, () => []); tidy.sort((a, b) => key.get(a)! - key.get(b)!).forEach((b, i) => L.cols[i % o.cols].push(b));
    let wins = 0; const games = 8;
    for (let k = 0; k < games; k++) { const g = play(L, random); if (g) { wins++; L.order = g; } }
    if (!wins) { mess *= 0.75; continue; }
    const d = wins / games - o.want;
    if (Math.abs(d) < off) { off = Math.abs(d); best = L; }
    if (Math.abs(d) < 0.07) break;
    mess = Math.min(1.5, mess * (d > 0 ? 1.3 : 0.85));
  }
  return best!;
}
