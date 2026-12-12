// Plays many deals with one player against three others and reports how often seat 0 ends lowest. Run from this folder: node check.mjs
import { begin, pass, choosePass, choose, legal, play, done, score } from "./rules.ts";
let q = 1; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
for (const [me, them] of [["hard", "easy"], ["easy", "hard"], ["hard", "hard"], ["easy", "easy"]]) {
  let low = 0, sum = 0; const N = 3000;
  for (let g = 0; g < N; g++) {
    let s = begin(g * 31 + 7); s = pass(s, s.hands.map((h, p) => (p === 0 && me === "easy" ? h.slice(0, 3) : choosePass(h))));
    while (!done(s)) { const c = choose(s, s.turn === 0 ? me : them, rand); if (!legal(s).includes(c)) throw new Error("illegal"); s = play(s, c); }
    const sc = score(s); if (sc.reduce((a, b) => a + b, 0) % 26 !== 0) throw new Error("points don't add up"); sum += sc[0]; if (sc[0] <= Math.min(...sc)) low++;
  }
  console.log(`seat 0 ${me} vs ${them}: lowest ${(100 * low / N).toFixed(0)}%, average ${(sum / N).toFixed(1)} points`);
}
