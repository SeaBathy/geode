// Checks the deck: 31 cards of 6, any two sharing exactly one symbol. Then plays matches between computer players.
import { deck, begin, step, bot, winner, SYMBOLS } from "./rules.ts";
const d = deck(); if (d.length !== SYMBOLS) throw new Error(`deck has ${d.length}`);
for (const c of d) if (c.length !== 6 || new Set(c).size !== 6 || c.some((x) => x < 0 || x >= SYMBOLS)) throw new Error("bad card " + c);
for (let a = 0; a < d.length; a++) for (let b = a + 1; b < d.length; b++) { const n = d[a].filter((x) => d[b].includes(x)).length; if (n !== 1) throw new Error(`cards ${a} and ${b} share ${n}`); }
for (const players of [2, 4, 8]) {
  let total = 0, wrong = 0; const N = 50;
  for (let g = 0; g < N; g++) { const s = begin(players, g * 5 + 1), memo = s.score.map(() => ({ round: -1, at: 0, tap: 0, seq: 0 })), ev = []; let t = 0; while (winner(s) === -1) { ev.length = 0; step(s, 1 / 60, s.score.map((_, i) => bot(s, i, memo[i])), ev); wrong += ev.filter((e) => e.t === "wrong").length; t += 1 / 60; if (t > 900) throw new Error("never ends"); } total += t; }
  console.log(`${players} players: ${Math.round(total / N)} s a match, ${(wrong / N).toFixed(1)} wrong taps`);
}
console.log("deck fine: every pair of cards shares exactly one symbol");
