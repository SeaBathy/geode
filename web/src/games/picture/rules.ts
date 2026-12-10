// Picture Cross: clues, the line solver and the pattern maker. No imports, so it also runs in plain Node for checking.

/** 0 not known, 1 filled, 2 empty. */
export type Cell = 0 | 1 | 2;
/** Colour of each cell, or -1 for empty: the gem, plus 8 for its dark shade. */
export interface Picture { name: string; w: number; h: number; art: number[]; rows: number[][]; cols: number[][] }

export const runs = (line: boolean[]) => { const o: number[] = []; let k = 0; for (const v of [...line, false]) if (v) k++; else if (k) { o.push(k); k = 0; } return o; };
export function picture(name: string, w: number, h: number, art: number[]): Picture {
  return { name, w, h, art, rows: Array.from({ length: h }, (_, y) => runs(Array.from({ length: w }, (_, x) => art[y * w + x] >= 0))), cols: Array.from({ length: w }, (_, x) => runs(Array.from({ length: h }, (_, y) => art[y * w + x] >= 0))) };
}
export function parse([name, text]: [string, string]): Picture {
  const rows = text.split(" ");
  return picture(name, rows[0].length, rows.length, rows.flatMap((r) => [...r].map((c) => { const g = "bgrpykaw".indexOf(c.toLowerCase()); return g < 0 ? -1 : c === c.toLowerCase() ? g : g + 8; })));
}

/** Everything one line's clue says about its cells, given what is known. Null if they contradict each other. */
export function settle(clue: number[], line: Cell[]): Cell[] | null {
  const n = line.length, k = clue.length;
  // head[i][j]: the first j runs can fit in the first i cells. tail is the same from the other end.
  const fit = (cells: Cell[], c: number[]) => {
    const f = Array.from({ length: n + 1 }, () => new Uint8Array(k + 1)); f[0][0] = 1;
    for (let i = 1; i <= n; i++) for (let j = 0; j <= k; j++) {
      if (cells[i - 1] !== 1 && f[i - 1][j]) { f[i][j] = 1; continue; }
      if (!j || cells[i - 1] === 2) continue;
      const s = i - c[j - 1]; if (s < 0) continue;
      let ok = true; for (let q = s; q < i; q++) if (cells[q] === 2) ok = false;
      if (ok && (s === 0 ? j === 1 : cells[s - 1] !== 1 && f[s - 1][j - 1])) f[i][j] = 1;
    }
    return f;
  };
  const head = fit(line, clue), tail = fit([...line].reverse(), [...clue].reverse());
  if (!head[n][k]) return null;
  const full = new Uint8Array(n), none = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (line[i] !== 1) for (let j = 0; j <= k; j++) if (head[i][j] && tail[n - i - 1][k - j]) none[i] = 1;
  for (let j = 0; j < k; j++) for (let s = 0; s + clue[j] <= n; s++) {
    const e = s + clue[j]; let ok = s === 0 ? j === 0 : line[s - 1] !== 1 && !!head[s - 1][j];
    ok &&= e === n ? j === k - 1 : line[e] !== 1 && !!tail[n - e - 1][k - j - 1];
    for (let q = s; q < e && ok; q++) if (line[q] === 2) ok = false;
    if (ok) for (let q = s; q < e; q++) full[q] = 1;
  }
  return line.map((v, i) => (v ? v : full[i] && none[i] ? 0 : full[i] ? 1 : 2));
}

export const lineOf = (p: { w: number; h: number }, l: number) => (l < p.h ? Array.from({ length: p.w }, (_, x) => l * p.w + x) : Array.from({ length: p.h }, (_, y) => y * p.w + l - p.h));
export const clueOf = (p: Picture, l: number) => (l < p.h ? p.rows[l] : p.cols[l - p.h]);

/** Solves a line at a time. Rounds is a measure of difficulty; 0 means it would take a guess. */
export function solve(p: Picture): { rounds: number; left: number[] } {
  const g: Cell[] = p.art.map(() => 0); let todo = new Set(Array.from({ length: p.w + p.h }, (_, i) => i)), rounds = 0;
  while (todo.size) {
    const next = new Set<number>(); rounds++;
    for (const l of todo) {
      const cells = lineOf(p, l), s = settle(clueOf(p, l), cells.map((c) => g[c]));
      if (!s) return { rounds: 0, left: [] };
      cells.forEach((c, i) => { if (s[i] !== g[c]) { g[c] = s[i]; next.add(l < p.h ? p.h + (c % p.w) : Math.floor(c / p.w)); } });
    }
    todo = next;
  }
  const left = g.flatMap((v, i) => (v ? [] : [i]));
  return { rounds: left.length ? 0 : rounds, left };
}

const sets = [[0, 6, 7], [2, 5, 4], [3, 5, 7], [1, 6, 4], [4, 2, 10], [0, 3, 5], [6, 0, 8]];
/** A symmetric pattern that can be solved by logic alone. */
export function pattern(level: number, random: () => number): Picture {
  const size = level % 5 === 1 ? (level < 150 ? 10 : 12) : level % 2 || level > 120 ? 15 : 12, four = random() < 0.5, gems = sets[Math.floor(random() * sets.length)], half = Math.ceil(size / 2), most = size > 12 ? 4 : 5;
  const fold = (x: number, y: number): [number, number] => { const a = x < half ? x : size - 1 - x, b = four && y >= half ? size - 1 - y : y; return [a, b]; };
  for (let t = 0; ; t++) {
    // Noise, smoothed once so it forms shapes; denser after many failures, which is easier to solve.
    const dense = 0.54 + Math.min(0.2, t * 0.004), raw = Array.from({ length: size * size }, () => random()), at = (x: number, y: number) => { const [a, b] = fold(Math.min(size - 1, Math.max(0, x)), Math.min(size - 1, Math.max(0, y))); return raw[b * size + a] < dense ? 1 : 0; };
    const on = raw.map((_, i) => { const x = i % size, y = Math.floor(i / size); return at(x, y) * 2.2 + at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1) > 3.15; });
    const p = picture("", size, size, on.map((v, i) => { if (!v) return -1; const [x, y] = fold(i % size, Math.floor(i / size)), d = Math.hypot(x - (size - 1) / 2, y - (size - 1) / 2) / size; return gems[Math.floor(d * 5.2) % gems.length]; }));
    if (p.rows.some((r) => !r.length || r.length > most) || p.cols.some((r) => !r.length || r.length > 5)) continue;
    if (solve(p).rounds >= 3) return p;
  }
}
