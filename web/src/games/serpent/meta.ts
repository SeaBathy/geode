import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "serpent", title: "Gem Serpent", category: "arcade", blurb: "Eat, grow, and burst in colours", mode: "endless", chances: 1, medals: [700, 1500, 2600, 4500],
  how: ["Drag in any direction to steer. The serpent keeps going when you let go.", "Every gem you eat joins its body. Three of a colour side by side burst and make it shorter again, and what meets behind them can burst too.", "The longer it is and the faster it eats, the more everything counts.", "Don't bite yourself or the crystals. Snap beetles head on before they bite your tail, and let rivals crash into you."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#1E5F6E"); g.addColorStop(1, "#0B2B3A"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    const p: [number, number][] = [[18, 88], [34, 91], [51, 89], [67, 83], [78, 71], [77, 56], [65, 47], [49, 46], [34, 42], [24, 31]]; c.lineCap = c.lineJoin = "round"; for (const [w, t] of [[22, "#062C2B"], [17, "#1C7F70"]] as [number, string][]) { c.strokeStyle = t; c.lineWidth = w; c.beginPath(); p.forEach((q) => c.lineTo(...q)); c.lineTo(34, 20); c.stroke(); }
    p.forEach(([x, y], i) => drawGem(c, [4, 4, 2, 0, 0, 1, 4, 2, 3, 3][i], x, y, 8 + Math.min(3, i)));
    const f = (t: string, ...q: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.closePath(); c.fill(); };
    f("#FFF1C4", 28, 14, 16, 2, 38, 9); f("#E7C98A", 30, 32, 20, 42, 42, 36); f("#4FD0AE", 24, 22, 30, 9, 48, 6, 66, 14, 72, 22); f("#1C8F7A", 24, 22, 30, 34, 48, 38, 66, 30, 72, 22); f("#B8F5DF", 32, 19, 46, 11, 60, 17, 62, 21);
    for (const y of [13, 31]) { c.fillStyle = "#fff"; c.beginPath(); c.arc(48, y, 6.5, 0, 7); c.fill(); c.fillStyle = "#1A1220"; c.beginPath(); c.arc(50, y, 3.4, 0, 7); c.fill(); } drawGem(c, 3, 87, 22, 10);
  },
};
