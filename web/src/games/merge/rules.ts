// Moving and joining rules, adapted from 2048 by Gabriele Cirulli, https://github.com/gabrielecirulli/2048
//
// The MIT License (MIT)
//
// Copyright (c) 2014 Gabriele Cirulli
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in
// all copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
// THE SOFTWARE.

/** Powers of two by cell, row by row: 0 is empty, 1 is "2", 11 is "2048". */
export type Board = number[];
/** 0 up, 1 right, 2 down, 3 left, as in the original. */
export const VECTORS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export interface Slid { board: Board; moved: boolean; gain: number; joins: { at: number; v: number }[]; paths: { v: number; from: number; to: number }[] }

export function slide(b: Board, n: number, dir: number): Slid {
  const [dx, dy] = VECTORS[dir], out: Slid = { board: b.map(() => 0), moved: false, gain: 0, joins: [], paths: [] }, merged = new Set<number>();
  // Always go from the farthest cell in the chosen direction.
  const order = Array.from({ length: n }, (_, i) => i), xs = dx > 0 ? [...order].reverse() : order, ys = dy > 0 ? [...order].reverse() : order;
  for (const y of ys) for (const x of xs) {
    const from = y * n + x, v = b[from];
    if (!v) continue;
    let cx = x, cy = y;
    for (;;) {
      const nx = cx + dx, ny = cy + dy, q = ny * n + nx;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) break;
      if (out.board[q] === 0) { cx = nx; cy = ny; continue; }
      // A tile joins at most once in a move.
      if (out.board[q] === v && !merged.has(q)) { cx = nx; cy = ny; }
      break;
    }
    const to = cy * n + cx;
    if (out.board[to]) { out.board[to] = v + 1; merged.add(to); out.gain += 2 ** (v + 1); out.joins.push({ at: to, v: v + 1 }); } else out.board[to] = v;
    if (to !== from) out.moved = true;
    out.paths.push({ v, from, to });
  }
  return out;
}
export const free = (b: Board) => b.flatMap((v, i) => (v ? [] : [i]));
export const canMove = (b: Board, n: number) => b.some((v, i) => !v || (i % n < n - 1 && b[i + 1] === v) || (i + n < b.length && b[i + n] === v));
/** Nine times in ten a 2, otherwise a 4, in any free cell. */
export function spawn(b: Board, random: () => number): number {
  const f = free(b), at = f[Math.floor(random() * f.length)];
  b[at] = random() < 0.9 ? 1 : 2;
  return at;
}

// ---- a careful player, for hints (original) -------------------------------------------------

/** Keeps large stones along one edge in falling order, and likes free cells. */
function worth(b: Board, n: number) {
  let best = -1e9;
  for (const [fx, fy, swap] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]) {
    let s = 0, w = 1;
    for (let i = 0; i < n * 2; i++) {
      const r = Math.floor(i / n), k = r % 2 ? n - 1 - (i % n) : i % n, x = fx ? n - 1 - k : k, y = fy ? n - 1 - r : r;
      s += 2 ** b[swap ? x * n + y : y * n + x] * w; w *= 0.55;
    }
    best = Math.max(best, s);
  }
  let rough = 0;
  for (let i = 0; i < b.length; i++) { if (!b[i]) continue; if (i % n < n - 1 && b[i + 1]) rough += Math.abs(b[i] - b[i + 1]); if (i + n < b.length && b[i + n]) rough += Math.abs(b[i] - b[i + n]); }
  const top = 2 ** Math.max(...b);
  return best / top * 60 + free(b).length * 9 - rough * 2.2;
}
export function advise(b: Board, n: number, depth = 2): number {
  const go = (b: Board, d: number): [number, number] => {
    let best = -1e6, dir = -1;
    for (let k = 0; k < 4; k++) {
      const s = slide(b, n, k);
      if (!s.moved) continue;
      let v = s.gain / 2 ** Math.max(...b) * 6;
      if (d === 0) v += worth(s.board, n);
      else {
        const f = free(s.board), some = f.length > 5 ? f.filter((_, i) => i % Math.ceil(f.length / 5) === 0) : f;
        let sum = 0;
        for (const i of some) { const t = [...s.board]; t[i] = 1; sum += go(t, d - 1)[0]; }
        v += sum / some.length;
      }
      if (v > best) { best = v; dir = k; }
    }
    return [best, dir];
  };
  return go(b, depth)[1];
}
