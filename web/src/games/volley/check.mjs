// Plays whole matches between computer players. Run from this folder: node check.mjs
import { begin, step, bot, winner } from "./rules.ts";
for (const [players, skills] of [[2, [1, 0.6]], [3, [1, 0.6, 0.6]], [4, [0.8, 0.8, 0.8, 0.8]]]) {
  let total = 0, wins0 = 0, longest = 0, sends = 0; const N = 60;
  for (let g = 0; g < N; g++) { const s = begin(players, g * 11 + 5), ev = []; let t = 0; while (winner(s) === -1) { ev.length = 0; step(s, 1 / 60, s.courts.map((_, i) => bot(s, i, skills[i])), ev); sends += ev.filter((e) => e.t === "send").length; t += 1 / 60; if (t > 900) throw new Error("never ends"); } total += t; longest = Math.max(longest, t); if (winner(s) === 0) wins0++; }
  console.log(`${players} players: ${Math.round(total / N)} s a match (longest ${Math.round(longest)}), ${Math.round(sends / N)} gems sent across, seat 0 wins ${Math.round(100 * wins0 / N)}%`);
}
