// Solving can take a while on a slow phone, so it happens off the main thread.
import { type Move, solve, type State } from "./rules";

/** plan: find a way to win. Otherwise only check whether the game is lost for certain. */
export interface Ask { first: State; moves: Move[]; now: State; draw: number; plan: boolean }
export interface Told { plan: Move[] | null; lost: boolean }
let known: Move[] | null = null;
onmessage = (e: MessageEvent<Ask>) => {
  const { first, moves, now, draw, plan } = e.data;
  let found: Move[] | null = null;
  if (plan) {
    known ??= solve(first, draw).moves;
    if (known.length > moves.length && moves.every((m, i) => `${m}` === `${known![i]}`)) found = known.slice(moves.length);
    else { const r = solve(now, draw); if (r.result === "won") found = r.moves; }
  }
  postMessage({ plan: found, lost: !found && solve(now, draw, [4000], true).result === "lost" } satisfies Told);
};
