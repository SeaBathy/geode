// Crazy Eights against one to three computer players, or two people on one phone. Rules are in rules.ts.
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemOf, inkOf, suitPath } from "../klondike/cards";
import { type Spot, Table } from "../klondike/table";
import * as r from "./rules";

interface Saved { seed: number; first: number; moves: number[] }
const SUITS = ["Spades", "Hearts", "Diamonds", "Clubs"];

export function start(api: Api): Handle {
  /** Two people on one phone: no computer, no gems, and the cards hide while the phone changes hands. */
  const friend = api.variant === "friend";
  const skill: r.Skill = api.variant === "hard" ? "hard" : api.variant === "medium" ? "medium" : "easy";
  const P = friend ? 2 : skill === "easy" ? 2 : skill === "medium" ? 3 : 4;
  const NAMES = friend ? ["Sapphire", "Ruby"] : ["You", "Amber", "Jade", "Opal"];
  const human = (p: number) => p === 0 || friend;
  const fresh = (): Saved => ({ seed: Math.floor(api.random() * 2 ** 31), first: runOf(runKey("eights", api.variant)).plays % P, moves: [] });
  const kept = api.saved as Saved | undefined;
  let k: Saved = kept && Number.isInteger(kept.seed) && Number.isInteger(kept.first) && kept.first >= 0 && kept.first < P && r.replay(P, kept.seed, kept.first, kept.moves) ? kept : fresh();
  let s = r.replay(P, k.seed, k.first, k.moves)!;
  if (r.over(s)) { k = fresh(); s = r.replay(P, k.seed, k.first, k.moves)!; }
  let over = false, thinking = 0, timer = 0, loaded = true, choosing = -1, curtain = friend && k.moves.length > 0, view = s.turn;

  let W = 360, H = 640, w = 56, h = 81, midY = 200, stock: [number, number] = [0, 0], pile: [number, number] = [0, 0], handY = 500, pickY = 400;
  function layout() {
    W = api.width; H = api.height;
    w = Math.min((W - 16) / 6, H / (1.45 * 4.8), 96); h = w * 1.45;
    midY = Math.max(h + 44, H * 0.4 - h / 2); stock = [W / 2 - w * 1.25, midY]; pile = [W / 2 + w * 0.25, midY];
    handY = H - h - 10; pickY = midY + h + 18;
    table.size(w, h); show(true);
  }
  /** The seat at the bottom of the screen: you, or in two-player games whoever is playing. */
  const bottom = () => (friend ? view : 0);
  const tops = () => Array.from({ length: P - 1 }, (_, i) => (bottom() + 1 + i) % P);
  const mine = () => !over && !thinking && !timer && !curtain && human(s.turn) && (!friend || s.turn === view);
  function handSpots(out: Spot[]) {
    const me = bottom(), hand = s.hands[me].slice().sort((a, b) => (r.suitOf(a) - r.suitOf(b)) * 13 + r.rankOf(a) - r.rankOf(b) || a - b);
    const can = mine() ? r.playable(s) : [], up = !curtain && (!friend || me === view);
    const per = Math.max(1, Math.floor((W - 16 - w) / (w * 0.42)) + 1), rows = hand.length > per ? 2 : 1, inRow = Math.ceil(hand.length / rows);
    hand.forEach((c, i) => {
      const row = Math.floor(i / inRow), j = i % inRow, n = Math.min(inRow, hand.length - row * inRow), gap = n > 1 ? Math.min(w * 1.06, (W - 16 - w) / (n - 1)) : 0;
      const x = W / 2 - ((n - 1) * gap + w) / 2 + j * gap, y = handY - (rows - 1 - row) * h * 0.55 - (can.includes(c) ? h * 0.14 : 0);
      out[c] = { x, y, up, z: 200 + row * 60 + j, dim: up && mine() && !can.includes(c) };
    });
  }
  function seatX(i: number) { return W * (i + 0.5) / (P - 1); }
  function spots(): Spot[] {
    const out: Spot[] = [];
    handSpots(out);
    tops().forEach((p, i) => {
      const hand = s.hands[p], n = hand.length, room = W / (P - 1) - 12, gap = n > 1 ? Math.min(w * 0.22, (room - w) / (n - 1)) : 0, x0 = seatX(i) - ((n - 1) * gap + w) / 2;
      hand.forEach((c, j) => { out[c] = { x: x0 + j * gap, y: 8, up: false, z: 300 + i * 60 + j }; });
    });
    s.pile.forEach((c, i) => { out[c] = { x: pile[0] + (((c * 37) % 7) - 3) * w * 0.025, y: pile[1] + (((c * 53) % 5) - 2) * w * 0.02, up: true, z: 100 + i, hide: i < s.pile.length - 3 }; });
    s.stock.forEach((c, i) => { const d = Math.min(4, s.stock.length - 1 - i); out[c] = { x: stock[0] - d * 1.2, y: stock[1] - d * 1.2, up: false, z: 10 + i, hide: d >= 4 }; });
    return out;
  }
  function show(now = false) { table.slots = [{ x: stock[0], y: stock[1] }, { x: pile[0], y: pile[1] }]; table.show(spots(), { now }); }
  const pick = (q: number): [number, number] => [W / 2 + (q - 1.5) * Math.min(70, W / 4.6), pickY + 26];

  const table = new Table(api, Array.from({ length: 52 }, (_, i) => i), {
    lift: () => [], drops: () => [],
    tap(c, x, y) {
      if (over || api.paused) return;
      if (curtain) { curtain = false; view = s.turn; api.sound("deal", 0.5); show(); bar(); return; }
      if (choosing >= 0) {
        const q = [0, 1, 2, 3].find((q) => Math.hypot(x - pick(q)[0], y - pick(q)[1]) < 30);
        if (q !== undefined) { const c8 = choosing; choosing = -1; act(c8 + 64 * q); return; }
        choosing = -1; table.wake();
        if (c < 0) return;
      }
      if (!mine()) return;
      if (s.stock.includes(c) || (c < 0 && Math.abs(x - stock[0] - w / 2) < w * 0.7 && Math.abs(y - stock[1] - h / 2) < h * 0.7)) {
        if (r.legal(s, r.DRAW)) act(r.DRAW); else if (r.legal(s, r.PASS)) act(r.PASS); else { api.sound("blocked", 0.5); api.notice("Something in your hand fits. Play it."); }
        return;
      }
      if (c < 0 || !s.hands[s.turn].includes(c)) return;
      if (!r.playable(s).includes(c)) { table.shake(c); api.sound("blocked", 0.5); return; }
      if (r.rankOf(c) === r.EIGHT) { choosing = c; api.sound("select", 0.6); api.notice("Pick the suit to call."); table.wake(); return; }
      act(c);
    },
  });
  table.over = (c) => {
    const S = api.look.scheme;
    c.textAlign = "center"; c.textBaseline = "middle";
    // Names and card counts.
    tops().forEach((p, i) => {
      const n = s.hands[p].length, y = 8 + h + 14, on = s.turn === p && !over;
      c.font = "700 14px Figtree"; c.fillStyle = on ? "#FFD779" : S.text; c.fillText(`${NAMES[p]} · ${n}`, seatX(i), y);
      if (n === 1 && !over) { c.font = "700 12px Figtree"; c.fillStyle = "#FF8A9B"; c.fillText("Last card!", seatX(i), y + 17); }
      else if (on && thinking) { c.font = "600 12px Figtree"; c.fillStyle = S.soft; c.fillText("Thinking…", seatX(i), y + 17); }
    });
    // The suit to follow, which matters most after an eight.
    const tx = pile[0] + w * 1.55, ty = pile[1] + h / 2, eight = r.rankOf(r.top(s)) === r.EIGHT;
    c.fillStyle = "#FBF8F0"; c.strokeStyle = eight ? "#FFD779" : "rgba(0,0,0,.15)"; c.lineWidth = eight ? 3 : 1; c.beginPath(); c.arc(tx, ty, 20, 0, 7); c.fill(); c.stroke();
    suitPath(c, s.suit, tx, ty, 11); c.fillStyle = inkOf(s.suit, api.look.colourblind); c.fill();
    if (eight) { c.font = "600 11px Figtree"; c.fillStyle = S.soft; c.fillText(SUITS[s.suit], tx, ty + 30); }
    c.font = "600 12px Figtree"; c.fillStyle = S.soft; c.fillText(s.stock.length ? `${s.stock.length}` : "", stock[0] + w / 2, stock[1] + h + 12);
    if (friend && !curtain && !over) { c.font = "700 15px Figtree"; c.fillStyle = "#FFD779"; c.fillText(`${NAMES[s.turn]} to play`, W / 2, handY - h * 0.75 - (s.hands[bottom()].length > 12 ? h * 0.55 : 0)); }
    if (choosing >= 0) for (let q = 0; q < 4; q++) {
      const [x, y] = pick(q); c.fillStyle = "#FBF8F0"; c.strokeStyle = "#FFD779"; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 27, 0, 7); c.fill(); c.stroke();
      suitPath(c, q, x, y, 14); c.fillStyle = inkOf(q, api.look.colourblind); c.fill();
    }
    if (curtain && !over) {
      c.fillStyle = S.light ? "rgba(240,240,235,.92)" : "rgba(10,18,28,.9)"; c.fillRect(0, handY - h * 0.8, W, H);
      c.fillStyle = S.text; c.font = "700 20px Figtree"; c.fillText(`${NAMES[s.turn]}'s turn`, W / 2, handY + h * 0.15);
      c.fillStyle = S.soft; c.font = "600 14px Figtree"; c.fillText(`Pass the phone, then tap to see your cards`, W / 2, handY + h * 0.15 + 26);
    }
  };

  function act(m: number) {
    if (!r.legal(s, m)) return;
    const who = s.turn, before = s.hands.map((x) => x.length);
    s = r.play(s, m); k.moves.push(m); api.save(k);
    if (m === r.DRAW) api.sound("deal", 0.6);
    else if (m === r.PASS) api.sound("deselect", 0.5);
    else {
      const c = r.card(m), g = gemOf[r.suitOf(c)], x = pile[0] + w / 2, y = pile[1] + h / 2;
      api.tone("pluck", 0.9 + Math.random() * 0.2, 0.5); api.buzz(5);
      if (r.rankOf(c) === r.EIGHT) { api.tone("sparkle", 1.1, 0.5); api.say(SUITS[r.called(m)], x, y - h * 0.6, gemOf[r.called(m)]); }
      if (human(who) && !friend) { api.burst(x, y, g, 0.35); if (before[who] === 2) api.say("Last card!", W / 2, handY - 10, 4); }
      else if (human(who)) api.burst(x, y, g, 0.35);
      if (!human(who) && s.hands[who].length === 1) api.tone("chirp", 0.8, 0.5);
    }
    // In two-player games the cards hide whenever the turn moves on.
    if (friend && s.turn !== who && !r.over(s)) curtain = true;
    if (!friend || !curtain) view = friend ? s.turn : view;
    next();
  }
  function next() {
    show(); bar();
    if (r.over(s)) { finish(); return; }
    if (!human(s.turn)) {
      thinking = window.setTimeout(() => { thinking = 0; act(r.choose(s, skill, Math.random)); }, (api.look.calm ? 300 : 800) + (loaded ? 1200 : 0));
      bar();
    }
    loaded = false;
  }
  function finish() {
    over = true; choosing = -1; curtain = false; bar(); show();
    const w0 = r.leader(s), out = r.winner(s) >= 0, figures: [string, string][] = s.hands.map((hd, p) => [friend || p ? NAMES[p] : "Your cards", `${hd.length} left`]);
    if (friend) { api.sound("surge"); api.burst(W / 2, H * 0.4, w0 ? 2 : 3, 1.6); timer = window.setTimeout(() => api.end({ won: false, title: `${NAMES[w0]} wins!`, text: out ? "" : "Nobody could move, so the fewest cards won.", figures }), 1200); return; }
    if (w0 === 0) {
      api.sound("surge"); for (let q = 0; q < 5; q++) setTimeout(() => api.burst(W * (0.2 + 0.15 * q), H * 0.45, gemOf[q % 4], 1), q * 90);
      api.reward(4, P === 4 ? 6 : P === 3 ? 4 : 2, W / 2, H / 2);
      timer = window.setTimeout(() => api.end({ won: true, title: out ? "You went out first!" : "Fewest cards!", figures, perfect: s.hands.every((hd, p) => !p || hd.length >= 5) }), 1200);
    } else timer = window.setTimeout(() => api.end({ won: false, title: `${NAMES[w0]} went out first`, text: "Keep your eights for when you're stuck, and follow the suit you hold most of.", figures, undo }), 1200);
  }
  /** Back to your last turn. */
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0; timer = 0;
    const turns: number[] = []; let t = r.begin(P, k.seed, k.first);
    for (const m of k.moves) { turns.push(t.turn); t = r.play(t, m); }
    let i = k.moves.length - 1; while (i >= 0 && !human(turns[i])) i--;
    if (i < 0) return;
    // Back before a draw too, so a whole turn comes back.
    while (i > 0 && turns[i - 1] === turns[i] && human(turns[i])) i--;
    k.moves = k.moves.slice(0, i); s = r.replay(P, k.seed, k.first, k.moves)!; over = false; choosing = -1; curtain = false; view = s.turn;
    api.sound("undo"); api.save(k); next();
  }
  function bar() {
    const turnHint = mine() ? (s.drew >= 0 ? "It fits! Play it, or tap the deck to keep it." : r.playable(s).length ? "" : "Nothing fits: tap the deck to draw.") : "";
    if (choosing < 0) api.notice(turnHint);
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: friend ? true : !k.moves.length || over, act: undo },
      { icon: "hint", label: "Hint", off: !mine() || friend, act: () => {
        if (!mine()) return;
        const m = r.choose(s, "hard", () => 0.5); api.sound("hint"); api.hinted();
        if (m === r.DRAW || m === r.PASS) table.hint([s.stock[s.stock.length - 1] ?? s.pile[0]], null);
        else { table.hint([r.card(m)], null); if (r.rankOf(r.card(m)) === r.EIGHT) api.notice(`Play the eight and call ${SUITS[r.called(m)].toLowerCase()}.`); }
      } },
    ]);
  }
  layout(); next();
  if (!k.moves.length && !api.look.calm) { table.place(...stock); api.sound("shuffle", 0.6); table.show(spots(), { quiet: true, delay: (c) => (s.pile.includes(c) ? 900 : s.stock.includes(c) ? 0 : (s.hands.findIndex((hd) => hd.includes(c)) + s.hands.find((hd) => hd.includes(c))!.indexOf(c) * P) * 40) }); }

  return {
    destroy() { clearTimeout(timer); clearTimeout(thinking); table.destroy(); }, resize: layout, relook: layout,
    demo(): Gesture | null {
      if (over || table.busy) return null;
      if (curtain) return [[W / 2, handY + h / 2]];
      if (choosing >= 0) return [pick(r.bestSuit(s.hands[s.turn].filter((x) => x !== choosing)))];
      if (!mine()) return null;
      const m = r.choose(s, "medium", Math.random);
      if (m === r.DRAW || m === r.PASS) return [[stock[0] + w / 2, stock[1] + h / 2]];
      return [table.grip(r.card(m))];
    },
  };
}
