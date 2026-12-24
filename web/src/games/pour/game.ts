// Colour Pour. Also the worked example for new games: rules.ts holds pure functions, here are drawing and touch.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as rules from "./rules";
import type { Tubes } from "./rules";

// ---- the game -------------------------------------------------------------------------------

interface Saved { tubes: Tubes; history: Tubes[]; moves: number; extra: boolean; dark?: number[] }

export function start(api: Api): Handle {
  const first = rules.make(api.level, api.random);
  let s: Saved = api.saved ?? { tubes: first.tubes, history: [], moves: 0, extra: false, dark: first.dark };
  // From the bottles themselves, so a game saved before a change to the levels can still be finished.
  const units = s.tubes.flat(), depth = units.length / new Set(units).size, { canPour, full, pour, solve, solved, useful } = rules.sized(depth), tall = depth * 0.82 + 0.3;
  let picked = -1, frame = 0, hint: [number, number] | null = null, over = false;
  /** A pour being shown: colour c, k units, from a to b, t from 0 to 1. Rules have already moved on. */
  let flow: { a: number; b: number; c: number; k: number; t: number } | null = null;
  const lift: number[] = [], flash: number[] = [];
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  // Where each bottle stands: as large as fits, in one to three rows.
  let w = 40, at: [number, number][] = [];
  function layout() {
    const W = api.width, H = api.height, n = s.tubes.length, d = Math.min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    w = 0;
    for (let rows = 1; rows <= 3; rows++) {
      const cols = Math.ceil(n / rows), q = Math.min(W / (cols * 1.5 + 0.4), H / (rows * (tall + 0.92) + 0.5), 62);
      if (q <= w) continue;
      w = q;
      at = s.tubes.map((_, i) => { const r = Math.floor(i / cols), here = Math.min(cols, n - r * cols); return [W / 2 + (i % cols - (here - 1) / 2) * w * 1.5, H / 2 + (r - (rows - 1) / 2) * w * (tall + 0.92)]; });
    }
    wake();
  }

  /** A colour seen through round glass: dark at the sides, bright left of the middle. */
  const liquid = (g: number, x: number) => { const q = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0), m = ramps[g]; q.addColorStop(0, mix(m[0], m[1], 0.45)); q.addColorStop(0.3, mix(m[1], m[2], 0.45)); q.addColorStop(0.55, m[1]); q.addColorStop(1, mix(m[0], m[1], 0.25)); return q; };
  function draw(dt: number) {
    const S = api.look.scheme;
    c.clearRect(0, 0, api.width, api.height);
    s.tubes.forEach((tube, i) => {
      lift[i] = (lift[i] ?? 0) + ((i === picked ? 1 : 0) - (lift[i] ?? 0)) * Math.min(1, dt * 18);
      flash[i] = Math.max(0, (flash[i] ?? 0) - dt * 1.6);
      const [x, cy] = at[i], y = cy - lift[i] * w * 0.4, u = w * 0.82, h = u * depth + w * 0.3, top = y - h / 2, r = [w * 0.12, w * 0.12, w * 0.46, w * 0.46];
      // Shadow on the bench, then the inside of the glass.
      c.fillStyle = "rgba(0,0,0,.28)"; c.beginPath(); c.ellipse(x + w * 0.08, cy + h / 2 + w * 0.05, w * 0.52, w * 0.12, 0, 0, 7); c.fill();
      c.save(); c.beginPath(); c.roundRect(x - w / 2, top, w, h, r); c.fillStyle = S.light ? "rgba(20,50,80,.12)" : "rgba(190,225,255,.11)"; c.fill(); c.clip();
      const units = tube.map((g) => [g, 1] as [number, number]), dark = s.dark?.[i] ?? 0;
      if (flow && flow.b === i) for (let k = 0; k < flow.k; k++) units[units.length - 1 - k][1] = flow.t;
      if (flow && flow.a === i) for (let k = 0; k < flow.k; k++) units.push([flow.c, 1 - flow.t]);
      let fy = top + h;
      for (const [k, [g, part]] of units.entries()) {
        const q = u * part; fy -= q;
        if (k < dark) {
          c.fillStyle = S.light ? "#8B9491" : "#59636B"; c.fillRect(x - w / 2, fy, w, q + 0.7); c.fillStyle = S.light ? "#77807D" : "#4A535A"; c.fillRect(x - w / 2, fy + q - 1.5, w, 2);
          c.fillStyle = "#fff"; c.font = `700 ${u * 0.56}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", x, fy + q / 2 + u * 0.03); continue;
        }
        c.fillStyle = liquid(g, x); c.fillRect(x - w / 2, fy, w, q + 0.7);
        // A curved skin where a colour ends, and a few bubbles caught in it.
        if (k === units.length - 1 || units[k + 1][0] !== g || k + 1 < dark) { if (q > 2) { c.fillStyle = ramps[g][2]; c.beginPath(); c.ellipse(x, fy + 0.5, w / 2, w * 0.085, 0, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.28)"; c.beginPath(); c.ellipse(x - w * 0.08, fy - w * 0.005, w * 0.3, w * 0.035, 0, 0, 7); c.fill(); } }
        c.fillStyle = "rgba(255,255,255,.3)"; for (let b = 0; b < 3; b++) { const bx = x + (((i * 7 + k * 5 + b * 11) % 13) / 13 - 0.4) * w * 0.6, by = fy + q * (((i * 3 + k * 7 + b * 5) % 11) / 14 + 0.2); c.beginPath(); c.arc(bx, by, w * (0.018 + (b % 2) * 0.014), 0, 7); c.fill(); }
        if (api.look.colourblind && part > 0.9) drawGem(c, g, x + w * 0.08, fy + q / 2, u * 0.3);
      }
      if (flash[i]) { c.fillStyle = `rgba(255,255,255,${flash[i] * 0.5})`; c.fillRect(x - w, top, w * 2, h); }
      c.restore();
      const hot = i === picked || hint?.includes(i);
      c.strokeStyle = hot ? S.accent : full(tube) && !(flow?.b === i) ? ramps[tube[0]][2] : S.light ? "rgba(0,0,0,.4)" : "rgba(255,255,255,.55)"; c.lineWidth = hot ? 4 : 2.5;
      c.beginPath(); c.roundRect(x - w / 2, top, w, h, r); c.stroke();
      // Light down the glass, and a thick rolled lip.
      c.fillStyle = "rgba(255,255,255,.34)"; c.beginPath(); c.roundRect(x - w * 0.39, top + w * 0.2, w * 0.1, h - w * 0.75, w * 0.05); c.fill(); c.fillStyle = "rgba(255,255,255,.16)"; c.beginPath(); c.roundRect(x + w * 0.31, top + w * 0.2, w * 0.05, h * 0.55, w * 0.03); c.fill();
      c.fillStyle = S.light ? "#B9CBD8" : "#A9C4D8"; c.beginPath(); c.roundRect(x - w * 0.58, top - w * 0.09, w * 1.16, w * 0.17, w * 0.085); c.fill(); c.fillStyle = "rgba(255,255,255,.75)"; c.beginPath(); c.roundRect(x - w * 0.5, top - w * 0.065, w * 0.72, w * 0.05, w * 0.025); c.fill();
    });
  }
  const moving = () => !!flow || s.tubes.some((_, i) => Math.abs((lift[i] ?? 0) - (i === picked ? 1 : 0)) > 0.01 || (flash[i] ?? 0) > 0);
  let last = 0;
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0;
    if (flow && (flow.t += dt / (api.look.calm ? 0.1 : 0.14 + flow.k * 0.05)) >= 1) { const { b } = flow; flow = null; landed(b); }
    draw(dt);
    if ((moving()) && !frame) frame = requestAnimationFrame(step);
  }

  function landed(b: number) {
    if (!full(s.tubes[b])) return;
    const [x, y] = at[b], g = s.tubes[b][0], done = s.tubes.filter(full).length;
    flash[b] = 1; api.burst(x, y, g, 1.2); sfx.made(); jc.ring(x, y, 60); jc.stars(x, y, 40, 8); api.reward(g, 2, x, y); api.chime(done + 1); api.buzz(16);
    if (solved(s.tubes) && !over) { over = true; setTimeout(() => api.end({ won: true, figures: [["Pours", `${s.moves}`]] }), 650); }
  }

  /** The way to the end, kept for as long as it is followed: a new search after every pour could lead round in circles. */
  let way: { from: Tubes; moves: [number, number][] } | null = null;
  function route() {
    if (way?.from !== s.tubes) { const moves = solve(s.tubes); way = moves && { from: s.tubes, moves }; }
    return way?.moves;
  }

  function bar() {
    api.status(s.moves ? `${s.moves} pours` : "");
    const stuck = !over && !solved(s.tubes) && !useful(s.tubes).length;
    api.notice(stuck ? "No pours left. Undo a few, or add a bottle." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !s.history.length, strong: stuck, act: () => { if (flow || over) return; s = { ...s, tubes: s.history.at(-1)!, history: s.history.slice(0, -1) }; picked = -1; hint = null; api.sound("undo"); changed(); layout(); } },
      { icon: "hint", label: "Hint", act: () => { if (flow || over) return; const p = route(); if (!p?.length) { api.notice("This can't be finished from here. Undo a few pours."); return; } hint = p[0]; picked = -1; api.sound("hint"); api.hinted(); wake(); } },
      { icon: "plus", label: "Bottle", off: s.extra, act: () => { if (flow || over) return; s = { ...s, extra: true, tubes: [...s.tubes, []], dark: s.dark && [...s.dark, 0], history: s.history.map((h) => [...h, []]) }; api.sound("deal"); changed(); layout(); } },
    ]);
  }
  /** What has come to the top stays known, even after undo. */
  const changed = () => { if (s.dark) s = { ...s, dark: rules.uncover(s.tubes, s.dark) }; api.save(s); bar(); wake(); };

  function tap(i: number) {
    if (over || flow) return;
    hint = null;
    if (i < 0) picked = -1;
    else if (picked < 0) { if (s.tubes[i].length && !full(s.tubes[i])) { picked = i; api.sound("select"); api.buzz(5); } }
    else if (picked === i) { picked = -1; api.sound("deselect"); }
    else if (canPour(s.tubes, picked, i)) {
      const a = picked, g = s.tubes[a].at(-1)!, [tubes, k] = pour(s.tubes, a, i);
      const next = way?.from === s.tubes && way.moves[0]?.[0] === a && way.moves[0][1] === i ? way.moves.slice(1) : null; way = next && { from: tubes, moves: next };
      s = { ...s, tubes, history: [...s.history, s.tubes].slice(-200), moves: s.moves + 1 };
      flow = { a, b: i, c: g, k, t: 0 }; picked = -1; api.sound("select", 0.7); changed();
    } else { picked = s.tubes[i].length && !full(s.tubes[i]) ? i : -1; sfx.nope(); }
    wake();
  }
  const down = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y;
    tap(at.findIndex(([ax, ay]) => Math.abs(x - ax) < w * 0.75 && Math.abs(y - ay) < w * (tall / 2 + 0.2)));
  };
  canvas.addEventListener("pointerdown", down);
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); jc.destroy(); canvas.remove(); },
    resize: layout, relook: wake,
    demo(): Gesture | null {
      if (flow || over) return null;
      const p = route();
      return p?.length ? [at[picked < 0 ? p[0][0] : picked === p[0][0] ? p[0][1] : picked]] : null;
    },
  };
}
