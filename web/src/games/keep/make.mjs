// Finds out for every level how strong its creatures may be and still be beaten, and sets them below that. Run from this folder: node make.mjs
// It plays each level with many tastes in towers, goes up until none of them wins, then takes a share that grows with the level number.
import { writeFileSync } from "node:fs";
import { play } from "./play.mjs";
import { make } from "./rules.ts";

const LEVELS = +(process.argv[2] ?? 600), taste = () => Array.from({ length: 6 }, () => Math.exp((Math.random() - 0.5) * 1.6));
/** The share of the most that can be beaten. A breather after every fifth level, a harder one at every tenth. */
export const share = (n) => (n === 1 ? 0.3 : (0.36 + 0.44 * (1 - Math.exp(-n / 70))) * (n % 5 === 1 ? 0.85 : n % 10 === 0 ? 1.06 : 1));
const wins = (n, m, tries) => { for (let i = 0; i < tries; i++) if (play(make(n, m), { taste: i ? taste() : undefined }).won) return true; return false; };
/** Won three times by three different plans at the strength it gets, and once with nobody getting through, or it is made weaker. */
const settle = (n, m) => { for (;;) { let won = 0, clean = false; for (let i = 0; i < 24 && won < 3; i++) { won += play(make(n, m), { taste: taste(), every: 1 }).won; } for (let i = 0; i < 40 && won >= 3 && !clean; i++) clean = play(make(n, m), { taste: taste(), dt: 1 / 120 }).perfect; if (won >= 3 && clean) return m; m = Math.round(m * 92) / 100; } };
const out = [];
for (let n = 1; n <= LEVELS; n++) {
  let lo = 0.05, hi = 30; for (let i = 0; i < 9; i++) { const m = Math.sqrt(lo * hi); if (wins(n, m, 10)) lo = m; else hi = m; }
  out.push(settle(n, Math.round(lo * share(n) * 100) / 100)); if (n % 50 === 0) console.log(n, out.slice(-10).join(" "));
}
writeFileSync(new URL("./data.ts", import.meta.url), `// Made by make.mjs: the strength of the creatures in each level, each one played and won by a simulated player.\nexport const STRENGTH = [${out.join(", ").replace(/((?:[^,]+, ){30})/g, "$1\n  ")}];\n`);
