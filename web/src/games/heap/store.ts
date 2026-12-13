// What Trinket Heap keeps between levels on this device: stars, chests, Freeze charges and the town.
export interface Store {
  best: number; stars: number; earned: number; chests: number; freeze: number; /** Place and its level, 1 to 3, in the order built. */ town: [number, number][];
  /** Extra time (30 s each) and magnets to start a level with. */ time: number; magnet: number;
  /** Quick wins in a row (two stars or more). */ streak: number; /** This week's collection: which week, things found, rewards taken. */ hunt: { week: number; n: number; got: number };
}

const KEY = "geode.heap";
export const BUILD = 2, UPGRADE = 3, TOP = 3, CHEST = 10;

export function load(places: number): Store {
  const s: Store = { best: 0, stars: 0, earned: 0, chests: 0, freeze: 2, town: [], time: 2, magnet: 1, streak: 0, hunt: { week: 0, n: 0, got: 0 } };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v === "object") {
      if (v.hunt && Number.isInteger(v.hunt.week) && Number.isInteger(v.hunt.n) && Number.isInteger(v.hunt.got)) s.hunt = { week: v.hunt.week, n: Math.max(0, v.hunt.n), got: Math.max(0, v.hunt.got) };
      for (const k of ["best", "stars", "earned", "chests", "freeze", "time", "magnet", "streak"] as const) if (Number.isInteger(v[k]) && v[k] >= 0) s[k] = v[k];
      if (Array.isArray(v.town)) { const seen = new Set<number>(); for (const t of v.town) if (Array.isArray(t) && Number.isInteger(t[0]) && t[0] >= 0 && t[0] < places && !seen.has(t[0]) && Number.isInteger(t[1])) { seen.add(t[0]); s.town.push([t[0], Math.max(1, Math.min(TOP, t[1]))]); } }
    }
  } catch { /* private window or bad data: start fresh */ }
  return s;
}
export function save(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or private: play on */ } }

/** What the shop sells, for gems. */
export const SHOP: [what: "freeze" | "time" | "magnet" | "lives", price: number, name: string, about: string][] = [["freeze", 40, "Freeze", "Stops the clock for ten seconds"], ["time", 30, "Extra time", "Start a level with 30 more seconds"], ["magnet", 40, "Magnet", "Start a level with one set already in"], ["lives", 60, "Full lives", "All five hearts back"]];
/** The weekly collection: things of the week's kind to clear, and what each step brings. */
export const HUNT: [need: number, gifts: ("freeze" | "time" | "magnet")[], gems: number][] = [[15, ["freeze"], 10], [30, ["time", "magnet"], 20], [45, ["freeze", "time", "magnet"], 40]];
