// Blackjack with a real shoe: one to eight decks shuffled from the cryptographic random source, dealt in order to the
// cut card and only then shuffled again. The shoe is saved, so leaving and coming back never changes a card. The
// counting variant shows the Hi-Lo running and true count on request and quizzes you between hands.
import { CasinoRoom } from "../../arcade/casino3d";
import { BUY, buyChips, buyLabel, canBuy, type Button, drawButtons, drawStack, hitButton, mid, money, row, START } from "../../arcade/casino";
import { hiLo, Shoe, type ShoeState } from "../../arcade/fair";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type Spot, Table } from "../klondike/table";
import * as r from "./rules";

interface Hand { ids: number[]; bet: number; done: boolean; split: boolean; doubled: boolean; aces: boolean; gave?: number; gone?: boolean }
interface Round { hands: Hand[]; dealer: number[]; at: number; phase: "insure" | "play" | "dealer" | "paid"; insured: number; hole: boolean }
interface Quiz { asked: number; right: number; open: { answer: number; choices: number[] } | null }
interface Saved { bank: number; bet: number; shoe: ShoeState; round: Round | null; used: number[]; hands: number; won: number; quiz: Quiz; show: boolean; best: number }

const DECKS: Record<string, number> = { "": 6, d1: 1, d2: 2, d8: 8, count: 6 };

export function start(api: Api): Handle {
  const decks = DECKS[api.variant] ?? 6, training = api.variant === "count", N = decks * 52;
  const sv = api.saved as Saved | null;
  const shoe = new Shoe(decks, sv?.shoe);
  let k: Saved = sv && Number.isFinite(sv.bank) && sv.shoe === shoe.s ? sv : { bank: START, bet: 25, shoe: shoe.s, round: null, used: [], hands: 0, won: 0, quiz: { asked: 0, right: 0, open: null }, show: false, best: START };
  k.shoe = shoe.s; k.quiz ??= { asked: 0, right: 0, open: null };
  // The table's faces are the shoe's order itself, so a new shuffle shows new faces on the same card bodies.
  const faces = shoe.s.order.slice();
  let timer = 0, busy = false, hint: r.Move | null = null, buttons: Button[] = [], said = "";
  const face = (id: number) => shoe.s.order[id];
  const cards = (ids: number[]) => ids.map(face);

  // ---- layout -------------------------------------------------------------------------------
  let W = 360, H = 640, w = 54, h = 78, dealerY = 70, handY = 330, shoeXY: [number, number] = [0, 0], trayXY: [number, number] = [0, 0];
  function layout() {
    W = api.width; H = api.height; w = Math.min(W / 6.4, H / 9.5, 88); h = w * 1.42;
    dealerY = Math.max(48, H * 0.09); handY = Math.min(H * 0.47, dealerY + h * 2.2); shoeXY = [W - w - 8, 8]; trayXY = [8, 8];
    table.size(w, h); room?.draw(W, H); show(true);
  }
  function spots(): Spot[] {
    const out: Spot[] = [], R = k.round, inRound = new Set<number>();
    if (R) {
      const n = R.dealer.length, gap = Math.min(w * 0.7, (W - 20 - w) / Math.max(1, n - 1));
      R.dealer.forEach((id, i) => { inRound.add(id); out[id] = { x: W / 2 - ((n - 1) * gap + w) / 2 + i * gap, y: dealerY, up: !(i === 1 && R.hole), z: 50 + i }; });
      const m = R.hands.length, span = Math.min(W - 16, m * (w * 1.9)), slot = span / m;
      R.hands.forEach((hand, j) => {
        const cx = W / 2 - span / 2 + slot * (j + 0.5), step = Math.min(w * 0.36, (slot - w) / Math.max(1, hand.ids.length - 1) + 2), down = h * 0.22;
        hand.ids.forEach((id, i) => { inRound.add(id); const turned = hand.doubled && i === 2; out[id] = { x: cx - w / 2 + (turned ? w * 0.15 : i * Math.min(step, w * 0.3)), y: handY + i * down + (j === R.at && R.phase === "play" && m > 1 ? -8 : 0), up: true, z: 100 + i + j * 10, dim: R.phase === "play" && m > 1 && j !== R.at }; });
      });
    }
    for (let id = 0; id < N; id++) { if (inRound.has(id)) continue; if (id < shoe.s.at) out[id] = { x: trayXY[0], y: trayXY[1], up: false, z: 1, hide: id < shoe.s.at - 1 }; else out[id] = { x: shoeXY[0], y: shoeXY[1], up: false, z: 2, hide: id !== shoe.s.at }; }
    return out;
  }
  function show(now = false) { table.show(spots(), { now, delay: () => 0 }); bar(); table.wake(); }

  const table = new Table(api, faces, {
    lift: () => [], drops: () => [],
    tap(_c, x, y) { if (api.paused) return; const b = hitButton(buttons, x, y); if (b) b.act(); else if (k.round?.phase === "paid" && !busy) next(); },
  });
  // A real table under the cards, where the phone can draw one.
  const room = CasinoRoom.make(api.host, table.canvas, { felt: "#0E5A3C" }); if (room) table.bare = true;

  // ---- drawing on the felt ------------------------------------------------------------------
  const runCount = () => { let n = 0; const R = k.round; for (let id = 0; id < shoe.s.at; id++) { if (R && R.hole && R.dealer[1] === id) continue; n += hiLo(face(id)); } return n; };
  const trueCount = () => runCount() / Math.max(0.5, Math.round(shoe.decksLeft * 2) / 2);
  table.under = (c) => {
    c.save(); c.fillStyle = "rgba(255,235,170,.28)"; c.font = "700 12px Figtree"; c.textAlign = "center"; c.textBaseline = "middle";
    const y = dealerY + h + 38; c.fillText("BLACKJACK PAYS 3 TO 2", W / 2, y); c.font = "600 10px Figtree"; c.fillText(`DEALER STANDS ON ALL 17s  ·  INSURANCE PAYS 2 TO 1  ·  ${decks} DECK${decks > 1 ? "S" : ""}`, W / 2, y + 15);
    c.strokeStyle = "rgba(255,235,170,.2)"; c.lineWidth = 1.5; c.beginPath(); c.ellipse(W / 2, handY - 40, W * 0.62, h * 1.2, 0, 0.15, Math.PI - 0.15); c.stroke(); c.restore();
  };
  table.over = (c) => {
    const R = k.round, S = api.look.scheme;
    c.textAlign = "center"; c.textBaseline = "middle";
    if (R) {
      const d = R.hole ? r.total([face(R.dealer[0])]) : r.total(cards(R.dealer)); pill(c, W / 2, dealerY + h + 4 - 26 + 18, `${R.hole ? "Shows " : ""}${d.soft && d.n < 21 && !R.hole ? "soft " : ""}${d.n}`, d.n > 21 ? "#FF7A8A" : "#fff");
      const m = R.hands.length, span = Math.min(W - 16, m * (w * 1.9)), slot = span / m;
      R.hands.forEach((hand, j) => {
        const cx = W / 2 - span / 2 + slot * (j + 0.5), t = r.total(cards(hand.ids)), low = handY + (hand.ids.length - 1) * h * 0.22 + h + 14;
        const tag = hand.gone ? "Surrendered" : t.n > 21 ? `Bust ${t.n}` : r.isBlackjack(cards(hand.ids)) && !hand.split ? "Blackjack" : `${t.soft && t.n < 21 ? "soft " : ""}${t.n}`;
        pill(c, cx, low, tag, t.n > 21 ? "#FF7A8A" : j === R.at && R.phase === "play" ? "#FFE27A" : "#fff");
        drawStack(c, cx, handY - 24, Math.min(14, w * 0.24), hand.bet);
        if (R.phase === "paid" && hand.gave !== undefined) { const net = hand.gave - hand.bet; c.font = "800 15px Figtree"; c.fillStyle = net > 0 ? "#7CF29C" : net < 0 ? "#FF8A9B" : "#E8E4DA"; c.fillText(net > 0 ? `+${money(net)}` : net < 0 ? `−${money(-net)}` : "Push", cx, low + 22); }
      });
      if (R.insured) { c.font = "600 11px Figtree"; c.fillStyle = "#E8C35A"; c.fillText(`Insured ${money(R.insured)}`, W / 2, handY - 50); }
    }
    // The bank and the bet, and the count when asked for.
    c.font = "700 14px Figtree"; c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(`Chips ${money(k.bank)}`, 10, H - 16);
    c.textAlign = "right"; c.fillStyle = S.soft; c.font = "600 11px Figtree"; c.fillText(`Shoe ${shoe.left} cards · shuffle ${shoe.s.shuffles}`, W - 10, H - 16);
    if (!R) { drawStack(c, W / 2, handY + h * 0.2, Math.min(20, w * 0.34), k.bet); c.textAlign = "center"; c.font = "600 13px Figtree"; c.fillStyle = S.soft; c.fillText(k.bank < 5 ? "Out of chips. Buy more with gems." : "Tap chips to bet, then deal", W / 2, handY - 30); }
    if (training && k.show) { c.textAlign = "left"; c.font = "800 15px Figtree"; c.fillStyle = "#9FE8FF"; const rc = runCount(), tc = trueCount(); c.fillText(`Running ${rc > 0 ? "+" : ""}${rc}   True ${tc > 0 ? "+" : ""}${tc.toFixed(1)}`, 10, dealerY + h + 52); c.font = "600 11px Figtree"; c.fillText(tc >= 2 ? "Count is high: bet more" : tc <= -1 ? "Count is low: bet the least" : "Count is neutral", 10, dealerY + h + 70); }
    if (training && k.quiz.open) { c.textAlign = "center"; c.font = "800 16px Figtree"; c.fillStyle = "#9FE8FF"; c.fillText("Quick check: what is the running count?", W / 2, handY + h * 0.2 - 20); }
    if (hint && R?.phase === "play") { c.textAlign = "center"; c.font = "800 14px Figtree"; c.fillStyle = "#FFE27A"; c.fillText(`Basic strategy: ${hint}`, W / 2, handY - 70); }
    drawButtons(c, buttons);
  };
  function pill(c: CanvasRenderingContext2D, x: number, y: number, text: string, col: string) { c.font = "800 13px Figtree"; const tw = c.measureText(text).width + 16; c.fillStyle = "rgba(0,0,0,.55)"; c.beginPath(); c.roundRect(x - tw / 2, y - 11, tw, 22, 11); c.fill(); c.fillStyle = col; c.textAlign = "center"; c.fillText(text, x, y + 1); }

  // ---- buttons ------------------------------------------------------------------------------
  function bar() {
    const R = k.round, y = H - 100;
    if (training && k.quiz.open) { const q = k.quiz.open; buttons = row(q.choices.map((n) => ({ label: `${n > 0 ? "+" : ""}${n}`, act: () => answer(n) })), W, y, 44); }
    else if (!R) {
      const chips = row([5, 25, 100, 500].map((v) => ({ label: "", chip: v, off: k.bet + v > k.bank, act: () => addBet(v) })), W, y - 56, 48, 14, 48);
      const acts = k.bank < 5 && k.bet === 0 ? row([{ label: buyLabel(), strong: true, off: !canBuy(), act: refill }], W, y, 44, 6, 260) : row([{ label: "Clear", off: !k.bet, act: () => { k.bet = 0; api.sound("deselect", 0.4); save(); bar(); } }, { label: `Deal ${money(k.bet)}`, strong: true, off: k.bet < 5 || k.bet > k.bank || busy, act: deal }], W, y, 44);
      buttons = [...chips, ...acts];
    } else if (R.phase === "insure") buttons = row([{ label: `Insure ${money(Math.floor(R.hands[0].bet / 2))}`, off: k.bank < Math.floor(R.hands[0].bet / 2), act: () => insure(true) }, { label: "No insurance", strong: true, act: () => insure(false) }], W, y, 44, 6, 160);
    else if (R.phase === "play" && !busy) {
      const hand = R.hands[R.at], two = hand.ids.length === 2, cs = cards(hand.ids);
      buttons = row([
        { label: "Hit", act: () => move("hit") }, { label: "Stand", strong: true, act: () => move("stand") },
        { label: "Double", off: !two || k.bank < hand.bet || hand.aces, act: () => move("double") },
        { label: "Split", off: !r.canSplit(cs, R.hands.length) || k.bank < hand.bet || (hand.aces && hand.split), act: () => move("split") },
        { label: "Give up", off: !two || R.hands.length > 1, act: () => move("surrender") },
      ], W, y, 44, 5, 90);
    } else if (R.phase === "paid" && !busy) buttons = row([{ label: "Next hand", strong: true, act: next }], W, y, 44, 6, 200);
    else buttons = [];
    const tools: Parameters<Api["tools"]>[0] = [{ icon: "hint", label: "Hint", off: R?.phase !== "play" || busy, act: () => { const R2 = k.round; if (!R2 || R2.phase !== "play") return; const hd = R2.hands[R2.at]; hint = r.basic(cards(hd.ids), face(R2.dealer[0]), opts(hd)); api.sound("hint"); api.hinted(); table.wake(); } }];
    tools.push({ icon: "plus" as const, label: `+${money(BUY.chips)} · ${BUY.gems} gems`, off: !canBuy(), act: () => { if (!buyChips()) return; k.bank += BUY.chips; sfx.magic(2); save(); bar(); } });
    if (training) tools.push({ icon: "eye", label: k.show ? "Hide count" : "Show count", act: () => { k.show = !k.show; save(); bar(); table.wake(); } });
    const key = JSON.stringify(tools.map((t) => [t.label, t.off])) + canBuy(); if (key !== said) { said = key; api.tools(tools); }
    api.status(training ? `Quiz ${k.quiz.right}/${k.quiz.asked}` : `${k.hands} hand${k.hands === 1 ? "" : "s"}`);
    table.wake();
  }
  const opts = (hd: Hand) => ({ double: hd.ids.length === 2 && k.bank >= hd.bet && !hd.aces, split: r.canSplit(cards(hd.ids), k.round!.hands.length) && k.bank >= hd.bet && !(hd.aces && hd.split), surrender: hd.ids.length === 2 && k.round!.hands.length === 1 });
  function save() { k.best = Math.max(k.best, k.bank); api.save(k); api.score(k.best); }
  function addBet(v: number) { if (k.bet + v > k.bank) { api.sound("blocked", 0.4); return; } k.bet += v; sfx.tray(true); save(); bar(); }
  function refill() { if (!buyChips()) return; k.bank += BUY.chips; k.bet = 25; sfx.magic(2); api.say(`+${money(BUY.chips)} chips`, W / 2, handY, 4); save(); bar(); }

  // ---- the round ----------------------------------------------------------------------------
  const sync = () => { k.shoe = shoe.s; faces.splice(0, faces.length, ...shoe.s.order); };
  const draw = () => { const was = shoe.s, { id } = shoe.next(); if (shoe.s !== was) sync(); return id; };
  function later(ms: number, f: () => void) { busy = true; bar(); timer = window.setTimeout(() => { timer = 0; busy = false; f(); }, api.look.calm ? 40 : ms); }
  function deal() {
    if (busy || k.bet < 5 || k.bet > k.bank) return;
    if (shoe.due) { shoe.reshuffle(); sync(); table.place(shoeXY[0], shoeXY[1]); sfx.stir(); api.notice(`Cut card reached: a fresh shuffle of ${decks} deck${decks > 1 ? "s" : ""}.`); }
    else api.notice("");
    k.bank -= k.bet; hint = null;
    const R: Round = { hands: [{ ids: [], bet: k.bet, done: false, split: false, doubled: false, aces: false }], dealer: [], at: 0, phase: "play", insured: 0, hole: true };
    k.round = R; busy = true;
    const order: (() => void)[] = [() => R.hands[0].ids.push(draw()), () => R.dealer.push(draw()), () => R.hands[0].ids.push(draw()), () => R.dealer.push(draw())];
    let i = 0;
    const step = () => { order[i++](); sfx.pick(i); show(); save(); if (i < order.length) later(260, step); else later(300, afterDeal); };
    step();
  }
  function afterDeal() {
    const R = k.round!, up = face(R.dealer[0]);
    if (up % 13 === 0 && k.bank >= 0) { R.phase = "insure"; save(); bar(); return; }
    peek();
  }
  function insure(yes: boolean) { const R = k.round!; if (yes) { R.insured = Math.floor(R.hands[0].bet / 2); k.bank -= R.insured; sfx.tray(); } R.phase = "play"; peek(); }
  function peek() {
    const R = k.round!, up = r.value(face(R.dealer[0])), dbj = r.isBlackjack(cards(R.dealer));
    if ((up === 11 || up === 10) && dbj) { R.hole = false; show(); if (R.insured) { k.bank += R.insured * 3; api.say("Insurance pays", W / 2, dealerY + h + 30, 4); } api.say("Dealer blackjack", W / 2, dealerY + h / 2, 2); settle(); return; }
    if (up === 11) api.notice(R.insured ? "No dealer blackjack: insurance lost." : "No dealer blackjack.");
    if (r.isBlackjack(cards(R.hands[0].ids))) { R.hands[0].done = true; api.say("Blackjack!", W / 2, handY - 40, 4); sfx.made(); dealerTurn(); return; }
    R.phase = "play"; save(); bar();
  }
  function move(m: r.Move) {
    const R = k.round; if (!R || R.phase !== "play" || busy) return; const hand = R.hands[R.at]; hint = null;
    if (m === "hit") { hand.ids.push(draw()); sfx.pick(hand.ids.length); show(); const t = r.total(cards(hand.ids)).n; if (t > 21) { api.say("Bust", W / 2, handY - 20, 2); sfx.nope(); hand.done = true; later(450, nextHand); } else if (t === 21) { hand.done = true; later(350, nextHand); } else save(); }
    else if (m === "stand") { hand.done = true; api.sound("select", 0.4); nextHand(); }
    else if (m === "double") { if (k.bank < hand.bet) return; k.bank -= hand.bet; hand.bet *= 2; hand.doubled = true; hand.ids.push(draw()); sfx.tray(true); show(); hand.done = true; later(500, nextHand); }
    else if (m === "split") {
      if (!r.canSplit(cards(hand.ids), R.hands.length) || k.bank < hand.bet) return; k.bank -= hand.bet;
      const aces = face(hand.ids[0]) % 13 === 0, other: Hand = { ids: [hand.ids.pop()!], bet: hand.bet, done: false, split: true, doubled: false, aces };
      hand.split = true; hand.aces = aces; R.hands.splice(R.at + 1, 0, other); sfx.swap(); show();
      later(260, () => { hand.ids.push(draw()); show(); later(260, () => { other.ids.push(draw()); show(); if (aces) { hand.done = other.done = true; later(350, nextHand); } else { if (r.total(cards(hand.ids)).n === 21) { hand.done = true; nextHand(); } else { save(); bar(); } } }); });
    } else if (m === "surrender") { hand.gone = true; hand.done = true; k.bank += Math.floor(hand.bet / 2); api.say("Half back", W / 2, handY - 20, 7); dealerTurn(); }
  }
  function nextHand() {
    const R = k.round!; const i = R.hands.findIndex((hd) => !hd.done);
    if (i >= 0) { R.at = i; const hd = R.hands[i]; if (hd.ids.length === 1) { hd.ids.push(draw()); show(); if (hd.aces) { hd.done = true; later(300, nextHand); return; } if (r.total(cards(hd.ids)).n === 21) { hd.done = true; later(300, nextHand); return; } } save(); bar(); show(); return; }
    dealerTurn();
  }
  function dealerTurn() {
    const R = k.round!; R.phase = "dealer"; R.hole = false; show(); sfx.swap();
    const live = R.hands.some((hd) => !hd.gone && r.total(cards(hd.ids)).n <= 21 && !(r.isBlackjack(cards(hd.ids)) && !hd.split));
    const step = () => { if (live && r.dealerHits(cards(R.dealer))) { R.dealer.push(draw()); sfx.pick(R.dealer.length); show(); later(480, step); } else settle(); };
    later(500, step);
  }
  function settle() {
    const R = k.round!; R.phase = "paid"; R.hole = false; let net = 0;
    for (const hd of R.hands) { hd.gave = hd.gone ? Math.floor(hd.bet / 2) : r.payout(cards(hd.ids), cards(R.dealer), hd.split) * hd.bet; if (!hd.gone) k.bank += hd.gave; net += hd.gave - hd.bet; }
    k.hands++; if (net > 0) { k.won++; sfx.win(); api.burst(W / 2, handY, 4, Math.min(2, 0.6 + net / Math.max(1, k.bet) * 0.3)); api.chime(8); } else if (net < 0) sfx.lose(); else api.sound("deselect", 0.5);
    if (net > 0 && k.hands % 3 === 0) api.reward(4, 1, W / 2, handY);
    if (r.bust(cards(R.dealer))) api.say("Dealer busts", W / 2, dealerY + h / 2, 4);
    if (k.bet > k.bank) k.bet = Math.max(0, Math.min(k.bet, Math.floor(k.bank / 5) * 5));
    show(); save(); bar();
    // In training, a quick count check now and then.
    if (training && k.hands % 2 === 0) later(900, ask);
  }
  function ask() { const rc = runCount(), set = new Set([rc]); while (set.size < 4) set.add(rc + [-3, -2, -1, 1, 2, 3][Math.floor(Math.random() * 6)]); k.quiz.open = { answer: rc, choices: [...set].sort((a, b) => a - b) }; save(); bar(); }
  function answer(n: number) { const q = k.quiz.open!; k.quiz.asked++; if (n === q.answer) { k.quiz.right++; sfx.made(); api.say("Right!", W / 2, handY, 4); } else { sfx.nope(); api.say(`It was ${q.answer > 0 ? "+" : ""}${q.answer}`, W / 2, handY, 2); } k.quiz.open = null; save(); bar(); }
  function next() { if (busy || k.round?.phase !== "paid") return; k.round = null; show(); save(); bar(); }

  // Carry on where things were. A round cut off mid-deal goes on from its saved cards.
  layout();
  if (k.round && k.round.phase === "dealer") dealerTurn();
  else if (k.round && k.round.phase === "play" && k.round.hands.every((hd) => hd.done)) dealerTurn();
  save(); bar();

  return {
    destroy() { clearTimeout(timer); room?.destroy(); table.destroy(); }, resize: layout, relook: () => show(true),
    demo(): Gesture | null {
      if (busy) return null; const R = k.round;
      if (training && k.quiz.open) { const b = buttons.find((x) => x.label === `${k.quiz.open!.answer > 0 ? "+" : ""}${k.quiz.open!.answer}`); return b ? [mid(b)] : null; }
      if (!R) { const deal = buttons.find((b) => b.label.startsWith("Deal") || b.label.startsWith("Buy ")); if (deal && !deal.off) return [mid(deal)]; const chip = buttons.find((b) => b.chip === 25 && !b.off) ?? buttons.find((b) => b.chip && !b.off); return chip ? [mid(chip)] : null; }
      if (R.phase === "insure") { const b = buttons.find((x) => x.label === "No insurance"); return b ? [mid(b)] : null; }
      if (R.phase === "play") { const hd = R.hands[R.at], m = r.basic(cards(hd.ids), face(R.dealer[0]), opts(hd)), name = { hit: "Hit", stand: "Stand", double: "Double", split: "Split", surrender: "Give up" }[m], b = buttons.find((x) => x.label === name && !x.off) ?? buttons.find((x) => x.label === "Stand"); return b ? [mid(b)] : null; }
      if (R.phase === "paid") { const b = buttons.find((x) => x.label === "Next hand"); return b ? [mid(b)] : null; }
      return null;
    },
  };
}
