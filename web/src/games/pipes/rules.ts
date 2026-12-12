// Pipe Turn: rules and level maker. No imports.
// Each tile has openings as bits: 1 up, 2 right, 4 down, 8 left. Turning it a quarter moves every bit one place round.

export interface Level { w: number; h: number; source: number; /** The solved tiles. */ pipes: number[]; /** How far each tile starts turned, 0-3. */ turns: number[] }
export const turn = (p: number, k: number) => { let v = p; for (let i = 0; i < (k & 3); i++) v = ((v << 1) | (v >> 3)) & 15; return v; };
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
/** Size grows with the level, with a smaller one now and then. */
export function sizeOf(n: number): [number, number] { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n, k = Math.min(6, Math.floor((e - 1) / 6)); return [[4, 5, 5, 6, 6, 7, 7][k], [4, 5, 6, 7, 8, 9, 10][k]]; }
/** A tree of pipes from the source across every tile, grown at random, then every tile turned at random. */
export function make(n: number, seed: number): Level {
  const [w, h] = sizeOf(n), r = rng(seed), pipes = Array(w * h).fill(0), source = Math.floor(h / 2) * w + Math.floor(w / 2), inside = new Set([source]), edge = [source];
  // Prefer long winding runs, which make better puzzles than bushes.
  while (inside.size < w * h) {
    const pick = r() < 0.7 ? edge[edge.length - 1 - Math.floor(r() * Math.min(3, edge.length))] : edge[Math.floor(r() * edge.length)], x = pick % w, y = Math.floor(pick / w);
    const ways = [0, 1, 2, 3].filter((d) => { const nx = x + DX[d], ny = y + DY[d]; return nx >= 0 && ny >= 0 && nx < w && ny < h && !inside.has(ny * w + nx) && popcount(pipes[pick]) < 3; });
    if (!ways.length) { edge.splice(edge.indexOf(pick), 1); continue; }
    const d = ways[Math.floor(r() * ways.length)], j = (y + DY[d]) * w + x + DX[d];
    pipes[pick] |= 1 << d; pipes[j] |= 1 << ((d + 2) % 4); inside.add(j); edge.push(j);
  }
  const turns = pipes.map((p) => { const options = [0, 1, 2, 3].filter((k) => turn(p, k) !== p); return options.length ? options[Math.floor(r() * options.length)] : 0; });
  return { w, h, source, pipes, turns };
}
function popcount(v: number) { let n = 0; while (v) { n += v & 1; v >>= 1; } return n; }
/** The tiles as they now lie, given extra quarter turns the player made. */
export const lie = (l: Level, spun: number[]) => l.pipes.map((p, i) => turn(p, (l.turns[i] + spun[i]) & 3));
/** Tiles joined to the source. */
export function flow(l: Level, now: number[]): Set<number> {
  const got = new Set([l.source]), q = [l.source];
  while (q.length) { const i = q.pop()!, x = i % l.w, y = Math.floor(i / l.w); for (let d = 0; d < 4; d++) { if (!(now[i] & (1 << d))) continue; const nx = x + DX[d], ny = y + DY[d], j = ny * l.w + nx; if (nx < 0 || ny < 0 || nx >= l.w || ny >= l.h || got.has(j) || !(now[j] & (1 << ((d + 2) % 4)))) continue; got.add(j); q.push(j); } }
  return got;
}
/** Solved when every opening meets another and everything is joined. Any such layout counts, not just the one made. */
export function solved(l: Level, now: number[]) {
  for (let i = 0; i < now.length; i++) { const x = i % l.w, y = Math.floor(i / l.w); for (let d = 0; d < 4; d++) if (now[i] & (1 << d)) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= l.w || ny >= l.h || !(now[ny * l.w + nx] & (1 << ((d + 2) % 4)))) return false; } }
  return flow(l, now).size === now.length;
}
/** Quarter turns that take a tile from where it lies to how it was made. Straight pipes and crosses look the same half way round. */
export function off(l: Level, i: number, spun: number) { for (let k = 0; k < 4; k++) if (turn(l.pipes[i], (l.turns[i] + spun + k) & 3) === l.pipes[i]) return k; return 0; }
