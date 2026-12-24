// What gems buy: looks only. Every game plays the same without them.
import { canvas, mix, ramps, type Scheme, shardCanvas } from "../art";
import { arcade, update } from "./arcade";
import { worlds } from "./worlds";

export type Slot = "back" | "burst" | "cards" | "table";
export interface Good { id: string; slot: Slot; name: string; cost: number }

const look = (top: string, bottom: string, panel: string, line: string, text: string, soft: string, accent: string, onAccent: string, shade: string, light = false): Scheme => ({ top, bottom, panel, line, text, soft, accent, onAccent, shade, light });
export const backs: Record<string, Scheme> = {
  ocean: look("#0F3D5C", "#072338", "#154A6C", "#2A6A91", "#EAF6FB", "#9CC4DA", "#7FE3E0", "#06302F", "#04182A"),
  plum: look("#4A1F3D", "#2A1024", "#56284A", "#7A4068", "#F9EEF5", "#D3A9C4", "#F2A6C8", "#3A0F26", "#1B0816"),
  ember: look("#4A241A", "#28120D", "#592D20", "#7F4836", "#FBEFE8", "#D9B0A0", "#FFB25E", "#3A1C05", "#1A0A07"),
  moss: look("#3A4220", "#20260F", "#465028", "#667340", "#F5F5E4", "#C2C89E", "#D9E36B", "#2A2E08", "#14180A"),
  midnight: look("#1A1F4A", "#0C0F29", "#232959", "#3C4480", "#EEF0FF", "#A9B0DC", "#A8B8FF", "#10143A", "#070919"),
  blossom: look("#F2DDE0", "#E3C7CC", "#FBEFF0", "#CFA9B0", "#3A2026", "#744E56", "#A83E5C", "#FFF5F6", "#6A4850", true),
  sky: look("#D8E8F4", "#C0D8EA", "#EDF5FB", "#A0BFD6", "#1C3040", "#466074", "#1F6FA8", "#F4FAFF", "#44607A", true),
  aurora: look("#123A44", "#1B1440", "#1D4A58", "#3A6E86", "#F0FFFA", "#A6D2CC", "#8CFFC8", "#06301F", "#080C20"),
};
for (const [id, w] of [["snow", "ice"], ["canyon", "canyon"], ["arcade", "neon"], ["study", "study"], ["library", "library"], ["chart", "seachart"]]) backs[id] = worlds[w];
/** Dark, middle and light of each card back. */
export const cardBacks: Record<string, [string, string, string]> = { "": ["#2B2470", "#4F4BB8", "#8E9BF0"], crimson: ["#5A1024", "#B02A48", "#F08A9C"], forest: ["#0F3D2A", "#2A8A5C", "#8AE0B0"], gold: ["#6A4208", "#C88A1E", "#FFD98A"], night: ["#0E1220", "#2E3650", "#7C88B0"], lagoon: ["#0A3E4A", "#1E8CA0", "#8CE8F0"] };
/** The rendered place behind each background. */
export const scenes: Record<string, string> = { ocean: "reef", midnight: "space", plum: "dusk", ember: "ember", moss: "garden", blossom: "candy", sky: "meadow", aurora: "cave", snow: "ice", canyon: "canyon", arcade: "neon", study: "study", library: "library", chart: "seachart" };
export const goods: Good[] = [
  ...([["navy", "Navy table", 300], ["plum", "Plum table", 400], ["onyx", "Onyx table", 700]] as const).map(([id, name, cost]) => ({ id, slot: "table" as const, name, cost })),
  ...([["ocean", "Ocean", 200], ["midnight", "Midnight", 200], ["plum", "Plum", 250], ["ember", "Ember", 250], ["moss", "Moss", 300], ["blossom", "Blossom", 350], ["sky", "Clear sky", 350], ["study", "Walnut study", 450], ["library", "Library", 500], ["snow", "Snowfield", 550], ["chart", "Sea chart", 600], ["canyon", "Red canyon", 700], ["arcade", "Neon arcade", 900]] as const).map(([id, name, cost]) => ({ id, slot: "back" as const, name, cost })),
  ...([["stars", "Stars", 250], ["petals", "Petals", 300], ["bubbles", "Bubbles", 350], ["confetti", "Confetti", 400], ["hearts", "Hearts", 500], ["leaves", "Autumn leaves", 500]] as const).map(([id, name, cost]) => ({ id, slot: "burst" as const, name, cost })),
  ...([["crimson", "Crimson", 150], ["forest", "Forest", 150], ["lagoon", "Lagoon", 200], ["night", "Night", 200], ["gold", "Gold", 450]] as const).map(([id, name, cost]) => ({ id, slot: "cards" as const, name, cost })),
];
export const key = (g: { slot: string; id: string }) => `${g.slot}:${g.id}`;
export const owns = (k: string) => (arcade.value.owned ?? []).includes(k);
export const give = (k: string) => { if (!owns(k)) update({ owned: [...(arcade.value.owned ?? []), k] }, true); };
/** The id in use, or an empty string for the ordinary look. Something worn but not owned counts as nothing. */
export const worn = (slot: Slot) => { const id = arcade.value.wear?.[slot] ?? ""; return id && owns(`${slot}:${id}`) ? id : ""; };
export const wear = (slot: Slot, id: string) => update({ wear: { ...arcade.value.wear, [slot]: id } }, true);

/** One flying piece of a burst in the style chosen. */
export function bitCanvas(style: string, gem: number, n: number) {
  const r = ramps[gem];
  if (!style) return shardCanvas(r, 80, Math.random);
  const [e, c] = canvas(80, 80), tone = [r[1], r[2], mix(r[1], r[2], 0.5), r[3]][n % 4];
  c.translate(40, 40); c.scale(36, 36); c.fillStyle = tone; c.lineWidth = 0.08; c.strokeStyle = r[0]; c.lineJoin = "round";
  if (style === "stars") { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? 0.42 : 0.95; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke(); }
  else if (style === "petals") { c.fill(new Path2D("M0 -0.95C0.75 -0.6 0.7 0.5 0 0.95C-0.7 0.5 -0.75 -0.6 0 -0.95Z")); c.strokeStyle = r[3]; c.lineWidth = 0.06; c.beginPath(); c.moveTo(0, -0.6); c.lineTo(0, 0.7); c.stroke(); }
  else if (style === "bubbles") { c.globalAlpha = 0.45; c.beginPath(); c.arc(0, 0, 0.88, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = r[2]; c.lineWidth = 0.1; c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.ellipse(-0.35, -0.4, 0.24, 0.14, -0.7, 0, 7); c.fill(); }
  else if (style === "confetti") { c.fillStyle = [r[1], ramps[(gem + 2) % 7][1], ramps[(gem + 4) % 7][2], r[2]][n % 4]; if (n % 2) c.fillRect(-0.45, -0.8, 0.9, 1.6); else { c.beginPath(); c.arc(0, 0, 0.6, 0, 7); c.fill(); } }
  else if (style === "hearts") { const p = new Path2D("M0 0.85C-1.3 0 -0.85 -0.95 -0.28 -0.75C-0.1 -0.68 0 -0.5 0 -0.4C0 -0.5 0.1 -0.68 0.28 -0.75C0.85 -0.95 1.3 0 0 0.85Z"); c.fill(p); c.stroke(p); }
  else { c.fillStyle = ["#D9822B", "#B5482A", "#E0B03A", tone][n % 4]; c.fill(new Path2D("M0 -0.95C0.8 -0.45 0.75 0.4 0 0.75C-0.75 0.4 -0.8 -0.45 0 -0.95Z")); c.strokeStyle = "rgba(60,25,8,.6)"; c.lineWidth = 0.07; c.beginPath(); c.moveTo(0, -0.7); c.lineTo(0, 1); c.moveTo(0, -0.1); c.lineTo(0.4, -0.35); c.moveTo(0, 0.2); c.lineTo(-0.4, -0.05); c.stroke(); }
  return e;
}
