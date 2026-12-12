import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "balloon", title: "Balloon Rise", category: "arcade", blurb: "Clear the way, don't let it pop", mode: "endless", chances: 1, medals: [40, 80, 150, 250],
  how: ["Your balloon floats up on its own. Drag the round shield anywhere to push the crystals out of its way.", "If a crystal touches the balloon, it pops. Shove hard and they fly; nudge gently and they drift.", "The climb gets quicker and the crystals come in rows, rings and showers. Every hundred high earns a gem."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#5E8FD0"); g.addColorStop(1, "#A8D4EE"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    c.fillStyle = ramps[2][1]; c.beginPath(); c.ellipse(50, 66, 14, 16, 0, 0, 7); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.moveTo(50, 82); c.lineTo(50, 98); c.stroke();
    c.strokeStyle = "rgba(220,245,255,.95)"; c.lineWidth = 3; c.beginPath(); c.arc(46, 36, 11, 0, 7); c.stroke();
    drawGem(c, 4, 30, 18, 8); drawGem(c, 0, 66, 14, 7);
  },
};
