import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "crates", title: "Crate Cave", category: "brain", blurb: "Push, never pull", mode: "levels", hints: [2, 6],
  how: ["Swipe to take a step, or tap a square to walk there. Walk into a crate to push it.", "You can only push, never pull, and only one crate at a time. A crate in a corner is stuck for good, so undo is your friend.", "Put every crate on a glowing spot. Each level has a par: the fewest pushes it can be done in."],
  icon(c) {
    c.fillStyle = "#201A29"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "rgba(255,215,121,.4)"; c.beginPath(); c.arc(74, 30, 13, 0, 7); c.fill();
    c.fillStyle = "#8A5A35"; c.fillRect(40, 18, 24, 24); c.strokeStyle = "#B07A4A"; c.lineWidth = 3; c.strokeRect(45, 23, 14, 14);
    drawGem(c, 0, 22, 30, 11);
    c.fillStyle = "#2E2638"; c.fillRect(0, 60, 100, 40);
  },
};
