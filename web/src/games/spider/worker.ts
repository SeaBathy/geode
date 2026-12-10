// Looks for a way to win, or proof that there is none, off the main thread.
import type { Move, State } from "./rules";
import { solve, stuck } from "./solve";

export interface Ask { faces: number[]; now: State; plan: boolean }
export interface Told { plan: Move[] | null; lost: boolean }
onmessage = (e: MessageEvent<Ask>) => {
  const { faces, now, plan } = e.data, lost = stuck(faces, now);
  let found: Move[] | null = null;
  if (plan && !lost) { const stop = Date.now() + 2500; for (const width of [8, 30, 120]) { found = solve(faces, now, width, stop - Date.now()); if (found || Date.now() > stop) break; } }
  postMessage({ plan: found, lost } satisfies Told);
};
