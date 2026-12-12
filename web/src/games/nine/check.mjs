// Plays the computer levels against each other. Run from this folder: node check.mjs
import { begin, choose, moves, play, winner } from "./rules.ts";
let q = 1; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
for (const [a, b] of [["medium", "easy"], ["hard", "medium"]]) {
  let wins = 0, draws = 0, slow = 0; const N = 60;
  for (let g = 0; g < N; g++) { let s = begin(g % 2 ? 1 : 2); while (!winner(s)) { const t = performance.now(), m = choose(s, s.turn === 1 ? a : b, rand); slow = Math.max(slow, performance.now() - t); if (!moves(s).includes(m)) throw new Error("illegal"); s = play(s, m); } if (winner(s) === 1) wins++; if (winner(s) === 3) draws++; }
  console.log(`${a} vs ${b}: wins ${Math.round(100 * wins / N)}%, draws ${draws}, slowest move ${Math.round(slow)} ms`);
}
