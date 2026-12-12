// How phones find and talk to each other for the together games. Star shaped: one phone hosts, the others join it,
// and every message goes to or from the host. Nothing here reaches the internet.
//
// Two ways to carry messages:
//  - the Android app: TCP on the local Wi-Fi or a phone's hotspot, found by a UDP beacon (native code in the app,
//    reached through window.GeodeLan; events come back through window.geodeLanEvent);
//  - browser tabs: a BroadcastChannel joins tabs of one browser on one computer. Used by the tests, and handy for
//    trying a game out. It can't reach another device.

/** A game someone is hosting nearby. */
export interface Found { key: string; game: string; name: string; players: number; max: number; open: boolean; addr: string }
export interface Handlers {
  /** A message: on a client always from 0, the host; on the host from the client's peer number. */
  message?(from: number, data: string): void;
  /** Host: a client connected. */
  join?(peer: number): void;
  /** Host: a client went. Client: peer 0, the host, went. */
  leave?(peer: number, reason: string): void;
}
export interface Transport {
  readonly kind: "android" | "tabs";
  on: Handlers;
  /** Start hosting. Returns this phone's addresses, so others can type one in if they can't see the game. */
  host(beacon: Found): Promise<string[]>;
  /** Change what the beacon says (players so far, open or started). */
  announce(beacon: Found): void;
  /** Look for hosted games until the returned function is called. */
  find(found: (f: Found) => void): () => void;
  join(addr: string): Promise<void>;
  /** Host: to one client. Client: to the host. */
  send(to: number, data: string): void;
  broadcast(data: string): void;
  close(): void;
}

interface Bridge {
  hostStart(beacon: string): string; hostStop(): void; setBeacon(beacon: string): void;
  broadcast(data: string): void; send(peer: number, data: string): void;
  connect(host: string): void; disconnect(): void; discoverStart(): void; discoverStop(): void; addresses(): string;
}
type LanEvent = { type: "peerJoin"; peer: number } | { type: "peerLeave"; peer: number; reason: string } | { type: "message"; peer: number; data: string } | { type: "closed"; reason: string } | { type: "beacon"; ip: string; data: string } | { type: "connected" } | { type: "connectFailed"; reason: string };

const bridge = () => (globalThis as any).GeodeLan as Bridge | undefined;
/** True in the Android app, where phones can find each other. */
export const canLan = () => !!bridge();

class AndroidTransport implements Transport {
  readonly kind = "android" as const;
  on: Handlers = {};
  private finder: ((f: Found) => void) | null = null;
  private joining: { ok(): void; no(e: Error): void } | null = null;
  constructor() {
    (globalThis as any).geodeLanEvent = (e: LanEvent) => {
      if (e.type === "message") this.on.message?.(e.peer, e.data);
      else if (e.type === "peerJoin") this.on.join?.(e.peer);
      else if (e.type === "peerLeave") this.on.leave?.(e.peer, e.reason);
      else if (e.type === "closed") this.on.leave?.(0, e.reason);
      else if (e.type === "beacon" && this.finder) { try { const f = JSON.parse(e.data) as Found; if (f && f.game) this.finder({ ...f, addr: e.ip }); } catch { /* not ours */ } }
      else if (e.type === "connected") { this.joining?.ok(); this.joining = null; }
      else if (e.type === "connectFailed") { this.joining?.no(new Error(e.reason)); this.joining = null; }
    };
  }
  async host(beacon: Found) { const r = JSON.parse(bridge()!.hostStart(JSON.stringify(beacon))) as { error?: string; addresses: string[] }; if (r.error) throw new Error(r.error); return r.addresses; }
  announce(beacon: Found) { bridge()!.setBeacon(JSON.stringify(beacon)); }
  find(found: (f: Found) => void) { this.finder = found; bridge()!.discoverStart(); return () => { this.finder = null; bridge()?.discoverStop(); }; }
  join(addr: string) { return new Promise<void>((ok, no) => { this.joining = { ok, no }; bridge()!.connect(addr); }); }
  send(to: number, data: string) { bridge()?.send(to, data); }
  broadcast(data: string) { bridge()?.broadcast(data); }
  close() { const b = bridge(); b?.hostStop(); b?.disconnect(); b?.discoverStop(); this.finder = null; }
}

/** Browser tabs: every tab listens on one channel; messages carry who they're from and to. */
class TabsTransport implements Transport {
  readonly kind = "tabs" as const;
  on: Handlers = {};
  private ch = new BroadcastChannel("geode-together");
  private me = Math.random().toString(36).slice(2);
  private hosting: Found | null = null; private beat = 0;
  private peers = new Map<string, number>(); private next = 1;
  private hostId = ""; private finder: ((f: Found) => void) | null = null; private joining: { ok(): void; no(e: Error): void } | null = null;
  constructor() {
    this.ch.onmessage = (m) => {
      const d = m.data as { t: string; from: string; to?: string; data?: string; beacon?: Found; peer?: number };
      if (d.t === "beacon" && this.finder && d.beacon) this.finder({ ...d.beacon, addr: d.from });
      if (d.to !== this.me) return;
      if (this.hosting && d.t === "hello") { const peer = this.next++; this.peers.set(d.from, peer); this.post({ t: "welcome", to: d.from, peer }); this.on.join?.(peer); }
      else if (this.hosting && d.t === "msg") { const peer = this.peers.get(d.from); if (peer) this.on.message?.(peer, d.data!); }
      else if (this.hosting && d.t === "bye") { const peer = this.peers.get(d.from); if (peer) { this.peers.delete(d.from); this.on.leave?.(peer, "left"); } }
      else if (!this.hosting && d.t === "welcome") { this.hostId = d.from; this.joining?.ok(); this.joining = null; }
      else if (!this.hosting && d.t === "msg" && d.from === this.hostId) this.on.message?.(0, d.data!);
      else if (!this.hosting && d.t === "bye" && d.from === this.hostId) { this.hostId = ""; this.on.leave?.(0, "host closed"); }
    };
    addEventListener("pagehide", () => this.close());
  }
  private post(m: Record<string, unknown>) { this.ch.postMessage({ ...m, from: this.me }); }
  async host(beacon: Found) { this.hosting = beacon; clearInterval(this.beat); const say = () => this.hosting && this.post({ t: "beacon", beacon: this.hosting }); say(); this.beat = window.setInterval(say, 500); return ["this browser"]; }
  announce(beacon: Found) { this.hosting = beacon; this.post({ t: "beacon", beacon }); }
  find(found: (f: Found) => void) { this.finder = found; return () => { this.finder = null; }; }
  join(addr: string) { return new Promise<void>((ok, no) => { this.joining = { ok, no }; this.post({ t: "hello", to: addr }); setTimeout(() => { if (this.joining) { this.joining = null; no(new Error("No answer from that game")); } }, 3000); }); }
  send(to: number, data: string) { if (this.hosting) { for (const [id, p] of this.peers) if (p === to) this.post({ t: "msg", to: id, data }); } else if (this.hostId) this.post({ t: "msg", to: this.hostId, data }); }
  broadcast(data: string) { for (const id of this.peers.keys()) this.post({ t: "msg", to: id, data }); }
  close() { clearInterval(this.beat); if (this.hosting) for (const id of this.peers.keys()) this.post({ t: "bye", to: id }); else if (this.hostId) this.post({ t: "bye", to: this.hostId }); this.hosting = null; this.peers.clear(); this.hostId = ""; this.finder = null; }
}

/** The transport this device has: real phones in the app, otherwise browser tabs. */
export function transport(): Transport { return canLan() ? new AndroidTransport() : new TabsTransport(); }
