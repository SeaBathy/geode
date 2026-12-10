import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "pixels", title: "Pixel Pop", category: "sort", blurb: "Blast the picture to bits", mode: "levels", hints: [2, 5], limits: { undo: 3 },
  how: ["Tap a blaster at the front of a column. It rolls once around the picture and pops the outermost blocks of its own colour.", "The number is how many shots it has. With none left it bursts; otherwise it rests in a waiting slot, and you can tap it there to send it again.", "You can send several at once.", "If the slots are full and nothing can help, you are stuck. Some pictures come wrapped, so you only see them as you go."],
  icon(c) {
    c.fillStyle = "#2B2F52"; c.fillRect(0, 0, 100, 100);
    const art = [".22.22.", "2222222", "2522222", "2222222", ".22222.", "..222..", "...2..."];
    art.forEach((row, y) => [...row].forEach((k, x) => { if (k === "." || (x > 4 && y > 2) || (x === 6 && y === 2)) return; const r = ramps[+k], u = 18 + x * 9.4, v = 8 + y * 9.4; c.fillStyle = r[0]; c.fillRect(u, v, 8.6, 8.6); c.fillStyle = r[1]; c.fillRect(u, v, 8.6, 7.2); c.fillStyle = r[2]; c.fillRect(u, v, 8.6, 2); }));
    c.strokeStyle = ramps[2][2]; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); c.moveTo(72, 70); c.lineTo(62, 48); c.stroke();
    for (const [x, y, g, n] of [[76, 78, 2, "8"], [42, 84, 4, "5"], [14, 84, 0, "9"]] as [number, number, number, string][]) {
      const r = ramps[g]; c.fillStyle = r[0]; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); c.fillStyle = r[1]; c.beginPath(); c.arc(x, y - 0.8, 12.4, 0, 7); c.fill(); c.fillStyle = r[2]; c.beginPath(); c.ellipse(x - 4, y - 7, 5, 2.6, -0.5, 0, 7); c.fill();
      c.fillStyle = "#fff"; c.font = "700 15px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(n, x, y + 2);
    }
  },
};
