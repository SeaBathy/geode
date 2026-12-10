// Car Jam: a 6 x 6 car park, its solver and its generator. No imports, so make.mjs can run it in plain Node.

export const N = 6, EXIT_ROW = 2, OUT = 4;
/** A vehicle keeps to its row (or column, if `down`). Vehicle 0 is the one to get out, at OUT when it is free. */
export interface Car { down: boolean; lane: number; long: number }
export interface Park { cars: Car[]; at: number[]; best: number }

/** The free stretch a car can slide along: lowest and highest position. */
export function reach(cars: Car[], at: ArrayLike<number>, i: number): [number, number] {
  const c = cars[i]; let lo = 0, hi = N - c.long;
  for (let j = 0; j < cars.length; j++) if (j !== i) {
    const o = cars[j], a = at[j];
    if (o.down === c.down ? o.lane !== c.lane : c.lane < a || c.lane >= a + o.long) continue;
    const from = o.down === c.down ? a : o.lane, to = o.down === c.down ? a + o.long - 1 : o.lane;
    if (to < at[i]) lo = Math.max(lo, to + 1); else hi = Math.min(hi, from - c.long);
  }
  return [lo, hi];
}

export interface Map6 { /** Moves to go from any position, or undefined if it can't be reached. */ left(at: ArrayLike<number>): number | undefined; size: number; /** All positions exactly this far from the way out. */ ring(moves: number): number[][]; far: { at: number[]; moves: number } }
const key = (at: ArrayLike<number>, from = 0) => { let k = 0; for (let i = at.length - 1; i >= 0; i--) k = k * 5 + at[from + i]; return k; };

/** Finds every position that can be reached and how far each is from the way out, breadth first. Null past `cap` positions. */
export function explore(cars: Car[], start: number[], cap: number): Map6 | null {
  const n = cars.length, index = new Map<number, number>([[key(start), 0]]), all: number[][] = [start], first: number[] = [0], next: number[] = [];
  const grid = new Uint8Array(N * N);
  for (let s = 0; s < all.length; s++) {
    const at = all[s];
    grid.fill(0);
    for (let i = 0; i < n; i++) { const c = cars[i], q = c.down ? at[i] * N + c.lane : c.lane * N + at[i], d = c.down ? N : 1; for (let k = 0; k < c.long; k++) grid[q + k * d] = 1; }
    for (let i = 0; i < n; i++) {
      const c = cars[i], d = c.down ? N : 1, base = c.down ? c.lane : c.lane * N, here = at[i];
      for (const way of [-1, 1]) for (let p = here + way; p >= 0 && p + c.long <= N && !grid[base + (way > 0 ? p + c.long - 1 : p) * d]; p += way) {
        at[i] = p; const k = key(at); let to = index.get(k);
        if (to === undefined) { to = all.length; if (to >= cap) return null; index.set(k, to); all.push(at.slice()); }
        at[i] = here; next.push(to);
      }
    }
    first.push(next.length);
  }
  // Every slide can be undone by one slide, so spreading out from the finished positions gives the moves to go.
  const left = new Int16Array(all.length).fill(-1), queue: number[] = [];
  all.forEach((at, s) => { if (at[0] === OUT) { left[s] = 0; queue.push(s); } });
  for (let q = 0; q < queue.length; q++) { const s = queue[q]; for (let e = first[s]; e < first[s + 1]; e++) if (left[next[e]] < 0) { left[next[e]] = left[s] + 1; queue.push(next[e]); } }
  const far = queue.at(-1);
  return { size: all.length, ring: (k) => queue.filter((q) => left[q] === k).map((q) => all[q]), left: (at) => { const s = index.get(key(at)); return s === undefined || left[s] < 0 ? undefined : left[s]; }, far: far === undefined ? { at: start, moves: -1 } : { at: all[far], moves: left[far] } };
}

/** The slide that gets out soonest. */
export function advise(cars: Car[], at: number[], m: Map6): { i: number; to: number } | null {
  const now = m.left(at); if (!now) return null;
  for (let i = 0; i < cars.length; i++) { const [lo, hi] = reach(cars, at, i); for (let to = lo; to <= hi; to++) if (to !== at[i]) { const t = at.slice(); t[i] = to; if (m.left(t) === now - 1) return { i, to }; } }
  return null;
}

export function scatter(count: number, random: () => number): { cars: Car[]; at: number[] } {
  const cars: Car[] = [{ down: false, lane: EXIT_ROW, long: 2 }], at = [Math.floor(random() * 3)], used = new Set([EXIT_ROW * N + at[0], EXIT_ROW * N + at[0] + 1]);
  for (let k = 0; k < count * 8 && cars.length < count; k++) {
    const down = random() < 0.56, long = random() < 0.68 ? 2 : 3, lane = Math.floor(random() * N), p = Math.floor(random() * (N + 1 - long));
    if (!down && lane === EXIT_ROW) continue;
    const cells = Array.from({ length: long }, (_, j) => (down ? (p + j) * N + lane : lane * N + p + j));
    if (cells.some((c) => used.has(c))) continue;
    cells.forEach((c) => used.add(c)); cars.push({ down, lane, long }); at.push(p);
  }
  return { cars, at };
}

/** Two characters a vehicle: its first cell, then its kind. */
const B36 = "0123456789abcdefghijklmnopqrstuvwxyz";
export const pack = (cars: Car[], at: number[]) => cars.map((c, i) => B36[c.down ? at[i] * N + c.lane : c.lane * N + at[i]] + "abcd"[(c.down ? 2 : 0) + c.long - 2]).join("");
export function unpack(s: string): { cars: Car[]; at: number[] } {
  const cars: Car[] = [], at: number[] = [];
  for (let i = 0; i < s.length; i += 2) { const q = B36.indexOf(s[i]), k = "abcd".indexOf(s[i + 1]), down = k > 1; cars.push({ down, lane: down ? q % N : Math.floor(q / N), long: 2 + (k % 2) }); at.push(down ? Math.floor(q / N) : q % N); }
  return { cars, at };
}

/** Takes one or two vehicles out and puts up to three others in. */
export function vary(s: string, random: () => number) {
  const { cars, at } = unpack(s), fill = (c: Car, p: number) => Array.from({ length: c.long }, (_, j) => (c.down ? (p + j) * N + c.lane : c.lane * N + p + j));
  for (let n = 1 + Math.floor(random() * 2); n > 0; n--) { const i = 1 + Math.floor(random() * (cars.length - 1)); cars.splice(i, 1); at.splice(i, 1); }
  const used = new Set(cars.flatMap((c, i) => fill(c, at[i]))), more = scatter(14, random);
  for (let i = 1, n = 1 + Math.floor(random() * 3); i < more.cars.length && n > 0; i++) { const f = fill(more.cars[i], more.at[i]); if (f.some((q) => used.has(q))) continue; f.forEach((q) => used.add(q)); cars.push(more.cars[i]); at.push(more.at[i]); n--; }
  return { cars, at };
}

/** Levels past the data file: a known jam changed a few times over, looking at no more than about 30,000 positions. */
export function make(level: number, known: string[], random: () => number): Park {
  let s = known[Math.floor(random() * known.length)], spent = 0, best: Park | null = null;
  const least = level % 5 === 1 ? 10 : Math.min(24, 17 + Math.floor((level - 240) / 25)), most = level % 5 === 1 ? 16 : 36;
  for (let kept = 0; spent < 30000 && kept < 5;) {
    const { cars, at } = vary(s, random), m = explore(cars, at, 6000);
    spent += m ? m.size + 100 : 6000;
    if (!m || m.far.moves < least || m.far.moves > most) continue;
    best = { cars, at: m.far.at, best: m.far.moves }; s = pack(cars, m.far.at); kept++;
  }
  if (best) return best;
  const p = unpack(s); return { ...p, best: explore(p.cars, p.at, 60000)!.left(p.at)! };
}
