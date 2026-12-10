// Colour Pour. Also the worked example for new games: rules are pure functions at the top, drawing and touch below.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

// ---- rules ----------------------------------------------------------------------------------

const DEPTH = 4;
type Tubes = number[][];
export const canPour = (t: Tubes, a: number, b: number) => a !== b && t[a].length > 0 && t[b].length < DEPTH && (!t[b].length || t[b].at(-1) === t[a].at(-1));
export const full = (t: number[]) => t.length === DEPTH && t.every((c) => c === t[0]);
export const solved = (t: Tubes) => t.every((x) => !x.length || full(x));
export function pour(t: Tubes, a: number, b: number): [Tubes, number] {
  const n = t.map((x) => [...x]), c = n[a].at(-1)!;
  let k = 0;
  while (n[a].length && n[a].at(-1) === c && n[b].length < DEPTH) { n[b].push(n[a].pop()!); k++; }
  return [n, k];
}
/** Moves worth making: never empties a finished bottle or shifts a single-colour one into an empty one. */
const useful = (t: Tubes) => { const out: [number, number][] = []; let empty = false; for (let b = 0; b < t.length; b++) { if (!t[b].length) { if (empty) continue; empty = true; } for (let a = 0; a < t.length; a++) if (canPour(t, a, b) && !full(t[a]) && !(!t[b].length && t[a].every((c) => c === t[a][0]))) out.push([a, b]); } return out; };
const worth = (t: Tubes) => t.reduce((n, x) => { for (let i = 1; i < x.length; i++) if (x[i] === x[i - 1]) n++; return n + (full(x) ? 2 : 0); }, 0);
/** Depth-first with the tidiest moves first. Returns the moves to finish, or null if none was found within the budget. */
export function solve(start: Tubes, budget = 12000): [number, number][] | null {
  const seen = new Set<string>(), path: [number, number][] = [];
  const go = (t: Tubes): boolean => {
    if (solved(t)) return true;
    const k = t.map((x) => x.join("")).sort().join("|");
    if (seen.has(k) || seen.size > budget) return false;
    seen.add(k);
    for (const [mv, n] of useful(t).map((mv) => [mv, pour(t, ...mv)[0]] as const).sort((p, q) => worth(q[1]) - worth(p[1]))) { path.push(mv); if (go(n)) return true; path.pop(); }
    return false;
  };
  return go(start) ? path : null;
}
export function make(level: number, random: () => number): Tubes {
  const colours = Math.min(8, 2 + Math.ceil(level / 3)), spare = 2;
  for (;;) {
    const bag = Array.from({ length: colours * DEPTH }, (_, i) => Math.floor(i / DEPTH));
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    const t = [...Array.from({ length: colours }, (_, i) => bag.slice(i * DEPTH, (i + 1) * DEPTH)), ...Array.from({ length: spare }, () => [])];
    if (!t.some(full) && solve(t)) return t;
  }
}

// ---- the game -------------------------------------------------------------------------------

interface Saved { tubes: Tubes; history: Tubes[]; moves: number; extra: boolean }

export function start(api: Api): Handle {
  const first = make(api.level, api.random);
  let s: Saved = api.saved ?? { tubes: first, history: [], moves: 0, extra: false };
  let picked = -1, frame = 0, hint: [number, number] | null = null, over = false;
  /** A pour being shown: colour c, k units, from a to b, t from 0 to 1. Rules have already moved on. */
  let flow: { a: number; b: number; c: number; k: number; t: number } | null = null;
  const lift: number[] = [], flash: number[] = [];
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);

  // Where each bottle stands: as large as fits, in one to three rows.
  let w = 40, at: [number, number][] = [];
  function layout() {
    const W = api.width, H = api.height, n = s.tubes.length, d = Math.min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    w = 0;
    for (let rows = 1; rows <= 3; rows++) {
      const cols = Math.ceil(n / rows), q = Math.min(W / (cols * 1.5 + 0.4), H / (rows * 4.5 + 0.5), 62);
      if (q <= w) continue;
      w = q;
      at = s.tubes.map((_, i) => { const r = Math.floor(i / cols), here = Math.min(cols, n - r * cols); return [W / 2 + (i % cols - (here - 1) / 2) * w * 1.5, H / 2 + (r - (rows - 1) / 2) * w * 4.5]; });
    }
    wake();
  }

  function draw(dt: number) {
    const S = api.look.scheme;
    c.clearRect(0, 0, api.width, api.height);
    s.tubes.forEach((tube, i) => {
      lift[i] = (lift[i] ?? 0) + ((i === picked ? 1 : 0) - (lift[i] ?? 0)) * Math.min(1, dt * 18);
      flash[i] = Math.max(0, (flash[i] ?? 0) - dt * 1.6);
      const [x, cy] = at[i], y = cy - lift[i] * w * 0.4, u = w * 0.82, h = u * DEPTH + w * 0.3, top = y - h / 2, r = [w * 0.12, w * 0.12, w * 0.46, w * 0.46];
      c.save(); c.beginPath(); c.roundRect(x - w / 2, top, w, h, r); c.fillStyle = S.light ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.08)"; c.fill(); c.clip();
      const units = tube.map((g) => [g, 1] as [number, number]);
      if (flow && flow.b === i) for (let k = 0; k < flow.k; k++) units[units.length - 1 - k][1] = flow.t;
      if (flow && flow.a === i) for (let k = 0; k < flow.k; k++) units.push([flow.c, 1 - flow.t]);
      let fy = top + h;
      for (const [g, part] of units) {
        const q = u * part; fy -= q;
        c.fillStyle = ramps[g][1]; c.fillRect(x - w / 2, fy, w, q + 0.7); c.fillStyle = ramps[g][2]; c.globalAlpha = 0.55; c.fillRect(x - w * 0.36, fy, w * 0.13, q + 0.7); c.globalAlpha = 1;
        if (api.look.colourblind && part > 0.9) drawGem(c, g, x + w * 0.08, fy + q / 2, u * 0.3);
      }
      if (flash[i]) { c.fillStyle = `rgba(255,255,255,${flash[i] * 0.5})`; c.fillRect(x - w, top, w * 2, h); }
      c.restore();
      const hot = i === picked || hint?.includes(i);
      c.strokeStyle = hot ? S.accent : full(tube) && !(flow?.b === i) ? ramps[tube[0]][2] : S.light ? "rgba(0,0,0,.4)" : "rgba(255,255,255,.55)"; c.lineWidth = hot ? 4 : 2.5;
      c.beginPath(); c.roundRect(x - w / 2, top, w, h, r); c.stroke();
    });
  }
  const moving = () => !!flow || s.tubes.some((_, i) => Math.abs((lift[i] ?? 0) - (i === picked ? 1 : 0)) > 0.01 || (flash[i] ?? 0) > 0);
  let last = 0;
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0;
    if (flow && (flow.t += dt / (api.look.calm ? 0.1 : 0.14 + flow.k * 0.05)) >= 1) { const { b } = flow; flow = null; landed(b); }
    draw(dt);
    if (moving()) frame = requestAnimationFrame(step);
  }

  function landed(b: number) {
    if (!full(s.tubes[b])) return;
    const [x, y] = at[b], g = s.tubes[b][0], done = s.tubes.filter(full).length;
    flash[b] = 1; api.burst(x, y, g, 1.2); api.reward(g, 2, x, y); api.chime(done + 1); api.buzz(16);
    if (solved(s.tubes) && !over) { over = true; setTimeout(() => api.end({ won: true, figures: [["Pours", `${s.moves}`]] }), 650); }
  }

  function bar() {
    api.status(s.moves ? `${s.moves} pours` : "");
    const stuck = !over && !solved(s.tubes) && !useful(s.tubes).length;
    api.notice(stuck ? "No pours left. Undo a few, or add a bottle." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !s.history.length, strong: stuck, act: () => { if (flow || over) return; s = { ...s, tubes: s.history.at(-1)!, history: s.history.slice(0, -1) }; picked = -1; hint = null; api.sound("undo"); changed(); layout(); } },
      { icon: "hint", label: "Hint", act: () => { if (flow || over) return; const p = solve(s.tubes); if (!p?.length) { api.notice("This can't be finished from here. Undo a few pours."); return; } hint = p[0]; picked = -1; api.sound("hint"); wake(); } },
      { icon: "plus", label: "Bottle", off: s.extra, act: () => { if (flow || over) return; s = { ...s, extra: true, tubes: [...s.tubes, []], history: s.history.map((h) => [...h, []]) }; api.sound("deal"); changed(); layout(); } },
    ]);
  }
  const changed = () => { api.save(s); bar(); wake(); };

  function tap(i: number) {
    if (over || flow) return;
    hint = null;
    if (i < 0) picked = -1;
    else if (picked < 0) { if (s.tubes[i].length && !full(s.tubes[i])) { picked = i; api.sound("select"); api.buzz(5); } }
    else if (picked === i) { picked = -1; api.sound("deselect"); }
    else if (canPour(s.tubes, picked, i)) {
      const a = picked, g = s.tubes[a].at(-1)!, [tubes, k] = pour(s.tubes, a, i);
      s = { ...s, tubes, history: [...s.history, s.tubes].slice(-200), moves: s.moves + 1 };
      flow = { a, b: i, c: g, k, t: 0 }; picked = -1; api.sound("select", 0.7); changed();
    } else { picked = s.tubes[i].length && !full(s.tubes[i]) ? i : -1; api.sound("blocked"); }
    wake();
  }
  const down = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y;
    tap(at.findIndex(([ax, ay]) => Math.abs(x - ax) < w * 0.75 && Math.abs(y - ay) < w * 2.2));
  };
  canvas.addEventListener("pointerdown", down);
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); canvas.remove(); },
    resize: layout, relook: wake,
    demo(): Gesture | null {
      if (flow || over) return null;
      const p = solve(s.tubes);
      return p?.length ? [at[picked < 0 ? p[0][0] : picked === p[0][0] ? p[0][1] : picked]] : null;
    },
  };
}
