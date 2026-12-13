import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "heap", title: "Trinket Heap", category: "match", blurb: "Spot three alike in the pile, beat the clock", mode: "levels", hints: [2, 5], limits: { undo: 3, shuffle: 2 },
  how: ["A heap of things lies on the table. Tap anything you can see and it goes to the tray; the rest tumble into the gap. Drag to turn the table.", "Three alike in the tray are cleared. Clear the whole heap before the clock runs out.", "The tray holds seven. If it fills up, you are stuck. Stir brings hidden things to the top, Freeze stops the clock for ten seconds, and the magnet finishes a set.", "Each new level cleared earns up to three stars, more for a quick clear. Every ten stars open a chest.", "Tap the sky at the top to spend stars building and upgrading your town."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#BFE3F2"); g.addColorStop(0.3, "#EAF6F2"); g.addColorStop(0.3, "#E9D9BA"); g.addColorStop(1, "#D3BD94"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#F2D6A2"; c.fillRect(12, 14, 14, 14); c.fillStyle = "#C2483C"; c.beginPath(); c.moveTo(10, 14); c.lineTo(19, 6); c.lineTo(28, 14); c.fill();
    c.fillStyle = "#B9D3E8"; c.fillRect(70, 8, 9, 20); c.fillStyle = "#3F6E9E"; c.fillRect(68, 6, 13, 4);
    const ball = (x: number, y: number, r: number, k: string) => { const q = c.createRadialGradient(x - r * 0.4, y - r * 0.45, 1, x, y, r * 1.1); q.addColorStop(0, "#fff"); q.addColorStop(0.35, k); q.addColorStop(1, "#000"); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.ellipse(50, 84, 36, 8, 0, 0, 7); c.fill();
    ball(34, 66, 16, "#E0384E"); ball(66, 68, 15, "#F6CE2E"); ball(50, 52, 17, "#3F7FDB"); ball(52, 76, 12, "#3FA66B");
  },
};
