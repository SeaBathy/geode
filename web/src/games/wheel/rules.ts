// Crosswords made from the letters of one word. Used by make.mjs for the stored levels and by the game after those run out.

export interface Placed { word: string; x: number; y: number; down: boolean }
export interface Level { letters: string; words: Placed[]; w: number; h: number }
/** Small enough to read on the narrowest phone. */
export const WIDE = 9, TALL = 6;

export const canSpell = (word: string, letters: string) => { let left = letters; for (const l of word) { const i = left.indexOf(l); if (i < 0) return false; left = left.slice(0, i) + left.slice(i + 1); } return true; };
export const cellsOf = (p: Placed): [number, number][] => [...p.word].map((_, i) => (p.down ? [p.x, p.y + i] : [p.x + i, p.y]));

/** Crossings if the word may go here by crossword rules, or 0: letters agree, and nothing touches it that should not. */
function crossings(grid: Map<number, string>, owner: Map<number, number>, p: Placed) {
  const [dx, dy] = p.down ? [0, 1] : [1, 0], at = (x: number, y: number) => grid.get(x * 100 + y), n = p.word.length;
  if (at(p.x - dx, p.y - dy) || at(p.x + dx * n, p.y + dy * n)) return 0;
  let k = 0;
  for (let i = 0; i < n; i++) {
    const x = p.x + dx * i, y = p.y + dy * i, l = at(x, y);
    if (l) { if (l !== p.word[i] || (owner.get(x * 100 + y)! & (p.down ? 2 : 1))) return 0; k++; }
    else if (at(x + dy, y + dx) || at(x - dy, y - dx)) return 0;
  }
  return k;
}

/** Tries several layouts around the longest word and keeps the tidiest with `count` words, or null. */
export function lay(words: string[], count: number, random: () => number, tries = 24): Placed[] | null {
  let best: Placed[] | null = null, bestScore = -1e9;
  for (let t = 0; t < tries; t++) {
    const grid = new Map<number, string>(), owner = new Map<number, number>(), out: Placed[] = [];
    let x0 = 50, x1 = 50, y0 = 50, y1 = 50, crossed = 0;
    const put = (p: Placed) => { for (const [i, [x, y]] of cellsOf(p).entries()) { const k = x * 100 + y; grid.set(k, p.word[i]); owner.set(k, (owner.get(k) ?? 0) | (p.down ? 2 : 1)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } out.push(p); };
    put({ word: words[0], x: 50, y: 50, down: words[0].length <= TALL && random() < 0.3 });
    const left = words.slice(1).map((w) => ({ w, k: random() * 2.4 - w.length })).sort((a, b) => a.k - b.k).map((x) => x.w);
    for (let pass = 0; pass < 3 && out.length < count; pass++) for (const word of left) {
      if (out.length >= count) break;
      if (out.some((p) => p.word === word)) continue;
      let move: Placed | null = null, score = -1e9;
      for (const [k, l] of grid) for (let i = 0; i < word.length; i++) if (word[i] === l) for (const down of [false, true]) {
        const gx = Math.floor(k / 100), gy = k % 100, p = { word, x: down ? gx : gx - i, y: down ? gy - i : gy, down };
        const w = Math.max(x1, down ? p.x : p.x + word.length - 1) - Math.min(x0, p.x) + 1, h = Math.max(y1, down ? p.y + word.length - 1 : p.y) - Math.min(y0, p.y) + 1;
        if (w > WIDE || h > TALL) continue;
        const c = crossings(grid, owner, p);
        if (c && c < word.length) { const v = c * 9 - w * h * 0.35 + random() * 4; if (v > score) { score = v; move = p; } }
      }
      if (move) { crossed += 1; put(move); }
    }
    if (out.length < count) continue;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, v = crossed - w * h * 0.5 - Math.abs(w - h - 1) * 2 - grid.size * 0.2;
    if (v > bestScore) { bestScore = v; best = out.map((p) => ({ ...p, x: p.x - x0, y: p.y - y0 })); }
  }
  return best;
}

/** Wheel size and word count for a level: a gentle climb that settles, with easier ones mixed in. */
export function shape(level: number): [letters: number, words: number] {
  if (level <= 3) return [4, 3];
  if (level <= 12) return [4, 4];
  if (level <= 30) return [level % 4 === 0 ? 4 : 5, level % 4 === 0 ? 4 : level > 20 ? 6 : 5];
  if (level <= 70) return [level % 3 === 0 ? 6 : 5, level % 3 === 0 ? 6 : 6 + (level % 2)];
  if (level <= 150) return [level % 5 === 0 ? 5 : 6, 6 + (level % 3)];
  return [level % 4 === 0 ? 6 : 7, 7 + (level % 4)];
}

/** A level around one base word, or null if it has too few everyday words inside. */
export function build(base: string, count: number, pool: string[], random: () => number, tries?: number): Level | null {
  const inside = pool.filter((w) => w !== base && w.length <= base.length && canSpell(w, base));
  if (inside.length < count - 1) return null;
  const words = lay([base, ...inside], count, random, tries);
  if (!words) return null;
  const all = words.flatMap(cellsOf), letters = [...base];
  for (let i = letters.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [letters[i], letters[j]] = [letters[j], letters[i]]; }
  return { letters: letters.join(""), words, w: Math.max(...all.map((c) => c[0])) + 1, h: Math.max(...all.map((c) => c[1])) + 1 };
}

export const pack = (l: Level) => `${l.letters} ${l.words.map((p) => `${p.word}${p.x}${p.y}${p.down ? 1 : 0}`).join(" ")}`;
export function unpack(s: string): Level {
  const [letters, ...rest] = s.split(" "), words = rest.map((r): Placed => ({ word: r.slice(0, -3), x: +r.at(-3)!, y: +r.at(-2)!, down: r.at(-1) === "1" })), all = words.flatMap(cellsOf);
  return { letters, words, w: Math.max(...all.map((c) => c[0])) + 1, h: Math.max(...all.map((c) => c[1])) + 1 };
}
