// Arrow Escape: boards and what blocks what. No imports, so it also runs in plain Node for checking.

/** Cells from head to tail, and the way the head points: 0 up, 1 right, 2 down, 3 left. */
export interface Arrow { cells: number[]; d: number; gem: number }
export interface Board { w: number; h: number; /** The whole shape, and the cells of it that some arrow covers. */ area: boolean[]; inside: boolean[]; arrows: Arrow[]; shape: string }

export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

type Inside = (x: number, y: number) => boolean;
const hypot = Math.hypot, abs = Math.abs;
/** Silhouettes in a square from -1 to 1, y down, with the gem colours that suit each. */
const shapes: { name: string; gems: number[]; tall?: number; in: Inside }[] = [
  { name: "circle", gems: [0, 6, 7], in: (x, y) => hypot(x, y) < 1.02 },
  { name: "heart", gems: [2, 5, 2, 3], in: (x, y) => { const a = x * 1.16, b = -y * 1.16 + 0.12, q = a * a + b * b - 1; return q * q * q - a * a * b * b * b < 0.02; } },
  { name: "diamond", gems: [6, 7, 0], tall: 1.2, in: (x, y) => abs(x) + abs(y) < 1.08 },
  { name: "star", gems: [4, 4, 2, 5], in: (x, y) => { const k = Math.PI / 5, a = abs(Math.atan2(x, 0.1 - y)) % (2 * k), t = a > k ? 2 * k - a : a, r = hypot(x, y - 0.1); /* the edge from a tip at 1.12 to a notch at 0.56 */ const tx = 1.12, nx = 0.56 * Math.cos(k), ny = 0.56 * Math.sin(k), px = r * Math.cos(t), py = r * Math.sin(t); return (nx - tx) * py - ny * (px - tx) >= 0; } },
  { name: "ring", gems: [3, 5, 0], in: (x, y) => { const r = hypot(x, y); return r < 1.02 && r > 0.36; } },
  { name: "tree", gems: [1, 1, 6, 4], tall: 1.25, in: (x, y) => (y > 0.68 ? abs(x) < 0.2 : abs(x) < 0.22 + (((y + 1) * 1.8) % 1) * 0.35 + (y + 1) * 0.27) },
  { name: "drop", gems: [0, 6, 0, 7], tall: 1.2, in: (x, y) => (y > 0.25 ? hypot(x / 0.86, (y - 0.25) / 0.76) < 1.02 : abs(x) < 0.86 * Math.pow((y + 1.08) / 1.33, 0.95)) },
  { name: "cat", gems: [3, 4, 5], in: (x, y) => hypot(x / 1.02, (y - 0.22) / 0.82) < 1 || (y < 0 && y > -1.05 && abs(abs(x) - 0.64) < (y + 1.15) * 0.36) },
  { name: "cross", gems: [1, 6, 4], in: (x, y) => abs(x) < 0.42 || abs(y) < 0.42 },
  { name: "flower", gems: [5, 3, 2, 4], in: (x, y) => hypot(abs(x) - 0.5, abs(y) - 0.5) < 0.52 || hypot(x, y) < 0.45 },
  { name: "moon", gems: [4, 7, 4], in: (x, y) => hypot(x, y) < 1.03 && hypot(x - 0.55, y + 0.22) > 0.66 },
  { name: "house", gems: [2, 4, 0], in: (x, y) => (y < -0.1 ? abs(x) < (y + 1.12) * 1.06 : abs(x) < 0.82) },
];
const sets = [[0, 6, 3], [1, 4, 6], [2, 4, 5], [3, 5, 0], [0, 1, 4], [6, 5, 3]];

/** True if nothing that is still there stands between the head and the edge. `there` holds the arrow on each cell, or -1. */
export function ahead(b: Board, there: Int16Array, a: Arrow): { steps: number; hit: number } {
  let x = a.cells[0] % b.w, y = Math.floor(a.cells[0] / b.w), steps = 0;
  for (;;) {
    x += DX[a.d]; y += DY[a.d];
    if (x < 0 || y < 0 || x >= b.w || y >= b.h) return { steps, hit: -1 };
    if (there[y * b.w + x] >= 0) return { steps, hit: there[y * b.w + x] };
    steps++;
  }
}
export function occupy(b: Board, gone: (i: number) => boolean) {
  const t = new Int16Array(b.w * b.h).fill(-1);
  b.arrows.forEach((a, i) => { if (!gone(i)) for (const c of a.cells) t[c] = i; });
  return t;
}

/**
 * Takes a full shape apart: again and again an arrow is cut from what is left, with its head where the way out is
 * already clear. Leaving in that order always works, and since an arrow that leaves never blocks another, so does any order.
 */
function carve(w: number, h: number, inside: boolean[], longest: number, tangle: number, gems: number[], random: () => number): Board {
  const left = inside.slice(), owner = new Int16Array(w * h).fill(-1), depth: number[] = [], arrows: Arrow[] = [];
  const near = (c: number) => { const x = c % w, o: number[] = []; if (c >= w) o.push(c - w); if (x < w - 1) o.push(c + 1); if (c < w * (h - 1)) o.push(c + w); if (x) o.push(c - 1); return o; };
  const free = (c: number) => near(c).filter((n) => left[n]).length;
  for (;;) {
    // Every place a head could go now, with how many others must leave first.
    const heads: { c: number; d: number; deep: number }[] = [];
    for (let d = 0; d < 4; d++) for (let lane = 0; lane < (d % 2 ? h : w); lane++) {
      let x = d === 1 ? w - 1 : d === 3 ? 0 : lane, y = d === 0 ? 0 : d === 2 ? h - 1 : lane, deep = 0;
      for (; x >= 0 && y >= 0 && x < w && y < h && !left[y * w + x]; x -= DX[d], y -= DY[d]) { const o = owner[y * w + x]; if (o >= 0) deep = Math.max(deep, depth[o] + 1); }
      const nx = x - DX[d], ny = y - DY[d];
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && x >= 0 && y >= 0 && x < w && y < h && left[ny * w + nx]) heads.push({ c: y * w + x, d, deep });
    }
    if (!heads.length) break;
    let pick = heads[Math.floor(random() * heads.length)];
    if (random() < tangle) for (let k = 0; k < 4; k++) { const q = heads[Math.floor(random() * heads.length)]; if (q.deep > pick.deep) pick = q; }
    // A cell about to be cut off goes first, so few gaps remain.
    const lonely = heads.filter((q) => free(q.c) === 1); if (lonely.length && random() < 0.6) pick = lonely[Math.floor(random() * lonely.length)];
    const cells = [pick.c, pick.c - DY[pick.d] * w - DX[pick.d]], size = 2 + Math.floor(Math.pow(random(), 0.8) * (longest - 1));
    left[cells[0]] = left[cells[1]] = false;
    while (cells.length < size + 3) {
      const tail = cells.at(-1)!, run = tail - cells.at(-2)!, next = near(tail).filter((n) => left[n]);
      if (!next.length) break;
      const tight = next.filter((n) => free(n) === 0);
      if (cells.length >= size && !tight.length) break;
      const from = tight.length ? tight : next, straight = from.find((n) => n - tail === run);
      const c = straight !== undefined && random() < 0.5 ? straight : from[Math.floor(random() * from.length)];
      cells.push(c); left[c] = false;
    }
    for (const c of cells) owner[c] = arrows.length;
    depth.push(pick.deep); arrows.push({ cells, d: pick.d, gem: 0 });
  }
  // Colours only help to tell neighbours apart.
  arrows.forEach((a, i) => {
    const by = new Map<number, number>();
    for (const c of a.cells) for (const n of near(c)) { const o = owner[n]; if (o >= 0 && o < i) by.set(arrows[o].gem, (by.get(arrows[o].gem) ?? 0) + 1); }
    a.gem = [...new Set(gems)].map((g) => ({ g, k: (by.get(g) ?? 0) + random() })).sort((p, q) => p.k - q.k)[0].g;
  });
  // Cells no arrow could use are left out of the picture.
  return { w, h, area: inside, inside: inside.map((v, i) => v && owner[i] >= 0), arrows, shape: "" };
}

/** Share of arrows that can leave at once, averaged over the whole board as it empties in waves. Low is hard. */
export function ease(b: Board) {
  const gone = new Set<number>(); let waves = 0;
  while (gone.size < b.arrows.length) {
    const t = occupy(b, (i) => gone.has(i)), now = b.arrows.flatMap((a, i) => (!gone.has(i) && ahead(b, t, a).hit < 0 ? [i] : []));
    if (!now.length) return 0;
    now.forEach((i) => gone.add(i)); waves++;
  }
  return 1 / waves;
}

export function make(level: number, random: () => number): Board {
  // Grows fast to level 50 and slowly to 200, with a breather every fifth level.
  const grow = Math.min(1, (level - 1) / 49), more = Math.min(1, Math.max(0, level - 50) / 150), rest = level > 20 && level % 5 === 1 ? 0.72 : 1;
  const wide = Math.max(5, Math.round((5 + 9 * Math.pow(grow, 0.8) + 3 * more) * rest)), shaped = level >= 6 && level % 3 === 0;
  const s = shaped ? shapes[(level < 6 + 3 * shapes.length ? level / 3 - 2 : Math.floor(random() * shapes.length)) % shapes.length] : null;
  const w = s ? Math.min(14 + Math.round(3 * more), Math.max(Math.min(13, 7 + level / 3), wide + 1)) : wide, h = Math.min(20 + Math.round(4 * more), s ? Math.round(w * (s.tall ?? 1)) : Math.round(w * (1.2 + 0.23 * grow)));
  const inside = Array.from({ length: w * h }, (_, i) => !s || s.in(((i % w) + 0.5) / w * 2 - 1, (Math.floor(i / w) + 0.5) / h * 2 - 1));
  const longest = 4 + Math.round(grow * 6 + more * 2), tangle = Math.min(1, 0.1 + level / 40), gems = s?.gems ?? sets[Math.floor(random() * sets.length)];
  let best: Board | null = null, mark = 0;
  for (let k = 0; k < 16 + more * 14; k++) {
    const b = carve(w, h, inside, longest, tangle, gems, random), gaps = inside.filter((v, i) => v && !b.inside[i]).length;
    const m = (level < 8 ? ease(b) * 30 : -ease(b) * 60) - gaps * 2.5;
    if (!best || m > mark) { best = b; mark = m; }
  }
  return { ...best!, shape: s?.name ?? "" };
}
