import { LEVELS } from "./data";
import { type Level, mirror } from "./sim";

/** Every level has a checked answer. After the last one they come round again the other way about, starting from the harder ones. */
export function levelOf(n: number, daily: boolean, random: () => number): Level {
  const all = LEVELS as Level[];
  if (daily) return pick(all[9 + Math.floor(random() * (all.length - 9))], random() < 0.5);
  if (n <= all.length) return all[n - 1];
  const from = 20, span = all.length - from, k = n - all.length - 1;
  return pick(all[from + (k % span)], Math.floor(k / span) % 2 === 0);
}
const pick = (l: Level, flip: boolean) => (flip ? mirror(l) : l);
