// Makes and solves levels 1 to 320 and shows how hard they are. Run from this folder with Node 24 or later: node check.mjs
import { make, plan, sized } from "./rules.ts";
import { seeded } from "../gems/tune.mjs";

let slow = 0;
for (let n = 1, sum = 0, pours = 0; n <= 320; n++) {
  const from = performance.now(), { tubes } = make(n, seeded(`pour  ${n}`)); slow = Math.max(slow, performance.now() - from);
  const r = sized(plan(n).depth), way = r.solve(tubes);
  let t = tubes; for (const m of way ?? []) t = r.pour(t, ...m)[0];
  if (!way || !r.solved(t)) throw new Error(`level ${n} was not solved`);
  sum += r.ease(tubes, 200, Math.random); pours += way.length;
  if (n % 20 === 0) { console.log(`to ${n}`, plan(n), "careless play", (sum / 20).toFixed(3), "pours", pours / 20); sum = pours = 0; }
}
console.log("slowest", Math.round(slow), "ms");
