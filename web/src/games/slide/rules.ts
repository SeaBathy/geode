// Rules, level format and solver for Slide Out. No imports, so generate.mjs can run it in Node as it is.

/** Cells of each shape as [x, y], always touching the left and top of its box. Never reorder: levels store the index. */
export const SHAPES: [number, number][][] = [
  ["#"], ["##"], ["#", "#"], ["###"], ["#", "#", "#"], ["##", "##"],
  ["#.", "##"], [".#", "##"], ["##", "#."], ["##", ".#"],
  ["###", "#.."], ["###", "..#"], ["#..", "###"], ["..#", "###"], ["##", "#.", "#."], ["##", ".#", ".#"], ["#.", "#.", "##"], [".#", ".#", "##"],
  ["###", ".#."], [".#.", "###"], ["#.", "##", "#."], [".#", "##", ".#"],
  ["###", "###"], ["##", "##", "##"],
].map((rows) => rows.flatMap((r, y) => [...r].flatMap((k, x) => (k === "#" ? [[x, y] as [number, number]] : []))));
export const WIDE = SHAPES.map((s) => Math.max(...s.map((c) => c[0])) + 1), HIGH = SHAPES.map((s) => Math.max(...s.map((c) => c[1])) + 1);
const ROWS = SHAPES.map((s, i) => Array.from({ length: HIGH[i] }, (_, y) => s.reduce((m, c) => (c[1] === y ? m | (1 << c[0]) : m), 0)));

/** 0 up, 1 right, 2 down, 3 left. */
export type Side = 0 | 1 | 2 | 3;
export const OUT = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export interface Gate { side: Side; at: number; len: number; c: number }
/** axis: 0 moves freely, 1 only left and right, 2 only up and down. c: colours from the outside in. */
export interface Block { shape: number; x: number; y: number; axis: 0 | 1 | 2; c: number[] }
export interface Level { w: number; h: number; gates: Gate[]; blocks: Block[] }
/** Where each block is now (y * w + x, or -1 once out) and how many layers it has lost. */
export interface State { at: number[]; lost: number[] }

export const begin = (l: Level): State => ({ at: l.blocks.map((b) => b.y * l.w + b.x), lost: l.blocks.map(() => 0) });
export const done = (s: State) => s.at.every((a) => a < 0);

/** One bit for each taken cell, by row, leaving out one block. */
export function taken(l: Level, at: ArrayLike<number>, except = -1): number[] {
  const rows = Array<number>(l.h).fill(0);
  for (let i = 0; i < l.blocks.length; i++) if (i !== except && at[i] >= 0) { const x = at[i] % l.w, y = (at[i] - x) / l.w, m = ROWS[l.blocks[i].shape]; for (let k = 0; k < m.length; k++) rows[y + k] |= m[k] << x; }
  return rows;
}
function fits(l: Level, shape: number, x: number, y: number, rows: number[]) {
  if (x < 0 || y < 0 || x + WIDE[shape] > l.w || y + HIGH[shape] > l.h) return false;
  const m = ROWS[shape];
  for (let k = 0; k < m.length; k++) if (rows[y + k] & (m[k] << x)) return false;
  return true;
}
/** The gate a block standing at x, y can go through now, or null. */
export function gateFor(l: Level, i: number, x: number, y: number, lost: number, rows: number[]): Gate | null {
  const b = l.blocks[i], w = WIDE[b.shape], h = HIGH[b.shape];
  for (const g of l.gates) {
    if (g.c !== b.c[lost] || (b.axis && (g.side % 2 === 1) !== (b.axis === 1))) continue;
    const flush = g.side === 0 ? y === 0 : g.side === 1 ? x + w === l.w : g.side === 2 ? y + h === l.h : x === 0, p = g.side % 2 ? y : x, n = g.side % 2 ? h : w;
    if (!flush || p < g.at || p + n > g.at + g.len) continue;
    if (lost < b.c.length - 1) return g;
    // Nothing may sit between the block and the wall.
    const [dx, dy] = OUT[g.side];
    if (SHAPES[b.shape].every(([cx, cy]) => { for (let u = x + cx + dx, v = y + cy + dy; u >= 0 && v >= 0 && u < l.w && v < l.h; u += dx, v += dy) if (rows[v] & (1 << u)) return false; return true; })) return g;
  }
  return null;
}
/** Every place block i can be dragged to, nearest first, and the place before each. */
export function reach(l: Level, i: number, from: number, rows: number[]): Map<number, number> {
  const b = l.blocks[i], prev = new Map([[from, -1]]), queue = [from];
  for (let q = 0; q < queue.length; q++) {
    const p = queue[q], x = p % l.w, y = (p - x) / l.w;
    for (let d = 0; d < 4; d++) {
      if (b.axis && (d % 2 === 1) !== (b.axis === 1)) continue;
      const u = x + OUT[d][0], v = y + OUT[d][1], n = v * l.w + u;
      if (fits(l, b.shape, u, v, rows) && !prev.has(n)) { prev.set(n, p); queue.push(n); }
    }
  }
  return prev;
}
/** Cells from where block i is to `to`, both included. */
export function path(l: Level, s: State, i: number, to: number): number[] {
  const prev = reach(l, i, s.at[i], taken(l, s.at, i)), out = [to];
  while (prev.get(out[0])! >= 0) out.unshift(prev.get(out[0])!);
  return out;
}
export interface Move { i: number; to: number }
/**
 * The fewest drags that get some block through a gate. That is all a solver needs: going through a gate only ever
 * makes room and every other drag can be taken back, so there are no dead ends.
 */
export function nextOut(l: Level, s: State, budget = 30000): { moves: Move[]; nodes: number } | null {
  const n = l.blocks.length, key = (a: number[]) => String.fromCharCode(...a.map((v) => v + 1));
  const states = [s.at], from = [-1], by: (Move | null)[] = [null], seen = new Set([key(s.at)]);
  const trail = (k: number, m: Move) => { const out = [m]; for (; by[k]; k = from[k]) out.unshift(by[k]!); return out; };
  for (let q = 0; q < states.length; q++) {
    const at = states[q], next: [number, number[]][] = [];
    for (let i = 0; i < n; i++) {
      if (at[i] < 0) continue;
      const rows = taken(l, at, i), places = [...reach(l, i, at[i], rows).keys()];
      for (const p of places) { const x = p % l.w; if (gateFor(l, i, x, (p - x) / l.w, s.lost[i], rows)) return { moves: trail(q, { i, to: p }), nodes: states.length }; }
      next.push([i, places]);
    }
    if (states.length > budget) continue;
    for (const [i, places] of next) for (const p of places) {
      if (p === at[i]) continue;
      const a = at.slice(); a[i] = p; const k = key(a);
      if (!seen.has(k)) { seen.add(k); states.push(a); from.push(q); by.push({ i, to: p }); }
    }
    if (q > budget) return null;
  }
  return null;
}
/** Puts a block down. If it stands at its gate, it loses a layer or leaves. */
export function place(l: Level, s: State, m: Move): { state: State; gate: Gate | null } {
  const at = s.at.slice(), lost = s.lost.slice(), x = m.to % l.w; at[m.i] = m.to;
  const gate = gateFor(l, m.i, x, (m.to - x) / l.w, lost[m.i], taken(l, at, m.i));
  if (gate && ++lost[m.i] === l.blocks[m.i].c.length) at[m.i] = -1;
  return { state: { at, lost }, gate };
}

// ---- levels as text: "whgates;blocks", four characters a gate, six a block --------------------

export const encode = (l: Level) => `${l.w}${l.h}${l.gates.map((g) => `${g.side}${g.at}${g.len}${g.c}`).join("")};${l.blocks.map((b) => `${b.shape.toString(36)}${b.x}${b.y}${b.axis}${b.c[0]}${b.c[1] ?? "-"}`).join("")}`;
export function decode(t: string): Level {
  const [a, b] = t.split(";"), cut = (s: string, n: number) => s.match(new RegExp(`.{${n}}`, "g")) ?? [];
  return {
    w: +a[0], h: +a[1], gates: cut(a.slice(2), 4).map((g) => ({ side: +g[0] as Side, at: +g[1], len: +g[2], c: +g[3] })),
    blocks: cut(b, 6).map((k) => ({ shape: parseInt(k[0], 36), x: +k[1], y: +k[2], axis: +k[3] as 0 | 1 | 2, c: k[5] === "-" ? [+k[4]] : [+k[4], +k[5]] })),
  };
}
/** The same puzzle seen in a mirror. */
export function mirror(l: Level, across: boolean): Level {
  const twin = SHAPES.map((s, i) => { const k = s.map(([x, y]) => (across ? `${WIDE[i] - 1 - x},${y}` : `${x},${HIGH[i] - 1 - y}`)).sort().join(" "); return SHAPES.findIndex((t) => t.map((c) => c.join(",")).sort().join(" ") === k); });
  return {
    ...l,
    gates: l.gates.map((g) => ((g.side % 2 === 1) === across ? { ...g, side: ((g.side + 2) % 4) as Side } : { ...g, at: (across ? l.w : l.h) - g.at - g.len })),
    blocks: l.blocks.map((b) => ({ ...b, shape: twin[b.shape], ...(across ? { x: l.w - b.x - WIDE[b.shape] } : { y: l.h - b.y - HIGH[b.shape] }) })),
  };
}
