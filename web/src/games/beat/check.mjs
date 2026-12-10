// Counts the bars of every tune, proves that every song can be played with two fingers, and plays many runs with people of different skill. Run from this folder: node check.mjs
import * as r from "./rules.ts";
import { tunes } from "./tunes.ts";

const DT = 1 / 120, ids = tunes.map((t) => t.id), bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()); let bad = 0;
for (const t of tunes) {
  const { bars, notes } = r.read(t), groups = t.chords.split("|"), low = Math.min(...notes.map((q) => q.step)), high = Math.max(...notes.map((q) => q.step)), s = r.compose(t, 0, "plain", 1);
  bars.forEach((b, i) => { if (Math.abs(b - t.bar) > 0.01) { bad++; console.log(`${t.id}: bar ${i + 1} has ${b} instead of ${t.bar}`); } }); if (groups.length !== bars.length) { bad++; console.log(`${t.id}: ${groups.length} chords for ${bars.length} bars`); } for (const c of t.chords.split(/[| ]/)) if (c !== "-" && !r.chord(c)) { bad++; console.log(`${t.id}: what is ${c}?`); }
  console.log(t.id.padEnd(8), `${Math.round(s.end)} s at stage 1, ${Math.round(r.compose(t, 10, "plain", 1).end)} s at stage 11, pitch ${low} to ${high}, notes a second at stages 1, 4, 8, 16:`, [0, 3, 7, 15].map((n) => { const x = r.compose(t, n, "plain", 1); return (x.notes.length / x.end).toFixed(1); }).join(" "));
}
let songs = 0, hard = 0; for (const t of tunes) for (let n = 0; n < 24; n++) for (const mod of Object.keys(r.PAY)) for (let k = 0; k < 4; k++) {
  const { notes } = r.compose(t, n, mod, k * 101 + 7); songs++;
  for (let i = 0; i < notes.length; i++) { const q = notes[i], busy = notes.filter((o) => o !== q && o.t <= q.t + 0.001 && o.t + Math.max(o.hold, 0.05) >= q.t); const same = notes.some((o) => o !== q && o.lane === q.lane && o.t <= q.t && o.t + o.hold + 0.09 > q.t); if (busy.length > 1 || same) { hard++; if (hard < 5) console.log(t.id, n, mod, q, busy, same); } }
}
console.log(`${songs} songs, ${hard} notes that need a third finger or a lane still in use${bad ? `, ${bad} mistakes in the tunes` : ""}`);

/** off: how far a tap is from the beat, late: their usual delay, slip: how often they miss one, fast: notes a second they can follow. */
function run({ off, late, slip, fast }, most = 1200) {
  const s = r.begin((Math.random() * 2 ** 31) | 0, ids); let song = null, plan = [], at = 0;
  while (s.phase !== "over" && s.time < most) {
    if (s.phase === "pick") { r.choose(s, Math.floor(Math.random() * 3)); song = null; }
    if (!song) {
      song = r.compose(tunes.find((t) => t.id === s.tune), s.n, s.mod, s.seed); at = 0; plan = [];
      song.notes.forEach((q, i) => { let near = 0; for (let j = i; j >= 0 && q.t - song.notes[j].t < 1; j--) near++; for (let j = i + 1; j < song.notes.length && song.notes[j].t - q.t < 1; j++) near++; const over = Math.max(0, near / 2 - fast * (s.mod === "fog" ? 0.85 : 1)); if (Math.random() < slip + over * 0.11) { if (Math.random() < 0.4) plan.push({ t: q.t + 0.05, lane: (q.lane + 1) % 4, i }); return; } const t = q.t + late + bell() * off * (1 + over * 0.2); plan.push({ t, lane: q.lane, i, up: q.hold ? t + q.hold + 0.02 : 0 }); }); plan.sort((a, b) => a.t - b.t);
    }
    r.step(s, song, ids, DT); while (at < plan.length && plan[at].t <= s.t) { r.press(s, song, plan[at].lane, plan[at].t); at++; }
  }
  return [s.score, s.time, s.songs];
}
const sure = run({ off: 0.001, late: 0, slip: 0, fast: 99 }, 600); console.log(`a perfect player after ten minutes: ${sure[0]} points, ${sure[2]} songs, ${sure[1] >= 600 ? "still playing" : "LOST"}`);
for (const [who, p] of [["first try", { off: 0.07, late: 0.05, slip: 0.1, fast: 1.7 }], ["casual", { off: 0.052, late: 0.035, slip: 0.05, fast: 2.5 }], ["good", { off: 0.036, late: 0.02, slip: 0.025, fast: 3.5 }], ["expert", { off: 0.024, late: 0.012, slip: 0.01, fast: 4.8 }]]) {
  const l = Array.from({ length: 300 }, () => run(p)).sort((a, b) => a[0] - b[0]), of = (q) => l[Math.floor(q * l.length)], show = (q) => `${of(q)[0]} (${Math.round(of(q)[1])} s, song ${of(q)[2] + 1})`;
  console.log(who.padEnd(10), "one in ten low", show(0.1), "| median", show(0.5), "| one in ten", show(0.9), "| one in 100", show(0.99));
}
