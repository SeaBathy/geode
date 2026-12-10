// Block Fit rules: pure data, no drawing.

export const N = 8;
/** Every piece, as rows of a picture, with how often it turns up. */
const pictures: [string, number][] = [
  ["#", 0.8], ["##", 1.6], ["#/#", 1.6], ["###", 2.4], ["#/#/#", 2.4], ["####", 2], ["#/#/#/#", 2], ["#####", 1.2], ["#/#/#/#/#", 1.2],
  ["##/##", 3.4], ["###/###", 1.7], ["##/##/##", 1.7], ["###/###/###", 1.5],
  ["##/#.", 0.9], ["##/.#", 0.9], ["#./##", 0.9], [".#/##", 0.9],
  ["#./#./##", 0.6], [".#/.#/##", 0.6], ["##/#./#.", 0.6], ["##/.#/.#", 0.6], ["###/#..", 0.6], ["###/..#", 0.6], ["#../###", 0.6], ["..#/###", 0.6],
  ["#../#../###", 0.5], ["..#/..#/###", 0.5], ["###/#../#..", 0.5], ["###/..#/..#", 0.5],
  ["###/.#.", 0.6], [".#./###", 0.6], ["#./##/#.", 0.6], [".#/##/.#", 0.6],
  ["##./.##", 0.45], [".##/##.", 0.45], ["#./##/.#", 0.45], [".#/##/#.", 0.45],
];
export interface Shape { w: number; h: number; cells: [number, number][]; /** Board cells covered, for each place it can go. */ spots: number[][] }
export const shapes: Shape[] = pictures.map(([p]) => {
  const rows = p.split("/"), h = rows.length, w = rows[0].length, cells: [number, number][] = [];
  rows.forEach((r, y) => [...r].forEach((q, x) => { if (q === "#") cells.push([x, y]); }));
  const spots: number[][] = [];
  for (let y = 0; y + h <= N; y++) for (let x = 0; x + w <= N; x++) spots.push(cells.map(([u, v]) => (y + v) * N + x + u));
  return { w, h, cells, spots };
});
const total = pictures.reduce((n, p) => n + p[1], 0);

export interface Held { k: number; c: number }
/** g holds a gem colour or -1 for each cell. */
export interface State { /** Adventure only: cells still holding a crystal. */ x?: number[]; /** Which of those are iced over: the first line through one only breaks the ice. */ ice?: number[]; g: number[]; hand: (Held | null)[]; seed: number; score: number; streak: number; miss: number; lines: number }

export const fits = (g: number[], spot: number[]) => spot.every((i) => g[i] < 0);
export const spotAt = (k: number, x: number, y: number) => { const s = shapes[k]; return x < 0 || y < 0 || x + s.w > N || y + s.h > N ? null : s.spots[y * (N - s.w + 1) + x]; };
export const anywhere = (g: number[], k: number) => shapes[k].spots.some((s) => fits(g, s));
export const stuck = (s: State) => !s.hand.some((p) => p && anywhere(s.g, p.k));

/** Full rows 0-7 and columns 8-15. */
export function full(g: number[]) {
  const out: number[] = [];
  for (let a = 0; a < N; a++) { let r = true, c = true; for (let b = 0; b < N; b++) { if (g[a * N + b] < 0) r = false; if (g[b * N + a] < 0) c = false; } if (r) out.push(a); if (c) out.push(a + N); }
  return out;
}
export const lineCells = (l: number) => Array.from({ length: N }, (_, b) => (l < N ? l * N + b : b * N + l - N));
function put(g: number[], spot: number[], ice: number[], c = 0): [number[], number[], number[]] {
  const n = [...g]; for (const i of spot) n[i] = c;
  const l = full(n), hit = new Set(l.flatMap(lineCells)); for (const i of hit) if (!ice.includes(i)) n[i] = -1;
  return [n, l, hit.size && ice.length ? ice.filter((i) => !hit.has(i)) : ice];
}

function next(s: { seed: number }) { s.seed = (s.seed + 0x9e3779b9) | 0; let t = s.seed ^ (s.seed >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }

/** True if all the pieces can be placed in some order. Gives up, and says no, after enough tries to be sure it is at least awkward. */
export function possible(g: number[], list: number[], budget = { n: 30000 }, ice: number[] = []): boolean {
  if (!list.length) return true;
  const tried = new Set<number>();
  for (let a = 0; a < list.length; a++) {
    if (tried.has(list[a])) continue; tried.add(list[a]);
    const rest = list.filter((_, i) => i !== a);
    for (const spot of shapes[list[a]].spots) { if (--budget.n < 0) return false; if (!fits(g, spot)) continue; const [n, , cold] = put(g, spot, ice); if (possible(n, rest, budget, cold)) return true; }
  }
  return false;
}

/** Higher is tidier: few blocks, few edges, no pits, and room for the awkward big pieces. */
const big = ["###/###/###", "#####", "#/#/#/#/#"].map((p) => shapes[pictures.findIndex((q) => q[0] === p)]);
function tidy(g: number[]) {
  let v = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, on = g[i] >= 0;
    if (on) v -= 1.1;
    if (x < N - 1 && on !== g[i + 1] >= 0) v -= 0.8;
    if (y < N - 1 && on !== g[i + N] >= 0) v -= 0.8;
    if (!on) { const shut = (x === 0 || g[i - 1] >= 0 ? 1 : 0) + (x === N - 1 || g[i + 1] >= 0 ? 1 : 0) + (y === 0 || g[i - N] >= 0 ? 1 : 0) + (y === N - 1 || g[i + N] >= 0 ? 1 : 0); if (shut === 4) v -= 4; else if (shut === 3) v -= 1.6; }
  }
  for (const s of big) { let n = 0; for (const p of s.spots) if (fits(g, p) && ++n >= 5) break; v += n ? 3 + n * 0.5 : -7; }
  return v;
}

export interface Step { slot: number; spot: number[] }
/** The best way found to place everything in hand. */
export function plan(g: number[], hand: (Held | null)[], x: number[] = [], ice: number[] = []): { steps: Step[]; value: number } | null {
  let pool: { g: number[]; ice: number[]; left: number[]; steps: Step[]; bonus: number; value: number }[] = [{ g, ice, left: hand.flatMap((p, i) => (p ? [i] : [])), steps: [], bonus: 0, value: 0 }], best: typeof pool[0] | null = null;
  while (pool.length && pool[0].left.length) {
    const grown: typeof pool = [], seen = new Set<string>();
    for (const q of pool) for (const slot of q.left) for (const spot of shapes[hand[slot]!.k].spots) {
      if (!fits(q.g, spot)) continue;
      const [n, { length: lines }, cold] = put(q.g, spot, q.ice), left = q.left.filter((x) => x !== slot), key = left.join() + n.map((x) => (x < 0 ? 0 : 1)).join("") + cold.length;
      if (seen.has(key)) continue; seen.add(key);
      const bonus = q.bonus + lines * lines * 1.5;
      // In an adventure a crystal freed is worth more than a tidy board, and a nearly full line through one is worth finishing.
      const value = tidy(n) + bonus + (ice.length - cold.length) * 5 + (x.length ? x.reduce((t, i) => { if (n[i] < 0) return t + 9; const y = Math.floor(i / N), u = i % N; let a = 0, b = 0; for (let k = 0; k < N; k++) { if (n[y * N + k] >= 0) a++; if (n[k * N + u] >= 0) b++; } return t + Math.max(a, b) ** 2 * 0.05; }, 0) : 0);
      grown.push({ g: n, ice: cold, left, steps: [...q.steps, { slot, spot }], bonus, value });
    }
    if (!grown.length) return best && { steps: best.steps, value: best.value - 50 };
    grown.sort((a, b) => b.value - a.value); pool = grown.slice(0, 14); best = pool[0];
  }
  return best && { steps: best.steps, value: best.value };
}

/** Three pieces that can always all be placed. On a crowded board, kinder ones are more likely. */
export function deal(s: State) {
  const crowd = s.g.filter((c) => c >= 0).length / 64, one = () => { let r = next(s) * total; return Math.max(0, pictures.findIndex((p) => (r -= p[1]) < 0)); };
  const kind = next(s) < 0.25 + crowd * 1.1 ? 4 : 1;
  let pick: number[] | null = null, top = -Infinity;
  for (let t = 0, good = 0; t < 40 && good < kind; t++) {
    const k = [one(), one(), one()];
    if (!possible(s.g, k, { n: 9000 }, s.ice)) continue;
    good++;
    const v = kind > 1 ? (plan(s.g, k.map((x) => ({ k: x, c: 0 })), [], s.ice)?.value ?? -99) : 0;
    if (v > top) { top = v; pick = k; }
  }
  // Every row has a gap once full ones are cleared, so three single blocks always fit.
  pick ??= [0, 0, 0];
  const c = Math.floor(next(s) * 7);
  s.hand = pick.map((k, i) => ({ k, c: (c + i * 2 + Math.floor(next(s) * 2)) % 7 }));
}
export function begin(random: () => number): State { const s: State = { g: Array(N * N).fill(-1), hand: [], seed: Math.floor(random() * 2 ** 32) | 0, score: 0, streak: 0, miss: 0, lines: 0 }; deal(s); return s; }

/** An adventure level: a mirrored pattern with crystals locked in it. Free them all by clearing their rows or columns. */
export function quest(n: number, random: () => number): State {
  const g: number[] = Array(N * N).fill(-1), e = n > 20 && n % 5 === 1 ? Math.floor(n * 0.55) : n, want = Math.min(32, 10 + Math.floor(e / 3) * 2), colours = [0, 1, 2, 3, 4, 5, 6].map((c) => ({ c, k: random() })).sort((a, b) => a.k - b.k).slice(0, 2 + (n % 2)).map((q) => q.c);
  const bias = Math.floor(random() * 3), spots = Array.from({ length: N * (N / 2) }, (_, k) => { const x = k % (N / 2), y = Math.floor(k / (N / 2)), u = 3.5 - x, v = Math.abs(y - 3.5); return { x, y, s: (bias === 0 ? u + v : bias === 1 ? Math.abs(u - v) * 1.5 : Math.max(u, v)) + random() * 1.6 }; }).sort((a, b) => a.s - b.s);
  const row = Array(N).fill(0), col = Array(N).fill(0), put: number[] = [];
  for (const { x, y } of spots) {
    if (put.length >= want) break;
    if (row[y] > 4 || col[x] > 5) continue; // never a line that is nearly done already
    const c = colours[y % colours.length], a = y * N + x, b = y * N + N - 1 - x;
    g[a] = g[b] = c; put.push(a, b); row[y] += 2; col[x]++; col[N - 1 - x]++;
  }
  const pairs = Math.min(put.length / 2, 1 + Math.ceil(e / 5), e < 100 ? 7 : 9), x: number[] = [];
  for (let k = 0; k < pairs; k++) { const i = Math.floor((k * put.length) / 2 / pairs) * 2; x.push(put[i], put[i + 1]); }
  // From level 30 ice, one mirrored pair more every fifteen levels.
  const ice = e < 30 ? [] : x.slice(0, 2 * Math.min(pairs, 1 + Math.floor((e - 30) / 15)));
  const s: State = { x, ...(ice.length && { ice }), g, hand: [], seed: Math.floor(random() * 2 ** 32) | 0, score: 0, streak: 0, miss: 0, lines: 0 };
  deal(s); return s;
}

/** Places a piece. Returns the new state, the lines cleared and the points won. */
export function place(s: State, slot: number, spot: number[]): { s: State; lines: number[]; won: number; clean: boolean } {
  const p = s.hand[slot]!, [g, lines, ice] = put(s.g, spot, s.ice ?? [], p.c), n: State = { ...s, ...(s.ice && { ice }), g, hand: s.hand.map((h, i) => (i === slot ? null : h)) };
  if (n.x) n.x = n.x.filter((i) => g[i] >= 0);
  // A streak survives two pieces without a line, so there is time to set the next one up.
  if (lines.length) { n.streak++; n.miss = 0; } else if (++n.miss > 2) n.streak = 0;
  const clean = lines.length > 0 && g.every((c) => c < 0), won = spot.length + lines.length * (lines.length + 1) * 5 * Math.max(1, n.streak) + (clean ? 200 : 0);
  n.score += won; n.lines += lines.length;
  if (n.hand.every((h) => !h)) deal(n);
  return { s: n, lines, won, clean };
}
