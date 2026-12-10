// Hex Stack rules: pure data, no drawing. A stack is a list of colours from the bottom up.

export const CLEAR = 10;
const ORDER = [0, 4, 2, 1, 3, 5, 6];

/** Cells sit at [x, row], where x counts half cells, so neighbours are 2 apart along a row and 1 across rows. */
export interface Level { cells: [x: number, row: number][]; near: number[][]; colours: number[]; goal: number }
export interface State { b: number[][]; hand: (number[] | null)[]; seed: number; got: number; used: number }
export type Act = { k: "move"; from: number; to: number; n: number; c: number } | { k: "clear"; at: number; n: number; c: number };

function roll(s: { seed: number }) { s.seed = (s.seed + 0x9e3779b9) | 0; let t = s.seed ^ (s.seed >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }
const boards = [[3, 4, 3], [2, 3, 4, 3], [3, 4, 3, 4], [4, 5, 4], [2, 3, 4, 3, 2], [3, 4, 5, 4], [4, 3, 4, 3, 4], [3, 4, 5, 4, 3], [4, 5, 4, 5], [4, 5, 4, 5, 4]];

export function level(n: number, random: () => number): { L: Level; s: State } {
  // Grows to 250: more colours, then longer goals and tighter boards. Past 20, every fifth level is easier.
  const e = Math.min(250, n > 20 && n % 5 === 1 ? Math.floor(n * 0.55) : n), colours = e <= 2 ? 3 : e <= 10 ? 4 : e <= 45 ? 5 : e <= 80 ? (n % 3 ? 6 : 5) : e <= 140 ? (n % 3 === 1 ? 7 : 6) : n % 3 ? 7 : 6;
  const list = e === 1 ? [0] : e <= 10 ? [1, 2, 3, 4] : e <= 45 ? [4, 5, 6, 7] : e <= 120 ? [6, 7, 8, 9] : e <= 180 ? [4, 5, 6, 7] : [3, 4, 5, 6], rows = boards[list[Math.floor(random() * list.length)]];
  let cells: [number, number][] = rows.flatMap((k, r) => Array.from({ length: k }, (_, i): [number, number] => [i * 2 - (k - 1), r]));
  // Larger boards sometimes lose a cell from the middle.
  if (e > 20 && cells.length > 17 && random() < 0.5) { const i = cells.findIndex(([x, r]) => r === Math.floor(rows.length / 2) && Math.abs(x) <= 1); cells = cells.filter((_, j) => j !== i); }
  const near = cells.map(([x, r]) => cells.flatMap(([u, q], j) => ((q === r && Math.abs(u - x) === 2) || (Math.abs(q - r) === 1 && Math.abs(u - x) === 1) ? [j] : [])));
  const bag = [...ORDER]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  const L: Level = { cells, near, colours: bag.slice(0, colours), goal: e === 1 ? 20 : e <= 80 ? 30 + Math.floor(e * 2.2) - (Math.floor(e * 2.2) % 5) : Math.min(280, 205 + Math.floor((e - 80) / 10) * 5) };
  const s: State = { b: cells.map(() => []), hand: [], seed: Math.floor(random() * 2 ** 32) | 0, got: 0, used: 0 };
  // A few stacks to begin with, no two touching, so nothing moves by itself.
  const start = e === 1 ? 2 : Math.min(5, 2 + Math.floor(e / 12));
  for (let t = 0, k = 0; t < 200 && k < start; t++) { const i = Math.floor(random() * cells.length); if (!s.b[i].length && !near[i].some((j) => s.b[j].length)) { s.b[i] = stack(L, s); k++; } }
  deal(L, s);
  return { L, s };
}

const runs = (a: number[]) => a.reduce((n, c, i) => n + (i && a[i - 1] === c ? 0 : 1), 0);
export const topRun = (a: number[]) => { let n = 0; while (n < a.length && a[a.length - 1 - n] === a[a.length - 1]) n++; return n; };
/** One to three bands of colour. Colours already showing on the board come up more often. */
function stack(L: Level, s: State) {
  const tops = s.b.flatMap((a) => (a.length ? [a[a.length - 1]] : [])), bands = roll(s) < 0.34 ? 1 : roll(s) < 0.72 ? 2 : 3, out: number[] = [];
  for (let k = 0, was = -1; k < bands; k++) { let c = was; while (c === was) c = tops.length > 1 && roll(s) < 0.45 ? tops[Math.floor(roll(s) * tops.length)] : L.colours[Math.floor(roll(s) * L.colours.length)]; was = c; const n = bands === 1 ? 3 + Math.floor(roll(s) * 3) : 1 + Math.floor(roll(s) * 3); for (let i = 0; i < n; i++) out.push(c); }
  return out;
}
function deal(L: Level, s: State) { s.hand = [0, 1, 2].map(() => stack(L, s)); }

export const won = (L: Level, s: State) => s.got >= L.goal;
export const dead = (L: Level, s: State) => !won(L, s) && s.b.every((a) => a.length > 0);

/** Lets touching stacks with the same top colour flow together, starting from some cells, then clears tall runs. Every flow joins two runs into one, so it always ends. */
function settle(L: Level, b: number[][], dirty: number[]): Act[] {
  const acts: Act[] = [], top = (i: number) => b[i][b[i].length - 1];
  for (;;) {
    while (dirty.length) {
      const i = dirty[dirty.length - 1], mates = b[i].length ? L.near[i].filter((j) => b[j].length && top(j) === top(i)) : [];
      if (!mates.length) { dirty.pop(); continue; }
      // Colours gather on the plainest stack. With several mates, all but that one come here first.
      mates.sort((p, q) => runs(b[q]) - runs(b[p]) || p - q);
      const j = mates[0], here = mates.length > 1 || runs(b[i]) <= runs(b[j]), from = here ? j : i, to = here ? i : j, n = topRun(b[from]), c = top(from);
      b[to] = [...b[to], ...b[from].slice(-n)]; b[from] = b[from].slice(0, -n);
      acts.push({ k: "move", from, to, n, c });
      dirty.splice(0, dirty.length, ...dirty.filter((x) => x !== from && x !== to), from, to);
    }
    for (let i = 0; i < b.length; i++) { const n = topRun(b[i]); if (n >= CLEAR) { acts.push({ k: "clear", at: i, n, c: top(i) }); b[i] = b[i].slice(0, -n); dirty.push(i); } }
    if (!dirty.length) return acts;
  }
}

export function place(L: Level, s: State, slot: number, at: number): { s: State; acts: Act[] } {
  const b = [...s.b]; b[at] = s.hand[slot]!;
  const acts = settle(L, b, [at]), n: State = { ...s, b, hand: s.hand.map((h, i) => (i === slot ? null : h)), used: s.used + 1, got: s.got + acts.reduce((t, a) => t + (a.k === "clear" ? a.n : 0), 0) };
  if (n.hand.every((h) => !h)) deal(L, n);
  return { s: n, acts };
}
export function remove(s: State, at: number): State { const b = [...s.b]; b[at] = []; return { ...s, b }; }

/** The placing a careful player would choose: clears first, then tidy joins, then room to grow. */
export function best(L: Level, s: State): { slot: number; at: number } | null {
  let top = -Infinity, out: { slot: number; at: number } | null = null;
  const value = (b: number[][]) => {
    let v = 0;
    b.forEach((a, i) => {
      if (!a.length) { v += 5; return; }
      const n = topRun(a), c = a[a.length - 1]; v += n * 0.45 - runs(a) * 2.2;
      // A colour waiting just under a neighbour's top is a chain in the making.
      for (const j of L.near[i]) { const q = b[j], under = q[q.length - 1 - topRun(q)]; if (q.length && under === c) v += 1; }
      if (!L.near[i].some((j) => !b[j].length)) v -= 1.2;
    });
    return v;
  };
  s.hand.forEach((h, slot) => { if (h) s.b.forEach((a, at) => { if (a.length) return; const r = place(L, s, slot, at), v = value(r.s.b) + (r.s.got - s.got) * 1.2; if (v > top) { top = v; out = { slot, at }; } }); });
  return out;
}
/** The stack least worth keeping. */
export const worst = (s: State) => s.b.map((a, i) => [runs(a) * 3 - topRun(a), i]).sort((p, q) => q[0] - p[0])[0][1];
