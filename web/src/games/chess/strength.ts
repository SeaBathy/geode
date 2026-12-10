// How hard each opponent thinks, around js-chess-engine (MIT).
import { ai, getFen, move, moves } from "js-chess-engine";

/**
 * base and extended are half-moves looked ahead, and quiescence is how far it follows captures after that. randomness
 * (hundredths of a pawn) lets it choose among moves that look nearly as good. The engine only knows the best move's score
 * exactly, so that also lets in mistakes: welcome in the two gentle ones, and 0 in the others. With `patience` it looks
 * one further, and again, until that many milliseconds have gone.
 */
interface Strength { level: number; randomness: number; patience: number; depth: { base: number; extended: number; check: boolean; quiescence: number } }
export const strengths: Record<string, Strength> = {
  beginner: { level: 1, randomness: 70, patience: 0, depth: { base: 1, extended: 0, check: false, quiescence: 0 } },
  casual: { level: 2, randomness: 35, patience: 0, depth: { base: 2, extended: 0, check: false, quiescence: 1 } },
  club: { level: 3, randomness: 0, patience: 0, depth: { base: 2, extended: 1, check: true, quiescence: 2 } },
  strong: { level: 4, randomness: 0, patience: 250, depth: { base: 3, extended: 0, check: true, quiescence: 4 } },
};
export interface Ask { id: number; fen: string; seen: string[]; strength: string }
/** Sent after each deeper look; the last one has done set. */
export interface Answer { id: number; move: string; done: boolean }

/** The engine answers { E2: "E4" }; the rest of the game speaks e2e4. It always promotes to a queen. */
const plain = (m: object) => Object.entries(m)[0].join("").toLowerCase();
/** Where the pieces stand and whose turn it is. */
export const place = (fen: string) => fen.split(" ").slice(0, 2).join(" ");
const worth: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const balance = (fen: string) => [...fen.split(" ")[0]].reduce((n, x) => n + (worth[x.toLowerCase()] ?? 0) * (x === x.toLowerCase() ? -1 : 1), 0) * (fen.split(" ")[1] === "w" ? 1 : -1);

/** Sound first moves, so that no two games need start alike. */
const openings: Record<string, string[]> = { w: ["e2e4", "d2d4", "c2c4", "g1f3"], b: ["e7e5", "c7c5", "e7e6", "c7c6", "g8f6"] };

export function think({ fen, seen, strength }: Omit<Ask, "id">, sofar: (move: string) => void = () => {}): string {
  const [, turn, , , , number] = fen.split(" ");
  if (number === "1" && strength !== "beginner" && (turn === "w" || /\/4P3\/|\/2P5\//.test(fen))) return openings[turn][Math.floor(Math.random() * openings[turn].length)];
  const s = strengths[strength] ?? strengths.casual, t = performance.now(), options = { level: s.level, randomness: s.randomness, play: false };
  let best = plain(ai(fen, { ...options, depth: s.depth }).move);
  // Each extra half-move takes roughly five times as long, so stop well before patience runs out.
  for (let base = s.depth.base + 1; base <= 9 && performance.now() - t < s.patience; base++) { sofar(best); best = plain(ai(fen, { ...options, depth: { ...s.depth, base } }).move); }
  // Don't shuffle to and fro when ahead: take the move that leaves the other side worst off without repeating.
  const after = (m: string) => getFen(move(fen, m.slice(0, 2), m.slice(2, 4))), repeats = (m: string) => seen.includes(place(after(m)));
  if (s.level > 1 && balance(fen) >= 2 && repeats(best)) {
    const others = (ai(fen, { ...options, analysis: true, depth: { ...s.depth, base: 2 } }).analysis ?? []).map((x) => plain(x.move)).filter((m) => !repeats(m)).slice(0, 8);
    // No reply at all means mate, or stalemate, which is no use: leave those to the search above.
    const scored = others.flatMap((m) => { const f = after(m); if (!Object.keys(moves(f)).length) return []; return [[m, ai(f, { ...options, randomness: 0, analysis: true, depth: { ...s.depth, base: 2 } }).bestScore ?? 0] as const]; }).sort((x, y) => x[1] - y[1]);
    if (scored.length && scored[0][1] < -100) best = scored[0][0];
  }
  return best;
}
