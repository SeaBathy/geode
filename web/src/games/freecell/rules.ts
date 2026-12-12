// FreeCell rules and solver. No imports, so check.mjs can run it in Node as it is.
// A card is a number 0-51: suit * 13 + rank, rank 0 the ace. Suits 0 and 3 are black, 1 and 2 red.

export const PILES = 8, CELLS = 4, CELL = 8, HOME = 12;
export interface State { piles: number[][]; cells: number[]; home: number[] }
/** from and to: 0-7 a pile, 8-11 a free cell, 12-15 the home of suit 0-3. n cards, more than one only between piles. */
export type Move = [from: number, to: number, n: number];

export const suit = (c: number) => Math.floor(c / 13), rank = (c: number) => c % 13, red = (c: number) => suit(c) === 1 || suit(c) === 2;
export const onto = (a: number, b: number) => rank(b) === rank(a) + 1 && red(a) !== red(b);
export const won = (s: State) => s.home.every((n) => n === 13);
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function deal(seed: number): State {
  const r = rng(seed), d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return { piles: Array.from({ length: PILES }, (_, p) => d.filter((_, i) => i % PILES === p)), cells: [-1, -1, -1, -1], home: [0, 0, 0, 0] };
}
/** The run at the bottom of a pile that moves as one. */
export function tail(p: number[]) { let n = p.length ? 1 : 0; while (n < p.length && onto(p[p.length - n], p[p.length - n - 1])) n++; return n; }
/** How many cards can move at once, using free cells and empty piles. */
export const most = (s: State, toEmpty: boolean) => (s.cells.filter((c) => c < 0).length + 1) * 2 ** Math.max(0, s.piles.filter((p) => !p.length).length - (toEmpty ? 1 : 0));
const top = (s: State, at: number) => (at < CELL ? (s.piles[at].at(-1) ?? -1) : at < HOME ? s.cells[at - CELL] : -1);

export function legal(s: State, [from, to, n]: Move): boolean {
  if (from === to || n < 1) return false;
  const card = from < CELL ? s.piles[from][s.piles[from].length - n] : from < HOME ? s.cells[from - CELL] : -1;
  if (card === undefined || card < 0) return false;
  if (from < CELL && (n > tail(s.piles[from]) || n > s.piles[from].length)) return false;
  if (from >= CELL && n !== 1) return false;
  if (to >= HOME) return n === 1 && suit(card) === to - HOME && s.home[to - HOME] === rank(card);
  if (to >= CELL) return n === 1 && s.cells[to - CELL] < 0;
  const under = s.piles[to].at(-1);
  if (n > most(s, under === undefined)) return false;
  return under === undefined || onto(card, under);
}
export function play(s: State, [from, to, n]: Move): State {
  const t: State = { piles: s.piles.map((p) => p.slice()), cells: s.cells.slice(), home: s.home.slice() };
  const cards = from < CELL ? t.piles[from].splice(t.piles[from].length - n, n) : [t.cells[from - CELL]];
  if (from >= CELL && from < HOME) t.cells[from - CELL] = -1;
  if (to >= HOME) t.home[to - HOME]++; else if (to >= CELL) t.cells[to - CELL] = cards[0]; else t.piles[to].push(...cards);
  return t;
}
/** A card no move could still want on the table goes home by itself: both cards that could sit on it are home already. */
export function safe(s: State): Move | null {
  const low = (r: boolean) => Math.min(...[0, 1, 2, 3].filter((k) => (k === 1 || k === 2) === r).map((k) => s.home[k]));
  for (let at = 0; at < HOME; at++) {
    const c = top(s, at); if (c < 0 || s.home[suit(c)] !== rank(c)) continue;
    if (rank(c) <= 1 || rank(c) <= low(!red(c)) + 1) return [at, HOME + suit(c), 1];
  }
  return null;
}
export function moves(s: State): Move[] {
  const out: Move[] = [];
  for (let at = 0; at < HOME; at++) { const c = top(s, at); if (c >= 0 && s.home[suit(c)] === rank(c)) out.push([at, HOME + suit(c), 1]); }
  for (let f = 0; f < PILES; f++) {
    const p = s.piles[f]; if (!p.length) continue;
    const k = tail(p);
    for (let t = 0; t < PILES; t++) {
      if (t === f) continue; const under = s.piles[t].at(-1);
      if (under === undefined) { for (let n = Math.min(k, most(s, true)); n >= 1; n--) if (n < p.length) { out.push([f, t, n]); break; } continue; }
      for (let n = 1; n <= k; n++) if (onto(p[p.length - n], under)) { if (n <= most(s, false)) out.push([f, t, n]); break; }
    }
  }
  for (let c = 0; c < CELLS; c++) { const x = s.cells[c]; if (x < 0) continue; for (let t = 0; t < PILES; t++) { const u = s.piles[t].at(-1); if (u === undefined || onto(x, u)) out.push([CELL + c, t, 1]); } }
  const free = s.cells.indexOf(-1);
  if (free >= 0) for (let f = 0; f < PILES; f++) if (s.piles[f].length) out.push([f, CELL + free, 1]);
  return out;
}
const key = (s: State) => s.piles.map((p) => String.fromCharCode(...p.map((c) => c + 40))).sort().join(",") + "|" + s.cells.filter((c) => c >= 0).sort((a, b) => a - b).join(".");
/** Lower is closer to done: cards still out, and how deep the next ones for home lie. */
function far(s: State) {
  let v = (52 - s.home.reduce((a, b) => a + b, 0)) * 4;
  for (let k = 0; k < 4; k++) { const want = k * 13 + s.home[k]; if (s.home[k] === 13) continue; for (const p of s.piles) { const i = p.indexOf(want); if (i >= 0) { v += (p.length - 1 - i) * 2; break; } } }
  v += s.cells.filter((c) => c >= 0).length * 1.5 - s.piles.filter((p) => !p.length).length * 2;
  return v;
}
/** A way to win from here, or null if none was found in the budget. Best first, with safe moves home taken at once. */
export function solve(start: State, budget = 40000): Move[] | null {
  interface Node { s: State; path: Move[]; v: number }
  const heap: Node[] = [], seen = new Set<string>();
  const push = (n: Node) => { heap.push(n); let i = heap.length - 1; while (i) { const j = (i - 1) >> 1; if (heap[j].v <= heap[i].v) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
  const pop = () => { const t = heap[0], e = heap.pop()!; if (heap.length) { heap[0] = e; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].v < heap[m].v) m = l; if (r < heap.length && heap[r].v < heap[m].v) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return t; };
  const settle = (s: State, path: Move[]) => { for (let m = safe(s); m; m = safe(s)) { s = play(s, m); path = [...path, m]; } return [s, path] as const; };
  const [s0, p0] = settle(start, []);
  push({ s: s0, path: p0, v: far(s0) }); seen.add(key(s0));
  for (let n = 0; heap.length && n < budget; n++) {
    const { s, path } = pop();
    if (won(s)) return path;
    for (const m of moves(s)) {
      const [t, p] = settle(play(s, m), [...path, m]), k = key(t);
      if (seen.has(k)) continue; seen.add(k);
      push({ s: t, path: p, v: far(t) + p.length * 0.12 });
    }
  }
  return null;
}
/** Level n: a deal that was solved, chosen among a few by how much searching it took, easy at first. */
export function level(n: number, seed: number): { s: State; plan: Move[] } {
  const want = n <= 5 ? 0 : n <= 20 ? 1 : 2, tries: { s: State; plan: Move[]; work: number }[] = [];
  for (let k = 0; tries.length < 3 && k < 30; k++) {
    const s = deal(seed * 31 + k * 7919 + n);
    for (const b of [1500, 6000, 40000]) { const plan = solve(s, b); if (plan) { tries.push({ s, plan, work: b + plan.length }); break; } }
  }
  tries.sort((a, b) => a.work - b.work);
  const pick = tries[Math.min(tries.length - 1, want)];
  return { s: pick.s, plan: pick.plan };
}
const card = (c: unknown) => Number.isInteger(c) && (c as number) >= 0 && (c as number) < 52;
export const ok = (s: any): s is State => !!s && Array.isArray(s.piles) && s.piles.length === PILES && s.piles.every((p: any) => Array.isArray(p) && p.every(card)) && Array.isArray(s.cells) && s.cells.length === CELLS && s.cells.every((c: any) => c === -1 || card(c)) && Array.isArray(s.home) && s.home.length === 4 && s.home.every((n: any) => Number.isInteger(n) && n >= 0 && n <= 13)
  && s.piles.flat().length + s.cells.filter((c: number) => c >= 0).length + s.home.reduce((a: number, b: number) => a + b, 0) === 52;
