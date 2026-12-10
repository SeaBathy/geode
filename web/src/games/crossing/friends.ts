// The travellers: a new one for every medal. Feet at 0, about one unit wide and one tall.
import { mix, ramps } from "../../art";

type C = CanvasRenderingContext2D;
export interface Friend { name: string; fur: string; belly: string; /** Crystals on its back. */ gem: number; ears: "round" | "long" | "point" | "horn" | "none"; tail: "dot" | "bush" | "spike" }
export const friends: Friend[] = [
  { name: "Hedgehog", fur: "#A9744A", belly: "#F3DDBB", gem: 3, ears: "round", tail: "dot" }, { name: "Rabbit", fur: "#E9E2D6", belly: "#FFFFFF", gem: 4, ears: "long", tail: "dot" }, { name: "Fox", fur: "#E07B39", belly: "#FFF0DA", gem: 6, ears: "point", tail: "bush" },
  { name: "Badger", fur: "#5B6472", belly: "#F4F4EE", gem: 2, ears: "round", tail: "bush" }, { name: "Dragon", fur: "#4FB58E", belly: "#E9F7C8", gem: 7, ears: "horn", tail: "spike" },
];
const oval = (c: C, colour: string, x: number, y: number, a: number, b: number, turn = 0) => { c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, 7); c.fill(); };
const poly = (c: C, colour: string, ...p: number[]) => { c.fillStyle = colour; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
/** One crystal point, lit from the left. */
function shard(c: C, gem: number, x: number, y: number, turn: number, w: number, h: number) { const q = ramps[gem]; c.save(); c.translate(x, y); c.rotate(turn); poly(c, q[2], -w, 0, -w * 0.2, 0.02, 0, -h); poly(c, q[1], -w * 0.2, 0.02, w, 0, 0, -h); poly(c, q[3], -w, 0, -w * 0.62, 0, 0, -h); c.restore(); }
function ear(c: C, f: Friend, x: number, y: number, s: number) {
  const d = mix(f.fur, "#000000", 0.18), pink = "#E9A3A0";
  if (f.ears === "round") { oval(c, d, x, y, 0.13, 0.13); oval(c, pink, x, y + 0.01, 0.07, 0.07); } else if (f.ears === "long") { oval(c, d, x * 0.8, y - 0.16, 0.09, 0.27, s * 0.18); oval(c, pink, x * 0.8, y - 0.14, 0.045, 0.19, s * 0.18); }
  else if (f.ears === "point") { poly(c, d, x - 0.13, y + 0.08, x + s * 0.07, y - 0.22, x + 0.13, y + 0.08); poly(c, "#3A2A26", x - 0.04 + s * 0.02, y - 0.06, x + s * 0.07, y - 0.22, x + 0.07 + s * 0.02, y - 0.06); } else if (f.ears === "horn") poly(c, "#FFF1C4", x - 0.06, y + 0.04, x + s * 0.1, y - 0.2, x + 0.07, y + 0.05);
}
const eye = (c: C, x: number, y: number, blink: boolean, n = 0.085) => { if (blink) { c.strokeStyle = "#231A20"; c.lineWidth = 0.035; c.lineCap = "round"; c.beginPath(); c.moveTo(x - n * 0.8, y); c.lineTo(x + n * 0.8, y); c.stroke(); return; } oval(c, "#231A20", x, y, n * 0.85, n); oval(c, "#ffffff", x - n * 0.25, y - n * 0.35, n * 0.32, n * 0.36); };

/** face: 0 from behind, 2 towards us, -1 and 1 sideways. */
export function paintFriend(c: C, f: Friend, face: number, blink: boolean) {
  const dark = mix(f.fur, "#000000", 0.2), lit = mix(f.fur, "#ffffff", 0.22);
  if (face === 1 || face === -1) {
    c.save(); c.scale(face, 1); oval(c, dark, -0.16, -0.05, 0.14, 0.08); oval(c, dark, 0.2, -0.05, 0.14, 0.08);
    if (f.tail === "bush") { oval(c, dark, -0.5, -0.4, 0.2, 0.28, -0.5); oval(c, f.belly, -0.6, -0.54, 0.1, 0.13, -0.5); } else if (f.tail === "spike") poly(c, dark, -0.3, -0.12, -0.78, -0.28, -0.3, -0.4); else oval(c, f.belly, -0.46, -0.3, 0.1, 0.1);
    oval(c, f.fur, 0, -0.42, 0.46, 0.4); oval(c, f.belly, 0.12, -0.28, 0.3, 0.22);
    for (const [x, y, t, h] of [[-0.36, -0.5, -1.1, 0.34], [-0.25, -0.66, -0.75, 0.42], [-0.08, -0.76, -0.4, 0.44], [0.08, -0.8, -0.1, 0.36]]) shard(c, f.gem, x, y, t, 0.12, h);
    oval(c, f.fur, 0.24, -0.66, 0.31, 0.28); ear(c, f, 0.1, -0.9, -0.4); oval(c, lit, 0.2, -0.78, 0.14, 0.08, -0.4); oval(c, f.belly, 0.46, -0.58, 0.14, 0.11); oval(c, "#231A20", 0.58, -0.62, 0.055, 0.045); eye(c, 0.33, -0.71, blink); oval(c, "rgba(230,110,110,.45)", 0.3, -0.55, 0.07, 0.045); c.restore(); return;
  }
  oval(c, dark, -0.2, -0.04, 0.14, 0.08); oval(c, dark, 0.2, -0.04, 0.14, 0.08);
  if (face === 2) {
    for (const [x, t, h] of [[-0.3, -0.75, 0.34], [-0.16, -0.35, 0.42], [0.02, 0, 0.46], [0.18, 0.35, 0.42], [0.31, 0.75, 0.34]]) shard(c, f.gem, x, -0.72, t, 0.12, h);
    ear(c, f, -0.27, -0.88, -1); ear(c, f, 0.27, -0.88, 1); oval(c, f.fur, 0, -0.42, 0.42, 0.4); oval(c, f.belly, 0, -0.3, 0.27, 0.26); oval(c, f.fur, 0, -0.68, 0.37, 0.3); oval(c, lit, -0.1, -0.84, 0.16, 0.07, -0.2); oval(c, f.belly, 0, -0.58, 0.17, 0.12); oval(c, "#231A20", 0, -0.64, 0.055, 0.04); eye(c, -0.17, -0.7, blink); eye(c, 0.17, -0.7, blink);
    for (const x of [-0.26, 0.26]) oval(c, "rgba(230,110,110,.45)", x, -0.57, 0.07, 0.045); c.strokeStyle = "#231A20"; c.lineWidth = 0.028; c.lineCap = "round"; c.beginPath(); c.arc(0, -0.58, 0.06, 0.4, 2.7); c.stroke(); for (const x of [-0.36, 0.36]) oval(c, dark, x, -0.36, 0.08, 0.13, x);
    if (f.name === "Badger") { poly(c, "#F4F4EE", -0.07, -0.96, 0.07, -0.96, 0.05, -0.72, -0.05, -0.72); }
    return;
  }
  // From behind: the crystals are what one sees most.
  if (f.tail === "bush") { oval(c, dark, 0.1, -0.2, 0.2, 0.17); oval(c, f.belly, 0.2, -0.16, 0.1, 0.09); } else if (f.tail === "spike") poly(c, dark, -0.16, -0.2, 0.12, 0.04, 0.2, -0.26);
  ear(c, f, -0.27, -0.94, -1); ear(c, f, 0.27, -0.94, 1); oval(c, f.fur, 0, -0.72, 0.36, 0.3); oval(c, f.fur, 0, -0.42, 0.43, 0.4); oval(c, lit, -0.12, -0.9, 0.17, 0.07, -0.2);
  for (const [x, y, t, h] of [[-0.26, -0.56, -0.6, 0.34], [0.26, -0.56, 0.6, 0.34], [0, -0.64, 0, 0.42], [-0.32, -0.34, -0.8, 0.32], [0.32, -0.34, 0.8, 0.32], [-0.13, -0.4, -0.25, 0.4], [0.14, -0.4, 0.25, 0.4], [0, -0.2, 0, 0.36]]) shard(c, f.gem, x, y, t, 0.125, h);
  if (f.tail === "dot") oval(c, f.belly, 0, -0.14, 0.1, 0.09);
}
/** A little one: mostly eyes, with one crystal on its head. */
export function paintLittle(c: C, kind: number) {
  const fur = ["#F2C94C", "#F29A9A", "#8FD3C8"][kind], dark = mix(fur, "#000000", 0.18); oval(c, dark, -0.1, -0.02, 0.07, 0.04); oval(c, dark, 0.1, -0.02, 0.07, 0.04); shard(c, [6, 3, 5][kind], 0, -0.43, 0, 0.07, 0.2); oval(c, fur, 0, -0.24, 0.25, 0.24); oval(c, mix(fur, "#ffffff", 0.45), 0, -0.14, 0.15, 0.11); oval(c, mix(fur, "#ffffff", 0.35), -0.09, -0.39, 0.08, 0.04, -0.4);
  for (const x of [-0.1, 0.1]) { oval(c, "#231A20", x, -0.27, 0.055, 0.065); oval(c, "#ffffff", x - 0.018, -0.295, 0.02, 0.024); } poly(c, "#E07B39", -0.035, -0.215, 0.035, -0.215, 0, -0.17); for (const x of [-0.24, 0.24]) oval(c, dark, x, -0.2, 0.05, 0.09, x);
}
