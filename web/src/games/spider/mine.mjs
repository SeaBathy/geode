// Finds winnable Spider deals and writes <variant>.ts. Run from this folder: node mine.mjs <variant> <seconds> [beam widths...]
// Each entry is a seed and a full winning line, which is played through with the real rules before it is kept.
import { registerHooks } from "node:module";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
registerHooks({ resolve: (id, c, next) => next(/^\.\.?\//.test(id) && !/\.\w+$/.test(id) ? `${id}.ts` : id, c) });
const { deal, read, sizeOf, write } = await import("./rules.ts"), { solve } = await import("./solve.ts");

const [variant, seconds, ...w] = process.argv.slice(2), widths = w.length ? w.map(Number) : [20, 100], names = { one: [0], two: [0, 1], four: [0, 1, 2, 3] }[variant], WANT = 300;
const end = Date.now() + seconds * 1000, out = [];
function attempt(size, seed) {
  const d = deal(size, names, seed);
  for (let i = 0; i < widths.length; i++) { const r = solve(d.faces, d.first, widths[i]); if (r) { const text = r.map(write).join(""); if (!read(d, text)) throw new Error(`bad line for ${seed}`); return { seed, text, hard: i * 1000 + text.length }; } }
  return null;
}
// The small tables: for each size take the shortest of many.
for (let level = 1; level <= 10; level++) {
  if (out.length >= level) continue;
  const size = sizeOf(level), same = Array.from({ length: 10 }, (_, i) => i + 1).filter((l) => sizeOf(l).runs === size.runs).length, got = [];
  for (let seed = level * 1000, n = level === 1 ? 300 : 60; n--; seed++) { const r = attempt(size, seed); if (r) got.push(r); }
  got.sort((a, b) => a.hard - b.hard); out.push(...got.slice(0, same));
}
const full = []; let tried = 0;
for (let seed = 1; Date.now() < end; seed++) { tried++; const r = attempt(sizeOf(11), seed); if (r) full.push(r); }
full.sort((a, b) => a.hard - b.hard);
const need = Math.min(WANT, full.length), pick = [...out, ...Array.from({ length: need }, (_, i) => full[Math.floor((i * full.length) / need)])];
console.log(`${variant}: ${full.length} of ${tried} solved; by width ${widths.map((x, i) => `${x}: ${full.filter((f) => ((f.hard / 1000) | 0) === i).length}`).join(", ")}; lengths ${pick.filter((_, i) => i < 11 || i % 50 === 0).map((f) => f.text.length)}`);
const file = new URL(`./${variant}.ts`, import.meta.url);
writeFileSync(file, `// Made by mine.mjs: for each level a seed and a winning line, one character a move.\nexport const deals = ${JSON.stringify(pick.map((f) => `${f.seed.toString(36)} ${f.text}`))};\n`);
if (existsSync(file)) console.log(readFileSync(file).length, "bytes");
