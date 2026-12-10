// Makes data.ts: node make-data.mjs (Node 24 or later). Every board has one answer and can be reasoned out.
import { writeFileSync } from "node:fs";
import { answers, reason, shuffle, sizeOf } from "./rules.ts";

let h = 20261211;
const random = () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
const any = (x) => x[Math.floor(random() * x.length)];
const beside = (i, n) => [i >= n && i - n, i < n * n - n && i + n, i % n > 0 && i - 1, i % n < n - 1 && i + 1].filter((x) => x !== false);
function crowns(n) { for (;;) { const p = shuffle([...Array(n).keys()], random); if (p.every((c, r) => !r || Math.abs(c - p[r - 1]) > 1)) return p; } }
/** Does region g hold together without cell i? */
function holds(region, n, g, i) { const all = region.flatMap((x, j) => (x === g && j !== i ? [j] : [])), seen = new Set([all[0]]), todo = [all[0]]; while (todo.length) for (const j of beside(todo.pop(), n)) if (j !== i && region[j] === g && !seen.has(j)) { seen.add(j); todo.push(j); } return all.length > 0 && seen.size === all.length; }
function board(n) {
  const p = crowns(n), region = Array(n * n).fill(-1), eager = p.map(() => 0.15 + random() ** 1.6);
  p.forEach((c, r) => (region[r * n + c] = r));
  while (region.includes(-1)) { const i = any(region.flatMap((g, j) => (g < 0 ? [j] : []))), near = beside(i, n).map((j) => region[j]).filter((g) => g >= 0); if (near.length) { const g = any(near); if (random() < eager[g]) region[i] = g; } }
  // While there is a second answer, hand one of its cells to a neighbour, which spoils it.
  for (let t = 0; t < 150; t++) {
    const other = answers({ n, region }, 3).filter((a) => a.join() !== p.join());
    if (!other.length) return region;
    const o = any(other), moves = o.flatMap((c, r) => { const i = r * n + c; return p[r] === c || !holds(region, n, region[i], i) ? [] : [...new Set(beside(i, n).map((j) => region[j]))].filter((g) => g !== region[i]).map((g) => [i, g]); });
    if (!moves.length) return null;
    const [i, g] = any(moves); region[i] = g;
  }
  return null;
}
const total = 280, bySize = {}, out = [];
for (let l = 1; l <= total; l++) bySize[sizeOf(l)] = (bySize[sizeOf(l)] ?? 0) + 1;
for (const [n, count] of Object.entries(bySize)) {
  const got = new Map();
  let tries = 0;
  // Twice as many as needed, then every other one, so each size runs from easy to hard.
  while (got.size < count * 2) { tries++; const r = board(+n); if (!r) continue; const s = reason({ n: +n, region: r }); if (s && (n < 7 || s.effort > n * 3 - 5) && Math.max(...r.map((g) => r.filter((x) => x === g).length)) <= n * 2.6) got.set(r.join(""), s.effort + s.hardest * 10); }
  const list = [...got].sort((a, b) => a[1] - b[1]).filter((_, i) => i % 2 === (n === "5" ? 0 : 1));
  out.push(...list.map((x) => x[0]));
  console.log(n, list.length, "tries", tries, "effort", list[0][1], "to", list.at(-1)[1]);
}
writeFileSync(new URL("data.ts", import.meta.url), `// Made by make-data.mjs. One board per word: the region of each cell in reading order. Smaller and easier boards first.\nexport const stock = ("${out.join(" ")}").split(" ");\n`);
