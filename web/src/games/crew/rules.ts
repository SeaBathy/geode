// Crystal Crew: everyone has a panel of controls and gets orders on a timer, mostly for controls on someone else's
// panel. Shout, follow orders, keep the crystal ship together. No imports.

export const COLOURS = ["Ruby", "Sapphire", "Emerald", "Citrine"];
const FIRST = ["Ruby", "Sapphire", "Quartz", "Prism", "Shard", "Lumen", "Facet", "Geode", "Opal", "Glimmer", "Amber", "Crystal", "Jade", "Halo", "Flux", "Spark", "Beryl", "Topaz", "Glow", "Mica"];
const SECOND = ["Coil", "Valve", "Gauge", "Whisk", "Lever", "Bloom", "Resonator", "Lattice", "Spinner", "Damper", "Funnel", "Sprocket", "Siphon", "Booster", "Wobbler", "Twister", "Chimer", "Prong", "Bellows", "Gimbal"];
export type Kind = "button" | "switch" | "slider" | "dial";
export interface Control { id: number; kind: Kind; name: string; value: number; seat: number }
export interface Order { control: number; value: number; time: number; left: number }
export interface State { seed: number; players: number; level: number; hull: number; done: number; need: number; controls: Control[]; orders: (Order | null)[]; pause: number; t: number; seen: number[]; shake: number }
export interface Input { control: number; value: number; seq: number }
export type Event = { t: "done"; who: number; by: number } | { t: "miss"; who: number } | { t: "level"; level: number } | { t: "press"; control: number };
export const HULL = 6;
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const perPanel = (level: number) => Math.min(6, 4 + Math.floor((level - 1) / 2));
export const orderTime = (level: number, players: number) => Math.max(3.5, 13 - level * 1.0) + (players > 1 ? 1.5 : 0);
const range = (k: Kind) => (k === "button" ? 1 : k === "switch" ? 2 : 4);
/** New panels for a level: fresh names every time, no two the same in the crew. */
function panels(s: State) {
  const n = perPanel(s.level), names = new Set<string>(); s.controls = [];
  for (let seat = 0; seat < s.players; seat++) for (let k = 0; k < n; k++) {
    let name = ""; do name = `${FIRST[Math.floor(rnd(s) * FIRST.length)]} ${SECOND[Math.floor(rnd(s) * SECOND.length)]}`; while (names.has(name)); names.add(name);
    const kind = (["button", "switch", "slider", "dial"] as Kind[])[Math.floor(rnd(s) * 4)];
    s.controls.push({ id: s.controls.length, kind, name, value: kind === "button" ? 0 : Math.floor(rnd(s) * range(kind)), seat });
  }
}
function order(s: State, seat: number): Order {
  // Mostly someone else's control, when there is someone else; never one already asked for.
  const taken = new Set(s.orders.filter(Boolean).map((o) => o!.control)), others = s.players > 1 && rnd(s) < 0.75;
  const pool = s.controls.filter((c) => !taken.has(c.id) && (s.players === 1 || (others ? c.seat !== seat : c.seat === seat)));
  const c = (pool.length ? pool : s.controls)[Math.floor(rnd(s) * (pool.length || s.controls.length))];
  let value = 0; if (c.kind !== "button") { const r = range(c.kind); value = (c.value + 1 + Math.floor(rnd(s) * (r - 1))) % r; }
  const time = orderTime(s.level, s.players); return { control: c.id, value, time, left: time };
}
export function begin(players: number, seed: number): State {
  const s: State = { seed: seed | 0, players, level: 1, hull: HULL, done: 0, need: 0, controls: [], orders: [], pause: 2, t: 0, seen: Array(players).fill(-1), shake: 0 };
  s.need = 6 + players * 3; panels(s); s.orders = Array(players).fill(null); for (let i = 0; i < players; i++) s.orders[i] = order(s, i); return s;
}
export const winner = (s: State) => (s.hull <= 0 ? 0 : -1);
export function step(s: State, dt: number, inputs: (Input | null)[], ev: Event[]) {
  if (s.hull <= 0) return;
  s.t += dt; s.shake = Math.max(0, s.shake - dt);
  if (s.pause > 0) { s.pause -= dt; return; }
  // Players working their own panels.
  inputs.forEach((inp, seat) => {
    if (!inp || inp.seq === s.seen[seat]) return; s.seen[seat] = inp.seq;
    const c = s.controls[inp.control]; if (!c || c.seat !== seat) return;
    if (c.kind === "button") ev.push({ t: "press", control: c.id }); else c.value = Math.max(0, Math.min(range(c.kind) - 1, Math.round(inp.value)));
    s.orders.forEach((o, who) => {
      if (!o || o.control !== c.id || (c.kind !== "button" && c.value !== o.value)) return;
      s.done++; ev.push({ t: "done", who, by: seat }); s.orders[who] = null;
    });
  });
  // Orders running out.
  s.orders.forEach((o, who) => { if (o) { o.left -= dt; if (o.left <= 0) { s.hull--; s.shake = 0.6; s.orders[who] = null; ev.push({ t: "miss", who }); } } });
  if (s.hull <= 0) return;
  if (s.done >= s.need) { s.level++; s.done = 0; s.need = 6 + s.players * 3 + s.level * 2; panels(s); s.orders = s.orders.map(() => null); s.pause = 2.5; ev.push({ t: "level", level: s.level }); }
  s.orders.forEach((o, who) => { if (!o) s.orders[who] = order(s, who); });
}
/** The control, and the value, that would carry out an order. */
export const answer = (s: State, who: number) => { const o = s.orders[who]; return o ? { control: o.control, value: o.value } : null; };
export function words(c: Control, value: number) {
  if (c.kind === "button") return `Press the ${c.name}!`;
  if (c.kind === "switch") return `Switch ${value ? "on" : "off"} the ${c.name}`;
  if (c.kind === "slider") return `Set the ${c.name} to ${value}`;
  return `Turn the ${c.name} to ${COLOURS[value]}`;
}
export function view(s: State) {
  return { lv: s.level, h: s.hull, d: s.done, n: s.need, p: s.pause > 0 ? 1 : 0, k: s.shake > 0 ? 1 : 0, c: s.controls.map((c) => [c.seat, c.kind, c.name, c.value] as [number, Kind, string, number]), o: s.orders.map((o) => (o ? [o.control, o.value, Math.round((o.left / o.time) * 100) / 100] : null)) };
}
export type View = ReturnType<typeof view>;
