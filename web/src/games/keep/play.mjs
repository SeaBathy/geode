// Plays one level from start to end. Used by make.mjs and check.mjs.
import { bot } from "./bot.ts";
import * as R from "./rules.ts";

/** every: seconds between looks at the purse. blur: how badly it judges. early: calls the next wave when the field is nearly empty. dt: one step; the game itself takes 1/120. */
export function play(l, { every = 0.5, blur = 0, taste, early = false, dt = 1 / 30 } = {}) {
  const s = R.begin(l), b = bot(R, l, blur, Math.random, taste), ev = []; let next = 0, most = 0; while (b.act(s)); R.call(s, l, ev);
  while (!s.done && !s.lost && s.t < 600) { ev.length = 0; R.step(s, l, dt, ev); most = Math.max(most, s.foes.length); if (s.t >= next) { next = s.t + every; b.act(s); if (early && s.foes.length < 2 && !s.queue.length && s.wave < l.waves.length) R.call(s, l, ev); } }
  return { won: s.done, perfect: s.done && !s.leaked, lives: s.lives, t: s.t, s, most };
}
