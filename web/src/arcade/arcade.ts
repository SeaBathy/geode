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
export interface Run { level: number; best: number; wins: number; plays: number; /** Wins in a row, and how far the power button is charged. */ row?: number; charge?: number; /** One digit a level: its best stars. */ stars?: string; state?: { key: string; data: unknown; /** A hint or an undo has been used. */ hint?: boolean; undo?: boolean } }
export interface Arcade {
  runs: Record<string, Run>;
  /** Last variant picked for each game. */
  variant: Record<string, string>;
  /** Game ids cleared on a day, keyed by days since 1970. */
  days: Record<string, string[]>;
  favourites: string[]; recent: string[]; seen: string[];
  goals?: Goals; rock?: Rock;
  /** Hides quests, geodes and streaks. */
  quiet?: boolean;
}
const blank = (): Arcade => ({ runs: {}, variant: {}, days: {}, favourites: [], recent: [], seen: [] });
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const count = (v: unknown, least = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.max(least, Math.floor(v)) : least);
/** Accepts anything and keeps what makes sense, so a damaged or hand-edited file cannot break the app. */
export function clean(v: any): Arcade {
  const a = blank();
  if (!v || typeof v !== "object") return a;
  for (const [k, r] of Object.entries<any>(v.runs ?? {})) if (r && typeof r === "object") a.runs[k] = { level: count(r.level, 1), best: count(r.best), wins: count(r.wins), plays: count(r.plays), row: count(r.row), charge: count(r.charge), stars: typeof r.stars === "string" ? r.stars.replace(/[^0-3]/g, "1") : "", ...(r.state && typeof r.state.key === "string" ? { state: r.state } : {}) };
  for (const [k, x] of Object.entries(v.variant ?? {})) if (typeof x === "string") a.variant[k] = x;
  for (const [k, x] of Object.entries(v.days ?? {})) a.days[k] = strings(x);
  const g = v.goals, r = v.rock;
  if (g && Array.isArray(g.list) && g.list.every((x: any) => x && typeof x.id === "string")) a.goals = { day: count(g.day), swaps: count(g.swaps), opened: strings(g.opened), list: g.list.slice(0, 3).map((x: any) => ({ id: x.id, have: count(x.have) })) };
  if (r && typeof r === "object") a.rock = { fill: count(r.fill) % 3, ready: Math.min(99, count(r.ready)), cracked: count(r.cracked) };
  a.quiet = v.quiet === true;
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
