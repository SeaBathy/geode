// Checkers (English draughts) rules and the computer player. No imports.
// 64 squares; 1 your piece, 2 your king, -1 and -2 the computer's. You start at the bottom and move up. Jumps are compulsory.

export type Board = number[];
/** A move: the square it starts on, then every square it lands on. */
export type Move = number[];
export const begin = (): Board => Array.from({ length: 64 }, (_, i) => { const x = i % 8, y = (i - x) / 8; if ((x + y) % 2 === 0) return 0; return y < 3 ? -1 : y > 4 ? 1 : 0; });
const side = (v: number) => Math.sign(v);
const ways = (v: number) => (Math.abs(v) === 2 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : v > 0 ? [[-1, -1], [1, -1]] : [[-1, 1], [1, 1]]);
const at = (x: number, y: number) => (x < 0 || y < 0 || x > 7 || y > 7 ? -1 : y * 8 + x);
function jumps(b: Board, from: number, v: number, taken: number[]): Move[] {
  const out: Move[] = [], x = from % 8, y = (from - x) / 8;
  for (const [dx, dy] of ways(v)) {
    const over = at(x + dx, y + dy), to = at(x + dx * 2, y + dy * 2);
    if (over < 0 || to < 0 || b[to] !== 0 || side(b[over]) !== -side(v) || taken.includes(over)) continue;
    // A man that reaches the far row is crowned and stops there.
    const crowned = Math.abs(v) === 1 && ((v > 0 && to < 8) || (v < 0 && to > 55));
    const t = b.slice(); t[from] = 0; t[to] = v;
    const more = crowned ? [] : jumps(t, to, v, [...taken, over]);
    if (more.length) for (const m of more) out.push([from, ...m]); else out.push([from, to]);
  }
  return out;
}
export function moves(b: Board, who: number): Move[] {
  const take: Move[] = [], walk: Move[] = [];
  for (let i = 0; i < 64; i++) {
    if (side(b[i]) !== who) continue;
    take.push(...jumps(b, i, b[i], []));
    const x = i % 8, y = (i - x) / 8;
    for (const [dx, dy] of ways(b[i])) { const to = at(x + dx, y + dy); if (to >= 0 && !b[to]) walk.push([i, to]); }
  }
  return take.length ? take : walk;
}
/** The squares a move jumps over. */
export const over = (m: Move) => m.slice(1).flatMap((to, k) => { const a = m[k]; return Math.abs(to - a) > 9 ? [(a + to) / 2] : []; });
export function play(b: Board, m: Move): Board {
  const t = b.slice(), v = t[m[0]], to = m[m.length - 1];
  t[m[0]] = 0; for (const j of over(m)) t[j] = 0;
  t[to] = Math.abs(v) === 1 && ((v > 0 && to < 8) || (v < 0 && to > 55)) ? v * 2 : v;
  return t;
}
export const pieces = (b: Board, who: number) => b.filter((v) => side(v) === who).length;

function score(b: Board, who: number) {
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p) continue;
    const y = Math.floor(i / 8), x = i % 8, k = Math.abs(p) === 2 ? 170 : 100 + (p > 0 ? 7 - y : y) * 4, edge = x === 0 || x === 7 ? 4 : 0, back = (p === 1 && y === 7) || (p === -1 && y === 0) ? 8 : 0;
    v += side(p) * (k + edge + back);
  }
  return v * who;
}
function search(b: Board, who: number, depth: number, a: number, z: number, me: number): number {
  const list = moves(b, who);
  if (!list.length) return who === me ? -100000 - depth : 100000 + depth;
  if (depth <= 0 && !over(list[0]).length) return score(b, me);
  if (depth <= -6) return score(b, me);
  if (who === me) { let v = -1e9; for (const m of list) { v = Math.max(v, search(play(b, m), -who, depth - 1, a, z, me)); a = Math.max(a, v); if (a >= z) break; } return v; }
  let v = 1e9; for (const m of list) { v = Math.min(v, search(play(b, m), -who, depth - 1, a, z, me)); z = Math.min(z, v); if (a >= z) break; } return v;
}
export function choose(b: Board, who: number, skill: "easy" | "medium" | "hard", random: () => number): Move | null {
  const list = moves(b, who); if (!list.length) return null;
  const depth = skill === "easy" ? 1 : skill === "medium" ? 4 : 7;
  const rated = list.map((m) => ({ m, v: search(play(b, m), -who, depth - 1, -1e9, 1e9, who) + random() * (skill === "easy" ? 80 : 3) })).sort((p, q) => q.v - p.v);
  return rated[skill === "easy" && random() < 0.25 && rated.length > 1 ? 1 : 0].m;
}
