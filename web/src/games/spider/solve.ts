// Spider solver. Between two deals it widens a beam of promising tables, keeps the best it saw, deals onto those, and
// goes on. It finds wins but cannot prove there is none; stuck() does that for small endings.
import { count, DEAL, legal, type Move, play, type State, tail } from "./rules";

/** A table as strings of faces, which are quick to copy and compare. The cards themselves do not matter here. */
interface Node { p: string[]; d: number[]; left: number; done: number; score: number; from: number; to: number; back: Node | null }
const at = (p: string, i: number) => p.charCodeAt(i) - 35;
const runs = new Map<string, number>();
/** Length of the run at the end of a pile with d cards face down. */
function end(p: string, d: number) { let n = p.length ? 1 : 0; while (n && n < p.length - d) { const a = at(p, p.length - n); if (a % 13 === 12 || at(p, p.length - n - 1) !== a + 1) break; n++; } return n; }

/** How promising one pile is. Runs of a suit are good, cards face down or out of order are bad. */
function worth(p: string, d: number) {
  const key = p + String.fromCharCode(200 + d), known = runs.get(key);
  if (known !== undefined) return known;
  let v = p.length ? 0 : 22, run = 0;
  v -= d * 9 + (d ? 4 : 0);
  for (let i = d + 1; i < p.length; i++) {
    const a = at(p, i - 1), b = at(p, i);
    if (a === b + 1 && a % 13) { run++; v += 2.4 + run * 0.35; }
    else { run = 0; v -= a % 13 === (b % 13) + 1 ? 1.5 : 6 + (a % 13 < b % 13 ? ((b % 13) - (a % 13)) * 0.35 : 0); }
  }
  if (p.length && !d && at(p, 0) % 13 === 12) v += 6;
  if (runs.size > 400000) runs.clear();
  runs.set(key, v); return v;
}
const score = (p: string[], d: number[], done: number) => { let v = done * 75; for (let i = 0; i < p.length; i++) v += worth(p[i], d[i]); return v; };
const key = (p: string[], d: number[]) => p.map((x, i) => x + String.fromCharCode(200 + d[i])).sort().join("");

/** width is how many tables to carry along. Stops at the time limit if one is given. */
export function solve(faces: number[], s: State, width: number, limit = Infinity): Move[] | null {
  const chars = (ids: number[]) => ids.map((i) => String.fromCharCode(faces[i] + 35)).join(""), cols = s.piles.length, stock = chars(s.stock), stop = Date.now() + limit;
  const p0 = s.piles.map(chars);
  let beam: Node[] = [{ p: p0, d: [...s.down], left: stock.length, done: 0, score: 0, from: -1, to: -1, back: null }];
  const settle = (p: string[], d: number[], i: number) => {
    let gone = 0;
    if (p[i].length >= 13 && end(p[i], d[i]) === 13) { p[i] = p[i].slice(0, -13); gone = 1; }
    if (p[i].length && d[i] >= p[i].length) d[i] = p[i].length - 1;
    return gone;
  };
  for (;;) {
    const seen = new Set<string>(); let pool: Node[] = [], line = beam, quiet = 0, top = -Infinity;
    for (const n of beam) seen.add(key(n.p, n.d));
    pool.push(...beam);
    while (line.length && quiet < (beam[0].left ? 14 : 40)) {
      const next: Node[] = [];
      for (const n of line) {
        const { p, d } = n; let blank = -1;
        for (let i = 0; i < cols; i++) if (!p[i]) { blank = i; break; }
        for (let i = 0; i < cols; i++) {
          if (!p[i]) continue;
          const k = end(p[i], d[i]), last = at(p[i], p[i].length - 1), low = last % 13;
          for (let j = 0; j < cols; j++) {
            if (j === i) continue;
            let m = k;
            if (p[j]) {
              const t = at(p[j], p[j].length - 1); m = (t % 13) - low;
              if (m < 1 || m > k) continue;
              // Splitting a run must join a longer one of the same suit.
              if (m < k && (t !== last + m || end(p[j], d[j]) + m <= k)) continue;
            } else if (j !== blank || k === p[i].length) continue;
            const q = [...p], e = [...d]; q[j] = p[j] + p[i].slice(-m); q[i] = p[i].slice(0, -m);
            const done = n.done + settle(q, e, i) + settle(q, e, j), id = key(q, e);
            if (seen.has(id)) continue;
            seen.add(id);
            const node = { p: q, d: e, left: n.left, done, score: score(q, e, done), from: i, to: j, back: n };
            if (!n.left && q.every((x) => !x)) return trail(faces, s, node);
            next.push(node);
          }
        }
        if (Date.now() > stop) return null;
      }
      next.sort((a, b) => b.score - a.score); line = next.slice(0, width);
      if (!line.length) break;
      if (line[0].score > top + 0.01) { top = line[0].score; quiet = 0; } else quiet++;
      if (beam[0].left) { pool.push(...line); if (pool.length > width * 8) pool = pool.sort((a, b) => b.score - a.score).slice(0, width * 2); }
    }
    if (!beam[0].left) return null;
    // Deal one card onto every pile of the best tables.
    const row = stock.slice(stock.length - beam[0].left, stock.length - beam[0].left + cols);
    beam = pool.map((n): Node => {
      const p = n.p.map((x, i) => x + row[i]), d = [...n.d]; let done = n.done;
      for (let i = 0; i < cols; i++) done += settle(p, d, i);
      return { p, d, left: n.left - cols, done, score: score(p, d, done), from: -2, to: -2, back: n };
    }).sort((a, b) => b.score - a.score).slice(0, width * 2);
    const clear = beam.find((n) => !n.left && n.p.every((x) => !x));
    if (clear) return trail(faces, s, clear);
  }
}
function trail(faces: number[], s: State, n: Node): Move[] {
  const steps: Node[] = [], out: Move[] = [];
  for (let k: Node | null = n; k?.back; k = k.back) steps.push(k);
  for (const k of steps.reverse()) { const m: Move = k.from < 0 ? DEAL : [k.from, k.to, count(faces, s, k.from, k.to)]; if (!legal(faces, s, m)) throw new Error("bad step"); out.push(m); s = play(faces, s, m); }
  return out;
}

/** True only if every line of play from here has been tried and none wins. */
export function stuck(faces: number[], s: State, budget = 2500) {
  const name = (t: State) => t.piles.map((p, i) => `${p.map((c) => faces[c]).join()}/${t.down[i]}`).sort().join("|") + t.stock.length, seen = new Set([name(s)]), todo = [s];
  while (todo.length) {
    const t = todo.pop()!, all: Move[] = t.stock.length ? [DEAL] : [];
    t.piles.forEach((_, i) => { for (let n = tail(faces, t, i); n; n--) t.piles.forEach((_, j) => { if (legal(faces, t, [i, j, n])) all.push([i, j, n]); }); });
    for (const m of all) {
      const u = play(faces, t, m), k = name(u);
      if (u.piles.every((p) => !p.length) && !u.stock.length) return false;
      if (!seen.has(k)) { if (seen.size >= budget) return false; seen.add(k); todo.push(u); }
    }
  }
  return true;
}
