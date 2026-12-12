// Plays many duels between computer gunners. Run from this folder: node check.mjs
import { begin, aim, fire, step, winner } from "./rules.ts";
let q = 1; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
for (const [n, me, them] of [[2, "hard", "easy"], [2, "hard", "hard"], [4, "hard", "easy"]]) {
  let wins = 0, shots = 0, slow = 0; const N = 150;
  for (let g = 0; g < N; g++) { const s = begin(n, g * 5 + 2, g % n), ev = []; let k = 0; while (winner(s) === -1) { const t = performance.now(), [a, p, w] = aim(s, s.turn === 0 ? me : them, rand); slow = Math.max(slow, performance.now() - t); fire(s, a, p, w); let f = 0; while (s.shots.length) { ev.length = 0; step(s, 1 / 120, ev); if (++f > 20000) throw new Error("shot never lands"); } if (++k > 400) throw new Error("never ends"); } shots += k; if (winner(s) === 0) wins++; }
  console.log(`${n} tanks, seat 0 ${me} vs ${them}: wins ${Math.round(100 * wins / N)}%, ${Math.round(shots / N)} shots a game, slowest aim ${Math.round(slow)} ms`);
}
