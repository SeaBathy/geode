// Minefield without a screen: board sizes, a solver that never guesses, and a generator that keeps moving mines until it succeeds.

export interface Field { w: number; h: number; mines: number }
/** Shapes suit an upright phone. Only the number of mines grows with the level. */
export function fieldOf(variant: string, level: number): Field {
  const slow = (from: number, to: number, levels: number) => Math.round(from + (to - from) * Math.min(1, (level - 1) / levels));
  return variant === "large" ? { w: 12, h: 18, mines: slow(30, 45, 150) } : variant === "medium" ? { w: 9, h: 13, mines: slow(15, 24, 120) } : { w: 8, h: 10, mines: slow(8, 16, 90) };
}

const rings = new Map<string, number[][]>();
export function around({ w, h }: Field): number[][] {
  const k = `${w}x${h}`; let r = rings.get(k);
  if (!r) rings.set(k, (r = Array.from({ length: w * h }, (_, i) => { const out: number[] = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = i % w + dx, y = Math.floor(i / w) + dy; if ((dx || dy) && x >= 0 && y >= 0 && x < w && y < h) out.push(y * w + x); } return out; })));
  return r;
}
export const counts = (f: Field, mine: boolean[]) => around(f).map((r) => r.filter((j) => mine[j]).length);

/** Every cell that opens when i is tapped, with its distance from i, for the wave. */
export function spread(f: Field, count: number[], open: ArrayLike<unknown>, i: number, stop: (j: number) => boolean = () => false): [number, number][] {
  const near = around(f), seen = new Set([i]), out: [number, number][] = [[i, 0]];
  for (const [j, d] of out) if (!count[j]) for (const k of near[j]) if (!seen.has(k) && !open[k] && !stop(k)) { seen.add(k); out.push([k, d + 1]); }
  return out;
}

export interface Find { cells: number[]; mine: boolean; from: number[]; text: string }
/** The next certain fact, given which cells are open and which are already known to be mines. Looks only at open numbers. */
export function next(f: Field, count: number[], open: boolean[], sure: boolean[]): Find | null {
  const near = around(f), left: [at: number, cells: number[], mines: number][] = [];
  for (let i = 0; i < open.length; i++) {
    if (!open[i] || !count[i]) continue;
    let m = count[i]; const cells: number[] = [];
    for (const j of near[i]) if (sure[j]) m--; else if (!open[j]) cells.push(j);
    if (!cells.length) continue;
    if (!m) return { cells, mine: false, from: [i], text: `This ${count[i]} has all its mines, so the rest around it is safe.` };
    if (m === cells.length) return { cells, mine: true, from: [i], text: count[i] === 1 ? "This 1 has one closed cell left: a mine." : `This ${count[i]} needs every closed cell around it to be a mine.` };
    left.push([i, cells, m]);
  }
  // Two numbers that share cells: what the first needs tells us about the rest of the second.
  for (const [a, as, am] of left) for (const [b, bs, bm] of left) {
    if (a === b || Math.abs(a % f.w - b % f.w) > 2 || Math.abs(Math.floor(a / f.w) - Math.floor(b / f.w)) > 2) continue;
    const onlyB = bs.filter((j) => !as.includes(j)), shared = bs.length - onlyB.length;
    if (!onlyB.length || !shared) continue;
    if (bm - am === onlyB.length) return { cells: onlyB, mine: true, from: [a, b], text: `Compare the ${count[a]} and the ${count[b]}: the ringed ${onlyB.length > 1 ? "cells are mines" : "cell is a mine"}.` };
    if (shared === as.length && am === bm) return { cells: onlyB, mine: false, from: [a, b], text: `Compare the ${count[a]} and the ${count[b]}: the ringed ${onlyB.length > 1 ? "cells are" : "cell is"} safe.` };
  }
  const rest = open.flatMap((o, i) => (o || sure[i] ? [] : [i])), mines = f.mines - sure.filter(Boolean).length;
  if (rest.length && !mines) return { cells: rest, mine: false, from: [], text: "Every mine is accounted for, so the rest is safe." };
  if (rest.length && mines === rest.length) return { cells: rest, mine: true, from: [], text: "Only mines are left." };
  return null;
}

/** Plays from the first tap. True if it can be finished; otherwise what was still closed and unknown. */
function play(f: Field, mine: boolean[], first: number): true | number[] {
  const count = counts(f, mine), open = mine.map(() => false), sure = mine.map(() => false);
  const tap = (i: number) => { if (!open[i]) for (const [j] of spread(f, count, open, i)) open[j] = true; };
  tap(first);
  for (;;) {
    const n = next(f, count, open, sure);
    if (!n) break;
    for (const i of n.cells) if (n.mine) sure[i] = true; else tap(i);
  }
  const rest = open.flatMap((o, i) => (o || sure[i] ? [] : [i]));
  return rest.length ? rest : true;
}

/** A small generator of our own, so the mines depend only on the level's seed and where the first tap lands. */
export function dice(seed: number) { let h = seed | 0; return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }; }

export function lay(f: Field, first: number, seed: number): boolean[] {
  const random = dice(seed ^ Math.imul(first + 1, 0x5bd1e995)), near = around(f), clear = new Set([first, ...near[first]]), any = <T>(x: T[]) => x[Math.floor(random() * x.length)];
  for (;;) {
    const mine = near.map(() => false), spots = near.map((_, i) => i).filter((i) => !clear.has(i));
    for (let k = 0; k < f.mines; k++) mine[spots.splice(Math.floor(random() * spots.length), 1)[0]] = true;
    for (let t = 0; t < 40; t++) {
      const stuck = play(f, mine, first);
      if (stuck === true) return mine;
      // Stuck: move one of the mines in doubt to somewhere else that is calm, and try again.
      const from = stuck.filter((i) => mine[i]), here = new Set(stuck), away = near.map((_, i) => i).filter((i) => !mine[i] && !clear.has(i) && !here.has(i)), within = stuck.filter((i) => !mine[i]), to = random() < 0.5 && away.length ? away : within;
      if (!from.length || !to.length) break;
      mine[any(from)] = false; mine[any(to)] = true;
    }
  }
}
