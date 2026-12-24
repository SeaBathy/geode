// Where each game is set. A world is a rendered picture behind the game (art/worlds.py makes them) and the colours
// that go with it, so a card game sits on felt and a word game on paper instead of all sharing one page.
import type { Scheme } from "../art";
import type { Category } from "./types";
import { arcade } from "./arcade";

const look = (top: string, bottom: string, panel: string, line: string, text: string, soft: string, accent: string, onAccent: string, shade: string, light = false): Scheme => ({ top, bottom, panel, line, text, soft, accent, onAccent, shade, light });
const tables: Record<string, Scheme> = {
  navy: look("#1B3A7E", "#0A1838", "#224894", "#4A76C8", "#FFFBEA", "#C0D0F0", "#F7C64B", "#382504", "#050D20"), plum: look("#5A2482", "#260B3A", "#6E3099", "#9C5CCB", "#FFFBEA", "#DCC4EE", "#F7C64B", "#382504", "#14051F"), onyx: look("#2A2C34", "#0C0D10", "#383B45", "#666B78", "#FFFBEA", "#C6C9D2", "#F0B94A", "#382504", "#050506"),
};
/** The colours of a world, with the bought card table if there is one. */
export const schemeOfWorld = (w: string) => (w === "felt" && tables[tableNow()]) || worlds[w];
export const worlds: Record<string, Scheme> = {
  study: look("#4A2814", "#24120A", "#5A3520", "#8A5A38", "#FFF4E2", "#E2C3A0", "#F5B942", "#3A1F05", "#160A04"),
  library: look("#1F453E", "#10241F", "#2A5A50", "#4A8172", "#FFF6E0", "#BBD6C8", "#EDBE5C", "#33230A", "#081512"),
  paper: look("#EAD8B4", "#D3BC90", "#FFF9EA", "#C4AB7C", "#33261A", "#6E5940", "#C8452F", "#FFF8EC", "#6B5432", true),
  felt: look("#17603E", "#0A3322", "#1C7049", "#3C9A6C", "#FFFBEA", "#BFE3CE", "#F7C64B", "#382504", "#051C12"),
  velvet: look("#6E1732", "#35081A", "#84203F", "#B5486A", "#FFF3EC", "#EDBFCB", "#F8CB5E", "#3A1D04", "#1F030D"),
  cave: look("#1B2A5C", "#0A1130", "#2A3C78", "#4C64AE", "#F2F6FF", "#B4C3EE", "#58E1F2", "#052B33", "#050918"),
  reef: look("#177FA8", "#07355C", "#1B6C96", "#46A5CC", "#F1FDFF", "#B6E3F2", "#FFC857", "#3A2404", "#042038"),
  space: look("#1D1450", "#0A0722", "#2F2473", "#5A4CB0", "#F6F3FF", "#C2B8F0", "#FFB84D", "#3A1E02", "#05031A"),
  meadow: look("#3E9BE0", "#7CC9A0", "#2673AE", "#6DB6E6", "#FFFFFF", "#DFF2FF", "#FFD23F", "#4A2E00", "#123E63"),
  dusk: look("#2C2068", "#A0506A", "#47307F", "#8662BE", "#FFF6EE", "#E2CBEE", "#FFB45E", "#42200A", "#150C38"),
  candy: look("#7FC4EE", "#F9A8CB", "#A83E8F", "#E58BC4", "#FFFFFF", "#FFE3F3", "#FFD43B", "#54300A", "#5A1650"),
  garden: look("#3F8A3C", "#215527", "#2E6E35", "#66AC55", "#FCFFEE", "#D3ECC0", "#FFD14D", "#3C2900", "#0E2C13"),
  workshop: look("#2C4054", "#1B2A38", "#38526A", "#6688A5", "#F6FBFF", "#BED3E4", "#FF9F43", "#3D1D02", "#0E1922"),
  city: look("#4A5663", "#2E3843", "#53616F", "#8292A1", "#FFFFFF", "#D2DCE5", "#FFC93C", "#3D2A00", "#1A2129"),
  ice: look("#A8DDF2", "#7BBFE0", "#2A78AC", "#8ED0EE", "#FFFFFF", "#DDF4FF", "#FFD34D", "#3F2B00", "#0E3F61"),
  canyon: look("#4C9AC6", "#B5532E", "#8C3F20", "#D9824E", "#FFF9EE", "#FFDFC0", "#FFD23F", "#4A2700", "#3F1808"),
  neon: look("#1B0A44", "#0B0424", "#33156E", "#7A3FD6", "#FFFFFF", "#D3BCFF", "#3DF0E0", "#00302E", "#070218"),
  seachart: look("#175074", "#0B2F4A", "#1E6590", "#4C9AC6", "#F4FCFF", "#B4DAEE", "#FFC04D", "#3B2302", "#051D30"),
  ember: look("#4A1A16", "#1E0A0A", "#6A2A20", "#A8503A", "#FFF4E8", "#F0C4AC", "#FFB03A", "#3E1A00", "#120404"),
};
const shelf: Record<Category, string> = { arcade: "neon", match: "candy", sort: "workshop", brain: "study", words: "paper", cards: "felt", casino: "velvet" };
const own: Record<string, string> = {};
const put = (world: string, ids: string) => ids.split(" ").forEach((i) => (own[i] = world));
put("study", "chess checkers dominoes crowns pairs sudoku liars");
put("library", "mahjong reversi five mill backgammon nine mancala fifteen guessit outsider");
put("paper", "dots picture sums sketch groups guess steps wheel search");
put("felt", "dice hearts eights klondike freecell spider pyramid peaks fairway blackjack countdrill darts pool");
put("velvet", "holdem baccarat roulette threecard videopoker");
put("cave", "gems golf cart drop odd echo claw crates breaker codebreak flutter mine plunge ridge");
put("reef", "bubbles serpent marbles rescue");
put("space", "starfall drift lander shield swing gate gulp clash spike crater");
put("meadow", "balloon archery crossing bastion race ladders skyhop hive queen spot");
put("dusk", "bridge hoops slash swarm trio");
put("candy", "blocks merge pixels hexes snap");
put("garden", "keep isles hole untangle shop paths");
put("workshop", "pipes slide pour binary flip mines slice bounce crew arrows puck");
put("city", "bus cars skyline");
put("ice", "glide"); put("canyon", "rally"); put("neon", "trails beat tower gemtap pinball volley duel claim bowl"); put("seachart", "fleet"); put("ember", "four");
export const worldOf = (g: { id: string; category: Category }) => own[g.id] ?? shelf[g.category];
/** The world a game is shown in, or null when the player likes the plain page. */
export const worldNow = (g: { id: string; category: Category }) => (arcade.value.plain ? null : worldOf(g));
/** Lettering and button material of each world: [font, material, size of the lettering next to Figtree]. */
export const styles: Record<string, [font: string, kind: string, size: number]> = {
  study: ["slab", "wood", 0.86], library: ["serif", "brass", 1.04], paper: ["hand", "paper", 1.14], felt: ["serif", "brass", 1.04], velvet: ["fat", "casino", 0.96], cave: ["stone", "stone", 1.08],
  reef: ["snig", "glass", 0.96], space: ["wide", "holo", 0.86], meadow: ["lilita", "gloss", 1.02], dusk: ["right", "glass", 0.98], candy: ["snig", "candy", 0.96], garden: ["gum", "gloss", 1.06],
  workshop: ["russo", "metal", 0.94], city: ["russo", "sign", 0.94], ice: ["right", "glass", 0.98], canyon: ["rye", "wood", 0.88], neon: ["wide", "neon", 0.86], seachart: ["ops", "metal", 0.92], ember: ["stone", "stone", 1.08],
};
// Games write "700 20px Figtree" on their canvases. While a game is open in a world, that becomes the world's lettering.
/** Fancy faces turn to blobs when small, so small words use a plainer one beside them. */
const plainer: Record<string, string> = { snig: "lilita", fat: "serif", rye: "slab" };
export const smallFace = (w: string) => `w-${plainer[styles[w][0]] ?? styles[w][0]}`;
let face = "", small = "", scale = 1, stuff = "plain";
/** The material of the open game's world, for boards drawn on a canvas. */
export const material = () => stuff;
/** True when a rendered scene is behind the game, which then need not paint its own sky. */
export const scenic = () => stuff !== "plain";
const font = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "font")!;
Object.defineProperty(CanvasRenderingContext2D.prototype, "font", { ...font, set(this: CanvasRenderingContext2D, v: string) {
  const px = face ? +(/([\d.]+)px/.exec(v)?.[1] ?? 20) * Math.abs(this.getTransform().a) : 0;
  font.set!.call(this, face && /^(700|800|bold)\b.*Figtree/.test(v) ? v.replace(/^\S+/, "400").replace(/([\d.]+)px/, (_, n) => `${n * scale}px`).replace("Figtree", `${px < 23 * Math.min(devicePixelRatio || 1, 2.5) ? small : face}, Figtree`) : v);
} });
/** Switches the lettering drawn on canvases; resolves when the font is ready. */
export async function letter(world: string | null) { stuff = world ? styles[world][1] : "plain"; face = world ? `w-${styles[world][0]}` : ""; small = world ? smallFace(world) : ""; scale = world ? styles[world][2] : 1; if (face) await Promise.all([face, small].map((f) => document.fonts.load(`400 20px ${f}`))).catch(() => {}); }
/** Card tables bought in the store replace the green felt. */
export const tableNow = () => { const t = arcade.value.wear?.table; return t && arcade.value.owned?.includes(`table:${t}`) ? t : ""; };
export const worldPicture = (w: string) => `./worlds/${w === "felt" && tableNow() ? `table_${tableNow()}` : w}.webp`;
/** The page variables that colour the buttons and sheets. */
export const varsOf = (s: Scheme) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== "light").map(([k, v]) => [`--${k}`, v])) as Record<string, string>;
