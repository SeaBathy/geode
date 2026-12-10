import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "trio", title: "Tile Trio", category: "match", blurb: "Three alike and they're gone", mode: "levels", hints: [2, 5], limits: { undo: 3 },
  how: ["Tap a tile with nothing on top of it. It flies to the tray at the side or bottom.", "Three alike in the tray disappear. Clear every tile to win.", "The tray holds seven. If it fills up, you are stuck.", "Finish sets quickly, one after another, for a chain. The magnet finishes a set for you, even with tiles that are still covered."],
  icon(c) {
    c.fillStyle = "#2E6A5A"; c.fillRect(0, 0, 100, 100);
    const tile = (x: number, y: number, f: () => void) => { const b = (v: number, k: string) => { c.fillStyle = k; c.beginPath(); c.roundRect(x - 21, y - 21 + v, 42, 42, 8); c.fill(); }; b(6, "#173A31"); b(4, "#CDBE9C"); b(0, "#FFF9EC"); c.save(); c.translate(x, y); f(); c.restore(); };
    const heart = () => { c.fillStyle = "#E0435A"; c.beginPath(); c.moveTo(0, 14); c.bezierCurveTo(-24, -4, -12, -22, 0, -8); c.bezierCurveTo(12, -22, 24, -4, 0, 14); c.fill(); };
    const sun = () => { c.strokeStyle = "#F2883A"; c.lineWidth = 3.5; c.lineCap = "round"; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); c.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); c.stroke(); } c.fillStyle = "#F8C63C"; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); };
    const leaf = () => { c.fillStyle = "#3FA66B"; c.beginPath(); c.moveTo(-13, 13); c.bezierCurveTo(-16, -6, -4, -14, 14, -14); c.bezierCurveTo(15, 5, 4, 16, -13, 13); c.fill(); c.strokeStyle = "#D8F2C0"; c.lineWidth = 2; c.beginPath(); c.moveTo(-13, 13); c.lineTo(6, -6); c.stroke(); };
    tile(27, 30, sun); tile(73, 30, leaf); tile(27, 73, leaf); tile(73, 73, sun); tile(50, 50, heart);
  },
};
