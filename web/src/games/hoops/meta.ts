import type { Meta } from "../../arcade/types";
import { mix, ramps } from "../../art";

export const meta: Meta = {
  id: "hoops", title: "Hoop Streak", category: "arcade", blurb: "Flick, swish, catch fire", mode: "endless", chances: 1, medals: [65, 150, 300, 600],
  how: ["Flick the ball at the hoop. Its direction aims, its length sets how far. The same flick is always the same throw.", "The bar on the right shows how long the flick should be. Far hoops need more.", "Baskets that touch nothing are clean. Three clean ones in a row set the ball alight: everything counts double, until you miss or wait too long.", "Small golden hoops pay a lot and light the ball at once.", "Three misses and it is over. Now and then two hoops offer a choice: throw into the one you want."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#1B2A5E"); g.addColorStop(0.6, "#5B64AC"); g.addColorStop(1, "#E9A07C"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "rgba(200,230,255,.4)"; c.strokeStyle = "#E2F0FF"; c.lineWidth = 3; c.beginPath(); c.roundRect(20, 8, 60, 42, 7); c.fill(); c.stroke(); c.strokeRect(39, 25, 22, 17);
    c.strokeStyle = "rgba(240,250,255,.9)"; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 6; i++) { const x = 30 + i * 8; c.moveTo(x, 50); c.lineTo(50 + (x - 50) * 0.6 + 5, 74); c.moveTo(x, 50); c.lineTo(50 + (x - 50) * 0.6 - 5, 74); } c.stroke();
    c.strokeStyle = ramps[6][0]; c.lineWidth = 7; c.beginPath(); c.ellipse(50, 50, 24, 6, 0, 0, 7); c.stroke(); c.strokeStyle = ramps[6][2]; c.lineWidth = 4; c.stroke();
    for (const [x, y, s, k] of [[78, 92, 9, 2], [71, 84, 12, 4], [86, 78, 8, 4]]) { c.globalAlpha = 0.6; c.fillStyle = ramps[k][1]; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); } c.globalAlpha = 1;
    c.fillStyle = mix(ramps[4][1], ramps[2][1], 0.35); c.beginPath(); c.arc(64, 74, 16, 0, 7); c.fill(); c.fillStyle = ramps[4][2]; c.beginPath(); c.arc(60, 69, 9, 0, 7); c.fill(); c.strokeStyle = "#5A2006"; c.lineWidth = 2; c.beginPath(); c.arc(64, 74, 16, 0, 7); c.moveTo(64, 58); c.lineTo(64, 90); c.moveTo(48, 74); c.quadraticCurveTo(64, 82, 80, 74); c.stroke();
  },
};
