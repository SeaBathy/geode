import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "echo", title: "Echo", category: "arcade", blurb: "Watch, listen, play it back", mode: "endless", chances: 1, medals: [8, 12, 16, 20],
  how: ["Watch the gems light up and listen to their notes. Then tap them back in the same order.", "Each round adds one more, and the tune gets quicker. A fifth gem joins at six, a sixth at eleven.", "Every fifth round goes backwards: tap the tune from the end to the start."],
  icon(c) {
    c.fillStyle = "#18203A"; c.fillRect(0, 0, 100, 100);
    [2, 1, 4, 0].forEach((g, i) => { const a = -Math.PI / 2 + (i / 4) * Math.PI * 2; c.globalAlpha = i === 1 ? 1 : 0.55; drawGem(c, g, 50 + Math.cos(a) * 28, 50 + Math.sin(a) * 28, 14); }); c.globalAlpha = 1;
  },
};
