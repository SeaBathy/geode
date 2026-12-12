import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "crew", title: "Crystal Crew", category: "arcade", together: true, blurb: "Shout the orders, save the ship", mode: "versus",
  variants: [{ id: "together", name: "Together" }],
  how: ["Everyone's phone shows a panel of strange crystal controls, and an order at the top with a timer: press a button, flip a switch, set a slider or turn a dial.", "The order is usually for a control on someone else's panel. Shout it out! When you hear your control called, work it.", "Missed orders crack the ship. Get through enough orders and you reach the next level: new controls, less time. How far can your crew get?", "Host a game and friends join from their phones on the same Wi-Fi or hotspot. Or practise alone with your own panel."],
  icon(c) {
    c.fillStyle = "#0E1422"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = ramps[2][1]; c.beginPath(); c.arc(30, 66, 16, 0, 7); c.fill();
    c.fillStyle = "#4FD8A8"; c.beginPath(); c.roundRect(56, 56, 32, 16, 8); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(80, 64, 6, 0, 7); c.fill();
    c.fillStyle = "#FFC24A"; c.fillRect(10, 22, 80, 6); c.fillStyle = "#fff"; c.font = "800 14px Figtree"; c.textAlign = "center"; c.fillText("Press it!", 50, 14);
  },
};
