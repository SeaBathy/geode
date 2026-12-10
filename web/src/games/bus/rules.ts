// Bus Bay rules. Pure data in, pure data out. The park, the colours and the queue are built from a finished
// game played forwards on a park that was packed backwards, so every level can be won.

export interface Bus { x: number; y: number; len: number; dir: number; c: number; hid: boolean }
export interface Level { w: number; h: number; buses: Bus[]; queue: number[]; /** Departures needed before each bay opens. */ locks: number[]; /** One winning order of buses. */ order: number[] }
export interface State { out: number[]; bays: ({ b: number; n: number } | null)[]; q: number; left: number; extra: number }

/** Up, right, down, left. */
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const seats = (b: Bus) => b.len * 2;
/** Cells a bus covers, back to front. x and y are its back end. */
export const cells = (b: Pick<Bus, "x" | "y" | "len" | "dir">) => Array.from({ length: b.len }, (_, i): [number, number] => [b.x + DX[b.dir] * i, b.y + DY[b.dir] * i]);

export const fresh = (L: Level): State => ({ out: [], bays: L.locks.map(() => null), q: 0, left: 0, extra: 0 });
export const lockOf = (L: Level, s: State, i: number) => Math.max(0, (L.locks[i] ?? 0) - s.left);
export const won = (L: Level, s: State) => s.q >= L.queue.length;
export const space = (L: Level, s: State) => s.bays.findIndex((b, i) => !b && !lockOf(L, s, i));
export const lost = (L: Level, s: State) => !won(L, s) && space(L, s) < 0;

/** The first bus ahead and the clear cells before it; by is -1 when the way out is clear. */
export function ahead(L: Level, out: Iterable<number>, i: number): { by: number; gap: number } {
  const gone = new Set(out), grid = new Int8Array(L.w * L.h).fill(-1), b = L.buses[i];
  L.buses.forEach((o, k) => { if (!gone.has(k)) for (const [x, y] of cells(o)) grid[y * L.w + x] = k; });
  let x = b.x + DX[b.dir] * b.len, y = b.y + DY[b.dir] * b.len, gap = 0;
  while (x >= 0 && y >= 0 && x < L.w && y < L.h) { if (grid[y * L.w + x] >= 0) return { by: grid[y * L.w + x], gap }; gap++; x += DX[b.dir]; y += DY[b.dir]; }
  return { by: -1, gap };
}
/** For each bus, every bus standing somewhere on its way out. */
const blockers = (L: Pick<Level, "w" | "h" | "buses">) => {
  const grid = new Int8Array(L.w * L.h).fill(-1);
  L.buses.forEach((o, k) => { for (const [x, y] of cells(o)) grid[y * L.w + x] = k; });
  return L.buses.map((b) => { const set = new Set<number>(); for (let x = b.x + DX[b.dir] * b.len, y = b.y + DY[b.dir] * b.len; x >= 0 && y >= 0 && x < L.w && y < L.h; x += DX[b.dir], y += DY[b.dir]) if (grid[y * L.w + x] >= 0) set.add(grid[y * L.w + x]); return [...set]; });
};
const table = new WeakMap<Level, number[][]>();
export function free(L: Level, s: State): number[] {
  let t = table.get(L); if (!t) table.set(L, (t = blockers(L)));
  const gone = new Set(s.out);
  return t.flatMap((list, i) => (!gone.has(i) && list.every((k) => gone.has(k)) ? [i] : []));
}

/** Sends a bus to the first open bay and boards everyone who can. `boards` gets the bus each passenger took. */
export function send(L: Level, s: State, i: number, boards?: number[]): State {
  const n: State = { ...s, out: [...s.out, i], bays: s.bays.map((b) => b && { ...b }) };
  n.bays[space(L, s)] = { b: i, n: 0 };
  return board(L, n, boards);
}
function board(L: Level, n: State, boards?: number[]): State {
  while (n.q < L.queue.length) {
    // Of two buses alike, the one that has waited longest fills first.
    let at = -1;
    n.bays.forEach((b, k) => { if (b && L.buses[b.b].c === L.queue[n.q] && (at < 0 || n.out.indexOf(b.b) < n.out.indexOf(n.bays[at]!.b))) at = k; });
    if (at < 0) break;
    const b = n.bays[at]!;
    boards?.push(b.b); n.q++;
    if (++b.n === seats(L.buses[b.b])) { n.bays[at] = null; n.left++; }
  }
  return n;
}

/** Buses to send to win from here, or null. Tries the order the level was built from before searching. */
export function solve(L: Level, start: State, ms = 70): number[] | null {
  const rank = new Map(L.order.map((b, i) => [b, i])), done: number[] = [];
  let s = start;
  while (!won(L, s) && !lost(L, s)) { const f = free(L, s).sort((a, b) => rank.get(a)! - rank.get(b)!); if (!f.length) break; s = send(L, s, f[0]); done.push(f[0]); }
  if (won(L, s)) return done;
  if (!ms) return null;
  const seen = new Set<string>(), path: number[] = [], end = performance.now() + ms;
  const go = (s: State): boolean => {
    if (won(L, s)) return true;
    if (lost(L, s) || performance.now() > end) return false;
    const k = [...s.out].sort((a, b) => a - b).join() + s.bays.map((b) => (b ? `${b.b}:${b.n}` : "")).sort().join();
    if (seen.has(k)) return false;
    seen.add(k);
    const c = L.queue[s.q], worth = (i: number) => (L.buses[i].c === c ? -100 : 0) + rank.get(i)!;
    for (const i of free(L, s).sort((a, b) => worth(a) - worth(b))) { path.push(i); if (go(send(L, s, i))) return true; path.pop(); }
    return false;
  };
  return go(start) ? path : null;
}

// ---- making levels --------------------------------------------------------------------------

/** Packs the park from the last bus to leave to the first, each with a clear way out past those already there. */
function pack(w: number, h: number, count: number, sizes: number[], random: () => number): Bus[] {
  const grid = new Uint8Array(w * h), lanes = new Uint8Array(w * h), buses: Bus[] = [];
  while (buses.length < count) {
    let best: Bus | null = null, top = -1;
    const len = sizes[Math.floor(random() * sizes.length)];
    for (const n of [len, ...[2, 3].filter((k) => k < len)]) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let dir = 0; dir < 4; dir++) {
        const ex = x + DX[dir] * (n - 1), ey = y + DY[dir] * (n - 1);
        if (ex < 0 || ey < 0 || ex >= w || ey >= h) continue;
        let ok = true, blocks = 0, beside = 0;
        for (let u = x, v = y, k = 0; ok && u >= 0 && v >= 0 && u < w && v < h; u += DX[dir], v += DY[dir], k++) {
          if (grid[v * w + u]) { ok = false; break; }
          if (k >= n) continue;
          blocks += lanes[v * w + u];
          for (let d = 0; d < 4; d++) { const a = u + DX[d], b = v + DY[d]; if (a >= 0 && b >= 0 && a < w && b < h && grid[b * w + a]) beside++; }
        }
        if (!ok) continue;
        // Near the middle first, then snug against the others and in somebody's way.
        const mid = Math.hypot((x + ex + 1) / 2 - w / 2, (y + ey + 1) / 2 - h / 2);
        const score = 20 + random() * 4 + Math.min(blocks, 4) * 0.9 + beside * 0.5 - mid * 1.3;
        if (score > top) { top = score; best = { x, y, len: n, dir, c: 0, hid: false }; }
      }
      if (best) break;
    }
    if (!best) break;
    const put: Bus = best;
    cells(put).forEach(([x, y]) => (grid[y * w + x] = 1));
    for (let x = put.x + DX[put.dir] * put.len, y = put.y + DY[put.dir] * put.len; x >= 0 && y >= 0 && x < w && y < h; x += DX[put.dir], y += DY[put.dir]) lanes[y * w + x]++;
    buses.push(put);
  }
  return buses;
}

/** Plays a finished game and writes down the passengers it needs. */
function line(L: Level, hold: number, chunk: number, random: () => number) {
  let s = { gone: [] as number[], left: 0 }, dock: { b: number; room: number }[] = [];
  const pick = <T>(a: T[]) => a[Math.floor(random() * a.length)];
  while (s.gone.length < L.buses.length || dock.length) {
    const open = L.locks.filter((k) => k <= s.left).length, f = free(L, { out: s.gone } as State);
    if (f.length && dock.length < Math.min(open, hold)) {
      const other = f.filter((i) => !dock.some((d) => L.buses[d.b].c === L.buses[i].c)), i = pick(other.length ? other : f);
      s.gone.push(i); dock.push({ b: i, room: seats(L.buses[i]) });
      if (dock.length < Math.min(open, hold) && random() < 0.75) continue;
    }
    // With every bay in use somebody has to leave before the next bus comes.
    do {
      const c = L.buses[pick(dock).b].c, d = dock.find((e) => L.buses[e.b].c === c)!, n = Math.min(d.room, Math.max(1, Math.round(chunk * (0.5 + random()))));
      for (let k = 0; k < n; k++) L.queue.push(c);
      if (!(d.room -= n)) { dock = dock.filter((e) => e !== d); s = { ...s, left: s.left + 1 }; break; }
    } while (dock.length);
  }
  L.order = s.gone;
}

/** How often someone who only looks at the front of the queue would win. */
function luck(L: Level, random: () => number, tries: number) {
  let n = 0;
  for (let t = 0; t < tries; t++) {
    let s = fresh(L);
    while (!won(L, s) && !lost(L, s)) { const f = free(L, s), m = f.filter((i) => L.buses[i].c === L.queue[s.q]), from = m.length ? m : f; s = send(L, s, from[Math.floor(random() * from.length)]); }
    if (won(L, s)) n++;
  }
  return n / tries;
}

const ORDER = [0, 4, 2, 1, 3, 6, 5];
export function plan(level: number) {
  const breather = level > 5 && level % 5 === 1, hard = level % 10 === 0 || level % 10 === 5, d = Math.max(1, breather ? level * 0.55 : level);
  const [w, h] = d < 2 ? [4, 4] : d < 4 ? [5, 5] : d < 9 ? [6, 5] : d < 16 ? [6, 6] : d < 28 ? [7, 6] : d < 45 ? [7, 7] : d < 70 ? [8, 7] : [8, 8];
  const count = d < 2 ? 4 : Math.min(28, Math.round(w * h / (d < 10 ? 3.4 : d < 40 ? 2.95 : 2.75)));
  const colours = d < 2 ? 2 : Math.min(7, 3 + Math.floor(d / 7));
  const locks = d < 12 ? [0, 0, 0, 0] : level % 4 === 2 ? [0, 0, 0, 3, 7] : level % 4 === 0 ? [0, 0, 0, 0, 6] : level % 7 === 3 && d > 40 ? [0, 0, 0, 4] : [0, 0, 0, 0];
  const hidden = d < 18 || level % 3 === 1 ? 0 : Math.min(0.45, 0.15 + d / 250);
  const want = d < 4 ? 1 : Math.max(hard ? 0.1 : 0.2, 0.95 - Math.sqrt(d) * 0.095 - (hard ? 0.12 : 0));
  return { w, h, count, colours, locks, hidden, want, sizes: d < 2 ? [2] : d < 5 ? [2, 2, 3] : d < 14 ? [2, 3, 3] : [2, 2, 3, 3, 4], hold: d < 4 ? 2 : 3 + (d > 14 ? 1 : 0), chunk: d < 4 ? 4 : d < 15 ? 4 : 3 };
}

export function make(level: number, random: () => number): Level {
  const p = plan(level);
  let best: Level | null = null, off = 9;
  for (let t = 0; t < 40; t++) {
    const L: Level = { w: p.w, h: p.h, buses: pack(p.w, p.h, p.count, p.sizes, random), queue: [], locks: p.locks, order: [] };
    const bag = L.buses.map((_, i) => ORDER[i % p.colours]);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    L.buses.forEach((b, i) => (b.c = bag[i]));
    line(L, p.hold, p.chunk, random);
    if (!solve(L, fresh(L), 0)) continue;
    const d = Math.abs(luck(L, random, 24) - p.want);
    if (d < off) { off = d; best = L; }
    if (d < 0.03) break;
  }
  if (!best) return make(level, random);
  const open = new Set(free(best, fresh(best)));
  best.buses.forEach((b, i) => (b.hid = !open.has(i) && random() < p.hidden));
  return best;
}
