// Fairway, golf solitaire on the shared card table. Tap the bottom card of a column when it is one above or below the pile.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemOf } from "../klondike/cards";
import { type Spot, Table } from "../klondike/table";
import * as r from "./rules";

export function start(api: Api): Handle {
  const d = r.deal(api.daily ? 12 : api.level, Math.floor(api.random() * 1e9)), first = r.begin(d);
  let s = first, moves: number[] = [], over = false, plan: number[] | null = d.line, timer = 0, run = 0, best = 0;
  const kept = api.saved?.moves;
  if (Array.isArray(kept)) { let t = first, ok = true; for (const m of kept) { ok = r.legal(d, t, m); if (!ok) break; t = r.play(d, t, m); } if (ok && !r.won(t)) { s = t; moves = kept.slice(); plan = null; } }

  let w = 50, h = 72, dy = 20, col: number[] = [], top = 8, stock: [number, number] = [0, 0], pile: [number, number] = [0, 0];
  function layout() {
    const W = api.width, H = api.height;
    w = Math.min((W - 16) / 7.5, (H - 24) / (1 + 4 * 0.32 + 1.5) / 1.45, 100); h = w * 1.45; dy = h * 0.32;
    const x0 = W / 2 - (7 * w * 1.07) / 2; col = Array.from({ length: r.COLS }, (_, k) => x0 + k * w * 1.07 + w * 0.035);
    top = Math.max(8, (H - (h + 4 * dy + h * 1.5)) / 3);
    const y = top + 4 * dy + h + Math.max(16, h * 0.4); stock = [W / 2 - w * 1.4, y]; pile = [W / 2 + w * 0.4, y];
    table.size(w, h); show(true);
  }
  function spots(): Spot[] {
    const out: Spot[] = [];
    for (let k = 0; k < r.COLS; k++) for (let j = 0; j < r.DEEP; j++) { const c = k * r.DEEP + j; if (j < s.h[k]) out[c] = { x: col[k], y: top + j * dy, up: true, z: 10 + j, dim: j < s.h[k] - 1 }; }
    s.pile.forEach((c, i) => { out[c] = { x: pile[0], y: pile[1], up: true, z: 100 + i, hide: i < s.pile.length - 2 }; });
    for (let c = s.next; c < 52; c++) out[c] = { x: stock[0] - Math.min(4, 51 - c) * 1.5, y: stock[1] - Math.min(4, 51 - c) * 1.5, up: false, z: 52 - c + 50, hide: c > s.next + 4 };
    return out;
  }
  function show(now = false) { table.slots = [{ x: stock[0], y: stock[1] }, { x: pile[0], y: pile[1] }]; table.show(spots(), { now }); }
  const table = new Table(api, d.faces, {
    lift: () => [], drops: () => [],
    tap(c) {
      if (over) return;
      if (c < 0 || c >= r.TAB) { if (c < 0 || c >= s.next) { if (r.legal(d, s, r.DRAW)) act(r.DRAW); else api.sound("blocked", 0.5); } return; }
      const k = Math.floor(c / r.DEEP);
      if (r.top(s, k) !== c || !r.legal(d, s, k)) { table.shake(c); api.sound("blocked", 0.5); return; }
      act(k);
    },
  });
  /** Big numbers for the pile's top card, so the next move is easy to read. */
  table.over = (c) => {
    if (!s.next || over) return;
    const S = api.look.scheme, n = 52 - s.next;
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 ${Math.max(12, w * 0.24)}px Figtree`; c.fillStyle = S.soft;
    c.fillText(n ? `${n} left` : "empty", stock[0] + w / 2, stock[1] + h + 14);
    if (run >= 2) { c.fillStyle = "#FFD779"; c.fillText(`Run ${run}`, pile[0] + w / 2, pile[1] + h + 14); }
  };

  function act(m: number) {
    if (!r.legal(d, s, m)) return;
    plan = plan && plan.length && plan[0] === m ? plan.slice(1) : null;
    s = r.play(d, s, m); moves.push(m);
    if (m === r.DRAW) { if (run >= 5) api.say(`Run of ${run}!`, pile[0] + w / 2, pile[1] - 10, 4); run = 0; api.sound("deal", 0.6); }
    else {
      run++; best = Math.max(best, run); const c = s.pile[s.pile.length - 1], g = gemOf[(d.faces[c] / 13) | 0], x = pile[0] + w / 2, y = pile[1] + h / 2;
      api.chime(Math.min(14, run + 1)); api.burst(x, y, g, 0.4 + run * 0.08); api.buzz(6); api.tone("pluck", 0.85 + Math.min(0.6, run * 0.05), 0.4);
      if (run % 4 === 0) api.reward(g, 1, x, y); if (s.h[m] === 0) { api.tone("sparkle", 1.2, 0.5); api.say("Column clear", col[m] + w / 2, top + h / 2, g); }
    }
    show(); api.save({ moves }); bar();
    if (r.won(s)) {
      over = true; const extra = 52 - s.next; api.sound("surge"); api.reward(4, 2 + Math.min(4, extra), api.width / 2, api.height / 3);
      if (extra) api.say(`${extra} spare card${extra === 1 ? "" : "s"}`, api.width / 2, api.height / 3, 4);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Longest run", `${best}`], ["Spare cards", `${extra}`]], perfect: extra >= 3 }), 1100);
    }
  }
  function undo() { if (over || !moves.length) return; moves.pop(); s = moves.reduce((t, m) => r.play(d, t, m), first); run = 0; plan = null; api.sound("undo"); show(); api.save({ moves }); bar(); }
  function hint() {
    if (over) return;
    plan ??= r.solve(d, s, 40000);
    if (!plan?.length) { api.notice("This can't be cleared from here. Undo a few moves."); return; }
    const m = plan[0]; api.sound("hint"); api.hinted();
    table.hint([m === r.DRAW ? s.next : r.top(s, m)], null);
  }
  function bar() {
    const stuck = !over && !r.choices(d, s).length;
    api.status(`${r.left(s)} cards left${d.wrap ? "  ·  K and A join" : ""}`);
    api.notice(stuck ? "No moves left. Undo as far as you like." : "");
    api.tools([{ icon: "undo", label: "Undo", off: !moves.length || over, strong: stuck, act: undo }, { icon: "hint", label: "Hint", off: over || stuck, act: hint }]);
  }
  layout(); bar();
  if (!moves.length && !api.look.calm) { table.place(...stock); api.sound("shuffle", 0.6); table.show(spots(), { quiet: true, delay: (c) => (c < r.TAB ? (c % r.DEEP) * 140 + Math.floor(c / r.DEEP) * 20 : 0) }); }

  return {
    destroy() { clearTimeout(timer); table.destroy(); }, resize: layout, relook: layout,
    demo(): Gesture | null {
      if (over || table.busy) return null;
      plan ??= r.solve(d, s, 40000); const m = plan?.[0]; if (m === undefined) return null;
      if (m === r.DRAW) return [[stock[0] + w / 2, stock[1] + h / 2]];
      return [table.grip(r.top(s, m))];
    },
  };
}
