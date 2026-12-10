// Plays every hole with people of different skill, under the rules of the game: par plus three strokes. Run from this folder: node check.mjs [rounds] [step]
import { HOLES } from "./data.ts";
import { people, round } from "./people.mjs";
import * as r from "./rules.ts";

const rounds = +(process.argv[2] ?? 6), skip = +(process.argv[3] ?? 1), count = HOLES.length / 2, bad = [], ms = [], sum = {}, turned = [];
const at = (a, q) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];
for (let n = 1; n <= count; n += skip) {
  const t0 = performance.now(), h = r.make(n * 1000 + HOLES[n * 2 - 2], n), par = HOLES[n * 2 - 1]; ms.push(performance.now() - t0); const f = r.field(h), group = n <= 10 ? "1-10" : n <= 50 ? "11-50" : n <= 100 ? "51-100" : n <= 200 ? "101-200" : "201-";
  for (const who of Object.keys(people)) {
    const a = Array.from({ length: rounds }, () => round(h, f, who, par + (n < 10 ? 4 : 3))), q = ((sum[group] ??= {})[who] ??= { won: 0, par: 0, all: 0, time: [], strokes: 0, pars: 0 }), won = a.filter((x) => x.strokes <= par + (n < 10 ? 4 : 3));
    q.won += won.length; q.par += a.filter((x) => x.strokes <= par).length; q.all += a.length; q.pars += par * a.length; for (const x of a) { q.time.push(x.time); q.strokes += x.strokes; }
    if (who === "expert" && !a.some((x) => x.strokes <= par)) bad.push(n);
  }
  if (n % 10 === 0) { const m = r.mirror(h), a = Array.from({ length: rounds }, () => round(m, r.field(m), "good").strokes); turned.push(a.reduce((x, y) => x + y) / a.length - par); }
}
for (const [g, w] of Object.entries(sum)) console.log(`holes ${g}`.padEnd(14), Object.entries(w).map(([k, q]) => `${k} ${Math.round((100 * q.won) / q.all)}% won, ${Math.round((100 * q.par) / q.all)}% par or better, ${(q.strokes / q.all).toFixed(1)} strokes (par ${(q.pars / q.all).toFixed(1)}), ${Math.round(at(q.time, 0.5))} s`).join("\n               "));
console.log("holes an expert did not play in par:", bad.length ? bad.join(", ") : "none", "  in a mirror, strokes over par:", (turned.reduce((x, y) => x + y, 0) / turned.length).toFixed(2), "  making a hole takes", at(ms, 0.99).toFixed(1), "ms at most");
