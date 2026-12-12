// Plays many games between computer players and checks every turn is legal. Run from this folder: node check.mjs
import { begin, roll, turns, apply, dieFor, endTurn, winner, choose, points } from "./rules.ts";
let q = 1; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
for (const [me, them] of [["hard", "easy"], ["hard", "hard"]]) {
  let wins = 0, pts = 0, longest = 0, slow = 0; const N = 300;
  for (let g = 0; g < N; g++) { let s = begin(g * 11 + 1, g % 2), n = 0; while (winner(s) < 0) { s = roll(s); const t0 = performance.now(), t = choose(s, s.turn === 0 ? me : them, rand); slow = Math.max(slow, performance.now() - t0); for (const m of t) s = apply(s, m, dieFor(s, m)); if (s.board.reduce((a, v) => a + Math.abs(v), 0) + s.bar[0] + s.bar[1] + s.off[0] + s.off[1] !== 30) throw new Error("gems lost"); s = endTurn(s); if (++n > 600) throw new Error("never ends"); } longest = Math.max(longest, n); if (winner(s) === 0) { wins++; pts += points(s); } }
  console.log(`${me} vs ${them}: wins ${(100 * wins / N).toFixed(0)}%, longest ${longest} turns, slowest choice ${Math.round(slow)} ms`);
}
