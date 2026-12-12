// Dominoes, the draw game: match an end of the line; draw from the pile when you can't. No imports.
// Tiles 0-27 are the double-six set; tile t has ends a and b with a <= b. A move is a tile and the end it goes on (0 left, 1 right), or DRAW, or PASS.

export const TILES: [number, number][] = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) TILES.push([a, b]);
export const DRAW = -1, PASS = -2;
export const move = (t: number, end: number) => t * 2 + end, tileOf = (m: number) => m >> 1, endOf = (m: number) => m & 1;
export const pips = (t: number) => TILES[t][0] + TILES[t][1];
/** line: tiles in order from left to right, each with the number showing on its left. */
export interface State { hands: number[][]; pile: number[]; line: { t: number; left: number }[]; ends: [number, number]; turn: number; seed: number; passes: number; voids: number[][] }
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function begin(seed: number, first: number): State {
  const s: State = { hands: [], pile: [], line: [], ends: [-1, -1], turn: first % 2, seed: seed | 0, passes: 0, voids: [[], []] };
  const all = Array.from({ length: 28 }, (_, i) => i); for (let i = 27; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  s.hands = [all.slice(0, 7), all.slice(7, 14)]; s.pile = all.slice(14);
  return s;
}
const clone = (s: State): State => ({ ...s, hands: s.hands.map((h) => h.slice()), pile: s.pile.slice(), line: s.line.map((x) => ({ ...x })), ends: [s.ends[0], s.ends[1]], voids: s.voids.map((v) => v.slice()) });
export const fits = (s: State, t: number, end: number) => !s.line.length ? end === 1 : TILES[t].includes(s.ends[end]);
export function moves(s: State): number[] {
  const out: number[] = [];
  for (const t of s.hands[s.turn]) for (const e of [0, 1]) if (fits(s, t, e) && !(s.line.length && e === 1 && s.ends[0] === s.ends[1] && out.includes(move(t, 0)))) out.push(move(t, e));
  return out;
}
export const winner = (s: State) => s.hands.findIndex((h) => !h.length);
export const blocked = (s: State) => s.passes >= 2;
export const over = (s: State) => winner(s) >= 0 || blocked(s);
/** Who won: whoever went out, or the lighter hand when the game is blocked; -1 for a tie. */
export function leader(s: State) { const w = winner(s); if (w >= 0) return w; const a = s.hands[0].reduce((x, t) => x + pips(t), 0), b = s.hands[1].reduce((x, t) => x + pips(t), 0); return a === b ? -1 : a < b ? 0 : 1; }
export const points = (s: State) => s.hands.flat().reduce((x, t) => x + pips(t), 0);
export function legal(s: State, m: number) {
  if (over(s) || !Number.isInteger(m)) return false;
  if (m === DRAW) return !moves(s).length && s.pile.length > 0;
  if (m === PASS) return !moves(s).length && !s.pile.length;
  return m >= 0 && moves(s).includes(m);
}
export function play(s0: State, m: number): State {
  const s = clone(s0);
  if (m === DRAW) { s.hands[s.turn].push(s.pile.pop()!); if (!s.voids[s.turn].includes(s.ends[0])) s.voids[s.turn].push(s.ends[0], s.ends[1]); return s; }
  if (m === PASS) { s.passes++; s.turn = 1 - s.turn; return s; }
  const t = tileOf(m), e = endOf(m), [a, b] = TILES[t];
  s.hands[s.turn] = s.hands[s.turn].filter((x) => x !== t); s.passes = 0;
  if (!s.line.length) { s.line.push({ t, left: a }); s.ends = [a, b]; }
  else if (e === 0) { const out = s.ends[0] === a ? b : a; s.line.unshift({ t, left: out }); s.ends[0] = out; }
  else { const out = s.ends[1] === a ? b : a; s.line.push({ t, left: s.ends[1] }); s.ends[1] = out; }
  s.voids[s.turn] = s.voids[s.turn].filter((v) => v !== s.ends[0] && v !== s.ends[1]);
  if (s.hands[s.turn].length) s.turn = 1 - s.turn;
  return s;
}
export type Skill = "easy" | "medium" | "hard";
/** Easy plays anything that fits. Medium lays heavy tiles first and keeps a spread of numbers. Hard also leaves ends the other player has shown it lacks. */
export function choose(s: State, skill: Skill, r: () => number): number {
  const ms = moves(s); if (!ms.length) return s.pile.length ? DRAW : PASS;
  if (skill === "easy") return ms[Math.floor(r() * ms.length)];
  const hand = s.hands[s.turn], other = s.voids[1 - s.turn];
  const score = (m: number) => {
    const t = tileOf(m), after = play(s, m), left = hand.filter((x) => x !== t);
    let v = pips(t) * 1.0 + (TILES[t][0] === TILES[t][1] ? 3 : 0);
    // Numbers we still hold at the open ends mean we can follow.
    for (const end of after.ends) v += left.filter((x) => TILES[x].includes(end)).length * 1.5;
    if (skill === "hard") for (const end of after.ends) if (other.includes(end)) v += 4;
    return v;
  };
  return ms.sort((a, b) => score(b) - score(a))[0];
}
export function replay(seed: number, first: number, ms: unknown): State | null {
  if (!Array.isArray(ms)) return null; let s = begin(seed, first);
  for (const m of ms) { if (!legal(s, m as number)) return null; s = play(s, m as number); }
  return s;
}
