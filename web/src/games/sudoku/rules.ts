// Sudoku without a screen: candidates, the techniques a person would use, and the generator.
// A grid is 81 digits, 0 for empty. A set of candidates is a 9-bit mask, bit 0 for digit 1.

export type Grid = number[];
const ALL = 511;
export const rowOf = (i: number) => Math.floor(i / 9), colOf = (i: number) => i % 9, boxOf = (i: number) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
/** 0-8 rows, 9-17 columns, 18-26 boxes. */
export const units: number[][] = Array.from({ length: 27 }, (_, u) => Array.from({ length: 81 }, (_, i) => i).filter((i) => (u < 9 ? rowOf(i) === u : u < 18 ? colOf(i) === u - 9 : boxOf(i) === u - 18)));
export const unitsOf: number[][] = Array.from({ length: 81 }, (_, i) => [rowOf(i), 9 + colOf(i), 18 + boxOf(i)]);
export const peers: number[][] = Array.from({ length: 81 }, (_, i) => [...new Set(unitsOf[i].flatMap((u) => units[u]))].filter((j) => j !== i));
const sees: boolean[][] = peers.map((p) => { const s = Array<boolean>(81).fill(false); for (const j of p) s[j] = true; return s; });
const count = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
export const digitsOf = (m: number) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => m & (1 << (d - 1)));
const unitName = (u: number) => (u < 9 ? "row" : u < 18 ? "column" : "box");

/** Cells that repeat a digit within a row, column or box. */
export const clashes = (g: Grid) => new Set(g.flatMap((d, i) => (d && peers[i].some((j) => g[j] === d) ? [i] : [])));
export const done = (g: Grid) => g.every((d) => d > 0) && !clashes(g).size;

export const candidates = (g: Grid) => g.map((d, i) => { if (d) return 0; let m = ALL; for (const j of peers[i]) if (g[j]) m &= ~(1 << (g[j] - 1)); return m; });

/** rank: 0 the last gap or an easy single, 1 other singles, 2 locked digits, pairs and triples, 3 fish, wings and chains. */
export interface Step { rank: number; text: string; cells: number[]; place?: [cell: number, digit: number]; cut?: [cell: number, mask: number][] }

const single = (rank: number, i: number, d: number, text: string, cells: number[]): Step => ({ rank, text, cells, place: [i, d] });

function pick<T>(list: T[], n: number, f: (x: T[]) => Step | null): Step | null {
  const go = (from: number, got: T[]): Step | null => {
    if (got.length === n) return f(got);
    for (let i = from; i <= list.length - (n - got.length); i++) { const r = go(i + 1, [...got, list[i]]); if (r) return r; }
    return null;
  };
  return go(0, []);
}
const strike = (m: number[], where: number[], mask: number) => where.filter((i) => m[i] & mask).map((i) => [i, mask] as [number, number]);

/** The easiest next step, or null if none of the known techniques helps. m is the candidates, already pruned. */
export function next(g: Grid, m: number[], most = 3): Step | null {
  for (const us of [units.slice(18), units.slice(0, 18)]) for (const u of us) {
    const gaps = u.filter((i) => !g[i]);
    if (gaps.length === 1 && count(m[gaps[0]]) === 1) { const d = digitsOf(m[gaps[0]])[0]; return single(0, gaps[0], d, `${d} fills the last gap in this ${unitName(units.indexOf(u))}.`, u); }
  }
  for (let k = 0; k < 27; k++) {
    const u = (k + 18) % 27;
    if (k === 9 && most < 1) return null;
    for (let d = 1; d <= 9; d++) { let at = -1, n = 0; for (const i of units[u]) if (m[i] & (1 << (d - 1))) { at = i; n++; } if (n === 1) return single(k < 9 ? 0 : 1, at, d, `This is the only place for ${d} in the ${unitName(u)}.`, units[u]); }
  }
  for (let i = 0; i < 81; i++) if (count(m[i]) === 1) {
    const d = digitsOf(m[i])[0], [r, c, b] = unitsOf[i].map((u) => new Set(units[u].map((j) => g[j]).filter(Boolean)).size), where = r >= c && r >= b ? "row" : c >= b ? "column" : "box";
    return single(1, i, d, `Only ${d} fits here: look at the ${where} first.`, peers[i].filter((j) => g[j]));
  }
  if (most < 2) return null;
  for (let a = 0; a < 27; a++) for (let d = 1; d <= 9; d++) {
    const bit = 1 << (d - 1), at = units[a].filter((i) => m[i] & bit);
    if (at.length < 2 || at.length > 3) continue;
    for (const b of unitsOf[at[0]]) if (b !== a && at.every((i) => unitsOf[i].includes(b))) { const cut = strike(m, units[b].filter((i) => !at.includes(i)), bit); if (cut.length) return { rank: 2, text: `The ${d} of one ${unitName(a)} must lie in this ${unitName(b)}`, cells: at, cut }; }
  }
  for (const n of [2, 3]) for (let u = 0; u < 27; u++) {
    const open = units[u].filter((i) => m[i]), name = n === 2 ? "Two" : "Three";
    if (open.length <= n) continue;
    const naked = pick(open.filter((i) => count(m[i]) <= n), n, (at) => { const all = at.reduce((x, i) => x | m[i], 0); if (count(all) !== n) return null; const cut = strike(m, open.filter((i) => !at.includes(i)), all); return cut.length ? { rank: 2, text: `${name} cells in a ${unitName(u)} share ${digitsOf(all).join(", ")}`, cells: at, cut } : null; });
    if (naked) return naked;
    const hidden = pick([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => open.some((i) => m[i] & (1 << (d - 1)))), n, (ds) => { const bits = ds.reduce((x, d) => x | (1 << (d - 1)), 0), at = open.filter((i) => m[i] & bits); if (at.length !== n) return null; const cut = strike(m, at, ALL & ~bits); return cut.length ? { rank: 2, text: `${ds.join(", ")} fit only ${n} cells of a ${unitName(u)}`, cells: at, cut } : null; });
    if (hidden) return hidden;
  }
  if (most < 3) return null;
  for (const n of [2, 3]) for (const [from, to] of [[0, 9], [9, 0]]) for (let d = 1; d <= 9; d++) {
    const bit = 1 << (d - 1), other = (i: number) => (to ? 9 + colOf(i) : rowOf(i));
    const lines = Array.from({ length: 9 }, (_, k) => units[from + k].filter((i) => m[i] & bit)).filter((x) => x.length >= 2 && x.length <= n);
    const fish = pick(lines, n, (ls) => { const at = ls.flat(), across = [...new Set(at.map(other))]; if (across.length !== n) return null; const cut = strike(m, across.flatMap((u) => units[u]).filter((i) => !at.includes(i)), bit); return cut.length ? { rank: 3, text: `The ${d}s line up in ${n} ${from ? "columns" : "rows"}`, cells: at, cut } : null; });
    if (fish) return fish;
  }
  const two = m.flatMap((x, i) => (count(x) === 2 ? [i] : []));
  for (const p of two) {
    const arms = two.filter((i) => sees[p][i] && count(m[i] & m[p]) === 1);
    const wing = pick(arms, 2, ([a, b]) => { const z = m[a] & m[b]; if (count(z) !== 1 || z & m[p] || (m[a] & m[p]) === (m[b] & m[p])) return null; const cut = strike(m, peers[a].filter((i) => sees[b][i] && i !== p), z); return cut.length ? { rank: 3, text: `Whichever way these three cells go, one of them is ${digitsOf(z)[0]}`, cells: [p, a, b], cut } : null; });
    if (wing) return wing;
  }
  // Colouring: follow the pairs of cells where a digit must be in one or the other.
  for (let d = 1; d <= 9; d++) {
    const bit = 1 << (d - 1), links = new Map<number, number[]>(), seen = new Set<number>();
    for (const u of units) { const at = u.filter((i) => m[i] & bit); if (at.length === 2) for (const [a, b] of [at, [at[1], at[0]]]) links.set(a, [...(links.get(a) ?? []), b]); }
    for (const s of links.keys()) {
      if (seen.has(s)) continue;
      const side = new Map([[s, 0]]), todo = [s];
      while (todo.length) { const a = todo.pop()!; seen.add(a); for (const b of links.get(a)!) if (!side.has(b)) { side.set(b, 1 - side.get(a)!); todo.push(b); } }
      const half = [0, 1].map((k) => [...side].filter((x) => x[1] === k).map((x) => x[0])), text = `The ${d}s here come in linked pairs`;
      for (const h of half) if (h.some((a) => h.some((b) => sees[a][b]))) return { rank: 3, text, cells: [...side.keys()], cut: strike(m, h, bit) };
      const cut = strike(m, m.map((_, i) => i).filter((i) => !side.has(i) && half[0].some((a) => sees[a][i]) && half[1].some((a) => sees[a][i])), bit);
      if (cut.length) return { rank: 3, text, cells: [...side.keys()], cut };
    }
  }
  return null;
}
export function put(g: Grid, m: number[], i: number, d: number) { g[i] = d; m[i] = 0; for (const j of peers[i]) m[j] &= ~(1 << (d - 1)); }

/** Solves as a person would. Null if the techniques up to `most` don't finish it; if they do, the solution is the only one. */
export function reason(start: Grid, most = 3): { grid: Grid; hardest: number; effort: number } | null {
  const g = [...start], m = candidates(g);
  let left = g.filter((d) => !d).length, hardest = 0, effort = 0;
  while (left) {
    const s = next(g, m, most);
    if (!s) return null;
    hardest = Math.max(hardest, s.rank); effort += [1, 2, 8, 25][s.rank];
    if (s.place) { put(g, m, ...s.place); left--; } else for (const [i, x] of s.cut!) m[i] &= ~x;
  }
  return { grid: g, hardest, effort };
}

/** The next digit to write and why, working through any eliminations on the way. */
export function explain(start: Grid): { cell: number; digit: number; text: string; cells: number[] } | null {
  const g = [...start], m = candidates(g);
  let why: Step | null = null;
  for (let n = 0; n < 200; n++) {
    const s = next(g, m);
    if (!s) return null;
    if (!s.place) { for (const [i, x] of s.cut!) m[i] &= ~x; why = !why || s.rank >= why.rank ? s : why; continue; }
    return { cell: s.place[0], digit: s.place[1], text: why ? `${why.text}, so ${s.place[1]} goes here.` : s.text, cells: why ? why.cells : s.cells };
  }
  return null;
}

/** Plain search with the fewest choices first: up to `limit` solutions. Used for the solution of a puzzle and to check there is only one. */
export function search(start: Grid, limit = 2, random?: () => number): Grid[] {
  const g = [...start], out: Grid[] = [], used = Array<number>(27).fill(0);
  for (let i = 0; i < 81; i++) if (g[i]) for (const u of unitsOf[i]) { if (used[u] & (1 << (g[i] - 1))) return []; used[u] |= 1 << (g[i] - 1); }
  const go = (): void => {
    let at = -1, best = 10, mask = 0;
    for (let i = 0; i < 81 && best > 1; i++) if (!g[i]) { const [a, b, c] = unitsOf[i], x = ALL & ~(used[a] | used[b] | used[c]), n = count(x); if (n < best) { best = n; at = i; mask = x; } }
    if (at < 0) { out.push([...g]); return; }
    const ds = digitsOf(mask);
    if (random) shuffle(ds, random);
    for (const d of ds) { g[at] = d; for (const u of unitsOf[at]) used[u] ^= 1 << (d - 1); go(); g[at] = 0; for (const u of unitsOf[at]) used[u] ^= 1 << (d - 1); if (out.length >= limit) return; }
  };
  go();
  return out;
}
export function shuffle<T>(x: T[], random: () => number) { for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }

/** Takes digits away in facing pairs while `ok` still holds, down to `clues`. */
export function dig(full: Grid, clues: number, ok: (g: Grid) => boolean, random: () => number): Grid {
  const g = [...full];
  let left = 81;
  for (const i of shuffle(Array.from({ length: 41 }, (_, i) => i), random)) {
    const pair = i === 40 ? [40] : [i, 80 - i];
    if (left - pair.length < clues) continue;
    const keep = pair.map((j) => g[j]);
    for (const j of pair) g[j] = 0;
    if (ok(g)) left -= pair.length; else pair.forEach((j, k) => (g[j] = keep[k]));
  }
  return g;
}

/** The same puzzle in another dress: digits renamed, rows and columns moved within their bands, sometimes turned over. */
export function disguise(g: Grid, random: () => number): Grid {
  const names = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random), lines = () => shuffle([0, 1, 2], random).flatMap((b) => shuffle([0, 1, 2], random).map((k) => b * 3 + k)), r = lines(), c = lines(), flip = random() < 0.5;
  return Array.from({ length: 81 }, (_, i) => { const a = r[rowOf(i)], b = c[colOf(i)], d = g[flip ? b * 9 + a : a * 9 + b]; return d && names[d - 1]; });
}

/** hard and expert come from data.ts, sorted from gentle to tough. */
export function make(variant: string, level: number, random: () => number, data: Record<string, string[]>): { given: Grid; answer: Grid } {
  const stock = data[variant];
  if (stock) {
    const n = level <= stock.length ? level - 1 : Math.floor(stock.length * (0.5 + random() / 2));
    const given = disguise([...stock[n]].map(Number), random);
    return { given, answer: search(given, 1)[0] };
  }
  const medium = variant === "medium", clues = medium ? Math.max(26, 36 - Math.floor(level / 5)) : Math.max(36, level === 1 ? 69 : 62 - level);
  for (let n = 0; ; n++) {
    const answer = search(Array(81).fill(0), 1, random)[0], given = dig(answer, clues, (g) => !!reason(g, medium ? 1 : 0), random);
    // A medium one should ask for more than an easy one does.
    if (!medium || n > 12 || reason(given)!.hardest) return { given, answer };
  }
}
