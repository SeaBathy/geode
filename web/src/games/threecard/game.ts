// Three Card Poker: Ante and Play against the dealer, with the Pair Plus side bet. The dealer needs queen high to
// qualify. A fresh deck for each hand, shuffled from the secure random source and saved with the game.
import { CasinoRoom } from "../../arcade/casino3d";
import { BUY, buyChips, buyLabel, canBuy, type Button, drawButtons, drawStack, hitButton, mid, money, row, START } from "../../arcade/casino";
import { fairShuffle } from "../../arcade/fair";
import { rate3 } from "../../arcade/poker";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type Spot, Table } from "../klondike/table";

const PAIR_PLUS = [0, 1, 4, 6, 30, 40], ANTE_BONUS = [0, 0, 0, 1, 4, 5];
interface Saved { bank: number; ante: number; plus: number; order: number[] | null; phase: "bet" | "decide" | "done"; played: boolean; best: number; hands: number; note: string }
const qualifies = (s: number, cat: number) => cat > 0 || s >= rate3([11, 1, 2]).score; // queen high or better

export function start(api: Api): Handle {
  const sv = api.saved as Saved | null;
  let k: Saved = sv && Number.isFinite(sv.bank) ? sv : { bank: START, ante: 25, plus: 0, order: null, phase: "bet", played: false, best: START, hands: 0, note: "" };
  const faces = (k.order ?? Array.from({ length: 52 }, (_, i) => i)).slice();
  let buttons: Button[] = [], timer = 0;
  const me = () => [0, 2, 4].map((i) => k.order![i]), dealer = () => [1, 3, 5].map((i) => k.order![i]);
  let W = 360, H = 640, w = 60, h = 86, dy = 80, my = 380;
  function layout() { W = api.width; H = api.height; w = Math.min(W / 5, 90); h = w * 1.42; dy = Math.max(50, H * 0.08); my = Math.max(dy + h * 2.6, H * 0.5); table.size(w, h); room?.draw(W, H); show(true); }
  function spots(): Spot[] {
    const out: Spot[] = []; for (let id = 0; id < 52; id++) out[id] = { x: W / 2 - w / 2, y: -h * 1.5, up: false, z: 1, hide: true };
    if (!k.order) return out; const gap = w * 1.08;
    [0, 2, 4].forEach((id, j) => (out[id] = { x: W / 2 - gap * 1.5 + j * gap + (gap - w) / 2, y: my, up: true, z: 10 + j }));
    [1, 3, 5].forEach((id, j) => (out[id] = { x: W / 2 - gap * 1.5 + j * gap + (gap - w) / 2, y: dy, up: k.phase === "done" && k.played, z: 10 + j, dim: k.phase === "done" && !k.played }));
    return out;
  }
  function show(now = false) { table.show(spots(), { now, delay: (id) => id * 90 }); bar(); }
  const table = new Table(api, faces, { lift: () => [], drops: () => [], tap(_c, x, y) { if (api.paused) return; hitButton(buttons, x, y)?.act(); } });
  // A real table under the cards, where the phone can draw one.
  const room = CasinoRoom.make(api.host, table.canvas, { felt: "#2A1A55" }); if (room) table.bare = true;
  table.over = (c) => {
    c.textAlign = "center"; c.textBaseline = "middle";
    if (k.order) { const m = rate3(me()); c.font = "800 15px Figtree"; c.fillStyle = "#FFE27A"; c.fillText(m.name, W / 2, my + h + 16); if (k.phase === "done" && k.played) { const d = rate3(dealer()); c.fillStyle = "#fff"; c.fillText(`Dealer: ${d.name}${qualifies(d.score, d.cat) ? "" : " (doesn't qualify)"}`, W / 2, dy + h + 16); } }
    const by = my - 54; c.font = "700 11px Figtree"; c.fillStyle = "rgba(255,235,170,.7)";
    for (const [x, label, v] of [[W * 0.2, "PAIR PLUS", k.plus], [W * 0.5, "ANTE", k.ante], [W * 0.8, "PLAY", k.played ? k.ante : 0]] as const) { c.strokeStyle = "rgba(255,235,170,.35)"; c.lineWidth = 2; c.beginPath(); c.arc(x, by, 22, 0, 7); c.stroke(); c.fillStyle = "rgba(255,235,170,.7)"; c.fillText(label, x, by - 32); drawStack(c, x, by + 4, 12, v); }
    if (k.note) { c.font = "800 16px Figtree"; c.fillStyle = k.note.startsWith("+") ? "#7CF29C" : k.note.startsWith("−") ? "#FF8A9B" : "#fff"; c.fillText(k.note, W / 2, (dy + h + my - 54) / 2 + 8); }
    c.font = "600 10px Figtree"; c.fillStyle = "rgba(255,235,170,.3)"; c.fillText("DEALER QUALIFIES WITH QUEEN HIGH  ·  PAIR PLUS 1-4-6-30-40  ·  ANTE BONUS 1-4-5", W / 2, dy + h + 34);
    c.font = "700 14px Figtree"; c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(`Chips ${money(k.bank)}`, 12, H - 16);
    drawButtons(c, buttons);
  };
  function bar() {
    const y = H - 96;
    if (k.phase === "decide") buttons = row([{ label: "Fold", act: () => decide(false) }, { label: `Play ${money(k.ante)}`, strong: true, off: k.bank < k.ante, act: () => decide(true) }], W, y, 46, 8, 160);
    else if (!timer) {
      const steps = [5, 25, 100];
      buttons = [...row([...steps.map((v) => ({ label: `Ante ${v}`, strong: k.ante === v, act: () => { k.ante = v; sfx.tray(); api.save(k); bar(); } })), { label: k.plus ? `Plus ${k.plus}` : "Pair Plus", strong: k.plus > 0, act: () => { k.plus = k.plus ? 0 : k.ante; sfx.tray(true); api.save(k); bar(); } }], W, y - 50, 40, 5, 95),
        ...row([k.bank < 5 ? { label: buyLabel(), strong: true, off: !canBuy(), act: () => { if (!buyChips()) return; k.bank += BUY.chips; sfx.magic(2); api.save(k); bar(); } } : { label: `Deal ${money(k.ante + k.plus)}`, strong: true, off: k.ante + k.plus > k.bank, act: deal }], W, y, 46, 6, 220)];
    } else buttons = [];
    api.status(`${k.hands} hand${k.hands === 1 ? "" : "s"}`); api.tools([{ icon: "plus" as const, label: `+${money(BUY.chips)} · ${BUY.gems} gems`, off: !canBuy(), act: () => { if (!buyChips()) return; k.bank += BUY.chips; sfx.magic(2); api.save(k); bar(); } }]); table.wake();
  }
  function deal() {
    if (timer || k.ante + k.plus > k.bank) return; k.bank -= k.ante + k.plus; k.order = fairShuffle(Array.from({ length: 52 }, (_, i) => i)); faces.splice(0, 52, ...k.order);
    k.phase = "decide"; k.played = false; k.note = ""; table.place(W / 2 - w / 2, -h * 1.5); sfx.stir(); api.save(k); show();
  }
  function decide(play: boolean) {
    if (k.phase !== "decide") return; const m = rate3(me()), d = rate3(dealer());
    let back = 0, net = 0;
    if (k.plus) back += m.cat > 0 ? k.plus * (PAIR_PLUS[m.cat] + 1) : 0;
    if (play) {
      k.bank -= k.ante; k.played = true; back += k.ante * ANTE_BONUS[m.cat];
      if (!qualifies(d.score, d.cat)) back += k.ante * 2 + k.ante; // ante wins, play pushes
      else if (m.score > d.score) back += k.ante * 4; else if (m.score === d.score) back += k.ante * 2;
    }
    net = back - (k.ante + k.plus + (play ? k.ante : 0)); k.bank += back; k.phase = "done"; k.hands++; k.best = Math.max(k.best, k.bank);
    k.note = net > 0 ? `+${money(net)}` : net < 0 ? `−${money(-net)}` : "Push";
    show(); api.save(k); api.score(k.best);
    timer = window.setTimeout(() => { timer = 0; if (net > 0) { sfx.win(); api.burst(W / 2, my, 4, Math.min(2, 0.6 + net / 100)); api.chime(8); if (net >= 100) api.reward(4, 1, W / 2, my); } else if (net < 0) sfx.lose(); bar(); }, 500);
    bar();
  }
  layout(); api.score(k.best);

  return {
    destroy() { clearTimeout(timer); room?.destroy(); table.destroy(); }, resize: layout, relook: () => show(true),
    demo(): Gesture | null {
      if (timer) return null;
      if (k.phase === "decide") { const m = rate3(me()), qh = rate3([11, 5, 3]).score; const b = buttons.find((x) => (m.score >= qh ? x.label.startsWith("Play") : x.label === "Fold") && !x.off) ?? buttons[0]; return [mid(b)]; }
      const b = buttons.find((x) => x.label.startsWith("Deal") || x.label.startsWith("Buy ")); return b && !b.off ? [mid(b)] : [mid(buttons[0])];
    },
  };
}
