// FreeCell on the shared card table. Rules and solver are in rules.ts.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemOf, strip } from "../klondike/cards";
import { column, type Drop, type Slot, type Spot, Table } from "../klondike/table";
import * as r from "./rules";

const same = (a: r.Move, b: r.Move) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const pack = (ms: r.Move[]) => ms.map((m) => m.map((v) => v.toString(36)).join("")).join("");

export function start(api: Api): Handle {
  const made = r.level(api.daily ? 12 : api.level, Math.floor(api.random() * 1e9)), first = made.s, faces = Array.from({ length: 52 }, (_, i) => i);
  let s = first, moves: r.Move[] = [], plan: r.Move[] | null = made.plan, over = false, chain = 0, timer = 0;
  const kept = api.saved?.moves;
  if (typeof kept === "string" && kept.length % 3 === 0) {
    let t = first, ok = true; const list: r.Move[] = [];
    for (let i = 0; i < kept.length && ok; i += 3) { const m = [0, 1, 2].map((k) => parseInt(kept[i + k], 36)) as r.Move; ok = r.legal(t, m); if (ok) { t = r.play(t, m); list.push(m); } }
    if (ok && !r.won(t)) { s = t; moves = list; plan = null; }
  }

  let w = 40, h = 60, pileX: number[] = [], top = 4, pileY = 80, foot = 0;
  function layout() {
    const W = api.width, H = api.height, gap = Math.max(3, W * 0.012);
    w = Math.min((W - gap * 9) / 8, (H - 16) / 1.45 / 3.4, 104); h = w * 1.45;
    const all = w * 8 + gap * 7, x0 = (W - all) / 2;
    pileX = Array.from({ length: 8 }, (_, i) => x0 + i * (w + gap)); top = 4; pileY = top + h + Math.max(10, h * 0.16); foot = H - 4;
    table.size(w, h); show(true);
  }
  const at = (k: number): [number, number] => [pileX[k < r.HOME ? k - r.CELL : k - r.HOME + 4], top];
  const steps = (i: number, t = s) => column(0, t.piles[i].length, h, foot - pileY, strip(w), 0.3);
  function spots(t: r.State): Spot[] {
    const out: Spot[] = [];
    t.piles.forEach((p, i) => { const y = steps(i, t); p.forEach((c, j) => (out[c] = { x: pileX[i], y: pileY + y[j], up: true, z: 100 + j })); });
    t.cells.forEach((c, k) => { if (c >= 0) { const [x, y] = at(r.CELL + k); out[c] = { x, y, up: true, z: 50 }; } });
    for (let k = 0; k < 4; k++) for (let n = 0; n < t.home[k]; n++) { const [x, y] = at(r.HOME + k); out[k * 13 + n] = { x, y, up: true, z: 10 + n, hide: n < t.home[k] - 1 }; }
    return out;
  }
  function show(now = false, o: { delay?(c: number): number; land?(c: number): void } = {}) {
    table.slots = [...[0, 1, 2, 3].map((k): Slot => ({ x: at(r.CELL + k)[0], y: top })), ...[0, 1, 2, 3].map((k): Slot => ({ x: at(r.HOME + k)[0], y: top, mark: k })), ...pileX.map((x): Slot => ({ x, y: pileY }))];
    table.show(spots(s), { now, ...o });
  }
  /** Where a card is, and how many come with it. */
  function where(c: number): [number, number] | null {
    for (let i = 0; i < 8; i++) { const j = s.piles[i].indexOf(c); if (j >= 0) { const n = s.piles[i].length - j; return n <= r.tail(s.piles[i]) ? [i, n] : null; } }
    const k = s.cells.indexOf(c); return k >= 0 ? [r.CELL + k, 1] : null;
  }
  /** A tap: home if it can, else onto another pile, else into a free cell. */
  function best(from: number, n: number): r.Move | null {
    const list: r.Move[] = [[from, r.HOME + r.suit(from < r.CELL ? s.piles[from][s.piles[from].length - n] : s.cells[from - r.CELL]), n]];
    for (let t = 0; t < 8; t++) if (s.piles[t].length) list.push([from, t, n]);
    for (let t = 0; t < 8; t++) if (!s.piles[t].length) list.push([from, t, n]);
    if (from < r.CELL) { const k = s.cells.indexOf(-1); if (k >= 0) list.push([from, r.CELL + k, 1]); }
    return list.find((m) => r.legal(s, m)) ?? null;
  }
  const table = new Table(api, faces, {
    lift(c) { const f = over ? null : where(c); return !f ? [] : f[0] < r.CELL ? s.piles[f[0]].slice(-f[1]) : [c]; },
    drops(ids) {
      const f = where(ids[0]), out: Drop[] = [];
      if (!f) return out;
      for (let to = 0; to < 16; to++) { const m: r.Move = [f[0], to, f[1]]; if (!r.legal(s, m)) continue; const [x, y] = to < r.CELL ? [pileX[to], pileY] : at(to); out.push({ x, y, h: to < r.CELL && s.piles[to].length ? steps(to).at(-1)! + h : h, go: () => act(m) }); }
      return out;
    },
    tap(c) { if (over || c < 0) return; const f = where(c), m = f && best(...f); if (m) act(m); else { table.shake(c); api.sound("blocked", 0.6); } },
  });

  function act(m: r.Move, auto = false) {
    const was = s;
    if (plan?.length && same(plan[0], m)) plan = plan.slice(1); else plan = null;
    s = r.play(s, m); moves.push(m);
    const home = m[1] >= r.HOME, card = home ? (m[1] - r.HOME) * 13 + was.home[m[1] - r.HOME] : -1;
    if (home) chain++; else if (!auto) chain = 0;
    api.buzz(home ? 10 : 5);
    show(false, { land: (c) => { if (c !== card) return; const [x, y] = at(m[1]), g = gemOf[r.suit(c)]; api.burst(x + w / 2, y + h / 2, g, r.rank(c) === 12 ? 1.6 : 0.4); api.chime(Math.min(12, chain)); if (r.rank(c) === 12) { api.reward(g, 3, x + w / 2, y + h / 2); api.say("Suit home!", x + w / 2, y + h * 1.3, g); } else if (chain % 4 === 0) api.reward(g, 1, x + w / 2, y + h / 2); } });
    api.save({ moves: pack(moves) }); bar();
    if (r.won(s)) { over = true; bar(); timer = window.setTimeout(() => { api.sound("surge"); api.end({ won: true, figures: [["Moves", `${moves.length}`]] }); }, api.look.calm ? 300 : 900); return; }
    // Cards nothing could still want go home by themselves, one after another.
    const next = r.safe(s); if (next) timer = window.setTimeout(() => { if (!over && !table.holding) act(next, true); }, api.look.calm ? 60 : 160);
  }
  function undo() {
    if (over || !moves.length) return;
    // Undo takes back the move the player made, with the cards that went home by themselves after it.
    clearTimeout(timer);
    const auto = () => { const m = moves.at(-1)!, before = moves.slice(0, -1).reduce(r.play, first), q = r.safe(before); return !!q && same(q, m); };
    while (moves.length > 1 && auto()) moves.pop();
    moves.pop();
    s = moves.reduce(r.play, first); plan = null; chain = 0; api.sound("undo"); show(); api.save({ moves: pack(moves) }); bar();
  }
  function hint() {
    if (over) return;
    if (!plan?.length) plan = r.solve(s, 40000);
    if (!plan?.length) { api.notice("No way to win from here. Undo a few moves."); return; }
    const m = plan[0], ids = m[0] < r.CELL ? s.piles[m[0]].slice(-m[2]) : [s.cells[m[0] - r.CELL]], [x, y] = m[1] < r.CELL ? [pileX[m[1]], pileY + (s.piles[m[1]].length ? steps(m[1]).at(-1)! + strip(w) : 0)] : at(m[1]);
    table.hint(ids, [x, y]); api.sound("hint"); api.hinted();
  }
  function bar() {
    const left = 52 - s.home.reduce((a, b) => a + b, 0);
    api.status(`${left} cards to go`);
    api.tools([{ icon: "undo", label: "Undo", off: !moves.length || over, act: undo }, { icon: "hint", label: "Hint", off: over, act: hint }]);
  }

  layout(); bar();
  if (!moves.length && !api.look.calm) { table.place(api.width / 2 - w / 2, api.height); api.sound("shuffle", 0.6); show(false, { delay: (c) => { for (let i = 0; i < 8; i++) { const j = s.piles[i].indexOf(c); if (j >= 0) return (j * 8 + i) * 11; } return 0; } }); }

  return {
    destroy() { clearTimeout(timer); table.destroy(); }, resize: layout, relook: layout,
    demo(): Gesture | null {
      if (over || table.busy || table.holding) return null;
      if (!plan?.length) plan = r.solve(s, 40000);
      const m = plan?.[0]; if (!m) return null;
      const c = m[0] < r.CELL ? s.piles[m[0]][s.piles[m[0]].length - m[2]] : s.cells[m[0] - r.CELL], b = best(m[0], m[2]);
      if (b && same(b, m)) return [table.grip(c)];
      const [x, y] = m[1] < r.CELL ? [pileX[m[1]], pileY + (s.piles[m[1]].length ? steps(m[1]).at(-1)! + 2 : 0)] : at(m[1]);
      return table.drag(c, [x, y]);
    },
  };
}
