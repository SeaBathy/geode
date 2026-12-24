import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "spot", title: "Spot Three", category: "match", blurb: "Search busy little worlds, find three alike, beat the clock", mode: "levels", hints: [3, 8], limits: { undo: 3 },
  how: [
    "The cards at the top show what to find. Drag to look around the little world, and pinch to zoom.",
    "Tap a thing to put it in the tray. Three alike are cleared.",
    "The tray holds seven. If it fills up, you are stuck, so leave things you do not need where they are.",
    "Find everything on the cards before the clock runs out.",
    "Hint shows where to look, Magnet finishes a set for you, and Freeze stops the clock for fifteen seconds. A chest every five levels brings one more of each.",
  ],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#8FD6F2"); g.addColorStop(1, "#4FA64A"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    const block = (x: number, y: number, w: number, h: number, a: string, b: string, t: string) => { c.fillStyle = a; c.beginPath(); c.moveTo(x - w, y - w / 2); c.lineTo(x, y); c.lineTo(x, y - h); c.lineTo(x - w, y - w / 2 - h); c.fill(); c.fillStyle = b; c.beginPath(); c.moveTo(x + w, y - w / 2); c.lineTo(x, y); c.lineTo(x, y - h); c.lineTo(x + w, y - w / 2 - h); c.fill(); c.fillStyle = t; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x - w, y - w / 2 - h); c.lineTo(x, y - w - h); c.lineTo(x + w, y - w / 2 - h); c.fill(); };
    block(26, 62, 18, 26, "#F0CE6E", "#C9A548", "#FFF3DC"); block(74, 58, 18, 34, "#E39A6B", "#B8703F", "#FFF3DC"); block(50, 92, 20, 18, "#8FB8C9", "#5F8CA0", "#F7FBFF");
    c.strokeStyle = "#7A4526"; c.lineWidth = 9; c.lineCap = "round"; c.beginPath(); c.moveTo(66, 66); c.lineTo(86, 88); c.stroke(); c.fillStyle = "rgba(230,248,255,.85)"; c.strokeStyle = "#F6B920"; c.lineWidth = 6; c.beginPath(); c.arc(50, 48, 23, 0, 7); c.fill(); c.stroke();
    c.fillStyle = "#FFCB2E"; c.beginPath(); c.arc(49, 54, 11, 0, 7); c.arc(52, 42, 8, 0, 7); c.fill(); c.fillStyle = "#F5801F"; c.beginPath(); c.ellipse(60, 43, 5, 2.5, 0, 0, 7); c.fill(); c.fillStyle = "#1F1B24"; c.beginPath(); c.arc(54, 40, 1.6, 0, 7); c.fill();
  },
};
