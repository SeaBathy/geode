// Plays crews of perfect but slow players, and checks orders are always possible. Run from this folder: node check.mjs
import { begin, step, winner, answer, HULL } from "./rules.ts";
for (const [players, react] of [[1, 3], [2, 3.5], [4, 4], [6, 5]]) {
  let levels = 0; const N = 30;
  for (let g = 0; g < N; g++) {
    const s = begin(players, g * 3 + 1), ev = [], seq = Array(players).fill(0), plan = Array(players).fill(null); let t = 0;
    while (winner(s) === -1 && s.level < 25) {
      // Each player reads their order, then whoever owns the control does it after a while.
      for (let who = 0; who < players; who++) { const a = answer(s, who); if (!a) { plan[who] = null; continue; } const key = `${a.control}:${a.value}:${s.level}`; if (!plan[who] || plan[who].key !== key) plan[who] = { key, at: t + react * (0.6 + Math.random()) }; }
      const inputs = Array(players).fill(null);
      for (let who = 0; who < players; who++) { const p = plan[who], a = answer(s, who); if (p && a && t >= p.at) { const owner = s.controls[a.control].seat; seq[owner]++; inputs[owner] = { control: a.control, value: a.value, seq: seq[owner] }; plan[who] = null; } }
      ev.length = 0; step(s, 1 / 60, inputs, ev); t += 1 / 60; if (t > 3600) throw new Error("never ends");
      for (const c of s.controls) if (c.value < 0 || c.value > 3) throw new Error("bad value");
    }
    levels += s.level;
  }
  console.log(`${players} players reacting in about ${react} s: reach level ${(levels / N).toFixed(1)} on average (hull ${HULL})`);
}
