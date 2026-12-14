// The poker table as a match: dealing, turns, the computer players' thinking time, tournaments and rebuys, the hand
// history, and what each phone is shown. It runs the same way alone (the other seats are computer players) and with
// friends on other phones, where this phone deals and the others send their moves.
//
// Hidden cards stay hidden: the picture sent to every phone carries each player's own cards locked with a key that
// only that player's phone made and sent to the dealer, so a friend's phone never holds your cards in a readable form
// until they are shown down.
import type { NetGame } from "../../net/match";
import * as r from "./rules";

export type Mode = "cash" | "sng";
export interface Opts { game: r.Game; mode: Mode; seats: number; stack: number; timer: boolean; tough: boolean }
export interface LogLine { n: number; text: string; mine: number }
export interface State {
  v: 3; o: Opts; t: r.Table; phase: "next" | "act" | "show" | "over"; wait: number; think: number; turnT: number;
  seq: number[]; keys: (string | null)[]; pend?: r.Act | null; places: number[]; log: LogLine[]; bustAt: number[]; biggest: number; wins: number;
}
export interface Input { seq: number; a?: r.Act; key?: string; rebuy?: boolean; topup?: boolean }
export interface SeatView { name: string; stack: number; bet: number; folded: boolean; allIn: boolean; last: string; out: boolean; bot: boolean; style: string; gem: number; cards: number[]; vpip: number }
export interface View {
  game: r.Game; mode: Mode; seats: SeatView[]; board: number[]; pot: number; pots: { amount: number; winners: number[] }[]; button: number; turn: number; street: number; phase: State["phase"];
  high: number; minTo: number; maxTo: number; call: number; blinds: [number, number]; ante: number; level: number; handNo: number; best: { seat: number; cards: number[]; name: string }[]; won: number[];
  log: LogLine[]; clock: number; places: number[]; wait: number; dealt: number[]; held: number[];
}

const NAMES = ["Amber", "Jasper", "Opal", "Onyx", "Garnet", "Topaz", "Beryl", "Coral", "Flint", "Pearl", "Quartz", "Slate", "Agate", "Jade", "Sable", "Ivory"];
const STYLE_MIX: r.Style[] = ["tag", "lag", "rock", "station", "pro", "maniac", "tag", "rock", "lag"];
const TOUGH_MIX: r.Style[] = ["pro", "tag", "lag", "pro", "tag", "pro", "lag", "tag", "pro"];
const TURN = 25;

/** A small, fixed lock for one card: a number from the player's key, the hand and the card's place. */
function lock(key: string, hand: number, k: number) { let h = 2166136261; for (const ch of `${key}:${hand}:${k}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 52; }
export const unlock = (v: number, key: string, hand: number, k: number) => (v < 0 ? -1 : (v - lock(key, hand, k) + 52 * 2) % 52);

export function table(o: Opts, names: string[], bots: boolean[], gems: number[], saved?: State | null): NetGame<State, View> & { state(): State | null } {
  let S: State | null = null;
  const mix = o.tough ? TOUGH_MIX : STYLE_MIX;
  const fresh = (i: number, k: number): r.Seat => ({ name: bots[i] ? NAMES[(k + i * 3) % NAMES.length] : names[i], stack: o.stack, bet: 0, put: 0, folded: false, allIn: false, acted: false, last: "", out: false, bot: bots[i], style: mix[(i + k) % mix.length], gem: gems[i] ?? i % 8, vpip: 0, hands: 0 });
  const g: NetGame<State, View> & { state(): State | null } = {
    state: () => S,
    begin(players) {
      if (saved && saved.v === 3 && saved.t.seats.length === players) { S = structuredClone(saved); S.keys = S.t.seats.map(() => null); S.seq = S.t.seats.map(() => 0); return S; }
      const t: r.Table = { game: o.game, seats: Array.from({ length: players }, (_, i) => fresh(i, 0)), button: Math.floor(Math.random() * players), blinds: o.mode === "sng" ? r.LEVELS[0] : [10, 20], hand: null, handNo: 0 };
      S = { v: 3, o, t, phase: "next", wait: 0.6, think: 0, turnT: 0, seq: t.seats.map(() => 0), keys: t.seats.map(() => null), places: [], log: [], bustAt: [], biggest: 0, wins: 0 };
      return S;
    },
    step(s, dt, inputs, ev) {
      const t = s.t;
      inputs.forEach((d: Input | null, i) => { if (d?.key && typeof d.key === "string" && d.key.length <= 64) s.keys[i] = d.key; if (d?.rebuy && d.seq > s.seq[i] && t.seats[i].stack <= 0 && s.o.mode === "cash") { s.seq[i] = d.seq; t.seats[i].stack = o.stack; t.seats[i].out = false; ev.push({ k: "rebuy", seat: i }); }
      else if (d?.topup && d.seq > s.seq[i] && s.o.mode === "cash" && (!t.hand || t.hand.done || !t.hand.dealt.includes(i) || t.seats[i].folded)) { s.seq[i] = d.seq; t.seats[i].stack += o.stack; t.seats[i].out = false; ev.push({ k: "rebuy", seat: i }); } });
      if (s.phase === "over") return;
      if (s.wait > 0) { s.wait -= dt; return; }
      if (s.phase === "next") { nextHand(s, ev); return; }
      if (s.phase === "show") { endHand(s, ev); return; }
      const h = t.hand!;
      if (h.done) { s.phase = "show"; s.wait = h.result?.shown ? 3.4 : 1.6; ev.push({ k: "win", won: h.result!.won, shown: h.result!.shown }); return; }
      const i = h.turn, seat = t.seats[i]; s.turnT += dt;
      let a: r.Act | null = null;
      if (seat.bot) { s.think += dt; if (s.think > 0.3 && !s.pend) s.pend = r.think(t, i, Math.random); if (s.pend && s.think > (s.pend.k === "fold" ? 0.35 : 0.7 + (i % 3) * 0.15)) { a = s.pend; s.pend = null; } }
      else { const d = inputs[i] as Input | null; if (d?.a && d.seq > s.seq[i]) { s.seq[i] = d.seq; a = legal(d.a) ? d.a : null; } else if (s.o.timer && s.turnT > TURN) a = r.toCall(t, i) === 0 ? { k: "call" } : { k: "fold" }; }
      if (!a) return;
      const street = h.street; r.act(t, a); s.think = 0; s.turnT = 0; s.pend = null;
      ev.push({ k: "act", seat: i, a: a.k, last: seat.last });
      if (h.street !== street && !h.done) { ev.push({ k: "street", n: h.street }); s.wait = 0.6; } else s.wait = 0.2;
    },
    bot: () => null,
    view(s) {
      const t = s.t, h = t.hand, res = h?.result, shownSeats = new Set(res?.shown ? res.best.map((b) => b.seat) : []);
      const seats: SeatView[] = t.seats.map((x, i) => {
        let cards: number[] = [];
        if (h && h.dealt.includes(i) && !x.out) {
          const ids = r.holeIds(t, i);
          if (shownSeats.has(i)) cards = ids.map((id) => h.order[id]);
          else if (x.folded) cards = [];
          else { const key = s.keys[i]; cards = ids.map((id, k) => (key ? (h.order[id] + lock(key, t.handNo, k)) % 52 : -1)); }
        }
        return { name: x.name, stack: x.stack, bet: x.bet, folded: x.folded, allIn: x.allIn, last: x.last, out: x.out, bot: x.bot, style: x.bot ? r.STYLES[x.style].name : "", gem: x.gem, cards, vpip: x.hands ? Math.round((x.vpip / x.hands) * 100) : 0 };
      });
      const turn = h && !h.done ? h.turn : -1;
      return {
        game: t.game, mode: s.o.mode, seats, board: h ? r.board(t) : [], pot: r.pot(t), pots: res?.pots ?? [], button: t.button, turn, street: h?.street ?? 0, phase: s.phase,
        high: h?.high ?? 0, minTo: turn >= 0 ? Math.min(r.maxRaiseTo(t, turn), r.minRaiseTo(t)) : 0, maxTo: turn >= 0 ? r.maxRaiseTo(t, turn) : 0, call: turn >= 0 ? r.toCall(t, turn) : 0,
        blinds: t.blinds, ante: h?.ante ?? 0, level: r.levelOf(t.handNo), handNo: t.handNo, best: res?.shown ? res.best : [], won: res?.won ?? [], log: s.log.slice(-12),
        clock: s.o.timer && turn >= 0 && !t.seats[turn].bot ? Math.max(0, TURN - s.turnT) : -1, places: s.places, wait: s.wait, dealt: h?.dealt ?? [], held: s.seq,
      };
    },
    winner(s) {
      if (s.o.mode !== "sng" || s.phase !== "over") return -1;
      const left = s.t.seats.map((x, i) => (x.stack > 0 ? i : -1)).filter((i) => i >= 0); return left.length === 1 ? left[0] : s.places.at(-1) ?? 0;
    },
  };
  /** A move must fit the rules as they stand; anything else is ignored. */
  function legal(a: r.Act) { return !!a && (a.k === "fold" || a.k === "call" || (a.k === "raise" && Number.isFinite(a.to))); }
  function nextHand(s: State, ev: unknown[]) {
    const t = s.t;
    if (s.o.mode === "sng") {
      t.seats.forEach((x, i) => { if (x.stack <= 0 && !x.out) { x.out = true; s.places.push(i); s.bustAt.push(t.handNo); } });
      const left = t.seats.filter((x) => !x.out);
      // Alone at the table, a lost tournament ends for the player; otherwise it runs to the last seat.
      const humansIn = t.seats.some((x) => !x.bot && !x.out);
      if (left.length <= 1 || !humansIn) { s.phase = "over"; ev.push({ k: "over" }); return; }
      const lv = r.levelOf(t.handNo + 1), was = r.levelOf(t.handNo); t.blinds = r.LEVELS[lv]; if (lv !== was) ev.push({ k: "level", lv });
    } else {
      t.seats.forEach((x, i) => { if (x.stack <= 0) { if (x.bot) Object.assign(x, fresh(i, t.handNo + 1), { stack: o.stack }); else x.out = true; } else if (!x.bot) x.out = false; });
      if (t.seats.filter((x) => !x.out).length < 2) { s.wait = 0.5; return; }
    }
    r.deal(t, s.o.mode === "sng" ? r.anteOf(r.levelOf(t.handNo + 1)) : 0);
    s.phase = "act"; s.think = 0; s.turnT = 0; s.wait = 0.35 + t.hand!.dealt.length * r.holes(t.game) * 0.07; ev.push({ k: "deal", n: t.handNo });
  }
  function endHand(s: State, ev: unknown[]) {
    const t = s.t, h = t.hand!, res = h.result!;
    const won = res.won.map((w, i) => [w, i]).filter(([w]) => w > 0), name = (i: number) => t.seats[i].name;
    const how = res.shown ? res.best.find((b) => b.seat === won[0]?.[1])?.name ?? "" : "everyone folded";
    s.log.push({ n: t.handNo, text: `${won.map(([w, i]) => `${name(i)} won ${w.toLocaleString("en")}`).join(", ")}${how ? ` (${how})` : ""}`, mine: res.won[0] - t.seats[0].put });
    if (s.log.length > 30) s.log = s.log.slice(-30);
    s.biggest = Math.max(s.biggest, res.won[0] ?? 0); if ((res.won[0] ?? 0) > t.seats[0].put) s.wins++;
    s.phase = "next"; s.wait = 0.5; ev.push({ k: "end" });
  }
  return g;
}
