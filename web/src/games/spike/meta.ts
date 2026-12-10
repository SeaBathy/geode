import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "spike", title: "Shard Throw", category: "arcade", blurb: "Find the gap, break the wheel", mode: "endless", chances: 1, medals: [800, 2000, 4500, 9000],
  how: ["Tap to throw a shard into the turning wheel. Land them all and it breaks.", "Never hit a shard that is already there.", "Throw quickly to heat up: every point then counts up to five times. Landing close beside another shard pays extra.", "Every fifth wheel is a guardian with a trick of its own. Beat it and choose a charm.", "On a golden wheel nothing can go wrong, so throw as fast as you can."],
  icon(c) {
    c.fillStyle = "#33264F"; c.fillRect(0, 0, 100, 100);
    const ring = (r: number, t: string) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, k = r * (1 + 0.035 * Math.sin(i * 2.6)); c.lineTo(50 + Math.cos(a) * k, 41 + Math.sin(a) * k); } c.closePath(); c.fill(); };
    const shard = (a: number, r: number, g: number) => { c.save(); c.translate(50, 41); c.rotate(a); c.translate(0, r); const q = ramps[g]; c.fillStyle = q[2]; c.beginPath(); c.moveTo(0, -12); c.lineTo(-5, 8); c.lineTo(0, 20); c.fill(); c.fillStyle = q[1]; c.beginPath(); c.moveTo(0, -12); c.lineTo(5, 8); c.lineTo(0, 20); c.fill(); c.restore(); };
    for (const a of [0.75, 1.5, -0.9, 2.5]) shard(a, 28, 7);
    ring(28, "#4A3B46"); ring(25, ramps[3][0]); ring(22, ramps[3][1]); ring(18, ramps[3][2]); ring(15, ramps[3][1]); ring(12, ramps[3][0]); drawGem(c, 4, 50, 41, 8); shard(0, 43, 6);
    c.strokeStyle = ramps[6][2]; c.lineWidth = 2.5; c.lineCap = "round"; for (const x of [-9, 9]) { c.beginPath(); c.moveTo(50 + x, 84); c.lineTo(50 + x, 96); c.stroke(); }
  },
};
