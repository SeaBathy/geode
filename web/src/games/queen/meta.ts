import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "queen", title: "Queen Match", category: "match", blurb: "Match three, set off fireworks, restore a palace by the sea", mode: "levels", hints: [5, 30], limits: { undo: 3 },
  how: [
    "Swipe a piece to swap it with its neighbour. Three or more alike in a line clear.",
    "Four in a line make a lance, a square of four a dove, an L or T a firework box, five in a line a mirror orb. Tap one to set it off, or swap two together for something bigger.",
    "Do what the bar at the top asks before the moves run out. On a tide level there is no limit, but the water rises with every move and clearing pieces pushes it back.",
    "Boosters stand on the shelf below the board. Tap one, then the board. A chest every five levels brings two more.",
    "Each new level brings Queen Marigold a star, and each star puts right one part of her palace.",
  ],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#2BB3BC"); g.addColorStop(1, "#0D5668"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#F59A8A"; c.beginPath(); c.moveTo(20, 100); c.lineTo(20, 48); c.arc(50, 48, 30, Math.PI, 0); c.lineTo(80, 100); c.fill();
    c.fillStyle = "#2E1A14"; for (const [x, y, r] of [[50, 38, 21], [31, 50, 13], [69, 50, 13], [32, 66, 11], [68, 66, 11]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.fillStyle = "#14808A"; c.beginPath(); c.moveTo(24, 100); c.quadraticCurveTo(30, 74, 50, 73); c.quadraticCurveTo(70, 74, 76, 100); c.fill();
    c.fillStyle = "#A9683F"; c.fillRect(45, 62, 10, 14); c.beginPath(); c.ellipse(50, 51, 14, 16.5, 0, 0, 7); c.fill(); c.fillStyle = "#2A150C"; for (const x of [44, 56]) { c.beginPath(); c.arc(x, 50, 2, 0, 7); c.fill(); }
    c.strokeStyle = "#7A1F2C"; c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.arc(50, 55, 5.5, 0.35, Math.PI - 0.35); c.stroke();
    c.fillStyle = "#F6C042"; c.strokeStyle = "#8C520C"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(35, 33); c.lineTo(33, 19); c.lineTo(42, 26); c.lineTo(50, 14); c.lineTo(58, 26); c.lineTo(67, 19); c.lineTo(65, 33); c.quadraticCurveTo(50, 28, 35, 33); c.fill(); c.stroke();
    c.fillStyle = "#F59A1E"; for (const [x, y] of [[31, 40], [70, 41]]) { c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); }
  },
};
