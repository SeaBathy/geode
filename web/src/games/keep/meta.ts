import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "keep", title: "Quartz Gate", category: "arcade", blurb: "Towers of crystal, one thumb, two minutes", mode: "levels",
  how: ["Tap a stone pad and choose a tower. Towers shoot by themselves.", "Creatures you burst pay coins. Tap a tower to make it stronger: at level three it can take one of two final forms.", "The panel shows who comes next. Armour stops small hits, and moths fly straight over everything.", "Send a wave early and you are paid for the time you give up.", "The gate holds five. Let none through for the third star."],
  icon(c) {
    const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); }, dot = (t: string, x: number, y: number, r: number) => { c.fillStyle = t; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    c.fillStyle = "#1E4B44"; c.fillRect(0, 0, 100, 100); f("#26594F", 0, 0, 60, 0, 20, 44, 0, 40); f("#2C6659", 100, 30, 100, 100, 52, 100); f("#225049", 0, 60, 34, 100, 0, 100);
    for (const [w, t] of [[25, "#7E6F55"], [20, "#C9B68E"]] as const) { c.strokeStyle = t; c.lineWidth = w; c.lineJoin = "round"; c.beginPath(); c.moveTo(22, -20); c.lineTo(22, 38); c.lineTo(78, 38); c.lineTo(78, 120); c.stroke(); }
    const bug = (x: number, y: number, h: number) => { const q = ramps[h]; f(q[0], x - 9, y - 3, x - 4, y - 9, x + 4, y - 9, x + 9, y - 3, x + 8, y + 6, x, y + 9, x - 8, y + 6); f(q[1], x - 7, y - 2, x - 3, y - 7, x + 3, y - 7, x + 7, y - 2, x + 6, y + 5, x, y + 7, x - 6, y + 5); f(q[2], x - 7, y - 2, x - 3, y - 7, x + 3, y - 7, x, y); for (const e of [-1, 1]) { dot("#fff", x + e * 3, y + 1, 2.5); dot("#10121E", x + e * 2.6, y + 1.6, 1.3); } };
    bug(22, 13, 6); bug(78, 40, 3); bug(78, 66, 6);
    const r = ramps[2], g = ramps[4]; f("#2C3646", 16, 82, 26, 71, 54, 71, 64, 82, 57, 95, 23, 95); f("#66758C", 18, 80, 27, 72, 53, 72, 62, 80, 54, 87, 26, 87); f(g[1], 24, 89, 56, 89, 54, 93, 26, 93);
    f(r[0], 25, 80, 26, 56, 40, 34, 54, 56, 55, 80); f(r[1], 28, 78, 29, 57, 40, 39, 40, 78); f(r[2], 28, 78, 29, 57, 40, 39, 36, 60); f("#A81D3A", 40, 78, 40, 39, 51, 57, 52, 78);
    c.strokeStyle = g[3]; c.globalAlpha = 0.9; c.lineWidth = 3; c.beginPath(); c.moveTo(48, 45); c.lineTo(66, 40); c.stroke(); c.globalAlpha = 1; dot("#fff", 68, 39.5, 3);
  },
};
