import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "liars", title: "Liar's Dice", category: "cards", blurb: "Bid boldly, call the bluff", mode: "versus", hints: [2, 5],
  variants: [{ id: "easy", name: "One rival" }, { id: "hard", name: "Three sharp rivals" }, { id: "friend", name: "Two players" }, { id: "party", name: "Four players" }],
  how: ["Everyone shakes five hidden dice. On your turn, bid how many of one face you think are on the whole table, counting everyone's dice. Ones are wild and count as any face.", "Each bid must go higher: more dice, or the same number of a higher face. Or call Liar! on the last bid.", "All dice are shown. If the bid was short, the bidder loses a die; if it was there, the caller does. Lose all five and you're out. Last one with dice wins.", "With friends, pass the phone: your dice stay hidden until you tap."],
  icon(c) {
    c.fillStyle = "#3A1F2A"; c.fillRect(0, 0, 100, 100);
    const die = (x: number, y: number, n: number[][]) => { c.fillStyle = "#FBF6EA"; c.beginPath(); c.roundRect(x, y, 30, 30, 5); c.fill(); c.fillStyle = "#23304F"; for (const [a, b] of n) { c.beginPath(); c.arc(x + 7.5 + a * 7.5, y + 7.5 + b * 7.5, 2.6, 0, 7); c.fill(); } };
    die(14, 50, [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]); die(52, 56, [[0, 0], [2, 2]]); c.fillStyle = "#C0283A"; c.font = "800 22px Figtree"; c.textAlign = "center"; c.fillText("Liar!", 50, 30);
  },
};
