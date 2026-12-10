// Writes data.ts: the seconds allowed on levels 1-120. An unhurried player (a third of the hole's top speed, stopping to think before
// every move) clears each level; we then add plenty at first and less later on. Run with Node 24 or later: node tune.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { make, Table, TICK } from "./rules.ts";

// things.ts draws, so it can't be loaded here: the sizes are read from its text.
const text = readFileSync(new URL("./things.ts", import.meta.url), "utf8"), size = Object.fromEntries([...text.matchAll(/^ {2}(\w+): \{ name: "[^"]+", r: ([\d.]+)/gm)].map((m) => [m[1], +m[2]]));
for (const g of ["sapphire", "emerald", "ruby", "amethyst", "citrine"]) size[g] = +/r: ([\d.]+), gem: g/.exec(text)[1];
const themes = [...text.matchAll(/small: (\[.*?\]), middle: (\[.*?\]), large: (\[.*?\])/g)].map((m) => ({ small: JSON.parse(m[1]), middle: JSON.parse(m[2]), large: JSON.parse(m[3]) }));
export const level = (n, flip) => make(n, themes, (id) => { if (!size[id]) throw new Error(id); return size[id]; }, flip);
export function play(n, speed = 4.4, think = 0.3, flip = false) {
  const t = new Table(level(n, flip), 900); let wait = 0, sizes = 0; t.tell = (e) => { if (e.t === "grow") sizes++; };
  while (!t.done) { if (t.still && (wait -= TICK) <= 0) { const b = t.best(); if (b) t.aim(b.x, b.y); wait = think; } t.step(speed); }
  return { won: t.won, time: 900 - t.time, sizes, left: t.items.length, all: t.L.items.length, goals: t.L.goals.map((g) => `${g.need} ${t.L.kinds[g.k].id}`).join(", ") };
}
if (import.meta.main) {
  const out = [];
  for (let n = 1; n <= 120; n++) {
    const a = play(n), b = play(n, 4.4, 0.3, true); if (!a.won || !b.won) throw new Error(`level ${n} cannot be cleared`);
    const ease = Math.max(1.6, 2.6 - n * 0.013) + (n % 5 === 1 ? 0.25 : 0), s = Math.max(60, Math.ceil((Math.max(a.time, b.time) * ease + 10) / 5) * 5); out.push(s);
    if (n < 12 || n % 10 < 2) console.log(n, `${a.time.toFixed(0)} s, mirrored ${b.time.toFixed(0)} s -> ${s}`, `sizes ${a.sizes}`, `left ${a.left} of ${a.all}`, a.goals);
  }
  writeFileSync(new URL("./data.ts", import.meta.url), `// Made by tune.mjs. Seconds allowed on levels 1-120.\nexport const TIME = [${out.join(", ")}];\n`);
}
