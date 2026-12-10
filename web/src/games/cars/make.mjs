// Makes data.ts: node src/games/cars/make.mjs (up to 15 minutes). Not part of the app.
// Scatters vehicles, finds the position furthest from the way out, and keeps changing the hardest jams to find harder ones.
// Vehicles in two levels stand alike by half at most.
import { writeFileSync } from "node:fs";
import { explore, pack, scatter, vary } from "./rules.ts";

const LEVELS = 240, CAP = 8000;
let seed = 20260701;
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Fewest moves for each level: 3 to 30, with an easier one every fifth.
const want = Array.from({ length: LEVELS }, (_, i) => { const t = 3 + 27 * Math.pow(i / (LEVELS - 1), 0.78); return Math.round(i > 8 && i % 5 === 0 ? t * 0.7 : t); });
const need = new Map(); want.forEach((w) => need.set(w, (need.get(w) ?? 0) + 1));
const pool = new Map([...need.keys()].map((k) => [k, new Set()]));
const short = (k) => pool.has(k) && pool.get(k).size < need.get(k) * (k < 16 ? 2 : 1);
const pairs = (s) => s.match(/../g);
/** More than half its vehicles stand where they do in a jam we already have. */
const known = (s) => { const p = pairs(s); return [...pool.values()].some((set) => [...set].some((o) => { const q = new Set(pairs(o)); return p.length > 5 && p.filter((x) => q.has(x)).length > 0.5 * Math.min(p.length, q.size); })); };
let hard = [], idle = 0;
function judge(cars, at) {
  const m = explore(cars, at, CAP);
  if (!m || m.far.moves < 3) return;
  const k = m.far.moves, s = pack(cars, m.far.at);
  // A hard jam also holds positions nearer the way out; take the hardest kind still needed.
  if (k > 10) for (const w of [...need.keys()].filter((q) => q > 10 && q <= k && short(q)).sort((a, b) => b - a).slice(0, 4)) {
    const ring = m.ring(w), t = pack(cars, ring[Math.floor(random() * ring.length)]);
    if (!known(t)) { pool.get(w).add(t); idle += 60; break; }
  }
  // Small numbers of moves come with few vehicles, so early levels look simple.
  if (cars.length <= 4 + k * 0.8 && k < 11 && short(k) && !known(s)) pool.get(k).add(s);
  if (k >= 14 && k > (hard.length < 40 ? 0 : hard.at(-1).k) && !hard.some((h) => h.s === s)) { if (k > (hard[0]?.k ?? 0)) idle = 0; hard.push({ k, s }); hard.sort((a, b) => b.k - a.k); hard.length = Math.min(hard.length, 40); }
}
const began = Date.now();
for (let t = 0; [...need.keys()].some(short) && Date.now() - began < 900_000; t++) {
  // Start over with fresh jams once this family stops getting harder.
  if (++idle > 700) { hard = []; idle = 0; }
  if (hard.length > 3 && random() < 0.85) { const s = vary(hard[Math.floor(random() * random() * hard.length)].s, random); judge(s.cars, s.at); }
  else { const s = scatter(3 + Math.floor(random() * 11), random); judge(s.cars, s.at); }
  if (t % 10000 === 0) console.log(t, Math.round((Date.now() - began) / 1000) + "s", "still short:", [...need.keys()].filter(short).join(" "), "hardest", hard[0]?.k);
}
const taken = new Set(), out = [];
want.forEach((w, i) => {
  for (let d = 0; d < 30; d++) for (const k of [w - d, w + d]) { const s = [...(pool.get(k) ?? [])].filter((x) => !taken.has(x)); if (s.length) { const p = s[Math.floor(random() * s.length)]; taken.add(p); out.push([k, p]); return; } }
  throw new Error(`nothing left for level ${i + 1}`);
});
writeFileSync(new URL("./data.ts", import.meta.url), `// Made by make.mjs. Fewest moves as a base 36 digit, then two characters for each vehicle (see unpack in rules.ts).\nexport const parks = "${out.map(([k, s]) => k.toString(36) + s).join(" ")}".split(" ");\n`);
console.log(out.map(([k]) => k).join(" "));
