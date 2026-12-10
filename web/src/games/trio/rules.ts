// Tile Trio rules. A board is dealt backwards: first an order in which its tiles can be lifted, then pictures given out
// along that order so that the tray never fills. That order is kept and always wins.

/** x and y count half tiles; a tile is two wide and two tall. Higher z lies on top. */
export interface Tile { x: number; y: number; z: number; k: number; pile: boolean }
export interface Level { tiles: Tile[]; w: number; h: number; over: number[][]; order: number[]; kinds: number[] }
export interface State { tray: number[]; shelf: number[]; gone: number[] }

export const TRAY = 7;
export const fresh = (): State => ({ tray: [], shelf: [], gone: [] });
const off = (s: State) => new Set([...s.tray, ...s.shelf, ...s.gone]);
/** Tiles on the board with nothing on top of them, then those on the shelf. */
export function free(L: Level, s: State): number[] { const o = off(s); return [...L.tiles.flatMap((_, i) => (!o.has(i) && L.over[i].every((j) => o.has(j)) ? [i] : [])), ...s.shelf]; }
export const won = (L: Level, s: State) => s.gone.length === L.tiles.length;
export const lost = (s: State) => s.tray.length >= TRAY;

/** Takes a tile into the tray, beside its like. Three alike go, and are returned. */
export function take(L: Level, s: State, i: number): [State, number[]] {
  const k = L.tiles[i].k, tray = [...s.tray]; let at = tray.length; tray.forEach((t, j) => { if (L.tiles[t].k === k) at = j + 1; });
  tray.splice(at, 0, i);
  const same = tray.filter((t) => L.tiles[t].k === k), set = same.length === 3 ? same : [];
  return [{ tray: set.length ? tray.filter((t) => !set.includes(t)) : tray, shelf: s.shelf.filter((t) => t !== i), gone: [...s.gone, ...set] }, set];
}
/** Puts three tiles from the tray on the shelf: the loneliest ones, so that pairs stay together. */
export function rescue(L: Level, s: State): [State, number[]] {
  const many = (t: number) => s.tray.filter((o) => L.tiles[o].k === L.tiles[t].k).length, out = [...s.tray].sort((a, b) => many(a) - many(b)).slice(0, 3);
  return [{ ...s, tray: s.tray.filter((t) => !out.includes(t)), shelf: [...s.shelf, ...out] }, out];
}
/** The tiles a magnet would fetch to finish a set: for the fullest set in the tray, or a whole new one. Free tiles first. */
export function magnet(L: Level, s: State): number[] {
  const o = new Set([...s.tray, ...s.gone]), rest = L.tiles.flatMap((_, i) => (o.has(i) ? [] : [i])), open = new Set(free(L, s)), ks = [...new Set(s.tray.map((t) => L.tiles[t].k))], n = (k: number) => s.tray.filter((t) => L.tiles[t].k === k).length;
  const k = ks.sort((a, b) => n(b) - n(a))[0] ?? L.tiles[rest[0]]?.k; if (k === undefined) return [];
  return rest.filter((i) => L.tiles[i].k === k).sort((a, b) => +open.has(b) - +open.has(a) || L.tiles[b].z - L.tiles[a].z).slice(0, 3 - n(k));
}

const tally = (L: Level, list: number[]) => { const m = new Map<number, number[]>(); for (const i of list) { const k = L.tiles[i].k, a = m.get(k); if (a) a.push(i); else m.set(k, [i]); } return m; };
/** A set that can be finished now without filling the tray. */
function ready(L: Level, s: State, open: number[]): number[] | null {
  const f = tally(L, open), t = tally(L, s.tray); let best: number[] | null = null, most = -1;
  f.forEach((list, k) => { const have = t.get(k)?.length ?? 0, need = 3 - have; if (list.length >= need && s.tray.length + need - 1 < TRAY && have > most) { most = have; best = list.slice(0, need); } });
  return best;
}

/** Tiles to take to win from here, or null. */
export function solve(L: Level, start: State, ms = 90): number[] | null {
  const rank = new Map(L.order.map((t, i) => [t, i])), by = (a: number, b: number) => rank.get(a)! - rank.get(b)!;
  let s = start; const path: number[] = [];
  while (!won(L, s) && !lost(s)) { const o = new Set([...s.gone, ...s.tray]), i = L.order.find((t) => !o.has(t))!; path.push(i); [s] = take(L, s, i); }
  if (won(L, s)) return path;
  if (!ms) return null;
  path.length = 0; const seen = new Set<string>(), end = performance.now() + ms;
  const go = (s: State): boolean => {
    if (won(L, s)) return true; if (lost(s) || performance.now() > end) return false;
    const key = [...s.gone, ...s.tray].sort((a, b) => a - b).join(); if (seen.has(key)) return false; seen.add(key);
    const open = free(L, s), set = ready(L, s, open), from = path.length;
    if (set) { let n = s; for (const i of set) { path.push(i); [n] = take(L, n, i); } if (go(n)) return true; path.length = from; return false; }
    const t = tally(L, s.tray), f = tally(L, open), worth = (i: number) => (t.get(L.tiles[i].k)?.length ?? 0) * 2 + f.get(L.tiles[i].k)!.length;
    const tried = new Set<string>();
    for (const i of open.sort((a, b) => worth(b) - worth(a) || by(a, b))) { const under = `${L.tiles[i].k},${L.over.findIndex((o) => o.includes(i))}`; if (tried.has(under)) continue; tried.add(under); path.push(i); if (go(take(L, s, i)[0])) return true; path.length = from; }
    return false;
  };
  return go(start) ? path : null;
}

// ---- making boards --------------------------------------------------------------------------

type Shape = (u: number, v: number) => boolean;
/** Outlines for a layer. u and v run from -1 to 1 across it. */
const shapes: Shape[] = [
  () => true,
  (u, v) => Math.abs(u) + Math.abs(v) < 1.25,
  (u, v) => u * u + v * v < 1.15,
  (u, v) => Math.abs(u) > 0.5 || Math.abs(v) > 0.5,
  (u, v) => Math.abs(u) < 0.42 || Math.abs(v) < 0.36,
  (u, v) => Math.abs(Math.abs(u) - Math.abs(v)) < 0.42,
  (u, v) => (Math.abs(u) - 0.45) ** 2 + (v + 0.4) ** 2 < 0.36 || (v > -0.4 && Math.abs(u) + (v + 0.4) * 0.72 < 1.08),
  (u) => Math.abs(u) > 0.62 || Math.abs(u) < 0.22,
  (_, v) => Math.abs(v) > 0.62 || Math.abs(v) < 0.22,
  (u, v) => v > Math.abs(u) * 1.5 - 1.05,
  (u, v) => Math.abs(u) < 0.35 + Math.abs(v) * 0.75,
  (u, v) => (Math.round((u + 1) * 3) + Math.round((v + 1) * 3)) % 2 === 0,
];

/** Layers of mirrored outlines, half a tile out of step, with a fanned pile or two below. */
function shape(cols: number, rows: number, layers: number, count: number, piles: number, random: () => number): { out: Omit<Tile, "k">[]; cut: number } {
  const out: Omit<Tile, "k">[] = [], W = cols * 2, H = rows * 2, pick = () => shapes[Math.floor(random() * shapes.length)], room = count - piles * 5;
  let last: Shape | null = null;
  for (let z = 0; z < layers; z++) {
    const inset = Math.floor(z / 2) + (z % 2 ? 0.5 : 0), w = cols - (z % 2 ? 1 : 0) - (random() < 0.4 ? Math.min(2, Math.floor(z / 2) * 2) : 0), h = rows - (z % 2 ? 1 : 0) - (random() < 0.5 ? Math.min(2, Math.floor(inset) * 2) : 0);
    if (w < 2 || h < 2) break;
    let f = z ? pick() : random() < 0.5 ? shapes[0] : pick(); if (f === last && z) f = pick(); last = f;
    const holes = new Set<string>(); for (let y = 0; y < h; y++) for (let x = 0; x < Math.ceil(w / 2); x++) if (random() < 0.07) holes.add(`${x},${y}`);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = w > 1 ? (x / (w - 1)) * 2 - 1 : 0, v = h > 1 ? (y / (h - 1)) * 2 - 1 : 0; if (!f(u, v) || holes.has(`${Math.min(x, w - 1 - x)},${y}`)) continue;
      out.push({ x: W / 2 - w + x * 2, y: H / 2 - h + y * 2, z, pile: false });
    }
  }
  // Too many: take mirrored pairs off the edges of the fullest layers. Any odd ones are made up in the piles.
  const cut = Math.abs(out.length - room), far = new Map(out.map((t) => [t, Math.hypot(t.x + 1 - W / 2, t.y + 1 - H / 2) + (random() < 0.15 ? 3 : 0)]));
  while (out.length > room) {
    const n = Array(layers).fill(0); out.forEach((t) => n[t.z]++); const z = n.indexOf(Math.max(...n)), t = out.filter((o) => o.z === z).reduce((a, o) => (far.get(o)! > far.get(a)! ? o : a));
    for (const o of out.filter((o) => o.z === z && o.y === t.y && (o.x === t.x || o.x === W - 2 - t.x))) out.splice(out.indexOf(o), 1);
  }
  return { out, cut };
}

function covers(tiles: Omit<Tile, "k">[]): number[][] { return tiles.map((a) => tiles.flatMap((b, j) => (b.z > a.z && a.pile === b.pile && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2 ? [j] : []))); }

export function plan(level: number) {
  const ease = level > 5 && level % 5 === 1, hard = level % 10 === 0 || level % 10 === 5, d = Math.max(1, ease ? level * 0.55 : level);
  if (level === 1) return { count: 12, kinds: 3, cols: 3, rows: 3, layers: 2, piles: 0, hold: 3, want: 1 };
  const count = 3 * Math.round(Math.min(108, 15 + Math.sqrt(d) * 8.5) / 3);
  return { count, kinds: Math.min(26, Math.round(3 + Math.sqrt(d) * 1.75 + (hard ? 1 : 0))), cols: d < 4 ? 4 : d < 9 ? 5 : d < 30 ? 6 : 7, rows: d < 4 ? 4 : d < 9 ? 5 : d < 18 ? 6 : 7, layers: d < 4 ? 2 : d < 12 ? 3 : d < 35 ? 4 : 5, piles: d < 5 ? 0 : 2, hold: d < 5 ? 4 : d < 20 ? 5 : 6, want: d < 5 ? 1 : Math.max(hard ? 0.12 : 0.28, 1 - Math.sqrt(d) * 0.1 - (hard ? 0.15 : 0)) };
}

/** How often someone who finishes what they can see, and otherwise guesses, would win. */
function luck(L: Level, tries: number, random: () => number) {
  let n = 0;
  for (let t = 0; t < tries; t++) {
    let s = fresh();
    while (!won(L, s) && !lost(s)) {
      const open = free(L, s), set = ready(L, s, open); if (set) { for (const i of set) [s] = take(L, s, i); continue; }
      const held = new Set(s.tray.map((i) => L.tiles[i].k)), m = open.filter((i) => held.has(L.tiles[i].k)), f = tally(L, open), two = open.filter((i) => f.get(L.tiles[i].k)!.length > 1), from = s.tray.length < 5 && two.length ? two : m.length ? m : open;
      [s] = take(L, s, from[Math.floor(random() * from.length)]);
    }
    if (won(L, s)) n++;
  }
  return n / tries;
}

export function make(level: number, total: number, random: () => number): Level {
  const p = plan(level), any = <T>(a: T[]) => a[Math.floor(random() * a.length)];
  // New pictures come in as the levels go by; after that each board has its own mix.
  const known = Math.min(total, p.kinds + 1 + Math.floor(level / 3)), bag = Array.from({ length: known }, (_, i) => i); if (level > 1) for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  const kinds = bag.slice(0, p.kinds);
  let best: Level | null = null, gap = 9;
  for (let t = 0; t < 6; t++) {
    let base: Omit<Tile, "k">[] = [], cut = 999;
    if (level === 1) base = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ x: (i % 3) * 2, y: Math.floor(i / 3) * 2, z: 0, pile: false })).concat([[1, 1], [3, 1], [2, 3]].map(([x, y]) => ({ x, y, z: 1, pile: false })));
    else for (let k = 0; k < 24; k++) { const b = shape(p.cols, p.rows, p.layers, p.count, p.piles, random); if (b.cut < cut) { cut = b.cut; base = b.out; } }
    // Two fanned piles under the board take up the rest. Each tile there shows only an edge until it is on top.
    const W = p.cols * 2; let h = p.rows * 2;
    if (p.piles) { let rest = Math.max(6, p.count - base.length); rest += (3 - ((base.length + rest) % 3)) % 3; const a = Math.ceil(rest / 2); for (const [n, s] of [[a, 1], [rest - a, -1]]) for (let i = 0; i < n; i++) { const step = Math.min(0.5, (W / 2 - 2.2) / Math.max(1, n - 1)); base.push({ x: s > 0 ? i * step : W - 2 - i * step, y: h + 0.5, z: i, pile: true }); } h += 2.5; }
    else while (base.length % 3) base.splice(base.length - 1, 1);
    const tiles: Tile[] = base.map((b) => ({ ...b, k: -1 })), over = covers(tiles), gone = new Set<number>(), order: number[] = [];
    while (order.length < tiles.length) { const f = tiles.flatMap((_, i) => (!gone.has(i) && over[i].every((j) => gone.has(j)) ? [i] : [])), i = any(f); gone.add(i); order.push(i); }
    // Along that order, start sets and finish them while never holding more than `hold`.
    const deck: number[] = []; let open: { k: number; n: number }[] = [], held = 0, left = tiles.length;
    for (const i of order) {
      // There must always be room left to finish the fullest set.
      const safe = (held: number, n: number) => held + 2 - n <= p.hold, most = Math.max(0, ...open.map((o) => o.n)), owed = open.reduce((a, o) => a + 3 - o.n, 0);
      if (!open.length || (left >= owed + 3 && open.length < kinds.length && safe(held + 1, Math.max(1, most)) && random() < 0.6)) {
        if (!deck.length) deck.push(...kinds);
        const idle = (k: number) => !open.some((o) => o.k === k), pool = deck.filter(idle), k = any(pool.length ? pool : kinds.filter(idle)), at = deck.indexOf(k); if (at >= 0) deck.splice(at, 1);
        open.push({ k, n: 1 }); tiles[i].k = k; held++;
      } else {
        const fine = open.filter((o) => o.n === 2 || safe(held + 1, Math.max(most, o.n + 1))), o = any(fine); tiles[i].k = o.k; held++;
        if (++o.n === 3) { open = open.filter((q) => q !== o); held -= 3; }
      }
      left--;
    }
    const L: Level = { tiles, w: W, h, over, order, kinds }; if (!solve(L, fresh(), 0)) continue;
    const g = Math.abs(luck(L, 8, random) - p.want); if (g < gap) { gap = g; best = L; } if (g < 0.1) break;
  }
  return best ?? make(level, total, random);
}
