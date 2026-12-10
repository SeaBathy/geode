// Plays every level with people of different skill, and shows that each can be won and can be won perfectly. Run from this folder: node check.mjs [games a level]
import { STRENGTH } from "./data.ts";
import { play } from "./play.mjs";
import { make } from "./rules.ts";

const games = +(process.argv[2] ?? 6), taste = (w) => Array.from({ length: 6 }, () => Math.exp((Math.random() - 0.5) * w));
/** blur: how badly a purchase is judged. every: seconds between looks at the purse. tries: an expert has played the level before and knows the best of a few plans. */
const people = { "first try": { blur: 1.3, every: 4, w: 1.8 }, casual: { blur: 0.75, every: 2.5, w: 1.2 }, good: { blur: 0.35, every: 1.2, w: 0.8 }, expert: { blur: 0.12, every: 0.6, w: 1.2, tries: 5 } };
const bands = [[1, 1], [2, 5], [6, 10], [11, 20], [21, 40], [41, 70], [71, 100], [101, 200], [201, 400], [401, STRENGTH.length]].filter(([a, b]) => a <= b && b <= STRENGTH.length);
console.log("levels".padEnd(10), bands.map(([a, b]) => `${a}-${b}`.padStart(9)).join(""));
for (const [who, k] of Object.entries(people)) { const line = bands.map(([a, b]) => { let won = 0, perfect = 0, t = 0, n = 0; const step = Math.max(1, Math.floor((b - a + 1) / 25)); for (let l = a; l <= b; l += step) for (let i = 0; i < (b === a ? 40 : games); i++) { const L = make(l, STRENGTH[l - 1]); let plan = taste(k.w); if (k.tries) { let top = -1; for (let j = 0; j < k.tries; j++) { const t = taste(k.w), q = play(L, { taste: t }), v = q.won ? 100 + q.lives : q.s.wave; if (v > top) { top = v; plan = t; } } } const r = play(L, { blur: k.blur, every: k.every, taste: plan }); won += r.won; perfect += r.perfect; t += r.t; n++; } return [won / n, perfect / n, t / n]; }); for (const [i, name] of ["won %", "perfect %", "seconds"].entries()) console.log(`${i ? "" : who}`.padEnd(10), line.map((v) => `${Math.round(v[i] * (i < 2 ? 100 : 1))}`.padStart(9)).join(""), name); }
// The proof, with the very steps the game takes.
let never = [], flawed = [], most = 0, longest = 0;
for (let n = 1; n <= STRENGTH.length; n++) { const l = make(n, STRENGTH[n - 1]); let won = false, perfect = false; for (let i = 0; i < 60 && !perfect; i++) { const r = play(l, { taste: i ? taste(1.6) : undefined, dt: 1 / 120 }); won ||= r.won; perfect ||= r.perfect; most = Math.max(most, r.most); if (r.won) longest = Math.max(longest, r.t); } if (!won) never.push(n); if (!perfect) flawed.push(n); }
console.log(`${STRENGTH.length} levels: ${never.length} never won ${never.join(" ")}; ${flawed.length} never perfect ${flawed.join(" ")}; most creatures at once ${most}; longest ${Math.round(longest)} s at single speed`);
