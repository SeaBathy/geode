// Fleet Hunt: hidden fleets on two 10 by 10 seas, shot at in turns. No imports.

export const N = 10, SHIPS = [5, 4, 3, 3, 2];
export interface Ship { cells: number[] }
export interface Sea { ships: Ship[]; shots: number[] }
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** A fleet laid out at random, no two ships touching. */
export function fleet(seed: number): Ship[] {
  const r = rng(seed);
  for (;;) {
    const taken = new Set<number>(), ships: Ship[] = [];
    let ok = true;
    for (const len of SHIPS) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const across = r() < 0.5, x = Math.floor(r() * (across ? N - len + 1 : N)), y = Math.floor(r() * (across ? N : N - len + 1));
        const cells = Array.from({ length: len }, (_, k) => (across ? y * N + x + k : (y + k) * N + x));
        if (cells.some((c) => { const cx = c % N, cy = Math.floor(c / N); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N && taken.has(ny * N + nx)) return true; } return false; })) continue;
        cells.forEach((c) => taken.add(c)); ships.push({ cells }); placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return ships;
  }
}
export const hit = (sea: Sea, c: number) => sea.ships.some((s) => s.cells.includes(c));
export const sunk = (sea: Sea, s: Ship) => s.cells.every((c) => sea.shots.includes(c));
export const lost = (sea: Sea) => sea.ships.every((s) => sunk(sea, s));
/** Where the computer fires. Easy shoots anywhere; medium finishes what it hits; hard also only searches every other square. */
export function aim(sea: Sea, skill: "easy" | "medium" | "hard", random: () => number): number {
  const free = Array.from({ length: N * N }, (_, i) => i).filter((i) => !sea.shots.includes(i));
  const open = sea.shots.filter((c) => hit(sea, c) && !sea.ships.some((s) => sunk(sea, s) && s.cells.includes(c)));
  if (open.length && (skill !== "easy" || random() < 0.5)) {
    const near = (c: number) => [c - N, c + N, c % N ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1].filter((x) => x >= 0 && x < N * N && !sea.shots.includes(x));
    // Two hits in a line: keep going along it.
    if (open.length >= 2 && skill !== "easy") {
      const across = open.every((c) => Math.floor(c / N) === Math.floor(open[0] / N)), sorted = open.slice().sort((a, b) => a - b), step = across ? 1 : N;
      for (const c of [sorted[0] - step, sorted[sorted.length - 1] + step]) if (c >= 0 && c < N * N && !sea.shots.includes(c) && (!across || Math.floor(c / N) === Math.floor(sorted[0] / N))) return c;
    }
    const next = open.flatMap(near); if (next.length) return next[Math.floor(random() * next.length)];
  }
  // Ships never touch, so squares next to a sunk ship are empty.
  const beside = new Set<number>(); for (const s of sea.ships) if (sunk(sea, s)) for (const c of s.cells) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = (c % N) + dx, y = Math.floor(c / N) + dy; if (x >= 0 && y >= 0 && x < N && y < N) beside.add(y * N + x); }
  let pool = skill === "easy" ? free : free.filter((c) => !beside.has(c));
  if (skill === "hard") { const even = pool.filter((c) => ((c % N) + Math.floor(c / N)) % 2 === 0); if (even.length) pool = even; }
  return (pool.length ? pool : free)[Math.floor(random() * (pool.length ? pool : free).length)];
}
