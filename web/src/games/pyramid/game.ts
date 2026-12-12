// Pyramid on the shared card table. Tap two open cards that make 13 to take them; a king goes by itself.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemOf } from "../klondike/cards";
import { type Spot, Table } from "../klondike/table";
import * as r from "./rules";

export function start(api: Api): Handle {
  const d = r.deal(api.daily ? 12 : api.level, Math.floor(api.random() * 1e9)), first = r.begin(d);
  let s = first, moves: number[][] = [], picked = -1, over = false, plan: number[][] | null = d.line, timer = 0, chain = 0;
  const kept = api.saved?.moves;
  if (Array.isArray(kept)) { let t = first, ok = true; for (const m of kept) { ok = Array.isArray(m) && r.legal(d, t, m); if (!ok) break; t = r.play(d, t, m); } if (ok && !r.won(t)) { s = t; moves = kept.map((m: number[]) => [...m]); plan = null; } }

  let w = 50, h = 72, at: [number, number][] = [], stock: [number, number] = [0, 0], waste: [number, number] = [0, 0];
  function layout() {
    const W = api.width, H = api.height;
    w = Math.min((W - 16) / 7.3, (H - 30) / (1 + 6 * 0.5 + 1.6) / 1.45, 104); h = w * 1.45;
    const dy = h * 0.5, top = 8, x0 = W / 2;
    at = Array.from({ length: r.PYR }, (_, i) => { let row = 0, k = i; while (k > row) { k -= row + 1; row++; } return [x0 + (k - row / 2) * w * 1.06 - w / 2, top + row * dy]; });
    const y = top + 6 * dy + h + Math.max(12, h * 0.25); stock = [x0 - w * 1.25, y]; waste = [x0 + w * 0.15, y];
    table.size(w, h); show(true);
  }
  function spots(): Spot[] {
    const out: Spot[] = [];
    for (let i = 0; i < r.PYR; i++) out[i] = s.gone[i] ? { x: waste[0] + w * 3, y: -h * 2, up: true, z: 0, hide: true } : { x: at[i][0], y: at[i][1], up: true, z: 10 + i, dim: !r.open(s, i) };
    const wl = s.waste.length;
    for (let c = r.PYR; c < 52; c++) {
      if (s.gone[c]) { out[c] = { x: waste[0], y: -h * 2, up: true, z: 0, hide: true }; continue; }
      const k = s.waste.indexOf(c);
      if (k >= 0) { const shown = wl - k; out[c] = { x: waste[0] + Math.max(0, 3 - shown) * w * 0.28, y: waste[1], up: true, z: 100 + k, hide: shown > 3 }; }
      else out[c] = { x: stock[0], y: stock[1], up: false, z: 52 - c, hide: c !== r.nextCard(s) };
    }
    return out;
  }
  function show(now = false) { table.slots = [{ x: stock[0], y: stock[1], mark: r.nextCard(s) >= 52 && s.passes > 0 ? "again" : undefined }, { x: waste[0], y: waste[1] }]; table.show(spots(), { now }); }
  const table = new Table(api, d.faces, {
    lift: () => [],
    drops: () => [],
    tap(c) {
      if (over) return;
      if (c < 0 || (c >= r.PYR && !s.waste.includes(c))) { // the stock, or its empty place
        if (r.legal(d, s, [r.DRAW])) act([r.DRAW]); else if (r.legal(d, s, [r.AGAIN])) act([r.AGAIN]); return;
      }
      if (!r.open(s, c)) { table.shake(c); api.sound("blocked", 0.5); return; }
      if (r.value(d.faces[c]) === 13) { act([c]); return; }
      if (picked < 0 || picked === c) { picked = picked === c ? -1 : c; api.sound(picked < 0 ? "deselect" : "select", 0.6); table.wake(); return; }
      if (r.legal(d, s, [picked, c])) act([picked, c]); else { picked = c; api.sound("select", 0.6); table.wake(); }
    },
  });
  table.over = (c) => { if (picked < 0 || s.gone[picked]) return; const sp = table.spot(picked); c.strokeStyle = api.look.scheme.light ? "#17695A" : "#FFD779"; c.lineWidth = 3.5; c.beginPath(); c.roundRect(sp.x - 2, sp.y - 2, w + 4, h + 4, w * 0.12); c.stroke(); };

  function act(m: number[]) {
    if (!r.legal(d, s, m)) return;
    plan = plan && plan.length && plan[0].join() === m.join() ? plan.slice(1) : null; picked = -1;
    s = r.play(d, s, m); moves.push(m);
    if (m[0] === r.DRAW) { api.sound("deal", 0.6); chain = 0; }
    else if (m[0] === r.AGAIN) { api.sound("shuffle", 0.6); chain = 0; }
    else {
      chain++; const pc = m.find((c) => c < r.PYR) ?? m[0], [x, y] = pc < r.PYR ? at[pc] : waste, g = gemOf[(d.faces[m[0]] / 13) | 0];
      api.chime(Math.min(12, chain + 1)); api.burst(x + w / 2, y + h / 2, g, 0.5 + chain * 0.1); api.buzz(8); api.tone("pluck", 0.9 + chain * 0.05, 0.4);
      if (chain % 3 === 0) api.reward(g, 1, x + w / 2, y + h / 2); if (chain >= 4) api.say(`×${chain}`, x + w / 2, y, g);
    }
    show(); api.save({ moves }); bar();
    if (r.won(s)) { over = true; api.sound("surge"); api.reward(4, 3, api.width / 2, api.height / 3); timer = window.setTimeout(() => api.end({ won: true, figures: [["Moves", `${moves.length}`]], perfect: moves.every((x) => x[0] !== r.AGAIN) }), 1100); }
  }
  function undo() { if (over || !moves.length) return; moves.pop(); s = moves.reduce((t, m) => r.play(d, t, m), first); picked = -1; plan = null; api.sound("undo"); show(); api.save({ moves }); bar(); }
  function hint() {
    if (over) return;
    plan ??= r.solve(d, s, 40000);
    if (!plan?.length) { api.notice("This can't be cleared from here. Undo a few moves."); return; }
    const m = plan[0]; api.sound("hint"); api.hinted();
    if (m[0] < 0) table.hint([r.nextCard(s) < 52 ? r.nextCard(s) : s.waste[0]], null); else table.hint(m, null);
  }
  function bar() {
    const left = s.gone.slice(0, r.PYR).filter((g) => !g).length, stuck = !over && r.choices(d, s).length === 0;
    api.status(`${left} cards left  ·  ${s.passes} restock${s.passes === 1 ? "" : "s"}`);
    api.notice(stuck ? "No moves left. Undo as far as you like." : "");
    api.tools([{ icon: "undo", label: "Undo", off: !moves.length || over, strong: stuck, act: undo }, { icon: "hint", label: "Hint", off: over || stuck, act: hint }]);
  }
  layout(); bar();
  if (!moves.length && !api.look.calm) { table.place(...stock); api.sound("shuffle", 0.6); table.show(spots(), { quiet: true, delay: (c) => (c < r.PYR ? c * 22 : 0) }); }

  return {
    destroy() { clearTimeout(timer); table.destroy(); }, resize: layout, relook: layout,
    demo(): Gesture | null {
      if (over || table.busy) return null;
      plan ??= r.solve(d, s, 40000); const m = plan?.[0]; if (!m) return null;
      if (m[0] < 0) return [[stock[0] + w / 2, stock[1] + h / 2]];
      if (m.length === 1) return [table.grip(m[0])];
      return [table.grip(picked === m[0] ? m[1] : m[0])];
    },
  };
}
