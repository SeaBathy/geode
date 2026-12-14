// Reasons to play one more: geodes to crack and three small goals a day. All of it is earned by playing well,
// none of it can be bought, lost or missed for good, and one switch in Settings hides it.
import { arcade, everything, seeded, update } from "./arcade";
import type { Category } from "./types";

export type Event =
  | { type: "win"; id: string; category: Category; clean: boolean }
  | { type: "chain"; n: number }
  | { type: "gems"; n: number }
  | { type: "open"; id: string; fresh: boolean };

interface Quest { id: string; text: string; need: number; /** How far an event moves it, or "best" to keep the highest. */ count(e: Event, today: string[]): number; best?: boolean }
const cat = (id: string, c: Category, text: string): Quest => ({ id, text, need: 1, count: (e) => +(e.type === "win" && e.category === c) });
const pool: Quest[] = [
  { id: "win2", text: "Win 2 games", need: 2, count: (e) => +(e.type === "win") },
  { id: "win4", text: "Win 4 games", need: 4, count: (e) => +(e.type === "win") },
  { id: "clean1", text: "Win a game without a hint", need: 1, count: (e) => +(e.type === "win" && e.clean) },
  { id: "clean3", text: "Win 3 games without a hint", need: 3, count: (e) => +(e.type === "win" && e.clean) },
  { id: "chain5", text: "Make a chain of 5 in any game", need: 5, best: true, count: (e) => (e.type === "chain" ? e.n : 0) },
  { id: "chain8", text: "Make a chain of 8 in any game", need: 8, best: true, count: (e) => (e.type === "chain" ? e.n : 0) },
  { id: "gems30", text: "Collect 30 gems", need: 30, count: (e) => (e.type === "gems" ? e.n : 0) },
  { id: "gems60", text: "Collect 60 gems", need: 60, count: (e) => (e.type === "gems" ? e.n : 0) },
  { id: "three", text: "Play 3 different games", need: 3, best: true, count: (e, today) => (e.type === "open" ? today.length : 0) },
  { id: "new", text: "Try a game you haven't played", need: 1, count: (e) => +(e.type === "open" && e.fresh) },
  cat("words", "words", "Win a word game"), cat("cards", "cards", "Win a card game"), cat("casino", "casino", "Finish a casino round ahead"), cat("brain", "brain", "Win a brain teaser"), cat("sort", "sort", "Win a sort or escape game"), cat("match", "match", "Win a match or merge game"), cat("arcade", "arcade", "Have a good run in an arcade game"),
];

export interface Goals { day: number; list: { id: string; have: number }[]; swaps: number; opened: string[] }
export interface Rock { fill: number; ready: number; cracked: number }
export const FILL = 5, HOLD = 3;

const usable = (q: Quest) => q.id !== "new" || everything.some((g) => g.id !== "mahjong" && !arcade.value.seen.includes(g.id));
const order = (day: number) => { const r = seeded(`quests ${day}`); return pool.filter(usable).map((q) => ({ q, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.q); };
/** Today's goals. A new day brings three new ones; nothing is said about yesterday's. */
export function goals(day: number): Goals {
  const g = arcade.value.goals;
  return g && g.day === day && g.list.every((x) => pool.some((q) => q.id === x.id)) ? g : { day, list: order(day).slice(0, 3).map((q) => ({ id: q.id, have: 0 })), swaps: 0, opened: [] };
}
export const questOf = (id: string) => pool.find((q) => q.id === id)!;
export const reached = (x: { id: string; have: number }) => x.have >= questOf(x.id).need;
/** Swaps a goal for another, as often as you like. */
export function swap(day: number, i: number) {
  const g = goals(day), all = order(day), free = all.filter((q) => !g.list.some((x) => x.id === q.id));
  if (reached(g.list[i]) || !free.length) return;
  update({ goals: { ...g, swaps: g.swaps + 1, list: g.list.map((x, k) => (k === i ? { id: free[g.swaps % free.length].id, have: 0 } : x)) } });
}

/** Everyone starts with one to crack. */
export const rock = (): Rock => arcade.value.rock ?? { fill: 0, ready: 1, cracked: 0 };
/** A geode fills with wins (one step each) and finished quests (two). At most three wait to be cracked; past that the
 *  next one stays full until there is room. */
function fill(n: number) { const r = rock(); if (r.ready >= HOLD) { update({ rock: { ...r, fill: FILL - 1 } }, true); return; } const all = r.fill + n, more = Math.floor(all / FILL), ready = Math.min(HOLD, r.ready + more); update({ rock: { ...r, fill: ready >= HOLD ? Math.min(FILL - 1, all) : all % FILL, ready } }, true); }

/** Returns the goals finished by this event, so they can be announced. */
export function track(day: number, e: Event): string[] {
  const g = goals(day), opened = e.type === "open" && !g.opened.includes(e.id) ? [...g.opened, e.id] : g.opened, done: string[] = [];
  const list = g.list.map((x) => {
    const q = questOf(x.id);
    if (reached(x)) return x;
    const n = q.count(e, opened), have = Math.min(q.need, q.best ? Math.max(x.have, n) : x.have + n);
    if (have >= q.need) done.push(q.text);
    return have === x.have ? x : { ...x, have };
  });
  if (opened !== g.opened || list.some((x, i) => x !== g.list[i]) || arcade.value.goals !== g) update({ goals: { ...g, opened, list } });
  const steps = (e.type === "win" ? 1 : 0) + done.length * 2;
  if (steps) fill(steps);
  return done;
}

export type Tier = "common" | "rare" | "epic";
export interface Haul { tier: Tier; gems: number[]; hint: number; chance: number; gift: string | null }
export const TIER_GLOW: Record<Tier, string> = { common: "#BFE9FF", rare: "#D8A8FF", epic: "#FFD86B" };
/** What is inside. Most geodes are common; one in four is rare and one in twenty epic, and every fifth is at least rare.
 *  Rare ones add tokens; epic ones also hold something from the shop you don't have yet. */
export function crack(unowned: () => string[], give: (k: string) => void): Haul | null {
  const r = rock();
  if (!r.ready) return null;
  const pick = seeded(`rock ${r.cracked} ${arcade.value.recent.join()} ${Date.now() >> 16}`), roll = pick();
  const tier: Tier = roll < 0.05 ? "epic" : roll < 0.3 || r.cracked % 5 === 4 ? "rare" : "common";
  const gems = Array<number>(8).fill(0), kinds = [0, 1, 2, 3, 4, 5, 6].map((k) => ({ k, v: pick() })).sort((a, b) => a.v - b.v).slice(0, tier === "common" ? 3 : tier === "rare" ? 5 : 7);
  for (const { k } of kinds) gems[k] = (tier === "common" ? 3 : tier === "rare" ? 6 : 10) + Math.floor(pick() * 5);
  gems[7] = tier === "common" ? 1 + Math.floor(pick() * 2) : tier === "rare" ? 4 : 12;
  const hint = tier === "common" ? (pick() < 0.3 ? 1 : 0) : tier === "rare" ? 2 : 4, chance = tier === "epic" ? 2 : tier === "rare" && pick() < 0.5 ? 1 : 0;
  let gift: string | null = null; if (tier === "epic") { const left = unowned(); if (left.length) { gift = left[Math.floor(pick() * left.length)]; give(gift); } }
  const t = arcade.value.tokens ?? { hint: 0, chance: 0 };
  update({ rock: { ...r, ready: r.ready - 1, cracked: r.cracked + 1 }, tokens: { hint: t.hint + hint, chance: t.chance + chance } }, true);
  return { tier, gems, hint, chance, gift };
}
export const tokens = () => arcade.value.tokens ?? { hint: 0, chance: 0 };
/** Uses one token of a kind. False if there was none. */
export function useToken(kind: "hint" | "chance") { const t = tokens(); if (!t[kind]) return false; update({ tokens: { ...t, [kind]: t[kind] - 1 } }, true); return true; }
export function addTokens(kind: "hint" | "chance", n: number) { const t = tokens(); update({ tokens: { ...t, [kind]: t[kind] + n } }, true); }
