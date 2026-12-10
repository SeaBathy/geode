import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "swing", title: "Starhook", category: "arcade", blurb: "Hold to swing, let go to fly", mode: "endless", chances: 1, medals: [1500, 3000, 4500, 7000],
  how: ["Hold anywhere to hook onto the star ahead and swing under it. Let go to fly.", "Let go on the way up to fly furthest. Clean let-goes in a row multiply everything you score.", "Gold stars fling you on, glass stars break after a second, and drifting ones move. The ground is thorns: only the start is soft."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#1B1F4A"); g.addColorStop(1, "#6A4C8C"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    const star = (x: number, y: number, r: number, k: number) => { c.fillStyle = ramps[k][2]; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
    star(62, 22, 11, 4); star(18, 30, 7, 1);
    c.strokeStyle = "#FFE9A8"; c.lineWidth = 3; c.beginPath(); c.moveTo(62, 22); c.lineTo(38, 62); c.stroke();
    c.fillStyle = "#F4EEF8"; c.beginPath(); c.ellipse(36, 66, 11, 9, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(32, 53, 3, 8, -0.3, 0, 7); c.fill(); c.beginPath(); c.ellipse(40, 53, 3, 8, 0.3, 0, 7); c.fill();
    c.fillStyle = "#2B1830"; c.fillRect(0, 90, 100, 10); c.fillStyle = ramps[2][1]; for (let x = 0; x < 100; x += 10) { c.beginPath(); c.moveTo(x, 90); c.lineTo(x + 5, 82); c.lineTo(x + 10, 90); c.fill(); }
  },
};
