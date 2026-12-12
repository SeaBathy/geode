// How many shots each strength needs to sink a fleet. Run from this folder: node check.mjs
import { aim, fleet, lost } from "./rules.ts";
for (const skill of ["easy", "medium", "hard"]) { const n = []; for (let g = 0; g < 300; g++) { const sea = { ships: fleet(g * 31 + 7), shots: [] }; while (!lost(sea)) sea.shots.push(aim(sea, skill, Math.random)); n.push(sea.shots.length); } n.sort((a, b) => a - b); console.log(skill.padEnd(7), "median shots", n[150], "fewest", n[0], "most", n[299]); }
