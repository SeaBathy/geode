import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "gate", title: "Colour Gate", category: "arcade", blurb: "Hop through your own colour", mode: "endless", chances: 1, medals: [10, 25, 50, 100],
  how: ["Tap to hop up. Stop tapping and you fall.", "Pass through a gate only where it is your colour. Touch any other colour and the run is over.", "Collect the stars. The colour wheel after each gate changes your colour."],
  icon(c) {
    c.fillStyle = "#121826"; c.fillRect(0, 0, 100, 100);
    [1, 2, 4, 5].forEach((g, q) => { c.strokeStyle = ramps[g][1]; c.lineWidth = 9; c.beginPath(); c.arc(50, 46, 28, q * Math.PI / 2 + 0.05, (q + 1) * Math.PI / 2 - 0.05); c.stroke(); });
    c.fillStyle = ramps[1][2]; c.beginPath(); c.arc(50, 86, 7, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(50, 46, 5, 0, 7); c.fill();
  },
};
