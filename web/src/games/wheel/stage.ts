// A sharp canvas that only draws while something moves. Shared by Word Wheel and Word Search.
import { frameNow } from "../../arcade/clock";
import type { Api } from "../../arcade/types";
import { ramps } from "../../art";

export type C = CanvasRenderingContext2D;
export interface Stage { c: C; canvas: HTMLCanvasElement; wake(): void; size(): void; at(e: PointerEvent): [number, number]; end(): void }

/** `draw` gets the seconds since the last frame and returns true while it wants another. */
export function stage(api: Api, label: string, draw: (c: C, dt: number) => boolean): Stage {
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", label); api.host.append(canvas);
  let frame = 0, last = 0;
  const step = (now: number) => { const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0; c.clearRect(0, 0, api.width, api.height); if (draw(c, dt) && !frame) frame = requestAnimationFrame(step); };
  return {
    c, canvas,
    wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } },
    size() { const d = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * d; canvas.height = api.height * d; c.setTransform(d, 0, 0, d, 0, 0); },
    at(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y]; },
    end() { cancelAnimationFrame(frame); canvas.remove(); },
  };
}

/** A capital letter or word, centred on its height as well as its width. */
export function write(c: C, text: string, x: number, y: number, px: number, colour: string) {
  c.font = `700 ${px}px Figtree, sans-serif`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = colour; c.fillText(text.toUpperCase(), x, y + px * 0.355);
}
/** Text colour that reads on a gem's base colour. */
export const inkOn = (gem: number) => ([0, 1, 2, 3].includes(gem) ? "#FFFFFF" : ramps[gem][0] === ramps[4][0] ? "#3A2203" : "#0C2A33");
export const outBack = (t: number) => { const k = t - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };
export const ease = (t: number) => 1 - (1 - t) ** 3;
