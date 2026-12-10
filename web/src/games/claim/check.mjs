// Plays many runs with people of different skill and shows how far they get, and compares two ways to steer. Run from this folder: node check.mjs
import * as r from "./rules.ts";

const DT = 1 / 60, bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
/** tries, care, longest: how well they plan, how careful they are and how long a line they dare. see: seconds until they notice danger. slip: how often a turn comes a moment late. look: how far ahead they see a creature coming, in seconds. think: pause before the next line. */
function run({ tries, care, longest, see, slip, think, look }, most = 1500, shape = [36, 54]) {
  const s = r.begin((Math.random() * 2 ** 31) | 0, ...shape); let path = [], rest = 1, alarm = -1, late = 0, stuck = 0; const fields = [];
  while (s.phase !== "over" && s.t < most) {
    if (s.phase === "won") { fields.push(s.field); r.next(s, ...shape); path = []; rest = 1; }
    rest -= DT; late -= DT; if (rest > 0 && !s.line.length && s.beasts.some((b) => b.kind === "crawl" && b.t > 0 && Math.hypot(b.x - s.x, b.y - s.y) < 8 * look + 2)) rest = 0;
    if (s.line.length) {
      // Fire, or a creature about to cross their way: after a moment they go home or back, whichever looks safer.
      if (!path.length) path = r.undo(s); if (s.burn >= 0 || r.meets(s, path, look) < 9) { if (alarm < 0) alarm = see * (0.7 + Math.random() * 0.6); else if ((alarm -= DT) <= 0) { const ways = s.burn >= 0 ? [r.home(s)] : [path, r.home(s), r.undo(s)]; let best = path, top = -99; for (const w of ways) { if (!w.length) continue; const v = r.meets(s, w, look + 0.3) * 10 - w.length * 0.1; if (v > top) { top = v; best = w; } } path = [...best]; alarm = see; } } else alarm = -1;
    } else { alarm = -1; if (path.length && (s.cells[path[0]] === 0 || s.cells[path[1]] === 0) && r.meets(s, path, look * 1.6) < 9) { path = []; r.halt(s); rest = 0.15; } if (!path.length && rest <= 0) { path = r.plan(s, tries, care, longest, Math.random); rest = think * (0.6 + Math.random() * 0.8); if (!path.length) rest = 0.2; } }
    if (path.length && late <= 0) { const d = r.follow(s, path); if (d === -2) { path = s.line.length ? r.home(s) : []; } else if (d >= 0 && d !== s.dir) { if (s.dir >= 0 && Math.random() < slip) late = 0.05 + Math.random() * 0.1; else r.steer(s, d); } else if (d < 0 && s.line.length) path = r.home(s); }
    if (path.length && s.dir < 0 && rest < -3) { path = s.line.length ? r.home(s) : []; rest = 0; stuck++; }
    for (const e of r.step(s, DT)) if (e.k === "hurt") { path = []; rest = think + 0.5; }
  }
  return [s.score, s.t, s.n, stuck, s.biggest];
}
// Two ways to steer, tried with thumbs that shake and go askew: a swipe judged from where it began to where it ended, and a slide judged as soon as it has gone far enough.
for (const [who, skew, shake] of [["steady", 0.18, 1], ["hasty", 0.36, 2.5]]) {
  let swipe = 0, slide = 0, quick = 0, n = 20000; for (let i = 0; i < n; i++) {
    const d = i % 4, a = (d * Math.PI) / 2 + bell() * skew, long = 45 + Math.random() * 60, e = [Math.cos(a) * long + bell() * shake, Math.sin(a) * long + bell() * shake]; if ((Math.abs(e[0]) > Math.abs(e[1]) ? (e[0] > 0 ? 0 : 2) : e[1] > 0 ? 1 : 3) !== d) swipe++;
    const anchor = { x: bell() * 3, y: bell() * 3 }; let got = -1, u = 0; while (got < 0 && u < 1) { u += 0.08; got = r.slide(anchor, Math.cos(a) * long * u + bell() * shake, Math.sin(a) * long * u + bell() * shake, 16); } if (got !== d) slide++; quick += u;
  }
  console.log(`${who} thumbs: ${((100 * swipe) / n).toFixed(1)}% of finished swipes go wrong, ${((100 * slide) / n).toFixed(1)}% of slides, which are understood after ${Math.round((100 * quick) / n)}% of the move`);
}
for (const [who, p] of [["first try", { tries: 8, care: 0.7, longest: 16, see: 0.7, slip: 0.4, think: 1, look: 0.1 }], ["casual", { tries: 18, care: 1.2, longest: 20, see: 0.45, slip: 0.2, think: 0.7, look: 0.25 }], ["good", { tries: 45, care: 2.1, longest: 26, see: 0.28, slip: 0.06, think: 0.45, look: 0.5 }], ["expert", { tries: 80, care: 2.2, longest: 34, see: 0.2, slip: 0.02, think: 0.25, look: 0.8 }]]) {
  const l = Array.from({ length: +(process.argv[2] ?? 60) }, () => run(p, 600)).sort((a, b) => a[0] - b[0]), of = (q) => l[Math.floor(q * l.length)], show = (q) => `${of(q)[0]} (${Math.round(of(q)[1])} s, field ${of(q)[2] + 1})`;
  console.log(who.padEnd(10), "one in ten low", show(0.1), "| median", show(0.5), "| one in ten", show(0.9), "| best", show(0.999), "| largest piece", Math.round(l.reduce((n, x) => n + x[4], 0) / l.length) + "%", "| stuck", l.reduce((n, x) => n + x[3], 0));
}
