import type { Meta } from "../../arcade/types";
import { mix, ramps } from "../../art";

export const meta: Meta = {
  id: "golf", title: "Cavern Links", category: "arcade", blurb: "Mini golf in a crystal cave", mode: "levels",
  how: ["Pull back anywhere and let go. The further you pull, the harder the stroke. Go back to where you started to change your mind.", "The dots show the first part of the ball's way, bounces included.", "Arrows on the ground are slopes. Sand stops the ball, water sends it back, portals throw it out where their arrow points.", "Gold dots below are the strokes up to par. After a few more the hole is lost.", "Reach par for the third star, and look out for the gem beside the way."],
  icon(c) {
    c.fillStyle = "#0B2530"; c.fillRect(0, 0, 100, 100); const lawn = (col: string, g: number) => { c.fillStyle = col; c.beginPath(); for (const [x, y] of [[14 - g, 100], [14 - g, 34 - g], [34 - g, 14 - g], [100, 14 - g], [100, 58 + g], [62 + g, 58 + g], [62 + g, 100]]) c.lineTo(x, y); c.fill(); }; lawn(ramps[4][0], 6); lawn(ramps[4][2], 4); lawn(mix(ramps[1][0], ramps[1][1], 0.75), 0); c.fillStyle = "rgba(255,255,255,.1)"; for (const x of [22, 46]) c.fillRect(x, 20, 12, 80);
    c.fillStyle = "#04120E"; c.beginPath(); c.ellipse(76, 42, 9, 7, 0, 0, 7); c.fill(); c.strokeStyle = "#F4F7FC"; c.lineWidth = 3.5; c.lineCap = "round"; c.beginPath(); c.moveTo(76, 41); c.lineTo(76, 6); c.stroke(); c.fillStyle = ramps[2][1]; c.beginPath(); c.moveTo(75, 5); c.lineTo(50, 13); c.lineTo(75, 22); c.fill();
    c.fillStyle = "#fff"; for (const [x, y, r] of [[43, 63, 2.6], [50, 55, 2.3], [57, 49, 2]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.arc(35, 78, 9, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(33, 75, 9, 0, 7); c.fill();
  },
};
