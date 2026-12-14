// Texas Hold'em at a table of up to five: you and computer players, no-limit, blinds 10 and 20. Play chips only.
import { CasinoRoom } from "../../arcade/casino3d";
import { type Button, drawButtons, drawChip, drawStack, hitButton, mid, money, row, START } from "../../arcade/casino";
import { rate } from "../../arcade/poker";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type Spot, Table } from "../klondike/table";
import * as r from "./rules";

const NAMES = ["Amber", "Jasper", "Opal", "Onyx", "Garnet", "Topaz", "Beryl", "Coral", "Flint", "Pearl", "Quartz", "Slate"];
interface Saved { stacks: number[]; names: string[]; button: number; hand: r.Hand | null; hands: number; best: number; won: number; next: number }

export function start(api: Api): Handle {
  const style: r.Style = api.variant === "hard" ? "hard" : "easy", seatsN = api.variant === "duel" ? 2 : 5;
  const sv = api.saved as Saved | null;
  let k: Saved = sv && Array.isArray(sv.stacks) && sv.stacks.length === seatsN ? sv : { stacks: Array(seatsN).fill(START), names: ["You", ...NAMES.slice(0, seatsN - 1)], button: 0, hand: null, hands: 0, best: START, won: 0, next: seatsN - 1 };
  const faces = (k.hand?.order ?? Array.from({ length: 52 }, (_, i) => i)).slice();
  let timer = 0, buttons: Button[] = [], tools = "", sizeIx = 0;
  const H_ = () => k.hand!;

  // ---- layout -------------------------------------------------------------------------------
  let W = 360, H = 640, w = 48, h = 68, boardY = 220, meY = 480, deck: [number, number] = [0, 0];
  const seatXY = (i: number): [number, number] => {
    const top = H * 0.05, side = boardY + h * 1.55;
    if (seatsN === 2) return i === 0 ? [W / 2, meY] : [W / 2, top];
    return [[W / 2, meY], [W * 0.14, side], [W * 0.27, top], [W * 0.73, top], [W * 0.86, side]][i] as [number, number];
  };
  function layout() {
    W = api.width; H = api.height; w = Math.min(W / 7.2, H / 11, 70); h = w * 1.42; boardY = Math.max(H * 0.3, H * 0.05 + h * 1.4 + 100); meY = H - 120 - h - 34; deck = [W / 2 - w / 2, boardY - h * 0.9];
    table.size(w, h); room?.draw(W, H); show(true);
  }
  function spots(): Spot[] {
    const out: Spot[] = [], hd = k.hand;
    for (let id = 0; id < 52; id++) out[id] = { x: deck[0], y: deck[1], up: false, z: 1, hide: true };
    if (!hd) return out;
    hd.seats.forEach((s, i) => {
      if (s.out) return; const [x, y] = seatXY(i), ids = r.holeIds(hd, i), me = i === 0, open = me || (hd.done && hd.result?.shown && !s.folded);
      ids.forEach((id, j) => { out[id] = s.folded && !me ? { x: deck[0], y: deck[1], up: false, z: 2, hide: true } : { x: me ? x - w * 1.05 + j * w * 1.1 : Math.min(W - w - 2, Math.max(2, x - w * 0.7 + j * w * 0.4)), y: me ? y : y + 6, up: !!open, z: 20 + j + i * 3, dim: s.folded && me }; });
    });
    const b = r.boardIds(hd), gap = Math.min(w * 1.08, (W - 16) / 5);
    b.forEach((id, j) => { out[id] = { x: W / 2 - (5 * gap) / 2 + j * gap + (gap - w) / 2, y: boardY, up: true, z: 40 + j }; });
    return out;
  }
  function show(now = false) { table.show(spots(), { now }); bar(); }
  const table = new Table(api, faces, { lift: () => [], drops: () => [], tap(_c, x, y) { if (api.paused) return; const b = hitButton(buttons, x, y); if (b) b.act(); } });
  // A real table under the cards, where the phone can draw one.
  const room = CasinoRoom.make(api.host, table.canvas, { felt: "#0E4A5A" }); if (room) table.bare = true;

  // ---- drawing ------------------------------------------------------------------------------
  table.under = (c) => {
    c.save(); c.strokeStyle = "rgba(255,235,170,.22)"; c.lineWidth = 2; c.beginPath(); c.roundRect(W * 0.08, boardY - h * 0.55, W * 0.84, h * 2.1, h); c.stroke();
    c.fillStyle = "rgba(255,235,170,.25)"; c.font = "700 11px Figtree"; c.textAlign = "center"; c.fillText(`NO LIMIT HOLD'EM  ·  BLINDS ${r.SB}/${r.BB}`, W / 2, boardY + h * 1.35); c.restore();
  };
  table.over = (c) => {
    const hd = k.hand; c.textAlign = "center"; c.textBaseline = "middle";
    if (hd) {
      hd.seats.forEach((s, i) => {
        if (s.out) return; const [x, y] = seatXY(i), me = i === 0, ty = me ? y + h + 14 : y + h + 18, turn = !hd.done && hd.turn === i;
        c.fillStyle = turn ? "rgba(255,215,120,.95)" : "rgba(0,0,0,.6)"; c.beginPath(); c.roundRect(x - 50, ty - 15, 100, 30, 10); c.fill();
        c.fillStyle = turn ? "#2A1A00" : s.folded ? "#9AA" : "#fff"; c.font = "700 12px Figtree"; c.fillText(`${s.name}`, x, ty - 6); c.font = "600 11px Figtree"; c.fillText(money(s.stack), x, ty + 7);
        if (hd.button === i) { c.fillStyle = "#fff"; c.beginPath(); c.arc(x + 58, ty, 9, 0, 7); c.fill(); c.fillStyle = "#222"; c.font = "800 10px Figtree"; c.fillText("D", x + 58, ty + 1); }
        if (s.last) { c.font = "800 11px Figtree"; const tw = c.measureText(s.last).width + 12, by = me ? y - 16 : ty + 26; c.fillStyle = s.last === "Fold" ? "rgba(120,40,50,.85)" : "rgba(30,60,110,.9)"; c.beginPath(); c.roundRect(x - tw / 2, by - 10, tw, 20, 10); c.fill(); c.fillStyle = "#fff"; c.fillText(s.last, x, by + 1); }
        if (s.bet > 0) { const bx = x + (W / 2 - x) * 0.35, byy = me ? y - 34 : y + (boardY - y) * 0.45; drawChip(c, bx, byy, 9, s.bet); c.fillStyle = "#fff"; c.font = "700 11px Figtree"; c.fillText(money(s.bet), bx, byy + 17); }
        if (hd.done && hd.result) { const got = hd.result.won[i]; if (got > 0) { c.fillStyle = "#7CF29C"; c.font = "800 14px Figtree"; c.fillText(`+${money(got)}`, x, me ? y - 52 : ty + 46); if (hd.result.shown) { c.font = "700 11px Figtree"; c.fillText(rate([...r.hole(hd, i), ...r.board(hd)]).name, x, me ? y - 68 : ty + 60); } } }
      });
      drawStack(c, W / 2, boardY + h * 1.7, 12, r.pot(hd) - hd.seats.reduce((a, s) => a + s.bet, 0));
      if (hd.street > 0 && !hd.seats[0].folded) { c.fillStyle = "#FFE27A"; c.font = "800 13px Figtree"; c.fillText(rate([...r.hole(hd, 0), ...r.board(hd)]).name, W / 2, meY - 52); }
    } else { c.fillStyle = "#fff"; c.font = "700 15px Figtree"; c.fillText("Deal a hand", W / 2, boardY + h / 2); }
    drawButtons(c, buttons);
  };

  // ---- buttons and turns -------------------------------------------------------------------
  const mine = () => !!k.hand && !k.hand.done && k.hand.turn === 0 && !timer;
  function bar() {
    const hd = k.hand, y = H - 96;
    if (!hd || hd.done) buttons = timer ? [] : row([{ label: k.stacks[0] <= 0 ? "Free refill" : hd ? "Next hand" : "Deal", strong: true, act: next }], W, y + 46, 44, 6, 200);
    else if (mine()) {
      const s = hd.seats[0], call = r.toCall(hd, 0), p = r.pot(hd), most = s.bet + s.stack, sizes = [Math.max(r.minRaiseTo(hd), hd.high + Math.round(p / 2 / 10) * 10), Math.max(r.minRaiseTo(hd), hd.high + Math.round(p / 10) * 10), Math.max(r.minRaiseTo(hd), hd.high * 3)].map((v) => Math.min(v, most));
      const can = most > hd.high;
      buttons = [
        ...row([{ label: `½ pot ${money(sizes[0])}`, off: !can, act: () => play({ k: "raise", to: sizes[0] }) }, { label: `Pot ${money(sizes[1])}`, off: !can, act: () => play({ k: "raise", to: sizes[1] }) }, { label: `All in ${money(most)}`, off: !can, act: () => play({ k: "raise", to: most }) }], W, y, 40, 6, 130),
        ...row([{ label: "Fold", off: call === 0, act: () => play({ k: "fold" }) }, { label: call === 0 ? "Check" : `Call ${money(call)}`, strong: true, act: () => play({ k: "call" }) }], W, y + 46, 44, 6, 160),
      ];
      void sizeIx;
    } else buttons = [];
    const key = `${mine()}`; if (key !== tools) { tools = key; api.tools([{ icon: "hint", label: "Odds", off: !mine(), act: odds }]); }
    api.status(`${k.hands} hand${k.hands === 1 ? "" : "s"}`);
    table.wake();
  }
  function odds() { if (!mine()) return; const hd = H_(), eq = r.equity(hd, 0, 600, Math.random), call = r.toCall(hd, 0), need = call / Math.max(1, r.pot(hd) + call); api.hinted(); api.notice(`You win about ${Math.round(eq * 100)}% of the time from here${call ? `; calling needs ${Math.round(need * 100)}%` : ""}.`); }
  function save() { k.stacks = k.hand ? k.hand.seats.map((s) => s.stack + (k.hand!.done ? 0 : 0)) : k.stacks; k.best = Math.max(k.best, k.hand ? k.hand.seats[0].stack + (k.hand.done ? 0 : k.hand.seats[0].put) : k.stacks[0]); api.save(k); api.score(k.best); }
  function play(a: r.Act) {
    if (!mine()) return; const hd = H_(), was = hd.street;
    r.act(hd, a); sound(a); api.notice(""); after(was);
  }
  function sound(a: r.Act) { if (a.k === "fold") api.sound("deselect", 0.5); else if (a.k === "call") sfx.tray(); else sfx.tray(true); }
  function after(was: number) {
    const hd = H_(); save(); show();
    if (hd.street !== was && !hd.done) sfx.pick(hd.street);
    if (hd.done) { settle(); return; }
    if (hd.turn !== 0) wait(700, bot);
    else if (hd.seats[0].allIn || hd.seats[0].folded) wait(500, bot);
  }
  function wait(ms: number, f: () => void) { timer = window.setTimeout(() => { timer = 0; f(); }, api.look.calm ? 60 : ms); bar(); }
  function bot() { const hd = H_(); if (hd.done || hd.turn === 0) { bar(); return; } const was = hd.street, a = r.think(hd, hd.turn, style, Math.random); r.act(hd, a); sound(a); after(was); }
  function settle() {
    const hd = H_(), res = hd.result!, mine0 = res.won[0];
    k.stacks = hd.seats.map((s) => s.stack); k.hands++;
    if (mine0 > 0) { const net = mine0 - hd.seats[0].put; if (net > 0) { k.won++; sfx.win(); api.burst(W / 2, meY, 4, Math.min(2, 0.6 + net / 200)); api.chime(9); if (net >= 100) api.reward(4, 1, W / 2, meY); } } else if (!hd.seats[0].folded) sfx.lose();
    show(); save(); bar();
  }
  function next() {
    if (timer) return;
    // Busted players leave and new ones sit down; you get a free refill.
    let stacks = k.hand ? k.hand.seats.map((s) => s.stack) : k.stacks;
    if (stacks[0] <= 0) { stacks[0] = START; sfx.magic(2); api.say("Fresh chips", W / 2, meY, 4); }
    stacks = stacks.map((v, i) => { if (i && v <= 0) { k.names[i] = NAMES[k.next++ % NAMES.length]; return START; } return v; });
    k.stacks = stacks; k.button = (k.button + 1) % seatsN;
    k.hand = r.deal(stacks, k.names, k.button); faces.splice(0, 52, ...k.hand.order); table.place(deck[0], deck[1]);
    sfx.stir(); save(); show();
    if (k.hand.turn !== 0) wait(600, bot);
  }

  layout();
  if (k.hand && !k.hand.done && k.hand.turn !== 0) wait(600, bot);
  bar();

  return {
    destroy() { clearTimeout(timer); room?.destroy(); table.destroy(); }, resize: layout, relook: () => show(true),
    demo(): Gesture | null {
      if (timer) return null; const hd = k.hand;
      if (!hd || hd.done) { const b = buttons[0]; return b ? [mid(b)] : null; }
      // A computer player's turn with nothing on the way is started again.
      if (!mine()) { if (!timer && !hd.done && hd.turn !== 0) wait(300, bot); return null; }
      const a = r.think(hd, 0, "easy", Math.random), want = a.k === "fold" ? "Fold" : a.k === "call" ? (r.toCall(hd, 0) ? "Call" : "Check") : "½ pot";
      const b = buttons.find((x) => x.label.startsWith(want) && !x.off) ?? buttons.find((x) => (x.label.startsWith("Check") || x.label.startsWith("Call")) && !x.off);
      return b ? [mid(b)] : null;
    },
  };
}
