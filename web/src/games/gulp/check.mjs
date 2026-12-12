// Plays whole matches between computer players and checks they make sense. Run from this folder: node check.mjs
import { begin, step, bot, winner, view, TIME, PELLETS } from "./rules.ts";
for (const players of [2, 4, 8]) {
  let gulps = 0, biggest = 0, bytes = 0;
  for (let g = 0; g < 10; g++) {
    const s = begin(players, g * 7 + 1), ev = []; let frames = 0;
    while (winner(s) === -1) { const inputs = s.blobs.map((_, i) => bot(s, i)); ev.length = 0; step(s, 1 / 60, inputs, ev); gulps += ev.filter((e) => e.t === "gulp").length; if (++frames > TIME * 60 + 10) throw new Error("never ends"); if (s.pellets.length < PELLETS) throw new Error("gems ran short"); }
    biggest = Math.max(biggest, ...s.blobs.map((b) => b.best)); bytes = Math.max(bytes, JSON.stringify(view(s)).length);
    for (const b of s.blobs) if (!Number.isFinite(b.x + b.y + b.m) || b.m <= 0) throw new Error("bad blob");
  }
  console.log(`${players} players: ${(gulps / 10).toFixed(1)} swallowed a match, biggest ever ${Math.round(biggest)}, largest update ${bytes} bytes`);
}
