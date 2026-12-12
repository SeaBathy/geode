import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "gulp", title: "Gem Gulp", category: "arcade", together: true, blurb: "Grow, gulp, don't get gulped", mode: "versus",
  variants: [{ id: "together", name: "Together" }],
  how: ["Each player steers their own blob on their own phone, all in one arena. Touch and hold anywhere: your blob heads toward your finger.", "Eat the little gems to grow. Anyone a good bit smaller than you can be swallowed whole, and anyone bigger can swallow you. Big blobs are slower.", "Tap Dash, or tap with a second finger, for a burst of speed; it costs a little mass. Biggest when the time runs out wins.", "Host a game and friends join from their phones on the same Wi-Fi or hotspot. Or practise against computer players."],
  icon(c) {
    c.fillStyle = "#0C1220"; c.fillRect(0, 0, 100, 100);
    const blob = (x: number, y: number, r: number, g: number) => { c.fillStyle = ramps[g][1]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); drawGem(c, g, x, y, r * 0.42); };
    blob(40, 55, 30, 0); blob(80, 28, 13, 2); for (const [x, y, g] of [[82, 72, 4], [18, 16, 1], [72, 90, 5]]) drawGem(c, g, x, y, 4);
  },
};
