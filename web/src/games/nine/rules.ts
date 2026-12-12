// Nine Boards: tic-tac-toe made of nine small boards. Where you play in a small board sends your opponent to that board. No imports.
// Cells 0-80: board b = floor(i / 9), square q = i % 9. Players 1 and 2; small boards are won (1/2), drawn (3) or open (0).

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export interface State { cells: number[]; boards: number[]; next: number; turn: number }
export const begin = (first = 1): State => ({ cells: Array(81).fill(0), boards: Array(9).fill(0), next: -1, turn: first });
const line = (a: number[]) => { for (const [x, y, z] of LINES) if (a[x] && a[x] < 3 && a[x] === a[y] && a[x] === a[z]) return a[x]; return 0; };
export const winner = (s: State) => line(s.boards) || (s.boards.every((b) => b) ? 3 : 0);
export function moves(s: State): number[] {
  if (winner(s)) return [];
  const out: number[] = [], boards = s.next >= 0 && !s.boards[s.next] ? [s.next] : [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((b) => !s.boards[b]);
  for (const b of boards) for (let q = 0; q < 9; q++) if (!s.cells[b * 9 + q]) out.push(b * 9 + q);
  return out;
}
export function play(s0: State, i: number): State {
  const s: State = { cells: s0.cells.slice(), boards: s0.boards.slice(), next: i % 9, turn: 3 - s0.turn }, b = Math.floor(i / 9);
  s.cells[i] = s0.turn;
  const small = s.cells.slice(b * 9, b * 9 + 9), w = line(small); if (w) s.boards[b] = w; else if (small.every((x) => x)) s.boards[b] = 3;
  return s;
}
/** Score for player p: boards won, and lines still open on the big board and in each small one. */
function value(s: State, p: number): number {
  const w = winner(s); if (w === p) return 10000; if (w && w !== 3) return -10000; if (w === 3) return 0;
  let v = 0; const o = 3 - p, weight = [3, 2, 3, 2, 4, 2, 3, 2, 3];
  for (let b = 0; b < 9; b++) {
    if (s.boards[b] === p) v += 30 * weight[b]; else if (s.boards[b] === o) v -= 30 * weight[b];
    else if (!s.boards[b]) for (const L of LINES) { const vals = L.map((q) => s.cells[b * 9 + q]), mine = vals.filter((x) => x === p).length, theirs = vals.filter((x) => x === o).length; if (!theirs) v += mine * mine; if (!mine) v -= theirs * theirs; }
  }
  for (const L of LINES) { const vals = L.map((b) => s.boards[b]), mine = vals.filter((x) => x === p).length, theirs = vals.filter((x) => x === o).length, dead = vals.filter((x) => x === 3).length; if (!theirs && !dead) v += mine * mine * 25; if (!mine && !dead) v -= theirs * theirs * 25; }
  // Sending the other player to a free choice of boards is a gift.
  if (s.next >= 0 && s.boards[s.next]) v += s.turn === p ? 12 : -12;
  return v;
}
function search(s: State, depth: number, a: number, b: number, p: number): number {
  const ms = moves(s); if (!depth || !ms.length) return value(s, p);
  let best = -1e9;
  for (const m of ms) { const v = -search(play(s, m), depth - 1, -b, -a, 3 - p); if (v > best) best = v; if (v > a) a = v; if (a >= b) break; }
  return best;
}
export type Skill = "easy" | "medium" | "hard";
export function choose(s: State, skill: Skill, r: () => number): number {
  const ms = moves(s), p = s.turn;
  // Anyone takes a board that wins the game, and blocks the same.
  for (const m of ms) if (winner(play(s, m)) === p) return m;
  if (skill === "easy" && r() < 0.6) return ms[Math.floor(r() * ms.length)];
  const depth = skill === "hard" ? (ms.length > 20 ? 3 : 5) : 2;
  let best = ms[0], bv = -1e9;
  for (const m of ms) { const v = -search(play(s, m), depth - 1, -1e9, 1e9, 3 - p) + r() * 0.5; if (v > bv) { bv = v; best = m; } }
  return best;
}
export function replay(first: number, ms: unknown): State | null { if (!Array.isArray(ms)) return null; let s = begin(first); for (const m of ms) { if (!moves(s).includes(m as number)) return null; s = play(s, m as number); } return s; }
