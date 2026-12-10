import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "bubbles", title: "Bubble Pop", category: "match", blurb: "Aim, bounce and burst", mode: "levels", limits: { undo: 3 },
  how: ["Drag to aim. The dots show where the bubble will go, bouncing off the walls. Let go to fire.", "Three or more of a colour pop. Anything left hanging falls.", "Tap the waiting bubble to swap it with the one in the launcher.", "Clear the board to win. Out of shots? You can take five more twice, then it costs gems.", "Changed your mind? Slide below the launcher and let go."],
  icon(c) {
    c.fillStyle = "#17394A"; c.fillRect(0, 0, 100, 100);
    const ball = (g: number, x: number, y: number) => { c.fillStyle = ramps[g][0]; c.beginPath(); c.arc(x, y, 16, 0, 7); c.fill(); c.fillStyle = ramps[g][1]; c.beginPath(); c.arc(x, y - 0.6, 14.6, 0, 7); c.fill(); drawGem(c, g, x, y, 9); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.arc(x, y, 12, 3.4, 4.3); c.stroke(); };
    [[2, 17, 15], [2, 50, 15], [4, 83, 15], [0, 33.5, 43], [4, 66.5, 43], [4, 50, 85]].forEach(([g, x, y]) => ball(g, x, y));
    c.fillStyle = ramps[4][3]; for (const y of [62]) for (const x of [53, 56]) { c.beginPath(); c.arc(x, y + (x - 53) * -1.6 + 2, 1.8, 0, 7); c.fill(); }
  },
};
