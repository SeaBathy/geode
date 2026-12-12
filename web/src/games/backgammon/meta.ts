import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "backgammon", title: "Backgammon", category: "cards", blurb: "Race home, hit the stragglers", mode: "versus", hints: [2, 5],
  variants: [{ id: "easy", name: "Easy" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Tap the dice to roll, then a glowing gem, then where it goes. Each die moves one gem that many points; doubles move four times.", "Sapphires travel round to the bottom right, rubies the other way. You can't land where two or more of the other colour sit. Land on a lone one and it goes to the bar and must start again.", "With all fifteen gems in your home quarter you can bear them off into the tray. First to bear off all fifteen wins; double points if the other side bore off none.", "Two players: take turns on one phone."],
  icon(c) {
    c.fillStyle = "#4A3524"; c.fillRect(0, 0, 100, 100); c.fillStyle = "#2C3A2E"; c.fillRect(6, 6, 88, 88);
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? "#7A3B2C" : "#2E5468"; c.beginPath(); c.moveTo(6 + i * 14.6, 6); c.lineTo(20.6 + i * 14.6, 6); c.lineTo(13.3 + i * 14.6, 44); c.fill(); c.beginPath(); c.moveTo(6 + i * 14.6, 94); c.lineTo(20.6 + i * 14.6, 94); c.lineTo(13.3 + i * 14.6, 56); c.fill(); }
    for (const [x, y, g] of [[13, 14, 0], [13, 26, 0], [57, 86, 2], [57, 74, 2], [86, 86, 0]]) drawGem(c, g, x, y, 6);
  },
};
