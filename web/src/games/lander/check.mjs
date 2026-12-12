// Flies the careful pilot on many levels; every level it cannot land is reported. Run from this folder: node check.mjs
import { begin, make, pilot, step } from "./rules.ts";
let fails = 0, fuelLeft = 0;
for (let n = 1; n <= 200; n++) {
  const l = make(n, n * 7919), s = begin(l), ev = [];
  for (let t = 0; t < 60 && !s.done; t += 1 / 60) { const [tilt, burn] = pilot(l, s); step(l, s, 1 / 60, tilt, burn, ev); }
  if (s.done !== "landed") { fails++; if (fails < 8) console.log("level", n, s.done || "timeout", "x", s.x.toFixed(1), "pad", l.pad.map((v) => v.toFixed(1)).join("-"), "fuel", s.fuel.toFixed(1)); } else fuelLeft += s.fuel / l.fuel;
}
console.log("not landed", fails, "of 200; fuel left on average", ((fuelLeft / (200 - fails)) * 100).toFixed(0) + "%");
