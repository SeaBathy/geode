// Block Fit: touch, movement and drawing.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { DIAMOND, drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

const { N } = r, { min, max, floor, round, sin } = Math;
interface Saved { s: r.State; log: r.State[] }
const outBack = (t: number, k = 1.7) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };

function good(s: any): s is r.State {
  return s && Array.isArray(s.g) && s.g.length === 64 && s.g.every((c: any) => Number.isInteger(c) && c >= -1 && c < 8) && Array.isArray(s.hand) && s.hand.length === 3 && s.hand.some((p: any) => p)
    && s.hand.every((p: any) => p === null || (p && r.shapes[p.k] && ramps[p.c])) && [s.seed, s.score, s.streak, s.miss, s.lines].every(Number.isInteger)
    && [s.x, s.ice].every((l) => l === undefined || (Array.isArray(l) && l.every((i: any) => Number.isInteger(i) && i >= 0 && i < 64)));
}

/** A cut block filling the unit square, lit from the top left. */
export function drawBlock(c: CanvasRenderingContext2D, g: number, x: number, y: number, z: number) {
  const q = ramps[g], b = 0.17, f = (t: string, ...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fillStyle = t; c.fill(); };
  c.save(); c.translate(x, y); c.scale(z, z); c.beginPath(); c.roundRect(0.025, 0.025, 0.95, 0.95, 0.13); c.clip();
  c.fillStyle = q[1]; c.fillRect(0, 0, 1, 1);
  f(mix(q[1], q[2], 0.85), 0, 0, 1, 0, 1 - b, b, b, b); f(mix(q[1], q[2], 0.42), 0, 0, b, b, b, 1 - b, 0, 1);
  f(mix(q[1], q[0], 0.36), 1, 0, 1, 1, 1 - b, 1 - b, 1 - b, b); f(mix(q[1], q[0], 0.62), 0, 1, b, 1 - b, 1 - b, 1 - b, 1, 1);
  f(mix(q[1], q[2], 0.2), b, b, 1 - b, b, b, 1 - b);
  c.restore();
}

export function start(api: Api): Handle {
  const quest = api.variant === "quest", deal = quest ? r.quest(api.daily ? 12 : api.level, api.random) : r.begin(api.random), kept = api.saved, ok = kept && good(kept.s) && !!kept.s.x === quest && Array.isArray(kept.log) && kept.log.every(good);
  let { s, log }: Saved = ok ? kept : { s: deal, log: [] };
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const j = new Juice(api.host, () => api.look.calm, canvas);

  let d = 1, cell = 40, ox = 0, oy = 0, small = 20, lift = 50, slots: { x: number; y: number; w: number; h: number }[] = [];
  let back = document.createElement("canvas"), tiles: HTMLCanvasElement[] = [];
  let frame = 0, last = 0, time = 0, over = false, timer = 0, shake = 0, shownScore = s.score;
  const born: number[] = Array(64).fill(1); // 0 to 1 as a placed block settles
  let going: { i: number; c: number; t: number; power: number }[] = [], arrive = [1, 1, 1], hint: r.Step | null = null;
  /** The piece in hand: where its top left corner is drawn, how large, and where it would land. */
  let drag: { slot: number; id: number; fx: number; fy: number; grow: number; spot: number[] | null; lines: number[] } | null = null;
  let home: { slot: number; x: number; y: number; z: number; t: number } | null = null;
  let best: { of: r.State; plan: ReturnType<typeof r.plan> } | null = null;
  const plan = () => { if (best?.of !== s) best = { of: s, plan: r.plan(s.g, s.hand, s.x, s.ice) }; return best.plan; };

  function layout() {
    const W = api.width, H = api.height, side = W > H * 1.1; d = min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d;
    if (side) {
      cell = floor(min((H - 16) / N, (W - 200) / N, 80)); small = min(cell * 0.6, (H - 24) / 3 / 5.2);
      const tw = max(small * 5.4, 110), all = cell * N + 24 + tw, sh = (cell * N) / 3; ox = floor((W - all) / 2); oy = floor((H - cell * N) / 2);
      slots = [0, 1, 2].map((i) => ({ x: ox + cell * N + 24, y: oy + i * sh, w: tw, h: sh }));
    } else {
      cell = floor(min((W - 16) / N, (H - 24) / (N + 2.9), 80)); const bw = cell * N; small = min(cell * 0.56, bw / 3 / 5.3);
      const th = small * 5.3, gap = min(26, H - bw - th - 12), all = bw + gap + th; ox = floor((W - bw) / 2); oy = floor((H - all) / 2);
      slots = [0, 1, 2].map((i) => ({ x: ox + (i * bw) / 3, y: oy + bw + gap, w: bw / 3, h: th }));
    }
    lift = min(max(cell * 1.05, 34), 64);
    look();
  }
  function look() {
    const S = api.look.scheme, z = Math.ceil(cell * d);
    tiles = ramps.map((_, g) => { const e = document.createElement("canvas"); e.width = e.height = z; drawBlock(e.getContext("2d")!, g, 0, 0, z); return e; });
    back = document.createElement("canvas"); back.width = canvas.width; back.height = canvas.height;
    const b = back.getContext("2d")!; b.setTransform(d, 0, 0, d, 0, 0);
    b.fillStyle = S.line; b.beginPath(); b.roundRect(ox - 5, oy - 5, cell * N + 10, cell * N + 10, 13); b.fill();
    b.fillStyle = S.light ? "#AEB7AF" : mix(S.shade, S.bottom, 0.25); b.beginPath(); b.roundRect(ox - 2, oy - 2, cell * N + 4, cell * N + 4, 10); b.fill();
    b.fillStyle = S.light ? "#DDE1DA" : mix(S.shade, S.panel, 0.55);
    for (let i = 0; i < 64; i++) { b.beginPath(); b.roundRect(ox + (i % N) * cell + 1, oy + floor(i / N) * cell + 1, cell - 2, cell - 2, cell * 0.13); b.fill(); }
    wake();
  }

  // ---- drawing --------------------------------------------------------------------------------

  const tile = (g: number, x: number, y: number, z: number) => c.drawImage(tiles[g], x, y, z, z);
  const shape = (p: r.Held, x: number, y: number, z: number) => { for (const [u, v] of r.shapes[p.k].cells) tile(p.c, x + u * z, y + v * z, z); };
  /** Top left corner of a piece resting in its slot. */
  const rest = (i: number, z = small): [number, number] => { const q = r.shapes[s.hand[i]!.k], b = slots[i]; return [b.x + b.w / 2 - (q.w * z) / 2, b.y + b.h / 2 - (q.h * z) / 2]; };
  const heldAt = (g: NonNullable<typeof drag>): [number, number] => { const q = r.shapes[s.hand[g.slot]!.k]; return [g.fx - (q.w * cell) / 2, g.fy - lift - q.h * cell]; };

  function draw() {
    const S = api.look.scheme;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(d, 0, 0, d, shake ? sin(time * 70) * shake * 6 * d : 0, shake ? sin(time * 83) * shake * 5 * d : 0);
    c.drawImage(back, 0, 0, api.width, api.height);
    const glow = new Set(drag?.lines.flatMap(r.lineCells)), colour = drag ? s.hand[drag.slot]!.c : 0;
    for (let i = 0; i < 64; i++) {
      const x = ox + (i % N) * cell, y = oy + floor(i / N) * cell;
      if (s.g[i] >= 0) {
        const z = cell * (born[i] < 1 ? 0.72 + 0.28 * outBack(born[i], 2.4) : 1), o = (cell - z) / 2;
        // Blocks in a line about to clear take the colour of the piece in hand.
        tile(glow.has(i) ? colour : s.g[i], x + o, y + o, z);
        if (glow.has(i)) { c.fillStyle = "rgba(255,255,255,.28)"; c.beginPath(); c.roundRect(x + 1, y + 1, cell - 2, cell - 2, cell * 0.13); c.fill(); }
      }
    }
    for (const i of s.x ?? []) drawGem(c, DIAMOND, ox + ((i % N) + 0.5) * cell, oy + (floor(i / N) + 0.53) * cell, cell * 0.33);
    for (const i of s.ice ?? []) frost(ox + (i % N) * cell, oy + floor(i / N) * cell);
    if (drag?.spot) for (const i of drag.spot) { const x = ox + (i % N) * cell, y = oy + floor(i / N) * cell; c.globalAlpha = 0.42; tile(colour, x, y, cell); c.globalAlpha = 1; c.strokeStyle = S.light ? ramps[colour][0] : ramps[colour][2]; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 2, y + 2, cell - 4, cell - 4, cell * 0.1); c.stroke(); }
    if (hint && s.hand[hint.slot] && !drag) { c.lineWidth = 3.5; c.strokeStyle = S.accent; for (const i of hint.spot) { c.beginPath(); c.roundRect(ox + (i % N) * cell + 3, oy + floor(i / N) * cell + 3, cell - 6, cell - 6, cell * 0.12); c.stroke(); } const b = slots[hint.slot]; c.beginPath(); c.roundRect(b.x + 3, b.y + 2, b.w - 6, b.h - 4, 14); c.stroke(); }
    for (const g of going) {
      if (g.t < 0) { tile(g.c, ox + (g.i % N) * cell, oy + floor(g.i / N) * cell, cell); continue; }
      const q = g.t / 0.24, z = cell * (q < 0.3 ? 1 + q * 0.6 : max(0, 1.18 * (1 - ((q - 0.3) / 0.7) ** 2))), x = ox + ((g.i % N) + 0.5) * cell - z / 2, y = oy + (floor(g.i / N) + 0.5) * cell - z / 2;
      tile(g.c, x, y, z); c.globalAlpha = min(0.9, q * 2.5); c.fillStyle = "#fff"; c.beginPath(); c.roundRect(x + z * 0.03, y + z * 0.03, z * 0.94, z * 0.94, z * 0.13); c.fill(); c.globalAlpha = 1;
    }
    s.hand.forEach((p, i) => {
      if (!p || drag?.slot === i || home?.slot === i || arrive[i] <= 0) return;
      const k = max(0.01, arrive[i] < 1 ? outBack(arrive[i], 1.4) : 1), z = small * k;
      c.globalAlpha = r.anywhere(s.g, p.k) ? 1 : 0.35; shape(p, ...rest(i, z), z); c.globalAlpha = 1;
    });
    if (home && s.hand[home.slot]) { const e = 1 - (1 - min(1, home.t)) ** 3, [x, y] = rest(home.slot), h = home; shape(s.hand[h.slot]!, h.x + (x - h.x) * e, h.y + (y - h.y) * e, h.z + (small - h.z) * e); }
    if (drag) {
      const [x, y] = heldAt(drag), g = 1 - (1 - drag.grow) ** 3, [u, v] = rest(drag.slot), z = small + (cell - small) * g, p = s.hand[drag.slot]!;
      c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = 14 * d; c.shadowOffsetY = 8 * d;
      c.beginPath(); for (const [a, b] of r.shapes[p.k].cells) c.rect(u + (x - u) * g + a * z + 2, v + (y - v) * g + b * z + 2, z - 4, z - 4); c.fillStyle = ramps[p.c][0]; c.fill();
      c.shadowColor = "transparent"; c.shadowBlur = c.shadowOffsetY = 0;
      shape(p, u + (x - u) * g, v + (y - v) * g, z);
    }
  }

  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(at: number) {
    const dt = min(0.05, max(0, at - last) / 1000), quick = api.look.calm ? 3 : 1; last = at; frame = 0; time += dt;
    let busy = false;
    for (let i = 0; i < 64; i++) if (born[i] < 1) { born[i] = min(1, born[i] + (dt * quick) / 0.2); busy = true; }
    for (let i = 0; i < 3; i++) if (arrive[i] < 1) { arrive[i] = min(1, arrive[i] + (dt * quick) / 0.22); busy = true; }
    going = going.filter((g) => { const was = g.t; g.t += dt; if (was < 0 && g.t >= 0 && g.power) { api.burst(ox + ((g.i % N) + 0.5) * cell, oy + (floor(g.i / N) + 0.5) * cell, g.c, g.power); j.gem(ox + ((g.i % N) + 0.5) * cell, oy + (floor(g.i / N) + 0.5) * cell, g.c, cell * 0.5, 0.6); } return g.t < 0.24; });
    if (home && (home.t += (dt * quick) / 0.2) >= 1) { home = null; busy = true; }
    if (drag && drag.grow < 1) { drag.grow = min(1, drag.grow + dt / 0.09); busy = true; }
    shake = max(0, shake - dt * 3);
    if (shownScore !== s.score) { const gap = s.score - shownScore; shownScore = gap < 0 || api.look.calm ? s.score : shownScore + Math.ceil(gap * min(1, dt * 9)); api.score(shownScore); busy = true; }
    draw();
    if (busy || going.length || home || shake) wake();
  }

  // ---- play -----------------------------------------------------------------------------------

  function bar() {
    api.status([s.x && `${s.x.length} ${s.x.length === 1 ? "crystal" : "crystals"} left`, s.streak > 1 && `streak ×${s.streak}`].filter(Boolean).join("  ·  "));
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length || over, act: undo },
      { icon: "hint", label: "Hint", act: () => { if (over) return; const p = plan(); if (!p) return; hint = p.steps[0]; api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  /** A pane of ice over a cell. */
  function frost(x: number, y: number) {
    c.save(); c.translate(x, y); c.scale(cell, cell); c.beginPath(); c.roundRect(0.03, 0.03, 0.94, 0.94, 0.13); c.fillStyle = "rgba(214,240,255,.62)"; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 0.07; c.stroke(); c.clip();
    c.lineWidth = 0.045; c.strokeStyle = "rgba(60,110,150,.75)"; c.beginPath(); c.moveTo(0.1, 0.36); c.lineTo(0.36, 0.1); c.moveTo(0.1, 0.56); c.lineTo(0.24, 0.42); c.moveTo(0.9, 0.62); c.lineTo(0.62, 0.9); c.stroke(); c.restore();
  }
  /** Smash: clears the three by three around the cell you tap. */
  let smash: (() => void) | null = null;
  function power() {
    api.notice(smash ? "Tap the board to smash a 3 × 3 square." : "");
    api.power({ icon: "hammer", label: "Smash", need: 8, armed: !!smash, act: (spend) => { if (over || drag) return; smash = smash ? null : spend; power(); } });
  }
  function hammer(i: number) {
    const cx = i % N, cy = floor(i / N), hit = s.g.flatMap((g, j) => (g >= 0 && Math.abs((j % N) - cx) < 2 && Math.abs(floor(j / N) - cy) < 2 ? [j] : []));
    if (!hit.length) { api.sound("blocked"); return; }
    log = [...log, s].slice(-200); hint = null;
    for (const j of hit) going.push({ i: j, c: s.g[j], t: -Math.hypot((j % N) - cx, floor(j / N) - cy) * 0.03 - 0.01, power: 0.5 });
    const was = s; s = { ...s, g: s.g.map((g, j) => (hit.includes(j) ? -1 : g)), score: s.score + hit.length * 2, ...(s.x && { x: s.x.filter((j) => !hit.includes(j)) }), ...(s.ice && { ice: s.ice.filter((j) => !hit.includes(j)) }) }; free(was);
    if (!api.look.calm) shake = 0.6;
    smash!(); smash = null; power(); api.save({ s, log }); bar(); check(); wake();
  }
  function undo() {
    if (!log.length || drag) return;
    clearTimeout(timer); over = false; s = log.at(-1)!; log = log.slice(0, -1); hint = null; home = null; going = []; arrive = [1, 1, 1]; born.fill(1);
    api.sound("undo"); api.save({ s, log }); bar(); check(); wake();
  }
  /** Nothing fits: say so, pause long enough to see it, then offer to undo. */
  function check() {
    if (s.x && !s.x.length && !over) {
      over = true; api.say("All free", ox + cell * 4, oy + cell * 4, 7); api.sound("surge", 0.8); sfx.win(); j.confetti(api.width / 2, oy, api.width);
      s.g.forEach((g, i) => { if (g >= 0) going.push({ i, c: g, t: -0.25 - (floor(i / N) + (i % N)) * 0.03, power: 0.4 }); }); s = { ...s, g: s.g.map(() => -1) }; wake();
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Pieces", `${log.length}`], ["Lines", `${s.lines}`]] }), 1300); return;
    }
    if (!r.stuck(s) || over) return;
    over = true; bar(); sfx.lose();
    timer = window.setTimeout(() => api.end({ won: false, title: "No room left", text: "None of these pieces fit.", figures: [["Lines", `${s.lines}`]], undo: log.length ? undo : undefined }), 900);
  }

  /** Crystals that were locked in and no longer are. */
  function free(was: r.State) { for (const i of was.x ?? []) if (!s.x!.includes(i)) { const x = ox + ((i % N) + 0.5) * cell, y = oy + (floor(i / N) + 0.5) * cell; api.reward(7, 1, x, y); api.burst(x, y, 7, 0.9); } else if (was.ice?.includes(i) && !s.ice!.includes(i)) { api.burst(ox + ((i % N) + 0.5) * cell, oy + (floor(i / N) + 0.5) * cell, 7, 0.4); api.sound("gem"); } }

  function place(slot: number, spot: number[]) {
    const p = s.hand[slot]!, was = s, q = r.place(s, slot, spot), mx = spot.reduce((t, i) => t + (i % N), 0) / spot.length, my = spot.reduce((t, i) => t + floor(i / N), 0) / spot.length;
    log = [...log, was].slice(-200); s = q.s; hint = null;
    const x = ox + (mx + 0.5) * cell, y = oy + (my + 0.5) * cell;
    free(was);
    if (q.lines.length) {
      const cells = new Set(q.lines.flatMap(r.lineCells));
      for (const i of cells) if (s.g[i] < 0) going.push({ i, c: p.c, t: api.look.calm ? 0 : -Math.hypot((i % N) - mx, floor(i / N) - my) * 0.032 - 0.02, power: cells.size > 20 ? 0.2 : 0.32 });
      for (const i of spot) if (!cells.has(i)) born[i] = 0;
      const n = q.lines.length; api.chime(min(12, s.streak + n - 1)); for (let k = 1; k < n; k++) setTimeout(() => api.chime(min(12, s.streak + n - 1 + k * 2)), k * 90);
      api.burst(x, y, p.c, 0.5 + n * 0.4); sfx.burst(min(9, s.streak + n - 1)); if (n >= 2) { sfx.combo(); j.shake(3 + n * 2); } j.ring(x, y, cell * (1 + n)); api.reward(p.c, min(4, n), x, y); api.buzz(min(20, 8 + n * 4));
      if (n > 1 && !api.look.calm) shake = min(1, n * 0.25);
      if (q.clean) { j.confetti(api.width / 2, oy, api.width); sfx.magic(5); api.say("Board clear", ox + cell * 4, oy + cell * 4, 7); api.reward(7, 3, ox + cell * 4, oy + cell * 4); api.sound("surge"); }
      else if (n > 1) api.say(["", "", "Double", "Triple", "Four lines", "Five lines", "Six lines"][n] ?? "Wow", x, y - cell, p.c);
      if (s.streak > 1) api.say(`×${s.streak}`, x, y + (n > 1 || q.clean ? cell * 0.6 : -cell * 0.4), 4);
    } else { for (const i of spot) born[i] = 0; sfx.land(); api.buzz(8); }
    if (was.hand.filter(Boolean).length === 1) { arrive = [0, -0.25, -0.5]; api.sound("deal", 0.5); }
    api.save({ s, log }); bar(); check(); wake();
  }

  /** The nearest place the held piece fits, within most of a cell of where it is held. */
  function aim() {
    const g = drag!, k = s.hand[g.slot]!.k, [x, y] = heldAt(g), u = (x - ox) / cell, v = (y - oy) / cell;
    let spot: number[] | null = null, near = 0.95;
    for (let b = floor(v); b <= floor(v) + 1; b++) for (let a = floor(u); a <= floor(u) + 1; a++) { const q = r.spotAt(k, a, b), e = Math.hypot(u - a, v - b); if (q && e < near && r.fits(s.g, q)) { near = e; spot = q; } }
    if (spot?.[0] !== g.spot?.[0]) { const t = [...s.g]; spot?.forEach((i) => (t[i] = 0)); g.lines = spot ? r.full(t) : []; if (spot && g.lines.length) api.buzz(5); }
    g.spot = spot;
  }
  const at = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  function down(e: PointerEvent) {
    if (over || drag) return;
    const [x, y] = at(e);
    if (smash) { const u = floor((x - ox) / cell), v = floor((y - oy) / cell); if (u >= 0 && v >= 0 && u < N && v < N) { hammer(v * N + u); return; } smash = null; power(); }
    const i = slots.findIndex((b) => x >= b.x && x < b.x + b.w && y >= b.y - 14 && y < b.y + b.h + 14);
    if (i < 0 || !s.hand[i]) return;
    canvas.setPointerCapture(e.pointerId); home = null; arrive[i] = 1;
    drag = { slot: i, id: e.pointerId, fx: x, fy: y, grow: 0, spot: null, lines: [] }; api.sound("select", 0.6); api.buzz(5); wake();
  }
  function move(e: PointerEvent) { if (drag?.id !== e.pointerId) return; [drag.fx, drag.fy] = at(e); aim(); wake(); }
  function up(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return;
    const g = drag; if (e.type === "pointerup") { [g.fx, g.fy] = at(e); aim(); } else g.spot = null;
    const [x, y] = heldAt(g); drag = null;
    if (g.spot) place(g.slot, g.spot); else { home = { slot: g.slot, x, y, z: cell, t: 0 }; if (g.fy < slots[g.slot].y) api.sound("blocked", 0.6); }
    wake();
  }
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  if (!ok) arrive = [0, -0.25, -0.5];
  api.score(s.score); layout(); bar(); power(); check();

  return {
    destroy() { cancelAnimationFrame(frame); frame = -1; clearTimeout(timer); j.destroy(); canvas.remove(); },
    resize: layout, relook: look,
    demo(): Gesture | null {
      if (over || drag || home || going.length || arrive.some((x) => x < 1)) return null;
      const p = plan()?.steps[0];
      if (!p) return null;
      const q = r.shapes[s.hand[p.slot]!.k], b = slots[p.slot], first = p.spot[0], lead = q.cells[0][0];
      const x = ox + ((first % N) - lead + q.w / 2) * cell, y = oy + (floor(first / N) + q.h) * cell + lift;
      return [[b.x + b.w / 2, b.y + b.h / 2], [round(x), round(y)]];
    },
  };
}
