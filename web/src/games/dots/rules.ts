// Dots and Boxes rules and the computer player. No imports.
// An n by n grid of boxes. Lines 0 .. n(n+1)-1 run across, the rest down.

export interface Grid { n: number; lines: number }
export const grid = (n: number): Grid => ({ n, lines: 2 * n * (n + 1) });
/** The boxes on either side of a line. */
export function boxesOf(g: Grid, l: number): number[] {
  const { n } = g, across = n * (n + 1);
  if (l < across) { const r = Math.floor(l / n), c = l % n; return [r > 0 ? (r - 1) * n + c : -1, r < n ? r * n + c : -1].filter((b) => b >= 0); }
  const k = l - across, r = Math.floor(k / (n + 1)), c = k % (n + 1); return [c > 0 ? r * n + c - 1 : -1, c < n ? r * n + c : -1].filter((b) => b >= 0);
}
export function sidesOf(g: Grid, b: number): number[] { const { n } = g, r = Math.floor(b / n), c = b % n, across = n * (n + 1); return [r * n + c, (r + 1) * n + c, across + r * (n + 1) + c, across + r * (n + 1) + c + 1]; }
export interface State { drawn: boolean[]; owner: number[] }
export const begin = (g: Grid): State => ({ drawn: Array(g.lines).fill(false), owner: Array(g.n * g.n).fill(-1) });
const count = (g: Grid, s: State, b: number) => sidesOf(g, b).filter((l) => s.drawn[l]).length;
/** Draws a line. Returns the boxes it closed: the same player goes again if there are any. */
export function draw(g: Grid, s0: State, l: number, who: number): { s: State; closed: number[] } {
  const s = { drawn: s0.drawn.slice(), owner: s0.owner.slice() }; s.drawn[l] = true;
  const closed = boxesOf(g, l).filter((b) => count(g, s, b) === 4); for (const b of closed) s.owner[b] = who;
  return { s, closed };
}
export const open = (s: State) => s.drawn.map((d, i) => (d ? -1 : i)).filter((i) => i >= 0);
export const over = (s: State) => s.drawn.every(Boolean);
/** How many boxes the other player would then take in a row. */
function giveaway(g: Grid, s: State, l: number): number {
  let t = draw(g, s, l, 9).s, n = 0;
  for (;;) { const take = open(t).find((x) => boxesOf(g, x).some((b) => count(g, t, b) === 3)); if (take === undefined) return n; const r = draw(g, t, take, 9); n += r.closed.length; t = r.s; }
}
export function choose(g: Grid, s: State, skill: "easy" | "medium" | "hard", random: () => number): number {
  const lines = open(s), pick = (a: number[]) => a[Math.floor(random() * a.length)];
  const closes = lines.filter((l) => boxesOf(g, l).some((b) => count(g, s, b) === 3));
  if (closes.length && (skill !== "easy" || random() < 0.8)) return pick(closes);
  const safe = lines.filter((l) => boxesOf(g, l).every((b) => count(g, s, b) < 2));
  if (safe.length && (skill === "hard" || random() < (skill === "medium" ? 0.85 : 0.5))) return pick(safe);
  if (skill === "easy" || (skill === "medium" && random() < 0.35)) return pick(lines);
  // Every line gives something away: give as little as possible.
  const rated = (skill === "hard" ? lines : lines.slice(0, 40)).map((l) => ({ l, v: giveaway(g, s, l) + random() * 0.1 })).sort((a, b) => a.v - b.v);
  return rated[0].l;
}
export const score = (s: State, who: number) => s.owner.filter((o) => o === who).length;
