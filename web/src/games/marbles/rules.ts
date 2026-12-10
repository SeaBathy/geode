// Marble Loop: the rolling chain, worked out in fixed ticks, and a player that aims ahead. Lengths are in the units of tracks.ts.
import type { Course } from "./tracks";

export const D = 0.86, TICK = 1 / 120, FLY = 24, PLAIN = 0, SLOW = 1, BACK = 2, BOMB = 3, DANGER = 0.78;
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export function seeded(seed: string | number) {
  let h = 2166136261;
  for (const c of `${seed}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
}

/** A smooth curve through the points, measured along its length. */
export class Track {
  readonly length: number; readonly from: [number, number]; readonly line: [number, number][] = []; private static GAP = 0.05;
  constructor(course: Course, flip: number) {
    const turn = ([x, y]: [number, number]): [number, number] => [flip & 1 ? 10 - x : x, flip & 2 ? 15 - y : y], p = course.points.map(turn), fine: [number, number][] = [];
    this.from = turn(course.from);
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], e = p[min(p.length - 1, i + 2)];
      for (let k = 0; k < 60; k++) { const t = k / 60, f = (m: 0 | 1) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * t * t * t); fine.push([f(0), f(1)]); }
    }
    fine.push(p[p.length - 1]); this.line.push(fine[0]); let left = Track.GAP;
    for (let i = 1; i < fine.length; i++) { let [x, y] = fine[i - 1]; const [a, b] = fine[i]; let l = hypot(a - x, b - y); while (l >= left) { x += ((a - x) * left) / l; y += ((b - y) * left) / l; l -= left; left = Track.GAP; this.line.push([x, y]); } left -= l; }
    this.length = (this.line.length - 1) * Track.GAP;
  }
  at(s: number): [number, number] { const q = min(max(s, 0), this.length - 1e-6) / Track.GAP, i = floor(q), t = q - i, [a, b] = this.line[i], [c, d] = this.line[i + 1], k = s < 0 ? s / Track.GAP : t; return [a + (c - a) * k, b + (d - b) * k]; }
  way(s: number): number { const [a, b] = this.at(s - 0.1), [c, d] = this.at(s + 0.1); return atan2(d - b, c - a); }
}

/** c colour, k kind, s place along the track, w how far it has pushed its way in, p how fast it is being pulled back. */
export interface Marble { c: number; k: number; s: number; w: number; p: number }
export interface Shot { x: number; y: number; dx: number; dy: number; c: number; bolt: boolean }
export interface Level { course: number; flip: number; colours: number[]; many: number; speed: number; special: number; pairs: number; seed: string }

const COLOURS = [2, 0, 4, 1, 3, 6];
export function level(n: number, courses: number, speed: number): Level {
  const r = seeded(`marble loop ${n}`), easy = n % 5 === 1 && n > 5, kinds = n <= 2 ? 3 : n <= 18 ? 4 : n <= 70 || easy ? (n % 4 === 0 || n > 40 ? 5 : 4) : n % 6 === 0 ? 6 : 5;
  // Every course comes up once before any comes back, then in another way round.
  return { course: (n - 1) % courses, flip: floor((n - 1) / courses) % 4, colours: COLOURS.slice(0, kinds), many: n === 1 ? 24 : min(72, 30 + floor(n * 0.5)) - (easy ? 8 : 0), speed, special: n < 3 ? 0 : 0.07 + 0.02 * r(), pairs: max(0.3, 0.58 - n * 0.003), seed: `marble loop ${n}` };
}
export interface Plain { m: [number, number, number, number][]; now: number; next: number; draws: number; slow: number; back: number; retreat: number; rolled: boolean; fired: number; scared: boolean; shots: Shot[] }
export type Event = { t: "pop"; list: { c: number; k: number; x: number; y: number }[]; chain: number; x: number; y: number } | { t: "in" | "meet"; x: number; y: number } | { t: "miss"; bolt: boolean } | { t: "bolt"; c: number } | { t: "lost" | "won" };

export class Game {
  m: Marble[] = []; shots: Shot[] = []; now = 0; next = 0; draws = 0; slow = 0; back = 0; retreat = 0; kick = 0; rolled = false; fired = 0; scared = false; chain = 0; done = false;
  readonly L: Level; readonly track: Track; tell: (e: Event) => void;
  constructor(L: Level, track: Track, tell: (e: Event) => void = () => {}, saved?: Plain) {
    this.L = L; this.track = track; this.tell = tell;
    if (saved) { Object.assign(this, { now: saved.now, next: saved.next, draws: saved.draws, slow: saved.slow, back: saved.back, retreat: saved.retreat, rolled: saved.rolled, fired: saved.fired, scared: saved.scared }); this.m = saved.m.map(([c, k, s, w]) => ({ c, k, s, w, p: 0 })); this.shots = saved.shots.map((q) => ({ ...q })); return; }
    const r = seeded(L.seed); let c = -1, run = 0;
    for (let i = 0; i < L.many; i++) {
      if (c < 0 || r() > L.pairs || run >= 2) { let q = c; while (q === c) q = L.colours[floor(r() * L.colours.length)]; c = q; run = 1; } else run++;
      this.m.push({ c, k: i > 3 && r() < L.special ? 1 + floor(r() * 3) : PLAIN, s: -1 - i * D, w: 1, p: 0 });
    }
    this.now = this.draw(); this.next = this.draw();
  }
  plain(): Plain { const f = (x: number) => Math.round(x * 1e4) / 1e4; return { m: this.m.map((q) => [q.c, q.k, f(q.s), f(q.w)]), now: this.now, next: this.next, draws: this.draws, slow: f(this.slow), back: f(this.back), retreat: f(this.retreat), rolled: this.rolled, fired: this.fired, scared: this.scared, shots: this.shots.map((q) => ({ ...q })) }; }

  /** The next colour to fire: always one that can be used, most often from near the front. */
  private draw() { const r = seeded(`${this.L.seed} ${this.draws++}`), seen = this.m.filter((q) => q.s > 0), from = (seen.length ? seen : this.m).slice(0, 16); return from.length ? from[floor(r() * from.length)].c : this.L.colours[0]; }
  private fit() { const has = (c: number) => this.m.some((q) => q.c === c); if (!this.m.length) return; if (!has(this.now)) this.now = this.draw(); if (!has(this.next)) this.next = this.draw(); }
  swap() { [this.now, this.next] = [this.next, this.now]; }
  fire(angle: number, bolt = false) {
    const [x, y] = this.track.from; this.shots.push({ x, y, dx: cos(angle), dy: sin(angle), c: this.now, bolt }); this.fired++; this.chain = 0;
    if (!bolt) { this.now = this.next; this.next = this.draw(); }
  }
  get front() { return this.m.length ? this.m[0].s / this.track.length : 0; }
  /** How far the chain rolls in before play begins. */
  get entry() { return min(0.36, (this.L.many * D * 0.8) / this.track.length) * this.track.length; }
  pace() {
    if (!this.rolled) return min(15, max(this.L.speed, (this.entry - this.m[0].s) * 3.2));
    const f = this.front; return this.back > 0 ? -2.4 : this.L.speed * (this.slow > 0 ? 0.3 : 1) * (f > 0.92 ? 0.4 : f > DANGER ? 0.6 : f < 0.3 && this.slow <= 0 ? 1 + 5 * min(1, (0.3 - f) / 0.2) : 1); // hurries while there is little to shoot at
  }
  private need(i: number) { return (D * (this.m[i - 1].w + this.m[i].w)) / 2; }
  private touch(i: number) { return this.m[i - 1].s - this.m[i].s < this.need(i) + 0.03; }

  step() {
    const { m } = this, dt = TICK; if (this.done || !m.length) return;
    if (this.retreat > 0) { const q = min(this.retreat, 16 * dt); this.retreat = q < this.retreat ? this.retreat - q : 0; for (const b of m) b.s -= q; }
    else {
      const v = this.pace(); this.slow = max(0, this.slow - dt); this.back = max(0, this.back - dt);
      if (!this.rolled && m[0].s >= this.entry - 0.05) this.rolled = true;
      if (v > 0) m[m.length - 1].s += v * dt; else if (m[0].s > 1) for (const b of m) b.s += v * dt;
      if (this.kick > 0.05) { if (m[0].s > 1) for (const b of m) b.s -= this.kick * dt; this.kick *= 1 - 5 * dt; } else this.kick = 0;
    }
    for (const b of m) if (b.w < 1) b.w = min(1, b.w + dt / 0.1);
    for (let i = m.length - 1; i > 0; i--) { const q = m[i].s + this.need(i); if (m[i - 1].s < q) m[i - 1].s = q; }
    // Two ends of one colour pull together across a gap.
    for (let i = m.length - 1; i > 0; i--) {
      const a = m[i - 1], gap = a.s - m[i].s - this.need(i);
      if (gap <= 0.03 || a.c !== m[i].c || m[i].s < 0) { if (a.p && gap <= 0.03) { a.p = 0; const [x, y] = this.track.at(a.s); if (!this.match(i, true)) this.tell({ t: "meet", x, y }); return; } a.p = 0; continue; }
      a.p = min(17, max(2, a.p + 34 * dt)); const q = min(gap, a.p * dt); let j = i - 1; for (;;) { const more = j > 0 && this.touch(j); m[j].s -= q; if (!more) break; j--; }
    }
    this.fly();
    for (let i = 0; i < m.length; i++) if (m[i].p === -1 && m[i].w >= 1) { m[i].p = 0; this.match(i, false); break; }
    if (!this.m.length) return;
    if (this.front > DANGER && this.rolled) this.scared = true;
    if (this.m[0].s >= this.track.length && !this.retreat) { this.done = true; this.tell({ t: "lost" }); }
  }
  private fly() {
    for (let n = this.shots.length - 1; n >= 0; n--) {
      const q = this.shots[n]; q.x += q.dx * FLY * TICK; q.y += q.dy * FLY * TICK;
      const i = this.struck(q.x, q.y);
      if (i < 0) { if (q.x < -1 || q.y < -1 || q.x > 11 || q.y > 16) { this.shots.splice(n, 1); this.tell({ t: "miss", bolt: q.bolt }); } continue; }
      this.shots.splice(n, 1);
      if (q.bolt) { const c = this.m[i].c; this.tell({ t: "bolt", c }); this.burst(this.m.map((b, k) => (b.c === c && b.s > 0 ? k : -1)).filter((k) => k >= 0)); continue; }
      const at = this.ahead(i, q.x, q.y) ? i : i + 1, s = this.m[i].s + (at === i ? 0.5 : -0.5) * D;
      this.m.splice(at, 0, { c: q.c, k: PLAIN, s, w: 0.02, p: -1 }); this.tell({ t: "in", x: q.x, y: q.y });
    }
  }
  private struck(x: number, y: number) { let at = -1, near = D * 0.96; for (let i = 0; i < this.m.length; i++) { const s = this.m[i].s; if (s < 0.1) break; const [a, b] = this.track.at(s); if (abs(a - x) > D || abs(b - y) > D) continue; const l = hypot(a - x, b - y); if (l < near) { near = l; at = i; } } return at; }
  private ahead(i: number, x: number, y: number) { const s = this.m[i].s, [a, b] = this.track.at(s), w = this.track.way(s); return (x - a) * cos(w) + (y - b) * sin(w) > 0; }
  private run(i: number) { const { m } = this; let a = i, b = i; while (a > 0 && m[a - 1].c === m[i].c && this.touch(a)) a--; while (b < m.length - 1 && m[b + 1].c === m[i].c && this.touch(b + 1)) b++; return [a, b]; }
  private match(i: number, pulled: boolean) {
    const [a, b] = this.run(i); if (b - a < 2) return false;
    if (pulled) this.kick = 3 + this.chain;
    this.burst(Array.from({ length: b - a + 1 }, (_, k) => a + k)); return true;
  }
  private burst(list: number[]) {
    const gone = new Set(list), all = [...list];
    for (let n = 0; n < all.length; n++) { const q = this.m[all[n]]; if (q.k === SLOW) this.slow = 7; else if (q.k === BACK) this.back = 2.2; else if (q.k === BOMB) { const [x, y] = this.track.at(q.s); this.m.forEach((b, i) => { if (gone.has(i) || b.s < 0) return; const [a, e] = this.track.at(b.s); if (hypot(a - x, e - y) < 2.1) { gone.add(i); all.push(i); } }); } }
    const out = all.map((i) => { const q = this.m[i], [x, y] = this.track.at(q.s); return { c: q.c, k: q.k, x, y }; }), mid = out[floor((list.length - 1) / 2)] ?? { x: 5, y: 7 };
    this.m = this.m.filter((_, i) => !gone.has(i)); this.chain++; this.tell({ t: "pop", list: out, chain: this.chain, x: mid.x, y: mid.y }); this.fit();
    if (!this.m.length) { this.done = true; this.tell({ t: "won" }); }
  }
  /** Rolls everything well back down the track. */
  rescue() { this.done = false; this.slow = 4; this.back = 0; this.kick = 0; this.retreat = max(6, (this.m[0]?.s ?? 0) - this.track.length * 0.4); }

  /** What a marble fired this way would touch, allowing for how far the chain rolls meanwhile. */
  look(angle: number): { i: number; ahead: boolean; x: number; y: number } | null {
    const [fx, fy] = this.track.from, dx = cos(angle), dy = sin(angle), { m } = this, v = this.retreat ? 0 : this.pace(); let best: { i: number; ahead: boolean; x: number; y: number } | null = null, near = 99, moving = m.length - 1;
    while (moving > 0 && this.touch(moving)) moving--;
    for (let i = 0; i < m.length && m[i].s > 0.1; i++) {
      let [a, b] = this.track.at(m[i].s); const rolls = v < 0 || i >= moving; if (rolls) [a, b] = this.track.at(m[i].s + (v * hypot(a - fx, b - fy)) / FLY);
      const t = (a - fx) * dx + (b - fy) * dy, o = (a - fx) * dy - (b - fy) * dx, z = D * 0.94; if (t < 0 || abs(o) > z) continue;
      const hit = t - Math.sqrt(z * z - o * o); if (hit >= near) continue; near = hit; const x = fx + dx * hit, y = fy + dy * hit, w = this.track.way(m[i].s); best = { i, ahead: (x - a) * cos(w) + (y - b) * sin(w) > 0, x, y };
    }
    return best;
  }
  /** What firing colour c there would be worth: a burst, a burst that sets off another, or a pair to build on. */
  private value(h: { i: number; ahead: boolean }, c: number) {
    const { m } = this; let a = h.ahead ? h.i : h.i + 1, b = a - 1; const hi = a; // the new marble sits between b and a, counting from the front
    while (b >= 0 && m[b].c === c && (b + 1 >= m.length || b + 1 === hi || this.touch(b + 1))) b--; while (a < m.length && m[a].c === c && (a === hi || this.touch(a))) a++;
    const n = a - b - 1, front = m[h.i].s / this.track.length; let v = 0;
    if (n >= 2) { v = 10 + n * 2 + front * 5; for (let k = b + 1; k < a; k++) if (m[k].k) v += m[k].k === BOMB ? 8 : 5; let x = b, y = a, bonus = 9; while (x >= 0 && y < m.length && m[x].c === m[y].c && m[y].s > 0) { const q = m[x].c; let t = 0; while (x >= 0 && m[x].c === q) { x--; t++; } while (y < m.length && m[y].c === q) { y++; t++; } if (t < 3) { v += 2; break; } v += bonus + t; bonus += 4; } }
    else if (n === 1) v = 5 + front * 3; else v = 0.5 + (h.i === 0 ? -1 : 0) - front;
    return v;
  }
  best(): { angle: number; swap: boolean } | null {
    const N = 220, hits = Array.from({ length: N }, (_, i) => this.look((i * 2 * PI) / N)); let top = -9, out: { angle: number; swap: boolean } | null = null;
    for (const swap of [false, true]) { const v = hits.map((h) => (h ? this.value(h, swap ? this.next : this.now) : -9)); for (let i = 0; i < N; i++) { const l = v[(i + N - 1) % N], q = v[(i + 1) % N], w = v[i] * 0.6 + min(l, v[i]) * 0.2 + min(q, v[i]) * 0.2 - (swap ? 0.8 : 0); if (v[i] > -9 && w > top) { top = w; out = { angle: (i * 2 * PI) / N, swap }; } } }
    return out;
  }
}
/** Level beyond the checked ones come round again, turned another way. */
export function which(n: number, checked: number) { if (n <= checked) return { n, turn: 0 }; const from = floor(checked / 2), i = n - checked - 1; return { n: from + 1 + (i % (checked - from)), turn: 1 + (floor(i / (checked - from)) % 3) }; }
