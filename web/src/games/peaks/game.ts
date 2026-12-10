// Three Peaks on the shared card table.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemOf } from "../klondike/cards";
import { type Spot, Table } from "../klondike/table";
import { begin, choices, DRAW, JOKER, left, legal, make, nameOf, open, play, solve, won } from "./rules";

export function start(api: Api): Handle {
  const l = make(api.daily ? 20 : api.level, api.random, api.daily ? nameOf(1 + Math.floor(api.random() * 13)) : undefined), n = l.places.length, first = begin(l);
  let s = first, moves: number[] = [], over = false, plan: number[] | null = l.line, lost = false;
  const timers = new Set<number>(), later = (ms: number, f: () => void) => { const t = window.setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };

  const kept: unknown = api.saved?.moves;
  if (Array.isArray(kept)) {
    let t = first, ok = true;
    for (const m of kept) { ok = Number.isInteger(m) && legal(l, t, m); if (!ok) break; t = play(l, t, m); }
    if (ok && !won(t)) { s = t; moves = [...kept]; }
  }
  const follow = () => { plan = l.line.length > moves.length && moves.every((m, i) => m === l.line[i]) ? l.line.slice(moves.length) : null; };
  follow();
  /** Cards taken since the pile was last used. */
  const chain = () => { const all = moves.filter((m) => m !== JOKER); let k = 0; while (k < all.length && all[all.length - 1 - k] !== DRAW) k++; return k; };
  const tally = () => { let k = 0, best = 0, points = 0; for (const m of moves) { if (m === JOKER) continue; k = m === DRAW ? 0 : k + 1; best = Math.max(best, k); points += k * 10; } return { best, points }; };

  // ---- where things are ---------------------------------------------------------------------

  const cols = Math.max(...l.places.map((p) => p.x)) / 2 + 1, rows = Math.max(...l.places.map((p) => p.y)) + 1;
  let w = 50, h = 74, at: [number, number][] = [], pile: [number, number] = [0, 0], step: [number, number] = [0, 0], waste: [number, number] = [0, 0];
  function layout() {
    const W = api.width, H = api.height, wide = W > H * 1.15, total = l.faces.length - n, stack = Math.min(12, total);
    const tall = 1 + (rows - 1) * 0.46, across = cols * 1.06;
    let x0: number, y0: number, dx: number, dy: number;
    if (wide) {
      w = Math.min((W - 14) / (across + 1.7), (H - 12) / tall / 1.45, (H - 20) / 2.2 / 1.45, 118); h = w * 1.45; dx = Math.min(w * 1.12, (W - 14 - w * 2.7) / Math.max(1, cols - 1));
      dy = Math.min(h * 0.6, (H - 12 - h) / Math.max(1, rows - 1));
      const all = (cols - 1) * dx + w, side = w * 0.7, left0 = Math.max(6, (W - all - side - w) / 2);
      x0 = left0; y0 = (H - (rows - 1) * dy - h) / 2;
      const x = Math.min(W - w - 6, left0 + all + side), mid = H / 2; waste = [x, mid - h - 5]; pile = [x, mid + 5]; step = [0, Math.max(1, Math.min(4, (H - mid - 12 - h) / stack))];
    } else {
      w = Math.min((W - 8) / across, (H - 34) / (tall + 1) / 1.45, 108); h = Math.min(w * 1.72, Math.max(w * 1.45, (H - 34) / (tall + 1) * 0.72)); dx = Math.min(w * 1.12, (W - 8 - w) / Math.max(1, cols - 1));
      const room = H - h - 30; dy = Math.min(h * 0.64, (room - h) / Math.max(1, rows - 1));
      x0 = (W - (cols - 1) * dx - w) / 2; const body = (rows - 1) * dy + h, gap = Math.min(room - body + 22, h * 0.75); y0 = 4 + Math.max(0, H - 12 - body - gap - h) * 0.45;
      const y = y0 + body + gap, off = Math.min(w * 0.2, (W / 2 - w * 1.2) / stack); waste = [W / 2 + w * 0.12, y]; pile = [W / 2 - w * 1.12, y]; step = [-Math.max(1.5, off), 0];
    }
    at = l.places.map((p) => [x0 + (p.x / 2) * dx, y0 + p.y * dy]);
    table.size(w, h); show({ now: true });
  }
  function spots(): Spot[] {
    const out: Spot[] = l.places.map((p, i) => ({ x: at[i][0], y: at[i][1], up: open(l, s, i), z: 100 + p.y * 20 + p.x }));
    // Cards on the waste, in the order they came.
    let dealt = 0, z = 0; const order = [n];
    for (const m of moves) if (m !== JOKER) order.push(m === DRAW ? n + ++dealt : m);
    for (const id of order) out[id] = { x: waste[0], y: waste[1], up: true, z: z++, hide: order.length - z > 3 };
    const rest = left(l, s);
    // The next card lies on top; the rest show as edges behind it.
    for (let i = 0; i < rest; i++) { const k = Math.min(11, i); out[n + s.dealt + i] = { x: pile[0] + step[0] * k, y: pile[1] + step[1] * k, up: false, z: 400 - i, hide: i > 11 }; }
    for (let id = n; id < l.faces.length; id++) out[id] ??= { x: pile[0], y: pile[1], up: false, z: 0, hide: true };
    return out;
  }
  function show(o: Parameters<Table["show"]>[1] = {}) { table.slots = [xy(waste), xy(pile)]; table.show(spots(), o); }
  const xy = ([x, y]: [number, number]) => ({ x, y });
  const faceGem = (f: number) => (f === 52 ? 7 : gemOf[(f / 13) | 0]);

  const table = new Table(api, l.faces, {
    lift: (c) => (!over && c < n && legal(l, s, c) ? [c] : []),
    drops: (ids) => [{ x: waste[0], y: waste[1], go: () => act(ids[0]) }],
    tap(c) {
      if (over || c < 0) return;
      if (c >= n) { if (c >= n + s.dealt) act(DRAW); return; }
      if (s.gone[c]) return;
      if (legal(l, s, c)) act(c); else if (open(l, s, c)) { table.shake(c); api.sound("blocked", 0.6); }
    },
  });

  // ---- moves --------------------------------------------------------------------------------

  function act(m: number) {
    if (!legal(l, s, m)) return;
    plan = plan?.[0] === m ? plan.slice(1) : null;
    const was = s, from = m === DRAW ? null : at[m];
    moves.push(m); s = play(l, s, m); lost = false;
    if (m === DRAW) {
      const c = n + s.dealt - 1, wild = l.faces[c] === 52; api.sound("deal", 0.6); api.buzz(5);
      show({ quiet: true, land: (id) => { if (id === c && wild) { const [x, y] = waste; api.burst(x + w / 2, y + h / 2, 7, 1.2); api.sound("diamond", 0.7); api.say("Wild!", x + w / 2, y - 10, 7); } } });
    } else {
      const k = chain(), g = faceGem(l.faces[m]), [x, y] = from!;
      api.chime(k); api.buzz(Math.min(18, 6 + k)); api.burst(x + w / 2, y + h / 2, g, Math.min(1.6, 0.35 + k * 0.1));
      api.reward(g, k >= 8 ? 3 : k >= 4 ? 2 : 1, x + w / 2, y + h / 2);
      if (k >= 3) api.say(`×${k}`, x + w / 2, y, g);
      show({ time: 240, delay: (c) => (c < n && c !== m && open(l, s, c) && !open(l, was, c) ? 90 : 0) });
    }
    changed();
    if (won(s)) finish();
  }
  /** The cards still in the pile turn into crystals. */
  function finish() {
    over = true; bar();
    const rest = left(l, s), gapMs = Math.min(90, 900 / Math.max(1, rest)), { best } = tally();
    later(380, () => {
      for (let i = 0; i < rest; i++) later(i * gapMs, () => { const x = pile[0] + w / 2 + step[0] * 2, y = pile[1] + h / 2; api.burst(x, y, i % 7, 0.7); api.chime(1 + (i % 12)); api.reward(i % 7, 1, x, y); s = { ...s, dealt: s.dealt + 1 }; show({ now: true }); });
      later(rest * gapMs + 120, () => { for (let i = 0; i < 3; i++) later(i * 110, () => api.burst(api.width * (0.25 + i * 0.25), api.height * 0.3, 2 + i, 2)); api.sound("surge", 0.7); api.buzz(20); later(750, () => api.end({ won: true, figures: [["Best chain", `${best}`]] })); });
    });
  }
  function changed() { api.save({ moves }); bar(); }
  const none = () => !over && !left(l, s) && !choices(l, s).length;

  function undo() {
    if (over || !moves.length) return;
    moves.pop(); s = moves.reduce((t, m) => play(l, t, m), first); lost = false; follow();
    api.sound("undo"); show({ quiet: true }); changed();
  }
  function hint() {
    if (over) return;
    plan ??= solve(l, s);
    if (!plan) { lost = true; bar(); return; }
    api.sound("hint"); api.hinted();
    if (plan[0] === DRAW) table.hint([n + s.dealt], null); else table.hint([plan[0]], waste);
  }
  const power = () => api.power({ icon: "star", label: "Wild", need: 14, act: (spend) => {
    if (over || !legal(l, s, JOKER)) return;
    moves.push(JOKER); s = play(l, s, JOKER); plan = null; lost = false;
    const x = waste[0] + w / 2, y = waste[1] + h / 2; api.burst(x, y, 7, 1.8); api.sound("diamond", 0.7); api.say("Wild: take any card", x, waste[1] - 10, 7);
    spend(); show({ quiet: true }); changed();
  } });
  function bar() {
    const cards = s.gone.filter((g) => !g).length, stuck = none();
    api.score(tally().points); api.status(`${cards} ${cards === 1 ? "card" : "cards"} left`);
    api.notice(stuck ? "No moves left. Undo as far as you like." : lost ? "This can't be cleared from here. Undo a few cards." : moves.at(-1) === JOKER ? "Wild: take any open card." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !moves.length || over, strong: stuck || lost, act: undo },
      { icon: "hint", label: "Hint", off: over || stuck, act: hint },
      { icon: "deal", label: `Deck ${over ? 0 : left(l, s)}`, off: over || !left(l, s), act: () => { if (!over) act(DRAW); } },
    ]);
  }

  layout(); bar(); power();
  if (!moves.length && !api.look.calm) { table.place(...pile); api.sound("shuffle", 0.6); show({ quiet: true, delay: (c) => (c < n ? c * 24 : 0) }); }

  /** A notice can change the height at any time; never pull a card out of someone's fingers for it. */
  function refit() { if (table.holding) later(80, refit); else layout(); }
  return {
    destroy() { timers.forEach(clearTimeout); table.destroy(); },
    resize: refit, relook: refit,
    demo(): Gesture | null {
      if (over || table.busy || table.holding) return null;
      plan ??= solve(l, s);
      return plan?.length ? [table.grip(plan[0] === DRAW ? n + s.dealt : plan[0])] : null;
    },
  };
}
