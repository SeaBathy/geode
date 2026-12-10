// Solitaire rules and solver. No imports, so mine.mjs can run this file directly with Node.
// A card is suit * 13 + rank: suits are spades, hearts, diamonds, clubs; rank 0 is the ace.

export const suitOf = (c: number) => (c / 13) | 0, rankOf = (c: number) => c % 13;
export const red = (c: number) => c >= 13 && c < 39;

export interface State {
  /** The waste is deck[0..cut), top last. The rest is the stock, next card first. */
  deck: number[]; cut: number;
  /** Seven piles, deepest card first; the first down[i] cards lie face down. */
  piles: number[][]; down: number[];
  /** How many cards of each suit are home. */
  home: number[];
}
/** Places: 0-6 piles, 7 waste, 8-11 homes by suit. n cards move. A draw from the stock is [12, 12, 0]. */
export type Move = [from: number, to: number, n: number];
export const WASTE = 7, HOME = 8, STOCK = 12, DRAW: Move = [STOCK, STOCK, 0];

/** Shuffles with SplitMix32, so a seed is the same deal everywhere. */
export function shuffled(n: number, seed: number) {
  let h = Math.imul(seed, 0x9e3779b1) ^ 0x5bd1e995;
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); t = (t ^ (t >>> 15)) >>> 0;
    const j = Math.floor((t / 4294967296) * (i + 1)); [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** Swapping suits without mixing the colours gives a deal that looks new and plays the same. look is 0 to 7. */
const swaps = [[0, 1, 2, 3], [1, 0, 3, 2], [3, 2, 1, 0], [2, 3, 0, 1], [3, 1, 2, 0], [0, 2, 1, 3], [1, 3, 0, 2], [2, 0, 3, 1]];
export function deal(seed: number, look = 0): State {
  const a = shuffled(52, seed).map((c) => swaps[look][suitOf(c)] * 13 + rankOf(c)), piles: number[][] = [];
  let k = 0;
  for (let i = 0; i < 7; i++) { piles.push(a.slice(k, k + i + 1)); k += i + 1; }
  return { deck: a.slice(k), cut: 0, piles, down: [0, 1, 2, 3, 4, 5, 6], home: [0, 0, 0, 0] };
}

export const won = (s: State) => s.home.every((n) => n === 13);
const fits = (c: number, on: number) => rankOf(c) + 1 === rankOf(on) && red(c) !== red(on);
/** The card that leads when n cards leave a place, or -1. */
export function lead(s: State, from: number, n: number) {
  if (from < 7) return n >= 1 && n <= s.piles[from].length - s.down[from] ? s.piles[from][s.piles[from].length - n] : -1;
  if (n !== 1) return -1;
  if (from === WASTE) return s.cut ? s.deck[s.cut - 1] : -1;
  return from >= HOME && from < STOCK && s.home[from - HOME] ? (from - HOME) * 13 + s.home[from - HOME] - 1 : -1;
}
export function legal(s: State, [from, to, n]: Move) {
  if (from === STOCK) return s.deck.length > 0;
  const c = lead(s, from, n);
  if (c < 0 || from === to) return false;
  if (to >= HOME && to < STOCK) return n === 1 && from < HOME && to - HOME === suitOf(c) && s.home[to - HOME] === rankOf(c);
  if (!(to >= 0 && to < 7)) return false;
  return s.piles[to].length ? fits(c, s.piles[to].at(-1)!) : rankOf(c) === 12;
}
export function play(s: State, [from, to, n]: Move, draw: number): State {
  const t: State = { deck: s.deck, cut: s.cut, piles: [...s.piles], down: [...s.down], home: [...s.home] };
  if (from === STOCK) { t.cut = s.cut >= s.deck.length ? 0 : Math.min(s.cut + draw, s.deck.length); return t; }
  let cards: number[];
  if (from < 7) {
    const p = s.piles[from]; cards = p.slice(p.length - n); t.piles[from] = p.slice(0, p.length - n);
    if (t.down[from] && t.down[from] === t.piles[from].length) t.down[from]--;
  } else if (from === WASTE) { cards = [s.deck[s.cut - 1]]; t.deck = s.deck.filter((_, i) => i !== s.cut - 1); t.cut--; }
  else { cards = [lead(s, from, 1)]; t.home[from - HOME]--; }
  if (to >= HOME) t.home[to - HOME]++; else t.piles[to] = [...t.piles[to], ...cards];
  return t;
}
/** Where a tap sends a card: home first, then onto another card, then an empty pile. */
export function best(s: State, from: number, n: number): Move | null {
  const c = lead(s, from, n);
  if (c < 0) return null;
  const home: Move = [from, HOME + suitOf(c), n];
  if (legal(s, home)) return home;
  const whole = from < 7 && n === s.piles[from].length;
  for (const empty of [false, true]) for (let to = 0; to < 7; to++) if (!s.piles[to].length === empty && !(empty && whole) && legal(s, [from, to, n])) return [from, to, n];
  return null;
}

/** Stops the deck can show on its waste pile, with the taps needed to get there. */
function stops(len: number, cut: number, draw: number): [cut: number, taps: number][] {
  const out: [number, number][] = cut ? [[cut, 0]] : [], seen = new Set([cut, 0]);
  let p = cut, taps = 0;
  for (let round = 0; round < 2; round++) {
    while (p < len) { p = Math.min(p + draw, len); taps++; if (!seen.has(p)) { seen.add(p); out.push([p, taps]); } }
    p = 0; taps++;
  }
  return out;
}

/** Whether going on through the deck shows any card that could be played. */
export const promising = (s: State, draw: number) => stops(s.deck.length, s.cut, draw).some(([cut]) => best({ ...s, cut }, WASTE, 1));

/** With every card face up, the rest is often a matter of sending cards home one by one. Returns those moves, or null. */
export function finish(s: State, draw: number): Move[] | null {
  if (s.down.some((d) => d)) return null;
  const out: Move[] = [];
  while (!won(s)) {
    let m: Move | null = null, taps = 0;
    for (let i = 0; i < 7 && !m; i++) { const c = s.piles[i].at(-1); if (c !== undefined && s.home[suitOf(c)] === rankOf(c)) m = [i, HOME + suitOf(c), 1]; }
    if (!m) for (const [cut, k] of stops(s.deck.length, s.cut, draw)) { const c = s.deck[cut - 1]; if (s.home[suitOf(c)] === rankOf(c)) { m = [WASTE, HOME + suitOf(c), 1]; taps = k; break; } }
    if (!m) return null;
    for (; taps; taps--) { out.push(DRAW); s = play(s, DRAW, draw); }
    out.push(m); s = play(s, m, draw);
  }
  return out;
}

// ---- solver ---------------------------------------------------------------------------------
// Depth-first search over moves that matter, remembering positions by hash. Going through the deck to reach a
// card counts as part of the move that plays it. If the first try wanders off, it starts again in another order.

let z: Int32Array | null = null;
function keys() {
  if (z) return z;
  let h = 12345; z = new Int32Array(52 * 56 * 2 + 64);
  for (let i = 0; i < z.length; i++) { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); z[i] = t ^ (t >>> 15); }
  return z;
}
const DOWN = 53, DECK = 54;

export interface Answer {
  /** lost is certain: every line was tried. unknown means the budget ran out. */
  result: "won" | "lost" | "unknown"; moves: Move[]; nodes: number;
}
/** all: also try moves that rarely help, such as taking cards back from home, so that "lost" is a proof. */
export function solve(s: State, draw: number, budgets = [4000, 4000, 8000], all = false): Answer {
  let nodes = 0;
  for (let k = 0; k < budgets.length; k++) {
    const r = search(s, draw, budgets[k], k, all);
    nodes += r.nodes;
    if (r.result !== "unknown") return { ...r, nodes };
  }
  return { result: "unknown", moves: [], nodes };
}

function search(s: State, draw: number, budget: number, round: number, all: boolean): Answer {
  const Z = keys(), size = 1 << Math.ceil(Math.log2(budget * 2 + 64)), mask = size - 1, seen = new Int32Array(size * 2);
  const piles = s.piles.map((p) => [...p]), down = [...s.down], home = [...s.home], path: Move[] = [];
  let deck = [...s.deck], cut = s.cut, a = 0, b = 0, nodes = 0, short = false, noise = round * 7919 + 1;
  const flip = (c: number, at: number) => { const i = (c * 56 + at) * 2; a ^= Z[i]; b ^= Z[i + 1]; };
  piles.forEach((p, i) => p.forEach((c, j) => flip(c, j < down[i] ? DOWN : j ? p[j - 1] : 52)));
  deck.forEach((c) => flip(c, DECK));
  /** True the first time a position is met. */
  const fresh = () => {
    const q = draw > 1 && cut % draw && cut < deck.length ? cut + 1 : 0, y = (b ^ Math.imul(q, 0x735a2d97)) | 1;
    let i = (a ^ Math.imul(q, 0x21f0aaad)) & mask; const x = a;
    while (seen[i * 2 + 1]) { if (seen[i * 2] === x && seen[i * 2 + 1] === y) return false; i = (i + 1) & mask; }
    seen[i * 2] = x; seen[i * 2 + 1] = y; return true;
  };
  const rnd = () => { noise = (Math.imul(noise, 1103515245) + 12345) & 0x7fffffff; return noise / 0x7fffffff; };
  const safe = (c: number) => { const r = rankOf(c); if (r < 2) return true; const [p, q] = red(c) ? [0, 3] : [1, 2]; return home[p] >= r && home[q] >= r; };

  type Try = [score: number, from: number, to: number, n: number, cut: number, taps: number];
  function tries(): Try[] {
    const out: Try[] = [];
    let empty = -1;
    for (let i = 6; i >= 0; i--) if (!piles[i].length) empty = i;
    for (let i = 0; i < 7; i++) {
      const p = piles[i], c = p[p.length - 1];
      if (c === undefined || home[suitOf(c)] !== rankOf(c)) continue;
      if (safe(c)) return [[0, i, HOME + suitOf(c), 1, cut, 0]];
      out.push([p.length - 1 === down[i] && down[i] ? 90 : 55, i, HOME + suitOf(c), 1, cut, 0]);
    }
    const ends = piles.map((p) => (p.length ? p[p.length - 1] : -1));
    for (const [at, taps] of stops(deck.length, cut, draw)) {
      const c = deck[at - 1];
      if (home[suitOf(c)] === rankOf(c)) { if (draw === 1 && safe(c)) return [[0, WASTE, HOME + suitOf(c), 1, at, taps]]; out.push([80 - taps, WASTE, HOME + suitOf(c), 1, at, taps]); }
      if (rankOf(c) === 12) { if (empty >= 0) out.push([60 - taps, WASTE, empty, 1, at, taps]); }
      else for (let j = 0; j < 7; j++) if (ends[j] >= 0 && fits(c, ends[j])) out.push([45 - taps + (down[j] ? 0 : 4), WASTE, j, 1, at, taps]);
    }
    for (let i = 0; i < 7; i++) {
      const p = piles[i], first = down[i];
      for (let k = first; k < p.length; k++) {
        const c = p[k], n = p.length - k;
        if (rankOf(c) === 12) { if (k && empty >= 0) out.push([95 + first, i, empty, n, cut, 0]); continue; }
        // Splitting a run only helps when the card underneath can then go home.
        if (k > first && !all && home[suitOf(p[k - 1])] !== rankOf(p[k - 1])) continue;
        for (let j = 0; j < 7; j++) if (j !== i && ends[j] >= 0 && fits(c, ends[j])) out.push([k > first ? 40 : first ? 100 + first : 30, i, j, n, cut, 0]);
      }
    }
    if (all) for (let q = 0; q < 4; q++) if (home[q] > 1) { const c = q * 13 + home[q] - 1; for (let j = 0; j < 7; j++) if (ends[j] >= 0 && fits(c, ends[j])) out.push([5, HOME + q, j, 1, cut, 0]); }
    if (round) for (const t of out) t[0] += (rnd() - 0.5) * 30 * round;
    return out.sort((p, q) => q[0] - p[0]);
  }

  function go(depth: number): boolean {
    if (home[0] + home[1] + home[2] + home[3] === 52) return true;
    if (!fresh()) return false;
    if (++nodes > budget || depth > 600) { short = true; return false; }
    for (const [, from, to, n, at, taps] of tries()) {
      const a0 = a, b0 = b, deck0 = deck, cut0 = cut, mark = path.length;
      let cards: number[], turned = false;
      if (from < 7) {
        const p = piles[from]; cards = p.splice(p.length - n, n); flip(cards[0], p.length ? p[p.length - 1] : 52);
        if (down[from] && down[from] === p.length) { turned = true; down[from]--; const c = p[p.length - 1]; flip(c, DOWN); flip(c, p.length > 1 ? p[p.length - 2] : 52); }
      } else if (from === WASTE) { cards = [deck[at - 1]]; flip(cards[0], DECK); deck = deck.filter((_, i) => i !== at - 1); cut = at - 1; for (let i = 0; i < taps; i++) path.push(DRAW); }
      else { cards = [(from - HOME) * 13 + --home[from - HOME]]; }
      if (to >= HOME) home[to - HOME]++; else { const p = piles[to]; flip(cards[0], p.length ? p[p.length - 1] : 52); p.push(...cards); }
      path.push([from, to, n]);
      if (go(depth + 1)) return true;
      path.length = mark;
      if (to >= HOME) home[to - HOME]--; else piles[to].length -= n;
      if (from < 7) { if (turned) down[from]++; piles[from].push(...cards); } else if (from >= HOME) home[from - HOME]++;
      a = a0; b = b0; deck = deck0; cut = cut0;
      if (nodes > budget) return false;
    }
    return false;
  }
  const ok = go(0);
  return { result: ok ? "won" : short || !all ? "unknown" : "lost", moves: ok ? path : [], nodes };
}

/** How often a careless but sensible player wins, 0 to 1. Used to put deals in order. */
export function ease(s0: State, draw: number, games: number, random: () => number) {
  let wins = 0;
  for (let g = 0; g < games; g++) {
    let s = s0, idle = 0;
    for (let k = 0; k < 500; k++) {
      if (finish(s, draw)) { wins++; break; }
      const good: Move[] = [], fair: Move[] = [];
      for (let i = 0; i < 7; i++) {
        const up = s.piles[i].length - s.down[i];
        if (!up) continue;
        const m = best(s, i, 1), w = best(s, i, up);
        if (m && m[1] >= HOME) good.push(m);
        if (w && w[1] < HOME && (s.down[i] || w[2] < s.piles[i].length)) good.push(w);
      }
      const w = best(s, WASTE, 1);
      if (w) (w[1] >= HOME ? good : fair).push(w);
      const pool = good.length && random() < 0.9 ? good : fair;
      if (pool.length && random() < 0.9) { s = play(s, pool[Math.floor(random() * pool.length)], draw); idle = 0; }
      else if (s.deck.length && idle++ < s.deck.length * 2 + 4) s = play(s, DRAW, draw);
      else break;
    }
  }
  return wins / games;
}
