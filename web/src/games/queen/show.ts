// Turns the steps of a move into things to see. The rules play a whole move at once; here every piece gets its own
// timetable, so a column starts to fall while the burst beside it still flies, a cascade begins as soon as its own
// pieces have landed, and the next swap can be made while the last pieces are still coming down.
import * as r from "./rules";
import type { Thing } from "./view";

export const SWAP = 0, BACK = 1, FALL = 2, MIX = 3, JOIN = 4;
/** One leg of a piece's way, in cells. */
export interface Leg { k: number; t0: number; t1: number; x0: number; y0: number; x1: number; y1: number; /** Falls: corner points after the start, and the whole length. */ way: number[] | null; len: number }
export interface Actor { p: number; born: number; /** Grows in from nothing. */ pop: boolean; die: number; /** Leaves by joining a special being made. */ join: boolean; legs: Leg[]; x: number; y: number; landed: number; hard: number; /** Shown trembling from here until it goes. */ marked: number }
export interface Cue { t: number; f: () => void }
/** What the timetable tells the game to show. Times are its own; each is called when it is due. */
export interface Stage {
  burst(i: number, was: number, k: number, chain: number): void; swallow(i: number, p: number): void; made(i: number, p: number): void; turned(i: number, p: number): void;
  fx(f: r.Fx, reach: (j: number) => number, t: number): void; beam(from: number, to: number, t: number, len: number): void;
  box(i: number, left: number): void; vase(i: number, left: number): void; clam(i: number, how: number): void; vine(i: number, grown: boolean): void; chain(i: number): void; ink(i: number): void; carpet(i: number, k: number): void; out(i: number, a: Actor): void;
  chain0(n: number, cells: number[], big: boolean): void; mix(): void; tide(to: number): void;
}

const G = 64, VMAX = 20, TACC = VMAX / G, DACC = (G * TACC * TACC) / 2;
export const fallen = (t: number) => (t < TACC ? (G * t * t) / 2 : DACC + VMAX * (t - TACC));
const fallTime = (d: number) => (d < DACC ? Math.sqrt((2 * d) / G) : TACC + (d - DACC) / VMAX);
/** The rules count 0.03 s a cell along a lance; a little slower reads better. */
const SLOW = 1.3, HOLD = 0.035;

export class Show {
  now = 0;
  /** Everything in motion or at rest, in no order; and who will stand where once all is done. */
  actors: Actor[] = []; slot: (Actor | null)[] = []; busy: Float64Array;
  cues: Cue[] = [];
  /** From here on only falls are left, so the next move may be made; and when the last thing has landed. */
  open = 0; end = 0;
  private tops: number[];
  constructor(private L: r.Level, private on: Stage) { const n = L.w * L.h; this.busy = new Float64Array(n); this.tops = Array.from({ length: L.w }, (_, x) => { let y = 0; while (y < L.h && !L.cells[y * L.w + x]) y++; return y; }); }
  topOf(x: number) { return this.tops[x]; }
  get idle() { return this.now >= this.end && !this.cues.length; }

  /** The board as it stands, at once. */
  place(p: number[]) {
    this.cues.length = 0; this.actors = []; this.busy.fill(0); this.open = this.end = this.now;
    this.slot = p.map((q, i) => { if (!r.movable(q)) return null; const a = this.actor(q, i % this.L.w, Math.floor(i / this.L.w)); this.actors.push(a); return a; });
  }
  private actor(p: number, x: number, y: number, born = -1, pop = false): Actor { return { p, born, pop, die: Infinity, join: false, legs: [], x, y, landed: -9, hard: 0, marked: Infinity }; }
  cue(t: number, f: () => void) { let i = this.cues.length; while (i > 0 && this.cues[i - 1].t > t) i--; this.cues.splice(i, 0, { t, f }); }
  /** Moves the clock on and calls what is due. */
  run(dt: number) {
    this.now += dt; while (this.cues.length && this.cues[0].t <= this.now) this.cues.shift()!.f();
    let dead = false; for (const a of this.actors) if (a.die + 0.14 < this.now) { dead = true; break; } if (dead) this.actors = this.actors.filter((a) => a.die + 0.14 >= this.now);
  }
  /** Every piece drops in from above, column after column. */
  dropIn() { const { w, h } = this.L; this.slot.forEach((a, i) => { if (!a) return; const x = i % w, y = Math.floor(i / w), t0 = this.now + 0.05 + x * 0.035 + (h - 1 - y) * 0.03; this.fall(a, t0, [x, y], x, this.tops[x] - 1 - (h - y) * 0.15, i); }); }
  private fall(a: Actor, t0: number, way: number[], x0: number, y0: number, to: number) {
    let len = 0, x = x0, y = y0; for (let k = 0; k < way.length; k += 2) { len += Math.hypot(way[k] - x, way[k + 1] - y); x = way[k]; y = way[k + 1]; }
    const t1 = t0 + fallTime(len); a.legs.push({ k: FALL, t0, t1, x0, y0, x1: x, y1: y, way, len }); this.busy[to] = t1; this.end = Math.max(this.end, t1); return t1;
  }
  private leg(a: Actor, k: number, t0: number, len: number, x0: number, y0: number, x1: number, y1: number) { a.legs.push({ k, t0, t1: t0 + len, x0, y0, x1, y1, way: null, len: 0 }); this.end = Math.max(this.end, t0 + len); }

  /** Two pieces trade places, from where the finger has already pulled the first (dx, dy in cells). */
  swap(a: number, b: number, good: boolean, dx = 0, dy = 0) {
    const w = this.L.w, A = this.slot[a], B = this.slot[b], t = this.now, len = good ? 0.13 : 0.24, ax = a % w, ay = Math.floor(a / w), bx = b % w, by = Math.floor(b / w);
    if (A) this.leg(A, good ? SWAP : BACK, t, len, ax + dx, ay + dy, bx, by); if (B) this.leg(B, good ? SWAP : BACK, t, len, bx - dx, by - dy, ax, ay);
    if (!good) { this.busy[a] = this.busy[b] = t + len; return; }
    if (A) { A.x = bx; A.y = by; } if (B) { B.x = ax; B.y = ay; } this.slot[a] = B; this.slot[b] = A; this.busy[a] = this.busy[b] = t + len; this.open = Math.max(this.open, t + len);
  }

  /** Lays out the steps of a move and gives back when each begins. `lead` waits first, such as for two specials drawing together. */
  plan(steps: r.Step[], lead = 0, gap = 0): number[] {
    const when: number[] = []; let base = this.now + lead, n = 0;
    for (const st of steps) { const t = this.step(st, n, base); when.push(t); base = gap ? t + gap : t; if (st.gone.length) n++; }
    return when;
  }
  /** One step; gives back when it began. */
  private step(st: r.Step, n: number, base: number): number {
    const { L, busy, slot, on } = this, { w, h } = L, N = w * h, turned = st.turned ?? [], vases = st.vases ?? [], clams = st.clams ?? [], drops = st.drops ?? [], cut = st.vines?.cut ?? [], grown = st.vines?.grown ?? [];
    // Pieces changing places all over: a shuffle.
    if (!st.gone.length && !st.fx.length && st.fall.some(([i, , fy]) => fy > Math.floor(i / w)) || (!st.gone.length && st.made.length && !st.fall.length && !st.fx.length)) return this.mix(st, base);
    let t0 = base; const feel = (i: number) => { if (i >= 0 && i < N && busy[i] + HOLD > t0) t0 = busy[i] + HOLD; };
    const pure = !st.fx.length && !turned.length, goneAt = new Map<number, number>(), from = new Map<number, number>();
    const madeHere = new Map(st.made), quiet = !st.gone.length && !drops.some((q) => q[1] < 0);
    if (quiet) { t0 = Math.max(t0, this.end - 0.05); }
    const comp = new Map<number, number>();
    if (pure && !quiet) {
      // Each match starts as soon as its own pieces are down.
      const set = new Map<number, number>(); for (const [i, was] of st.gone) set.set(i, r.colour(was)); for (const [i] of st.made) if (!set.has(i)) set.set(i, r.colour(slot[i]?.p ?? -1));
      for (const i of set.keys()) {
        if (comp.has(i)) continue; const todo = [i], c = set.get(i)!, all: number[] = []; comp.set(i, 0);
        while (todo.length) { const j = todo.pop()!, x = j % w; all.push(j); for (const k of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (k >= 0 && k < N && !comp.has(k) && set.get(k) === c) { comp.set(k, 0); todo.push(k); } }
        let t = base; for (const j of all) t = Math.max(t, busy[j] + HOLD); for (const j of all) comp.set(j, t);
      }
      for (const [i] of st.gone) from.set(i, comp.get(i)!); let first = Infinity; for (const t of comp.values()) first = Math.min(first, t); t0 = Number.isFinite(first) ? first : t0; for (const [i, to] of drops) if (to < 0 && !comp.size) feel(i);
    } else { for (const [i] of st.gone) feel(i); for (const [i] of st.boxes) feel(i); for (const [i] of vases) feel(i); for (const i of st.chains) feel(i); }
    for (const [i, , dl] of st.gone) goneAt.set(i, (from.get(i) ?? t0) + dl * SLOW);

    const fxAt = (i: number) => goneAt.get(i) ?? t0;
    /** When a cell that is hit but not cleared feels it. */
    const hitAt = (j: number) => {
      const x = j % w, y = Math.floor(j / w); let t = Infinity;
      for (const [k, g] of goneAt) if (Math.abs((k % w) - x) + Math.abs(Math.floor(k / w) - y) === 1) t = Math.min(t, g + 0.03);
      if (st.fx.length) { let q = Infinity; for (const f of st.fx) { const fx = f.i % w, fy = Math.floor(f.i / w), s = fxAt(f.i); if (f.k === "row" && Math.abs(y - fy) <= f.r) q = Math.min(q, s + Math.abs(x - fx) * 0.03 * SLOW); else if (f.k === "col" && Math.abs(x - fx) <= f.r) q = Math.min(q, s + Math.abs(y - fy) * 0.03 * SLOW); else if (f.k === "bomb" && Math.max(Math.abs(x - fx), Math.abs(y - fy)) <= f.r) q = Math.min(q, s + 0.08); else if (f.k === "dart" && f.r && f.to === j) q = Math.min(q, s + 0.45 * SLOW); else if (f.k === "prism" && f.r < 0) q = Math.min(q, s + (0.15 + Math.hypot(x - fx, y - fy) * 0.04) * SLOW); } if (q < Infinity) return q; }
      return t < Infinity ? t : t0;
    };
    const clear = new Float64Array(N); let last = t0;
    const free = (i: number, t: number) => { clear[i] = Math.max(clear[i], t); last = Math.max(last, t); };

    // Gems that change into specials just before the blast.
    for (const [i, p] of turned) { const t = Math.max(t0, (goneAt.get(i) ?? t0 + 0.3) - 0.24); const a = slot[i]; this.cue(t, () => { if (a) a.p = p; on.turned(i, p); }); }
    // Specials going off.
    for (const f of st.fx) { const t = f.k === "dart" && f.r ? fxAt(f.i) : fxAt(f.i), flown = f.k === "dart" && f.r ? Math.max(0.3, (goneAt.get(f.to) ?? t + 0.45 * SLOW) - t) : 0; this.cue(t, () => on.fx(f, fxAt, flown)); }
    const orb = st.fx.find((f) => f.k === "prism");
    // Pieces leave: into the special they make, or in a burst.
    const homes = st.made.map(([i, p]) => ({ i, p, c: r.kind(p) === r.PRISM ? r.colour(slot[i]?.p ?? -1) : r.colour(p), t: comp.get(i) ?? goneAt.get(i) ?? t0 }));
    const mine = new Map<number, number>();
    if (pure) for (const m of homes) { const todo = [m.i], seen = new Set(todo), c = r.colour(slot[m.i]?.p ?? -1); while (todo.length) { const j = todo.pop()!, x = j % w; for (const k of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (k >= 0 && k < N && !seen.has(k) && goneAt.has(k) && r.colour(slot[k]?.p ?? -1) === c) { seen.add(k); todo.push(k); mine.set(k, m.i); } } }
    const groups = new Map<number, number[]>(); let order = 0;
    for (const [i, was] of st.gone) {
      const t = goneAt.get(i)!, a = slot[i], home = mine.get(i); slot[i] = null;
      if (pure) { const key = Math.round((comp.get(i) ?? t) * 100); (groups.get(key) ?? groups.set(key, []).get(key)!).push(i); }
      if (home !== undefined && a) { a.join = true; a.die = t + 0.15; this.leg(a, JOIN, t, 0.15, i % w, Math.floor(i / w), home % w, Math.floor(home / w)); free(i, t + 0.1); this.cue(t + 0.15, () => on.swallow(i, was)); continue; }
      const isOrb = orb && (i === orb.i || i === orb.to) && r.kind(was) === r.PRISM; let die = t;
      if (isOrb && orb!.r >= 0) { die = t; for (const g of goneAt.values()) die = Math.max(die, g - 0.05); die = Math.min(die, t + 1.1); }
      if (a) { a.die = die; if (orb && orb.r >= 0 && !isOrb && r.colour(was) === orb.r) { a.marked = Math.max(t0, t - 0.2); this.cue(a.marked - 0.02, () => on.beam(orb.i, i, a.marked, t - a.marked + 0.08)); } }
      const k = order++; this.cue(die, () => on.burst(i, was, k, n)); free(i, die + 0.065);
    }
    if (pure) for (const [key, cells] of groups) this.cue(key / 100, () => on.chain0(n, cells, false)); else if (st.gone.length) this.cue(t0, () => on.chain0(n, st.gone.map((g) => g[0]), true));
    for (const m of homes) {
      const old = slot[m.i], t = m.t + 0.14; if (old) old.die = t - 0.13; if (old) old.join = true;
      const a = this.actor(m.p, m.i % w, Math.floor(m.i / w), t, true); this.actors.push(a); slot[m.i] = a; busy[m.i] = t + 0.13; this.end = Math.max(this.end, t + 0.2); last = Math.max(last, t); this.cue(t, () => on.made(m.i, m.p));
    }
    // What stood in the way.
    for (const [i, left] of st.boxes) { const t = hitAt(i); this.cue(t, () => on.box(i, left)); if (!left) free(i, t + 0.08); else last = Math.max(last, t); }
    for (const [i, left] of vases) { const t = hitAt(i); this.cue(t, () => on.vase(i, left)); if (!left) free(i, t + 0.08); else last = Math.max(last, t); }
    for (const i of cut) { const t = hitAt(i); this.cue(t, () => on.vine(i, false)); free(i, t + 0.08); }
    for (const [i, how] of clams) { const t = how < 0 ? hitAt(i) : t0 + 0.04; this.cue(t, () => on.clam(i, how)); if (how < 0) free(i, t + 0.12); else last = Math.max(last, t); }
    for (const i of st.chains) { const t = goneAt.get(i) ?? hitAt(i); this.cue(t, () => on.chain(i)); last = Math.max(last, t); }
    for (const i of st.lawn) this.cue(goneAt.get(i) ?? (madeHere.has(i) ? homes.find((m) => m.i === i)!.t : hitAt(i)), () => on.ink(i));
    st.grass.forEach((i, k) => this.cue((goneAt.get(i) ?? comp.get(i) ?? hitAt(i)) + 0.05, () => on.carpet(i, k)));
    grown.forEach((i) => { const a = slot[i]; slot[i] = null; if (a) { a.join = true; a.die = t0 + 0.2; } this.cue(t0 + 0.05, () => on.vine(i, true)); busy[i] = t0 + 0.35; last = Math.max(last, t0 + 0.35); this.end = Math.max(this.end, last); });
    for (const [i, to] of drops) if (to < 0) { const a = slot[i]; slot[i] = null; if (a) { const t = Math.max(t0, busy[i] + HOLD); a.die = t; a.join = true; this.cue(t, () => on.out(i, a)); free(i, t + 0.1); } }
    if (st.tide !== undefined) this.cue(quiet ? t0 + 0.05 : t0 + 0.15, () => on.tide(st.tide!));
    this.open = Math.max(this.open, last); this.end = Math.max(this.end, last + 0.05);

    // Then the falls, from the bottom of each column up, each a moment after the one below it.
    const list: [number, number, number][] = [...st.fall.map(([i, x, y]) => [i, x, y] as [number, number, number]), ...drops.filter((q) => q[1] >= 0).map(([a, b]) => [b, a % w, Math.floor(a / w)] as [number, number, number])].sort((a, b) => b[0] - a[0]);
    const was = [...slot], began = new Float64Array(w).fill(-1), downAt = new Float64Array(w).fill(-1); for (const [, x, y] of list) if (y >= this.tops[x]) slot[y * w + x] = null;
    for (const [i, fx, fy] of list) {
      const x = i % w, y = Math.floor(i / w), inside2 = fy >= this.tops[fx]; let a = inside2 ? was[fy * w + fx] : null, t = inside2 ? busy[fy * w + fx] : t0;
      if (!a) { a = this.actor(st.after[i], fx, fy); this.actors.push(a); a.born = -1; }
      for (let v = Math.max(0, fy + 1); v <= y; v++) { t = Math.max(t, clear[v * w + fx]); if (fx !== x) t = Math.max(t, clear[v * w + x]); }
      if (began[x] >= 0) t = Math.max(t, began[x] + 0.024); began[x] = t;
      const way = this.way(st.after, fx, fy, x, y), q = this.fall(a, t, way, fx, fy, i);
      if (q < downAt[x] + 0.02) { const leg = a.legs.at(-1)!, late = downAt[x] + 0.02 - q; leg.t0 += late; leg.t1 += late; busy[i] = leg.t1; this.end = Math.max(this.end, leg.t1); }
      downAt[x] = busy[i]; a.x = x; a.y = y; slot[i] = a;
    }
    // Whatever happened, everyone ends where the rules say.
    for (let i = 0; i < N; i++) { const p = st.after[i], a = slot[i]; if (!r.movable(p)) { if (a) { a.die = Math.min(a.die, this.end); slot[i] = null; } } else if (!a) { const q = this.actor(p, i % w, Math.floor(i / w), last, true); this.actors.push(q); slot[i] = q; } else if (a.p !== p && !turned.some((q) => q[0] === i)) { const q = a; this.cue(this.end, () => { q.p = p; }); } }
    return t0;
  }
  /** The corners a piece rounds on its way down: straight as far as it can, then slantwise past a blocker. */
  private way(after: number[], fx: number, fy: number, x: number, y: number): number[] {
    if (fx === x) return [x, y]; const { w } = this.L, out: number[] = []; let u = fx, v = fy;
    for (let guard = 0; guard < 40 && (u !== x || v !== y); guard++) {
      const side = Math.sign(x - u), below = (v + 1) * w + u, stuck = v + 1 >= 0 && (r.isBlocker(after[below]) || v + 1 > y);
      if (u === x) { out.push(x, y); break; } if (!stuck && y - (v + 1) >= Math.abs(x - u)) { v++; continue; } if (out.at(-1) !== v || out.at(-2) !== u) if (v !== fy || u !== fx) out.push(u, v); u += side; v = Math.min(y, v + 1); out.push(u, v);
    }
    if (out.at(-2) !== x || out.at(-1) !== y) out.push(x, y); return out;
  }
  private mix(st: r.Step, base: number) {
    const { w } = this.L, t = Math.max(base, this.end) + 0.12, was = [...this.slot]; this.cue(t, () => this.on.mix());
    for (const [i, x, y] of st.fall) { const a = was[y * w + x]; if (!a) continue; this.leg(a, MIX, t, 0.62, x, y, i % w, Math.floor(i / w)); this.slot[i] = a; a.x = i % w; a.y = Math.floor(i / w); this.busy[i] = t + 0.62; }
    for (const [i, p] of st.made) { const a = this.slot[i]; if (a) this.cue(t + 0.3, () => { a.p = p; }); }
    this.open = Math.max(this.open, t + 0.62); this.end = Math.max(this.end, t + 0.62); return t;
  }
}
export const THING_OF_BOX: Thing[] = ["hat1", "hat1", "hat2", "hat3"];
