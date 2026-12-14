// Jacks or Better video poker on the 9/6 pay table: five cards from a freshly shuffled deck, hold any, draw once.
// Each hand's deck is shuffled from the secure random source and saved, so the replacements are already fixed.
import { CasinoRoom } from "../../arcade/casino3d";
import { BUY, buyChips, buyLabel, canBuy, type Button, drawButtons, hitButton, mid, money, row, START } from "../../arcade/casino";
import { fairShuffle } from "../../arcade/fair";
import { rate } from "../../arcade/poker";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type Spot, Table } from "../klondike/table";

const PAYS: [string, number][] = [["Royal flush", 250], ["Straight flush", 50], ["Four of a kind", 25], ["Full house", 9], ["Flush", 6], ["Straight", 4], ["Three of a kind", 3], ["Two pair", 2], ["Jacks or better", 1]];
const BETS = [5, 25, 100, 500];
interface Saved { bank: number; bet: number; order: number[] | null; held: boolean[]; drawn: boolean; best: number; hands: number }

/** What a final hand pays per chip bet, and its name ("" if nothing). */
export function pays(cards: number[]): [string, number] {
  const r = rate(cards);
  if (r.cat === 1) { const pair = cards.map((c) => c % 13).find((x, i, a) => a.indexOf(x) !== i)!; return pair === 0 || pair >= 10 ? ["Jacks or better", 1] : ["", 0]; }
  const row2 = PAYS.find(([n]) => n === r.name); return row2 ?? ["", 0];
}
/** A sound simple strategy for which cards to keep. */
export function advise(cards: number[]): boolean[] {
  const r = rate(cards), ranks = cards.map((c) => c % 13), suits = cards.map((c) => Math.floor(c / 13)), high = (x: number) => x === 0 || x >= 10;
  if (r.cat >= 4 && r.cat !== 3) return cards.map(() => true);
  const counts = new Map<number, number>(); ranks.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1));
  if (r.cat >= 1) return ranks.map((x) => (counts.get(x) ?? 0) >= 2);
  for (let s = 0; s < 4; s++) if (suits.filter((x) => x === s).length === 4) return suits.map((x) => x === s);
  // Four to an outside straight.
  const v = ranks.map((x) => (x === 0 ? 13 : x));
  for (let lo = 0; lo <= 9; lo++) { const want = [0, 1, 2, 3].map((d) => lo + d), hit = v.map((x, i) => (want.includes(x) || (lo === 0 && x === 13 && false) ? i : -1)).filter((i) => i >= 0); if (new Set(hit.map((i) => v[i])).size === 4) { const keep = new Set<number>(); const seen = new Set<number>(); hit.forEach((i) => { if (!seen.has(v[i])) { seen.add(v[i]); keep.add(i); } }); return cards.map((_, i) => keep.has(i)); } }
  const highs = cards.map((_, i) => high(ranks[i]));
  if (highs.filter(Boolean).length) { const firstTwo = highs.map((h, i) => (h ? i : -1)).filter((i) => i >= 0).slice(0, 2); return cards.map((_, i) => firstTwo.includes(i)); }
  return cards.map(() => false);
}

export function start(api: Api): Handle {
  const sv = api.saved as Saved | null;
  let k: Saved = sv && Number.isFinite(sv.bank) ? sv : { bank: START, bet: 25, order: null, held: [false, false, false, false, false], drawn: true, best: START, hands: 0 };
  const faces = (k.order ?? Array.from({ length: 52 }, (_, i) => i)).slice();
  let buttons: Button[] = [], timer = 0, said = "", last: [string, number] = ["", 0];
  // Card bodies 0-4 are the first five, 5-9 the replacements, in deck order.
  const hand = (): number[] => { if (!k.order) return []; let next = 5; return [0, 1, 2, 3, 4].map((i) => (k.drawn && !k.held[i] ? next++ : i)); };
  const faceOf = (id: number) => k.order![id];
  let W = 360, H = 640, w = 60, h = 86, y0 = 300;
  function layout() { W = api.width; H = api.height; w = Math.min((W - 30) / 5.3, 96); h = w * 1.42; y0 = Math.max(H * 0.42, 260); table.size(w, h); room?.draw(W, H); show(true); }
  function spots(): Spot[] {
    const out: Spot[] = []; for (let id = 0; id < 52; id++) out[id] = { x: W / 2 - w / 2, y: -h * 1.5, up: false, z: 1, hide: true };
    if (!k.order) return out; const gap = (W - 5 * w) / 6;
    hand().forEach((id, i) => { out[id] = { x: gap + i * (w + gap), y: y0 - (k.held[i] && !k.drawn ? h * 0.12 : 0), up: true, z: 10 + i }; });
    return out;
  }
  function show(now = false) { table.show(spots(), { now, delay: (id) => (id % 5) * 70 }); bar(); }
  const table = new Table(api, faces, { lift: () => [], drops: () => [], tap(c, x, y) {
    if (api.paused) return; const b = hitButton(buttons, x, y); if (b) { b.act(); return; }
    if (k.order && !k.drawn && c >= 0 && c < 5) { k.held[c] = !k.held[c]; sfx.pick(c); api.save(k); show(); }
  } });
  // A real table under the cards, where the phone can draw one.
  const room = CasinoRoom.make(api.host, table.canvas, { felt: "#13235A" }); if (room) table.bare = true;
  table.over = (c) => {
    // The pay table, with the winning line lit.
    c.textBaseline = "middle"; const top = 10, lh = Math.min(20, (y0 - 30) / PAYS.length);
    c.fillStyle = "rgba(10,20,60,.75)"; c.beginPath(); c.roundRect(12, top, W - 24, lh * PAYS.length + 10, 10); c.fill();
    PAYS.forEach(([n, x], i) => { const lit = k.drawn && last[0] === n, y = top + 5 + lh * (i + 0.5); c.fillStyle = lit ? "#FFE27A" : "#C9D6FF"; c.font = `${lit ? 800 : 600} ${Math.min(13, lh * 0.65)}px Figtree`; c.textAlign = "left"; c.fillText(n.toUpperCase(), 24, y); c.textAlign = "right"; c.fillText(money(x * k.bet), W - 24, y); });
    c.textAlign = "center";
    if (k.order) { const gap = (W - 5 * w) / 6; k.held.forEach((hld, i) => { if (hld && !k.drawn) { c.fillStyle = "#FFE27A"; c.font = "800 13px Figtree"; c.fillText("HELD", gap + i * (w + gap) + w / 2, y0 + h + 14); } }); }
    if (k.drawn && last[0]) { c.fillStyle = "#7CF29C"; c.font = "800 20px Figtree"; c.fillText(`${last[0]}! +${money(last[1])}`, W / 2, y0 - 26); }
    else if (k.drawn && k.order) { c.fillStyle = "rgba(255,255,255,.6)"; c.font = "700 15px Figtree"; c.fillText("No win", W / 2, y0 - 26); }
    else if (k.order) { c.fillStyle = "rgba(255,255,255,.75)"; c.font = "600 13px Figtree"; c.fillText("Tap cards to hold, then draw", W / 2, y0 - 26); }
    c.font = "700 14px Figtree"; c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(`Chips ${money(k.bank)}`, 12, H - 16);
    drawButtons(c, buttons);
  };
  function bar() {
    const y = H - 100;
    if (!k.order || k.drawn) {
      buttons = [...row(BETS.map((v) => ({ label: "", chip: v, off: v > k.bank, act: () => { k.bet = v; sfx.tray(true); api.save(k); bar(); } })), W, y - 54, 46, 16, 46),
        ...row([k.bank < BETS[0] ? { label: buyLabel(), strong: true, off: !canBuy(), act: () => { if (!buyChips()) return; k.bank += BUY.chips; sfx.magic(2); api.save(k); bar(); } } : { label: `Deal ${money(k.bet)}`, strong: true, off: k.bet > k.bank || !!timer, act: deal }], W, y, 46, 6, 220)];
      // The chosen bet chip is ringed.
      buttons.forEach((b) => { if (b.chip === k.bet) b.strong = true; });
    } else buttons = row([{ label: "Draw", strong: true, off: !!timer, act: drawCards }], W, y, 46, 6, 220);
    const key = `${!!k.order && !k.drawn} ${canBuy()}`; if (key !== said) { said = key; api.tools([{ icon: "plus" as const, label: `+${money(BUY.chips)} · ${BUY.gems} gems`, off: !canBuy(), act: () => { if (!buyChips()) return; k.bank += BUY.chips; sfx.magic(2); api.save(k); bar(); } }, { icon: "hint", label: "Hint", off: !(k.order && !k.drawn), act: () => { if (!k.order || k.drawn) return; k.held = advise(hand().map(faceOf)); api.hinted(); api.sound("hint"); show(); } }]); }
    api.status(`${k.hands} hand${k.hands === 1 ? "" : "s"}`); table.wake();
  }
  function deal() {
    if (k.bet > k.bank || timer) return; k.bank -= k.bet; k.order = fairShuffle(Array.from({ length: 52 }, (_, i) => i)); faces.splice(0, 52, ...k.order);
    k.held = [false, false, false, false, false]; k.drawn = false; last = ["", 0]; table.place(W / 2 - w / 2, -h * 1.5); sfx.stir(); api.save(k); show();
  }
  function drawCards() {
    if (!k.order || k.drawn) return; k.drawn = true; const cards = hand().map(faceOf), [n, x] = pays(cards); last = [n, x * k.bet]; k.bank += x * k.bet; k.hands++; k.best = Math.max(k.best, k.bank);
    show(); api.save(k); api.score(k.best);
    timer = window.setTimeout(() => { timer = 0; if (x) { sfx.win(); api.burst(W / 2, y0 + h / 2, 4, Math.min(2.2, 0.5 + x / 10)); api.chime(Math.min(12, 4 + x)); if (x >= 3) api.reward(4, x >= 25 ? 3 : 1, W / 2, y0); } else api.sound("deselect", 0.4); bar(); }, 450);
    bar();
  }
  if (k.order && k.drawn) last = pays(hand().map(faceOf)).map((v, i) => (i ? (v as number) * k.bet : v)) as [string, number];
  layout(); api.score(k.best);

  return {
    destroy() { clearTimeout(timer); room?.destroy(); table.destroy(); }, resize: layout, relook: () => show(true),
    demo(): Gesture | null {
      if (timer) return null;
      if (!k.order || k.drawn) { const b = buttons.find((x) => x.label.startsWith("Deal") || x.label.startsWith("Buy ")); return b ? [mid(b)] : null; }
      const want = advise(hand().map(faceOf)), i = want.findIndex((v, j) => v !== k.held[j]);
      if (i >= 0) { const s = spots()[i]; return [[s.x + w / 2, s.y + h / 2]]; }
      return [mid(buttons[0])];
    },
  };
}
