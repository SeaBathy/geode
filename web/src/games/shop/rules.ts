// The workshop without any drawing: the board, its orders, how a day is made, and a sensible player who checks that it can be finished.

export const COLS = 7, ROWS = 8, N = COLS * ROWS, TIERS = 7, FAMILIES = 6, SEATS = 3;

/** What lies in a cell: 0 nothing, 1-99 an item, 100 and up a maker, 200 and up a gift with that many things left in it. */
export const item = (f: number, t: number) => 1 + f * 10 + t;
export const isItem = (v: number) => v > 0 && v < 100;
export const isMaker = (v: number) => v >= 100 && v < 200;
export const isGift = (v: number) => v >= 200;
export const fam = (v: number) => Math.floor((v - 1) / 10);
export const tier = (v: number) => (v - 1) % 10;

export const FAMILY = ["Jewels", "Garden", "Bakery", "Boats", "Clothes", "Pottery"];
export const NAME = [
  ["Rough stone", "Cut gem", "Ring", "Pendant", "Tiara", "Crown", "Royal crown"],
  ["Seeds", "Sprout", "Seedling", "Tulip", "Young tree", "Apple tree", "Blossom tree"],
  ["Flour", "Dough", "Loaf", "Cupcake", "Berry tart", "Layer cake", "Wedding cake"],
  ["Plank", "Raft", "Rowing boat", "Dinghy", "Yacht", "Schooner", "Tall ship"],
  ["Thread", "Cloth", "Mitten", "Scarf", "Shirt", "Dress", "Ball gown"],
  ["Clay", "Tile", "Bowl", "Mug", "Vase", "Jug", "Teapot"],
];

/** want: the items asked for, 0 once handed over. */
export interface Order { want: number[]; who: number; grand?: boolean; extra?: boolean }
export interface State { cells: number[]; dust: number[]; orders: Order[]; filled: number; sold: number; merges: number; taps: number; seed: number; /** Where dust just settled, or -1. */ puffed?: number; /** Finest step made in each family. */ best: number[] }
export interface Day { makers: number[][]; /** Chance of a second and a third step from a maker. */ odds: [number, number]; families: number[]; /** Every so many taps on a maker, dust settles on a free cell. 0: never. */ puff: number }

export const rand = (s: { seed: number }) => { s.seed = (s.seed + 0x9e3779b9) | 0; let t = s.seed ^ (s.seed >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
export const beside = (i: number) => { const x = i % COLS, o: number[] = []; if (i >= COLS) o.push(i - COLS); if (x < COLS - 1) o.push(i + 1); if (i < N - COLS) o.push(i + COLS); if (x) o.push(i - 1); return o; };
const dist = (a: number, b: number) => Math.hypot((a % COLS) - (b % COLS), Math.floor(a / COLS) - Math.floor(b / COLS));

// ---- which day asks for what ------------------------------------------------------------------

/** Day each family arrives, in the order bakery, garden, boats, pottery, jewels, clothes. */
const ARRIVE: [number, number][] = [[2, 1], [1, 2], [3, 4], [5, 7], [0, 11], [4, 16]];
const cap = (day: number) => (day < 3 ? 2 : day < 10 ? 3 : day < 24 ? 4 : day < 44 ? 5 : 6);
/** The last order of each day. It climbs one new step at a time, so there is something never seen before to make. */
const heads: [f: number, t: number, fresh: boolean][] = [], known = Array<number>(FAMILIES).fill(1);
export function head(day: number) {
  while (heads.length < day) {
    const d = heads.length + 1, open = ARRIVE.filter((a) => a[1] <= d), top = cap(d), next = open.filter(([f]) => known[f] < top).sort((a, b) => known[a[0]] - known[b[0]])[0];
    if (next) heads.push([next[0], ++known[next[0]], true]); else heads.push([open[(d * 5) % open.length][0], top - (d % 3 === 0 ? 1 : 0), false]);
  }
  return heads[day - 1];
}
/** The finest things already made by the time this day starts. */
export const record = (day: number) => { const b = Array<number>(FAMILIES).fill(0); for (let d = 1; d < day; d++) { const [f, t] = head(d); b[f] = Math.max(b[f], t); } return b; };

function plan(day: number, random: () => number): { day: Day; orders: Order[] } {
  const any = <T>(x: T[]) => x[Math.floor(random() * x.length)];
  const [hf, ht] = head(day), open = ARRIVE.filter((a) => a[1] <= day).map((a) => a[0]), gentle = day > 6 && day % 6 === 1;
  const count = Math.min(open.length, gentle ? 3 : day < 2 ? 1 : day < 5 ? 2 : day < 10 ? 3 : day < 26 ? 4 : day % 4 === 3 ? 6 : 5);
  const rest = open.filter((f) => f !== hf), families = [hf];
  // A family that has just arrived is always in.
  const fresh = ARRIVE.find((a) => a[1] === day || a[1] === day - 1)?.[0];
  if (fresh !== undefined && fresh !== hf && count > 1) { families.push(fresh); rest.splice(rest.indexOf(fresh), 1); }
  while (families.length < count) families.push(...rest.splice(Math.floor(random() * rest.length), 1));
  const makers: number[][] = [];
  if (count <= 2) families.forEach((f) => makers.push([f])); else for (let i = 0; i < count; i += 2) makers.push(families.slice(i, i + 2));
  // Work in units of one first step: a thing at step t is worth 2 to the t of them.
  const units = (day === 1 ? 11 : day < 10 ? 8 + day * 4 : day < 40 ? 44 + (day - 10) * 1.7 : Math.min(135, 95 + (day - 40) * 0.5)) * (gentle ? 0.6 : 1);
  const orders: Order[] = [], most = Math.min(ht, day < 4 ? 2 : day < 14 ? 3 : day < 50 ? 4 : 5);
  let left = units, at = Math.floor(random() * families.length), who = Math.floor(random() * 8);
  while (left > 0 && orders.length < 12) {
    const n = day === 1 ? 1 : day < 4 ? 1 + (orders.length % 2) : Math.min(3, 1 + Math.floor(random() * 2.7)), want: number[] = [];
    for (let k = 0; k < n; k++) {
      const f = families[at++ % families.length], early = orders.length < 2 ? 1 : 0;
      const t = Math.max(1, Math.min(most - early, 1 + Math.floor(random() ** (day < 30 ? 1.5 : 1.2) * most)));
      want.push(item(f, t)); left -= 2 ** t;
    }
    orders.push({ want, who: (who = (who + 1 + Math.floor(random() * 6)) % 8) });
  }
  const want = [item(hf, ht)];
  if (day > 12 && families.length > 1) want.push(item(any(families.slice(1)), Math.max(1, ht - 2)));
  orders.push({ want, who: (who + 3) % 8, grand: true });
  return { day: { makers, families, puff: day < 8 || gentle ? 0 : day < 20 ? 9 : day < 40 ? 7 : day < 80 ? 5 : 4, odds: gentle ? [0.45, 0.15] : [Math.min(0.45, 0.1 + day * 0.012), Math.max(0, Math.min(0.22, (day - 14) * 0.007))] }, orders };
}

function lay(day: number, d: Day, orders: Order[], random: () => number): State {
  const s: State = { cells: Array(N).fill(0), dust: Array(N).fill(0), orders, filled: 0, sold: 0, merges: 0, taps: 0, seed: Math.floor(random() * 2 ** 31), best: record(day) };
  const gentle = day > 6 && day % 6 === 1, hub = [24, 31, 25, 30][Math.floor(random() * 4)];
  // The free patch in the middle shrinks over time; dust covers the rest, thicker far out.
  const free = Math.round(gentle ? 18 : day < 4 ? 22 : Math.max(d.makers.length + (day % 3 === 2 ? 5 : 6), 18 - day * 0.4)), order = [...Array(N).keys()].map((i) => ({ i, k: dist(i, hub) + random() * 1.1 })).sort((a, b) => a.k - b.k).map((x) => x.i);
  d.makers.forEach((_, g) => { s.cells[order[g * 2]] = 100 + g; });
  for (const [n, i] of order.entries()) {
    if (n < free) continue;
    const far = (n - free) / (N - free);
    s.dust[i] = day < 6 ? 1 : 1 + Math.floor(far * Math.min(3.6, 1.1 + day * 0.04));
    const r = random(), f = d.families[Math.floor(random() * d.families.length)];
    if (day > 2 && r < 0.07) s.cells[i] = 200 + 2 + Math.floor(random() * 2); else if (r < 0.9) s.cells[i] = item(f, Math.min(head(day)[1] - 1, Math.floor(random() * (day < 8 ? 2.2 : 3.3))));
  }
  // A pair to start with, so the first drag explains itself.
  const start = order.filter((i, n) => n < free && !s.cells[i]).slice(day === 1 ? 0 : 2);
  s.cells[start[0]] = s.cells[start[1]] = item(d.families[0], 0);
  return s;
}

/** The same day is always the same. Plans that our sensible player cannot finish without selling or getting stuck are thrown away. */
export function make(day: number, random: () => number): { day: Day; state: State; tries: number } {
  for (let tries = 1; ; tries++) {
    const p = plan(day, random), state = lay(day, p.day, p.orders, random);
    const go = practise(p.day, state);
    if (tries > 60 || (go.ok && (tries > 40 || go.tight <= (day % 6 === 1 ? 99 : day < 10 ? 99 : day < 16 ? 11 : day < 30 ? 7 : day < 60 ? 4 : 2)))) return { day: p.day, state, tries };
  }
}

// ---- moves ------------------------------------------------------------------------------------

export const copy = (s: State): State => ({ ...s, cells: [...s.cells], dust: [...s.dust], orders: s.orders.map((o) => ({ ...o, want: [...o.want] })), best: [...s.best] });
export const open = (s: State, i: number) => !s.cells[i] && !s.dust[i];
export const room = (s: State) => { let n = 0; for (let i = 0; i < N; i++) if (open(s, i)) n++; return n; };
export const won = (s: State) => !s.orders.length;
export const canMerge = (s: State, a: number, b: number) => a !== b && isItem(s.cells[a]) && s.cells[a] === s.cells[b] && tier(s.cells[a]) < TIERS - 1 && !s.dust[a] && s.dust[b] < 2;
export const needed = (s: State, v: number) => { let n = 0; for (let k = 0; k < SEATS && k < s.orders.length; k++) for (const w of s.orders[k].want) if (w === v) n++; return n; };

/** Joins a into b. Returns the cells whose dust thinned. Changes s. */
export function merge(s: State, a: number, b: number): { swept: number[]; fresh: boolean } {
  const v = s.cells[a] + 1, swept: number[] = [];
  s.cells[a] = 0; s.cells[b] = v; s.merges++;
  if (s.dust[b]) { s.dust[b] = 0; swept.push(b); }
  for (const i of beside(b)) if (s.dust[i]) { s.dust[i]--; swept.push(i); }
  const fresh = tier(v) > s.best[fam(v)];
  if (fresh) s.best[fam(v)] = tier(v);
  return { swept, fresh };
}
/** A twin right beside a fresh join hops in by itself, unless a customer is waiting for that very thing. */
export function follow(s: State, b: number) {
  const v = s.cells[b];
  if (!isItem(v) || needed(s, v)) return -1;
  return beside(b).find((i) => canMerge(s, i, b)) ?? -1;
}
const nearest = (s: State, i: number) => { let best = -1, d = 99; for (let j = 0; j < N; j++) if (open(s, j)) { const k = dist(i, j) + j * 1e-4; if (k < d) { d = k; best = j; } } return best; };
/** Taps a maker or a gift. Returns where the new thing went, or -1. Changes s. */
export function pop(d: Day, s: State, i: number): number {
  s.puffed = -1;
  const v = s.cells[i];
  if (s.dust[i]) return -1;
  if (isMaker(v)) {
    const j = nearest(s, i);
    if (j < 0) return -1;
    const from = d.makers[v - 100], f = from[Math.floor(rand(s) * from.length)], r = rand(s);
    s.cells[j] = item(f, r < d.odds[1] ? 2 : r < d.odds[1] + d.odds[0] ? 1 : 0);
    if (++s.taps && d.puff && s.taps % d.puff === 0) { const at = s.cells.flatMap((_, k) => (open(s, k) ? [k] : [])); if (at.length > 1) { s.puffed = at[Math.floor(rand(s) * at.length)]; s.dust[s.puffed] = 1; } }
    return j;
  }
  if (!isGift(v)) return -1;
  const last = v === 201, j = last ? i : nearest(s, i);
  if (j < 0) return -1;
  if (!last) s.cells[i]--;
  // A gift looks at what is wanted, and stops a step short of it.
  const wish = s.orders.slice(0, SEATS).flatMap((o) => o.want.filter((w) => w)), w = wish[Math.floor(rand(s) * wish.length)] ?? item(d.families[0], 2);
  s.cells[j] = item(fam(w), Math.max(1, Math.min(4, tier(w) - 1)));
  return j;
}
/** Hands the item in cell i to customer k. Returns whether that filled the order. Changes s. */
export function give(s: State, i: number, k: number): { ok: boolean; filled: boolean; slot: number } {
  const o = s.orders[k], slot = !o || s.dust[i] || k >= SEATS || !isItem(s.cells[i]) ? -1 : o.want.indexOf(s.cells[i]);
  if (slot < 0) return { ok: false, filled: false, slot };
  o.want[slot] = 0; s.cells[i] = 0;
  const filled = o.want.every((w) => !w);
  if (filled) { s.orders.splice(k, 1); s.filled++; }
  return { ok: true, filled, slot };
}
/** Takes an item off the board. The price is one more small order before the day can end. Changes s. */
export function sell(d: Day, s: State, i: number) {
  if (s.dust[i] || !isItem(s.cells[i])) return false;
  s.cells[i] = 0; s.sold++;
  const o: Order = { want: [item(d.families[Math.floor(rand(s) * d.families.length)], s.sold % 3 ? 1 : 2)], who: Math.floor(rand(s) * 8), extra: true };
  if (s.orders.length > SEATS && s.orders.at(-1)!.grand) s.orders.splice(-1, 0, o); else s.orders.push(o);
  return true;
}
/** The rescue: the five smallest loose items go. Returns their cells. Changes s. */
export function clear(s: State): number[] {
  const all = s.cells.flatMap((v, i) => (isItem(v) && !s.dust[i] ? [i] : [])).sort((a, b) => tier(s.cells[a]) - tier(s.cells[b]) || needed(s, s.cells[a]) - needed(s, s.cells[b]) || a - b).slice(0, 5);
  for (const i of all) s.cells[i] = 0;
  return all;
}
/** No room, nothing to join, nobody to serve. */
export function dead(s: State) {
  if (won(s)) return false;
  const seen = new Set<number>();
  for (let i = 0; i < N; i++) {
    const v = s.cells[i];
    if (open(s, i) || (v === 201 && !s.dust[i])) return false;
    if (isItem(v) && !s.dust[i]) { if (needed(s, v) || (seen.has(v) && tier(v) < TIERS - 1)) return false; seen.add(v); }
  }
  for (let i = 0; i < N; i++) if (s.dust[i] === 1 && isItem(s.cells[i]) && seen.has(s.cells[i]) && tier(s.cells[i]) < TIERS - 1) return false;
  return true;
}

// ---- a sensible player --------------------------------------------------------------------------

export type Move = { k: "give"; i: number; to: number } | { k: "merge"; a: number; b: number } | { k: "pop"; i: number } | { k: "sell"; i: number };
/** Looks only at what a person can see: the board and the customers present. */
export function advise(d: Day, s: State): Move | null {
  if (won(s)) return null;
  for (let k = 0; k < Math.min(SEATS, s.orders.length); k++) for (const w of s.orders[k].want) if (w) { const i = s.cells.findIndex((v, j) => v === w && !s.dust[j]); if (i >= 0) return { k: "give", i, to: k }; }
  let best: Move | null = null, top = -1e9;
  const groups = new Map<number, number[]>();
  for (let i = 0; i < N; i++) if (isItem(s.cells[i]) && s.dust[i] < 2 && tier(s.cells[i]) < TIERS - 1) { const g = groups.get(s.cells[i]); if (g) g.push(i); else groups.set(s.cells[i], [i]); }
  const wants = s.orders.slice(0, SEATS).flatMap((o) => o.want.filter((w) => w));
  for (const [v, g] of groups) for (const a of g) if (!s.dust[a]) for (const b of g) if (a !== b) {
    const sweep = beside(b).reduce((n, i) => n + (s.dust[i] ? 1 : 0), 0) + (s.dust[b] ? 2 : 0);
    const use = wants.some((w) => fam(w) === fam(v) && tier(w) > tier(v)) ? 2 : 0;
    const score = sweep * 1.5 + use - tier(v) * 0.2;
    if (score > top) { top = score; best = { k: "merge", a, b }; }
  }
  if (best) return best;
  const free = room(s), gift = s.cells.findIndex((v, i) => isGift(v) && !s.dust[i]);
  if (gift >= 0 && (free > 3 || s.cells[gift] === 201)) return { k: "pop", i: gift };
  if (free > 1) {
    const score = (g: number) => d.makers[g].reduce((n, f) => n + wants.filter((w) => fam(w) === f).reduce((q, w) => q + 2 ** tier(w), 0), 0) / d.makers[g].length;
    const on = s.cells.flatMap((v, i) => (isMaker(v) && !s.dust[i] ? [i] : [])).sort((a, b) => score(s.cells[b] - 100) - score(s.cells[a] - 100));
    if (on.length) return { k: "pop", i: on[0] };
  }
  const junk = s.cells.flatMap((v, i) => (isItem(v) && !s.dust[i] ? [i] : [])).sort((a, b) => worth(s.cells[a], wants) - worth(s.cells[b], wants));
  return junk.length ? { k: "sell", i: junk[0] } : null;
}
const worth = (v: number, wants: number[]) => 2 ** tier(v) * (wants.some((w) => fam(w) === fam(v) && tier(w) >= tier(v)) ? 3 : 1);
export function act(d: Day, s: State, m: Move) {
  if (m.k === "give") give(s, m.i, m.to); else if (m.k === "pop") pop(d, s, m.i); else if (m.k === "sell") sell(d, s, m.i);
  else { merge(s, m.a, m.b); for (let i = follow(s, m.b); i >= 0; i = follow(s, m.b)) merge(s, i, m.b); }
}
/** Plays the day through. ok: finished without selling or getting stuck. */
export function practise(d: Day, from: State, most = 900) {
  const s = copy(from);
  let moves = 0, tight = N;
  while (!won(s) && moves < most) { const m = advise(d, s); if (!m || dead(s)) break; act(d, s, m); moves++; tight = Math.min(tight, room(s)); }
  return { ok: won(s) && !s.sold, won: won(s), moves, tight, sold: s.sold, dust: s.dust.filter((x) => x).length };
}
