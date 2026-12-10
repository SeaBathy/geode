// Four in a line: rules and an alpha-beta search on bitboards. Original code.
// Each column takes 7 bits, lowest cell first, the 7th always empty. JavaScript's bit operations stop at 32 bits,
// so columns 0-3 live in a low half (28 bits) and columns 4-6 in a high half (21 bits).

export const COLS = 7, ROWS = 6;
export type Skill = "easy" | "medium" | "hard";
const LOW = 0xfffffff, HIGH = 0x1fffff, BASE_L = 0x204081, BASE_H = 0x4081, CELLS_L = BASE_L * 63, CELLS_H = BASE_H * 63;
const EVEN_L = BASE_L * 0b010101, EVEN_H = BASE_H * 0b010101, WIN = 10000;

const bits = (v: number) => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return Math.imul((v + (v >>> 4)) & 0xf0f0f0f, 0x1010101) >>> 24; };
const downL = (l: number, h: number, s: number) => (l >>> s) | ((h << (28 - s)) & LOW);
const upH = (l: number, h: number, s: number) => ((h << s) | (l >>> (28 - s))) & HIGH;

// Results of threats(): the empty cells that would complete four for one side.
let tl = 0, th = 0;
function threats(l: number, h: number, allL: number, allH: number) {
  let a = (l << 1) & (l << 2) & (l << 3), b = (h << 1) & (h << 2) & (h << 3);
  for (let s = 6; s <= 8; s++) {
    const dl1 = downL(l, h, s), dh1 = h >>> s, dl2 = downL(l, h, 2 * s), dh2 = h >>> (2 * s), dl3 = s * 3 < 28 ? downL(l, h, 3 * s) : 0, dh3 = h >>> (3 * s);
    const ul1 = (l << s) & LOW, uh1 = upH(l, h, s), ul2 = (l << (2 * s)) & LOW, uh2 = upH(l, h, 2 * s), ul3 = (l << (3 * s)) & LOW, uh3 = upH(l, h, 3 * s);
    a |= (dl1 & dl2 & (dl3 | ul1)) | (ul1 & ul2 & (ul3 | dl1)); b |= (dh1 & dh2 & (dh3 | uh1)) | (uh1 & uh2 & (uh3 | dh1));
  }
  tl = a & CELLS_L & ~allL; th = b & CELLS_H & ~allH;
}

// Remembered positions: two key halves, a score, and depth, kind of bound and best column packed together.
const SIZE = 1 << 18, K1 = new Int32Array(SIZE), K2 = new Int32Array(SIZE), VAL = new Int16Array(SIZE), INFO = new Int32Array(SIZE);
const order = Array.from({ length: 43 }, () => new Int32Array(7)), rank = Array.from({ length: 43 }, () => new Int32Array(7));
let nodes = 0, limit = 0, stopped = false, flip = 0;

function judge(l: number, h: number, ol: number, oh: number, myL: number, myH: number, hisL: number, hisH: number, count: number) {
  // Whoever moved first profits from threats on rows 1, 3 and 5, the other from rows 2, 4 and 6.
  const first = count % 2 === 0, odd = (a: number, b: number) => bits(a & EVEN_L) + bits(b & EVEN_H), all = (a: number, b: number) => bits(a) + bits(b);
  const mo = odd(myL, myH), m = all(myL, myH), eo = odd(hisL, hisH), e = all(hisL, hisH);
  const mine = first ? mo : m - mo, his = first ? e - eo : eo;
  const centre = (a: number, b: number) => bits(a & (127 << 21)) * 4 + (bits(a & (127 << 14)) + bits(b & 127)) * 2 + bits(a & (127 << 7)) + bits(b & (127 << 7));
  return m * 12 + mine * 20 - e * 12 - his * 20 + centre(l, h) - centre(ol, oh);
}

/** Score for the side to move, whose stones are l, h. A win is worth more the sooner it comes. */
function search(l: number, h: number, allL: number, allH: number, count: number, depth: number, alpha: number, beta: number): number {
  if (count === 42) return 0;
  if ((++nodes & 1023) === 0 && performance.now() > limit) stopped = true;
  if (stopped) return 0;
  let pl = (allL + BASE_L) & CELLS_L, ph = (allH + BASE_H) & CELLS_H;
  threats(l, h, allL, allH); const myL = tl, myH = th;
  if ((myL & pl) | (myH & ph)) return WIN - count - 1;
  const ol = allL ^ l, oh = allH ^ h;
  threats(ol, oh, allL, allH); const hisL = tl, hisH = th, mustL = hisL & pl, mustH = hisH & ph, must = bits(mustL) + bits(mustH);
  if (must > 1) return -(WIN - count - 2);
  if (must) { pl = mustL; ph = mustH; }
  // Never play just below a cell the other side needs.
  pl &= ~(hisL >>> 1); ph &= ~(hisH >>> 1);
  if (!(pl | ph)) return count >= 41 ? 0 : -(WIN - count - 2);
  if (depth <= 0 && !must) return judge(l, h, ol, oh, myL, myH, hisL, hisH, count);

  const k1 = l + allL + BASE_L, k2 = h + allH + BASE_H, slot = (Math.imul(k1, 0x9e3779b1) ^ Math.imul(k2, 0x85ebca6b)) >>> 14;
  let hot = -1;
  if (K1[slot] === k1 && K2[slot] === k2) {
    const info = INFO[slot], v = VAL[slot], kind = (info >> 3) & 3; hot = info & 7;
    if (info >> 5 >= depth || Math.abs(v) > WIN - 100) { if (kind === 0 || (kind === 1 && v >= beta) || (kind === 2 && v <= alpha)) return v; }
  }
  const list = order[count], score = rank[count]; let n = 0;
  for (let c = 0; c < 7; c++) {
    const bl = c < 4 ? pl & (127 << (c * 7)) : 0, bh = c > 3 ? ph & (127 << ((c - 4) * 7)) : 0;
    if (!(bl | bh)) continue;
    let r = c === hot ? 999 : 0;
    if (!r) { threats(l | bl, h | bh, allL | bl, allH | bh); r = (bits(tl) + bits(th)) * 8 + 4 - Math.abs(3 - c); }
    let i = n++; while (i && score[i - 1] < r) { score[i] = score[i - 1]; list[i] = list[i - 1]; i--; }
    score[i] = r; list[i] = c;
  }
  let best = -WIN, pick = list[0]; const a0 = alpha;
  for (let i = 0; i < n; i++) {
    const c = list[i], bl = c < 4 ? pl & (127 << (c * 7)) : 0, bh = c > 3 ? ph & (127 << ((c - 4) * 7)) : 0;
    const v = -search(ol, oh, allL | bl, allH | bh, count + 1, depth - 1, -beta, -alpha);
    if (stopped) return 0;
    if (v > best) { best = v; pick = c; if (v > alpha) alpha = v; if (alpha >= beta) break; }
  }
  K1[slot] = k1; K2[slot] = k2; VAL[slot] = best; INFO[slot] = (Math.max(0, depth) << 5) | ((best >= beta ? 1 : best <= a0 ? 2 : 0) << 3) | pick;
  return best;
}

export interface Position { l: number; h: number; allL: number; allH: number; count: number; heights: number[] }
/** l and h are the stones of the side to move. */
export function position(moves: number[]): Position {
  const s = [0, 0, 0, 0], heights = Array<number>(7).fill(0);
  moves.forEach((c, i) => { const b = 1 << ((c % 4) * 7 + heights[c]++); s[(i % 2) * 2 + (c > 3 ? 1 : 0)] |= b; });
  const k = (moves.length % 2) * 2;
  return { l: s[k], h: s[k + 1], allL: s[0] | s[2], allH: s[1] | s[3], count: moves.length, heights };
}

/** Best column and a score for each, or -Infinity where a column is full. exact gives every column its true score, not just the best. */
export function think(moves: number[], ms: number, deepest = 42, exact = false): { best: number; scores: number[]; depth: number } {
  const p = position(moves), ol = p.allL ^ p.l, oh = p.allH ^ p.h, open = [3, 2, 4, 1, 5, 0, 6].map((c) => (flip ? 6 - c : c)).filter((c) => p.heights[c] < ROWS);
  flip = Math.random() < 0.5 ? 1 : 0; limit = performance.now() + ms; stopped = false; nodes = 0;
  let out = { best: open[0], scores: Array<number>(7).fill(-Infinity), depth: 0 };
  threats(p.l, p.h, p.allL, p.allH); const winL = tl, winH = th;
  for (let depth = 1; depth <= Math.min(deepest, 42 - p.count); depth++) {
    const scores = Array<number>(7).fill(-Infinity); let best = open[0], alpha = -WIN - 1;
    for (const c of open) {
      const b = 1 << ((c % 4) * 7 + p.heights[c]), bl = c < 4 ? b : 0, bh = c < 4 ? 0 : b;
      const v = (winL & bl) | (winH & bh) ? WIN - p.count : -search(ol, oh, p.allL | bl, p.allH | bh, p.count + 1, depth - 1, -WIN - 1, exact ? WIN + 1 : -alpha);
      if (stopped) break;
      scores[c] = v; if (v > alpha) { alpha = v; best = c; }
    }
    if (stopped) break;
    out = { best, scores, depth };
    if (Math.abs(alpha) > WIN - 100) break;
    open.sort((a, b) => (a === best ? -1 : b === best ? 1 : 0));
  }
  return out;
}

/** The four or more cells that won, as column * 7 + row, or an empty list. Only the last stone can have won. */
export function line(moves: number[]): number[] {
  const h = Array<number>(7).fill(0), who = new Map<number, number>();
  moves.forEach((c, i) => who.set(c * 7 + h[c]++, i % 2));
  if (!moves.length) return [];
  const c = moves.at(-1)!, r = h[c] - 1, me = (moves.length - 1) % 2, out = new Set<number>();
  for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const run = [c * 7 + r];
    for (const k of [1, -1]) for (let x = c + dc * k, y = r + dr * k; x >= 0 && x < 7 && y >= 0 && y < 6 && who.get(x * 7 + y) === me; x += dc * k, y += dr * k) run.push(x * 7 + y);
    if (run.length >= 4) run.forEach((q) => out.add(q));
  }
  return [...out].sort((a, b) => a - b);
}

/** The computer's column. Easy and medium slip the way people do: they overlook things, slanted lines most of all. */
export function choose(moves: number[], skill: Skill): number {
  const open = [0, 1, 2, 3, 4, 5, 6].filter((c) => moves.filter((m) => m === c).length < ROWS), any = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  if (skill === "hard") return moves.length ? think(moves, 260).best : 3;
  if (moves.length < 2) return any([2, 3, 3, 4]);
  const easy = skill === "easy", sees = (seq: number[]) => {
    const four = line(seq);
    if (!four.length) return false;
    const slanted = four[1] - four[0] !== 7 && four[1] - four[0] !== 1;
    return Math.random() < (easy ? (slanted ? 0.5 : 0.85) : slanted ? 0.93 : 1);
  };
  for (const c of open) if (sees([...moves, c])) return c;
  // A quiet move for me, then his: would that have been four?
  for (const c of open) { const other = open.find((o) => o !== c); if (other !== undefined && sees([...moves, other, c])) return c; }
  const { scores } = think(moves, 120, easy ? 2 : 4, true), loose = easy ? 30 : 7;
  const felt = open.map((c) => ({ c, v: Math.max(-400, Math.min(400, scores[c])) + (Math.random() + Math.random() - 1) * loose })).sort((a, b) => b.v - a.v);
  return felt[0].c;
}
