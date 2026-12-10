import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "bus", title: "Bus Bay", category: "sort", blurb: "Everyone aboard, in the right order", mode: "levels", hints: [2, 5], limits: { undo: 3 },
  how: ["Tap a bus to send it to a loading bay. It can only drive the way its arrow points, and only if nothing is in front of it.", "The passengers board in order, each on a bus of their own colour. A full bus drives away and frees its bay.", "If every bay is taken and the first passenger has no bus, you are stuck.", "Grey buses show their colour once their way out is clear. A locked bay opens after that many buses have left."],
  icon(c) {
    c.fillStyle = "#33424C"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#43555F"; c.fillRect(0, 0, 100, 30);
    const bus = (x: number, y: number, g: number, h: number) => {
      const r = ramps[g], b = (u: number, v: number, w: number, t: number, k: number, f: string) => { c.fillStyle = f; c.beginPath(); c.roundRect(x + u, y + v, w, t, k); c.fill(); };
      b(0, 0, 28, h, 7, r[0]); b(1, 1, 26, h - 4, 6, r[1]); b(4, 8, 20, 8, 3, "#1B2733"); b(4, 19, 20, h - 26, 4, r[2]);
      c.strokeStyle = "#fff"; c.lineWidth = 4; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(x + 14, y + h - 14); c.lineTo(x + 14, y + 26); c.moveTo(x + 8, y + 32); c.lineTo(x + 14, y + 26); c.lineTo(x + 20, y + 32); c.stroke();
    };
    bus(6, 36, 4, 58); bus(36, 46, 0, 58); bus(66, 36, 2, 58);
    [4, 4, 0, 2, 2].forEach((g, i) => { const x = 12 + i * 19, r = ramps[g]; c.fillStyle = r[1]; c.beginPath(); c.roundRect(x - 7, 13, 14, 15, [7, 7, 3, 3]); c.fill(); c.fillStyle = r[2]; c.beginPath(); c.arc(x, 10, 6.5, 0, 7); c.fill(); });
  },
};
