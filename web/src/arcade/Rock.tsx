// A geode to crack: three taps, then whatever is inside.
import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { drawCluster, mix } from "../art";
import { Core } from "../core";
import * as m from "../model";
import { Drawn, Gem, Main, plural, scheme, Sheet } from "../parts";
import { crack, FILL, rock } from "./goals";
import { fx } from "./Play";

const edge: [number, number][] = [[-38, -6], [-33, -26], [-17, -37], [4, -40], [24, -33], [37, -15], [39, 7], [30, 27], [12, 37], [-10, 38], [-29, 28], [-39, 12]];
const cracks: [number, number][][] = [[[-6, -39], [-2, -22], [-9, -9], [0, 2]], [[0, 2], [11, 12], [7, 24], [14, 36]], [[0, 2], [-17, 8], [-25, 5], [-38, 14]], [[0, 2], [15, -4], [24, -13], [36, -12]]];

/** The closed stone in a 100 x 100 square, with the first n cracks glowing. */
export function drawRock(c: CanvasRenderingContext2D, n: number, glow: string) {
  const s = scheme(), body = mix(s.line, s.soft, 0.4);
  const shape = (k: number, colour: string) => { c.beginPath(); edge.forEach(([x, y]) => c.lineTo(x * k, y * k)); c.closePath(); c.fillStyle = colour; c.fill(); };
  c.save(); c.translate(50, 52); shape(1.08, mix(body, "#000000", 0.45)); shape(1, body);
  // Flat faces, lit from the upper left like every stone here.
  for (const [a, b, d, v] of [[0, 2, 3, 0.2], [2, 4, 5, 0.08], [5, 7, 8, -0.25], [8, 10, 11, -0.14]]) { c.beginPath(); c.moveTo(...edge[a]); for (let i = a + 1; i <= d; i++) c.lineTo(...edge[i]); c.lineTo((edge[b][0] + 0) * 0.25, edge[b][1] * 0.25); c.closePath(); c.fillStyle = v > 0 ? mix(body, "#ffffff", v) : mix(body, "#000000", -v); c.fill(); }
  c.lineJoin = c.lineCap = "round";
  for (const k of cracks.slice(0, n ? n * 2 : 0)) for (const [w, colour] of [[6, mix(body, "#000000", 0.6)], [2.6, glow]] as [number, string][]) { c.beginPath(); k.forEach((q) => c.lineTo(...q)); c.lineWidth = w; c.strokeStyle = colour; c.stroke(); }
  c.restore();
}

/** How full the next geode is. */
export function Filling() {
  const r = rock();
  return <span class="filling" role="img" aria-label={`${r.fill} of ${FILL} towards the next geode`}><Drawn w={30} h={30} deps={[scheme()]} draw={(c) => { c.scale(0.3, 0.3); drawRock(c, 0, "#fff"); }} />{Array.from({ length: FILL }, (_, i) => <i key={i} class={i < r.fill ? "on" : ""} />)}</span>;
}

export function RockSheet({ close }: { close: () => void }) {
  const hits = useSignal(0), got = useSignal<number[] | null>(null), box = useRef<HTMLButtonElement>(null);
  useEffect(() => { const home = fx.canvas.parentElement; document.body.append(fx.canvas); fx.resize(); fx.canvas.classList.add("front"); return () => { fx.canvas.classList.remove("front"); if (home?.isConnected) home.append(fx.canvas); else fx.canvas.remove(); }; }, []);
  const hit = () => {
    if (got.value) return;
    const b = box.current!.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    hits.value++;
    box.current!.animate?.(fx.effects === "FULL" ? [{ transform: "rotate(-5deg) scale(.95)" }, { transform: "rotate(4deg)" }, { transform: "none" }] : [], 180);
    if (hits.value < 3) { m.play(`match_0${hits.value * 2}`); m.buzz(14); fx.burst(x, y, 7, 0.5); return; }
    const inside = crack();
    if (!inside) { close(); return; }
    got.value = inside;
    inside.forEach((n, g) => { if (n) { m.addGems(g, n); fx.burst(x, y, g, 1.7); } });
    m.play("diamond"); m.play("surge"); m.buzz(30);
  };
  const g = got.value, top = g ? g.indexOf(Math.max(...g.slice(0, 7))) : 0, s = scheme();
  return <Sheet label="Geode"><h2>{g ? "Look at that" : "A geode"}</h2><p>{g ? `${plural(g.reduce((a, b) => a + b, 0), "gem")} for your collection` : hits.value ? "Again…" : "Tap to crack it open"}</p>
    <button class="rock" ref={box} onClick={hit} aria-label={g ? "Opened" : "Crack the geode"}>{g
      ? <Drawn w={180} h={180} deps={[top]} draw={(c) => drawCluster(c, top, 6, 180, 180, mix(s.line, s.soft, 0.4), s.line)} />
      : <Drawn w={180} h={180} deps={[hits.value]} draw={(c) => { c.clearRect(0, 0, 180, 180); c.scale(1.8, 1.8); drawRock(c, hits.value, "#BFE9FF"); }} />}</button>
    {g && <div class="haul">{g.map((n, i) => n > 0 && <span key={i} role="img" aria-label={`${n} ${Core.gemTitles[i]}`}><Gem g={i} size={40} /><b>{n}</b></span>)}</div>}
    {g ? rock().ready > 0 ? <Main text="Open the next one" act={() => { got.value = null; hits.value = 0; }} /> : <Main text="Lovely" act={close} /> : <button class="plain" onClick={close}>Later</button>}</Sheet>;
}
