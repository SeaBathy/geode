// Spider rules. Cards are numbered 0 to n-1; faces[id] says what each one shows (suit * 13 + rank).
import { shuffled } from "../klondike/rules";

/** How big a level is. Deals of cols cards wait in the stock. */
export interface Size { runs: number; cols: number; deals: number }
export interface Deal { size: Size; faces: number[]; first: State }
export interface State {
  /** Deepest card first; the first down[i] lie face down. */
  piles: number[][]; down: number[];
  /** Next card to deal first. */
  stock: number[];
  /** Finished runs, king first, in the order they were finished. */
  done: number[][];
}
/** n cards from one pile to another. Dealing from the stock is [STOCK, STOCK, 0]. */
export type Move = [from: number, to: number, n: number];
export const STOCK = 10, DEAL: Move = [STOCK, STOCK, 0];
export const rankOf = (f: number) => f % 13;

/** Small tables to begin with, the full game from level 11. */
export const sizeOf = (level: number): Size => (level <= 1 ? { runs: 2, cols: 6, deals: 1 } : level <= 3 ? { runs: 3, cols: 7, deals: 2 } : level <= 6 ? { runs: 4, cols: 8, deals: 3 } : level <= 10 ? { runs: 6, cols: 9, deals: 4 } : { runs: 8, cols: 10, deals: 5 });

/** names gives the suits in use; turn it round for a deal that looks new and plays the same. mirror swaps left and right. */
export function deal(size: Size, names: number[], seed: number, mirror = false): Deal {
  const { runs, cols, deals } = size, faces = Array.from({ length: runs * 13 }, (_, i) => names[((i / 13) | 0) % names.length] * 13 + (i % 13)), a = shuffled(runs * 13, seed);
  const laid = a.length - cols * deals, piles: number[][] = Array.from({ length: cols }, () => []), stock: number[] = [];
  for (let i = 0; i < laid; i++) piles[i % cols].push(a[i]);
  if (mirror) piles.reverse();
  for (let d = 0; d < deals; d++) { const row = a.slice(laid + d * cols, laid + (d + 1) * cols); stock.push(...(mirror ? row.reverse() : row)); }
  return { size, faces, first: { piles, down: piles.map((p) => p.length - 1), stock, done: [] } };
}

/** How many cards at the end of a pile form one run of a suit. */
export function tail(faces: number[], s: State, i: number) {
  const p = s.piles[i];
  let n = p.length ? 1 : 0;
  while (n && n < p.length - s.down[i] && faces[p[p.length - n - 1]] === faces[p[p.length - n]] + 1 && rankOf(faces[p[p.length - n]]) < 12) n++;
  return n;
}
export function legal(faces: number[], s: State, [from, to, n]: Move) {
  if (from === STOCK) return s.stock.length > 0;
  if (!s.piles[from] || !s.piles[to] || from === to || n < 1 || n > tail(faces, s, from)) return false;
  const t = s.piles[to].at(-1);
  return t === undefined || rankOf(faces[t]) === rankOf(faces[s.piles[from].at(-n)!]) + 1;
}
/** Takes a finished run off the end of a pile, then turns up what is under it. */
function tidy(faces: number[], t: State, i: number) {
  const p = t.piles[i];
  if (p.length >= 13 && tail(faces, t, i) === 13) { t.done.push(p.slice(-13)); t.piles[i] = p.slice(0, -13); }
  if (t.piles[i].length && t.down[i] >= t.piles[i].length) t.down[i] = t.piles[i].length - 1;
}
export function play(faces: number[], s: State, [from, to, n]: Move): State {
  const t: State = { piles: [...s.piles], down: [...s.down], stock: s.stock, done: [...s.done] };
  if (from === STOCK) {
    const k = t.piles.length; t.stock = s.stock.slice(k);
    for (let i = 0; i < k; i++) { t.piles[i] = [...t.piles[i], s.stock[i]]; tidy(faces, t, i); }
    return t;
  }
  t.piles[to] = [...t.piles[to], ...t.piles[from].slice(-n)]; t.piles[from] = t.piles[from].slice(0, -n);
  tidy(faces, t, from); tidy(faces, t, to);
  return t;
}
export const won = (s: State) => !s.stock.length && s.piles.every((p) => !p.length);

/** Where a tap sends the cards: onto its own suit, then another suit, then an empty pile. Longer runs are better. */
export function best(faces: number[], s: State, from: number, n: number): Move | null {
  const lead = faces[s.piles[from].at(-n)!];
  let move: Move | null = null, most = 0;
  s.piles.forEach((p, to) => {
    if (!legal(faces, s, [from, to, n]) || (!p.length && n === s.piles[from].length)) return;
    const v = !p.length ? 1 : faces[p.at(-1)!] === lead + 1 ? 100 + tail(faces, s, to) : 50 - tail(faces, s, to);
    if (v > most) { most = v; move = [from, to, n]; }
  });
  return move;
}

// ---- solutions in one character a move --------------------------------------------------------

/** n is left out: onto a card it follows from the ranks, and an empty pile always gets the whole run. */
export function count(faces: number[], s: State, from: number, to: number) { const t = s.piles[to].at(-1); return t === undefined ? tail(faces, s, from) : rankOf(faces[t]) - rankOf(faces[s.piles[from].at(-1)!]); }
const code = (v: number) => String.fromCharCode(v + 35 + (v >= 57 ? 1 : 0)), value = (c: number) => c - 35 - (c > 92 ? 1 : 0);
export const write = (m: Move) => code(m[0] === STOCK ? 90 : m[0] * 9 + (m[1] > m[0] ? m[1] - 1 : m[1]));
/** The moves a string stands for, or null if it does not win. */
export function read(d: Deal, text: string, mirror = false): Move[] | null {
  const out: Move[] = [];
  let s = d.first;
  for (let i = 0; i < text.length; i++) {
    const v = value(text.charCodeAt(i)); let m = DEAL;
    if (v !== 90) { let from = (v / 9) | 0, to = v % 9; if (to >= from) to++; if (mirror) { from = d.size.cols - 1 - from; to = d.size.cols - 1 - to; } if (!s.piles[from] || !s.piles[to]) return null; m = [from, to, count(d.faces, s, from, to)]; }
    if (!legal(d.faces, s, m)) return null;
    out.push(m); s = play(d.faces, s, m);
  }
  return won(s) ? out : null;
}
