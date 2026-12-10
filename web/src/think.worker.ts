// Searching for a safe move can take seconds on a slow phone, so it happens off the main thread.
import { Core } from "./core";
export interface Ask { id: number; kind: "hint" | "deadEnd"; game: string }
export interface Answer { id: number; a: number; b: number; hopeless: boolean }
onmessage = (e: MessageEvent<Ask>) => {
  const { id, kind, game } = e.data, g = Core.gameFromJson(game), h = kind === "hint" ? g?.hint() : null;
  postMessage({ id, a: h?.a ?? -1, b: h?.b ?? -1, hopeless: kind === "hint" ? !!h?.hopeless : !!g?.deadEnd() } satisfies Answer);
};
