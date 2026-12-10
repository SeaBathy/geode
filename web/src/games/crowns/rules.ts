// Crowns without a screen: one crown in every row, column and region, none touching.
// A board is n x n region numbers in reading order. An answer is the column of the crown in each row.

export interface Board { n: number; region: number[] }

const boards = new Map<string, ReturnType<typeof shape>>();
function shape({ n, region }: Board) {
  const all = Array.from({ length: n * n }, (_, i) => i), row = (i: number) => Math.floor(i / n), col = (i: number) => i % n;
  /** Rows, then columns, then regions. */
  const units = [...all.slice(0, n).map((k) => all.filter((i) => row(i) === k)), ...all.slice(0, n).map((k) => all.filter((i) => col(i) === k)), ...all.slice(0, n).map((k) => all.filter((i) => region[i] === k))];
  const rules = all.map((i) => all.map((j) => i !== j && (row(i) === row(j) || col(i) === col(j) || region[i] === region[j] || (Math.abs(row(i) - row(j)) <= 1 && Math.abs(col(i) - col(j)) <= 1))));
  return { units, rules };
}
/** Units of a board, and for each pair of cells whether crowns on both would break a rule. */
export function facts(b: Board) { const k = b.region.join(); let f = boards.get(k); if (!f) { if (boards.size > 8) boards.clear(); boards.set(k, (f = shape(b))); } return f; }

/** Up to `limit` answers, by plain search row by row. */
export function answers({ n, region }: Board, limit = 2): number[][] {
  const out: number[][] = [], at: number[] = [];
  const go = (r: number, cols: number, regions: number) => {
    if (r === n) { out.push([...at]); return; }
    for (let c = 0; c < n && out.length < limit; c++) {
      const g = 1 << region[r * n + c];
      if (cols & (1 << c) || regions & g || (r && Math.abs(at[r - 1] - c) < 2)) continue;
      at[r] = c; go(r + 1, cols | (1 << c), regions | g);
    }
    at.length = r;
  };
  go(0, 0, 0);
  return out;
}

/** rank: 0 a single open cell, 1 a crown that would starve a line or region, 2 two, 3 three or four regions sharing as many lines. */
export interface Step { rank: number; text: string; cells: number[]; place?: number; cut?: number[] }
const kind = (u: number, n: number) => (u < n ? "row" : u < 2 * n ? "column" : "region");

/** The easiest next step. `open` is the cells where a crown could still go; `has` the crowns so far. */
export function next(b: Board, open: boolean[], has: Set<number>): Step | null {
  const { n } = b, { units, rules } = facts(b), order = [...units.keys()].map((k) => (k + 2 * n) % (3 * n));
  const free = units.map((u) => (u.some((i) => has.has(i)) ? [] : u.filter((i) => open[i])));
  for (const u of order) if (free[u].length === 1) return { rank: 0, text: `This ${kind(u, n)} has only one cell left for its crown.`, cells: units[u], place: free[u][0] };
  for (const u of [...order].sort((x, y) => free[x].length - free[y].length)) if (free[u].length) {
    const cut = open.flatMap((o, i) => (o && !free[u].includes(i) && free[u].every((j) => rules[i][j]) ? [i] : []));
    if (cut.length) return { rank: 1, text: `A crown on a ringed cell would leave this ${kind(u, n)} with no room.`, cells: free[u], cut };
  }
  for (let k = 2; k <= Math.min(4, n - 2); k++) for (const line of [0, n]) for (const turn of [false, true]) {
    // k regions that fit into k lines own them, and the other way about.
    const from = turn ? line : 2 * n, across = (i: number) => (turn ? b.region[i] : line ? i % n : Math.floor(i / n));
    const list = Array.from({ length: n }, (_, x) => from + x).filter((u) => free[u].length).map((u) => [u, free[u].reduce((m, i) => m | (1 << across(i)), 0)] as const).filter(([, m]) => bits(m) <= k);
    const go = (s: number, got: number[], mask: number): Step | null => {
      if (bits(mask) > k) return null;
      if (got.length === k) {
        const inside = new Set(got.flatMap((u) => free[u])), cut = open.flatMap((o, i) => (o && mask & (1 << across(i)) && !inside.has(i) ? [i] : []));
        const a = turn ? (line ? "columns" : "rows") : "regions", z = turn ? "regions" : line ? "columns" : "rows";
        return cut.length ? { rank: k === 2 ? 2 : 3, text: `These ${k} ${a} need all the crowns of ${k} ${z}, so the ringed cells stay empty.`, cells: [...inside], cut } : null;
      }
      for (let x = s; x < list.length; x++) { const r = go(x + 1, [...got, list[x][0]], mask | list[x][1]); if (r) return r; }
      return null;
    };
    const r = go(0, [], 0);
    if (r) return r;
  }
  return null;
}
const bits = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };

export function place(b: Board, open: boolean[], has: Set<number>, i: number) { const { rules } = facts(b); has.add(i); for (let j = 0; j < open.length; j++) if (j === i || rules[i][j]) open[j] = false; }
/** Solves by the steps above alone. Finishing proves the answer is the only one. */
export function reason(b: Board): { effort: number; hardest: number } | null {
  const open = b.region.map(() => true), has = new Set<number>();
  let effort = 0, hardest = 0;
  while (has.size < b.n) { const s = next(b, open, has); if (!s) return null; effort += [1, 3, 8, 16][s.rank]; hardest = Math.max(hardest, s.rank); if (s.place !== undefined) place(b, open, has, s.place); else for (const i of s.cut!) open[i] = false; }
  return { effort, hardest };
}

export function shuffle<T>(x: T[], random: () => number) { for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
/** Cells each with a crown somewhere, numbered from 0 in the order they are met. */
export const parse = (s: string): Board => ({ n: Math.sqrt(s.length), region: [...s].map(Number) });

const SIZES = [[6, 5], [20, 6], [45, 7], [90, 8], [160, 9], [Infinity, 10]];
export const sizeOf = (level: number) => SIZES.find(([to]) => level <= to)![1];
/** Level to board: the stock in order, turned or mirrored; after the last one, the largest boards, with an easier one every fifth level. */
export function make(level: number, random: () => number, stock: string[]): Board {
  const b = parse(stock[level <= stock.length ? level - 1 : Math.floor(stock.length * (level % 5 === 1 ? 0.4 + random() * 0.2 : 0.75 + random() * 0.25))]), { n } = b, turn = Math.floor(random() * 8);
  const region = b.region.map((_, i) => { let r = Math.floor(i / n), c = i % n; if (turn & 1) r = n - 1 - r; if (turn & 2) c = n - 1 - c; return b.region[turn & 4 ? c * n + r : r * n + c]; });
  return { n, region };
}
