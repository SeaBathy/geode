import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "crossing", title: "Safe Crossing", category: "arcade", blurb: "Hop over roads, rivers and rails", mode: "endless", chances: 1, medals: [150, 400, 900, 1800],
  how: ["Tap to hop forward. Swipe to hop sideways or back.", "Dodge the traffic, ride the logs and listen for the train. The mist behind you never rests.", "Pick up little ones on the way and bring them to the next den. The more you carry, the more each is worth.", "Every den has three doors with different gifts. Every medal brings a new traveller."],
  icon(c) {
    const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); }, o = (t: string, x: number, y: number, a: number, b: number) => { c.fillStyle = t; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
    c.fillStyle = "#5FA85B"; c.fillRect(0, 0, 100, 100); f("#2F8FB5", 0, 8, 100, 2, 100, 24, 0, 30); f("#8A5C37", 22, 13, 74, 9, 74, 21, 22, 25); f("#356E3A", 0, 30, 100, 24, 100, 28, 0, 34); f("#4A5464", 0, 48, 100, 42, 100, 88, 0, 94); for (const x of [4, 32, 60, 88]) f("#C9D0D8", x, 70 - x * 0.06, x + 16, 69 - x * 0.06, x + 16, 72 - x * 0.06, x, 73 - x * 0.06);
    const q = ramps[2]; f(q[1], 62, 58, 98, 56, 100, 56, 100, 74, 62, 76); f(q[2], 62, 58, 70, 49, 100, 47, 100, 56); f("#16324A", 74, 50, 100, 49, 100, 55, 72, 57); o("#14161C", 73, 76, 7, 7);
    const g = ramps[3], s = (x: number, y: number, dx: number, h: number) => { f(g[2], x - 6, y, x - 1, y, x + dx, y - h); f(g[1], x - 1, y, x + 6, y, x + dx, y - h); };
    s(20, 44, -10, 20); s(29, 40, -4, 25); s(38, 39, 2, 26); s(47, 41, 8, 22); o("#8A5C37", 24, 41, 7, 7); o("#8A5C37", 50, 41, 7, 7); o("#A9744A", 37, 66, 23, 22); o("#F3DDBB", 37, 73, 14, 13); o("#A9744A", 37, 52, 20, 16); o("#F3DDBB", 37, 57, 9, 6); o("#231A20", 37, 54, 3.2, 2.4); for (const x of [28, 46]) { o("#231A20", x, 50, 4, 4.8); o("#ffffff", x - 1.2, 48.2, 1.5, 1.7); } o("#875C3A", 27, 88, 8, 4); o("#875C3A", 47, 88, 8, 4);
  },
};
