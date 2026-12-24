// The boards of Queen Match, drawn by hand for this game, and the endless ones made after them. Pure data, no imports.
//
// A board is written in rows split by "/"; "*3" repeats a row. A row shorter than the board is mirrored: on an even board
// all of it, on an odd one all but its last letter. Letters:
//   .  gem                 _  hole in the board      1 2 3  hat box with that many layers
//   i  gem on ink          x  gem tied by a ribbon   X  ribbon on ink      b d  hat box of 1 or 2 layers on ink
//   g  gem on carpet       v  vase                   u  vase on ink
//   c  shut clam           o  open clam              w  vine                t  tea trolley
// Goals: a digit and number for a colour ("0:20"), or everything of a kind: B hat boxes, I ink, R ribbons, M carpet
// ("M:30" for part of it), V vases, P pearls, W vines, T trolleys. c4 or c6 plays with that many colours instead of five.

type Row = [goals: string, w: number, map: string];
export interface Plan { w: number; /** One letter a cell. */ map: string[]; goals: [what: number, n: number][]; colours: number[]; tide: boolean; /** Which number of the moves table it uses. */ entry: number }

const HAND: Row[] = [
  // 1-10: gems, then hat boxes, then ink.
  ["0:45 2:43 c4", 7, "....*7"],
  ["1:53 3:51 c4", 7, "_.../....*5/_..."],
  ["2:55 5:53 c4", 8, "....*7"],
  ["B 3:43 4:41 c4", 7, "....*3/1111/1..1/1111/...."],
  ["B 0:55 3:53 c4", 8, "....*4/1.1./..../1.1./...."],
  ["4:28 1:28", 8, "__../_.../....*4/_.../__.."],
  ["I 2:51 0:49 c4", 7, "..../iiii/i..i/i..i/i..i/iiii/...."],
  ["B I 1:24", 8, "....*2/.iii/.iii/.iii/1.../1111"],
  ["B 3:30", 8, "....*3/_1../_1../....*2/11.."],
  ["B I 0:28", 8, "_.../....*2/.2ii/.2ii/.2ii/..../_222"],
  // 11-20: thicker boxes, ribbons, the first tide, carpet.
  ["B 2:57 3:55 c4", 8, "....*5/.22./....*2"],
  ["5:30 2:30", 9, "..._.*3/.....*3/..._.*2"],
  ["R 1:51 2:49 c4", 8, "....*2/.xx./..../.xx./..../x..x/...."],
  ["R B 1:28", 8, "....*3/x.../x.1./x.1./....*2"],
  ["0:49 1:47 c4", 8, "....*8"],
  ["B 4:26", 9, "_..../.....*3/1.2../.1.2./..1.2/....."],
  ["M c4", 7, "....*5/.ggg/.ggg"],
  ["M:30 1:28", 8, "....*3/_.../_.../....*2/gg../gg.."],
  ["M:42 B", 8, "....*3/.1.1/..11/..../.ggg/...."],
  ["B R 0:32", 8, "_.../x.../.x../..x2/..2x/.x.2/x.../_..."],
  // 21-30: vases, then trolleys.
  ["V 0:49 5:47 c4", 7, "....*2/..v./..../.v../....*2"],
  ["V 3:26", 8, "....*4/v.../.v../..../...."],
  ["V I 1:24", 8, "....*3/iii./ivi./iii./....*2"],
  ["B V 3:22", 9, ".....*3/__.../__.../.1.1./.v.v./....."],
  ["2:30 4:30 R", 9, "__.../_..../..x../...x./..x../_..../__..."],
  ["T 0:53 5:51 c4", 7, "..t./....*6"],
  ["T 1:26", 8, ".t../....*7"],
  ["T B 4:18", 8, "..t./....*3/.11./....*3"],
  ["T I 3:24", 9, "..t../.....*2/_..../_.ii./..ii./.....*2"],
  ["B 0:41 3:39", 8, "_.../....*3/..1./.1../....*2"],
  // 31-40: mixtures, then clams.
  ["B 5:32", 9, "....._.../......_../......_../......_../......_../.11...11./.111.111./........."],
  ["I R", 8, "....*2/iX../iiX./.iiX/..ii/....*2"],
  ["P 3:47 4:45 c4", 7, "....*2/.o../..../..o./....*2"],
  ["P 0:26", 8, "....*3/..o./.c../....*3"],
  ["P B 5:20", 8, "_.../..../.1c./.1o./.2.1/..11/....*2"],
  ["M:34 V", 9, ".....*3/..v../.....*2/.v.../gg.../gg..."],
  ["T V", 8, "t.../....*2/..v./v.../....*3"],
  ["P I 2:32", 9, "_..../.....*2/.iii./.ioi./.iii./.....*2/_...c"],
  ["B 1:30 2:30", 8, "...._.../...._.../..1._.1./.1.._..1/1..._.../...._1../...._.1./...._..."],
  ["B P V 3:30", 8, "_.../....*3/2.c./.2../v.2./...."],
  // 41-50: vines.
  ["W 1:47 2:45 c4", 7, "....*4/w..w/w.../...."],
  ["W 4:28", 8, "....*3/.w../..../..w./....*2"],
  ["W B 2:22", 8, "....*4/1.../w1../ww1./...."],
  ["I W 0:36", 9, ".....*3/..iii/..iii/w.iii/w..../....."],
  ["3:24 B", 9, "_..../.....*4/..1.1/.1.1./....."],
  ["T W 2:24", 8, "..t./....*4/w.../w.../...."],
  ["M:36 R 4:28", 8, "g.../g..x/g.../..x./..x./g.../g..x/g..."],
  ["V R 1:22", 9, "...__/...../.x.../..v../...x./..v../.x.../...../...__"],
  ["P 5:32 W", 8, "....*3/c.o./....*2/..w./....*2"],
  ["B I W 0:28", 8, "....*2/2.ii/2.ii/.2ii/.2bb/w.../w.ii"],
  // 51-60: split boards.
  ["0:30 4:30", 9, "...._....*8"],
  ["B I 2:26", 9, "...._....*3/.ii._.11./.ii._.11./.ii._.11./...._....*2"],
  ["T B", 9, ".t.._/...._*3/.11._/...._*3"],
  ["V P", 8, "....*3/____/..c./.v../..v./...."],
  ["R M:34", 9, "....._.../....._.../..x.._.x./....._.../..x.._.x./....._.../gg..._.gg/gg..._.gg"],
  ["I 2:28", 9, "ii.../ii.../...../..___/...../ii.../ii..."],
  ["T R", 8, "t..t/..../.x../..x./.x../....*3"],
  ["B V", 8, "..../..../.22./.2v./.2v./.22./..../...."],
  ["P W 3:30", 9, "__.../_..../..c../...../.w..o/...../..c../_..../__..."],
  ["I 1:38 0:36", 8, "....*3/ii../.ii./..ii/....*2"],
  // 61-70: three-layer boxes.
  ["B 2:28", 8, "....*3/.3.3/..../..3./....*2"],
  ["B 3:34", 9, ".....*3/3...3/.2.2./..1../.....*2"],
  ["I B", 8, "_ii_/iiii/.ii./.11./.11./.ii./iiii/_ii_"],
  ["T B V", 9, "t..../.....*2/3.1../...../.v.2./.....*2"],
  ["M:40 5:28", 9, "__g__/_.g../..g../...../...../...../...../_..../__..."],
  ["R W 2:24", 8, "....*2/x..x/.x../..../w.x./w.../...x"],
  ["P B I 2:32", 9, "...../...../..11./.1ii./.1io./.1ii./..11./....."],
  ["V 0:32 5:32", 8, "_.../.v../..../..v./..v./..../.v../_..."],
  ["T I", 7, "t..t/..../iii./.iii/..ii/...i/...."],
  ["B R V 0:28", 8, "....*2/x2../.x2./..x2/v.../.v../...."],
  // 71-80: odd shapes.
  ["4:34 1:34", 9, "_...__.../....__.../....__.../........./........./...__..../...__..../...__..._"],
  ["I V 4:22", 9, "___../__.../_.iii/.iivi/_.iii/__.../___.."],
  ["B P 1:24", 8, "....*2/..11/1.1c/1.1o/..11/....*2"],
  ["W V 5:26", 8, "....*3/v..w/..../w..v/....*2"],
  ["2:22 B", 9, ".....*4/1...2/.1.../..1../....."],
  ["T M:34", 9, "...t./.....*3/__.../.....*2/ggg../ggg.."],
  ["I R B", 8, "..../X.../iX../iiX./biiX/bbii/..../...."],
  ["P V R", 9, "...../..x../...../v.o../..x../v.c../...../....."],
  ["B 0:34", 8, "_3../..2./...1/..../..../...1/..2./_3.."],
  ["T B W 0:28", 8, ".t../..../..../.21./..12/w.../w.../...."],
  // 81-90
  ["I", 9, "i...i/.i.i./..i../.i.i./i...i/.i.i./..i../....."],
  ["B W 3:28", 9, "_..../.....*2/..1.1/.w.1./..1.1/...../_...."],
  ["M:42 V", 8, "...g/...g/..../.v../..v./..../g.../g..."],
  ["P I", 8, "..../iici/i..i/..../..../i..i/iioi/...."],
  ["R 1:30 5:30", 9, ".x..x/...../..x../_..../_..../..x../...../.x..x"],
  ["T V B", 8, "..t./..../..../.vv./.22./..../..../...."],
  ["B I", 7, "..../..../.dd./.d.i/.dii/.dd./..../...."],
  ["V W P 4:24", 9, ".....*3/v.c.v/...../w.o.w/.....*2"],
  ["T I R", 9, "t.._t/..._./..._./.xi_./..ix_/..iix/...../....."],
  ["V 4:42", 8, "....*4/.v../..v./....*2"],
  // 91-100
  ["B M:36 2:28", 9, "...../...../.2.../...2./g..../gg.../ggg../gggg."],
  ["I W", 8, "_iii/_iii/..../..../w.../..../_iii/_iii"],
  ["P T", 8, "t.../..../..o./..../..c./..../....*2"],
  ["B V R 3:24", 9, "__..x/_..x./..x../.3..v/...../...v./_..../__..."],
  ["0:25 1:25 2:25", 8, "...._.../...._.../......../.______./......../..._..../..._..../..._...."],
  ["B", 9, ".....*2/.333./.3.3./.333./.....*3"],
  ["I P", 9, "_..../iiii./i..i./i.oi./i..i./iiii./...../_...."],
  ["W R T", 8, "...t/..../x.x./..../.x.x/w.../..../w..."],
  ["V I 4:30", 8, "..../.uu./.ii./..../..../.ii./.uu./...."],
  ["B P W 3:34", 9, "_..../...../..2../.2c2./..2../...../w...w/_...."],
  // 101-110
  ["5:36 3:36 R", 9, ".._.x/.._../x..../...../...../x..../.._../.._.x"],
  ["T B I", 8, "t.../..../..../bb../.bb./..bb/..../...."],
  ["M:44 W", 9, "ggggg/.....*3/__.../.....*2/w...."],
  ["V P I 1:28", 8, "_.../..../.ui./.io./.oi./.iu./..../_..."],
  ["I 0:22", 8, "....*3/i.i./.i.i/i.i./....*2"],
  ["B R W", 9, "...../...../2.x../.2.x./..2.x/...../w..../w...."],
  ["T V", 9, ".t._./..._./...../.v.../...../..v../...../....."],
  ["P B M:32", 8, "gg../gg../..../..2c/..2c/..../..../...."],
  ["I B V", 9, "..___/i..__/ii.._/iii../.1iii/..1ii/.v.1i/....1"],
  ["T W I 5:34", 8, ".t../..../..../iiii/w..w/iiii/..../...."],
  // 111-120
  ["B V 2:34", 9, "2...._.../.2..._.../..2.._.v./....._.../....._.../..2.._.v./.2..._.../2...._..."],
  ["R P 4:28", 8, "..../x.xo/..../.x.x/..../c.x./..../...."],
  ["M:46 B", 9, "g...g/...../..2../.2.2./...../.2.2./..2../g...g"],
  ["W V I", 9, "...../...../iiw../iiv../iiw../iiv../...../....."],
  ["T R", 7, ".t../..../x..x/..../.xx./..../...."],
  ["B I P", 9, "__.../_..../.dd../.doi./.dd.o/...../_..../__..."],
  ["V 3:36 W", 8, "..../v.../.v../..w./..../.w../..v./...v"],
  ["T B R", 9, "..t../...../...../x.2.x/_...3/x.2.x/...../....."],
  ["M:44 P V", 8, "..../.c../..../v..v/..../..o./gggg/...."],
  ["B 0:41 5:39", 9, "...../...../...../.1.../..1.2/.1.../...../....."],
];
export const HANDMADE = HAND.length;
/** Endless boards that have measured moves; after them the same ones come round again, turned about and in other colours. */
export const MADE = 240;

const LETTER: Record<string, number> = { B: 6, I: 7, R: 8, M: 9, V: 10, P: 11, W: 12, T: 13 };
function read([goals, w, map]: Row): { map: string[]; goals: [number, number][]; count: number } {
  const rows = map.split("/").flatMap((r) => { const [a, k] = r.split("*"); return Array(k ? +k : 1).fill(a.length === w ? a : a + [...a].reverse().join("").slice(w % 2)) as string[]; });
  let count = 5; const out: [number, number][] = [];
  for (const g of goals.split(" ")) { const [a, n] = g.split(":"); if (a[0] === "c") count = +a[1]; else out.push([LETTER[a] ?? +a, n ? +n : 0]); }
  return { map: rows.flatMap((r) => [...r]), goals: out, count };
}
/** Which colours are in play: those in the goals, and others that change from level to level. */
function pick(goals: [number, number][], count: number, n: number) {
  const out = goals.filter((g) => g[0] < 6).map((g) => g[0]); for (let k = 0; out.length < count; k++) { const c = (n * 5 + k) % 6; if (!out.includes(c)) out.push(c); }
  return out.sort();
}
function rng(seed: number) { let a = Math.imul(seed, 0x9e3779b1) | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Boards that came out too long when measured, drawn again. */
const AGAIN = [304, 357];
/** Endless boards that were over too soon when measured: the same boards with more to collect. */
const LONGER: Record<number, string> = {
  130: "M:39 I W 0:40", 131: "W M:33 2:32", 150: "I 5:41", 151: "P I 2:28", 154: "I W 3:28", 158: "R P M:32 1:28",
  170: "V I R 0:32", 176: "I P W 2:24", 177: "P W 3:36", 180: "B 0:38", 183: "P M:37 1:28", 184: "B M:29 3:28",
  189: "W M:32 3:32", 195: "W 2:32", 201: "V P B 0:24", 210: "M:30 4:43 0:41", 213: "W P 3:28", 214: "W 3:33",
  220: "M:37 T P 0:34", 230: "R I 4:36", 233: "W I 1:28", 236: "R I 2:28", 240: "2:37 3:35", 254: "W M:31 1:32",
  259: "P B 3:28", 260: "P M:37 W 0:40", 270: "T 1:34", 280: "V I M:37 0:39", 281: "T M:29 2:22", 290: "R T I 0:24",
  300: "I 0:36 3:34", 307: "W B 2:32", 320: "V W I 0:34", 324: "V B 3:28", 325: "M:29 R W 0:20", 330: "P 3:41 0:39",
  333: "B W 1:22", 338: "W M:29 P 1:28", 339: "W P 1:32", 350: "R I 1:38", 353: "M:32 W I 1:28", 360: "M:37 5:39",
};
/** An endless board: the outline of a hand-made one with a fresh, mirrored set of things on it. */
function made(n: number): Row {
  const r = rng(AGAIN.includes(n) ? n + 5000 : n), any = <T>(a: T[]) => a[Math.floor(r() * a.length)], hard = n % 10 === 0, tide = n % 15 === 0;
  let w = 8, cells: string[] = [];
  // An outline with room enough, and mirrored.
  for (let ok = false; !ok; ) { const row = HAND[Math.floor(10 + r() * (HAND.length - 10))]; w = row[1]; cells = read(row).map.map((c) => (c === "_" ? "_" : ".")); ok = cells.length >= 56 && cells.filter((c) => c === ".").length > 48 && cells.every((c, i) => c === cells[i - (i % w) + w - 1 - (i % w)]); }
  const h = cells.length / w, half = Math.ceil(w / 2), goals: string[] = [], bag = ["B", "I", "R", "M", "V", "P", "W", "T", "C"];
  const put = (want: number, from: number, to: number, letter: () => string, on = ".") => {
    for (let tries = 0; tries < 200 && want > 0; tries++) { const x = Math.floor(r() * half), y = from + Math.floor(r() * (to - from)), i = y * w + x, j = y * w + w - 1 - x; if (cells[i] !== on || cells[j] !== on) continue; cells[i] = cells[j] = letter(); want -= i === j ? 1 : 2; }
  };
  const colour = Math.floor(r() * 6);
  for (let k = tide ? 1 : hard || r() < 0.4 ? 3 : 2; k > 0; k--) {
    const what = bag.splice(Math.floor(r() * bag.length), 1)[0];
    if (what === "C") goals.push(`${colour}:${24 + Math.floor(r() * 12)}`);
    else {
      goals.push(what === "M" ? `M:${28 + Math.floor(r() * 12)}` : what);
      if (what === "B") { const thick = r(); put(6 + Math.floor(r() * 7), 2, h - 1, () => (r() < 0.5 ? "1" : thick < 0.6 ? "2" : "3")); }
      else if (what === "I") { const top = 1 + Math.floor(r() * 3); put(14 + Math.floor(r() * 9), top, Math.min(h, top + 5), () => "i"); }
      else if (what === "R") put(6 + Math.floor(r() * 5), 1, h, () => "x");
      else if (what === "M") put(8, any([0, h - 3]), h, () => "g");
      else if (what === "V") put(4 + Math.floor(r() * 4), 2, h - 1, () => "v");
      else if (what === "P") { const a = any(["c", "o"]); put(2 + Math.floor(r() * 3), 2, h - 1, () => a); }
      else if (what === "W") put(2 + Math.floor(r() * 3), Math.floor(h / 2), h, () => "w");
      else put(2, 0, 3, () => "t");
    }
  }
  // Tides want a colour as well, and so do boards with only a few things to reach.
  if ((tide && goals.length < 2) || (goals.length < 3 && !goals.some((g) => /^[BIM\d]/.test(g)))) goals.push(`${(colour + 1) % 6}:22`);
  return [LONGER[n] ?? goals.join(" "), w, cells.join("").match(new RegExp(`.{${w}}`, "g"))!.join("/")];
}

/** The plan of level n, for any n from 1 up. */
export function plan(n: number): Plan {
  const over = n - HANDMADE - 1, entry = over < 0 ? n : HANDMADE + 1 + (over % MADE), lap = over < 0 ? 0 : Math.floor(over / MADE), row = over < 0 ? HAND[n - 1] : made(entry), w = row[1];
  let { map, goals, count } = read(row), colours = pick(goals, count, entry);
  if (lap) { const turn = (c: number) => (c + lap) % 6; colours = colours.map(turn).sort(); goals = goals.map(([g, k]) => [g < 6 ? turn(g) : g, k]); if (lap % 2) map = map.map((_, i) => map[i - (i % w) + w - 1 - (i % w)]); }
  return { w, map, goals, colours, tide: n % 15 === 0, entry };
}
