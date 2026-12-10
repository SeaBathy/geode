import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "skyhop", title: "Moon Hare", category: "arcade", blurb: "Hop from ledge to ledge, up to the moon", mode: "endless", chances: 1, medals: [2000, 4500, 10000, 22000],
  how: ["The hare hops by itself. Slide your thumb anywhere to steer it; leave by one side and you come in by the other.", "Keep above the rising mist. Cracked ledges hold once, thorns not at all.", "Land on the middle of a ledge again and again for higher hops.", "Thistles hurt, unless you come down on top of them.", "Three lanterns hang between zones: the one you rise past gives you its gift."],
  icon(c) {
    const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); }, o = (t: string, x: number, y: number, a: number, b: number, r = 0) => { c.fillStyle = t; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };
    c.fillStyle = "#3B3F86"; c.fillRect(0, 0, 100, 100); c.fillStyle = "#57539C"; c.fillRect(0, 55, 100, 45); o("#F4F0DE", 62, 36, 29, 29); o("#DCD6C2", 72, 26, 7, 7); o("#DCD6C2", 76, 44, 5, 5);
    const q = ramps[1]; f(q[1], 12, 84, 78, 84, 60, 97, 44, 100, 26, 96); f(q[2], 10, 80, 80, 80, 78, 86, 12, 86);
    const ear = (x: number, y: number, r: number, t: string) => { c.save(); c.translate(x, y); c.rotate(r); o(t, 0, -13, 4.4, 14); o("#F2A0BC", 0.6, -13, 1.9, 10); c.restore(); };
    ear(45, 40, -0.75, "#CFCBE8"); o("#CFCBE8", 27, 68, 5, 11, 0.8); o("#FFFFFF", 23, 56, 5.5, 5.5); o("#F3F1FB", 37, 57, 14, 11.5, -0.4); o("#F3F1FB", 32, 70, 5, 11, 0.5); o("#F3F1FB", 50, 58, 6.5, 3.2, -0.5); ear(50, 39, -0.5, "#F3F1FB"); o("#F3F1FB", 50, 43, 10.5, 9.5);
    o("#2E2850", 54, 42, 2.4, 3); o("#F2A0BC", 60, 44, 1.8, 1.4); c.strokeStyle = "#D02C4B"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(41, 50); c.quadraticCurveTo(47, 54, 54, 53); c.stroke(); c.beginPath(); c.moveTo(41, 50); c.lineTo(32, 46); c.stroke();
  },
};
