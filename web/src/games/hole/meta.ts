import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "hole", title: "Gem Hole", category: "match", blurb: "Swallow the whole table", mode: "levels", hints: [2, 4],
  how: ["Drag anywhere to move the hole. Whatever fits tips in.", "Everything you swallow fills the gold ring. When it is full, the hole grows and takes larger things.", "Collect what the list asks for before the time is up.", "The clock waits for your first touch, and whenever you pause.", "Earn gems to charge the magnet: it pulls in everything near you that fits."],
  icon(c) {
    c.fillStyle = "#6E4B33"; c.fillRect(0, 0, 100, 100); c.strokeStyle = "#5B3C27"; c.lineWidth = 2.5; for (const x of [25, 50, 75]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 100); c.stroke(); }
    c.fillStyle = "#E9DCFF"; c.beginPath(); c.arc(50, 55, 30, 0, 7); c.fill(); c.fillStyle = ramps[3][0]; c.beginPath(); c.arc(50, 55, 28, 0, 7); c.fill();
    for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7; c.fillStyle = ramps[3][i % 2 ? 1 : 2]; c.beginPath(); c.moveTo(50 + Math.cos(a - 0.22) * 28, 55 + Math.sin(a - 0.22) * 28); c.lineTo(50 + Math.cos(a) * 17, 55 + Math.sin(a) * 17); c.lineTo(50 + Math.cos(a + 0.22) * 28, 55 + Math.sin(a + 0.22) * 28); c.fill(); }
    c.fillStyle = "#0B0517"; c.beginPath(); c.arc(50, 55, 16, 0, 7); c.fill(); c.strokeStyle = ramps[4][2]; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.arc(50, 55, 34, -1.57, 2.4); c.stroke();
    drawGem(c, 2, 43, 47, 8); drawGem(c, 4, 16, 18, 11); drawGem(c, 1, 84, 20, 12); drawGem(c, 0, 88, 84, 10); drawGem(c, 6, 13, 86, 10);
  },
};
