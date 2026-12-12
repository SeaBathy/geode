// Word Steps: turn the first word into the last, changing one letter at a time; every step must be a word. No imports.

export const plan = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return e < 4 ? { len: 3, steps: 3 } : e < 12 ? { len: 4, steps: 3 } : e < 30 ? { len: 4, steps: 4 } : e < 60 ? { len: 4, steps: 5 } : { len: 5, steps: 4 + (e % 3) }; };
export const oneApart = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d === 1; };
export function neighbours(w: string, words: Set<string>): string[] {
  const out: string[] = [];
  for (let i = 0; i < w.length; i++) for (let k = 97; k <= 122; k++) { const ch = String.fromCharCode(k); if (ch === w[i]) continue; const v = w.slice(0, i) + ch + w.slice(i + 1); if (words.has(v)) out.push(v); }
  return out;
}
/** Steps from every word to the target, by a breadth-first search back from it. */
export function distances(target: string, words: Set<string>): Map<string, number> {
  const d = new Map([[target, 0]]), todo = [target];
  for (let i = 0; i < todo.length; i++) for (const v of neighbours(todo[i], words)) if (!d.has(v)) { d.set(v, d.get(todo[i])! + 1); todo.push(v); }
  return d;
}
/** The shortest way from a word to the target, or null. */
export function path(from: string, target: string, words: Set<string>): string[] | null {
  const d = distances(target, words); if (!d.has(from)) return null;
  const out = [from]; let w = from;
  while (w !== target) { w = neighbours(w, words).find((v) => d.get(v) === d.get(w)! - 1)!; out.push(w); }
  return out;
}
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** A start and target from the easy words, exactly `steps` apart counting every word a player may use. */
export function make(n: number, seed: number, easy: string[], more: string[] = []): { from: string; to: string; steps: number; line: string[] } {
  const { len, steps } = plan(n), r = rng(seed), pool = easy.filter((w) => w.length === len && /^[a-z]+$/.test(w)), easySet = new Set(pool);
  const set = new Set([...pool, ...more.filter((w) => w.length === len && /^[a-z]+$/.test(w))]);
  for (let tries = 0; tries < 400; tries++) {
    const to = pool[Math.floor(r() * pool.length)], d = distances(to, set), far = [...d].filter(([w, k]) => k === steps && easySet.has(w)).map(([w]) => w);
    if (!far.length) continue;
    const from = far[Math.floor(r() * far.length)];
    return { from, to, steps, line: path(from, to, set)! };
  }
  // A short ladder is better than none.
  const to = pool[0], d = distances(to, set), from = [...d].filter(([w]) => easySet.has(w)).sort((a, b) => b[1] - a[1])[0][0];
  return { from, to, steps: d.get(from)!, line: path(from, to, set)! };
}
