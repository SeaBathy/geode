import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "marbles", title: "Marble Loop", category: "match", blurb: "Burst the rolling chain", mode: "levels",
  how: ["Tap where you want to fire. Hold and slide to aim first.", "Three or more of a colour burst. If the ends that meet are alike, they pull together and can burst again.", "Tap the launcher to swap its two marbles.", "Marbles with a sign slow the chain, roll it back or blow up when they burst.", "Don't let the chain reach the hole. It waits whenever you pause."],
  icon(c) {
    c.fillStyle = "#3B2A52"; c.fillRect(0, 0, 100, 100);
    const loop = () => { c.beginPath(); c.moveTo(-8, 20); c.lineTo(56, 20); c.arc(56, 50, 30, -Math.PI / 2, Math.PI / 2); c.lineTo(36, 80); c.stroke(); };
    c.lineCap = "round"; c.strokeStyle = "#5B4678"; c.lineWidth = 25; loop(); c.strokeStyle = "#24183A"; c.lineWidth = 21; loop();
    c.fillStyle = "#0B0713"; c.beginPath(); c.arc(30, 80, 13, 0, 7); c.fill(); c.strokeStyle = ramps[3][2]; c.lineWidth = 3; c.stroke();
    const ball = (g: number, x: number, y: number) => { c.fillStyle = ramps[g][0]; c.beginPath(); c.arc(x, y, 10.5, 0, 7); c.fill(); c.fillStyle = ramps[g][1]; c.beginPath(); c.arc(x, y - 0.5, 9.5, 0, 7); c.fill(); drawGem(c, g, x, y, 6); };
    ball(2, 5, 20); ball(4, 26, 20); ball(4, 47, 20); ball(0, 67.5, 22.5); ball(0, 82.5, 36.5); ball(2, 86, 56); ball(4, 45, 50);
  },
};
