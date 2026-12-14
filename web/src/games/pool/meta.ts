import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "pool", title: "Eight Ball Pool", category: "cards", blurb: "Sink your group, then the 8", mode: "versus", hints: [0, 0],
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: [
    "Tap the table to aim: the line shows where the cue ball meets a ball and where that ball goes. Drag along the power strip and let go to shoot.",
    "The first ball you sink after the break makes your group, solids or stripes. Keep shooting while you sink your own balls.",
    "Clear your group, then sink the 8 to win. Sinking the 8 early, or scratching on it, loses.",
    "Fouls give the other player ball in hand: scratching, hitting nothing, or hitting the other group first. With ball in hand, drag the cue ball where you like.",
  ],
  icon(c) {
    c.fillStyle = "#5A2E14"; c.fillRect(0, 0, 100, 100); c.fillStyle = "#13784A"; c.fillRect(10, 10, 80, 80);
    for (const [x, y] of [[10, 10], [90, 10], [10, 90], [90, 90]]) { c.fillStyle = "#050505"; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
    for (const [x, y, col] of [[50, 40, "#111"], [42, 54, "#F2C230"], [58, 54, "#D52B2B"], [50, 74, "#F4F1EA"]] as const) { c.fillStyle = col; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
    c.fillStyle = "#fff"; c.beginPath(); c.arc(50, 40, 3.5, 0, 7); c.fill(); c.fillStyle = "#111"; c.font = "800 5px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("8", 50, 40.5);
  },
};
