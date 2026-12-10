// Simulated players for make.mjs and check.mjs.
import * as r from "./rules.ts";
const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
/** turn: degrees off. pull: share of the strength off. tries: how many ways they consider. late: seconds off with moving things. */
export const people = { "first try": { turn: 2.6, pull: 0.1, tries: 14, late: 0.25 }, casual: { turn: 1.8, pull: 0.07, tries: 22, late: 0.18 }, good: { turn: 1.1, pull: 0.045, tries: 45, late: 0.1 }, expert: { turn: 0.6, pull: 0.028, tries: 120, late: 0.06 } };
/** Strokes one round took, and its seconds. */
export function round(h, f, who, most = 12) {
  const p = people[who], b = r.tee(h); let t = Math.random() * 9, strokes = 0, sunk = false; const from = t, emit = (w) => { if (w === "cup") sunk = true; };
  while (!sunk && strokes < most) {
    const [a, pull] = r.best(h, f, b, t, p.tries, Math.random); t += 2 + bell() * 0.3; const late = bell() * p.late; let best = t; // waits for the same moment of the bars, as well as they can
    if (h.bars.length + h.hands.length) { let w = 1e9; for (let k = 0; k < 12; k++) { const q = r.look(h, f, b, a, pull, t + k * 0.2); if (q < w) { w = q; best = t + k * 0.2; } } } t = best + late;
    r.strike(b, a + (bell() * p.turn * Math.PI) / 180, Math.max(0.04, pull * (1 + bell() * p.pull))); strokes++;
    for (let i = 0; i < 1200 && r.roll(h, b, t, 1 / 120, emit); i++) t += 1 / 120; b.rolling = false;
  }
  return { strokes: sunk ? strokes : most + 1, time: t - from };
}
