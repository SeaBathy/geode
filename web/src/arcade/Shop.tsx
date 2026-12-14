// Spending gems: a cave to fill, and looks to wear.
import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { DIAMOND, drawGem } from "../art";
import { drawBack } from "../games/klondike/cards";
import * as m from "../model";
import { Drawn, Gem, Main, num, Page } from "../parts";
import { drawCave, H, moods, things, W } from "./cave";
import { arcade, update } from "./arcade";
import { addTokens, tokens } from "./goals";
import { backs, bitCanvas, cardBacks, give, type Good, goods, key, owns, type Slot, wear, worn } from "./goods";
import { fx } from "./Play";

const Purse = () => <span class="pill"><Gem g={DIAMOND} size={22} /><b>{num(m.wallet())}</b></span>;
const Price = ({ n }: { n: number }) => <span class="price"><Gem g={DIAMOND} size={16} />{num(n)}</span>;
/** Effects for a page outside the games. */
function useFx() { useEffect(() => { document.body.append(fx.canvas); fx.effects = m.scene.effects; fx.resize(); const r = () => fx.resize(); addEventListener("resize", r); return () => { removeEventListener("resize", r); fx.clear(); if (fx.canvas.parentElement === document.body) fx.canvas.remove(); }; }, []); }

export const cavePrice = (cost: number, cave: number) => Math.round((cost * (1 + cave * 0.6)) / 10) * 10;
const inCave = (cave: number, id: string) => owns(`cave${cave}:${id}`);
export const caveDone = (cave: number) => things.every((t) => inCave(cave, t.id));
export const caveNow = () => { const i = moods.findIndex((_, k) => !caveDone(k)); return i < 0 ? moods.length - 1 : i; };
export const caveCount = (cave: number) => things.filter((t) => inCave(cave, t.id)).length;
/** What the caves grow each day: a share of everything placed in them, and a bonus for each finished cave. */
export const harvestRate = () => { let n = 0; moods.forEach((_, k) => { for (const t of things) if (inCave(k, t.id)) n += cavePrice(t.cost, k) * 0.03; if (caveDone(k)) n += 25; }); return Math.round(n); };
/** Gems waiting to be collected: up to three days' worth. */
export const harvestDue = () => { const rate = harvestRate(); if (!rate) return 0; const last = arcade.value.harvest ?? m.today() - 1; return rate * Math.min(3, Math.max(0, m.today() - last)); };
export function collect(at?: [number, number]) {
  const n = harvestDue(); if (!n) return 0; const kinds = moods[caveNow()].gems, each = Math.floor(n / kinds.length);
  kinds.forEach((g, i) => m.addGems(g, each + (i === 0 ? n - each * kinds.length : 0))); update({ harvest: m.today() }, true);
  if (at) kinds.forEach((g, i) => setTimeout(() => fx.burst(at[0], at[1], g, 1.4), i * 90)); m.play("surge"); m.buzz(20); return n;
}

export function Cave() {
  useFx();
  const cave = useSignal(caveNow()), box = useRef<HTMLDivElement>(null), k = cave.value, next = things.filter((t) => !inCave(k, t.id)).sort((a, b) => a.cost - b.cost), count = caveCount(k), open = k === 0 || caveDone(k - 1), due = useSignal(harvestDue());
  const buy = (id: string, cost: number, at: [number, number]) => {
    if (!m.pay(cost)) return;
    if (arcade.value.harvest === undefined) update({ harvest: m.today() }, true);
    give(`cave${k}:${id}`); due.value = harvestDue();
    const r = box.current!.querySelector("canvas")!.getBoundingClientRect(), q = r.width / W, x = r.x + at[0] * q, y = r.y + at[1] * q;
    moods[k].gems.forEach((g, i) => setTimeout(() => fx.burst(x, y, g, 1.3), i * 90)); m.play("surge"); m.buzz(20);
    if (caveDone(k)) { setTimeout(() => { m.play("win"); fx.fountain(); }, 500); if (k === 0) give("back:aurora"); }
  };
  return <Page name="Crystal cave" action={<Purse />}>
    <div class="cavebox" ref={box}><Drawn w={360} h={(360 * H) / W} deps={[k, count]} draw={(c) => { c.scale(360 / W, 360 / W); drawCave(c, moods[k], (id) => inCave(k, id)); }} /></div>
    <div class="row cavebar"><button class="plain" disabled={!k} onClick={() => cave.value--}>Back</button><span class="grow"><b>{moods[k].name}</b><small>{count} of {things.length}</small></span><button class="plain" disabled={k >= moods.length - 1 || !caveDone(k)} onClick={() => cave.value++}>Next</button></div>
    <div class="panel harvest"><span class="grow"><b>Crystal harvest</b><small>{harvestRate() ? `Your caves grow ${num(harvestRate())} gem${harvestRate() === 1 ? "" : "s"} a day. Collect up to three days at once.` : "Everything you place in a cave grows gems every day."}</small></span>
      {due.value > 0 ? <button class="plain glow" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); collect([r.x + r.width / 2, r.y]); due.value = 0; }}>Collect {num(due.value)}</button> : harvestRate() > 0 && <small>Next tomorrow</small>}</div>
    {open && next.length > 0 && <><h3>Add to the cave</h3>{next.map((t) => { const cost = cavePrice(t.cost, k); return <button class="panel buy" key={t.id} disabled={m.wallet() < cost} onClick={() => buy(t.id, cost, t.at)}><span class="grow">{t.name}<small>+{Math.round(cost * 0.03)} gems a day</small></span><Price n={cost} /></button>; })}</>}
    {!next.length && <p class="gold"><b>{k === 0 ? "Finished! You have earned the Aurora background; find it in the shop." : "Finished! It's beautiful."}</b></p>}
    {!next.length && k < moods.length - 1 && <Main text={`On to ${moods[k + 1].name}`} act={() => cave.value++} />}
    <button class="plain" onClick={() => m.open("shop")}>Shop</button>
  </Page>;
}

const picture: Record<Slot, (c: CanvasRenderingContext2D, id: string) => void> = {
  back(c, id) { const s = backs[id], g = c.createLinearGradient(0, 0, 0, 84); g.addColorStop(0, s.top); g.addColorStop(1, s.bottom); c.beginPath(); c.roundRect(0, 0, 96, 84, 10); c.fillStyle = g; c.fill(); c.beginPath(); c.roundRect(12, 14, 72, 24, 6); c.fillStyle = s.panel; c.fill(); c.beginPath(); c.roundRect(12, 48, 72, 20, 6); c.fillStyle = s.accent; c.fill(); },
  burst(c, id) { for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 8 + i * 3, z = 22 - i * 0.5; c.save(); c.translate(48 + Math.cos(a) * r, 42 + Math.sin(a) * r * 0.85); c.rotate(a); c.drawImage(bitCanvas(id, [0, 2, 4, 1, 3][i % 5], i), -z / 2, -z / 2, z, z); c.restore(); } drawGem(c, 7, 48, 42, 10); },
  cards(c, id) { for (const [x, a] of [[24, -0.14], [40, 0.1]]) { c.save(); c.translate(x + 14, 42); c.rotate(a); c.translate(-25, -36); drawBack(c, 50, 72, cardBacks[id]); c.restore(); } },
};

export function Shop() {
  useFx();
  const shelf = (slot: Slot, title: string, plain: string) => {
    const all: Good[] = goods.filter((g) => g.slot === slot); if (slot === "back" && owns("back:aurora")) all.push({ id: "aurora", slot, name: "Aurora", cost: 0 });
    return <section key={slot}><h3>{title}</h3><div class="grid goods"><button class={`panel${worn(slot) ? "" : " on"}`} onClick={() => wear(slot, "")}><span class="ordinary">{plain}</span><b>Ordinary</b><small>{worn(slot) ? "Use" : "In use"}</small></button>
      {all.map((g) => { const mine = owns(key(g)), on = worn(slot) === g.id; return <button key={g.id} class={`panel${on ? " on" : ""}`} disabled={!mine && m.wallet() < g.cost} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (!mine) { if (!m.pay(g.cost)) return; give(key(g)); } wear(slot, g.id); m.relook(); setTimeout(() => fx.burst(r.x + r.width / 2, r.y + r.height / 2, 4, 1.4)); m.play(mine ? "select" : "surge"); }}>
        <Drawn w={96} h={84} deps={[g.id]} draw={(c) => picture[slot](c, g.id)} /><b>{g.name}</b>{on ? <small>In use</small> : mine ? <small>Use</small> : <Price n={g.cost} />}</button>; })}</div></section>;
  };
  void arcade.value;
  return <Page name="Shop" action={<Purse />}><p>Gems come only from playing. There is nothing here for money, and spending never shrinks your crystal collection.</p>
    <button class="panel buy" onClick={() => m.open("cave")}><span class="grow"><b>Crystal cave</b><small>{moods[caveNow()].name}: {caveCount(caveNow())} of {things.length}</small></span></button>
    <section><h3>Helpers</h3><p>Tokens are used before any gems: a hint token when a hint would cost gems, a second-chance token instead of paying to carry on. You have {tokens().hint} hint and {tokens().chance} second-chance tokens.</p>
      {([["hint", 5, 80, "Five hint tokens"], ["chance", 1, 35, "A second-chance token"], ["chance", 3, 90, "Three second-chance tokens"]] as const).map(([kind, n, cost, name]) => <button key={name} class="panel buy" disabled={m.wallet() < cost} onClick={(e) => { if (!m.pay(cost)) return; addTokens(kind, n); const r = e.currentTarget.getBoundingClientRect(); fx.burst(r.x + r.width / 2, r.y + r.height / 2, 7, 1.2); m.play("surge"); m.relook(); }}><span class="grow">{name}</span><Price n={cost} /></button>)}
    </section>
    {shelf("burst", "Bursts", "Crystals")}{shelf("back", "Backgrounds", "From Settings")}{shelf("cards", "Card backs", "Sapphire")}
    <button class="plain" onClick={() => m.open("gems")}>My crystal collection</button></Page>;
}
