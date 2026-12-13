// Trinket Heap rules: a heap of things lying on top of one another. Tap any you can see and it goes to the tray;
// three alike in the tray are cleared. The tray holds seven, and the clock is running. No imports, so check.mjs can
// run these in Node.

/** x and y on a field 1 wide and FIELD_H tall, r the radius on the same scale, a the turn in radians. */
export interface Item { k: number; r: number; a: number }
export interface Level { items: Item[]; kinds: number[]; time: number; start: number[] }
/** at holds x, y and height for every item, three numbers each. used is seconds spent. */
export interface State { tray: number[]; gone: number[]; at: number[]; used: number; extra: number }

export const TRAY = 7, FIELD_H = 1.3;
const GRIP = 0.94;

export const onHeap = (s: State, i: number) => !s.tray.includes(i) && !s.gone.includes(i);
export const heap = (L: Level, s: State) => { const o = new Set([...s.tray, ...s.gone]); return L.items.flatMap((_, i) => (o.has(i) ? [] : [i])); };
export const won = (L: Level, s: State) => s.gone.length === L.items.length;
export const full = (s: State) => s.tray.length >= TRAY;
export const timeUp = (L: Level, s: State) => s.used >= L.time + s.extra;
export const fresh = (L: Level): State => ({ tray: [], gone: [], at: [...L.start], used: 0, extra: 0 });

function rng(seed: number) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** The item a finger at x, y touches: the highest one under it, or -1. */
export function top(L: Level, s: State, x: number, y: number, slack = 0): number {
  let best = -1, h = -1e9;
  for (const i of heap(L, s)) { const dx = x - s.at[i * 3], dy = y - s.at[i * 3 + 1], r = L.items[i].r * GRIP + slack; if (dx * dx + dy * dy < r * r && s.at[i * 3 + 2] > h) { h = s.at[i * 3 + 2]; best = i; } }
  return best;
}
/** Points on an item a finger could press, nearest the middle first. */
export function spots(L: Level, s: State, i: number): [number, number][] {
  const x = s.at[i * 3], y = s.at[i * 3 + 1], r = L.items[i].r, out: [number, number][] = [[x, y]];
  for (const f of [0.45, 0.72]) for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + f; out.push([x + Math.cos(a) * r * f, y + Math.sin(a) * r * f]); }
  return out;
}
/** Where a finger can reach item i, or null if it is quite hidden. */
export function reach(L: Level, s: State, i: number): [number, number] | null { for (const p of spots(L, s, i)) if (top(L, s, p[0], p[1]) === i) return p; return null; }
/** Every item that shows enough to be tapped. */
export function open(L: Level, s: State): number[] { return heap(L, s).filter((i) => reach(L, s, i)); }

/** Takes an item into the tray beside its like; three alike go, and are returned. */
export function take(L: Level, s: State, i: number): [State, number[]] {
  const k = L.items[i].k, tray = [...s.tray]; let at = tray.length; tray.forEach((t, j) => { if (L.items[t].k === k) at = j + 1; });
  tray.splice(at, 0, i);
  const same = tray.filter((t) => L.items[t].k === k), set = same.length >= 3 ? same.slice(0, 3) : [];
  return [{ ...s, tray: tray.filter((t) => !set.includes(t)), gone: [...s.gone, ...set] }, set];
}
/** The highest point of the heap, so things put back land on top. */
const peak = (L: Level, s: State) => Math.max(0, ...heap(L, s).map((i) => s.at[i * 3 + 2]));
/** Puts the three loneliest things in the tray back on top of the heap, near the middle. */
export function rescue(L: Level, s: State, seed: number): [State, number[]] {
  const many = (t: number) => s.tray.filter((o) => L.items[o].k === L.items[t].k).length, out = [...s.tray].sort((a, b) => many(a) - many(b)).slice(0, 3), r = rng(seed), at = [...s.at];
  let h = peak(L, s);
  out.forEach((i, j) => { at[i * 3] = 0.3 + j * 0.2 + (r() - 0.5) * 0.06; at[i * 3 + 1] = FIELD_H * (0.45 + (r() - 0.5) * 0.2); at[i * 3 + 2] = h += 1; });
  return [{ ...s, tray: s.tray.filter((t) => !out.includes(t)), at }, out];
}
/** When something is taken out, what lay on it slides down into the gap a little. */
export function sink(L: Level, s: State, i: number, x: number, y: number, z: number): [State, number[]] {
  const at = [...s.at], moved: number[] = [], ri = L.items[i].r;
  for (const j of heap(L, s)) {
    if (at[j * 3 + 2] <= z) continue;
    const dx = x - at[j * 3], dy = y - at[j * 3 + 1], dist = Math.hypot(dx, dy), reach = ri + L.items[j].r;
    if (dist >= reach * 0.95 || dist < 1e-4) continue;
    const f = 0.32 * (1 - dist / reach); at[j * 3] += dx * f; at[j * 3 + 1] += dy * f; moved.push(j);
  }
  return [{ ...s, at }, moved];
}
/** Gives the heap a stir: everything is laid out afresh, with things that match the tray brought to the top. */
export function stir(L: Level, s: State, seed: number): State {
  const r = rng(seed), list = heap(L, s), want = new Set(s.tray.map((t) => L.items[t].k)), at = [...s.at];
  const order = list.map((i) => [i, (want.has(L.items[i].k) ? 2 : 0) + r()] as [number, number]).sort((a, b) => a[1] - b[1]).map(([i]) => i);
  const placed = place(L, order, r); order.forEach((i, j) => { at[i * 3] = placed[j * 3]; at[i * 3 + 1] = placed[j * 3 + 1]; at[i * 3 + 2] = placed[j * 3 + 2]; });
  return { ...s, at };
}
/** What a magnet fetches: the rest of the fullest set in the tray, or a new set whose pieces show most. */
export function magnet(L: Level, s: State, shown?: number[]): number[] {
  const rest = heap(L, s), seen = new Set(shown ?? open(L, s)), n = (k: number) => s.tray.filter((t) => L.items[t].k === k).length;
  const ks = [...new Set(s.tray.map((t) => L.items[t].k))].sort((a, b) => n(b) - n(a));
  const k = ks[0] ?? L.items[[...seen][0] ?? rest[0]]?.k; if (k === undefined) return [];
  return rest.filter((i) => L.items[i].k === k).sort((a, b) => +seen.has(b) - +seen.has(a) || s.at[b * 3 + 2] - s.at[a * 3 + 2]).slice(0, 3 - n(k));
}

/** A good next tap: finish a set, then build on a pair, then start where three show at once. Null if nothing shows. */
export function best(L: Level, s: State, shown?: number[]): number | null {
  const o = shown ?? open(L, s); if (!o.length) return null;
  const inTray = (k: number) => s.tray.filter((t) => L.items[t].k === k).length, showing = new Map<number, number[]>();
  for (const i of o) { const k = L.items[i].k; showing.set(k, [...(showing.get(k) ?? []), i]); }
  const room = TRAY - s.tray.length;
  let pick: number | null = null, score = -1e9;
  for (const [k, list] of showing) {
    const have = inTray(k), need = 3 - have, can = list.length >= need && need <= room;
    // Highest first: taking it uncovers the most.
    const i = list.sort((a, b) => s.at[b * 3 + 2] - s.at[a * 3 + 2])[0];
    const v = (can ? 100 : 0) + have * 30 + Math.min(list.length, 3) * 8 - (room <= 2 && !can ? 200 : 0);
    if (v > score) { score = v; pick = i; }
  }
  return pick;
}
/** Plays a level with best() alone. True if it would be won. */
export function greedy(L: Level, s0 = fresh(L)): boolean {
  let s = s0;
  for (let n = 0; n < L.items.length + 3; n++) { if (won(L, s)) return true; if (full(s)) return false; const i = best(L, s); if (i === null) return false; [s] = take(L, s, i); }
  return won(L, s);
}

// ---- making levels --------------------------------------------------------------------------

/** Sets of three in level n: a handful at first, a big heap after fifty. */
export function sets(n: number) { return n <= 1 ? 6 : n <= 6 ? 6 + n * 2 : Math.min(62, 18 + Math.floor((n - 6) * 0.75)); }

/** Lays items out, the first of the order lowest. Middle of the field gets the most. */
function place(L: Level, order: number[], r: () => number): number[] {
  const out: number[] = [];
  order.forEach((i, j) => {
    const it = L.items[i], m = it.r * 0.9, u = (r() + r()) / 2, v = (r() + r()) / 2, a = r() * 0.75 + u * 0.25, b = r() * 0.75 + v * 0.25;
    out.push(m + a * (1 - 2 * m), m + b * (FIELD_H - 2 * m), j + r() * 0.5);
  });
  return out;
}

export function make(n: number, kindCount: number, random: () => number): Level {
  const S = sets(n), kinds = Math.min(kindCount, Math.max(4, Math.round(S * 0.62)), 4 + n * 2);
  // Which things this level uses: a fresh mix every level.
  const all = Array.from({ length: kindCount }, (_, i) => i);
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  const use = all.slice(0, kinds), N = S * 3, layers = 1.25 + N / 45, R = Math.min(0.16, Math.sqrt((FIELD_H * layers) / (N * Math.PI)));
  // Sets are dug out from the top: the first set lies highest, with some mixing between neighbours.
  const items: Item[] = [];
  for (let j = 0; j < S; j++) { const k = use[j % kinds]; for (let t = 0; t < 3; t++) items.push({ k, r: R * (0.9 + random() * 0.2), a: (random() - 0.5) * 1.4 }); }
  const time = Math.round((n <= 2 ? 40 : 25) + N * (n <= 3 ? 2.6 : n <= 15 ? 2.15 : 1.9));
  for (let attempt = 0; ; attempt++) {
    const depth = items.map((_, i) => [i, S - Math.floor(i / 3) + random() * Math.min(3, 1.2 + n * 0.08)] as [number, number]);
    const order = depth.sort((a, b) => a[1] - b[1]).map(([i]) => i), placed = place({ items, kinds: use, time, start: [] }, order, random), start = Array(N * 3).fill(0);
    order.forEach((i, j) => { start[i * 3] = placed[j * 3]; start[i * 3 + 1] = placed[j * 3 + 1]; start[i * 3 + 2] = placed[j * 3 + 2]; });
    const L: Level = { items, kinds: use, time, start };
    if (attempt >= 12 || N > 120 || greedy(L)) return L;
  }
}
