// Pyramid solitaire: rules, solver and deals. Only imports the shared shuffle.
// Cards 0-27 make the pyramid, row by row; 28-51 are the stock. A card's value is its rank, ace 1 to king 13.

export const ROWS = 7, PYR = 28, DRAW = -1, AGAIN = -2;
export const value = (face: number) => (face % 13) + 1;
/** The two cards lying on card i of the pyramid, if any. */
export const over = (i: number): number[] => { let r = 0, k = i; while (k > r) { k -= r + 1; r++; } return r === ROWS - 1 ? [] : [i + r + 1, i + r + 2]; };
const OVER = Array.from({ length: PYR }, (_, i) => over(i));
export interface Deal { faces: number[]; passes: number; line: number[][] }
/** Taken cards, the next stock card, the waste pile (top last) and turns of the stock left. */
export interface State { gone: boolean[]; next: number; waste: number[]; passes: number }
export const begin = (d: Deal): State => ({ gone: Array(52).fill(false), next: PYR, waste: [], passes: d.passes - 1 });
export const open = (s: State, i: number) => (i < PYR ? !s.gone[i] && OVER[i].every((j) => s.gone[j]) : s.waste[s.waste.length - 1] === i);
/** A move: one king, two cards that make 13, or DRAW, or AGAIN to turn the waste back over. */
/** The next stock card still there. */
export const nextCard = (s: State) => { let k = s.next; while (k < 52 && s.gone[k]) k++; return k; };
export function legal(d: Deal, s: State, m: number[]): boolean {
  if (m[0] === DRAW) return nextCard(s) < 52;
  if (m[0] === AGAIN) return nextCard(s) >= 52 && s.passes > 0 && s.waste.length > 0;
  if (!m.every((c) => c >= 0 && c < 52 && open(s, c)) || new Set(m).size !== m.length) return false;
  return m.reduce((t, c) => t + value(d.faces[c]), 0) === 13 && m.length <= 2;
}
export function play(_d: Deal, s: State, m: number[]): State {
  const t: State = { gone: s.gone.slice(), next: s.next, waste: s.waste.slice(), passes: s.passes };
  if (m[0] === DRAW) { t.next = nextCard(t); t.waste.push(t.next++); return t; }
  if (m[0] === AGAIN) { t.next = PYR; t.waste = []; t.passes--; /* cards taken stay gone; the rest come round again */ while (t.next < 52 && t.gone[t.next]) t.next++; return t; }
  for (const c of m) { t.gone[c] = true; if (c >= PYR) t.waste = t.waste.filter((w) => w !== c); }
  return t;
}
export const won = (s: State) => s.gone.slice(0, PYR).every(Boolean);
/** Every move worth making, best first: kings, then pairs that open the most, then the stock. */
export function choices(d: Deal, s: State): number[][] {
  const live = [...Array.from({ length: PYR }, (_, i) => i).filter((i) => open(s, i)), ...(s.waste.length ? [s.waste[s.waste.length - 1]] : [])], out: number[][] = [];
  for (const a of live) if (value(d.faces[a]) === 13) out.push([a]);
  for (let x = 0; x < live.length; x++) for (let y = x + 1; y < live.length; y++) if (value(d.faces[live[x]]) + value(d.faces[live[y]]) === 13) out.push([live[x], live[y]]);
  out.sort((p, q) => q.filter((c) => c < PYR).length - p.filter((c) => c < PYR).length);
  if (nextCard(s) < 52) out.push([DRAW]); else if (s.passes > 0 && s.waste.length) out.push([AGAIN]);
  return out;
}
/** A winning line from here, or null. */
export function solve(d: Deal, from: State, budget = 60000): number[][] | null {
  const seen = new Set<string>(), path: number[][] = []; let nodes = 0;
  const go = (s: State): boolean => {
    if (won(s)) return true;
    const key = `${s.gone.map((g) => (g ? 1 : 0)).join("")}|${nextCard(s)}|${s.waste.join(".")}|${s.passes}`;
    if (seen.has(key) || ++nodes > budget) return false; seen.add(key);
    for (const m of choices(d, s)) { path.push(m); if (go(play(d, s, m))) return true; path.pop(); }
    return false;
  };
  return go(from) ? path : null;
}
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** A deal for level n that the solver won. Two turns of the stock instead of three from level 15. */
export function deal(n: number, seed: number): Deal {
  const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n, passes = e < 15 ? 3 : 2, r = rng(seed);
  for (;;) {
    const faces = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]]; }
    const d: Deal = { faces, passes, line: [] }, line = solve(d, begin(d), 10000);
    if (line) { d.line = line; return d; }
  }
}
