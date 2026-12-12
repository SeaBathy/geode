// Crate Cave: push every crate onto a glowing spot. You can push, never pull. No imports.
// Levels are made backwards: crates start on their spots and are pulled away, so every level can be solved.

export const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export interface Level { w: number; h: number; wall: boolean[]; spots: number[]; crates: number[]; me: number; par: number }
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const plan = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return e < 4 ? { w: 6, h: 7, crates: 2, pulls: 10, lo: 4 } : e < 15 ? { w: 7, h: 8, crates: 2, pulls: 16, lo: 7 } : e < 40 ? { w: 7, h: 8, crates: 3, pulls: 22, lo: 9 } : { w: 7, h: 8, crates: 3, pulls: 30, lo: 10 }; };
/** Where you can walk without pushing anything. */
export function reach(L: { w: number; h: number; wall: boolean[] }, crates: number[], from: number): Set<number> {
  const seen = new Set([from]), todo = [from], block = new Set(crates);
  for (let i = 0; i < todo.length; i++) { const p = todo[i], x = p % L.w, y = Math.floor(p / L.w); for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, q = ny * L.w + nx; if (nx >= 0 && ny >= 0 && nx < L.w && ny < L.h && !L.wall[q] && !block.has(q) && !seen.has(q)) { seen.add(q); todo.push(q); } } }
  return seen;
}
const key = (crates: number[], me: number) => `${crates.slice().sort((a, b) => a - b).join(",")}|${me}`;
/** The fewest pushes to finish from here, as a list of [crate cell, direction]; null if it can't be done. */
export function solve(L: Level, crates: number[], me: number, budget = 60000): [number, number][] | null {
  const spots = new Set(L.spots), norm = (cr: number[], m: number) => Math.min(...reach(L, cr, m));
  const start = { cr: crates.slice(), m: norm(crates, me) }, prev = new Map<string, [string, number, number] | null>([[key(start.cr, start.m), null]]), todo = [start];
  for (let i = 0; i < todo.length && i < budget; i++) {
    const { cr, m } = todo[i];
    if (cr.every((c) => spots.has(c))) { const out: [number, number][] = []; let k = key(cr, m); while (prev.get(k)) { const [pk, c, d] = prev.get(k)!; out.unshift([c, d]); k = pk; } return out; }
    const can = reach(L, cr, m);
    cr.forEach((c, j) => {
      const x = c % L.w, y = Math.floor(c / L.w);
      DIRS.forEach(([dx, dy], d) => {
        const from = (y - dy) * L.w + (x - dx), tx = x + dx, ty = y + dy, to = ty * L.w + tx;
        if (!can.has(from) || tx < 0 || ty < 0 || tx >= L.w || ty >= L.h || L.wall[to] || cr.includes(to)) return;
        const next = cr.slice(); next[j] = to; const nm = norm(next, c), k = key(next, nm);
        if (!prev.has(k)) { prev.set(k, [key(cr, m), c, d]); todo.push({ cr: next, m: nm }); }
      });
    });
  }
  return null;
}
export function make(n: number, seed: number): Level {
  const { w, h, crates: k, pulls, lo } = plan(n), r = rng(seed);
  let best: Level | null = null;
  for (let tries = 0; tries < 400; tries++) {
    if (best && tries > 25) return best;
    // Walls round the edge, and a few inside.
    const wall = Array.from({ length: w * h }, (_, i) => i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1) || r() < 0.1);
    const free = wall.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0); if (free.length < k * 6) continue;
    const spots = free.slice().sort(() => r() - 0.5).slice(0, k); let crates = spots.slice();
    let me = free.find((c) => !crates.includes(c))!;
    // Pull crates away from their spots, a few squares at a time in a straight line.
    for (let t = 0; t < pulls; t++) {
      const j = Math.floor(r() * k), c = crates[j], d = Math.floor(r() * 4), [dx, dy] = DIRS[d], stand = c + dy * w + dx;
      if (!reach({ w, h, wall }, crates, me).has(stand)) continue;
      let cur = c, at = stand; const run = 1 + Math.floor(r() * 3);
      for (let q = 0; q < run; q++) { const back = at + dy * w + dx; if (wall[back] || crates.includes(back) || back < 0 || back >= w * h) break; crates = crates.slice(); crates[j] = at; cur = at; at = back; }
      me = at; void cur;
    }
    if (crates.some((c) => spots.includes(c))) continue;
    const L: Level = { w, h, wall, spots, crates, me, par: 0 }, line = solve(L, crates, me, 5000);
    if (!line) continue; L.par = line.length;
    if (L.par >= lo) return L;
    if (!best || L.par > best.par) best = L;
  }
  return best ?? make(n + 1, seed + 1);
}
/** One step of the player; returns the new position and crates, or null if blocked. */
export function move(L: Level, crates: number[], me: number, d: number): { me: number; crates: number[]; pushed: number } | null {
  const [dx, dy] = DIRS[d], x = me % L.w + dx, y = Math.floor(me / L.w) + dy, to = y * L.w + x;
  if (x < 0 || y < 0 || x >= L.w || y >= L.h || L.wall[to]) return null;
  const j = crates.indexOf(to); if (j < 0) return { me: to, crates, pushed: -1 };
  const bx = x + dx, by = y + dy, b = by * L.w + bx;
  if (bx < 0 || by < 0 || bx >= L.w || by >= L.h || L.wall[b] || crates.includes(b)) return null;
  const next = crates.slice(); next[j] = b; return { me: to, crates: next, pushed: j };
}
/** Walking steps from a to b avoiding crates, as directions; null if there's no way. */
export function walk(L: Level, crates: number[], a: number, b: number): number[] | null {
  const prev = new Map<number, [number, number]>([[a, [-1, -1]]]), todo = [a], block = new Set(crates);
  for (let i = 0; i < todo.length; i++) { const p = todo[i]; if (p === b) { const out: number[] = []; let q = b; while (prev.get(q)![0] >= 0) { const [pq, d] = prev.get(q)!; out.unshift(d); q = pq; } return out; } const x = p % L.w, y = Math.floor(p / L.w); DIRS.forEach(([dx, dy], d) => { const nx = x + dx, ny = y + dy, q = ny * L.w + nx; if (nx >= 0 && ny >= 0 && nx < L.w && ny < L.h && !L.wall[q] && !block.has(q) && !prev.has(q)) { prev.set(q, [p, d]); todo.push(q); } }); }
  return null;
}
