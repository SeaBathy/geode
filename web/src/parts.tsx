// Small pieces shared by every page.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { drawCluster, drawGem, mix, schemeOf } from "./art";
import { backs, scenes, worn } from "./arcade/goods";
import type { ToolIcon } from "./arcade/types";
import { schemeOfWorld, worldNow, worlds } from "./arcade/worlds";
import * as m from "./model";

export const icons = {
  back: "M15 5L8 12L15 19", next: "M9 5L16 12L9 19", pause: "M8.5 5.5V18.5M15.5 5.5V18.5", check: "M5 12.5L10 17.5L19 7.5",
  settings: "M4 7H13M17 7H20M4 17H7M11 17H20M15 4.8A2.2 2.2 0 1 0 15 9.2A2.2 2.2 0 1 0 15 4.8M9 14.8A2.2 2.2 0 1 0 9 19.2A2.2 2.2 0 1 0 9 14.8",
  undo: "M8.5 5L4.5 9L8.5 13M4.5 9H14A5 5 0 0 1 14 19H9", hint: "M9 17.5H15M10 20.5H14M9 17.5C9 14.8 6.2 13.6 6.2 9.6A5.8 5.8 0 0 1 17.8 9.6C17.8 13.6 15 14.8 15 17.5",
  shuffle: "M4 7H7.5C12.5 7 11.5 17 16.5 17H20M17.5 14.2L20.3 17L17.5 19.8M4 17H7.5C9.3 17 10.3 15.8 11 14.3M13 9.7C13.7 8.2 14.7 7 16.5 7H20M17.5 4.2L20.3 7L17.5 9.8",
  calendar: "M5 6.5H19V19.5H5ZM5 10.5H19M8.8 4V7.5M15.2 4V7.5", boards: "M5 4.5H10V11H5ZM14 4.5H19V11H14ZM5 14H10V20.5H5ZM14 14H19V20.5H14Z",
  gem: "M7.5 5H16.5L20.5 10L12 20L3.5 10ZM3.5 10H20.5M9.5 10L12 20L14.5 10", records: "M5 20V13M12 20V5M19 20V9.5", star: "M12 4.5L14.3 9.4L19.6 10.1L15.7 13.8L16.7 19.1L12 16.5L7.3 19.1L8.3 13.8L4.4 10.1L9.7 9.4Z", help: "M9 9.2A3.1 3.1 0 1 1 13.6 12C12.4 12.8 12 13.4 12 14.8M12 18.6V18.7",
};
export const Icon = ({ i, d }: { i?: keyof typeof icons; d?: string }) => <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={d ?? icons[i!]} /></svg>;
export const IconButton = ({ i, label, act, off }: { i: keyof typeof icons; label: string; act: () => void; off?: boolean }) => <button class="iconbtn" aria-label={label} title={label} disabled={off} onClick={act}><Icon i={i} /></button>;

export const dpr = () => Math.min(window.devicePixelRatio || 1, 3);
/** A picture drawn in code, sharp on any screen. */
export function Drawn({ w, h, draw, deps }: { w: number; h: number; draw: (c: CanvasRenderingContext2D) => void; deps: unknown[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const e = ref.current!, d = dpr(); e.width = w * d; e.height = h * d; const c = e.getContext("2d")!; c.scale(d, d); draw(c); }, [w, h, ...deps]);
  return <canvas ref={ref} style={{ width: `${w}px`, height: `${h}px` }} aria-hidden="true" />;
}
export const Cover = ({ id, size }: { id: string; size?: number }) => <img class="cover3d" src={`./covers/${id}.webp`} width={size} height={size} alt="" loading="lazy" decoding="async" draggable={false} />;
export const Gem = ({ g, size }: { g: number; size: number }) => <Drawn w={size} h={size} deps={[g]} draw={(c) => drawGem(c, g, size / 2, size / 2, size * 0.46)} />;
export const night = matchMedia("(prefers-color-scheme: dark)");
/** The first choice in Settings is the crystal cave itself. */
const plainest = () => m.profile.value.settings.backdrop === "PINE";
/** The page's own colours: a background from the store, else the one from Settings; the first of those is the crystal cave. */
export const scheme = () => backs[worn("back")] ?? (plainest() ? worlds.cave : schemeOf(m.profile.value.settings.backdrop, night.matches));
/** The picture behind the pages, if the background has one. */
export const scene = () => (worn("back") ? scenes[worn("back")] : plainest() ? "cave" : "");
/** The colours a game is shown in: its world's, or the page's own if the player turned scenery off. */
export const schemeFor = (g: Parameters<typeof worldNow>[0]) => { const w = worldNow(g); return w ? schemeOfWorld(w) : scheme(); };
export function Cluster({ g, stage, w, h }: { g: number; stage: number; w: number; h: number }) { const s = scheme(); return <Drawn w={w} h={h} deps={[g, stage, s]} draw={(c) => drawCluster(c, g, stage, w, h, mix(s.line, s.soft, 0.25), s.line)} />; }

/** Pictures for the buttons games put in the bottom bar. */
export const toolIcons: Record<ToolIcon, string> = {
  undo: icons.undo, hint: icons.hint, shuffle: icons.shuffle, check: icons.check, next: icons.next,
  flag: "M6.5 20V4.5M6.5 5.5C10 3.5 13 7.5 17.5 5.5V13C13 15 10 11 6.5 13", pencil: "M5 19L6 15L15.5 5.5L18.5 8.5L9 18ZM13.5 7.5L16.5 10.5", erase: "M9 18.5L4.5 14L13.5 5L19 10.5L11 18.5ZM9 9.5L14.5 15M7 18.5H19",
  bolt: "M13 3.5L5.5 13.5H11L10 20.5L18.5 10H12.5Z", hammer: "M10.5 9.5L4.5 17.5L7 20L14 13M9 8L14.5 3.5L20 9L15.5 14.5Z", star: icons.star,
  swap: "M4 9H19M16 6L19 9L16 12M20 15H5M8 12L5 15L8 18", plus: "M12 5V19M5 12H19", deal: "M5 6.5H13V17.5H5ZM13 8L18.5 9.5L16 19L9.5 17.5", eye: "M3.5 12C6 7.5 9 6 12 6C15 6 18 7.5 20.5 12C18 16.5 15 18 12 18C9 18 6 16.5 3.5 12ZM12 9.5A2.5 2.5 0 1 0 12 14.5A2.5 2.5 0 1 0 12 9.5",
};

export const clock = (ms: number) => { const s = Math.floor(ms / 1000), p = (n: number) => `${n}`.padStart(2, "0"); return s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };
export const num = (n: number) => n.toLocaleString("en");
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

export const Page = ({ name, action, children }: { name: string; action?: ComponentChildren; children: ComponentChildren }) => <main class="page"><header><IconButton i="back" label="Back" act={m.back} /><h1>{name}</h1>{action && <><span class="grow" />{action}</>}</header>{children}</main>;
export const Main = ({ text, detail, act }: { text: string; detail?: string; act: () => void }) => <button class="main" onClick={act}>{text}{detail && <small>{detail}</small>}</button>;

export function Sheet({ label, kind = "", children }: { label: string; kind?: string; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.querySelector<HTMLElement>(".main")?.focus({ preventScroll: true }), []);
  return <div class="cover"><div class={`sheet ${kind}`} role="dialog" aria-modal="true" aria-label={label} ref={ref}>{children}</div></div>;
}

