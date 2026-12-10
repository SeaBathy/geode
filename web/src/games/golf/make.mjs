// Finds the holes: tries seeds for every level, lets good players play them, and writes the best seed and its par to data.ts.
// Run from this folder: node make.mjs [levels] [workers]
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { round } from "./people.mjs";
import * as r from "./rules.ts";

/** Strokes a good player should need. */
export const target = (n) => (n === 1 ? 1.6 : n < 4 ? 1.9 : (2 + 3.1 * (1 - Math.exp(-(n - 1) / 75))) * (n > 6 && n % 5 === 1 ? 0.8 : 1));
function find(level) {
  let top = null;
  for (let i = 0, good = 0; i < 400 && good < (level < 40 ? 14 : 9); i++) {
    const seed = level * 1000 + i, h = r.make(seed, level); if (!h) continue; const f = r.field(h); if (r.farFrom(f, ...h.tee) > 1e5) continue;
    const a = Array.from({ length: 10 }, () => round(h, f, "good", 9).strokes), mean = a.reduce((x, y) => x + y) / a.length; if (a.filter((n) => n > 9).length > 1) continue; good++;
    const spread = Math.max(...a) - Math.min(...a), off = Math.abs(mean - target(level)) + spread * 0.06 - Math.min(5, h.sand.length + h.slopes.length + h.posts.length + h.water.length + h.bars.length * 1.5 + h.hands.length * 1.5 + h.portals.length + h.strips.length) * 0.05;
    if (!top || off < top.off) top = { seed, off, mean };
  }
  return top && [top.seed, Math.max(2, Math.min(8, Math.round(top.mean + 0.2)))];
}
if (isMainThread) {
  const levels = +(process.argv[2] ?? 300), workers = +(process.argv[3] ?? 4), out = Array(levels).fill(null); let next = 1, left = levels;
  for (let k = 0; k < workers; k++) { const w = new Worker(fileURLToPath(import.meta.url), { workerData: 1 }), go = () => { if (next <= levels) w.postMessage(next++); else w.terminate(); }; w.on("message", ([n, v]) => { out[n - 1] = v; if (!(--left % 20)) console.log(left, "left"); if (!left) { if (out.some((v) => !v)) throw new Error(`no hole for level ${out.findIndex((v) => !v) + 1}`); const rows = []; for (let i = 0; i < out.length; i += 20) rows.push(`  ${out.slice(i, i + 20).map(([s, p], j) => `${s - (i + j + 1) * 1000}, ${p}`).join(", ")},`); writeFileSync(new URL("data.ts", import.meta.url), `// Made by make.mjs: for every level which try gave the best hole, and its par.\nexport const HOLES = [\n${rows.join("\n")}\n];\n`); } go(); }); go(); }
} else if (workerData) parentPort.on("message", (n) => parentPort.postMessage([n, find(n)]));
