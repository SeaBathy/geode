// Plays whole matches between computer players. Run from this folder: node check.mjs
import { begin, step, bot, winner, view } from "./rules.ts";
for (const players of [2, 4, 6]) {
  let rounds = 0, longest = 0, total = 0, bytes = 0; const N = 40;
  for (let g = 0; g < N; g++) {
    const s = begin(players, g * 13 + 3), ev = []; let t = 0, roundT = 0;
    while (winner(s) < 0) { ev.length = 0; step(s, 1 / 60, s.discs.map((_, i) => bot(s, i)), ev); t += 1 / 60; roundT += 1 / 60; for (const e of ev) if (e.t === "round") { rounds++; longest = Math.max(longest, roundT); roundT = 0; } if (t > 900) throw new Error("never ends"); }
    total += t; bytes = Math.max(bytes, JSON.stringify(view(s)).length);
  }
  console.log(`${players} players: ${(rounds / N).toFixed(1)} rounds a match, ${Math.round(total / N)} s a match, longest round ${Math.round(longest)} s, update ${bytes} bytes`);
}
