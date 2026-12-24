// What Spot Three keeps between levels on this device: magnets, freezes and how far the player has come.
export interface Store { best: number; magnet: number; freeze: number; chests: number }
const KEY = "geode.spot";
export const PRICE = 40, CHEST = 5;
export function load(): Store {
  const s: Store = { best: 0, magnet: 3, freeze: 2, chests: 0 };
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (v && typeof v === "object") for (const k of ["best", "magnet", "freeze", "chests"] as const) if (Number.isInteger(v[k]) && v[k] >= 0) s[k] = v[k]; } catch { /* private window or bad data: start fresh */ }
  return s;
}
export function save(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or private: play on */ } }
