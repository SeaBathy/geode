// Rules of Ridge Run. No imports, so check.mjs can play it in Node as it is.
// The path lies on a grid and only ever leads along x (0) or z (1), so it can never cross itself.

export const AHEAD = 34, GRACE = 0.13, EXACT = 0.15;
export const GARDEN = 0, SPINE = 1, FORKS = 2, LEAPS = 3, PRISM = 4, BEAM = 5, RISING = 6, SWIFT = 7, KINDS = 8;
/** Gifts: a net that catches one fall, a little more room, less speed, light sooner, crystals worth more. */
export const NET = 0, BROAD = 1, EASY = 2, LIGHT = 3, RICH = 4, GIFTS = 5;
export const GLIDE = 4.5;

export interface Tile {
  x: number; z: number; /** Half its width. */ half: number;
  /** The way to leave it: 0, 1, or 2 for either. */
  go: 0 | 1 | 2;
  /** Cells from the start, the same for both sides of a fork. */
  n: number;
  /** 0 nothing, 1 a crystal, 2 a big one. */
  gem: 0 | 1 | 2; /** Crystals on a coloured lane take its colour; -1 for plain. */ hue: number; pad: 0 | 1; quick: 0 | 1; gift: number; side: 0 | 1; zone: number; /** A sign that gives the stone a new colour. */ dye: number;
}
export interface State {
  seed: number; x: number; z: number; dir: 0 | 1; score: number; far: number;
  tiles: Tile[]; at: { x: number; z: number; dir: 0 | 1; n: number };
  zone: number; kind: number; end: number; order: number[]; zones: { n: number; kind: number }[];
  /** Exact turns in a row. */
  streak: number; best: number; turns: number; gems: number; light: number; glides: number; glide: number; safe: number;
  /** Cells still to fly, and how many it was. */
  air: number; leap: number; tricks: number; hue: number; gifts: number[]; net: number; t: number;
}
export type Event = { type: "turn"; exact: boolean; streak: number } | { type: "gem"; x: number; z: number; big: boolean; hue: number; match: boolean; worth: number } | { type: "leap" } | { type: "trick"; n: number } | { type: "land"; tricks: number; worth: number } | { type: "dye"; hue: number } | { type: "gift"; gift: number } | { type: "zone"; kind: number; n: number } | { type: "glide" } | { type: "glideEnd" } | { type: "net" } | { type: "quick" } | { type: "fall" };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const whole = (s: State, a: number, b: number) => a + Math.floor(rnd(s) * (b - a + 1)), other = (d: 0 | 1): 0 | 1 => (d ? 0 : 1);

/** 0 at the start, 1 some 900 cells in, and slowly on. */
export const hard = (n: number) => 1 - Math.exp(-Math.max(0, n - 12) / 420) + Math.max(0, n) / 5200;
/** Cells a second. */
export const pace = (n: number) => 2.9 + 3.9 * (1 - Math.exp(-Math.max(0, n - 20) / 480)) + Math.max(0, n) / 560;
export const speed = (s: State) => pace(s.far) * 0.96 ** Math.min(3, s.gifts[EASY]) * (s.glide > 0 ? 1.55 : 1) * (s.air > 0 ? 1.08 : 1) * (zoneAt(s) === BEAM ? 0.86 : 1) * (on(s)?.quick ? 1.28 : 1);
export const grace = (s: State) => GRACE + 0.04 * Math.min(3, s.gifts[BROAD]);
export const times = (s: State) => Math.min(5, 1 + Math.floor(s.streak / 5));
export const need = (s: State) => Math.max(14, 24 + 4 * Math.min(8, s.glides) - 6 * s.gifts[LIGHT]);
export const zoneAt = (s: State) => { let k = s.zones[0].kind; for (const z of s.zones) if (z.n <= s.far) k = z.kind; return k; };

export function begin(seed: number): State {
  const s: State = { seed: seed | 0, x: 0, z: 0, dir: 1, score: 0, far: 0, tiles: [], at: { x: 0, z: -3, dir: 1, n: -3 }, zone: 0, kind: GARDEN, end: 60, order: [], zones: [{ n: -9, kind: GARDEN }], streak: 0, best: 0, turns: 0, gems: 0, light: 0, glides: 0, glide: 0, safe: 0, air: 0, leap: 0, tricks: 0, hue: 0, gifts: Array(GIFTS).fill(0), net: 0, t: 0 };
  put(s, s.at.x, s.at.z, 1, -3); run(s, 8); grow(s); return s;
}

// ---- the path -------------------------------------------------------------------------------------

function put(s: State, x: number, z: number, go: 0 | 1 | 2, n: number, more: Partial<Tile> = {}) {
  const t: Tile = { x, z, half: s.kind === BEAM ? 0.4 : 0.5, go, n, gem: 0, hue: -1, pad: 0, quick: 0, gift: -1, side: 0, zone: s.kind, dye: -1, ...more }; s.tiles.push(t); return t;
}
/** Goes on for n cells the way it was going. */
function run(s: State, n: number, more: Partial<Tile> = {}) { const list: Tile[] = [], a = s.at; for (let i = 0; i < n; i++) { if (a.dir) a.z++; else a.x++; a.n++; list.push(put(s, a.x, a.z, a.dir, a.n, more)); } return list; }
const last = (s: State) => { let i = s.tiles.length - 1; while (s.tiles[i].side) i--; return s.tiles[i]; };
function corner(s: State) { const d = other(s.at.dir); last(s).go = d; s.at.dir = d; }
/** Two ways round a block that meet again at its far corner. a goes on straight, b turns at once. Steps makes b a staircase of that many cells a step. */
function split(s: State, size: number, steps: number, a: (t: Tile, i: number) => void, b: (t: Tile, i: number) => void) {
  const { x, z, dir, n } = s.at, e = other(dir), cell = (p: number, q: number) => (dir ? [x + q, z + p] : [x + p, z + q]) as [number, number];
  last(s).go = 2;
  for (let i = 1; i < size * 2; i++) { const p = Math.min(i, size), q = Math.max(0, i - size), [cx, cz] = cell(p, q); a(put(s, cx, cz, i >= size ? e : dir, n + i), i); }
  if (!steps) for (let i = 1; i < size * 2; i++) { const q = Math.min(i, size), p = Math.max(0, i - size), [cx, cz] = cell(p, q); b(put(s, cx, cz, i >= size ? dir : e, n + i), i); }
  else { let p = 0, q = 0; for (let i = 1; i < size * 2; i++) { const way = Math.floor((i - 1) / steps) % 2; if (way) p++; else q++; const next = Math.floor(i / steps) % 2; const [cx, cz] = cell(p, q); b(put(s, cx, cz, next ? dir : e, n + i), i); } }
  const [mx, mz] = cell(size, size), out = rnd(s) < 0.5 ? dir : e; put(s, mx, mz, out, n + size * 2); s.at = { x: mx, z: mz, dir: out, n: n + size * 2 };
}
/** Soft ground on both sides, for the beginning. */
function broaden(s: State, list: Tile[]) { for (const t of list) { const d = s.at.dir; if (!s.tiles.some((q) => q.x === t.x + (d ? 1 : 0) && q.z === t.z + (d ? 0 : 1))) s.tiles.push({ ...t, x: t.x + (d ? 1 : 0), z: t.z + (d ? 0 : 1), side: 1, gem: 0, pad: 0 }); } }

function grow(s: State) {
  while (s.at.n < s.far + AHEAD) {
    const k = Math.min(1.4, hard(s.at.n)), v = pace(s.at.n), least = Math.max(2, Math.ceil(v * 0.33)), n = whole(s, least, least + 3), r = rnd(s);
    if (s.at.n > s.end) { gate(s); continue; }
    corner(s);
    if (s.kind === GARDEN) {
      // Turning late is forgiven while the ground is broad.
      const c = last(s), wide = s.at.n < 48, l = run(s, n + 1); if (wide) s.tiles.push({ ...c, x: c.x + (s.at.dir ? 1 : 0), z: c.z + (s.at.dir ? 0 : 1), n: c.n + 1, side: 1, gem: 0 }); if (r < 0.5) l[whole(s, 0, l.length - 2)].gem = 1; if (wide || r < 0.4) broaden(s, l.slice(wide ? 0 : 1, -1));
    }
    else if (s.kind === FORKS && r < 0.5) { run(s, 3); const size = least * 3; split(s, size, least, (t, i) => { if (i === Math.floor(size / 2)) t.gem = 1; }, (t, i) => { if (i % 2) t.gem = i % 6 === 5 ? 2 : 1; }); run(s, 2 + least); }
    else if (s.kind === PRISM && r < 0.55) {
      // A sign gives the stone a colour; soon there is a lane in that colour and one in another.
      const c = whole(s, 0, 2), l = run(s, 3 + least); l[0].dye = c; const d = (c + whole(s, 1, 2)) % 3, first = rnd(s) < 0.5, size = least + 2, lane = (hue: number) => (t: Tile, i: number) => { t.hue = hue; if (i % 2 && i < size * 2 - 1) t.gem = 1; };
      split(s, size, 0, lane(first ? c : d), lane(first ? d : c)); run(s, 2 + least);
    } else if (s.kind === LEAPS && r < 0.6) { const l = run(s, 2 + Math.ceil(v * 0.2)); l[l.length - 1].pad = 1; const g = whole(s, 3, 4 + Math.round(k)); if (s.at.dir) s.at.z += g; else s.at.x += g; s.at.n += g; run(s, 3 + Math.ceil(v * 0.45)).slice(1, 3).forEach((t) => (t.gem = 1)); }
    else if (s.kind === SWIFT && r < 0.5) { const l = run(s, 8 + whole(s, 0, 3), { quick: 1 }); l.forEach((t, i) => { if (i > 1 && i < l.length - 2 && i % 2) t.gem = 1; if (i > l.length - 4) t.quick = 0; }); }
    else {
      const l = run(s, n); if (r < 0.55) l[whole(s, 0, l.length - 1)].gem = 1;
      // A big one just past the corner: turn at the last moment, or leave it.
      if (rnd(s) < 0.16 + 0.1 * k) { const t = l[l.length - 1], q = s.at.dir ? { x: t.x, z: t.z + 1 } : { x: t.x + 1, z: t.z }; s.tiles.push({ ...t, ...q, n: t.n + 1, go: other(s.at.dir), gem: 2, side: 1, half: 0.36 }); }
    }
  }
}
const deck = (s: State) => { const d = s.zone < 5 ? [FORKS, LEAPS, PRISM, SPINE] : [SPINE, FORKS, LEAPS, PRISM, BEAM, RISING, SWIFT]; if (s.zone === 4) d.splice(0, 4, SWIFT, RISING, BEAM); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } if (d[0] === s.kind) d.push(d.shift()!); return d; };
/** The end of a zone: two ways, a gift on each. */
function gate(s: State) {
  corner(s); run(s, 4); const size = Math.max(4, Math.ceil(pace(s.at.n) * 0.75)), g1 = rnd(s) < 0.5 ? NET : whole(s, BROAD, EASY), g2 = whole(s, LIGHT, RICH), flip = rnd(s) < 0.5, set = (g: number) => (t: Tile, i: number) => { if (i === size) t.gift = g; };
  s.kind = SPINE; split(s, size, 0, set(flip ? g1 : g2), set(flip ? g2 : g1)); s.zone++;
  if (!s.order.length) s.order = deck(s); s.kind = s.order.shift()!; s.zones.push({ n: s.at.n, kind: s.kind }); run(s, 4 + Math.ceil(pace(s.at.n) * 0.3)); s.end = s.at.n + 80 + Math.min(40, s.zone * 5);
}
function forget(s: State) { s.tiles = s.tiles.filter((t) => t.n > s.far - 9); while (s.zones.length > 1 && s.zones[1].n < s.far - 9) s.zones.shift(); }

// ---- playing ----------------------------------------------------------------------------------------

/** The tile the stone is on: the nearest, if it is near enough. */
export function on(s: State, more = grace(s)): Tile | null {
  let best: Tile | null = null, near = 9; for (const t of s.tiles) { const dx = Math.abs(s.x - t.x), dz = Math.abs(s.z - t.z); if (dx > 1 || dz > 1) continue; const d = Math.max(dx - t.half, dz - t.half); if (d <= more && Math.max(dx, dz) + (t.side ? 0.02 : 0) < near) { near = Math.max(dx, dz) + (t.side ? 0.02 : 0); best = t; } } return best;
}
/** How far past the middle of its tile the stone is, along the way it goes. */
export const past = (s: State, t: Tile) => (s.dir ? s.z - t.z : s.x - t.x);

/** One tap. */
export function tap(s: State, out: Event[]) {
  if (s.glide > 0) return;
  if (s.air > 0) { s.tricks++; out.push({ type: "trick", n: s.tricks }); return; }
  const t = on(s);
  // For a moment after a pause or a fall the stone looks after itself, and a tap that came too late does no harm.
  if (s.safe > 0 && t && !t.side && t.go === s.dir) return; s.turns++;
  const exact = !!t && !t.side && t.go !== s.dir && Math.abs(past(s, t)) < EXACT; turn(s, t, exact);
  s.streak = exact ? s.streak + 1 : 0; s.best = Math.max(s.best, s.streak); if (exact) s.score += Math.min(10, s.streak); out.push({ type: "turn", exact, streak: s.streak });
}
/** An exact turn puts the stone on the middle line. */
function turn(s: State, t: Tile | null, exact: boolean) { if (exact && t) { if (s.dir) s.z = t.z; else s.x = t.x; } s.dir = other(s.dir); }

export function step(s: State, dt: number, out: Event[]) {
  s.t += dt; if (s.safe > 0) s.safe = Math.max(0, s.safe - dt);
  const go = speed(s) * dt, was = s.far; if (s.dir) s.z += go; else s.x += go; s.score += go;
  // An exact turn moves the stone a little, so the way come is always read off the grid.
  s.far = Math.max(was, s.x + s.z);
  for (const z of s.zones) if (z.n > was && z.n <= s.far) { s.score += 25; out.push({ type: "zone", kind: z.kind, n: s.zone }); }
  if (s.air > 0) { if ((s.air -= go) > 0) return; s.air = 0; const worth = (5 + s.tricks * 5) * times(s); s.score += worth; out.push({ type: "land", tricks: s.tricks, worth }); s.tricks = 0; }
  if (s.glide > 0 && (s.glide -= dt) <= 0) { s.glide = 0; s.safe = Math.max(s.safe, 0.5); out.push({ type: "glideEnd" }); }

  let t = on(s, s.safe > 0 ? 0.6 : undefined);
  if (!t) {
    if (s.gifts[NET] > 0 || s.safe > 0) { if (s.safe <= 0) { s.gifts[NET]--; s.net++; out.push({ type: "net" }); } back(s); t = on(s); if (!t) return; } else { out.push({ type: "fall" }); return; }
  }
  // By itself while it glides, and for a moment after being caught.
  if ((s.glide > 0 || s.safe > 0) && !t.side && t.go !== 2 && t.go !== s.dir && past(s, t) >= (s.glide > 0 ? 0 : 0.4)) turn(s, t, true);
  if (s.glide > 0) { const q = s.dir ? "x" : "z"; s[q] += (t[q] - s[q]) * Math.min(1, dt * 14); if (t.go === 2 && !s.leap && past(s, t) >= 0) { s.leap = t.n; if (rnd(s) < 0.5) turn(s, t, true); } if (t.go !== 2) s.leap = 0; }
  if (t.quick && past(s, t) > 0 && past(s, t) <= go) out.push({ type: "quick" });
  if (t.pad && past(s, t) >= 0) { t.pad = 0; let n = 1; while (n < 9 && !s.tiles.some((q) => q.n === t!.n + n && q.x === (s.dir ? t!.x : t!.x + n) && q.z === (s.dir ? t!.z + n : t!.z))) n++; s.air = n + 0.35; s.tricks = 0; out.push({ type: "leap" }); }
  if (t.dye >= 0) { s.hue = t.dye; t.dye = -1; out.push({ type: "dye", hue: s.hue }); }
  if (t.gift >= 0) { const g = t.gift; s.gifts[g]++; for (const q of s.tiles) if (q.gift >= 0 && q.n === t.n) q.gift = -1; out.push({ type: "gift", gift: g }); }
  for (const q of s.tiles) if (q.gem && Math.abs(q.x - s.x) < 0.64 && Math.abs(q.z - s.z) < 0.64) {
    const match = q.hue >= 0 && q.hue === s.hue, worth = (q.gem === 2 ? 10 : 3) * times(s) * (match ? 2 : 1) + 2 * Math.min(4, s.gifts[RICH]); s.score += worth; s.gems++; out.push({ type: "gem", x: q.x, z: q.z, big: q.gem === 2, hue: q.hue, match, worth });
    if (s.glide <= 0) { s.light += (q.gem === 2 ? 3 : 1) + (match ? 1 : 0); if (s.light >= need(s)) { s.light = 0; s.glides++; s.glide = GLIDE; out.push({ type: "glide" }); } } q.gem = 0;
  }
  if (s.at.n < s.far + AHEAD) { grow(s); forget(s); }
}
/** Puts the stone back on the path where it left it, going the right way. */
function back(s: State) {
  let best = s.tiles[0], near = 1e9; for (const t of s.tiles) { if (t.side || t.n > s.far + 1) continue; const d = (t.x - s.x) ** 2 + (t.z - s.z) ** 2; if (d < near) { near = d; best = t; } }
  s.x = best.x; s.z = best.z; s.dir = best.go === 2 ? s.dir : best.go; s.far = best.n; s.safe = 1.1; s.streak = 0; s.air = 0;
}
export function rescue(s: State) { back(s); s.safe = 2; s.glide = 0; s.light = Math.max(s.light, Math.floor(need(s) / 2)); }

/** True when a tap now would be a good turn. bold takes the turn at a fork. */
export function due(s: State, bold: boolean, early = 0): boolean {
  if (s.glide > 0 || s.air > 0) return false; const t = on(s); if (!t || t.side) return false;
  return (t.go === 2 ? bold : t.go !== s.dir) && past(s, t) >= -early;
}

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && ["seed", "x", "z", "dir", "score", "far", "zone", "kind", "end", "streak", "best", "turns", "gems", "light", "glides", "glide", "safe", "air", "leap", "tricks", "hue", "net", "t"].every((k) => num(s[k])) && Array.isArray(s.tiles) && s.tiles.length > 10 && s.tiles.length < 600 && s.tiles.every((t: any) => t && ["x", "z", "half", "go", "n", "gem", "hue", "pad", "quick", "gift", "side", "zone", "dye"].every((k) => num(t[k])) && t.zone >= 0 && t.zone < KINDS) && s.at && ["x", "z", "dir", "n"].every((k) => num(s.at[k])) && Array.isArray(s.order) && s.order.every(num) && Array.isArray(s.gifts) && s.gifts.length === GIFTS && s.gifts.every(num) && Array.isArray(s.zones) && s.zones.length > 0 && s.zones.every((z: any) => num(z?.n) && z.kind >= 0 && z.kind < KINDS);
