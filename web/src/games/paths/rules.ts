// Path Link: reading, counting and making boards. No imports, so make.mjs can run it in plain Node.

/** The one way to fill an n x n board: every path as its cells from end to end. */
export interface Board { n: number; paths: number[][] }

export const beside = (n: number, a: number, b: number) => { const d = Math.abs(a - b); return d === n || (d === 1 && Math.floor(a / n) === Math.floor(b / n)); };
export const around = (n: number, c: number) => { const x = c % n, o: number[] = []; if (c >= n) o.push(c - n); if (x < n - 1) o.push(c + 1); if (c < n * (n - 1)) o.push(c + n); if (x) o.push(c - 1); return o; };

// A board is stored as its size, then two bits a cell: does the path go on to the right, does it go on down.
const A64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export function pack({ n, paths }: Board) {
  const bits = new Uint8Array(Math.ceil(n * n / 3) * 6);
  for (const p of paths) for (let i = 1; i < p.length; i++) { const a = Math.min(p[i], p[i - 1]), d = Math.abs(p[i] - p[i - 1]); bits[a * 2 + (d === 1 ? 0 : 1)] = 1; }
  let s = `${n}`; for (let i = 0; i < bits.length; i += 6) s += A64[bits.slice(i, i + 6).reduce((v, b) => v * 2 + b, 0)];
  return s;
}
export function unpack(s: string): Board {
  const n = +s[0], bit = (i: number) => (A64.indexOf(s[1 + Math.floor(i / 6)]) >> (5 - (i % 6))) & 1;
  const links = Array.from({ length: n * n }, (_, c) => around(n, c).filter((o) => bit(Math.min(c, o) * 2 + (Math.abs(c - o) === 1 ? 0 : 1)))), seen = new Set<number>(), paths: number[][] = [];
  links.forEach((l, c) => { if (l.length !== 1 || seen.has(c)) return; const p = [c]; seen.add(c); for (;;) { const q = links[p.at(-1)!].find((x) => !seen.has(x)); if (q === undefined) break; p.push(q); seen.add(q); } paths.push(p); });
  return { n, paths };
}
/** One of the eight ways to turn and flip a board. */
export function flip({ n, paths }: Board, k: number): Board {
  return { n, paths: paths.map((p) => p.map((c) => { let x = c % n, y = Math.floor(c / n); if (k & 1) x = n - 1 - x; if (k & 2) y = n - 1 - y; if (k & 4) [x, y] = [y, x]; return y * n + x; })) };
}

/**
 * Counts the ways (up to two) to join all pairs and fill the board. Goes cell by cell keeping only the lines that cross
 * the frontier: each is tied to a colour (1 to 9) or, as a letter, to another line crossing the frontier.
 */
export function ways({ n, paths }: Board): number {
  const colour = new Uint8Array(n * n); paths.forEach((p, i) => { colour[p[0]] = colour[p.at(-1)!] = i + 1; });
  // Frontier: slot j holds the line coming down into column j; slot n the one coming from the left.
  let states = new Map<string, number>([["\0".repeat(n + 1), 1]]);
  const tidy = (f: number[]) => { const name = new Map<number, number>(); let k = 10, s = ""; for (const v of f) { if (v < 10) s += String.fromCharCode(v); else { let m = name.get(v); if (!m) name.set(v, (m = k++)); s += String.fromCharCode(m); } } return s; };
  for (let c = 0; c < n * n; c++) {
    const x = c % n, y = Math.floor(c / n), right = x < n - 1, below = y < n - 1, next = new Map<string, number>(), e = colour[c];
    const add = (f: number[], count: number) => { const s = tidy(f); next.set(s, Math.min(2, (next.get(s) ?? 0) + count)); };
    const swap = (f: number[], from: number, to: number) => { for (let i = 0; i <= n; i++) if (f[i] === from) f[i] = to; };
    states.forEach((count, s) => {
      const f = Array.from(s, (q) => q.charCodeAt(0)), up = f[x], left = f[n]; f[x] = f[n] = 0;
      const on = (v: number) => { if (right) { const g = [...f]; g[n] = v; add(g, count); } if (below) { const g = [...f]; g[x] = v; add(g, count); } };
      if (e) {
        if (up && left) return;
        const v = up || left;
        if (!v) on(e); else if (v === e) add(f, count); else if (v >= 10) { swap(f, v, e); add(f, count); }
      } else if (!up && !left) { if (right && below) { f[x] = f[n] = 99; add(f, count); } }
      else if (!up || !left) on(up || left);
      else if (up === left) { if (up < 10) add(f, count); }
      else if (up >= 10) { swap(f, up, left); add(f, count); }
      else if (left >= 10) { swap(f, left, up); add(f, count); }
    });
    states = next;
  }
  let total = 0; states.forEach((v) => (total += v)); return Math.min(2, total);
}

/** A full board of `k` paths, none of which runs beside itself. Found by letting path ends take cells from each other. */
export function weave(n: number, k: number, random: () => number): Board | null {
  const pick = (m: number) => Math.floor(random() * m);
  let paths: number[][] = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => y * n + x)); const owner = new Int16Array(n * n);
  paths.forEach((p, i) => p.forEach((c) => (owner[c] = i)));
  const touches = (c: number, i: number, but: number) => around(n, c).some((o) => o !== but && owner[o] === i);
  for (let t = 0; t < n * n * 60; t++) {
    const i = pick(paths.length), p = paths[i]; if (random() < 0.5) p.reverse();
    const end = p.at(-1)!, opts = around(n, end).filter((o) => owner[o] !== i), q = opts[pick(opts.length)];
    if (q === undefined || touches(q, i, end)) continue;
    const j = owner[q], o = paths[j]; if (o[0] === q) o.reverse();
    if (o.at(-1) === q) {
      if (o.length > 3) { o.pop(); p.push(q); owner[q] = i; }
      // Two paths end to end may become one, if there are paths to spare.
      else if (paths.length > k && o.every((c, m) => m === o.length - 1 || !around(n, c).some((z) => owner[z] === i))) { p.push(...[...o].reverse()); paths.splice(j, 1); paths.forEach((r, m) => r.forEach((c) => (owner[c] = m))); }
    } else if (paths.length < k) {
      // Or one is cut in two.
      const m = o.indexOf(q); if (m < 3 || o.length - m < 4) continue;
      const rest = o.splice(m); rest.shift(); p.push(q); owner[q] = i; rest.forEach((c) => (owner[c] = paths.length)); paths.push(rest);
    }
  }
  return paths.length === k && paths.every((p) => p.length > 2) ? { n, paths } : null;
}
