// Things to come back for: a gift a day, a player level that grows with every gem found, and a deal in the store.
import * as m from "../model";
import { arcade, update } from "./arcade";
import { addTokens } from "./goals";
import { type Good, goods, key, owns } from "./goods";

/** Seven gifts, then round again. Missing a day starts the row over, never less than the first gift. */
export const GIFTS: { gems: number; hint?: number; chance?: number }[] = [{ gems: 15 }, { gems: 20 }, { gems: 20, hint: 1 }, { gems: 30 }, { gems: 30, hint: 2 }, { gems: 40 }, { gems: 60, hint: 2, chance: 1 }];
export function giftNow() { const g = arcade.value.gift, d = m.today(), taken = g?.day === d, row = !g ? 0 : taken ? g.row : g.day === d - 1 ? g.row + 1 : 0; return { taken, step: row % GIFTS.length, row }; }
export function takeGift() { const { taken, step, row } = giftNow(); if (taken) return null; const g = GIFTS[step]; m.addGems(step, g.gems); if (g.hint) addTokens("hint", g.hint); if (g.chance) addTokens("chance", g.chance); update({ gift: { day: m.today(), row } }, true); return g; }

/** Gems ever found set the level, so spending never lowers it. Each level asks for a little more than the last. */
export const found = () => Object.values(m.profile.value.gems as unknown as Record<string, number>).reduce((a, b) => a + b, 0);
const need = (level: number) => 30 * level + 5 * level * level;
export function levelNow() { let n = 1, rest = found(); while (rest >= need(n) && n < 999) { rest -= need(n); n++; } return { level: n, have: rest, need: need(n) }; }
export const levelPrize = (level: number) => ({ gems: Math.min(100, 10 + level * 2), hint: level % 3 === 0 ? 2 : 0, chance: level % 5 === 0 ? 1 : 0 });
/** Levels reached whose reward is still waiting. Someone who played before levels existed gets the latest five. */
export const waiting = () => { const { level } = levelNow(), from = arcade.value.claimed ?? Math.max(1, level - 5); return Math.max(0, level - Math.max(1, from)); };
export function takeLevel() { const { level } = levelNow(), n = waiting(); if (!n) return null; const at = level - n + 1, p = levelPrize(at); update({ claimed: at }, true); m.addGems(at % 7, p.gems); if (p.hint) addTokens("hint", p.hint); if (p.chance) addTokens("chance", p.chance); return { level: at, ...p }; }

/** One thing a day at a third off, never something already owned. */
export function deal(): { good: Good; cost: number } | null { const left = goods.filter((g) => !owns(key(g))); if (!left.length) return null; const good = left[(m.today() * 7) % left.length]; return { good, cost: Math.round((good.cost * 0.67) / 5) * 5 }; }
