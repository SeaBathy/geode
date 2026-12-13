// What Trinket Heap keeps between levels on this device: stars, chests, Freeze charges and the town.
export interface Store { best: number; stars: number; earned: number; chests: number; freeze: number; /** Place and its level, 1 to 3, in the order built. */ town: [number, number][] }

const KEY = "geode.heap";
export const BUILD = 2, UPGRADE = 3, TOP = 3, CHEST = 10;

export function load(places: number): Store {
  const s: Store = { best: 0, stars: 0, earned: 0, chests: 0, freeze: 2, town: [] };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v === "object") {
      for (const k of ["best", "stars", "earned", "chests", "freeze"] as const) if (Number.isInteger(v[k]) && v[k] >= 0) s[k] = v[k];
      if (Array.isArray(v.town)) { const seen = new Set<number>(); for (const t of v.town) if (Array.isArray(t) && Number.isInteger(t[0]) && t[0] >= 0 && t[0] < places && !seen.has(t[0]) && Number.isInteger(t[1])) { seen.add(t[0]); s.town.push([t[0], Math.max(1, Math.min(TOP, t[1]))]); } }
    }
  } catch { /* private window or bad data: start fresh */ }
  return s;
}
export function save(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or private: play on */ } }
