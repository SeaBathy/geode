// Bubble Pop rules: pure data, no drawing. Lengths are in bubbles: one bubble is 1 across.
// Rows take turns to hold nine and eight, each nestled between the two above. Cell = row * 9 + column.

export const W = 9, ROWS = 12, STEP = Math.sqrt(3) / 2;
export const COLOURS = [0, 4, 2, 1, 7, 3];
/** Where shots leave from. */
export const FROM: [number, number] = [W / 2, 0.5 + ROWS * STEP + 1.35];
export const LOW = 0.13; // flattest shot, in radians above level

export interface State { g: number[]; now: number; next: number; seed: number; shots: number; used: number }
const real = (r: number, c: number) => r >= 0 && r < ROWS && c >= 0 && c < W - (r % 2);
export const at = (i: number): [number, number] => { const r = Math.floor(i / W); return [(i % W) + 0.5 + (r % 2) / 2, 0.5 + r * STEP]; };
export const around: number[][] = Array.from({ length: W * ROWS }, (_, i) => { const r = Math.floor(i / W), c = i % W, s = r % 2 ? 0 : -1; return real(r, c) ? ([[r, c - 1], [r, c + 1], [r - 1, c + s], [r - 1, c + s + 1], [r + 1, c + s], [r + 1, c + s + 1]] as const).filter(([a, b]) => real(a, b)).map(([a, b]) => a * W + b) : []; });

function roll(s: { seed: number }) { s.seed = (s.seed + 0x9e3779b9) | 0; let t = s.seed ^ (s.seed >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }
/** Only colours still on the board are ever handed out. */
function offer(s: State) { const left = [...new Set(s.g.filter((c) => c >= 0))].sort(); return left.length ? left[Math.floor(roll(s) * left.length)] : s.now; }

/** Bubbles joined to the ceiling. */
function held(g: number[]) { const on = new Set<number>(); for (let c = 0; c < W; c++) if (g[c] >= 0) on.add(c); for (const i of on) for (const j of around[i]) if (g[j] >= 0) on.add(j); return on; }

export function make(n: number, random: () => number, shots: number[]): State {
  const size = shots.length, e = size && n > size ? size / 2 + 1 + ((n - 1) % (size / 2)) : n;
  const colours = e < 6 ? 3 : e < 25 ? 4 : e < 60 ? 4 + (e % 2) : 5 + (e % 4 === 0 ? 1 : 0), rows = e === 1 ? 4 : Math.min(9, 5 + Math.floor(e / 14)), clump = e === 1 ? 0.45 : Math.max(0.38, 0.6 - e * 0.003);
  const bag = [...COLOURS]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  const g: number[] = Array(W * ROWS).fill(-1), shape = e < 4 ? 0 : Math.floor(random() * 7);
  for (let i = 0; i < W * rows; i++) {
    const r = Math.floor(i / W), [x] = at(i), u = Math.abs(x - W / 2);
    if (!real(r, i % W)) continue;
    const keep = [true, u < 4.6 - Math.max(0, r - 2) * 0.55, u > Math.max(0, r - 2) * 0.42, r < 3 || u % 2.4 < 1.5, r < 2 || (r + Math.round(x)) % 5 > 0, r < rows - 2 || u > 2.4, r % 4 !== 3 || u > 3 || u < 1][shape];
    if (!keep) continue;
    const kin = around[i].filter((j) => j < i && g[j] >= 0);
    g[i] = kin.length && random() < clump ? g[kin[Math.floor(random() * kin.length)]] : bag[Math.floor(random() * colours)];
  }
  const on = held(g); g.forEach((_, i) => { if (!on.has(i)) g[i] = -1; });
  const s: State = { g, now: 0, next: 0, seed: Math.floor(random() * 2 ** 32) | 0, shots: shots[e - 1] ?? 99, used: 0 };
  s.now = offer(s); s.next = offer(s);
  return s;
}

/** Flies a shot: the corners of its path and the cell it comes to rest in, or -1 if it has nowhere to stay. */
export function fly(g: number[], angle: number): { path: [number, number][]; to: number } {
  let [x, y] = FROM, dx = Math.cos(angle) * 0.06;
  const dy = -Math.sin(angle) * 0.06, path: [number, number][] = [[x, y]];
  for (let n = 0; n < 3000; n++) {
    x += dx; y += dy;
    if (x < 0.5) { x = 1 - x; dx = -dx; path.push([0.5, y]); } else if (x > W - 0.5) { x = 2 * W - 1 - x; dx = -dx; path.push([W - 0.5, y]); }
    const r = Math.round((y - 0.5) / STEP);
    let stop = y <= 0.5;
    for (let q = r - 1; q <= r + 1 && !stop; q++) { if (q < 0 || q >= ROWS) continue; const c = Math.round(x - 0.5 - (q % 2) / 2); for (let k = c - 1; k <= c + 1; k++) if (real(q, k) && g[q * W + k] >= 0) { const [a, b] = at(q * W + k); if ((a - x) ** 2 + (b - y) ** 2 < 0.74) { stop = true; break; } } }
    if (!stop) continue;
    let to = -1, near = 1.3;
    for (let q = Math.max(0, r - 1); q <= Math.min(ROWS - 1, r + 1); q++) for (let k = 0; k < W; k++) { const i = q * W + k; if (!real(q, k) || g[i] >= 0 || (q > 0 && !around[i].some((j) => g[j] >= 0))) continue; const [a, b] = at(i), e = Math.hypot(a - x, b - y); if (e < near) { near = e; to = i; } }
    path.push(to < 0 ? [x, y] : at(to));
    return { path, to };
  }
  return { path, to: -1 };
}

/** What a bubble of colour c does on landing in a cell: the group that pops, nearest first, and everything left hanging. */
export function land(g: number[], to: number, c: number): { g: number[]; pop: number[]; drop: number[] } {
  const n = [...g]; n[to] = c;
  const group = [to], seen = new Set(group);
  for (const i of group) for (const j of around[i]) if (n[j] === c && !seen.has(j)) { seen.add(j); group.push(j); }
  if (group.length < 3) return { g: n, pop: [], drop: [] };
  for (const i of group) n[i] = -1;
  const on = held(n), drop: number[] = [];
  for (let i = 0; i < n.length; i++) if (n[i] >= 0 && !on.has(i)) { drop.push(i); n[i] = -1; }
  return { g: n, pop: group, drop };
}

export function fire(s: State, to: number): { s: State; pop: number[]; drop: number[] } {
  const l = to < 0 ? { g: s.g, pop: [], drop: [] } : land(s.g, to, s.now), n: State = { ...s, g: l.g, shots: s.shots - 1, used: s.used + 1, now: s.next };
  n.next = offer(n);
  if (!n.g.includes(n.now)) n.now = offer(n);
  return { s: n, pop: l.pop, drop: l.drop };
}
/** Every bubble of the loaded colour goes, and whatever hung from them. Costs no shot. */
export function burst(s: State): { s: State; pop: number[]; drop: number[] } {
  const g = [...s.g], pop = g.flatMap((c, i) => (c === s.now ? [i] : [])), drop: number[] = [];
  for (const i of pop) g[i] = -1;
  const on = held(g);
  for (let i = 0; i < g.length; i++) if (g[i] >= 0 && !on.has(i)) { drop.push(i); g[i] = -1; }
  const n: State = { ...s, g };
  if (n.g.some((c) => c >= 0)) { if (!n.g.includes(n.next)) n.next = offer(n); if (!n.g.includes(n.now)) n.now = offer(n); }
  return { s: n, pop, drop };
}
export const won = (s: State) => s.g.every((c) => c < 0);

/** The best shot with either bubble. Wants shots that still land in the same place if the aim is a little off. */
export function best(s: State, fine = 130): { angle: number; swap: boolean } | null {
  const shots = Array.from({ length: fine }, (_, i) => { const angle = LOW + ((Math.PI - 2 * LOW) * (i + 0.5)) / fine; return { angle, to: fly(s.g, angle).to }; }), worth = new Map<number, number>();
  let top = -Infinity, out: { angle: number; swap: boolean } | null = null;
  shots.forEach(({ angle, to }, i) => {
    if (to < 0) return;
    const safe = (shots[i - 1]?.to === to ? 1 : 0) + (shots[i + 1]?.to === to ? 1 : 0);
    for (const swap of s.next === s.now ? [false] : [false, true]) {
      const key = to * 2 + (swap ? 1 : 0); let v = worth.get(key);
      if (v === undefined) {
        const c = swap ? s.next : s.now, l = land(s.g, to, c);
        if (l.pop.length) v = 10 + l.pop.length + l.drop.length * 1.6 - Math.floor(to / W) * 0.25;
        else { const kin = around[to].filter((j) => s.g[j] === c); v = kin.length * 4 - around[to].filter((j) => s.g[j] >= 0 && s.g[j] !== c).length * 0.7 - Math.floor(to / W) * 0.4; }
        worth.set(key, v);
      }
      const q = v + safe * 0.9 - (swap ? 0.05 : 0);
      if (q > top) { top = q; out = { angle, swap }; }
    }
  });
  return out;
}
