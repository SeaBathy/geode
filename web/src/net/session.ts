// A match between phones: who sits where, then inputs going to the host and the host's picture of the game coming back.
// The host runs the game; clients only send what their fingers do and draw what the host sends.
import type { Found, Transport } from "./transport";

/** Seat colours in order: the host is always Sapphire. */
export const SEAT_GEMS = [0, 2, 1, 4, 5, 3, 0, 2], SEAT_NAMES = ["Sapphire", "Ruby", "Emerald", "Citrine", "Amethyst", "Rose", "Ice", "Ember"];
export interface Seat { peer: number; gem: number; name: string; bot: boolean }
export interface Net {
  /** True on the phone running the game. */
  readonly host: boolean;
  /** This phone's seat. */
  readonly me: number;
  readonly seats: Seat[];
  readonly seed: number;
  /** Practice on one phone against computer players. */
  readonly solo: boolean;
  /** Client: send this phone's controls to the host. Host: handled straight away. */
  input(d: unknown): void;
  /** Host: a seat's controls arrived. */
  onInput(cb: (seat: number, d: any) => void): void;
  /** Host: the game as everyone should draw it. Sent often; only the latest matters. */
  share(d: unknown): void;
  /** Clients: the host's latest picture. */
  onShare(cb: (d: any) => void): void;
  /** Host: something everyone should hear or see once (a hit, a point). */
  event(d: unknown): void;
  onEvent(cb: (d: any) => void): void;
  /** A seat's phone went away (host), or the host went (client, seat 0). */
  onLeave(cb: (seat: number) => void): void;
  close(): void;
}
type Msg = { k: "lobby"; seats: Seat[]; you: number } | { k: "go"; seats: Seat[]; you: number; seed: number } | { k: "in"; d: unknown } | { k: "s"; d: unknown } | { k: "e"; d: unknown } | { k: "full" };

/** Practice: this phone is the host, the other seats are computer players. */
export function practice(players: number, seed: number): Net {
  const seats: Seat[] = Array.from({ length: players }, (_, i) => ({ peer: i ? -1 : 0, gem: SEAT_GEMS[i], name: i ? `${SEAT_NAMES[i]} (computer)` : "You", bot: i > 0 }));
  let input: (s: number, d: any) => void = () => {};
  return { host: true, me: 0, seats, seed, solo: true, input: (d) => input(0, d), onInput: (cb) => (input = cb), share() {}, onShare() {}, event() {}, onEvent() {}, onLeave() {}, close() {} };
}

/** Hosting: collects players until start() is called. */
export class Hosting {
  seats: Seat[] = [{ peer: 0, gem: SEAT_GEMS[0], name: "You", bot: false }];
  changed: () => void = () => {};
  private started = false;
  constructor(private t: Transport, private beacon: Found, private max: number) {
    t.on = {
      join: (peer) => {
        if (this.started || this.seats.length >= max) { t.send(peer, JSON.stringify({ k: "full" })); return; }
        const i = this.seats.length; this.seats.push({ peer, gem: SEAT_GEMS[i], name: SEAT_NAMES[i], bot: false }); this.tell(); this.changed();
      },
      leave: (peer) => { if (this.started) return; this.seats = this.seats.filter((s) => s.peer !== peer); this.seats.forEach((s, i) => { s.gem = SEAT_GEMS[i]; if (i) s.name = SEAT_NAMES[i]; }); this.tell(); this.changed(); },
    };
  }
  async open() { return this.t.host(this.beaconNow()); }
  private beaconNow(): Found { return { ...this.beacon, players: this.seats.length, max: this.max, open: !this.started }; }
  private tell() { this.t.announce(this.beaconNow()); this.seats.forEach((s, i) => { if (i) this.t.send(s.peer, JSON.stringify({ k: "lobby", seats: this.seats, you: i } satisfies Msg)); }); }
  /** Starts the match: everyone gets their seat and the seed. Bots fill seats up to `fill`. */
  start(seed: number, fill = 0): Net {
    this.started = true; this.t.announce(this.beaconNow());
    while (this.seats.length < fill) { const i = this.seats.length; this.seats.push({ peer: -1, gem: SEAT_GEMS[i], name: `${SEAT_NAMES[i]} (computer)`, bot: true }); }
    this.seats.forEach((s, i) => { if (i && !s.bot) this.t.send(s.peer, JSON.stringify({ k: "go", seats: this.seats, you: i, seed } satisfies Msg)); });
    return hostNet(this.t, this.seats, seed);
  }
  close() { this.t.close(); }
}
function hostNet(t: Transport, seats: Seat[], seed: number): Net {
  let input: (s: number, d: any) => void = () => {}, leave: (s: number) => void = () => {};
  const seatOf = (peer: number) => seats.findIndex((s) => s.peer === peer && !s.bot);
  t.on = {
    message: (peer, raw) => { try { const m = JSON.parse(raw) as Msg; if (m.k === "in") { const i = seatOf(peer); if (i > 0) input(i, m.d); } } catch { /* garbled: ignore */ } },
    leave: (peer) => { const i = seatOf(peer); if (i > 0) { seats[i].bot = true; seats[i].name = `${SEAT_NAMES[i]} (left)`; leave(i); } },
  };
  return {
    host: true, me: 0, seats, seed, solo: false,
    input: (d) => input(0, d), onInput: (cb) => (input = cb),
    share: (d) => t.broadcast(JSON.stringify({ k: "s", d })), onShare() {},
    event: (d) => t.broadcast(JSON.stringify({ k: "e", d })), onEvent() {},
    onLeave: (cb) => (leave = cb), close: () => t.close(),
  };
}

/** Joining: waits in the host's lobby; resolves with the match when the host starts it. */
export function joinNet(t: Transport, lobby: (seats: Seat[], you: number) => void, refused: () => void): Promise<Net> {
  return new Promise((done) => {
    let share: (d: any) => void = () => {}, event: (d: any) => void = () => {}, leave: (s: number) => void = () => {}, started = false;
    t.on = {
      message: (_p, raw) => {
        let m: Msg; try { m = JSON.parse(raw) as Msg; } catch { return; }
        if (m.k === "lobby") lobby(m.seats, m.you);
        else if (m.k === "full") refused();
        else if (m.k === "go" && !started) {
          started = true;
          done({ host: false, me: m.you, seats: m.seats, seed: m.seed, solo: false, input: (d) => t.send(0, JSON.stringify({ k: "in", d })), onInput() {}, share() {}, onShare: (cb) => (share = cb), event() {}, onEvent: (cb) => (event = cb), onLeave: (cb) => (leave = cb), close: () => t.close() });
        } else if (m.k === "s") share(m.d); else if (m.k === "e") event(m.d);
      },
      leave: () => leave(0),
    };
  });
}
