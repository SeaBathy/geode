// Gem Mine without drawing: what lies in the rock, what digging does, and what things cost.

export const COLS = 7, CHUNK = 12, LAYER = 50;

/** What a cell holds. Gems are 10 to 17, fossils 20 to 23. */
export const ROCK = 0, CAVE = 1, BOULDER = 2, SPARK = 3, KEG = 4, CHEST = 5, PAL = 6, GEM = 10, FOSSIL = 20;
export const isGem = (k: number) => k >= GEM && k < GEM + 8;
export const isFossil = (k: number) => k >= FOSSIL && k < FOSSIL + 4;
export const hollow = (k: number) => k === CAVE || k === PAL;
export const FOSSILS = ["Shell", "Fern", "Fish", "Old bone"];
export const LAYERS = ["Topsoil", "Red clay", "Sandstone", "Limestone", "Blue ice", "Crystal halls", "Ember rock", "Star stone"];

export const PICK = 0, DRILL = 1, BLAST = 2, LAMP = 3, MOLE = 4;
export const TOOLS = ["Pick", "Drill", "Bombs", "Lamp", "Mole"];
export const MOST = [999, 16, 999, 6, 999];
const RICH = 1.032, STEP = 1.25;

/** cells holds what is left, 1 to 0, of each cell that has been touched and is still in sight. 0 is dug out. */
export interface State {
  seed: number; /** Deepest metre of any earlier mine. */ base: number; from: number; ore: number; dug: number; lv: number[]; deep: number; cells: Record<string, number>;
  bombs: number; spark: number; fossils: number[]; pals: number; broken: number;
}

export const at = (row: number, col: number) => row * COLS + col;
export const rowOf = (i: number) => Math.floor(i / COLS);
export const rock = (d: number) => 6 * RICH ** d * Math.min(1, 0.45 + d / 45);
export const worth = (d: number) => RICH ** d;
/** Each earlier fifty metres makes every later mine half as rich again. */
export const bonus = (s: { base: number }) => 1 + Math.floor(s.base / 10) * 0.1;
export const startAt = (best: number) => Math.floor((best * 0.4) / 10) * 10;
export const boost = (s: State) => bonus(s) * (1 + s.fossils.reduce((a, b) => a + b, 0) * 0.02);
export const power = (s: State) => 1.6 * STEP ** s.lv[PICK];
/** How much of a hit goes on into the rock below. */
export const below = (s: State) => Math.min(1, s.lv[DRILL] * 0.07);
/** Hits a second while a finger is held down. */
export const rate = (s: State) => 4 + s.lv[DRILL] * 0.35;
export const blast = (s: State) => 9 * STEP ** s.lv[BLAST];
export const reach = (s: State) => (s.lv[BLAST] >= 12 ? 2.3 : s.lv[BLAST] >= 4 ? 1.5 : 1.2);
export const sight = (s: State) => 2 + s.lv[LAMP];
/** Damage of each stroke of the mole, about one a second. */
export const mole = (s: State) => (s.lv[MOLE] ? 1.9 * STEP ** s.lv[MOLE] : 0);
export const cost = (s: State, t: number) => {
  const l = s.lv[t];
  if (l >= MOST[t]) return Infinity;
  return Math.round(t === PICK ? 16 * 1.3 ** l : t === DRILL ? 90 * 2.5 ** l : t === BLAST ? 70 * 1.31 ** l : t === LAMP ? 120 * 6 ** l : 160 * 1.31 ** l);
};
export const EVERY = 45; // blocks for one more bomb

const mixed = (a: number, b: number) => { let h = (Math.imul(a ^ 0x9e3779b9, 0x21f0aaad) ^ Math.imul(b + 0x3c6ef372, 0x735a2d97)) | 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h | 0; };
export const roll = (seed: number) => { let h = seed; return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }; };

const chunks = new Map<string, Uint8Array>();
/** Twelve metres of rock at a time, always the same for the same mine. */
function chunk(seed: number, n: number) {
  const key = `${seed}:${n}`; let g = chunks.get(key);
  if (g) return g;
  const r = roll(mixed(seed, n)), d = n * CHUNK, any = (k: number) => Math.floor(r() * k), cell = () => any(CHUNK) * COLS + any(COLS), next = (i: number) => { const x = i % COLS, y = Math.floor(i / COLS), o = [y > 0 ? i - COLS : -1, y < CHUNK - 1 ? i + COLS : -1, x > 0 ? i - 1 : -1, x < COLS - 1 ? i + 1 : -1].filter((q) => q >= 0); return o[any(o.length)]; };
  g = new Uint8Array(CHUNK * COLS);
  const blob = (k: number, size: number, from = cell()) => { let i = from; for (let q = 0; q < size; q++) { if (g![i] === ROCK) g![i] = k; i = next(i); } return from; };
  if (n > 0 && r() < 0.75) { const i = blob(CAVE, 5 + any(9)); if (r() < 0.45) g[i] = CHEST; else if (r() < 0.75) g[i] = PAL; }
  if (r() < (n ? 0.8 : 1)) blob(SPARK, 5 + any(Math.min(12, 4 + n)));
  if (d > 20 && r() < 0.35) blob(SPARK, 6 + any(6));
  for (let q = any(3) + (n ? 1 : 0); q > 0; q--) blob(KEG, 1);
  for (let q = 4 + any(3); q > 0; q--) blob(GEM + Math.min(7, Math.floor(r() ** 1.6 * Math.min(8, 3 + n / 3))), 2 + any(4));
  for (let q = any(3); q > 0; q--) blob(BOULDER, 1 + any(3));
  if (r() < 0.55) blob(FOSSIL + any(4), 1);
  // The first few metres explain themselves: something to find at once, and a vein just below.
  if (n === 0) { g.fill(ROCK, 0, COLS * 2); g[3] = GEM + 1; g[COLS + 2] = GEM + 4; g[COLS + 4] = GEM + 1; }
  if (chunks.size > 60) chunks.clear();
  chunks.set(key, g); return g;
}
export const what = (s: { seed: number }, i: number) => { const row = rowOf(i); return row < 0 ? CAVE : chunk(s.seed, Math.floor(row / CHUNK))[(row % CHUNK) * COLS + (i - row * COLS)]; };
/** What is left of a cell, 1 to 0. A cave cell counts as dug once something opens onto it. */
export const whole = (s: State, i: number) => s.cells[i] ?? 1;
export const top = (s: State) => Math.max(s.from, s.deep - 3);
export const empty = (s: State, i: number) => rowOf(i) < top(s) || whole(s, i) <= 0;
export const sides = (i: number) => { const x = i % COLS, o = [i - COLS, i + COLS]; if (x) o.push(i - 1); if (x < COLS - 1) o.push(i + 1); return o.filter((q) => q >= 0); };
/** Can be reached: something beside it is open, or the sky is. */
export const bare = (s: State, i: number) => i >= 0 && !empty(s, i) && (rowOf(i) === top(s) || sides(i).some((j) => empty(s, j)));
export const tough = (s: State, i: number) => { const k = what(s, i), d = rowOf(i); return rock(d) * (k === BOULDER ? 4 : isGem(k) ? 1.3 : isFossil(k) ? 1.6 : k === CHEST ? 1.5 : k === SPARK || k === KEG ? 0.7 : hollow(k) ? 0.001 : 1); };
/** Steps from open ground, for the lamp. */
export function seen(s: State, i: number, far = sight(s)) {
  const row = rowOf(i), col = i - row * COLS;
  for (let dy = -far; dy <= far; dy++) for (let dx = -(far - Math.abs(dy)); dx <= far - Math.abs(dy); dx++) { const x = col + dx, y = row + dy; if (x >= 0 && x < COLS && (y < top(s) || (y >= 0 && whole(s, at(y, x)) <= 0))) return true; }
  return false;
}

export interface Broke { i: number; kind: number; ore: number }
/** Damages a cell. Returns every cell that gave way, caves beyond it included. Changes s. */
export function hit(s: State, i: number, force: number): Broke[] {
  if (i < 0 || empty(s, i)) return [];
  const left = whole(s, i) - force / tough(s, i);
  if (left > 1e-6) { s.cells[i] = Math.round(left * 1000) / 1000 || 0.001; return []; }
  const out: Broke[] = [], todo = [i];
  while (todo.length) {
    const j = todo.pop()!; if (empty(s, j)) continue;
    const kind = what(s, j), d = rowOf(j), k = boost(s) * worth(d);
    s.cells[j] = 0;
    const ore = Math.ceil(isGem(kind) ? k * (5 + (kind - GEM) * 2.5) : isFossil(kind) ? k * 25 : kind === CHEST ? k * 60 : kind === PAL ? k * 30 : kind === BOULDER ? k * 6 : kind === SPARK ? k * 3 : kind === CAVE ? 0 : k);
    s.ore += ore; s.dug += ore; out.push({ i: j, kind, ore });
    if (isFossil(kind)) s.fossils[kind - FOSSIL]++;
    if (kind === PAL) s.pals++;
    if (kind !== CAVE && kind !== PAL) { s.broken++; if (++s.spark >= EVERY) { s.spark = 0; s.bombs = Math.min(9, s.bombs + 1); } }
    if (d + 1 > s.deep) s.deep = d + 1;
    // A cave opens all at once.
    for (const q of sides(j)) if (!empty(s, q) && hollow(what(s, q))) todo.push(q);
  }
  return out;
}
/** Everything within reach of a blast, nearest first. */
export function around(s: State, i: number, r: number) {
  const row = rowOf(i), col = i - row * COLS, out: [number, number][] = [], n = Math.ceil(r);
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) { const d = Math.hypot(dx, dy), x = col + dx, y = row + dy; if (d && d <= r && x >= 0 && x < COLS && y >= top(s)) out.push([at(y, x), d]); }
  return out.sort((a, b) => a[1] - b[1]).map((x) => x[0]);
}
/** Forgets rows that have scrolled away. */
export function tidy(s: State) { const t = at(top(s) - 1, 0); for (const k in s.cells) if (+k < t) delete s.cells[k]; }
export const buy = (s: State, t: number) => { const c = cost(s, t); if (s.ore < c) return false; s.ore -= c; s.lv[t]++; return true; };

export function begin(seed: number, best: number): State {
  const from = startAt(best), pick = Math.round(Math.log(RICH ** from) / Math.log(STEP));
  const s: State = { seed, base: best, from, ore: 0, dug: 0, lv: [pick, Math.min(5, Math.floor(from / 40)), pick, Math.min(3, Math.floor(from / 60)), pick ? pick : 0], deep: from, cells: {}, bombs: 1 + Math.min(3, Math.floor(best / 50)), spark: 0, fossils: [0, 0, 0, 0], pals: 0, broken: 0 };
  return s;
}

/** Where a person would dig next: cheap and rich before plain, and steadily down. */
export function pickCell(s: State, rows = 9): number {
  let best = -1, v = -1e9; const t = top(s);
  for (let i = at(t, 0); i < at(t + rows, 0); i++) if (bare(s, i)) {
    const k = what(s, i), d = rowOf(i), left = (whole(s, i) * tough(s, i)) / power(s), gain = isGem(k) ? 5 + (k - GEM) * 2.5 : isFossil(k) ? 25 : k === CHEST ? 60 : k === SPARK || k === KEG ? 14 : k === BOULDER ? -2 : 1;
    const score = gain / Math.max(1, Math.ceil(left)) + (d - t) * 0.55 - Math.abs((i % COLS) - 3) * 0.02; if (score > v) { v = score; best = i; }
  }
  return best;
}
/** What a person would buy next, if they can. */
export function wish(s: State): number { const want = [PICK, MOLE, BLAST, DRILL, LAMP].map((t) => [cost(s, t) * [1, 1.25, 1.6, 0.9, 1.2][t === PICK ? 0 : t === MOLE ? 1 : t === BLAST ? 2 : t === DRILL ? 3 : 4], t]).sort((a, b) => a[0] - b[0]); const t = want[0][1]; return s.ore >= cost(s, t) ? t : -1; }

export function short(n: number) {
  if (n < 1000) return `${Math.floor(n)}`;
  const u = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No"]; let k = 0, v = n;
  while (v >= 1000 && k < u.length - 1) { v /= 1000; k++; }
  const cut = v >= 100 ? Math.floor(v) : v >= 10 ? Math.floor(v * 10) / 10 : Math.floor(v * 100) / 100;
  return `${cut}${u[k]}`;
}
