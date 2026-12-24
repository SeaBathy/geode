// Spending gems: a cave to fill, and looks to wear.
import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { DIAMOND, drawGem } from "../art";
import { drawBack } from "../games/klondike/cards";
import * as m from "../model";
import { Drawn, Gem, Icon, icons, Main, num, Page } from "../parts";
import { drawCave, H, moods, things, W } from "./cave";
import { arcade, update } from "./arcade";
import { addTokens, tokens } from "./goals";
import { bitCanvas, cardBacks, give, type Good, goods, key, owns, scenes, type Slot, wear, worn } from "./goods";
import { fx } from "./Play";
import { deal, GIFTS, giftNow, takeGift } from "./rewards";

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
  </Page>;
}

const Scene = ({ w }: { w: string }) => <span class="scene" style={{ backgroundImage: `url(./worlds/${w}.webp)` }} />;
const pictures: Record<"burst" | "cards", (c: CanvasRenderingContext2D, id: string) => void> = {
  burst(c, id) { for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 10 + i * 3.4, z = 27 - i * 0.6; c.save(); c.translate(70 + Math.cos(a) * r, 62 + Math.sin(a) * r * 0.85); c.rotate(a); c.drawImage(bitCanvas(id, [0, 2, 4, 1, 3][i % 5], i), -z / 2, -z / 2, z, z); c.restore(); } drawGem(c, 7, 70, 62, 15); },
  cards(c, id) { for (const [x, a] of [[-24, -0.2], [0, 0], [24, 0.2]]) { c.save(); c.translate(70 + x, 66 + Math.abs(x) * 0.12); c.rotate(a); c.translate(-29, -42); c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 8; drawBack(c, 58, 84, cardBacks[id]); c.restore(); } },
};
const preview = (slot: Slot, id: string) => slot === "back" ? <Scene w={scenes[id] ?? "cave"} /> : slot === "table" ? <Scene w={id ? `table_${id}` : "felt"} /> : <Drawn w={140} h={124} deps={[slot, id]} draw={(c) => pictures[slot](c, id)} />;
const rarity = (cost: number) => (cost >= 700 ? "epic" : cost >= 450 ? "rare" : cost > 0 ? "fine" : "");
const shelves: [Slot, string, string][] = [["back", "Backgrounds", "From Settings"], ["table", "Card tables", "Green felt"], ["cards", "Card backs", "Sapphire"], ["burst", "Bursts", "Crystals"]];

export function Shop() {
  useFx();
  const tab = useSignal<Slot | "all">("all"), gift = giftNow(), today = deal();
  const pop = (e: { currentTarget: HTMLElement }, gem = 4, p = 1.4) => { const r = e.currentTarget.getBoundingClientRect(); fx.burst(r.x + r.width / 2, r.y + r.height / 3, gem, p); };
  const take = (g: Good, cost: number, e: { currentTarget: HTMLElement }) => { if (!owns(key(g))) { if (!m.pay(cost)) return; give(key(g)); m.play("surge"); m.buzz(18); } else m.play("select"); wear(g.slot, g.id); m.relook(); pop(e, g.slot === "burst" ? 2 : 4); };
  const shelf = (slot: Slot, title: string, plain: string) => {
    const all: Good[] = goods.filter((g) => g.slot === slot).sort((x, y) => x.cost - y.cost); if (slot === "back" && owns("back:aurora")) all.push({ id: "aurora", slot, name: "Aurora", cost: 0 });
    return <section key={slot}><h3>{title}</h3><div class="goods3"><button class={`good${worn(slot) ? "" : " on"}`} onClick={() => { wear(slot, ""); m.relook(); }}>{preview(slot, "")}<b>{plain}</b><small>{worn(slot) ? "Use" : "In use"}</small></button>
      {all.map((g) => { const mine = owns(key(g)), on = worn(slot) === g.id; return <button key={g.id} class={`good ${rarity(g.cost)}${on ? " on" : ""}`} disabled={!mine && m.wallet() < g.cost} onClick={(e) => take(g, g.cost, e)}>{preview(slot, g.id)}<b>{g.name}</b>{on ? <small>In use</small> : mine ? <small>Use</small> : <Price n={g.cost} />}</button>; })}</div></section>;
  };
  void arcade.value;
  return <Page name="Store" action={<Purse />}>
    <section class="gifts panel"><div class="row"><h2 class="grow">Daily gift</h2><small>{gift.taken ? "Next one tomorrow" : `Day ${gift.step + 1}`}</small></div>
      <div class="week7">{GIFTS.map((g, i) => <span key={i} class={i < gift.step || (i === gift.step && gift.taken) ? "had" : i === gift.step ? "now" : ""}><small>{i + 1}</small><Gem g={i} size={i === 6 ? 40 : 30} /><b>{g.gems}</b></span>)}</div>
      {!gift.taken && <Main text="Open today's gift" act={() => { const g = takeGift(); if (!g) return; fx.fountain(); fx.burst(innerWidth / 2, innerHeight * 0.35, gift.step, 2); fx.say(`+${g.gems} gems`, innerWidth / 2, innerHeight * 0.35, 4); m.play("win"); m.buzz(24); }} />}</section>
    {today && <button class={`deal ${rarity(today.good.cost)}`} disabled={m.wallet() < today.cost} onClick={(e) => take(today.good, today.cost, e)}>{preview(today.good.slot, today.good.id)}<span><small>Today only</small><b>{today.good.name}</b><i><s>{num(today.good.cost)}</s><Price n={today.cost} /></i></span></button>}
    <button class="panel buy cavelink" onClick={() => m.open("cave")}><span class="grow"><b>Crystal cave</b><small>{moods[caveNow()].name}: {caveCount(caveNow())} of {things.length}. Everything in it grows gems each day.</small></span></button>
    <section><h3>Helpers</h3><div class="helpers">
      {([["hint", 5, 80, "Five hint tokens", icons.hint], ["chance", 1, 35, "A second-chance token", icons.undo], ["chance", 3, 90, "Three second-chance tokens", icons.undo]] as const).map(([kind, n, cost, name, d]) => <button key={name} class="good" disabled={m.wallet() < cost} onClick={(e) => { if (!m.pay(cost)) return; addTokens(kind, n); pop(e, kind === "hint" ? 4 : 5); m.play("surge", 0.7); }}><span class={`token ${kind}`}><Icon d={d} /><i>×{n}</i></span><b>{name}</b><Price n={cost} /></button>)}</div>
      <p>You have {tokens().hint} hint and {tokens().chance} second-chance tokens. They are used before any gems.</p></section>
    <div class="chips" role="group" aria-label="Kinds of goods">{([["all", "All"], ...shelves.map(([s, n]) => [s, n])] as [Slot | "all", string][]).map(([s, n]) => <button key={s} aria-pressed={tab.value === s} onClick={() => (tab.value = s)}>{n}</button>)}</div>
    {shelves.filter(([s]) => tab.value === "all" || tab.value === s).map(([s, t, p]) => shelf(s, t, p))}
    <button class="plain" onClick={() => m.open("gems")}>My crystal collection</button>
    <p>Gems come only from playing. Nothing here costs money, and spending never shrinks your crystal collection.</p></Page>;
}
