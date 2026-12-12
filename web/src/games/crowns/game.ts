// Crowns: board, touch and celebrations. The thinking is in rules.ts.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { stock } from "./data";
import { colours, crown, INK } from "./draw";
import { answers, facts, make, next, place, shuffle } from "./rules";

const EMPTY = 0, MARK = 1, CROWN = 2;
interface Saved { cells: number[]; history: [cell: number, was: number][][]; hints: number }
const AUTO = "geode.crowns.auto";

export function start(api: Api): Handle {
  const board = make(api.level, api.random, stock), { n, region } = board, { rules, units } = facts(board), tones = shuffle([...colours.keys()], api.random);
  const answer = new Set(answers(board, 1)[0].map((c, r) => r * n + c));
  const fine = (v: any): v is Saved => !!v && Array.isArray(v.cells) && v.cells.length === n * n && v.cells.every((x: any) => x === 0 || x === 1 || x === 2) && Array.isArray(v.history) && v.history.every((h: any) => Array.isArray(h) && h.every((w) => Array.isArray(w) && Number.isInteger(w[0]) && w[0] >= 0 && w[0] < n * n && [0, 1, 2].includes(w[1]))) && Number.isFinite(v.hints);
  let s: Saved = fine(api.saved) ? api.saved : { cells: Array(n * n).fill(EMPTY), history: [], hints: 0 };
  let auto = true, over = false, ending = 0, frame = 0, until = 0;
  try { auto = localStorage.getItem(AUTO) !== "off"; } catch { /* private window: keep the default */ }
  let hint: { cells: number[]; show: number[]; apply(): void; text: string; timer: number } | null = null;
  /** A touch in progress: what it paints, the cells as they were, and the cell under the finger. */
  let touch: { paint: number; first: number; at: number; moved: boolean; was: Map<number, number> } | null = null;
  const since = new Map<number, number>(), rewarded = new Set<number>();
  let wave: { from: number; at: number } | null = null;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);

  const placed = () => s.cells.flatMap((x, i) => (x === CROWN ? [i] : []));
  const clash = () => { const p = placed(); return new Set(p.filter((i) => p.some((j) => rules[i][j]))); };

  // ---- layout and drawing ---------------------------------------------------------------------

  let q = 40, bx = 0, by = 0, wideWas = 0, tall = 0;
  const born = performance.now();
  function layout() {
    const W = api.width, H = api.height, d = Math.min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    // A notice makes the space shorter for a while. Keep the board where it was if it still fits.
    tall = W === wideWas && tall > H && tall - H < 110 && performance.now() - born > 400 ? tall : H; wideWas = W;
    q = Math.floor(Math.min((W - 14) / n, (H - 10) / n, 92)); bx = Math.round((W - q * n) / 2); by = Math.round(Math.max(4, Math.min((tall - q * n) / 2, H - q * n - 4)));
    wake();
  }
  const middle = (i: number): [number, number] => [bx + (i % n + 0.5) * q, by + (Math.floor(i / n) + 0.5) * q];
  const outBack = (t: number) => { const k = t - 1; return 1 + 2.6 * k * k * k + 1.6 * k * k; };

  function draw(now: number) {
    const S = api.look.scheme, size = q * n, bad = clash(), crowns = placed(), calm = api.look.calm;
    c.clearRect(0, 0, api.width, api.height);
    c.save(); c.beginPath(); c.roundRect(bx, by, size, size, 10); c.clip();
    for (let i = 0; i < n * n; i++) {
      const x = bx + (i % n) * q, y = by + Math.floor(i / n) * q, base = colours[tones[region[i]]];
      let tone = S.light ? base : mix(base, S.bottom, 0.1);
      if (hint) tone = hint.cells.includes(i) ? mix(base, "#ffffff", 0.35) : mix(base, S.light ? "#8a8f88" : S.bottom, 0.55);
      if (touch?.at === i) tone = mix(tone, "#ffffff", 0.35);
      if (wave) { const t = (now - wave.at - (calm ? 0 : Math.hypot(i % n - wave.from % n, Math.floor(i / n) - Math.floor(wave.from / n)) * 70)) / 420; if (t > 0 && t < 1) tone = mix(tone, "#ffffff", Math.sin(t * Math.PI) * 0.8); }
      c.fillStyle = tone; c.fillRect(x, y, q, q);
    }
    c.strokeStyle = "rgba(37,42,58,.22)"; c.lineWidth = 1; c.beginPath();
    for (let k = 1; k < n; k++) { c.moveTo(bx + k * q, by); c.lineTo(bx + k * q, by + size); c.moveTo(bx, by + k * q); c.lineTo(bx + size, by + k * q); }
    c.stroke(); c.strokeStyle = INK; c.lineWidth = Math.max(2.5, q * 0.07); c.lineCap = "round"; c.beginPath();
    for (let i = 0; i < n * n; i++) {
      const x = bx + (i % n) * q, y = by + Math.floor(i / n) * q;
      if (i % n < n - 1 && region[i] !== region[i + 1]) { c.moveTo(x + q, y); c.lineTo(x + q, y + q); }
      if (i + n < n * n && region[i] !== region[i + n]) { c.moveTo(x, y + q); c.lineTo(x + q, y + q); }
    }
    c.stroke(); c.restore();
    c.strokeStyle = S.light ? INK : mix(S.text, S.bottom, 0.25); c.lineWidth = 3; c.beginPath(); c.roundRect(bx, by, size, size, 10); c.stroke();
    for (let i = 0; i < n * n; i++) {
      const [x, y] = middle(i), v = s.cells[i], t = calm ? 1 : Math.min(1, (now - (since.get(i) ?? -1e9)) / 200), k = t < 1 ? Math.max(0.05, outBack(t)) : 1;
      if (api.look.colourblind) { c.fillStyle = INK; c.font = `700 ${Math.max(12, q * 0.27)}px Figtree, sans-serif`; c.textAlign = "left"; c.textBaseline = "top"; c.fillText("ABCDEFGHIJ"[region[i]], x - q * 0.42, y - q * 0.4); }
      if (v === CROWN) {
        let lift = 0;
        if (wave && !calm) { const w = (now - wave.at - crowns.indexOf(i) * 60) / 320; if (w > 0 && w < 1) lift = Math.sin(w * Math.PI) * q * 0.22; }
        if (bad.has(i)) { c.strokeStyle = "#A3152E"; c.lineWidth = 3; c.setLineDash([5, 4]); c.beginPath(); c.roundRect(x - q * 0.43, y - q * 0.43, q * 0.86, q * 0.86, 6); c.stroke(); c.setLineDash([]); }
        crown(c, x, y - lift, q * 0.33 * k, bad.has(i));
      } else {
        const ruled = auto && crowns.some((j) => rules[i][j]), soon = hint?.show.includes(i);
        if (v === MARK || soon) { const r = q * 0.13 * k; c.strokeStyle = INK; c.globalAlpha = 0.75; c.lineWidth = Math.max(2.5, q * 0.065); c.lineCap = "round"; c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke(); c.globalAlpha = 1; }
        else if (ruled) { c.fillStyle = INK; c.globalAlpha = 0.42; c.beginPath(); c.arc(x, y, q * 0.08, 0, 7); c.fill(); c.globalAlpha = 1; }
        if (soon) { c.strokeStyle = ramps[2][0]; c.lineWidth = 3; c.beginPath(); c.arc(x, y, q * 0.34, 0, 7); c.stroke(); }
      }
    }
  }
  function wake(ms = 0) { until = Math.max(until, performance.now() + ms); frame ||= requestAnimationFrame(step); }
  function step(now: number) { frame = 0; draw(now); if ((now < until) && !frame) frame = requestAnimationFrame(step); }

  // ---- playing --------------------------------------------------------------------------------

  function bar() {
    const k = placed().length;
    api.status(`${k} of ${n} crowns`);
    if (!hint) api.notice("");
    api.tools([
      { icon: "undo", label: "Undo", off: !s.history.length, act: undo },
      { icon: "check", label: auto ? "Auto on" : "Auto off", act: () => { auto = !auto; try { localStorage.setItem(AUTO, auto ? "on" : "off"); } catch { /* fine */ } api.sound(auto ? "select" : "deselect"); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: help },
    ]);
  }
  function set(i: number, v: number) { if (s.cells[i] === v) return; const cells = [...s.cells]; cells[i] = v; s = { ...s, cells }; since.set(i, performance.now()); wake(220); }
  /** Files the finished gesture for undo, then looks at what it did. */
  function commit(was: Map<number, number>, crownAt = -1) {
    const diff = [...was].filter(([i, v]) => s.cells[i] !== v);
    if (!diff.length) return;
    s = { ...s, history: [...s.history, diff].slice(-200) }; api.save(s); bar(); wake();
    if (crownAt < 0 || s.cells[crownAt] !== CROWN) return;
    const p = placed(), [x, y] = middle(crownAt);
    if (clash().has(crownAt)) { api.sound("blocked"); api.buzz(12); return; }
    if (p.length === n && !clash().size) return finish(crownAt);
    api.chime(p.length); api.buzz(10);
    if (!rewarded.has(crownAt)) { rewarded.add(crownAt); api.burst(x, y, 4, 0.7); api.reward(crownAt % 8, 1, x, y); }
  }
  function finish(i: number) {
    over = true; const [x, y] = middle(i); bar();
    wave = { from: i, at: performance.now() }; wake(1600);
    api.burst(x, y, 4, 1.8); api.reward(4, 3, x, y); api.chime(12); api.buzz(20);
    ending = window.setTimeout(() => api.end({ won: true, figures: [["Crowns", `${n}`], ["Hints", `${s.hints}`]] }), 1000);
  }
  function settle() { if (!hint) return; clearTimeout(hint.timer); const h = hint; hint = null; h.apply(); if (!over) api.notice(h.text); wake(); }
  function undo() {
    if (over) return;
    if (hint) { clearTimeout(hint.timer); hint = null; bar(); wake(); return; }
    const was = s.history.at(-1);
    if (!was) return;
    const cells = [...s.cells]; for (const [i, v] of was) { cells[i] = v; since.set(i, performance.now()); }
    s = { ...s, cells, history: s.history.slice(0, -1) }; api.sound("undo"); api.save(s); bar(); wake(220);
  }
  /** What the player's crowns leave open; their marks count too unless `fresh`. */
  function known(fresh = false) { const open = region.map(() => true), has = new Set<number>(); for (const i of placed()) place(board, open, has, i); if (!fresh) s.cells.forEach((v, i) => { if (v === MARK) open[i] = false; }); return [open, has] as const; }
  function help() {
    if (over) return;
    if (hint) return settle();
    const put = (list: [number, number][]) => () => { const was = new Map(list.map(([i]) => [i, s.cells[i]])); for (const [i, v] of list) set(i, v); commit(was, list[0][1] === CROWN ? list[0][0] : -1); };
    const crownWrong = placed().find((i) => !answer.has(i)), markWrong = s.cells.findIndex((v, i) => v === MARK && answer.has(i));
    let cells: number[], show: number[] = [], text: string, apply: () => void;
    if (crownWrong !== undefined) { cells = [crownWrong]; text = "This crown can't stay here."; apply = put([[crownWrong, EMPTY]]); }
    else if (markWrong >= 0) { cells = [markWrong]; text = "This mark is in the way. Something belongs here."; apply = put([[markWrong, EMPTY]]); }
    else {
      const st = next(board, ...known());
      if (!st) return;
      cells = st.cells; text = st.text; show = st.cut ?? [];
      apply = put(st.place !== undefined ? [[st.place, CROWN]] : st.cut!.map((i) => [i, MARK]));
    }
    s = { ...s, hints: s.hints + 1 };
    hint = { cells, show, apply, text, timer: window.setTimeout(settle, 2200) };
    api.notice(text); api.sound("hint"); api.hinted(); wake();
  }
  const under = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - r.x - bx) / q), y = Math.floor((e.clientY - r.y - by) / q); return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1; };
  const down = (e: PointerEvent) => {
    if (over || touch || !e.isPrimary) return;
    if (hint) { settle(); return; }
    const i = under(e);
    if (i < 0) return;
    canvas.setPointerCapture(e.pointerId);
    const v = s.cells[i], ruled = auto && v === EMPTY && placed().some((j) => rules[i][j]);
    touch = { paint: v === EMPTY ? MARK : EMPTY, first: i, at: i, moved: false, was: new Map([[i, v]]) };
    // The first cell answers at once, as a tap. If the finger then travels it becomes a stroke of marks.
    set(i, ruled || v === MARK ? CROWN : v === EMPTY ? MARK : EMPTY); api.sound(v === CROWN ? "deselect" : "select", 0.6); api.buzz(5);
  };
  const move = (e: PointerEvent) => {
    if (!touch) return;
    const i = under(e);
    if (i < 0 || i === touch.at) return;
    const t = touch, before = t.was.get(t.first)!;
    if (!t.moved) { t.moved = true; set(t.first, before === CROWN ? CROWN : t.paint); if (before === CROWN) t.paint = MARK; }
    // Fast fingers skip cells: fill in the straight line between.
    const a = t.at, steps = Math.max(Math.abs(i % n - a % n), Math.abs(Math.floor(i / n) - Math.floor(a / n)));
    for (let k = 1; k <= steps; k++) {
      const j = Math.round(Math.floor(a / n) + ((Math.floor(i / n) - Math.floor(a / n)) * k) / steps) * n + Math.round(a % n + ((i % n - a % n) * k) / steps), v = s.cells[j];
      if (v === CROWN || v === t.paint) continue;
      if (!t.was.has(j)) t.was.set(j, v);
      set(j, t.paint); api.sound("select", 0.35);
    }
    t.at = i; wake();
  };
  const up = () => { if (!touch) return; const t = touch; touch = null; commit(t.was, t.moved ? -1 : t.first); wake(); };
  const type = (e: KeyboardEvent) => { if (!api.host.closest("[inert]") && ((e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey)) || e.key === "u")) { e.preventDefault(); api.press("undo"); } };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); addEventListener("keydown", type);
  layout(); bar();
  if (placed().length === n && !clash().size) finish(placed()[0]);

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(ending); if (hint) clearTimeout(hint.timer); removeEventListener("keydown", type); canvas.remove(); },
    resize: layout, relook: () => wake(),
    demo(): Gesture | null {
      if (over || hint || touch) return null;
      const wrong = placed().find((i) => !answer.has(i));
      if (wrong !== undefined) return [middle(wrong)];
      const half = s.cells.findIndex((v, i) => v === MARK && answer.has(i));
      if (half >= 0) return [middle(half)];
      const [open, has] = known(true);
      for (let k = 0; k < 400; k++) {
        const st = next(board, open, has);
        if (!st) break;
        if (st.place !== undefined) return [middle(st.place)];
        // Mark what has just been ruled out, as a player would, when it makes one clean stroke.
        const line = st.cut!.filter((i) => s.cells[i] === EMPTY);
        if (line.length > 1 && line.length === st.cut!.length && units.slice(0, 2 * n).some((u) => line.every((i) => u.includes(i))) && line.at(-1)! - line[0] === (line.length - 1) * (line[1] - line[0])) return [middle(line[0]), middle(line.at(-1)!)];
        for (const i of st.cut!) open[i] = false;
      }
      return null;
    },
  };
}
