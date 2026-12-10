// Makes data.ts: node make-data.mjs (Node 24 or later). Every puzzle is solved by reasoning alone, which also proves it has one solution.
import { writeFileSync } from "node:fs";
import { dig, reason, search } from "./rules.ts";

let h = 20261210;
const random = () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
const want = { hard: 240, expert: 240 }, got = { hard: [], expert: [] };
while (got.hard.length < want.hard || got.expert.length < want.expert) {
  const g = dig(search(Array(81).fill(0), 1, random)[0], 22, (x) => search(x, 2).length === 1, random), r = reason(g);
  const kind = r && { 2: "hard", 3: "expert" }[r.hardest];
  if (kind && got[kind].length < want[kind]) got[kind].push([g.join(""), r.effort]);
}
const list = (k) => `  ${k}: ("${got[k].sort((a, b) => a[1] - b[1]).map((x) => x[0]).join(" ")}").split(" "),`;
writeFileSync(new URL("data.ts", import.meta.url), `// Made by make-data.mjs. Puzzles from gentle to tough; 0 is an empty cell.\nexport const data: Record<string, string[]> = {\n${list("hard")}\n${list("expert")}\n};\n`);
for (const k of ["hard", "expert"]) console.log(k, got[k].length, "effort", got[k][0][1], "to", got[k].at(-1)[1], "clues", Math.min(...got[k].map((x) => x[0].replace(/0/g, "").length)));
