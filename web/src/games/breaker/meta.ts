import type { Meta } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";

export const meta: Meta = {
  id: "breaker", title: "Lantern Break", category: "arcade", blurb: "Keep the light in the air", mode: "levels", chances: 1, medals: [30000, 50000, 80000, 120000],
  variants: [{ id: "", name: "Levels" }, { id: "deep", name: "Endless", mode: "endless" }],
  how: ["Drag anywhere to move the paddle and keep the light from falling. Break every crystal.", "Where it lands on the paddle decides where it goes. While it climbs, it also leans a little the way you drag.", "Gifts often fall in pairs: catch one and the other is gone. Purple thorns make the paddle small for a while, so dodge them.", "The more you break before the light comes back, the more each crystal scores.", "You have three lights for a level. Lose none of them for the third star."],
  icon(c) {
    c.fillStyle = "#0D1230"; c.fillRect(0, 0, 100, 100);
    const glow = c.createRadialGradient(57, 58, 2, 57, 58, 48); glow.addColorStop(0, "rgba(255,224,150,.75)"); glow.addColorStop(1, "rgba(255,200,110,0)");
    const brick = (x: number, y: number, g: number) => { const q = ramps[g]; c.fillStyle = q[0]; c.beginPath(); c.roundRect(x, y, 26, 14, 3); c.fill(); c.fillStyle = q[2]; c.fillRect(x + 2, y, 22, 3); c.fillStyle = q[1]; c.fillRect(x + 3, y + 3, 20, 8); c.fillStyle = mix(q[1], q[2], 0.6); c.beginPath(); c.moveTo(x + 3, y + 3); c.lineTo(x + 13, y + 3); c.lineTo(x + 8, y + 11); c.lineTo(x + 3, y + 11); c.fill(); };
    [[8, 10, 3], [37, 10, 0], [66, 10, 6], [8, 27, 0], [37, 27, 6], [66, 27, 1], [8, 44, 6]].forEach(([x, y, g]) => brick(x, y, g));
    c.fillStyle = glow; c.fillRect(0, 0, 100, 100); c.strokeStyle = "rgba(255,236,190,.55)"; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.moveTo(40, 82); c.lineTo(54, 62); c.stroke(); c.fillStyle = "#FFF6DA"; c.beginPath(); c.arc(57, 58, 7.5, 0, 7); c.fill();
    c.fillStyle = ramps[4][0]; c.beginPath(); c.roundRect(18, 84, 44, 9, 4); c.fill(); c.fillStyle = ramps[4][2]; c.beginPath(); c.roundRect(20, 84, 40, 4, 2); c.fill(); drawGem(c, 2, 40, 88, 6);
  },
};
