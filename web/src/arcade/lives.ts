// Lives for games that want them: five hearts, one lost for each level lost, one back every twenty minutes.
// A full refill costs gems from the player's own wallet; nothing here costs money.
import * as m from "../model";

export const MAX = 5, EVERY = 20 * 60 * 1000;
interface Saved { n: number; at: number }

export class Lives {
  private v: Saved;
  constructor(private key: string) {
    let v: Saved = { n: MAX, at: Date.now() };
    try { const x = JSON.parse(localStorage.getItem(key) ?? "null"); if (x && Number.isInteger(x.n) && x.n >= 0 && x.n <= MAX && Number.isFinite(x.at)) v = x; } catch { /* start full */ }
    this.v = v; this.tick();
  }
  private save() { try { localStorage.setItem(this.key, JSON.stringify(this.v)); } catch { /* play on */ } }
  /** Adds the lives that have come back since last time. */
  tick() {
    const now = Date.now(); if (this.v.n >= MAX) { this.v.at = now; return; }
    const back = Math.floor((now - this.v.at) / EVERY); if (back > 0) { this.v.n = Math.min(MAX, this.v.n + back); this.v.at += back * EVERY; if (this.v.n >= MAX) this.v.at = now; this.save(); }
  }
  get count() { this.tick(); return this.v.n; }
  /** Milliseconds until the next life comes back, or 0 when full. */
  get next() { this.tick(); return this.v.n >= MAX ? 0 : Math.max(0, this.v.at + EVERY - Date.now()); }
  lose() { this.tick(); if (this.v.n >= MAX) this.v.at = Date.now(); this.v.n = Math.max(0, this.v.n - 1); this.save(); }
  give(n = 1) { this.tick(); this.v.n = Math.min(MAX, this.v.n + n); if (this.v.n >= MAX) this.v.at = Date.now(); this.save(); }
  /** Fills up for gems. False if the wallet is short. */
  refill(price: number) { if (this.count >= MAX || !m.pay(price)) return false; this.give(MAX); return true; }
}
/** Gems the player has to spend, and spending them. */
export const wallet = () => m.wallet();
export const pay = (n: number) => m.pay(n);
/** "12:05" for a wait in milliseconds. */
export const wait = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${`${s % 60}`.padStart(2, "0")}`; };
/** Monday 00:00 UTC of this week, and the week's number, so weekly events change together everywhere. */
export function week(now = Date.now()) { const day = Math.floor(now / 86400000), monday = day - ((day + 3) % 7); return { n: Math.floor(monday / 7), ends: (monday + 7) * 86400000 }; }
