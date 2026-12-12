// Plays the careful player against each strength, and a slower player too. Run from this folder: node check.mjs
import { begin, guide, step } from "./rules.ts";
for (const skill of ["easy", "medium", "hard"]) for (const [who, lag] of [["careful", 0.02], ["slow", 0.16]]) {
  let won = 0, goals = 0, time = 0;
  for (let g = 0; g < 40; g++) {
    const s = begin(g % 2 ? 1 : -1), ev = [], seen = []; let t = 0, over = null;
    while (over === null && t < 900) { seen.push(guide(s)); const aim = seen[Math.max(0, seen.length - 1 - Math.round(lag * 120))]; ev.length = 0; step(s, 1 / 120, aim, skill, ev); t += 1 / 120; for (const e of ev) if (e.type === "over") over = e.won; }
    if (over) won++; goals += s.mine; time += t;
  }
  console.log(skill.padEnd(7), who.padEnd(8), "won", won, "of 40, your goals a game", (goals / 40).toFixed(1), "minutes a game", (time / 40 / 60).toFixed(1));
}
