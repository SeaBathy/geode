// What Gem Manor keeps between levels on this device: the boosters in hand and the manor pieces restored.
// Stars are earned one per new level cleared and spent one per manor piece.
export type Kit = "hammer" | "arrow" | "cannon" | "shuffle" | "rocket" | "bomb" | "orb";
export const IN_LEVEL: Kit[] = ["hammer", "arrow", "cannon", "shuffle"], BEFORE: Kit[] = ["rocket", "bomb", "orb"];
export interface Store { best: number; manor: number; built: number[]; kit: Record<Kit, number>; chests: number; /** Levels won in a row. */ streak: number; /** This week's gem hunt: which week, gems found, rewards taken. */ hunt: { week: number; n: number; got: number } }

const KEY = "geode.manor";
const start = (): Store => ({ best: 0, manor: 0, built: [], kit: { hammer: 2, arrow: 2, cannon: 2, shuffle: 2, rocket: 2, bomb: 2, orb: 1 }, chests: 0, streak: 0, hunt: { week: 0, n: 0, got: 0 } });

export function load(): Store {
  const s = start();
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v === "object") {
      if (Number.isInteger(v.best) && v.best >= 0) s.best = v.best;
      if (Number.isInteger(v.manor) && v.manor >= 0) s.manor = v.manor;
      if (Array.isArray(v.built)) s.built = [...new Set<number>(v.built.filter((k: any) => Number.isInteger(k) && k >= 0 && k < 24))];
      if (Number.isInteger(v.chests) && v.chests >= 0) s.chests = v.chests;
      if (Number.isInteger(v.streak) && v.streak >= 0) s.streak = v.streak;
      if (v.hunt && Number.isInteger(v.hunt.week) && Number.isInteger(v.hunt.n) && Number.isInteger(v.hunt.got)) s.hunt = { week: v.hunt.week, n: Math.max(0, v.hunt.n), got: Math.max(0, v.hunt.got) };
      for (const k of Object.keys(s.kit) as Kit[]) if (Number.isInteger(v.kit?.[k]) && v.kit[k] >= 0) s.kit[k] = Math.min(99, v.kit[k]);
    }
  } catch { /* private window or bad data: start fresh */ }
  return s;
}
export function save(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or private: play on */ } }
/** Stars earned and not yet spent. */
export const stars = (s: Store) => Math.max(0, s.best - s.manor * 24 - s.built.length);

/** What the shop sells, for gems. "lives" fills all five hearts. */
export const SHOP: [what: Kit | "lives", price: number, name: string][] = [["hammer", 40, "Hammer"], ["arrow", 40, "Row arrow"], ["cannon", 40, "Column arrow"], ["shuffle", 30, "Shuffle"], ["rocket", 30, "Rocket"], ["bomb", 40, "Bomb"], ["orb", 60, "Rainbow orb"], ["lives", 60, "Full lives"]];
/** The weekly gem hunt: gems of the week's colour to find, and what each step brings. */
export const HUNT: [need: number, gifts: Kit[], gems: number][] = [[60, ["hammer", "rocket"], 10], [150, ["bomb", "arrow", "cannon"], 20], [300, ["orb", "orb", "shuffle"], 40]];
