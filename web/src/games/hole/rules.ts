// Gem Hole: what lies on the table, how it slides and tips in, and a player that always knows where to go next.
// The table is 13 wide and 18 tall; a hole of radius R takes anything of radius R or less.
export interface Kind { id: string; r: number }
export interface Theme { small: string[]; middle: string[]; large: string[] }
/** k is the place in the level's list of kinds, a the way it is turned. */
export interface Item { k: number; x: number; y: number; a: number; vx: number; vy: number; va: number }
export interface Goal { k: number; need: number; got: number }
export interface Level { kinds: Kind[]; items: Item[]; goals: Goal[]; steps: number[]; theme: number }
export interface Plain { items: [number, number, number, number][]; got: number[]; x: number; y: number; tx: number; ty: number; stage: number; eaten: number; time: number; pull: number; begun: boolean }

export const W = 13, H = 18, TICK = 1 / 60, SIZES = [0.47, 0.6, 0.74, 0.9, 1.1, 1.3, 1.5, 1.7], PULL = 2.4, REACH = 5.2, FAST = 8.5;
const { abs, cos, exp, floor, hypot, max, min, PI, sin, sqrt } = Math;
export function seeded(seed: string | number) {
  let h = 2166136261;
  for (const c of `${seed}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
}

/** Pushes things apart that lie too deep in one another. True if anything moved. */
function part(items: Item[], kinds: Kind[], strength: number) {
  for (let i = 1; i < items.length; i++) { const t = items[i]; let j = i - 1; while (j >= 0 && items[j].x > t.x) { items[j + 1] = items[j]; j--; } items[j + 1] = t; }
  let most = 0; for (const t of items) most = max(most, kinds[t.k].r); let moved = false;
  for (let i = 0; i < items.length; i++) {
    const a = items[i], ra = kinds[a.k].r;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j], dx = b.x - a.x; if (dx > ra + most) break; const dy = b.y - a.y, rb = kinds[b.k].r, far = (ra + rb) * 0.93; if (abs(dy) >= far) continue;
      const d2 = dx * dx + dy * dy; if (d2 >= far * far) continue; const d = sqrt(d2), over = far - d; if (over < 0.012) continue;
      const nx = d > 1e-4 ? dx / d : 1, ny = d > 1e-4 ? dy / d : 0, ma = ra * ra, mb = rb * rb, q = (over * strength) / (ma + mb);
      a.x -= nx * q * mb; a.y -= ny * q * mb; b.x += nx * q * ma; b.y += ny * q * ma; a.va -= ny * q * mb; b.va += nx * q * ma; moved = true;
    }
  }
  for (const t of items) { const r = kinds[t.k].r * 0.92; t.x = min(W - r, max(r, t.x)); t.y = min(H - r, max(r, t.y)); }
  return moved;
}

export function make(n: number, themes: Theme[], sizeOf: (id: string) => number, flip = false): Level {
  const r = seeded(`gem hole ${n}`), theme = (n - 1) % themes.length, T = themes[theme], mix = <X>(l: X[]) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const easy = n > 5 && n % 5 === 1, small = mix(T.small).slice(0, n < 3 ? 3 : 4 + floor(r() * 2)), middle = mix(T.middle).slice(0, n < 5 ? 2 : 3), large = mix(T.large).slice(0, n < 2 ? 0 : n < 6 ? 1 : n < 25 ? 2 : 3);
  const kinds = [...small, ...middle, ...large].map((id) => ({ id, r: sizeOf(id) })), items: Item[] = [], total = n === 1 ? 110 : min(165, 115 + floor(n * 1.2));
  const put = (k: number, x: number, y: number) => items.push({ k, x: min(W - 0.3, max(0.3, x)), y: min(H - 0.3, max(0.3, y)), a: (r() - 0.5) * (kinds[k].r > 0.6 ? 0.8 : 2.4), vx: 0, vy: 0, va: 0 });
  // Large things first, then heaps of one kind, three of them close to the hole, so there is always a rich place to head for.
  large.forEach((_, i) => { const many = kinds[small.length + middle.length + i].r > 1.2 ? 1 + floor(r() * 1.4) : 2 + floor(r() * 2); for (let m = 0; m < many; m++) put(small.length + middle.length + i, 1.2 + r() * (W - 2.4), 1.2 + r() * (H - 5.5)); });
  const mids = middle.length * (3 + floor(min(3, n / 12))); for (let i = 0; i < mids; i++) put(small.length + (i % middle.length), 0.6 + r() * (W - 1.2), 0.6 + r() * (H - 3));
  let left = total - items.length, heaps = 0; while (left > 0) { const near = heaps++ < 3, k = near ? heaps - 1 : floor(r() * small.length), heap = min(left, 6 + floor(r() * 10)), x = near ? W / 2 + (heaps - 2) * 2.4 : 0.8 + r() * (W - 1.6), y = near ? H - 3.6 - r() * 1.6 : 0.7 + r() * (H - 1.4); left -= heap; for (let i = 0; i < heap; i++) { const a = r() * 2 * PI, q = sqrt(r()) * 1.4; put(k, x + cos(a) * q, y + sin(a) * q); } }
  // Room for the hole to start in, then let the heaps settle.
  for (let t = 0; t < 70; t++) { for (const q of items) { const dx = q.x - W / 2, dy = q.y - (H - 1.6), d = hypot(dx, dy) || 1, gap = 0.85 + kinds[q.k].r; if (d < gap) { q.x += (dx / d) * (gap - d) * 0.6; q.y += (dy / d) * (gap - d) * 0.6; } } if (!part(items, kinds, 0.8) && t > 8) break; }
  for (const q of items) q.va = 0;
  const has = (k: number) => items.filter((q) => q.k === k).length, goals: Goal[] = [], want = (k: number, share: number) => { const all = has(k); if (all && !goals.some((g) => g.k === k)) goals.push({ k, need: max(1, min(all, Math.round(all * share))), got: 0 }); };
  const order = small.map((_, k) => k).sort((a, b) => has(b) - has(a)); want(order[0], easy ? 0.5 : min(0.95, 0.6 + n * 0.012)); if (n >= 4 && !easy) want(order[1], min(0.95, 0.6 + n * 0.01));
  want(small.length + floor(r() * middle.length), n < 4 ? 0.7 : 1); if (n >= 8 && !easy) want(small.length + floor(r() * middle.length), 1); if (n >= 2 && large.length) want(small.length + middle.length + floor(r() * large.length), 1); if (n >= 15 && n % 3 === 0 && goals.length < 5) want(small.length + middle.length + floor(r() * large.length), 1);
  // Each size needs about two thirds of what the sizes before it could have eaten, so growth can never run dry.
  const steps: number[] = []; let last = 0; for (const s of SIZES.slice(0, -1)) { let sum = 0; for (const q of items) if (kinds[q.k].r <= s) sum += kinds[q.k].r ** 2; last = max(last + 0.01, min(sum * 0.92, steps.length ? max(last + 0.9 + s * 0.8, sum * 0.62) : 0.95)); steps.push(Math.round(last * 1000) / 1000); }
  if (flip) for (const q of items) { q.x = W - q.x; q.a = -q.a; }
  return { kinds, items, goals, steps, theme };
}

export type Event = { t: "in"; item: Item; goal: number; done: boolean; dx: number; dy: number } | { t: "grow" | "won" | "late" } | { t: "big"; item: Item };
export class Table {
  items: Item[]; goals: Goal[]; x = W / 2; y = H - 1.6; tx = W / 2; ty = H - 1.6; stage = 0; eaten = 0; pull = 0; begun = false; done = false; time: number; private awake = true;
  readonly L: Level; tell: (e: Event) => void;
  constructor(L: Level, time: number, tell: (e: Event) => void = () => {}, saved?: Plain) {
    this.L = L; this.time = time; this.tell = tell; this.items = L.items.map((q) => ({ ...q })); this.goals = L.goals.map((g) => ({ ...g }));
    if (saved) { const { items, got, ...rest } = saved; Object.assign(this, rest); this.items = items.map(([k, x, y, a]) => ({ k, x, y, a, vx: 0, vy: 0, va: 0 })); got.forEach((n, i) => { this.goals[i].got = n; }); }
  }
  plain(): Plain { const f = (v: number) => Math.round(v * 1000) / 1000; return { items: this.items.map((q) => [q.k, f(q.x), f(q.y), f(q.a)]), got: this.goals.map((g) => g.got), x: f(this.x), y: f(this.y), tx: f(this.tx), ty: f(this.ty), stage: this.stage, eaten: f(this.eaten), time: f(this.time), pull: f(this.pull), begun: this.begun }; }
  get R() { return SIZES[this.stage]; }
  fits(q: Item) { return this.L.kinds[q.k].r <= this.R; }
  /** How far on to the next size, 0 to 1. */
  get part() { const a = this.stage ? this.L.steps[this.stage - 1] : 0, b = this.L.steps[this.stage]; return b === undefined ? 1 : min(1, (this.eaten - a) / (b - a)); }
  get won() { return this.goals.every((g) => g.got >= g.need); }
  aim(x: number, y: number) { this.tx = min(W - 0.15, max(0.15, x)); this.ty = min(H - 0.15, max(0.15, y)); }
  get still() { return hypot(this.tx - this.x, this.ty - this.y) < 0.02; }

  step(fast = FAST) {
    if (this.done) return; const dt = TICK, { kinds } = this.L, R = this.R;
    this.time = max(0, this.time - dt); this.pull = max(0, this.pull - dt);
    const mx = this.tx - this.x, my = this.ty - this.y, far = hypot(mx, my), go = min(far, min(fast, far * 22 + 0.6) * dt); if (far > 1e-6) { this.x += (mx / far) * go; this.y += (my / far) * go; }
    let moving = go > 1e-4 || this.pull > 0; const gone: Item[] = [], slow = exp(-7 * dt);
    for (const q of this.items) {
      const r = kinds[q.k].r, dx = this.x - q.x, dy = this.y - q.y, d = hypot(dx, dy) || 1e-6, nx = dx / d, ny = dy / d;
      if (r <= R) {
        if (d < R - r * 0.12) { gone.push(q); continue; }
        // Past the rim it loses its footing and slides in by itself.
        if (d < R + r * 0.55) { const k = 1 - (d - R) / (r * 0.55); q.vx += nx * (14 + 50 * k) * dt; q.vy += ny * (14 + 50 * k) * dt; q.va += (nx * q.vy - ny * q.vx) * 0.3; moving = true; }
        else if (this.pull > 0 && d < REACH) { const k = 46 * (1 - d / (REACH * 1.25)); q.vx += nx * k * dt; q.vy += ny * k * dt; }
      } else if (d < R + r * 0.35 && go > 0.01) { q.vx -= nx * 5 * dt; q.vy -= ny * 5 * dt; q.va += sin(this.x * 9 + this.y * 7) * 3 * dt; if (d < r * 0.8) this.tell({ t: "big", item: q }); }
      if (q.vx || q.vy || q.va) { q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; q.vx *= slow; q.vy *= slow; q.va *= slow; if (abs(q.vx) + abs(q.vy) + abs(q.va) < 0.01) q.vx = q.vy = q.va = 0; else moving = true; }
    }
    if (gone.length) this.items = this.items.filter((q) => !gone.includes(q));
    if (moving || this.awake || gone.length) this.awake = part(this.items, kinds, 0.35);
    for (const q of gone) {
      const i = this.goals.findIndex((g) => g.k === q.k && g.got < g.need); if (i >= 0) this.goals[i].got++;
      this.eaten += kinds[q.k].r ** 2; this.tell({ t: "in", item: q, goal: i, done: i >= 0 && this.goals[i].got >= this.goals[i].need, dx: q.x - this.x, dy: q.y - this.y });
      while (this.stage < SIZES.length - 1 && this.eaten >= this.L.steps[this.stage]) { this.stage++; this.tell({ t: "grow" }); }
    }
    if (this.won) { this.done = true; this.tell({ t: "won" }); } else if (this.time <= 0) { this.done = true; this.tell({ t: "late" }); }
  }
  more(seconds: number) { this.time += seconds; this.done = false; }

  /** The best place to head for: wanted things that fit, rich heaps, and not too far. */
  best(): Item | null {
    const { kinds } = this.L; let top = -Infinity, at: Item | null = null; const wanted = this.goals.map((g) => (g.got < g.need ? g.k : -1)), grow = this.goals.some((g) => g.got < g.need && kinds[g.k].r > this.R);
    for (const q of this.items) {
      const r = kinds[q.k].r; if (r > this.R) continue; let v = (wanted.includes(q.k) ? 3 : 0) + (grow ? r * r * 5 : 0); if (!v) continue;
      for (const o of this.items) if (o !== q && abs(o.x - q.x) < 1 && abs(o.y - q.y) < 1 && this.fits(o)) v += (wanted.includes(o.k) ? 0.5 : 0) + (grow ? kinds[o.k].r ** 2 : 0);
      v /= 1.1 + hypot(q.x - this.x, q.y - this.y); if (v > top) { top = v; at = q; }
    }
    return at;
  }
}
export function which(n: number, checked: number) { if (n <= checked) return { n, flip: false }; const from = floor(checked / 2), i = n - checked - 1; return { n: from + 1 + (i % (checked - from)), flip: floor(i / (checked - from)) % 2 === 0 }; }
