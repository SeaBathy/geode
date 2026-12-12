// Golf solitaire: rules, solver and deals. No imports.
// Cards 0-34 lie in 7 columns of 5 (column k holds 5k..5k+4, top card last); 35-51 are the stock. Rank is face % 13, ace 0 to king 12.

export const COLS = 7, DEEP = 5, TAB = 35, DRAW = -1;
export const rank = (face: number) => face % 13;
export interface Deal { faces: number[]; wrap: boolean; line: number[] }
/** Cards left in each column, the next stock card, and the pile (top last). */
export interface State { h: number[]; next: number; pile: number[] }
export const begin = (_d: Deal): State => ({ h: Array(COLS).fill(DEEP), next: TAB + 1, pile: [TAB] });
export const top = (s: State, k: number) => (s.h[k] ? k * DEEP + s.h[k] - 1 : -1);
/** A card goes on the pile when it is one rank above or below. Kings and aces meet only when wrap is on. */
export function fits(d: Deal, s: State, c: number) {
  const a = rank(d.faces[c]), b = rank(d.faces[s.pile[s.pile.length - 1]]), gap = Math.abs(a - b);
  return gap === 1 || (d.wrap && gap === 12);
}
/** A move: a column number 0-6, or DRAW. */
export function legal(d: Deal, s: State, m: number) {
  if (m === DRAW) return s.next < 52;
  return Number.isInteger(m) && m >= 0 && m < COLS && s.h[m] > 0 && fits(d, s, top(s, m));
}
export function play(_d: Deal, s: State, m: number): State {
  if (m === DRAW) return { h: s.h, next: s.next + 1, pile: [...s.pile, s.next] };
  const h = s.h.slice(); h[m]--; return { h, next: s.next, pile: [...s.pile, m * DEEP + h[m]] };
}
export const won = (s: State) => s.h.every((x) => x === 0);
export const left = (s: State) => s.h.reduce((a, b) => a + b, 0);
/** Column moves first, longest runs first, then the stock. */
export function choices(d: Deal, s: State): number[] {
  const out: number[] = [];
  for (let k = 0; k < COLS; k++) if (legal(d, s, k)) out.push(k);
  out.sort((a, b) => s.h[b] - s.h[a]);
  if (s.next < 52) out.push(DRAW);
  return out;
}
/** A winning line from here, or null. */
export function solve(d: Deal, from: State, budget = 60000): number[] | null {
  const seen = new Set<string>(), path: number[] = []; let nodes = 0;
  const go = (s: State): boolean => {
    if (won(s)) return true;
    if (s.next >= 52 && !choices(d, s).length) return false;
    const key = `${s.h.join("")}${s.next}.${rank(d.faces[s.pile[s.pile.length - 1]])}`;
    if (seen.has(key) || ++nodes > budget) return false; seen.add(key);
    for (const m of choices(d, s)) { path.push(m); if (go(play(d, s, m))) return true; path.pop(); }
    return false;
  };
  return go(from) ? path : null;
}
/** A hasty player: any card that fits, from the tallest column, else the stock. True if that wins. */
export function greedy(d: Deal): boolean {
  let s = begin(d);
  for (;;) { const m = choices(d, s)[0]; if (m === undefined) return won(s); s = play(d, s, m); if (won(s)) return true; }
}
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** A winnable deal for level n. Early deals a hasty player would win; kings and aces wrap round until level 15; from level 30 a hasty player loses. */
export function deal(n: number, seed: number): Deal {
  const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n, wrap = e < 15, r = rng(seed), want = e < 6 ? true : e < 30 ? null : false;
  let spare: Deal | null = null;
  for (let tries = 0; tries < 300; tries++) {
    const faces = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]]; }
    const d: Deal = { faces, wrap, line: [] }, line = solve(d, begin(d), 20000);
    if (!line) continue; d.line = line;
    if (want === null || greedy(d) === want) return d;
    spare ??= d;
  }
  return spare!;
}
