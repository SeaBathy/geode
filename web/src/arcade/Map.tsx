// Every level played so far with its stars, and a game's gallery if it has one.
import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { Drawn, Icon, num, Sheet } from "../parts";
import { runOf, starsOf } from "./arcade";
import type { Piece } from "./types";

export const Stars = ({ n, big }: { n: number; big?: boolean }) => <span class={`stars${big ? " big" : ""}`} role="img" aria-label={`${n} of 3 stars`}>{[1, 2, 3].map((i) => <i key={i} class={i <= n ? "on" : ""} style={{ "--i": i }}><Icon i="star" /></i>)}</span>;

const PAGE = 60;
export function LevelMap({ run, now, pick, close }: { run: string; now: number; pick: (level: number) => void; close: () => void }) {
  const top = runOf(run).level, page = useSignal(Math.floor((now - 1) / PAGE)), last = Math.floor((top - 1) / PAGE), here = useRef<HTMLButtonElement>(null), all = starsOf(run), sum = all.reduce((a, b) => a + b, 0);
  useEffect(() => here.current?.scrollIntoView({ block: "center" }), [page.value]);
  const first = page.value * PAGE + 1;
  return <Sheet label="Levels"><h2>Levels</h2><p>{num(sum)} of {num((top - 1) * 3)} stars. Play any level again to better it.</p>
    {last > 0 && <div class="row pager"><button class="plain" disabled={!page.value} onClick={() => page.value--}>Earlier</button><button class="plain" disabled={page.value >= last} onClick={() => page.value++}>Later</button></div>}
    <div class="map">{Array.from({ length: PAGE }, (_, i) => first + i).map((n) => <button key={n} ref={n === now ? here : undefined} disabled={n > top} class={`${n === now ? "now" : ""}${n % 10 === 0 ? " rush" : ""}`} aria-label={`Level ${n}${n < top ? `, ${all[n - 1]} stars` : n === top ? ", next" : ", not reached"}`} onClick={() => pick(n)}><b>{n}</b>{n < top && <Stars n={all[n - 1]} />}</button>)}</div>
    <button class="plain" onClick={close}>Close</button></Sheet>;
}

export function Gallery({ load, level, close }: { load: () => Promise<Piece[]>; level: number; close: () => void }) {
  const all = useSignal<Piece[]>([]);
  useEffect(() => { void load().then((p) => (all.value = p)); }, []);
  const found = all.value.filter((p) => p.level < level).length;
  return <Sheet label="Gallery"><h2>Gallery</h2><p>{found} of {all.value.length} found</p>
    <div class="gallery">{all.value.map((p) => { const ok = p.level < level; return <figure key={p.level} class={ok ? "" : "hiddenpic"}><Drawn w={84} h={84} deps={[ok]} draw={(c) => { c.clearRect(0, 0, 84, 84); if (ok) p.draw(c, 84); }} /><figcaption>{ok ? p.name : "?"}</figcaption></figure>; })}</div>
    <button class="plain" onClick={close}>Close</button></Sheet>;
}
