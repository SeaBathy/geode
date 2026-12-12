// Shoots many games with archers whose pull is a little off. Run from this folder: node check.mjs
import { aim, begin, loose, step } from "./rules.ts";
const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
function run(err) { const s = begin(Math.random() * 2 ** 31), ev = []; let t = 0; for (;;) { const [dx, dy] = aim(s); loose(s, dx * (1 + bell() * err), dy * (1 + bell() * err)); for (let k = 0; k < 360 && s.arrows.some((a) => a.flying); k++) { ev.length = 0; step(s, 1 / 120, ev); if (ev.some((e) => e.type === "lost")) return [s.score, s.shots, t]; } t += 3; if (s.shots > 400) return [s.score, s.shots, t]; } }
for (const [who, err] of [["first try", 0.07], ["casual", 0.05], ["good", 0.035], ["expert", 0.022]]) { const r = Array.from({ length: 300 }, () => run(err)).sort((a, b) => a[0] - b[0]); console.log(who.padEnd(10), "median", r[150][0], `(${r[150][1]} shots)`, "one in ten", r[270][0], "one in a hundred", r[297][0]); }
