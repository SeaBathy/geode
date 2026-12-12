// The first screen of every together game: host a game, join one nearby, or practise against the computer.
import type { Api, Gesture } from "../arcade/types";
import { ramps } from "../art";
import { type Net, type Seat, Hosting, joinNet, practice } from "./session";
import { canLan, type Found, transport } from "./transport";

export interface LobbyOptions { id: string; title: string; min: number; max: number; /** Computer players top every match up to this many: 1 for none. */ fill: number; blurb: string }
export interface Lobby { result: Promise<Net>; demo(): Gesture | null; destroy(): void }

export function lobby(api: Api, o: LobbyOptions): Lobby {
  const S = api.look.scheme, el = document.createElement("div");
  el.style.cssText = `position:absolute;inset:0;overflow:auto;padding:16px;box-sizing:border-box;font:500 15px Figtree,sans-serif;color:${S.text};display:flex;flex-direction:column;gap:10px;align-items:stretch;max-width:520px;margin:0 auto`;
  api.host.append(el);
  let done: (n: Net) => void = () => {}, stopFind: (() => void) | null = null, hosting: Hosting | null = null, finished = false;
  const t = transport(), found = new Map<string, Found & { seen: number }>();
  const result = new Promise<Net>((ok) => (done = (n) => { finished = true; stopFind?.(); stopFind = null; el.remove(); ok(n); }));
  const button = (label: string, act: () => void, strong = false, id = "") => { const b = document.createElement("button"); b.textContent = label; if (id) b.dataset.act = id; b.style.cssText = `font:700 16px Figtree,sans-serif;padding:14px;border:0;border-radius:8px;color:${S.text};background:${strong ? ramps[1][1] + "66" : S.panel};cursor:pointer`; b.onclick = act; return b; };
  const text = (t2: string, size = 14, soft = true) => { const p = document.createElement("p"); p.textContent = t2; p.style.cssText = `margin:0;font-size:${size}px;color:${soft ? S.soft : S.text};line-height:1.35`; return p; };
  const seatList = (seats: Seat[], you: number) => { const box = document.createElement("div"); box.style.cssText = "display:flex;flex-direction:column;gap:6px"; seats.forEach((s, i) => { const r = document.createElement("div"); r.textContent = `${s.name}${i === you ? " (this phone)" : ""}`; r.style.cssText = `padding:10px;border-radius:8px;background:${S.panel};border-left:6px solid ${ramps[s.gem][1]}`; box.append(r); }); return box; };

  function home() {
    if (finished) return; el.replaceChildren();
    const h = document.createElement("h2"); h.textContent = o.title; h.style.cssText = "margin:4px 0 0;font:800 24px Figtree,sans-serif"; el.append(h, text(o.blurb));
    el.append(text(canLan() ? `Play with ${o.min === o.max ? o.min : `${o.min} to ${o.max}`} people, each on their own phone with Geode, on the same Wi-Fi or one phone's hotspot.` : "Playing with friends needs the Geode app on each phone. Here you can practise, or open this game in a second tab of this browser."));
    el.append(button("Practise against the computer", () => done(practice(Math.max(1, o.fill), Math.floor(api.random() * 2 ** 31))), false, "practice"));
    el.append(button("Host a game", hostScreen, true, "host"));
    const list = document.createElement("div"); list.style.cssText = "display:flex;flex-direction:column;gap:8px"; el.append(text("Games nearby", 13), list);
    // Rebuilt only when what's listed changes, so a button never moves out from under a finger.
    let shown = "-";
    const draw = () => { const now = Date.now(); const open = [...found.values()].filter((f) => now - f.seen < 3500 && f.game === o.id), sig = open.map((f) => `${f.key}:${f.players}:${f.open}`).join("|"); if (sig === shown) return; shown = sig; list.replaceChildren(); if (!open.length) list.append(text("Looking… ask a friend to tap Host a game.", 13)); for (const f of open) list.append(button(`Join ${f.name}'s game · ${f.players} of ${f.max}${f.open ? "" : " · playing"}`, () => (f.open ? joinScreen(f.addr, f.name) : undefined), false, "join")); };
    stopFind?.(); stopFind = t.find((f) => { found.set(f.key, { ...f, seen: Date.now() }); draw(); }); draw();
    const tick = window.setInterval(() => (finished || !el.isConnected ? clearInterval(tick) : draw()), 1500);
    if (canLan()) {
      const row = document.createElement("div"), input = document.createElement("input"); row.style.cssText = "display:flex;gap:8px";
      input.placeholder = "or type the host's address"; input.inputMode = "decimal"; input.style.cssText = `flex:1;font:500 15px Figtree,sans-serif;padding:12px;border-radius:8px;border:1px solid ${S.line};background:${S.panel};color:${S.text}`;
      row.append(input, button("Join", () => input.value.trim() && joinScreen(input.value.trim(), input.value.trim()))); el.append(row);
    }
  }
  async function hostScreen() {
    stopFind?.(); stopFind = null; el.replaceChildren(text("Starting…"));
    const me = `Sapphire ${Math.floor(api.random() * 90 + 10)}`;
    hosting = new Hosting(t, { key: Math.random().toString(36).slice(2), game: o.id, name: me, players: 1, max: o.max, open: true, addr: "" }, o.max);
    let addrs: string[] = [];
    try { addrs = await hosting.open(); } catch (e) { el.replaceChildren(text(`Couldn't start hosting: ${(e as Error).message}`, 15, false), button("Back", home)); return; }
    const draw = () => {
      if (finished) return; const h = hosting!; el.replaceChildren();
      el.append(text(`Hosting ${o.title}`, 20, false), text(t.kind === "android" ? `Friends tap Join on their phone. If they can't see you, they type ${addrs.join(" or ") || "this phone's address"}.` : "Open this game in another tab and tap Join there."), seatList(h.seats, 0));
      const bots = Math.max(0, o.fill - h.seats.length), short = h.seats.length < o.min && !bots;
      const start = button(short ? `Waiting for ${o.min - h.seats.length} more` : `Start with ${h.seats.length}${bots ? ` and ${bots} computer player${bots === 1 ? "" : "s"}` : ""}`, () => { if (!short) done(h.start(Math.floor(api.random() * 2 ** 31), o.fill)); }, true, "start");
      if (short) start.style.opacity = ".5"; el.append(start);
      el.append(button("Stop hosting", () => { h.close(); hosting = null; home(); }));
    };
    hosting.changed = () => { draw(); api.tone("chirp", 1.1, 0.4); }; draw();
  }
  async function joinScreen(addr: string, name: string) {
    stopFind?.(); stopFind = null; el.replaceChildren(text(`Joining ${name}…`, 16, false));
    const match = joinNet(t, (seats, you) => { if (finished) return; el.replaceChildren(text(`In ${name}'s game`, 20, false), text("Waiting for the host to start."), seatList(seats, you), button("Leave", () => { t.close(); home(); })); }, () => { el.replaceChildren(text("That game is full or already playing.", 15, false), button("Back", home)); });
    try { await t.join(addr); } catch (e) { el.replaceChildren(text(`Couldn't join: ${(e as Error).message}`, 15, false), button("Back", home)); return; }
    match.then(done);
  }
  home();
  return {
    result,
    demo() { if (finished) return null; const b = el.querySelector<HTMLElement>('[data-act="practice"]'); if (!b) return null; const r = b.getBoundingClientRect(), h = api.host.getBoundingClientRect(); return [[r.x - h.x + r.width / 2, r.y - h.y + r.height / 2]]; },
    destroy() { finished = true; stopFind?.(); el.remove(); if (hosting) hosting.close(); },
  };
}
