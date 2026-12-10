// Chooses from found.json, adds the levels about equal parts, checks every answer once more and writes data.ts: node pick.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { carve, even, mirror, Scene, whole } from "./sim.ts";
import { inView } from "./make.mjs";
import { shared } from "./share.mjs";

const found = JSON.parse(readFileSync(new URL("./found.json", import.meta.url), "utf8"));
const solved = (l) => { if (l.goal === "share") { let q = [whole(l.slabs[0].parts)]; for (const c of l.solution) q = carve(q, c); return even(q, l.share, l.tol); } const s = new Scene(l); for (const c of l.solution) { if (!s.cut(c).length) return false; s.run(); } return s.done; };
// How hard: few cuts that work, more cuts needed, shakier answers.
const hard = (f) => -Math.log(f.share + 0.002) + (f.l.cuts - 1) * 1.1 + (14 - f.steady) * 0.12;
const kinds = [...new Set(found.map((f) => f.kind))], WANT = 84;
// Each kind arrives in its own time, then they take turns.
const arrive = { beam: 1, column: 2, tray: 4, shelf: 8, table: 10, swing: 14, saw: 20, gate: 26, bounce: 32, many: 12, lever: 38 };
const pools = Object.fromEntries(kinds.map((k) => [k, found.filter((f) => f.kind === k && inView(new Scene(f.l)) && solved(f.l) && solved(mirror(f.l))).sort((a, b) => hard(a) - hard(b))]));
const took = {}, out = [], per = Math.ceil(WANT / kinds.length) + 3;
for (const k of kinds) { const p = pools[k], n = Math.min(per, p.length); took[k] = Array.from({ length: n }, (_, i) => p[Math.floor((i * (p.length - 1)) / Math.max(1, n - 1))]).filter((x, i, a) => a.indexOf(x) === i); }
const SHARE = [["bar", 0, 2, "row"], ["disc", 0, 2, "row"], ["block", 0.3, 2, "row"], ["bar", 0.2, 3, "row"], ["triangle", 0, 2, "row"], ["block", 0, 4, "cross"], ["wedge", 0.2, 2, "row"], ["ell", 0, 2, "row"], ["disc", 0, 4, "cross"], ["egg", 0.5, 2, "row"], ["taper", 0, 3, "row"], ["tee", 0.2, 2, "row"], ["house", 0, 2, "row"], ["egg", -0.4, 4, "cross"], ["star", 0.2, 2, "row"], ["ring", 0, 2, "row"], ["drop", 0.6, 2, "row"], ["disc", 0, 6, "pie"], ["boot", 0, 2, "row"], ["kite", 0.4, 3, "row"], ["cross", 0.3, 4, "cross"], ["arrow", -0.3, 2, "row"], ["hill", 0, 3, "row"], ["ring", 0, 4, "cross"], ["boat", 0, 2, "row"], ["triangle", 0.3, 4, "cross"], ["arch", 0, 4, "cross"], ["star", 0, 3, "row"]];
const LONG = [["loaf", 0, 4], ["stick", 0.1, 5], ["loaf", 0, 8], ["taper", 0, 5], ["lens", 0, 6], ["stick", -0.15, 7], ["hill", 0, 5], ["taper", 0.1, 7], ["lens", 0.1, 8], ["hill", 0, 6], ["loaf", 0.1, 10], ["taper", 0, 8]];
const queue = Object.fromEntries(kinds.map((k) => [k, [...took[k]]])); let s = 0, g = 0;
while (out.length < 120) {
  const n = out.length + 1; let l = null;
  if (n % 10 === 0 && g < LONG.length) { const [name, tilt, parts] = LONG[g++]; l = shared(name, tilt, parts, "row", parts > 6 ? 2.5 : 4, (n / 10) % 7); if (!l) console.log("no answer", name, parts); }
  else if ((n % 4 === 3 || n === 12) && s < SHARE.length) { const [name, tilt, parts, how] = SHARE[s++]; l = shared(name, tilt, parts, how, Math.max(parts > 2 ? 2 : 2.5, 6 - n * 0.06), (s * 3) % 7); if (!l) console.log("no answer", name, parts); }
  if (!l) {
    const ready = kinds.filter((k) => queue[k].length && (arrive[k] ?? 1) <= n); if (!ready.length) break;
    // The kind that is furthest behind goes next, unless it was just here.
    const last = out.slice(-2).map((x) => x.kind), by = (k) => queue[k].length / took[k].length + (last.includes(k) ? -1 : 0) + (arrive[k] === n ? 2 : 0), k = ready.sort((a, b) => by(b) - by(a))[0]; const f = queue[k].shift(); l = { ...f.l, kind: k, how: hard(f).toFixed(1) };
    // A spare cut while learning.
    if (n < 20 && n % 5) l.cuts++;
  }
  if (!solved(l) || !solved(mirror(l))) { console.log("bad", n, l.kind); continue; }
  out.push(l);
}
console.log(out.length, out.map((l) => `${l.kind ?? l.goal[0] + l.share}${l.how ? ":" + l.how : ""}/${l.solution.length}`).join(" "));
writeFileSync(new URL("./data.ts", import.meta.url), `// Made by make.mjs, share.mjs and pick.mjs. Every answer was simulated, both ways about.\nexport const LEVELS: unknown[] = [\n${out.map(({ kind, how, ...l }) => JSON.stringify(l, (k, v) => (Array.isArray(v) && !v.length && k !== "solution" ? undefined : typeof v === "number" ? Math.round(v * 1000) / 1000 : v))).join(",\n")},\n];\n`);
