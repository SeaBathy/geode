// Spot Three without a screen: how a little world is laid out, where things hide in it, and the tray. Pure and without imports.

/** One picture on a sheet. b and s: x, y, w, h on the sheet, then its corner from the foot of the thing and its size, in map pixels. */
export type Box = [number, number, number, number, number, number, number, number];
export interface Sprite { b: Box; /** Its shadow. */ s?: Box; /** What is solid: first column, first row, columns, rows in hex. */ m?: [number, number, number, string]; /** Places on top where something can stand. */ p?: [number, number][] }
export type Sheet = Record<string, Sprite>;
export interface Put { n: string; x: number; y: number; /** Nearer things have a higher one and cover the rest. */ z: number; /** Which thing to find, or -1. */ i: number }
export interface Item { k: number; x: number; y: number }
export interface Level { theme: string; w: number; h: number; ground: Put[]; puts: Put[]; items: Item[]; goals: [k: number, n: number][]; time: number }
export interface State { /** Things taken, in order. */ gone: number[]; tray: number[]; /** Seconds played, and seconds given. */ used: number; extra: number }

export const SLOTS = 7;
/** In the order of public/spot/icons.webp. */
export const KINDS = ["anchor", "ball", "balloon_toy", "bee", "bell", "boot", "cactus", "camera", "cat", "chest", "clock", "crab", "crown", "cupcake", "donut", "drum", "duck", "fish", "gift", "guitar", "heart", "icecream", "ladybird", "lantern", "mushroom", "owl", "penguin", "pig", "pumpkin", "robot", "rocket", "snail", "snowman_toy", "star", "teapot", "tophat", "trophy", "turtle", "umbrella", "whale"];
/** Sets that look alike from far away: never two of them in one level's goals. */
const ALIKE = [["cactus", "turtle"], ["heart", "ladybird", "crab", "mushroom"], ["bell", "crown", "trophy", "star"], ["duck", "bee"], ["penguin", "tophat"], ["pumpkin", "cat", "fish"], ["pig", "donut", "cupcake"]];

interface Theme { id: string; name: string; big: string[]; feature: string[]; tree: string[]; small: string[]; stall: string[]; /** On roads that run down to the right, and down to the left. */ onU: string[]; onV: string[]; lamp?: string; water?: string[]; folk: number; not: string[] }
const w = (s: string) => s.split(" ").filter(Boolean);
export const THEMES: Theme[] = [
  { id: "town", name: "Maple Town", big: w("house0 house1 house2 block0 block1 block2 block3"), feature: w("school fountain greenhouse playground"), tree: w("tree0 tree1 tree2 blossom tree0"), small: w("bush roses bench benchb bin postbox fence fenceb"), stall: w("stall0 stall1"), onU: w("car0 car2 car4"), onV: w("car1 car3"), lamp: "lamp", folk: 0.5, not: [] },
  { id: "fair", name: "The Funfair", big: w("tent0 tent1 spook booth0 booth1"), feature: w("wheel carousel coaster cups gate wheel"), tree: w("tree0 tree1"), small: w("bush bench benchb popcorn balloons bumper0 bumper1 flag0 flag1 fence fenceb"), stall: w("stall0 stall1"), onU: w("popcorn balloons"), onV: w("bumper0 bumper1"), lamp: "lamp", folk: 1, not: w("balloon_toy ball") },
  { id: "sand", name: "Sun Desert", big: w("mud0 mud1 mud2 mud3 tentb"), feature: w("pyramid temple statue obelisk ruin"), tree: w("palm palmb palm cactus"), small: w("jars rocks crate bush tree0 well flag0"), stall: w("stall0 stall1"), onU: w("camel"), onV: w("camelb"), water: [""], folk: 0.5, not: w("cactus") },
  { id: "snow", name: "Snowy Bay", big: w("cabin0 cabin1 cabin2 lodge igloo igloob"), feature: w("rink radio lighthouse"), tree: w("pine0 pine1 tree0"), small: w("snowman sled sledb ice barrel crate bush drift fence fenceb bench"), stall: w("stall0 stall1"), onU: w("sled"), onV: w("sledb"), lamp: "lamp", water: ["ship", ""], folk: 0.5, not: w("snowman_toy") },
  { id: "west", name: "Dusty Creek", big: w("saloon bank store sheriff hotel barn"), feature: w("tower mill mine"), tree: w("tree0 tree0 cactus"), small: w("barrel barrels crate hay fence fenceb rocks bush trough fire"), stall: w("stall0"), onU: w("wagon horse"), onV: w("wagonb horseb"), folk: 0.5, not: w("cactus boot") },
];
/** Each world lasts this many levels before the next. */
export const STAY = 8;
export const themeOf = (level: number) => THEMES[Math.floor((level - 1) / STAY) % THEMES.length];
export const fresh = (level: number) => (level - 1) % STAY === 0 && level <= STAY * THEMES.length;

export function plan(level: number) {
  const t = level - 1, hard = level >= 10 && level % 10 === 0, easy = level > 10 && level % 10 === 1;
  const kinds = level < 3 ? 2 : level < 7 ? 3 : level < 16 ? 4 : 5, trios = Math.max(kinds, Math.round(Math.min(13, 2 + t * 0.3) * (hard ? 1.25 : easy ? 0.65 : 1)));
  const spare = level < 4 ? 0 : 1, others = Math.min(18, 2 + Math.floor(t * 0.5)), more = Math.min(32, 2 + Math.floor(t * 0.85)), wide = Math.min(1000, 460 + t * 20), high = Math.min(1360, 620 + t * 27);
  const n = trios * 3, time = Math.round((25 + n * Math.max(4.4, 6.5 - t * 0.05) + (wide * high) / 45000) / 5) * 5;
  return { hard, easy, kinds, trios, spare, others, more, wide, high, time };
}

export const UX = 22.627, UY = 11.314;
const BIT = 4, masks = new WeakMap<Sprite, { c: number; r: number; w: number; h: number; on: Uint8Array }>();
function maskOf(s: Sprite) {
  let q = masks.get(s); if (q) return q; const [c, r, cols, text] = s.m ?? [0, 0, 0, ""], rows = text.split("."), on = new Uint8Array(cols * rows.length);
  rows.forEach((row, y) => { for (let d = 0; d < row.length; d++) { const v = parseInt(row[row.length - 1 - d], 16); for (let b = 0; b < 4; b++) { const x = cols - 1 - (d * 4 + b); if (x >= 0 && (v >> b) & 1) on[y * cols + x] = 1; } } });
  q = { c, r, w: cols, h: rows.length, on }; masks.set(s, q); return q;
}
/** Whether a thing standing at x, y is solid at map point px, py. */
export function solid(s: Sprite, x: number, y: number, px: number, py: number) { const m = maskOf(s), c = Math.floor((px - x) / BIT) - m.c, r = Math.floor((py - y) / BIT) - m.r; return c >= 0 && r >= 0 && c < m.w && r < m.h && m.on[r * m.w + c] === 1; }
/** The share of a thing that nothing nearer covers. */
export function seen(s: Sprite, x: number, y: number, z: number, puts: Put[], sheet: Sheet) {
  const m = maskOf(s), [, , , , ox, oy, bw, bh] = s.b, near = puts.filter((p) => { if (p.z <= z) return false; const b = sheet[p.n]?.b; return b && p.x + b[4] < x + ox + bw && p.x + b[4] + b[6] > x + ox && p.y + b[5] < y + oy + bh && p.y + b[5] + b[7] > y + oy; }); let all = 0, free = 0;
  for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c++) if (m.on[r * m.w + c]) { all++; const px = x + (m.c + c + 0.5) * BIT, py = y + (m.r + r + 0.5) * BIT; if (!near.some((p) => solid(sheet[p.n], p.x, p.y, px, py))) free++; }
  return all ? free / all : 0;
}

const MARGIN = 150;
export function make(level: number, random: () => number, sheets: { place: Sheet; things: Sheet }): Level {
  const { place, things } = sheets, T = themeOf(level), P = plan(level), W = P.wide, H = P.high, sheet: Sheet = { ...place, ...things };
  const pick = <V,>(a: V[]) => a[Math.floor(random() * a.length)], mod = (a: number, b: number) => ((a % b) + b) % b;
  const mix = <V,>(a: V[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ground: Put[] = [], puts: Put[] = [], round: [u: number, v: number, r: number][] = [], square: [u: number, v: number][] = [], X = (u: number, v: number) => W / 2 + (u - v) * UX, Y = (u: number, v: number) => (u + v) * UY;
  const put = (n: string, u: number, v: number, up = 0) => { if (place[n]) puts.push({ n, x: X(u, v), y: Y(u, v), z: u + v + up, i: -1 }); };
  const clear = (u: number, v: number, r: number) => !square.some(([a, b]) => Math.abs(u - a) < 1.5 + r && Math.abs(v - b) < 1.5 + r) && !round.some(([a, b, q]) => (u - a) ** 2 + (v - b) ** 2 < (r + q) ** 2);
  /** Stands something somewhere in a cell if there is room. */
  const stand = (n: string, u: number, v: number, r: number, spread = 1.7) => { for (let k = 0; k < 5; k++) { const a = u + (random() * 2 - 1) * spread, b = v + (random() * 2 - 1) * spread; if (!clear(a, b, r)) continue; round.push([a, b, r]); put(n, a, b); return; } };

  // The plan of the streets: a road every few cells each way, and blocks of buildings, parks and sights between.
  const RI = 4 + Math.floor(random() * 2), RJ = 4, oi = Math.floor(random() * RI), oj = Math.floor(random() * RJ), cells: { i: number; j: number; kind: string }[] = [], reach = Math.ceil(W / 2 / (4 * UX)) + 3;
  const stood = new Map<string, string>(), twin = (n: string, i: number, j: number) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (stood.get(`${i + a},${j + b}`) === n) return true; return false; };
  for (let sum = -5; sum * 4 * UY < H + MARGIN + 190; sum++) for (let d = -reach * 2; d <= reach * 2; d++) {
    if (mod(sum + d, 2)) continue; const i = (sum + d) / 2, j = (sum - d) / 2, x = X(4 * i, 4 * j), y = Y(4 * i, 4 * j); if (x < -MARGIN - 90 || x > W + MARGIN + 90 || y < -MARGIN - 45) continue;
    const u = 4 * i, v = 4 * j, a = mod(i, RI) === oi, b = mod(j, RJ) === oj; let kind = "road", tile = a && b ? "roaduv" : a ? "roadv" : "roadu";
    if (!a && !b) {
      const z = random(); kind = z < 0.46 ? "big" : z < 0.6 ? "feature" : z < 0.7 ? "stall" : z < 0.76 && T.water ? "water" : "park"; tile = kind === "water" ? "water" : kind === "feature" || kind === "stall" ? "plaza" : random() < 0.5 ? "ground" : "ground.b";
      if (kind === "big" || kind === "feature") { let n = pick(T[kind]); for (let k = 0; k < 8 && twin(n, i, j); k++) n = pick(T[kind]); if (twin(n, i, j) && kind === "feature") n = ""; stood.set(`${i},${j}`, n); if (!n) kind = "stall"; else { put(n, u, v); square.push([u, v]); } }
      if (kind === "water") { const n = pick(T.water!); if (n) put(n, u, v); square.push([u, v]); }
    }
    ground.push({ n: tile, x, y, z: u + v, i: -1 }); cells.push({ i, j, kind });
  }
  for (const { i, j, kind } of cells) {
    const u = 4 * i, v = 4 * j;
    if (kind === "road") {
      const a = mod(i, RI) === oi, b = mod(j, RJ) === oj;
      if (a !== b && random() < 0.42) { const lane = random() < 0.5 ? -0.5 : 0.5, off = (random() - 0.5) * 2, n = pick(a ? T.onV : T.onU), uu = a ? u + lane : u + off, vv = a ? v + off : v + lane; round.push([uu, vv, 0.75]); put(n, uu, vv); }
      if (T.lamp && random() < 0.3) { const s = random() < 0.5 ? -1.62 : 1.62, o = (random() - 0.5) * 3, uu = a ? u + s : u + o, vv = a ? v + o : v + s; if (clear(uu, vv, 0.2)) { round.push([uu, vv, 0.2]); put(T.lamp, uu, vv); } }
      if (random() < T.folk) stand(`folk${Math.floor(random() * 8)}`, u, v, 0.25);
    } else if (kind === "stall") { const n = pick(T.stall); round.push([u, v, 0.9]); put(n, u, v); for (let k = 0; k < 2; k++) stand(`folk${Math.floor(random() * 8)}`, u, v, 0.25); stand(pick(T.small), u, v, 0.45); }
    else if (kind === "park") { const n = 2 + Math.floor(random() * 2); for (let k = 0; k < n; k++) stand(pick(T.tree), u, v, 0.5); for (let k = 0; k < 2; k++) stand(pick(T.small), u, v, 0.5); if (random() < T.folk) stand(`folk${Math.floor(random() * 8)}`, u, v, 0.25); }
    else if (kind !== "water") { if (random() < 0.7) stand(pick(T.small), u + 1.2, v + 1.2, 0.35, 0.9); if (random() < T.folk) stand(`folk${Math.floor(random() * 8)}`, u + 0.6, v + 0.6, 0.25, 1.4); }
  }

  // What to look for, and what else lies about.
  const names = mix(KINDS.map((_, k) => k).filter((k) => !T.not.includes(KINDS[k]))), goals: [number, number][] = [], rest: number[] = [];
  for (const k of names) { const alike = ALIKE.find((a) => a.includes(KINDS[k])); if (goals.length < P.kinds && !goals.some(([g]) => alike?.includes(KINDS[g]))) goals.push([k, 1]); else rest.push(k); }
  for (let n = P.trios - goals.length; n > 0; n--) goals[Math.floor(random() * goals.length)][1]++;
  const want: number[] = []; for (const [k, n] of goals) for (let q = 0; q < (n + P.spare) * 3; q++) want.push(k);
  for (let n = 0; n < P.more; n++) for (let q = 0; q < 3; q++) want.push(rest[n % P.others]);
  mix(want); for (const g of goals) g[1] *= 3;

  // Places to hide them: on roofs and steps, and anywhere on the ground with room, never more than partly covered.
  const items: Item[] = [], spots = mix(cells.filter((c) => { const x = X(4 * c.i, 4 * c.j), y = Y(4 * c.i, 4 * c.j); return x > -60 && x < W + 60 && y > -20 && y < H + 50; })), roofs = mix(puts.flatMap((p) => (place[p.n].p ?? []).map(([a, b]): [number, number, number] => [p.x + a, p.y + b, p.z + 0.02])));
  const shy = Math.min(0.5, Math.max(0, level - 10) * 0.02), fits = (k: number, x: number, y: number, z: number, least: number, most = 1) => { if (x < 20 || x > W - 20 || y < 42 || y > H - 12) return false; for (const t of items) if (Math.abs(t.x - x) < 27 && Math.abs(t.y - y) < 27) return false; const v = seen(things[KINDS[k]], x, y, z, puts, sheet); return v >= least && v <= most; };
  const add = (x: number, y: number, z: number) => { const k = want.pop()!; puts.push({ n: KINDS[k], x, y, z, i: items.length }); items.push({ k, x, y }); };
  for (const [x, y, z] of roofs.slice(0, Math.floor(want.length * 0.22))) if (want.length && fits(want[want.length - 1], x, y, z, 0.7)) add(x, y, z);
  for (let lap = 0; want.length && lap < 30; lap++) for (const c of spots) {
    if (!want.length) break; if (c.kind === "water") continue; const u = 4 * c.i + (random() * 2 - 1) * 1.95, v = 4 * c.j + (random() * 2 - 1) * 1.95; if (lap < 22 ? !clear(u, v, 0.32) : !clear(u, v, 0.1)) continue;
    const peep = lap < 6 && random() < shy; if (!fits(want[want.length - 1], X(u, v), Y(u, v), u + v, peep || lap > 5 ? 0.6 : 0.74, peep ? 0.94 : 1)) continue; round.push([u, v, 0.4]); add(X(u, v), Y(u, v), u + v);
  }
  const byDepth = (a: Put, b: Put) => a.z - b.z || a.x - b.x; puts.sort(byDepth); ground.sort(byDepth);
  return { theme: T.id, w: W, h: H, ground, puts, items, goals, time: P.time };
}

export const begin = (): State => ({ gone: [], tray: [], used: 0, extra: 0 });
/** How many of each goal are still to be found. */
export const need = (L: Level, s: State) => L.goals.map(([k, n]) => Math.max(0, n - s.gone.reduce((a, i) => a + +(L.items[i].k === k), 0)));
export const done = (L: Level, s: State) => need(L, s).every((n) => n === 0);
export const full = (s: State) => s.tray.length >= SLOTS;
/** Takes a thing: it goes next to its like, and three alike leave the tray. */
export function take(L: Level, s: State, i: number): { s: State; trio: number[] | null } {
  const k = L.items[i].k, tray = [...s.tray]; let at = tray.length; for (let q = 0; q < tray.length; q++) if (L.items[tray[q]].k === k) at = q + 1; tray.splice(at, 0, i);
  const same = tray.filter((q) => L.items[q].k === k), trio = same.length >= 3 ? same : null; return { s: { ...s, gone: [...s.gone, i], tray: trio ? tray.filter((q) => !trio.includes(q)) : tray }, trio };
}
/** Puts things from the tray back where they were. */
export const back = (s: State, ids: number[]): State => ({ ...s, gone: s.gone.filter((i) => !ids.includes(i)), tray: s.tray.filter((i) => !ids.includes(i)) });
/** The thing taken last that is still in the tray, or -1. */
export const lastIn = (s: State) => { for (let q = s.gone.length - 1; q >= 0; q--) if (s.tray.includes(s.gone[q])) return s.gone[q]; return -1; };
/** The three (or fewer) things that would finish a set soonest: one the goals ask for if there is room, nearest to a point. */
export function next(L: Level, s: State, x = L.w / 2, y = L.h / 2): number[] {
  const gone = new Set(s.gone), left = need(L, s), room = SLOTS - s.tray.length; let best: number[] = [], top = -1e9;
  for (let k = 0; k < KINDS.length; k++) {
    const here = L.items.flatMap((t, i) => (t.k === k && !gone.has(i) ? [i] : [])), have = s.tray.reduce((a, i) => a + +(L.items[i].k === k), 0), n = 3 - have, g = L.goals.findIndex((q) => q[0] === k); if (here.length < n || n > room) continue;
    const far = (i: number) => Math.hypot(L.items[i].x - x, L.items[i].y - y); here.sort((a, b) => far(a) - far(b)); const three = here.slice(0, n), score = (g >= 0 && left[g] > 0 ? 1000 : 0) + have * 300 - far(three[n - 1]) * 0.1; if (score > top) { top = score; best = three; }
  }
  return best;
}
/** Saved play, if it makes sense for this level. */
export function read(L: Level, v: any): State | null {
  const ids = (a: any): a is number[] => Array.isArray(a) && a.every((i) => Number.isInteger(i) && i >= 0 && i < L.items.length) && new Set(a).size === a.length;
  if (!v || !ids(v.gone) || !ids(v.tray) || v.tray.length > SLOTS || !v.tray.every((i: number) => v.gone.includes(i)) || !(v.used >= 0) || !(v.extra >= 0)) return null; return { gone: v.gone, tray: v.tray, used: v.used, extra: v.extra };
}
