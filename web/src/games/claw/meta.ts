import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "claw", title: "Cave Claw", category: "arcade", blurb: "Swing, drop, haul it up", mode: "levels", chances: 1,
  how: ["The claw swings by itself. Tap to send it down, and it brings up whatever it catches.", "Gems are light and quick. Rocks are heavy and slow, and the big gold-flecked ones are worth the most. Bags hold a surprise. Keep clear of the red TNT.", "Reach the target before the time runs out. The quicker you do it, the more gems you earn."],
  icon(c) {
    c.fillStyle = "#2A1E36"; c.fillRect(0, 0, 100, 100);
    c.strokeStyle = "#CFC6B5"; c.lineWidth = 3; c.beginPath(); c.moveTo(50, 8); c.lineTo(66, 58); c.stroke();
    c.strokeStyle = "#E6E0D2"; c.lineWidth = 4; c.beginPath(); c.moveTo(66, 58); c.lineTo(58, 66); c.moveTo(66, 58); c.lineTo(74, 66); c.stroke();
    c.fillStyle = "#7A6A55"; c.beginPath(); c.arc(28, 78, 14, 0, 7); c.fill(); drawGem(c, 2, 70, 80, 9); drawGem(c, 4, 30, 76, 5);
  },
};
