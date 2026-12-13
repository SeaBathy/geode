// Trinket Heap: the real heap in 3D where the phone can draw it, and the flat heap where it can't.
import type { Api, Handle } from "../../arcade/types";

function canDraw3d() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}
export async function start(api: Api): Promise<Handle> {
  if (canDraw3d()) {
    try { const deep = await import("./deep"); return deep.start(api); }
    catch (e) { console.warn("Trinket Heap: 3D failed, using the flat heap", e); api.host.replaceChildren(); }
  }
  return (await import("./flat")).start(api);
}
