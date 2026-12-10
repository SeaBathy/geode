import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "claim", title: "Land Claim", category: "arcade", blurb: "Fence it off before they bite", mode: "endless", chances: 1, medals: [12000, 26000, 45000, 70000],
  how: ["Slide your thumb to walk, in any of four directions. Out in the open you draw a line; back on land, the piece it cut off is yours.", "If a creature touches your line it catches fire: get home before the flame does. If it touches you out there, you lose a life.", "One large piece pays far more than many small ones. Close in small creatures to trap them.", "Turn back along your line to wind it in. Tap to stop on land.", "Claim three quarters to uncover the whole picture. Of the two relics in each field you keep the first you reach."],
  icon(c) {
    c.fillStyle = "#12181F"; c.fillRect(0, 0, 100, 100); const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
    c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(100, 0); c.lineTo(100, 22); c.lineTo(46, 22); c.lineTo(46, 58); c.lineTo(22, 58); c.lineTo(22, 100); c.lineTo(0, 100); c.clip(); f(ramps[5][2], 0, 0, 100, 0, 100, 100, 0, 100); f(ramps[4][2], 20, 8, 38, 8, 44, 24, 30, 38, 14, 24); f(ramps[3][1], 0, 62, 22, 30, 48, 62, 48, 100, 0, 100); f(ramps[3][2], 0, 62, 22, 30, 22, 100, 0, 100); f(ramps[0][1], 46, 22, 70, 4, 100, 22); c.restore();
    c.strokeStyle = ramps[3][3]; c.lineWidth = 3; c.beginPath(); c.moveTo(100, 22); c.lineTo(46, 22); c.lineTo(46, 58); c.lineTo(22, 58); c.lineTo(22, 100); c.stroke(); c.strokeStyle = ramps[4][1]; c.lineWidth = 6; c.lineJoin = "round"; c.beginPath(); c.moveTo(22, 84); c.lineTo(78, 84); c.lineTo(78, 62); c.stroke(); drawGem(c, 6, 78, 58, 10);
    c.fillStyle = ramps[2][1]; c.beginPath(); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, m = i % 2 ? 9 : 15; c.lineTo(70 + Math.cos(a) * m, 38 + Math.sin(a) * m); } c.fill(); for (const x of [66, 74]) { c.fillStyle = "#fff"; c.beginPath(); c.arc(x, 37, 3.2, 0, 7); c.fill(); c.fillStyle = "#14101C"; c.beginPath(); c.arc(x, 38, 1.6, 0, 7); c.fill(); }
  },
};
