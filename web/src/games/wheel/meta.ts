import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "wheel", title: "Word Wheel", category: "words", blurb: "Swipe letters, fill the crossword", mode: "levels", hints: [2, 5],
  how: ["Swipe from letter to letter to spell a word.", "Words in the puzzle fly up into the crossword. Find them all.", "Other real words count as bonus words. Every third one earns a gem.", "Stuck? Shuffle the letters, or take a hint."],
  icon(c) {
    c.fillStyle = "#1F4A57"; c.fillRect(0, 0, 100, 100);
    c.beginPath(); c.arc(50, 50, 38, 0, 7); c.fillStyle = "rgba(255,255,255,.12)"; c.fill();
    const p = [[50, 24], [74, 44], [64, 73], [36, 73], [26, 44]];
    c.beginPath(); c.moveTo(p[4][0], p[4][1]); c.lineTo(p[0][0], p[0][1]); c.lineTo(p[2][0], p[2][1]); c.strokeStyle = ramps[4][1]; c.lineWidth = 7; c.lineCap = c.lineJoin = "round"; c.stroke();
    c.font = "700 19px Figtree, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    p.forEach(([x, y], i) => { const on = i === 4 || i === 0 || i === 2; if (on) { c.beginPath(); c.arc(x, y, 12.5, 0, 7); c.fillStyle = ramps[4][1]; c.fill(); } c.fillStyle = on ? "#3A2203" : "#fff"; c.fillText("EONSG"[i], x, y + 1.5); });
  },
};
