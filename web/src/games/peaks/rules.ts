// Three Peaks: layouts, rules, solver and level maker.
import { shuffled } from "../klondike/rules";

export const WILD = 52;
/** Each # is the left half of a card; a card lies on those in the row above that it touches. */
const maps: Record<string, string[]> = {
  twins: ["  #     #", " # #   # #", "# # # # # #"],
  trio: ["  #     #     #", " # #   # #   # #", "# # # # # # # # #"],
  peaks: ["   #     #     #", "  # #   # #   # #", " # # # # # # # # #", "# # # # # # # # # #"],
  gem: ["   #", "  # #", " # # #", "# # # #", " # # #", "  # #", "   #"],
  crown: ["#     #     #", " #   # #   #", "# # #   # # #", " # # # # # #", "# # # # # # #"],
  glass: ["# # # # # #", " # # # # #", "  # # # #", "   # # #", "  # # # #", " # # # # #"],
  pair: ["  #     #", " # #   # #", "# # # # # #", " # #   # #", "  #     #"],
  wall: ["# # # # # #", " # # # # #", "# # # # # #", " # # # # #", "# # # # # #"],
  ring: ["   # # #", "  # # # #", " # #   # #", "# #     # #", " # #   # #", "  # # # #", "   # # #"],
  valley: ["#         #", " #       #", "# #     # #", " # #   # #", "# # # # # #", " # # # # #"],
  castle: ["# #   # #   # #", " #     #     #", "# # # # # # # #", " # # # # # # #", "# # # # # # # #"],
  mountain: ["      #", "     # #", "    # # #", "   # # # #", "  # # # # #", " # # # # # #", "# # # # # # #"],
};
/** Where a card lies: x in half cards, y in rows. over lists the cards on top of it. */
export interface Place { x: number; y: number; over: number[] }
export function placesOf(name: string): Place[] {
  const out: Place[] = [];
  maps[name].forEach((row, y) => [...row].forEach((c, x) => { if (c === "#") out.push({ x, y, over: [] }); }));
  for (const p of out) out.forEach((q, j) => { if (q.y === p.y + 1 && Math.abs(q.x - p.x) < 2) p.over.push(j); });
  return out;
}

export interface Level { name: string; places: Place[]; /** Faces of the layout, then of the pile in order. The pile's first card starts the waste. */ faces: number[]; line: number[] }
/** Cards already taken, how far the pile is dealt, and the face to match. */
export interface State { gone: boolean[]; dealt: number; top: number }
/** A card of the layout, or -1 to turn the next card of the pile. */
/** JOKER is the power: the waste card becomes wild where it lies. */
export const DRAW = -1, JOKER = -2;

export const begin = (l: Level): State => ({ gone: l.places.map(() => false), dealt: 1, top: l.faces[l.places.length] });
export const open = (l: Level, s: State, i: number) => !s.gone[i] && l.places[i].over.every((j) => s.gone[j]);
export const matches = (a: number, b: number) => a === WILD || b === WILD || [1, 12].includes(Math.abs((a % 13) - (b % 13)));
export const left = (l: Level, s: State) => l.faces.length - l.places.length - s.dealt;
export const legal = (l: Level, s: State, m: number) => (m === JOKER ? s.top !== WILD : m === DRAW ? left(l, s) > 0 : m >= 0 && m < l.places.length && open(l, s, m) && matches(l.faces[m], s.top));
export function play(l: Level, s: State, m: number): State { return m === JOKER ? { ...s, top: WILD } : m === DRAW ? { ...s, dealt: s.dealt + 1, top: l.faces[l.places.length + s.dealt] } : { ...s, gone: s.gone.map((g, i) => g || i === m), top: l.faces[m] }; }
export const choices = (l: Level, s: State) => l.places.map((_, i) => i).filter((i) => legal(l, s, i));
export const won = (s: State) => s.gone.every((g) => g);

/** Tries everything, best looking first. null means it cannot be won, or that the budget ran out. */
export function solve(l: Level, from: State, budget = 30000): number[] | null {
  const n = l.places.length, pile = l.faces.slice(n), gone = [...from.gone], under: number[][] = l.places.map(() => []), cover = l.places.map((p) => p.over.filter((j) => !gone[j]).length), seen = new Set<number>(), path: number[] = [];
  l.places.forEach((p, i) => p.over.forEach((j) => under[j].push(i)));
  let mask = 0, rest = 0, nodes = 0;
  gone.forEach((g, i) => { if (g) mask += 2 ** i; else rest++; });
  const go = (dealt: number, top: number): boolean => {
    if (!rest) return true;
    const key = (mask * 32 + dealt) * 14 + (top === WILD ? 13 : top % 13);
    if (seen.has(key) || ++nodes > budget) return false;
    seen.add(key);
    const list: [number, number][] = [];
    for (let i = 0; i < n; i++) if (!gone[i] && !cover[i] && matches(l.faces[i], top)) { let frees = l.places[i].y * 0.1; for (const u of under[i]) frees += cover[u] === 1 ? 1 : 0.3; list.push([frees, i]); }
    list.sort((a, b) => b[0] - a[0]);
    for (const [, i] of list) {
      gone[i] = true; rest--; mask += 2 ** i; for (const u of under[i]) cover[u]--; path.push(i);
      if (go(dealt, l.faces[i])) return true;
      gone[i] = false; rest++; mask -= 2 ** i; for (const u of under[i]) cover[u]++; path.pop();
    }
    if (dealt < pile.length) { path.push(DRAW); if (go(dealt + 1, pile[dealt])) return true; path.pop(); }
    return false;
  };
  return go(from.dealt, from.top) ? path : null;
}

/** How often someone who just plays any card that fits would win, 0 to 1. */
export function ease(l: Level, games: number, random: () => number) {
  const n = l.places.length; let wins = 0;
  for (let g = 0; g < games; g++) {
    const cover = l.places.map((p) => p.over.length), gone = new Uint8Array(n); let top = l.faces[n], dealt = 1, rest = n;
    while (rest) {
      let pick = -1, k = 0;
      for (let i = 0; i < n; i++) if (!gone[i] && !cover[i] && matches(l.faces[i], top) && random() * ++k < 1) pick = i;
      if (pick >= 0) { gone[pick] = 1; rest--; top = l.faces[pick]; l.places.forEach((p, i) => { if (!gone[i] && p.over.includes(pick)) cover[i]--; }); }
      else if (n + dealt < l.faces.length) top = l.faces[n + dealt++]; else break;
    }
    if (!rest) wins++;
  }
  return wins / games;
}

const tour = ["twins", "trio", "gem", "peaks", "pair", "valley", "crown", "wall", "peaks", "glass", "ring", "mountain", "castle"];
export const nameOf = (level: number) => tour[(level - 1) % tour.length];
/** Wild cards turn up in the pile on every third level. */
const wilds = (level: number) => (level % 3 === 0 ? 1 + (level % 2) : 0);

export function make(level: number, random: () => number, name = nameOf(level)): Level {
  const places = placesOf(name), n = places.length;
  // The pile shrinks and careless play wins less often as levels go on, down to a floor at about level 150.
  const t = Math.min(1, (level - 1) / 150), aim = 0.95 - 0.8 * Math.sqrt(t), w = wilds(level);
  const size = Math.min(50 - n, Math.round(n * (0.95 - 0.3 * t)) + (level < 4 ? 5 : 3));
  let best: Level | null = null, near = 9;
  for (let k = 0, tries = 0; (k < 6 && tries < 40) || !best; tries++) {
    const a = shuffled(52, Math.floor(random() * 4294967296)), pile = a.slice(n, n + size);
    for (let i = 0; i < w; i++) pile.splice(2 + Math.floor(random() * (pile.length - 2)), 1, WILD);
    const l: Level = { name, places, faces: [...a.slice(0, n), ...pile], line: [] }, line = solve(l, begin(l), 3000);
    if (!line) continue;
    k++; l.line = line;
    const off = Math.abs(ease(l, 24, random) - aim);
    if (off < near) { near = off; best = l; }
    if (near < 0.06) break;
  }
  return best!;
}
