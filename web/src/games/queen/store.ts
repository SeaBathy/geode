// What Queen Match keeps between levels on this device: stars earned and spent on the palace, the boosters in hand,
// the win streak and the chest. Nothing here costs money and nothing runs out by waiting.
export type InLevel = "hammer" | "arrow" | "cannon" | "shuffle";
export type Before = "rocket" | "bomb" | "orb";
export type Kit = InLevel | Before;
export const IN_LEVEL: InLevel[] = ["hammer", "arrow", "cannon", "shuffle"], BEFORE: Before[] = ["rocket", "bomb", "orb"];
export const NAMES: Record<Kit, string> = { hammer: "Mallet", arrow: "Row sweep", cannon: "Column sweep", shuffle: "Shuffle", rocket: "Lance", bomb: "Firework box", orb: "Mirror orb" };
/** What each costs in gems when there are none left. */
export const PRICE: Record<Kit, number> = { hammer: 40, arrow: 40, cannon: 40, shuffle: 30, rocket: 30, bomb: 40, orb: 60 };
export const ROOMS = 5, PARTS = 8;
/** A chest opens after this many new levels. */
export const CHEST = 5;

export interface Store {
  /** Highest level cleared; each pays one star. */
  best: number;
  /** Palace parts restored so far, over all rounds: room = done / 8 % 5. */
  done: number;
  kit: Record<Kit, number>;
  chests: number;
  /** Levels won in a row. */
  streak: number;
  /** Blockers already explained. */
  met: string[];
}
const KEY = "geode.queen", ALL = [...IN_LEVEL, ...BEFORE];
const fresh = (): Store => ({ best: 0, done: 0, kit: { hammer: 2, arrow: 1, cannon: 1, shuffle: 2, rocket: 2, bomb: 2, orb: 1 }, chests: 0, streak: 0, met: [] });
const count = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

export function load(): Store {
  const s = fresh();
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v === "object") {
      if (count(v.best)) s.best = v.best;
      if (count(v.done)) s.done = v.done;
      if (count(v.chests)) s.chests = v.chests;
      if (count(v.streak)) s.streak = v.streak;
      if (Array.isArray(v.met)) s.met = v.met.filter((x: unknown) => typeof x === "string").slice(0, 40);
      for (const k of ALL) if (count(v.kit?.[k])) s.kit[k] = Math.min(99, v.kit[k]);
    }
  } catch { /* private window or damaged data: start fresh */ }
  return s;
}
export function save(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or private: play on */ } }
/** Stars earned and not yet spent. */
export const stars = (s: Store) => Math.max(0, s.best - s.done);
/** Where the palace stands: which room, how many of its parts are done, and which time round. */
export const palaceNow = (s: Store) => ({ room: Math.floor(s.done / PARTS) % ROOMS, part: s.done % PARTS, round: Math.floor(s.done / (PARTS * ROOMS)) });
/** Two boosters for the k-th chest: the same on every try, and every kind comes round. */
export function chest(k: number): Kit[] { const n = ALL.length; return [ALL[(k * 3) % n], ALL[(k * 3 + 1 + (k % 3)) % n]]; }
/** Starters a streak gives for nothing. */
export const streakGift = (n: number): Before[] => BEFORE.slice(0, Math.min(3, n));
