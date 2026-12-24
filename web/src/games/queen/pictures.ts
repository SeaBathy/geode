// Queen Match's pictures: their names, drawn sizes, and a small loader. A picture that is missing or not here yet gives null,
// so the game can draw a simple shape instead. The art itself is made by art/queen*.py.

const PIECE = [256, 256] as const, SMALL = [192, 192] as const, QUEEN = [700, 800] as const, ROOM = [900, 1200] as const, BACK = [900, 1600] as const;

/** Width and height each picture is made at. Real files keep these proportions; `sizeOf` tells the true size once loaded. */
export const PICTURES = {
  // the six pieces, by colour number: rose, teacup, pear, bell, butterfly, seashell
  p0: PIECE, p1: PIECE, p2: PIECE, p3: PIECE, p4: PIECE, p5: PIECE,
  // specials: the lance points right (turn it a quarter for a column)
  lance: PIECE, box: PIECE, dove: PIECE, orb: PIECE,
  // blockers and things to collect; `ribbon` lies over a piece and is see-through in the middle
  hat1: SMALL, hat2: SMALL, hat3: SMALL, vase2: SMALL, vase1: SMALL, clam_open: SMALL, clam_shut: SMALL, pearl: SMALL, vine: SMALL, ribbon: SMALL, trolley: SMALL,
  // boosters
  b_hammer: PIECE, b_row: PIECE, b_col: PIECE, b_shuffle: PIECE,
  // Queen Marigold
  mari_happy: QUEEN, mari_talk: QUEEN, mari_cheer: QUEEN, mari_worried: QUEEN, mari_full: [700, 1100],
  // palace rooms, ruined (_0) and restored (_1): gate, fountain court, tea room, ballroom, lighthouse terrace
  room0_0: ROOM, room0_1: ROOM, room1_0: ROOM, room1_1: ROOM, room2_0: ROOM, room2_1: ROOM, room3_0: ROOM, room3_1: ROOM, room4_0: ROOM, room4_1: ROOM,
  // around the board
  frame: [384, 384], cell_a: [128, 128], cell_b: [128, 128], goalbar: [720, 208], moves: [288, 288], btn: [420, 168], btn_gold: [420, 168], ribbon_win: [900, 300],
  chest_shut: [512, 512], chest_open: [512, 512], star: [256, 256], star_empty: [256, 256], tide: [512, 224], logo: [1000, 680],
  backdrop0: BACK, backdrop1: BACK, backdrop2: BACK, backdrop3: BACK, backdrop4: BACK,
  // effects
  fx_flash: [256, 256], fx_ring: [256, 256], fx_spark: [128, 128], fx_petal: [96, 96], fx_shard: [96, 96], fx_smoke: [256, 256], fx_beam: [512, 96], fx_drop: [96, 128],
} as const satisfies Record<string, readonly [number, number]>;

export type Picture = keyof typeof PICTURES;
export type Mood = "happy" | "talk" | "cheer" | "worried";

/** Pictures the board itself needs, worth fetching before a level starts. */
export const BOARD: Picture[] = ["p0", "p1", "p2", "p3", "p4", "p5", "lance", "box", "dove", "orb", "frame", "cell_a", "cell_b", "goalbar", "moves"];
export const pieceOf = (colour: number): Picture => (["p0", "p1", "p2", "p3", "p4", "p5"] as const)[colour] ?? "p0";
export const queenOf = (mood: Mood): Picture => `mari_${mood}`;
export const roomOf = (k: number, restored: boolean): Picture => `room${k}_${restored ? 1 : 0}` as Picture;
export const urlOf = (name: Picture) => `./queen/${name}.webp`;

type Slot = { img: HTMLImageElement; ok: boolean; done: Promise<HTMLImageElement | null> };
const slots = new Map<Picture, Slot>();
const watchers = new Set<(name: Picture) => void>();

function slot(name: Picture): Slot {
  let s = slots.get(name);
  if (!s) {
    const img = new Image(), t: Slot = { img, ok: false, done: Promise.resolve(null) };
    img.decoding = "async";
    t.done = new Promise((yes) => {
      // Unpacked before it is first drawn, so that no frame has to wait for it.
      img.onload = () => { void img.decode().catch(() => {}).then(() => { t.ok = img.naturalWidth > 0; yes(t.ok ? img : null); if (t.ok) watchers.forEach((f) => f(name)); }); };
      img.onerror = () => yes(null);
    });
    img.src = urlOf(name); slots.set(name, t); s = t;
  }
  return s;
}

/** The picture, or null while it is loading or if it does not exist. The first call starts the load. */
export function pic(name: Picture): HTMLImageElement | null { const s = slot(name); return s.ok ? s.img : null; }
/** Loads pictures ahead of time. Never rejects; missing ones come back as null. */
export const load = (names: readonly Picture[]) => Promise.all(names.map((n) => slot(n).done));
/** Calls `f` each time a picture arrives, so a still screen can redraw. Returns a function that stops it. */
export function onPicture(f: (name: Picture) => void) { watchers.add(f); return () => { watchers.delete(f); }; }
/** Lets go of big pictures (rooms, backdrops) that are no longer on screen. */
export function drop(names: readonly Picture[]) { for (const n of names) slots.delete(n); }
export function sizeOf(name: Picture): readonly [number, number] { const i = pic(name); return i ? [i.naturalWidth, i.naturalHeight] : PICTURES[name]; }

/** One of a room's eight repair jobs: outlines in 0-1 picture coordinates, drawn from the restored picture. */
export type Mask = { name: string; polys: [number, number][][] };
const masks = new Map<number, Promise<Mask[] | null>>();
type RawMask = { name?: string; polys?: [number, number][][]; poly?: [number, number][] } | [number, number][] | [number, number][][];

/** The eight masks of room k, or null if the file is missing. Reads the ROOMS file, `{ name, parts: [{ name, poly }] }`, or a plain list. */
export function roomMasks(k: number): Promise<Mask[] | null> {
  let p = masks.get(k);
  if (!p) {
    p = fetch(`./queen/room${k}.json`).then((r) => (r.ok ? r.json() : null)).then((j: unknown) => {
      const o = j as { parts?: RawMask[] } | RawMask[] | null, list = Array.isArray(o) ? o : o?.parts;
      return list ? list.map((m, i) => tidy(m, i)) : null;
    }).catch(() => null);
    masks.set(k, p);
  }
  return p;
}
function tidy(m: RawMask, i: number): Mask {
  if (!Array.isArray(m)) return { name: m.name ?? `part ${i + 1}`, polys: m.polys ?? (m.poly ? [m.poly] : []) };
  const flat = typeof m[0]?.[0] === "number";
  return { name: `part ${i + 1}`, polys: flat ? [m as [number, number][]] : (m as [number, number][][]) };
}
