// Plays levels and endless runs with people of different skill. Run from this folder: node check.mjs [levels] [last level]
import * as r from "./rules.ts";
import { PICTURES } from "./pictures.ts";

const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const seeded = (n) => { const s = { seed: Math.imul(n, 0x9e3779b1) | 0 }; return () => r.luck(s); };
/** lag: seconds behind. err: how far off, for each second the ball still has to fall. hand: how fast the thumb goes, in widths of the paddle's path a second. aim: how often a return is aimed. lapse: seconds between moments of looking elsewhere. */
export const people = { "first try": { lag: 0.34, err: 1.15, hand: 11, aim: 0, lapse: 11 }, casual: { lag: 0.27, err: 0.85, hand: 15, aim: 0.2, lapse: 18 }, good: { lag: 0.22, err: 0.55, hand: 22, aim: 0.55, lapse: 35 }, expert: { lag: 0.18, err: 0.34, hand: 32, aim: 0.85, lapse: 90 } };
const DT = 1 / 120;

export function play(s, who, most = 900) {
  const p = people[who], past = []; let t = 0, x = s.px, next = 0, slip = 0, spot = 0, waited = 0, away = 0;
  while (!s.over && t < most) {
    if (s.ready) { waited += 0.8; r.launch(s, (Math.random() - 0.5) * 1.2); past.length = 0; }
    past.push(s.balls.map((b) => [b.x, b.y, b.dx, b.dy, b.hold])); if (past.length > p.lag / DT) past.shift();
    const v = r.pace(s); let goal = null, soon = 1e9;
    for (const [bx, by, dx, dy, hold] of past[0]) {
      if (hold > 0 || dy <= 0 || by > r.PY) continue;
      const time = (r.PY - r.R - by) / (dy * v); if (time >= soon) continue; soon = time;
      const span = r.W - 2 * r.R; let q = (bx - r.R + dx * v * time) % (2 * span); if (q < 0) q += 2 * span; goal = r.R + (q > span ? 2 * span - q : q);
    }
    if (t > next) { next = t + 0.35; slip = bell() * p.err; const low = s.bricks.filter(r.breakable); const b = low[Math.floor(Math.random() * low.length)]; spot = Math.random() < p.aim && b ? Math.atan2(r.bx(s, b) - s.px, r.PY - r.by(s, b)) / 1.02 : bell() * 0.3; }
    const half = r.width(s) / 2;
    if (goal !== null) goal += slip * Math.max(0.35, soon - p.lag) - Math.max(-0.6, Math.min(0.6, spot)) * half;
    const gift = s.drops.filter((d) => d.k !== r.THORN && d.y > 6).sort((a, b) => b.y - a.y)[0];
    if (gift && (goal === null || soon - p.lag > (r.PY - gift.y) / 3.1 + 0.35)) goal = gift.x;
    if (goal === null) goal = past[0][0]?.[0] ?? 5;
    if (Math.random() < DT / p.lapse) away = t + 0.45 + Math.random() * 0.5;
    if (t > away) x += Math.max(-p.hand * DT, Math.min(p.hand * DT, goal - x)); x = Math.max(half, Math.min(r.W - half, x));
    if (s.endless) r.grow(s, PICTURES);
    r.step(s, DT, x, () => {}); t += DT;
  }
  return { won: s.won, time: t + waited, score: s.score, lost: s.lost };
}
const at = (a, q) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))], map = (a, k) => a.map((x) => x[k]);

if (process.argv[1]?.endsWith("check.mjs")) {
  const runs = +(process.argv[2] ?? 12), last = +(process.argv[3] ?? 300);
  for (const who of Object.keys(people)) {
    const a = Array.from({ length: runs * 8 }, () => play(r.endless(Math.floor(Math.random() * 1e9), PICTURES), who));
    console.log("endless", who.padEnd(10), "median", at(map(a, "score"), 0.5), `(${Math.round(at(map(a, "time"), 0.5))} s)`, "one in ten", at(map(a, "score"), 0.9), "one in fifty", at(map(a, "score"), 0.98), `(${Math.round(at(map(a, "time"), 0.98))} s)`);
  }
  const bad = [];
  for (let from = 1; from <= last; from = from < 10 ? from + 3 : from + (from < 40 ? 10 : 30)) {
    const line = [`levels ${from}`.padEnd(12)], till = Math.min(last + 1, from < 10 ? from + 3 : from + (from < 40 ? 10 : 30));
    for (const who of Object.keys(people)) {
      const a = [];
      for (let n = from; n < till; n++) { const b = Array.from({ length: who === "expert" ? runs : Math.ceil(runs / 3) }, () => play(r.make(n, seeded(n), PICTURES), who)); a.push(...b); if (who === "expert") { const w = b.filter((x) => x.won).length; if (w < runs * 0.5) bad.push(`${n}: ${w}/${runs}`); } }
      const w = a.filter((x) => x.won); line.push(`${who} ${Math.round((100 * w.length) / a.length)}% ${w.length ? Math.round(at(map(w, "time"), 0.5)) : "-"} s (${w.length ? Math.round(at(map(w, "time"), 0.95)) : "-"})`);
    }
    console.log(line.join("  "));
  }
  console.log("levels an expert clears less than half the time:", bad.length ? bad.join(", ") : "none");
}
