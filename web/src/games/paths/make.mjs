// Makes data.ts: node src/games/paths/make.mjs (a few minutes). Not part of the app.
// Every board is woven from its solution, then checked to have no other.
import { writeFileSync } from "node:fs";
import { around, pack, ways, weave } from "./rules.ts";

const LEVELS = 300;
let seed = 20260702;
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Size and number of pairs. Fewer pairs on a board make longer, harder paths. */
const plan = (l) => {
  const steps = [[1, 5, 5], [4, 5, 4], [9, 6, 6], [16, 6, 5], [26, 7, 7], [40, 7, 6], [58, 7, 5], [76, 8, 8], [105, 8, 7], [140, 8, 6], [170, 9, 8], [235, 9, 7]];
  let i = steps.findLastIndex((s) => l >= s[0]); if (l > 12 && l % 5 === 1) i = Math.max(2, i - 2);
  return steps[i].slice(1);
};
/** Bends and well spread lengths look and play better than long straight runs. */
const charm = ({ n, paths }) => {
  let bends = 0, edge = 0;
  for (const p of paths) { for (let i = 2; i < p.length; i++) if (p[i] - p[i - 1] !== p[i - 1] - p[i - 2]) bends++; for (let i = 1; i < p.length; i++) if (around(n, p[i]).length < 4 && around(n, p[i - 1]).length < 4) edge++; }
  const lengths = paths.map((p) => p.length);
  return (bends / (n * n)) * 2 - (edge / (4 * n)) * 0.6 - (lengths.filter((k) => k < 4).length / paths.length) * 0.8 - Math.max(...lengths) / (n * n);
};
const out = [], seen = new Set();
for (let l = 1; l <= LEVELS; l++) {
  const [n, k] = plan(l);
  // Lots of weaving is cheap, so look at many and check the prettiest first.
  const pool = []; while (pool.length < 60) { const b = weave(n, k, random); if (b) pool.push(b); }
  pool.sort((a, b) => charm(b) - charm(a));
  const b = pool.find((q) => !seen.has(pack(q)) && ways(q) === 1);
  if (!b) { l--; continue; }
  seen.add(pack(b)); out.push(pack(b)); if (l % 20 === 0) console.log(l);
}
writeFileSync(new URL("./data.ts", import.meta.url), `// Made by make.mjs: each board with its only solution (see unpack in rules.ts).\nexport const boards = "${out.join(" ")}".split(" ");\n`);
