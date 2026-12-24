// Rules of Gem Scythe. No imports, so check.mjs can play it in Node as it is.
// Things are thrown up from below (y grows downwards) and cut by a moving finger. The field is W wide and H high.

export type Kind = "gem" | "bomb" | "frost" | "frenzy" | "double" | "life" | "geode" | "perk";
export type Perk = "blade" | "true" | "purse" | "flow" | "frost" | "frenzy" | "pad" | "life";
export interface Piece { kind: Kind; /** Colour, or which of the two perks. */ g: number; x: number; y: number; vx: number; vy: number; r: number; a: number; spin: number; /** Pull downwards. */ pull: number; /** Dropping it costs nothing. */ free: boolean; /** Cuts so far, for geodes. */ cuts: number; /** Seconds since it was last cut. */ t: number }
export interface State {
  seed: number; W: number; H: number; t: number; zone: number; /** Seconds in this zone. */ zt: number; phase: "play" | "perk" | "over";
  list: Piece[]; due: { at: number; p: Piece }[]; /** Seconds until the next wave. */ wait: number;
  score: number; lives: number; /** Cut one after the other in one go. */ chain: number; since: number; /** Colour of all in the chain so far, or -1. */ same: number; cx: number; cy: number; best: number; cuts: number; truly: number;
  frost: number; frenzy: number; double: number; /** Nothing can be lost until this runs out. */ safe: number; geode: boolean; tick: number;
  perks: Perk[]; offer: Perk[];
}
export type Event = { k: "cut"; p: Piece; a: number; /** Distance of the cut from the middle, -1 to 1. */ off: number; truly: boolean; brave: boolean; points: number; /** Its place in the chain, from 1. */ n: number } | { k: "chop"; p: Piece; a: number } | { k: "burst"; p: Piece; points: number } | { k: "combo"; n: number; same: boolean; points: number; x: number; y: number } | { k: "bomb"; p: Piece; padded: boolean } | { k: "drop"; p: Piece } | { k: "zone" } | { k: "perks" } | { k: "throw"; bomb: boolean };

export const LIVES = 3, ZONE = 22, FROST = 4.5, FRENZY = 5, DOUBLE = 9, WINDOW = 0.3, GEODE = 3.2, PERKS: Perk[] = ["blade", "true", "purse", "flow", "frost", "frenzy", "pad", "life"];
const rnd = (s: State) => { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const f = (s: State, a: number, b: number) => a + (b - a) * rnd(s), int = (s: State, n: number) => Math.floor(rnd(s) * n), pick = <T>(s: State, l: T[]) => l[int(s, l.length)];
export const has = (s: State, p: Perk) => s.perks.reduce((n, x) => n + (x === p ? 1 : 0), 0);
/** One stone hangs there to begin with: the first swipe teaches the game. */
const hung = (W: number, H: number): Piece => ({ kind: "gem", g: 2, x: W / 2, y: H * 0.45, vx: 0, vy: -3, r: 1.3, a: 0, spin: 0.6, pull: 7, free: true, cuts: 0, t: 9 });
export const begin = (seed: number, W = 12, H = 20): State => ({ seed: seed | 0, W, H, t: 0, zone: 0, zt: 0, phase: "play", list: [hung(W, H)], due: [], wait: 1.1, score: 0, lives: LIVES, chain: 0, since: 9, same: -1, cx: 0, cy: 0, best: 0, cuts: 0, truly: 0, frost: 0, frenzy: 0, double: 0, safe: 0, geode: false, tick: 0, perks: [], offer: [] });
/** 0 at the start, 1 after two and a half minutes, and it never stops climbing. Each zone starts a little calmer than the last one ended. */
export const heat = (s: State) => { const at = (s.zone * ZONE + s.zt) / 150; return Math.max(0, at - (s.zt < 6 && s.zone ? 0.06 : 0)); };
const quick = (d: number) => Math.min(1.75, 1 + 0.3 * Math.min(1, d) + 0.12 * Math.max(0, d - 1));

/** Thrown so that it turns back at ax, ay, or as near to that as it can without touching a side on the way down. */
function lob(s: State, kind: Kind, from: number, ax: number, ay: number, speed: number): Piece {
  ax = (from + Math.min(s.W - 1, Math.max(1, 2 * ax - from))) / 2; const r = kind === "geode" ? 2 : kind === "bomb" ? 0.95 : 1.15, h = s.H + r - ay, up = (1.28 * Math.sqrt(h / (s.H * 0.75))) / speed, pull = (2 * h) / (up * up);
  return { kind, g: { gem: int(s, 8), bomb: 0, frost: 6, frenzy: 4, double: 7, life: 5, geode: 3, perk: 0 }[kind], x: from, y: s.H + r, vx: (ax - from) / up, vy: -pull * up, r, a: rnd(s) * 6.28, spin: f(s, -3, 3), pull, free: kind !== "gem", cuts: 0, t: 9 };
}
export interface Throw { /** Seconds until it leaves. */ at: number; p: Piece }
const air = (s: State): Throw[] => [...s.list.map((p) => ({ at: 0, p })), ...s.due];
type Shape = "line" | "slant" | "arch" | "volley" | "cross" | "fountain" | "pillar" | "ring";
/** One wave: when each piece leaves and how. */
function wave(s: State): Throw[] {
  const d = heat(s), z = s.zone, v = quick(d), mid = s.W / 2, span = s.W - 3, first = s.t < 5;
  const shapes: Shape[] = first ? ["volley"] : z < 1 ? ["volley", "line", "line", "slant"] : z < 2 ? ["volley", "line", "slant", "arch", "cross"] : z < 4 ? ["volley", "line", "arch", "cross", "fountain", "pillar", "slant"] : ["volley", "line", "arch", "cross", "cross", "fountain", "pillar", "ring", "slant", "volley"];
  const shape = pick(s, shapes), most = 2.2 + d * 3.2 + (shape === "line" || shape === "arch" ? 0.8 : 0), n = first ? (s.t < 2 ? 1 : 2) : Math.max(shape === "volley" ? 1 : 2, Math.min(8, Math.round(f(s, most * 0.55, most)))), top = f(s, s.H * 0.2, s.H * 0.36), g = int(s, 8), out: Throw[] = [], side = rnd(s) < 0.5 ? 1 : -1;
  const add = (at: number, from: number, ax: number, ay: number, kind: Kind = "gem") => { const p = lob(s, kind, from, Math.min(s.W - 1.1, Math.max(1.1, ax)), Math.max(1.4, ay), v); out.push({ at, p }); return p; }, wide = Math.min(span, n * 2.15);
  for (let i = 0; i < n; i++) {
    const q = n > 1 ? i / (n - 1) - 0.5 : 0, x = mid + q * wide;
    if (shape === "line") add(0, mid + q * wide * 0.8, x, top); else if (shape === "slant") add(0, mid + q * wide * 0.8, x, top + s.H * 0.07 + q * side * Math.min(6, n * 1.6)); else if (shape === "arch") add(0, mid + q * wide * 0.6, x, top + q * q * 14);
    else if (shape === "volley") add(i * Math.max(0.12, 0.34 - d * 0.14), f(s, 1.5, s.W - 1.5), f(s, 1.5, s.W - 1.5), f(s, s.H * 0.14, s.H * 0.42));
    else if (shape === "cross") { const left = i % 2 === 0; add(Math.floor(i / 2) * 0.3, left ? -0.2 : s.W + 0.2, left ? mid + 1.5 : mid - 1.5, top + i * 0.5); }
    else if (shape === "fountain") add(i * 0.1, mid, mid + q * span, top + Math.abs(q) * 6); else if (shape === "pillar") add(0, mid + side * span * 0.25, mid + side * span * 0.25, top + i * 2.05);
    else { const a = (i / n) * 6.283; add(0, mid + Math.cos(a) * 1.6, mid + Math.cos(a) * 2.6, s.H * 0.36 + Math.sin(a) * 2.6); }
  }
  // Some waves are all of one kind, which is worth watching for: a combo of one colour pays double.
  if (n > 2 && rnd(s) < 0.3) for (const q of out) q.p.g = g;
  const last = Math.max(...out.map((q) => q.at)), now = air(s);
  if (z > 0 || s.t > 16) {
    const bombs = rnd(s) < Math.min(0.8, 0.18 + z * 0.12) ? 1 + (z > 2 && rnd(s) < 0.4 ? 1 : 0) + (z > 5 && rnd(s) < 0.4 ? 1 : 0) : 0;
    for (let b = 0; b < bombs; b++) for (let tries = 0; tries < 12; tries++) {
      const q = { at: f(s, 0, last + 0.25), p: lob(s, "bomb", f(s, 1.5, s.W - 1.5), f(s, 1.5, s.W - 1.5), f(s, s.H * 0.16, s.H * 0.45), v) };
      if (fair(s.H, [...out, q], now)) { out.push(q); break; }
    }
  }
  // At most one special stone, on the side of a wave. Hearts come when they are needed.
  const roll = rnd(s); if (!first && z + s.zt / ZONE > 0.5 && s.frost + s.frenzy + s.double === 0) {
    const kind: Kind | null = s.lives < LIVES && roll < 0.05 ? "life" : roll < 0.1 ? "frost" : roll < 0.15 ? "frenzy" : roll < 0.2 ? "double" : null;
    if (kind) { const q = { at: last + 0.1, p: lob(s, kind, f(s, 1.5, s.W - 1.5), f(s, 2, s.W - 2), f(s, s.H * 0.15, s.H * 0.3), v * 1.08) }; if (fair(s.H, [...out, q], now)) out.push(q); }
  }
  return out;
}
const where = (q: { at: number; p: Piece }, t: number): [number, number] => { const u = t - q.at; return [q.p.x + q.p.vx * u, q.p.y + q.p.vy * u + (q.p.pull * u * u) / 2]; };
/** Can everything be cut without touching a bomb? Each stone must be well away from every bomb for `need` seconds or half its flight, above the lowest part of the field. old is what was in the air or on its way before. */
export function fair(H: number, l: Throw[], old: Throw[] = [], need = 0.4) {
  const fresh = l.filter((q) => q.p.kind === "bomb"), every = [...fresh, ...old.filter((q) => q.p.kind === "bomb")]; if (!every.length) return true;
  return [...l, ...(fresh.length ? old : [])].every((q) => {
    const bombs = l.includes(q) ? every : fresh; if (q.p.kind === "bomb") return true; let open = 0, all = 0;
    for (let t = q.at + 0.15; t < q.at + 4; t += 0.05) { const [x, y] = where(q, t); if (y > H - 1.5) { if (all) break; continue; } all += 0.05; if (bombs.every((b) => { const [u, w] = where(b, t); return t < b.at || Math.hypot(u - x, w - y) > q.p.r + b.p.r + 0.7; })) open += 0.05; }
    // What is about to leave had more than a second before.
    return all < 0.45 || open >= need * Math.min(1, all * 1.25);
  });
}
/** In a frenzy stones fly in from both sides, and nothing can be lost. */
function rush(s: State) { const left = rnd(s) < 0.5, p = lob(s, "gem", left ? -0.5 : s.W + 0.5, f(s, s.W * 0.2, s.W * 0.8), f(s, s.H * 0.16, s.H * 0.5), 1.15); p.free = true; s.list.push(p); }
function offers(s: State): Perk[] { const can = PERKS.filter((p) => (p === "life" ? s.lives < 5 : p === "pad" ? has(s, p) < 1 : has(s, p) < 2)), one = pick(s, can.filter((p) => p === "pad" || p === "life" || p === "blade" || p === "frost")), two = pick(s, can.filter((p) => p !== one && p !== "pad" && p !== "life")); /* Late in a long run everything may be owned: then more of what has no limit. */ const a = one ?? "purse", b = two ?? "true"; return rnd(s) < 0.5 ? [a, b] : [b, a]; }
/** The two stones to choose from hang still until one is cut. */
export const perkSpot = (s: State, i: number): [number, number] => [s.W / 2 + (i ? 1 : -1) * Math.min(3, s.W * 0.25), s.H * 0.42];

const out: Event[] = [];
/** Moves on by dt. The list is used again on the next call. */
export function step(s: State, dt: number): Event[] {
  out.length = 0; if (s.phase === "over") return out;
  const slow = s.frost > 0 ? 0.45 : 1, d = dt * slow, big = s.list.find((p) => p.kind === "geode" && p.t < 90);
  s.since += dt; if (s.chain && s.since > WINDOW * (1 + 0.35 * has(s, "flow"))) settle(s);
  if (s.phase === "perk") return out;
  s.t += dt; s.frost = Math.max(0, s.frost - dt); s.double = Math.max(0, s.double - dt); s.safe = Math.max(0, s.safe - dt);
  if (!big) s.zt += dt;
  for (let i = s.due.length - 1; i >= 0; i--) if ((s.due[i].at -= d) <= 0) { const [q] = s.due.splice(i, 1); s.list.push(q.p); out.push({ k: "throw", bomb: q.p.kind === "bomb" }); }
  if (s.frenzy > 0) { s.frenzy = Math.max(0, s.frenzy - dt); s.tick -= dt; if (s.tick <= 0 && s.frenzy > 0.6) { s.tick = 0.16; rush(s); } }
  else if (s.zt > ZONE) { if (!s.list.length && !s.due.length) { if (s.chain) settle(s); s.offer = offers(s); s.phase = "perk"; s.list = s.offer.map((_, i) => ({ kind: "perk", g: i, x: perkSpot(s, i)[0], y: perkSpot(s, i)[1], vx: 0, vy: 0, r: 1.7, a: 0, spin: 0, pull: 0, free: true, cuts: 0, t: 9 })); out.push({ k: "perks" }); return out; } }
  else if (!big && (s.wait -= d) <= 0) {
    // Every zone from the second on has one great geode, thrown into an empty field.
    if (s.zone > 0 && s.zt > 9 && !s.geode) { if (!s.list.length && !s.due.length) { s.geode = true; const p = lob(s, "geode", s.W / 2, s.W / 2, s.H * 0.4, 1.1); p.spin = 1; p.t = 0; s.list.push(p); s.wait = 1; } }
    else { let l = wave(s); for (let i = 0; i < 9 && !fair(s.H, l, air(s)); i++) l = wave(s);
      // Hardly ever: leave the bombs out, or wait until those in the air are gone.
      if (!fair(s.H, l, air(s))) l = l.filter((q) => q.p.kind !== "bomb"); if (!fair(s.H, l, air(s))) { s.wait = 0.3; l = []; } else { s.due.push(...l); s.wait = Math.max(...l.map((q) => q.at)) + Math.max(0.85, 1.75 - heat(s) * 0.55) * f(s, 0.8, 1.2); } }
  }
  for (const p of s.list) {
    if (p.kind === "geode" && p.t < 90) { p.t += dt; if (p.vy >= 0) { p.vx *= 0.94; p.vy *= 0.94; p.x += (s.W / 2 - p.x) * dt * 3; p.y += (s.H * 0.4 - p.y) * dt * 3; } else { p.y += p.vy * d; p.vy += p.pull * d; } p.a += p.spin * d; if (p.t > GEODE + 1.2) crack(s, p); continue; }
    p.t += dt; p.x += p.vx * d; p.y += p.vy * d + (p.pull * d * d) / 2; p.vy += p.pull * d; p.a += p.spin * d;
    if (p.x < p.r && p.vx < 0 && p.y < s.H - 1) p.vx = -p.vx * 0.6; else if (p.x > s.W - p.r && p.vx > 0 && p.y < s.H - 1) p.vx = -p.vx * 0.6;
  }
  for (let i = s.list.length - 1; i >= 0; i--) { const p = s.list[i]; if (p.vy > 0 && p.y > s.H + p.r + 0.2) { s.list.splice(i, 1); if (!p.free && s.safe <= 0 && s.frenzy <= 0) { s.lives--; s.safe = 0.7; out.push({ k: "drop", p }); if (s.lives <= 0) { s.phase = "over"; break; } } } }
  return out;
}
/** Pays for what was cut in one go. Three or more make a combo. */
function settle(s: State) { const n = s.chain, same = s.same >= 0; s.chain = 0; s.best = Math.max(s.best, n); if (n < 3) return; const points = Math.round(5 * n * (n - 1) * (1 + 0.5 * has(s, "purse"))) * (same ? 2 : 1) * (s.double > 0 ? 2 : 1); s.score += points; out.push({ k: "combo", n, same, points, x: s.cx, y: s.cy }); }
/** A finger has left the field: the chain ends soon. */
export const lift = (s: State) => { s.since = Math.max(s.since, WINDOW * 0.5); };
function crack(s: State, p: Piece) {
  const points = p.cuts * 15 * (s.double > 0 ? 2 : 1); s.score += points; p.t = 99; s.list.splice(s.list.indexOf(p), 1); out.push({ k: "burst", p, points });
  const n = Math.min(10, 3 + Math.floor(p.cuts / 2)); for (let i = 0; i < n; i++) { const q = lob(s, "gem", p.x, p.x, p.y, 1), a = (i / n) * 6.283; q.x = p.x + Math.cos(a); q.y = p.y + Math.sin(a); q.vx = Math.cos(a) * 4; q.vy = Math.sin(a) * 3 - 8; q.pull = 17; q.free = true; q.t = 0; s.list.push(q); } s.wait = 2;
}
export const reach = (s: State) => 0.12 + 0.2 * has(s, "blade");
/** The finger went from x0, y0 to x1, y1 in dt seconds. Things move in that time too, so the path is measured as seen from each of them, and nothing it crossed is missed. */
export function cut(s: State, x0: number, y0: number, x1: number, y1: number, dt: number): Event[] {
  out.length = 0; const gone = Math.hypot(x1 - x0, y1 - y0); if (s.phase === "over" || gone / Math.max(dt, 0.004) < 6) return out;
  const slow = s.phase === "perk" ? 0 : s.frost > 0 ? 0.45 : 1, hit: { p: Piece; u: number; off: number; a: number }[] = [];
  for (const p of s.list) {
    if (p.kind !== "geode" && p.t < 0.12) continue;
    const ax = x0 - (p.x - p.vx * dt * slow), ay = y0 - (p.y - p.vy * dt * slow), dx = x1 - p.x - ax, dy = y1 - p.y - ay, l = Math.max(1e-6, dx * dx + dy * dy), u = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / l)), near = Math.hypot(ax + dx * u, ay + dy * u);
    // Bombs are smaller to the blade than to the eye, stones a little larger.
    if (near < (p.kind === "bomb" ? p.r * 0.7 : p.r + reach(s))) hit.push({ p, u, off: (ax * dy - ay * dx) / Math.sqrt(l) / p.r, a: Math.atan2(dy, dx) });
  }
  hit.sort((a, b) => a.u - b.u);
  for (const { p, off, a } of hit) {
    if (p.kind === "geode") { if (p.t < 90 && s.since > 0.07) { p.cuts++; s.cuts++; s.since = 0; p.spin = -p.spin * 1.04; p.vx += Math.cos(a) * 1.2; p.vy = Math.max(0, p.vy); out.push({ k: "chop", p, a }); if (p.cuts >= 24) crack(s, p); } continue; }
    if (p.kind === "perk") { const i = s.list.indexOf(p), k = s.offer[i]; if (k === "life") s.lives = Math.min(8, s.lives + 1); else s.perks.push(k); out.push({ k: "cut", p, a, off, truly: false, brave: false, points: 0, n: 1 }); s.zone++; s.zt = 0; s.wait = 0.7; s.geode = false; s.phase = "play"; s.list = []; out.push({ k: "zone" }); return out; }
    if (p.kind === "bomb") {
      s.list.splice(s.list.indexOf(p), 1); const pad = s.perks.indexOf("pad");
      if (s.frenzy > 0 || s.safe > 0.7) continue;
      s.chain = 0; if (pad >= 0) s.perks.splice(pad, 1); else s.lives--; s.safe = 1.6; s.wait = 1.3; s.due = []; s.list = []; out.push({ k: "bomb", p, padded: pad >= 0 }); if (s.lives <= 0) s.phase = "over"; return out;
    }
    s.list.splice(s.list.indexOf(p), 1); s.cuts++; s.same = p.kind === "gem" && (!s.chain || s.same === p.g) ? p.g : -1; s.chain++; s.since = 0; s.cx = p.x; s.cy = p.y;
    const truly = p.kind === "gem" && Math.abs(off) < 0.22 + 0.14 * has(s, "true"), brave = s.list.some((b) => b.kind === "bomb" && Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r + 0.9), points = (10 + (truly ? 10 : 0) + (brave ? 25 : 0)) * (s.double > 0 ? 2 : 1);
    if (truly) s.truly++; s.score += points;
    if (p.kind === "frost") s.frost = FROST * (1 + 0.4 * has(s, "frost")); if (p.kind === "double") s.double = DOUBLE; if (p.kind === "life") s.lives = Math.min(5, s.lives + 1);
    if (p.kind === "frenzy") { s.frenzy = FRENZY * (1 + 0.35 * has(s, "frenzy")); s.tick = 0; s.due = []; s.wait = 1.6; s.list = s.list.filter((q) => q.kind !== "bomb"); for (const q of s.list) q.free = true; }
    out.push({ k: "cut", p, a, off, truly, brave, points, n: s.chain });
  }
  return out;
}
/** Carries on with one life and an empty field. */
export function rescue(s: State) { s.lives = 2; s.phase = "play"; s.list = []; s.due = []; s.wait = 0.6; s.safe = 2; s.chain = 0; s.since = 9; }
/** Fits the field to another screen. */
export function fit(s: State, W: number, H: number) { if (W === s.W && H === s.H) return; const x = W / s.W, y = H / s.H; for (const p of [...s.list, ...s.due.map((q) => q.p)]) { p.x *= x; p.vx *= x; p.y *= y; p.vy *= y; p.pull *= y; } s.W = W; s.H = H; if (s.phase === "perk") s.list.forEach((p, i) => ([p.x, p.y] = perkSpot(s, i))); }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), piece = (p: any) => !!p && ["gem", "bomb", "frost", "frenzy", "double", "life", "geode", "perk"].includes(p.kind) && Number.isInteger(p.g) && p.g >= 0 && p.g < 8 && [p.x, p.y, p.vx, p.vy, p.r, p.a, p.spin, p.pull, p.cuts, p.t].every(num) && p.r > 0 && typeof p.free === "boolean";
export const ok = (s: any): s is State => !!s && Number.isInteger(s.seed) && [s.W, s.H, s.t, s.zt, s.wait, s.score, s.chain, s.since, s.same, s.cx, s.cy, s.best, s.cuts, s.truly, s.frost, s.frenzy, s.double, s.safe, s.tick].every(num) && s.W > 4 && s.H > 4 && Number.isInteger(s.zone) && s.zone >= 0 && Number.isInteger(s.lives) && s.lives > 0 && s.lives < 9 && ["play", "perk"].includes(s.phase) && Array.isArray(s.list) && s.list.length < 200 && s.list.every(piece) && Array.isArray(s.due) && s.due.every((q: any) => num(q?.at) && piece(q.p)) && [s.perks, s.offer].every((l) => Array.isArray(l) && l.every((p) => PERKS.includes(p))) && typeof s.geode === "boolean" && (s.phase !== "perk" || (s.offer.length === 2 && s.list.length === 2));
