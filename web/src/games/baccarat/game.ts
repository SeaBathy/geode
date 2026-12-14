// Punto Banco baccarat from an eight-deck shoe: bet on the Player, the Banker (5% commission) or a Tie (8 to 1).
// The shoe is shuffled from the secure random source, dealt in order to the cut card, and saved with the game.
import { CasinoRoom } from "../../arcade/casino3d";
import { BUY, buyChips, buyLabel, canBuy, type Button, drawButtons, drawStack, hitButton, mid, money, row, START } from "../../arcade/casino";
import { Shoe, type ShoeState } from "../../arcade/fair";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type Spot, Table } from "../klondike/table";

export const points = (cards: number[]) => cards.reduce((a, c) => a + (c % 13 >= 9 ? 0 : (c % 13) + 1), 0) % 10;
/** Whether the banker draws a third card, from the banker's total and the player's third card (or -1). */
export function bankerDraws(b: number, third: number): boolean {
  if (third < 0) return b <= 5; const t = third % 13 >= 9 ? 0 : (third % 13) + 1;
  if (b <= 2) return true; if (b === 3) return t !== 8; if (b === 4) return t >= 2 && t <= 7; if (b === 5) return t >= 4 && t <= 7; if (b === 6) return t === 6 || t === 7; return false;
}
type Side = "player" | "banker" | "tie";
interface Round { p: number[]; b: number[]; done: boolean; win: Side | null }
interface Saved { bank: number; bets: Record<Side, number>; shoe: ShoeState; round: Round | null; road: Side[]; best: number; hands: number }

export function start(api: Api): Handle {
  const sv = api.saved as Saved | null, shoe = new Shoe(8, sv?.shoe);
  let k: Saved = sv && Number.isFinite(sv.bank) && sv.shoe === shoe.s ? sv : { bank: START, bets: { player: 0, banker: 25, tie: 0 }, shoe: shoe.s, round: null, road: [], best: START, hands: 0 };
  const faces = shoe.s.order.slice(), N = 416;
  let buttons: Button[] = [], timer = 0, chip = 25;
  const face = (id: number) => shoe.s.order[id], cards = (ids: number[]) => ids.map(face);
  const sync = () => { k.shoe = shoe.s; faces.splice(0, faces.length, ...shoe.s.order); };
  const draw = () => { const was = shoe.s, { id } = shoe.next(); if (shoe.s !== was) sync(); return id; };

  let W = 360, H = 640, w = 54, h = 77, y0 = 140, zones: Record<Side, { x: number; y: number; w: number; h: number }> = { player: { x: 0, y: 0, w: 0, h: 0 }, banker: { x: 0, y: 0, w: 0, h: 0 }, tie: { x: 0, y: 0, w: 0, h: 0 } };
  function layout() {
    W = api.width; H = api.height; w = Math.min(W / 7.5, 76); h = w * 1.42; y0 = Math.max(60, H * 0.12);
    const zy = y0 + h * 1.9, zw = (W - 40) / 3; (["player", "tie", "banker"] as Side[]).forEach((s, i) => (zones[s] = { x: 14 + i * (zw + 6), y: zy, w: zw, h: Math.min(120, H * 0.17) }));
    table.size(w, h); room?.draw(W, H); show(true);
  }
  function spots(): Spot[] {
    const out: Spot[] = [], R = k.round, inR = new Set<number>();
    if (R) { const put = (ids: number[], cx: number) => ids.forEach((id, i) => { inR.add(id); out[id] = { x: cx - w * 1.05 + i * w * 0.72 + (i === 2 ? w * 0.2 : 0), y: y0 + (i === 2 ? h * 0.12 : 0), up: true, z: 10 + i }; }); put(R.p, W * 0.27); put(R.b, W * 0.73); }
    for (let id = 0; id < N; id++) if (!inR.has(id)) out[id] = id < shoe.s.at ? { x: 8, y: 8 - h, up: false, z: 1, hide: true } : { x: W - w - 8, y: 8 - h * 0.6, up: false, z: 2, hide: id !== shoe.s.at };
    return out;
  }
  function show(now = false) { table.show(spots(), { now }); bar(); }
  const table = new Table(api, faces, { lift: () => [], drops: () => [], tap(_c, x, y) {
    if (api.paused) return; const b = hitButton(buttons, x, y); if (b) { b.act(); return; }
    if (!k.round || k.round.done) for (const s of ["player", "banker", "tie"] as Side[]) { const z = zones[s]; if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) { bet(s); return; } }
  } });
  // A real table under the cards, where the phone can draw one.
  const room = CasinoRoom.make(api.host, table.canvas, { felt: "#4A1430" }); if (room) table.bare = true;
  const total = () => k.bets.player + k.bets.banker + k.bets.tie;
  function bet(s: Side) { if (timer) return; if (k.round?.done) k.round = null; if (total() + chip > k.bank) { api.sound("blocked", 0.4); return; } k.bets[s] += chip; sfx.tray(true); api.save(k); show(); }
  table.over = (c) => {
    const R = k.round; c.textAlign = "center"; c.textBaseline = "middle";
    for (const [s, label, pay] of [["player", "PLAYER", "1 to 1"], ["tie", "TIE", "8 to 1"], ["banker", "BANKER", "0.95 to 1"]] as const) {
      const z = zones[s], lit = R?.done && R.win === s;
      c.fillStyle = lit ? "rgba(255,226,122,.3)" : "rgba(0,0,0,.25)"; c.strokeStyle = lit ? "#FFE27A" : "rgba(255,235,170,.4)"; c.lineWidth = 2; c.beginPath(); c.roundRect(z.x, z.y, z.w, z.h, 12); c.fill(); c.stroke();
      c.fillStyle = s === "player" ? "#8FC2FF" : s === "banker" ? "#FF9AA8" : "#9FF0B5"; c.font = "800 14px Figtree"; c.fillText(label, z.x + z.w / 2, z.y + 16); c.fillStyle = "rgba(255,255,255,.6)"; c.font = "600 10px Figtree"; c.fillText(pay, z.x + z.w / 2, z.y + 32);
      drawStack(c, z.x + z.w / 2, z.y + z.h * 0.68, 12, k.bets[s]);
    }
    if (R) { c.font = "800 22px Figtree"; c.fillStyle = "#8FC2FF"; c.fillText(`${points(cards(R.p))}`, W * 0.27, y0 + h * 1.45); c.fillStyle = "#FF9AA8"; c.fillText(`${points(cards(R.b))}`, W * 0.73, y0 + h * 1.45); c.font = "700 11px Figtree"; c.fillStyle = "#fff"; c.fillText("PLAYER", W * 0.27, y0 - 14); c.fillText("BANKER", W * 0.73, y0 - 14);
      if (R.done && R.win) { c.font = "800 18px Figtree"; c.fillStyle = "#FFE27A"; c.fillText(R.win === "tie" ? "Tie" : `${R.win === "player" ? "Player" : "Banker"} wins`, W / 2, y0 + h * 1.45); } }
    // The bead road: the last results, as at the table.
    const rd = k.road.slice(-30), cell = Math.min(16, (W - 28) / 15), ry = zones.player.y + zones.player.h + 12;
    rd.forEach((s, i) => { const x = 14 + (i % 15) * cell + cell / 2, y = ry + Math.floor(i / 15) * cell + cell / 2; c.fillStyle = s === "player" ? "#3A7BD5" : s === "banker" ? "#D53A4E" : "#2FA05A"; c.beginPath(); c.arc(x, y, cell * 0.42, 0, 7); c.fill(); });
    c.font = "700 14px Figtree"; c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(`Chips ${money(k.bank)}`, 12, H - 16); c.textAlign = "right"; c.fillStyle = "rgba(255,255,255,.6)"; c.font = "600 11px Figtree"; c.fillText(`Shoe ${shoe.left} · shuffle ${shoe.s.shuffles}`, W - 12, H - 16);
    drawButtons(c, buttons);
  };
  function bar() {
    const y = H - 96, idle = !k.round || k.round.done;
    if (idle && !timer) buttons = [...row([5, 25, 100, 500].map((v) => ({ label: "", chip: v, strong: v === chip, act: () => { chip = v; sfx.tray(); bar(); } })), W, y - 50, 42, 14, 42),
      ...row(k.bank < 5 && !total() ? [{ label: buyLabel(), strong: true, off: !canBuy(), act: () => { if (!buyChips()) return; k.bank += BUY.chips; sfx.magic(2); api.save(k); bar(); } }] : [{ label: "Clear", off: !total(), act: () => { k.bets = { player: 0, banker: 0, tie: 0 }; api.save(k); show(); } }, { label: `Deal ${money(total())}`, strong: true, off: !total() || total() > k.bank, act: deal }], W, y, 44)];
    else buttons = [];
    api.tools([{ icon: "plus" as const, label: `+${money(BUY.chips)} · ${BUY.gems} gems`, off: !canBuy(), act: () => { if (!buyChips()) return; k.bank += BUY.chips; sfx.magic(2); api.save(k); bar(); } }]);
    api.status(`${k.hands} hand${k.hands === 1 ? "" : "s"}`); table.wake();
  }
  function later(ms: number, f: () => void) { timer = window.setTimeout(() => { timer = 0; f(); }, api.look.calm ? 40 : ms); bar(); }
  function deal() {
    if (timer || !total() || total() > k.bank) return;
    if (shoe.due) { shoe.reshuffle(); sync(); table.place(W - w - 8, 8 - h * 0.6); api.notice("Cut card reached: a fresh shuffle of eight decks."); sfx.stir(); } else api.notice("");
    k.bank -= total(); const R: Round = { p: [], b: [], done: false, win: null }; k.round = R;
    const steps = [() => R.p.push(draw()), () => R.b.push(draw()), () => R.p.push(draw()), () => R.b.push(draw())]; let i = 0;
    const step = () => { steps[i++](); sfx.pick(i); show(); api.save(k); if (i < steps.length) later(320, step); else later(500, third); };
    step();
  }
  function third() {
    const R = k.round!, p = points(cards(R.p)), b = points(cards(R.b));
    if (p >= 8 || b >= 8) { later(200, settle); return; }
    let pThird = -1;
    const bankerTurn = () => { if (bankerDraws(points(cards(R.b)), pThird)) { R.b.push(draw()); sfx.pick(6); show(); later(500, settle); } else later(200, settle); };
    if (p <= 5) { const id = draw(); R.p.push(id); pThird = face(id); sfx.pick(5); show(); later(550, bankerTurn); } else bankerTurn();
  }
  function settle() {
    const R = k.round!, p = points(cards(R.p)), b = points(cards(R.b)); R.done = true; R.win = p > b ? "player" : b > p ? "banker" : "tie";
    let back = 0; if (R.win === "tie") back = k.bets.tie * 9 + k.bets.player + k.bets.banker; else back = R.win === "player" ? k.bets.player * 2 : k.bets.banker * 1.95;
    back = Math.floor(back); k.bank += back; const net = back - total(); k.hands++; k.road.push(R.win); if (k.road.length > 60) k.road = k.road.slice(-60); k.best = Math.max(k.best, k.bank);
    if (net > 0) { sfx.win(); api.burst(W / 2, y0 + h, 4, Math.min(2, 0.6 + net / 100)); api.chime(8); if (net >= 100) api.reward(4, 1, W / 2, y0 + h); } else if (net < 0) sfx.lose();
    api.say(net > 0 ? `+${money(net)}` : net < 0 ? `−${money(-net)}` : "Push", W / 2, y0 + h * 2.2, net >= 0 ? 4 : 2);
    if (total() > k.bank) k.bets = { player: 0, banker: 0, tie: 0 };
    show(); api.save(k); api.score(k.best);
  }
  layout(); api.score(k.best);
  // A round cut off part way carries on from the cards it already has.
  if (k.round && !k.round.done) { const R = k.round; while (R.p.length < 2) R.p.push(draw()); while (R.b.length < 2) R.b.push(draw()); show();
    if (R.p.length === 2 && R.b.length === 2) later(300, third);
    else if (R.p.length === 3 && R.b.length === 2 && points(cards(R.p.slice(0, 2))) <= 5 && bankerDraws(points(cards(R.b)), face(R.p[2]))) later(300, () => { R.b.push(draw()); show(); later(400, settle); });
    else later(300, settle); }

  return {
    destroy() { clearTimeout(timer); room?.destroy(); table.destroy(); }, resize: layout, relook: () => show(true),
    demo(): Gesture | null { if (timer) return null; const b = buttons.find((x) => x.label.startsWith("Deal") || x.label.startsWith("Buy ")); if (b && !b.off) return [mid(b)]; const z = zones.banker; return [[z.x + z.w / 2, z.y + z.h / 2]]; },
  };
}
