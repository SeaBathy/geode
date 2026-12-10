import type { Group } from "./data";

/** Every way to split sixteen words into the four groups, stopping at `most`. */
export function solutions(words: string[], fits: Set<string>[], most = 4): string[][][] {
  const out: string[][][] = [], now: string[][] = fits.map(() => []);
  // Words with the fewest homes first keeps the search tiny.
  const order = [...words].sort((a, b) => fits.filter((f) => f.has(a)).length - fits.filter((f) => f.has(b)).length);
  const go = (i: number) => {
    if (out.length >= most) return;
    if (i === order.length) { out.push(now.map((g) => [...g])); return; }
    fits.forEach((f, k) => { if (f.has(order[i]) && now[k].length < 4) { now[k].push(order[i]); go(i + 1); now[k].pop(); } });
  };
  go(0);
  return out;
}

/** Four groups from different puzzles that cannot be confused: other tags, no shared words, and no word known to belong with another tag. */
export function mix(puzzles: Group[][], dictionary: Set<string>, random: () => number): Group[] {
  const all = puzzles.flatMap((p, i) => p.map((g, k) => ({ ...g, i, k }))).filter((g) => g.tag !== "?"), known = new Map<string, Set<string>>();
  for (const g of all) { const s = known.get(g.tag) ?? new Set(); known.set(g.tag, s); for (const w of [...g.words, ...g.also]) s.add(w); }
  const takes = (g: Group, w: string) => { if (g.tag !== "x") return known.get(g.tag)!.has(w); const [a, b] = g.name.toLowerCase().split("___").map((t) => t.trim()); return g.also.includes(w) || dictionary.has(a + w + b); };
  const out: typeof all = [];
  while (out.length < 4) {
    // One word-building group, and three plain ones of rising difficulty.
    const want = out.length === 3 ? all.filter((g) => g.tag === "x") : all.filter((g) => g.tag !== "x" && g.k === Math.min(2, out.length)), g = want[Math.floor(random() * want.length)];
    if (out.every((o) => o.i !== g.i && o.tag !== g.tag && !o.words.some((w) => takes(g, w) || g.words.includes(w)) && !g.words.some((w) => takes(o, w)))) out.push(g);
    else if (random() < 0.02) out.length = 0;
  }
  return out;
}
