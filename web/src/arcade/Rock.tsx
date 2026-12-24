// A geode to crack: three taps, then whatever is inside.
import { levelNow, waiting } from "./rewards";
import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { drawCluster, mix } from "../art";
import { Core } from "../core";
import * as m from "../model";
import { Drawn, Gem, Main, plural, scheme, Sheet } from "../parts";
import { crack, FILL, type Haul, HOLD, rock, type Tier } from "./goals";
import { give, goods, key, owns } from "./goods";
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
  const full = r.ready >= HOLD;
  const lv = levelNow(), due = waiting();
  return <><span class="filling" role="img" aria-label={full ? `${HOLD} geodes waiting on the home screen` : `${r.fill} of ${FILL} towards the next geode${r.ready ? `, ${r.ready} waiting on the home screen` : ""}`}><Drawn w={30} h={30} deps={[scheme(), r.ready]} draw={(c) => { c.clearRect(0, 0, 30, 30); c.scale(0.3, 0.3); drawRock(c, r.ready ? 3 : 0, r.ready ? "#FFF3C8" : "#fff"); }} />{full ? <small>Geode pouch full: open them from home</small> : Array.from({ length: FILL }, (_, i) => <i key={i} class={i < r.fill ? "on" : ""} />)}{!full && r.ready > 0 && <small>{r.ready} ready at home</small>}</span><span class="lvl" role="img" aria-label={due ? `Level ${lv.level}, reward waiting on the home page` : `Level ${lv.level}, ${lv.have} of ${lv.need} gems`}><b>{lv.level}</b><i><em style={{ width: `${(lv.have / lv.need) * 100}%` }} /></i>{due ? <small>Level up! Reward at home</small> : <small>{lv.need - lv.have} to level {lv.level + 1}</small>}</span></>;
}

const unowned = () => goods.filter((g) => !owns(key(g))).map(key);
const giftName = (k: string) => { const g = goods.find((x) => key(x) === k); return g ? `${g.name} ${g.slot === "back" ? "background" : g.slot === "burst" ? "burst" : "card back"}` : k; };
const TIER_NAME: Record<Tier, string> = { common: "A geode", rare: "A rare geode!", epic: "An epic geode!!" };

export function RockSheet({ close }: { close: () => void }) {
  const hits = useSignal(0), got = useSignal<Haul[] | null>(null), box = useRef<HTMLButtonElement>(null);
  useEffect(() => { const home = fx.canvas.parentElement; document.body.append(fx.canvas); fx.resize(); fx.canvas.classList.add("front"); return () => { fx.canvas.classList.remove("front"); if (home?.isConnected) home.append(fx.canvas); else fx.canvas.remove(); }; }, []);
  const burst = (h: Haul, x: number, y: number) => { h.gems.forEach((n, g) => { if (n) { m.addGems(g, n); fx.burst(x, y, g, h.tier === "epic" ? 2.4 : h.tier === "rare" ? 2 : 1.6); } }); if (h.tier !== "common") fx.fountain(); };
  const open = (all: boolean) => {
    const b = box.current!.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, out: Haul[] = [];
    for (let i = 0; i < (all ? HOLD : 1); i++) { const h = crack(unowned, give); if (!h) break; out.push(h); burst(h, x, y); }
    if (!out.length) { close(); return; }
    got.value = out; m.play("diamond"); m.play(out.some((h) => h.tier !== "common") ? "win" : "surge"); m.buzz(30);
  };
  const hit = () => {
    if (got.value) return;
    hits.value++;
    box.current!.animate?.(fx.effects === "FULL" ? [{ transform: "rotate(-5deg) scale(.95)" }, { transform: "rotate(4deg)" }, { transform: "none" }] : [], 180);
    if (hits.value < 3) { m.play(`match_0${hits.value * 2}`); m.buzz(14); const b = box.current!.getBoundingClientRect(); fx.burst(b.x + b.width / 2, b.y + b.height / 2, 7, 0.5); return; }
    open(false);
  };
  const g = got.value, sum = g ? g.reduce((a, h) => { h.gems.forEach((n, i) => (a[i] += n)); return a; }, Array<number>(8).fill(0)) : null, best = g ? (g.some((h) => h.tier === "epic") ? "epic" : g.some((h) => h.tier === "rare") ? "rare" : "common") as Tier : "common";
  const top = sum ? sum.indexOf(Math.max(...sum.slice(0, 7))) : 0, s = scheme(), many = rock().ready;
  const hint = g ? g.reduce((a, h) => a + h.hint, 0) : 0, chance = g ? g.reduce((a, h) => a + h.chance, 0) : 0, gifts = g ? g.map((h) => h.gift).filter((x): x is string => !!x) : [];
  return <Sheet label="Geode"><h2>{g ? (g.length > 1 ? `${g.length} geodes opened` : TIER_NAME[best]) : "A geode"}</h2><p>{g ? `${plural(sum!.reduce((a, b) => a + b, 0), "gem")} for your collection` : hits.value ? "Again…" : `Tap three times to crack it${many > 1 ? `, or open all ${many}` : ""}`}</p>
    <button class="rock" ref={box} onClick={hit} aria-label={g ? "Opened" : "Crack the geode"}>{g
      ? <Drawn w={180} h={180} deps={[top, best]} draw={(c) => drawCluster(c, best === "epic" ? 4 : top, best === "common" ? 6 : 7, 180, 180, mix(s.line, s.soft, 0.4), s.line)} />
      : <Drawn w={180} h={180} deps={[hits.value]} draw={(c) => { c.clearRect(0, 0, 180, 180); c.scale(1.8, 1.8); drawRock(c, hits.value, hits.value >= 2 ? "#FFF3C8" : "#BFE9FF"); }} />}</button>
    {sum && <div class="haul">{sum.map((n, i) => n > 0 && <span key={i} role="img" aria-label={`${n} ${Core.gemTitles[i]}`}><Gem g={i} size={40} /><b>{n}</b></span>)}</div>}
    {g && (hint > 0 || chance > 0 || gifts.length > 0) && <p class="gold"><b>{[hint && `${plural(hint, "hint token")}`, chance && `${plural(chance, "second-chance token")}`, ...gifts.map((x) => `the ${giftName(x)}, free`)].filter(Boolean).join(", ")}</b></p>}
    {g ? many > 0 ? <Main text="Open the next one" act={() => { got.value = null; hits.value = 0; }} /> : <Main text="Lovely" act={close} />
      : <>{many > 1 && <Main text={`Open all ${many}`} act={() => open(true)} />}<button class="plain" onClick={close}>Later</button></>}</Sheet>;
}
