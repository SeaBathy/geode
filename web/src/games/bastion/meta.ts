import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "bastion", title: "Bubble Bastion", category: "arcade", blurb: "Pop them all before they reach the gem", mode: "endless", chances: 1, medals: [15, 30, 45, 70],
  how: [
    "Bubbles float along the road. Drag a tower from the shop to the grass beside it, then start the round.",
    "Each pop peels off a layer, and bigger bubbles split into smaller ones. Every pop earns gold.",
    "Tap a tower to upgrade it. Each has two paths of four: one may go all the way, the other only two steps.",
    "Twelve towers: Shard, Spire, Mortar, Frost, Lance, Honey, Storm and Mine, plus the Glaive (curving blades that come back), the Shadow Seeker (hunting stars that see hidden bubbles), the Crystal Beacon (helps every tower in its glow) and the Nova Sentinel (a storm of light).",
    "Iron bubbles shrug off shards, and dotted ones are hidden: only some towers can see them. The line under the field says what comes next.",
    "Hold Start for rounds that start by themselves. Your game is saved at the start of every round.",
  ],
  icon(c) {
    c.fillStyle = "#1F4B3C"; c.fillRect(0, 0, 100, 100);
    c.strokeStyle = "#C9B98F"; c.lineWidth = 16; c.lineJoin = "round"; c.beginPath(); c.moveTo(-5, 30); c.lineTo(62, 30); c.lineTo(62, 72); c.lineTo(105, 72); c.stroke();
    for (const [x, y, g, r] of [[18, 30, 0, 9], [36, 30, 1, 10], [62, 50, 4, 11]] as [number, number, number, number][]) { c.fillStyle = ramps[g][2]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.18, -0.6, 0, 7); c.fill(); }
    c.fillStyle = ramps[1][0]; c.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; c.lineTo(32 + Math.cos(a) * 14, 60 + Math.sin(a) * 14); } c.fill();
    c.fillStyle = ramps[1][2]; c.beginPath(); c.moveTo(32, 46); c.lineTo(38, 60); c.lineTo(32, 64); c.lineTo(26, 60); c.fill();
    c.fillStyle = "#FFE7A0"; c.beginPath(); c.moveTo(40, 49); c.lineTo(52, 42); c.lineTo(43, 52); c.fill();
  },
};
