// Progress for every arcade game, today's three, and the list of games found in src/games.
import { signal } from "@preact/signals";
import { mahjong } from "./mahjong";
import type { Goals, Rock } from "./goals";
import type { Meta, Piece, Start } from "./types";

const metas = import.meta.glob<{ meta: Meta }>("../games/*/meta.ts", { eager: true });
const starts = import.meta.glob<{ start: Start }>("../games/*/game.ts");
export const list: Meta[] = Object.values(metas).map((m) => m.meta).sort((a, b) => a.title.localeCompare(b.title));
/** The games in src/games, plus mahjong. */
export const everything: Meta[] = [mahjong, ...list];
export const metaOf = (id: string) => list.find((m) => m.id === id);
const galleries = import.meta.glob<{ pieces: Piece[] }>("../games/*/gallery.ts");
export const galleryOf = (id: string) => { const f: (() => Promise<{ pieces: Piece[] }>) | undefined = galleries[`../games/${id}/gallery.ts`]; return f ? async () => (await f()).pieces : undefined; };
export const loadGame = async (id: string) => (await starts[`../games/${id}/game.ts`]()).start;

/** One ladder of levels or scores: a game, or one variant of it. */
export interface Run { level: number; best: number; wins: number; plays: number; /** Wins in a row, and how far the power button is charged. */ row?: number; charge?: number; /** One digit a level: its best stars. */ stars?: string; /** Medals won in an endless game, 0 to 4. */ medals?: number; state?: { key: string; data: unknown; /** A hint or an undo has been used. */ hint?: boolean; undo?: boolean; /** Second chances and limited buttons used so far. */ spent?: number; uses?: Record<string, number> }; /** What this puzzle has paid and shown so far. Starting it again does not wipe this; hints come back the next day. */ tally?: { key: string; given: number; hints: number; day: number; helped: boolean } }
export interface Arcade {
  runs: Record<string, Run>;
  /** Last variant picked for each game. */
  variant: Record<string, string>;
  /** Game ids cleared on a day, keyed by days since 1970. */
  days: Record<string, string[]>;
  favourites: string[]; recent: string[]; seen: string[];
  goals?: Goals; rock?: Rock;
  /** Hints used on the mahjong board of each kind. */
  boards?: Record<string, { day: number; n: number }>;
  /** Gems spent so far. The collection counts what was ever found, so spending never shrinks it. */
  spent?: number;
  /** Things bought in the shop and cave, and what is in use. */
  owned?: string[]; wear?: Record<string, string>;
  /** Tokens from the shop and from geodes: a free hint, or a free second chance, used before any gems. */
  tokens?: { hint: number; chance: number };
  /** The cave's harvest: when it was last collected, in days since 1970. */
  harvest?: number;
  /** Hides quests, geodes and streaks. */
  quiet?: boolean;
  /** Shows games on the plain page instead of in their own scenery. */
  plain?: boolean;
  /** The daily gift: the last day it was opened, and how many days in a row. */
  gift?: { day: number; row: number };
  /** Player levels whose reward has been taken. */
  claimed?: number;
}
const blank = (): Arcade => ({ runs: {}, variant: {}, days: {}, favourites: [], recent: [], seen: [] });
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const count = (v: unknown, least = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.max(least, Math.floor(v)) : least);
/** Accepts anything and keeps what makes sense, so a damaged or hand-edited file cannot break the app. */
export function clean(v: any): Arcade {
  const a = blank();
  if (!v || typeof v !== "object") return a;
  for (const [k, r] of Object.entries<any>(v.runs ?? {})) if (r && typeof r === "object") a.runs[k] = { level: count(r.level, 1), best: count(r.best), wins: count(r.wins), plays: count(r.plays), row: count(r.row), medals: Math.min(4, count(r.medals)), charge: count(r.charge), stars: typeof r.stars === "string" ? r.stars.replace(/[^0-3]/g, "1") : "", ...(r.state && typeof r.state.key === "string" ? { state: r.state } : {}), ...(r.tally && typeof r.tally.key === "string" ? { tally: { key: r.tally.key, given: count(r.tally.given), hints: count(r.tally.hints), day: count(r.tally.day), helped: r.tally.helped === true } } : {}) };
  for (const [k, x] of Object.entries(v.variant ?? {})) if (typeof x === "string") a.variant[k] = x;
  for (const [k, x] of Object.entries(v.days ?? {})) a.days[k] = strings(x);
  const g = v.goals, r = v.rock;
  if (g && Array.isArray(g.list) && g.list.every((x: any) => x && typeof x.id === "string")) a.goals = { day: count(g.day), swaps: count(g.swaps), opened: strings(g.opened), list: g.list.slice(0, 3).map((x: any) => ({ id: x.id, have: count(x.have) })) };
  if (r && typeof r === "object") a.rock = { fill: count(r.fill) % 5, ready: Math.min(3, count(r.ready)), cracked: count(r.cracked) };
  for (const [k, x] of Object.entries<any>(v.boards ?? {})) if (x && typeof x === "object") (a.boards ??= {})[k] = { day: count(x.day), n: count(x.n) };
  a.tokens = { hint: Math.min(999, count(v.tokens?.hint)), chance: Math.min(999, count(v.tokens?.chance)) }; if (typeof v.harvest === "number" && Number.isFinite(v.harvest)) a.harvest = Math.floor(v.harvest); a.quiet = v.quiet === true; a.plain = v.plain === true; a.claimed = count(v.claimed); if (v.gift && typeof v.gift === "object") a.gift = { day: count(v.gift.day), row: count(v.gift.row) }; a.spent = count(v.spent); a.owned = strings(v.owned); a.wear = {};
  for (const [k, x] of Object.entries(v.wear ?? {})) if (typeof x === "string") a.wear[k] = x;
  a.favourites = strings(v.favourites); a.recent = strings(v.recent); a.seen = strings(v.seen);
  return a;
}
const KEY = "geode.arcade";
function load() { try { return clean(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch { return blank(); } }
export const arcade = signal(load());
let timer = 0;
const flush = () => { clearTimeout(timer); timer = 0; try { localStorage.setItem(KEY, JSON.stringify(arcade.value)); } catch { /* full or private: play on */ } };
export function update(a: Partial<Arcade>, now = false) { arcade.value = { ...arcade.value, ...a }; if (now) flush(); else timer ||= window.setTimeout(flush, 250); }
addEventListener("pagehide", () => timer && flush());
document.addEventListener("visibilitychange", () => document.hidden && timer && flush());
addEventListener("storage", (e) => { if (e.key === KEY && !location.hash.startsWith("#play-")) arcade.value = load(); });
export const replace = (v: unknown) => update(v ? clean(v) : blank(), true);

export const runKey = (id: string, variant: string) => (variant ? `${id}:${variant}` : id);
export const runOf = (key: string): Run => arcade.value.runs[key] ?? { level: 1, best: 0, wins: 0, plays: 0 };
export const modeOf = (m: Meta, variant: string) => m.variants?.find((v) => v.id === variant)?.mode ?? m.mode;
/** Stars for each cleared level. Levels cleared before stars were kept count as one. */
export const starsOf = (key: string) => { const r = runOf(key); return Array.from({ length: r.level - 1 }, (_, i) => Math.max(1, +(r.stars?.[i] ?? 1))); };
/** Keeps the better result. True if it is one. */
export function setStars(key: string, level: number, n: number) {
  const s = (runOf(key).stars ?? "").padEnd(level, "0"), was = +s[level - 1];
  if (n > was) setRun(key, { stars: s.slice(0, level - 1) + n + s.slice(level) });
  return n > was;
}
export const setRun = (key: string, r: Partial<Run>, now = false) => update({ runs: { ...arcade.value.runs, [key]: { ...runOf(key), ...r } } }, now);
export const variantOf = (m: Meta) => { const v = arcade.value.variant[m.id]; return m.variants?.some((x) => x.id === v) ? v : (m.variants?.[0].id ?? ""); };
export const touch = (id: string) => update({ recent: [id, ...arcade.value.recent.filter((x) => x !== id)].slice(0, 6) });
export const favourite = (id: string) => { const f = arcade.value.favourites; update({ favourites: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] }); };

/** SplitMix32. The same seed gives the same puzzle everywhere. */
export function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
}

/** Three games a day from three different shelves, the same for everyone. Only games with levels can be cleared. */
export function todays(day: number): Meta[] {
  const r = seeded(`today ${day}`), pool = everything.filter((m) => m.mode === "levels").map((m) => ({ m, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.m), out: Meta[] = [];
  for (const m of pool) if (out.length < 3 && !out.some((o) => o.category === m.category)) out.push(m);
  for (const m of pool) if (out.length < 3 && !out.includes(m)) out.push(m);
  return out;
}
export const doneOn = (day: number) => arcade.value.days[day] ?? [];
export const markDone = (day: number, id: string) => { const d = doneOn(day); if (!d.includes(id)) update({ days: { ...arcade.value.days, [day]: [...d, id] } }, true); };
