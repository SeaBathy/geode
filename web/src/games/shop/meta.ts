import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "shop", title: "Merge Workshop", category: "match", blurb: "Join twins, make finer things", mode: "levels", hints: [3, 8], limits: { undo: 3 },
  how: ["Tap a crate, basket or cart to bring out something new. Drag a thing onto its twin to make the next one in its family.", "Customers wait at the top. Tap one, or drag things over, to hand over what is ready. Fill every order to end the day.", "Joining beside a dusty corner cleans it. If a fresh thing lands next to its twin, they join by themselves.", "Keep some room. You can sell things, but every sale brings one more customer.", "A full board with nothing to join is rescued twice, then it costs gems."],
  icon(c) {
    c.fillStyle = "#4A372E"; c.fillRect(0, 0, 100, 100); c.fillStyle = "#5C463A"; c.fillRect(0, 0, 50, 50); c.fillRect(50, 50, 50, 50);
    c.lineJoin = c.lineCap = "round";
    const shape = (d: string, fill: string, w = 3) => { const p = new Path2D(d); c.fillStyle = fill; c.fill(p); c.strokeStyle = "#2E1F28"; c.lineWidth = w; c.stroke(p); };
    const line = (d: string, colour: string, w: number) => { c.strokeStyle = colour; c.lineWidth = w; c.stroke(new Path2D(d)); };
    // A layer cake, with the two cupcakes it came from.
    for (const x of [8, 64]) { c.save(); c.translate(x, 58); shape("M4 18 H24 L21 36 H7 Z", "#2FB6C6", 2.5); shape("M1 19 Q0 10 8 8 Q14 -2 20 8 Q28 10 27 19 Q14 23 1 19 Z", "#F79CBB", 2.5); c.beginPath(); c.arc(14, 2, 3.6, 0, 7); c.fillStyle = "#D02C4B"; c.fill(); c.lineWidth = 2; c.stroke(); c.restore(); }
    shape("M22 26 V54 Q50 66 78 54 V26 Z", "#F6D7A4"); shape("M22 25 Q22 42 29 39 Q35 37 38 45 Q44 50 48 42 Q54 38 58 46 Q64 50 67 42 Q77 44 78 25 Z", "#F79CBB"); c.beginPath(); c.ellipse(50, 25, 28, 9, 0, 0, 7); c.fillStyle = "#FFC2D9"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#2E1F28"; c.stroke();
    for (const x of [33, 50, 67]) { c.beginPath(); c.arc(x, x === 50 ? 17 : 20, 5, 0, 7); c.fillStyle = "#D02C4B"; c.fill(); c.lineWidth = 2.2; c.stroke(); }
    line("M42 78 L50 70 L58 78", "#FFE08A", 5);
  },
};
