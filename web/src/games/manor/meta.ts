import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "manor", title: "Gem Manor", category: "match", blurb: "Match gems, fire rockets, rebuild the manor", mode: "levels", hints: [2, 5], limits: { undo: 3 },
  how: ["Swipe a gem to swap it with its neighbour. Three or more alike in a row or column burst.", "Four in a line make a rocket, a square of four makes a pinwheel that flies to whatever is needed, an L or T makes a bomb, and five in a line make a rainbow orb. Tap one to set it off, or swap two together for something bigger.", "Reach the goals at the top before the moves run out: collect gems, break crates and chains, lift the rugs, or spread the grass with matches that touch it. Every tenth level is a hard level.", "Pick rockets, bombs or a rainbow orb to start a level with, and use the hammer, row and column arrows and shuffle any time. A chest every five levels brings more.", "Each new level cleared earns a star. Tap the manor at the top to spend stars restoring it, piece by piece."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#3A5A8C"); g.addColorStop(1, "#22304A"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#E8DCC4"; c.fillRect(24, 22, 52, 26); c.fillStyle = "#B23A48"; c.beginPath(); c.moveTo(20, 22); c.lineTo(50, 6); c.lineTo(80, 22); c.fill();
    c.fillStyle = "#E8DCC4"; c.fillRect(12, 18, 10, 30); c.fillRect(78, 18, 10, 30); c.fillStyle = "#B23A48"; c.beginPath(); c.moveTo(10, 18); c.lineTo(17, 8); c.lineTo(24, 18); c.moveTo(76, 18); c.lineTo(83, 8); c.lineTo(90, 18); c.fill();
    c.fillStyle = "#FFE9A8"; for (const x of [30, 40, 56, 66]) c.fillRect(x, 28, 5, 6); c.fillStyle = "#6B8F5E"; c.beginPath(); c.roundRect(46, 36, 8, 12, [4, 4, 0, 0]); c.fill();
    drawGem(c, 2, 26, 72, 12); drawGem(c, 0, 50, 72, 12); drawGem(c, 4, 74, 72, 12);
    c.fillStyle = "#FFB43A"; c.beginPath(); c.moveTo(16, 90); c.lineTo(22, 86); c.lineTo(22, 94); c.fill(); c.fillStyle = "#3F7FDB"; c.beginPath(); c.roundRect(22, 86, 26, 8, 4); c.fill(); c.fillStyle = "#FFF1B8"; c.beginPath(); c.moveTo(54, 90); c.lineTo(48, 86); c.lineTo(48, 94); c.fill();
    c.fillStyle = "#141A26"; c.beginPath(); c.arc(74, 91, 7, 0, 7); c.fill(); c.fillStyle = "#E0384E"; c.fillRect(67, 90, 14, 2);
  },
};
