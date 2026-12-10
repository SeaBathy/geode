// Rules, solver and levels for Colour Pour. No imports, so check.mjs can run it in Node as it is.
export type Tubes = number[][];
type Move = [number, number];

/** The rules for bottles that hold a given number of units. */
export function sized(depth: number) {
  const canPour = (t: Tubes, a: number, b: number) => a !== b && t[a].length > 0 && t[b].length < depth && (!t[b].length || t[b].at(-1) === t[a].at(-1));
  const full = (t: number[]) => t.length === depth && t.every((c) => c === t[0]);
  const solved = (t: Tubes) => t.every((x) => !x.length || full(x));
  function pour(t: Tubes, a: number, b: number): [Tubes, number] {
    const n = t.map((x) => [...x]), c = n[a].at(-1)!;
    let k = 0;
    while (n[a].length && n[a].at(-1) === c && n[b].length < depth) { n[b].push(n[a].pop()!); k++; }
    return [n, k];
  }
  /** Moves worth making: never empties a finished bottle or shifts a single-colour one into an empty one. */
  const useful = (t: Tubes) => { const out: Move[] = []; let empty = false; for (let b = 0; b < t.length; b++) { if (!t[b].length) { if (empty) continue; empty = true; } for (let a = 0; a < t.length; a++) if (canPour(t, a, b) && !full(t[a]) && !(!t[b].length && t[a].every((c) => c === t[a][0]))) out.push([a, b]); } return out; };
  const worth = (t: Tubes) => t.reduce((n, x) => { for (let i = 1; i < x.length; i++) if (x[i] === x[i - 1]) n++; return n + (full(x) ? 2 : 0); }, 0);
  /** Depth-first with the tidiest moves first. Returns the moves to finish, or null if none was found within the budget. */
  function solve(start: Tubes, budget = 12000): Move[] | null {
    const seen = new Set<string>(), path: Move[] = [];
    const go = (t: Tubes): boolean => {
      if (solved(t)) return true;
      const k = t.map((x) => x.join("")).sort().join("|");
      if (seen.has(k) || seen.size > budget) return false;
      seen.add(k);
      for (const [mv, n] of useful(t).map((mv) => [mv, pour(t, ...mv)[0]] as const).sort((p, q) => worth(q[1]) - worth(p[1]))) { path.push(mv); if (go(n)) return true; path.pop(); }
      return false;
    };
    return go(start) ? path : null;
  }
  /** How many of some careless games get finished, and how far the others come, from 0 to 1. Lower is harder. */
  function ease(start: Tubes, tries: number, random: () => number) {
    let sum = 0;
    for (let i = 0; i < tries; i++) {
      let t = start;
      for (let k = 0; k < 300 && !solved(t); k++) {
        const m = useful(t); if (!m.length) break;
        // Like most people, joins colours before using up an empty bottle.
        const join = m.filter(([, b]) => t[b].length), from = join.length ? join : m;
        t = pour(t, ...from[Math.floor(random() * from.length)])[0];
      }
      sum += solved(t) ? 1 : (t.filter(full).length / start.length) * 0.5;
    }
    return sum / tries;
  }
  return { canPour, full, solved, pour, useful, solve, ease };
}

/** How many units at the bottom of each bottle are still unknown: a colour shows once it comes to the top. */
export const uncover = (t: Tubes, dark: number[]) => t.map((x, i) => { let n = x.length; while (n && x[n - 1] === x.at(-1)) n--; return Math.min(dark[i] ?? 0, n); });

/** More colours, then taller bottles, then unknown layers, and all along a pick of ever trickier mixes. Every fifth level is lighter. */
export function plan(level: number) {
  const e = level > 20 && level % 5 === 1 ? level * 0.6 : level;
  return {
    colours: Math.min(8, 2 + Math.ceil(e / 3)), depth: e < 30 ? 4 : e < 60 ? 4 + (level % 2) : e < 110 ? 5 : e < 160 ? 5 + (level % 2) : 6,
    dark: e >= 24 && (e < 80 ? level % 4 === 2 : e < 150 ? level % 2 === 0 : level % 3 > 0), choices: e < 12 ? 1 : Math.min(8, 1 + Math.floor(e / 12)),
  };
}
export function make(level: number, random: () => number): { tubes: Tubes; dark?: number[] } {
  const p = plan(level), { colours, depth } = p, { full, solve, ease } = sized(depth);
  let best: Tubes | null = null, low = 9;
  for (let k = 0; k < p.choices || !best; k++) {
    const bag = Array.from({ length: colours * depth }, (_, i) => Math.floor(i / depth));
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    const t = [...Array.from({ length: colours }, (_, i) => bag.slice(i * depth, (i + 1) * depth)), [], []];
    if (t.some(full) || !solve(t, p.choices > 1 ? 1500 : 12000)) continue;
    const m = p.choices > 1 ? ease(t, 14, random) : 0;
    if (m < low) { low = m; best = t; }
  }
  return p.dark ? { tubes: best!, dark: uncover(best!, best!.map((x) => x.length)) } : { tubes: best! };
}
