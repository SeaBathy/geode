export interface Spot { word: string; x: number; y: number; dx: number; dy: number }
export interface Puzzle { size: number; theme: string; grid: string[]; words: Spot[] }
type Themes = [name: string, words: string[]][];
type Dir = [number, number];
const ALL: Dir[] = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]];

/** Words the filler letters must never make, turned by 13 letters so nobody has to read them. */
const rude = "nff nefr fuvg cvff shpx shx shp phag pbpx qvpx penc fyhg juber jnax avt sht snttbg encr obbo cbea nany anmv uryy qnza gheq gjng cevpx ubzb fcvp qlxr cnxv tbbx pbba puvax xvyy ahqr chor frzra frk gvg phz obt cbb jrr crr xxx qvr qrnq cravf intvan ohz pyvg shps zhss fcnz qvyqb ovgpu onfgneq ergneq tnl yrfob cre fhpx snaal obyybpx ohttre gbffre frkl areq"
  .split(" ").map((w) => w.replace(/[a-z]/g, (l) => String.fromCharCode(((l.charCodeAt(0) - 84) % 26) + 97)));

/** Every place a word can be read in the grid, as lists of cells. */
function readings(grid: string[], size: number, word: string): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < grid.length; i++) if (grid[i] === word[0]) for (const [dx, dy] of ALL) {
    const x = i % size, y = Math.floor(i / size), ex = x + dx * (word.length - 1), ey = y + dy * (word.length - 1);
    if (ex < 0 || ey < 0 || ex >= size || ey >= size) continue;
    let k = 1; while (k < word.length && grid[i + (dx + dy * size) * k] === word[k]) k++;
    if (k === word.length) out.push(Array.from(word, (_, j) => i + (dx + dy * size) * j));
  }
  return out;
}

/** Grid size, number of words and directions: across and down, then slanting, then backwards. */
export function shape(level: number): { size: number; count: number; dirs: Dir[] } {
  const size = level <= 3 ? 6 : level <= 10 ? 7 : level <= 22 ? 8 : level <= 50 ? 9 : level <= 100 ? 10 : 11;
  const count = { 6: 4, 7: 6, 8: 7, 9: 9, 10: 10, 11: 12 }[size]!;
  return { size, count, dirs: level <= 15 ? ALL.slice(0, 2) : level <= 35 ? ALL.slice(0, 3) : level <= 60 ? ALL.slice(0, 4) : level <= 85 ? ALL.slice(0, 6) : ALL };
}

const shuffle = <T>(a: T[], random: () => number) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function make(level: number, themes: Themes, pick: number, random: () => number): Puzzle {
  const { size, count, dirs } = shape(level);
  // Small grids need a theme with enough short words, so step along until one fits.
  const fits = (t: string[]) => t.filter((w) => w.length <= size).length >= count + 2;
  let k = pick; while (!fits(themes[k % themes.length][1])) k++;
  const [theme, all] = themes[k % themes.length];
  for (let attempt = 0; ; attempt++) {
    const want = attempt < 60 ? count : Math.max(3, count - Math.floor(attempt / 60)), chosen: string[] = [];
    for (const w of shuffle(all.filter((x) => x.length <= size), random)) { const back = [...w].reverse().join(""); if (chosen.length < want && !chosen.some((c) => c.includes(w) || w.includes(c) || c.includes(back) || back.includes(c))) chosen.push(w); }
    chosen.sort((a, b) => b.length - a.length);
    const grid: string[] = Array(size * size).fill(""), words: Spot[] = [], taken: Set<number>[] = [], tally = new Map<string, number>();
    for (const word of chosen) {
      let best: Spot | null = null, score = -1e9;
      for (const [dx, dy] of dirs) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const ex = x + dx * (word.length - 1), ey = y + dy * (word.length - 1);
        if (ex < 0 || ey < 0 || ex >= size || ey >= size) continue;
        let share = 0, ok = true;
        for (let j = 0; j < word.length && ok; j++) { const g = grid[x + dx * j + (y + dy * j) * size]; if (g) { if (g === word[j]) share++; else ok = false; } }
        if (!ok || share === word.length) continue;
        // Mix the directions, and cross words a little.
        const v = random() * 3 + Math.min(2, share) * 0.5 - (tally.get(`${dx}${dy}`) ?? 0) * 0.9;
        if (v > score) { score = v; best = { word, x, y, dx, dy }; }
      }
      if (!best) break;
      const b = best, cells = Array.from(word, (_, j) => b.x + b.dx * j + (b.y + b.dy * j) * size);
      cells.forEach((c, j) => (grid[c] = word[j])); words.push(b); taken.push(new Set(cells)); tally.set(`${b.dx}${b.dy}`, (tally.get(`${b.dx}${b.dy}`) ?? 0) + 1);
    }
    if (words.length < chosen.length || chosen.length < want) continue;
    const free = grid.flatMap((g, i) => (g ? [] : [i])), empty = new Set(free), source = `${chosen.join("")}etaoinshrdlumcgbpfyw`, letter = () => source[Math.floor(random() * source.length)];
    for (const i of free) grid[i] = letter();
    // Swap out fillers until no rude word is made and each word reads in one place only.
    let clean = false;
    for (let pass = 0; pass < 30 && !clean; pass++) {
      const bad = new Set<number>(); let stuck = false;
      const reject = (cells: number[]) => { const f = cells.filter((c) => empty.has(c)); if (f.length) bad.add(f[Math.floor(random() * f.length)]); else stuck = true; };
      for (const w of rude) for (const r of readings(grid, size, w)) if (!taken.some((t) => r.every((c) => t.has(c)))) reject(r);
      for (const w of chosen) for (const r of readings(grid, size, w)) if (!taken.some((t) => r.every((c) => t.has(c)))) reject(r);
      if (stuck) break;
      clean = bad.size === 0;
      for (const i of bad) grid[i] = letter();
    }
    if (clean) return { size, theme, grid, words: shuffle(words, random) };
  }
}
