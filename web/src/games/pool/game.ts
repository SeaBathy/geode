// Eight-ball pool against the computer. Tap the table to aim, then drag along the power strip and let go to shoot.
// With ball in hand, drag the cue ball to place it first.
import { frameNow } from "../../arcade/clock";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { ballColour, PoolScene } from "./scene";
import * as r from "./rules";

type Skill = "easy" | "medium" | "hard";
interface Saved { s: r.State; aim: number; pending: { shot: r.Shot; broke: boolean } | null }
const SKILL: Record<Skill, number> = { easy: 0.15, medium: 0.6, hard: 0.95 };

export function start(api: Api): Handle {
  const skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as Skill, friend = api.variant === "friend";
  const sv = api.saved as Saved | null;
  let k: Saved = sv && sv.s && Array.isArray(sv.s.balls) && sv.s.balls.length === 16 ? sv : { s: r.rack(Math.random), aim: -Math.PI / 2, pending: null };
  let settle = 0.4, planned: { key: string; p: r.Plan } | null = null;
  let s = k.s, rolling = false, first = { n: -1 }, potted: number[] = [], over = false, frame = 0, last = 0, timer = 0, power = 0, drag: "cue" | "aim" | "power" | null = null, botAim: number | null = null, sounds = 0;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!; canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let sc: PoolScene | null = null;
  let W = 360, H = 640, d = 1, scale = 6, left = 0, top = 40, bar = { x: 0, y: 0, w: 0, h: 0 };
  const X = (x: number) => left + x * scale, Y = (y: number) => top + y * scale;
  function layout() {
    W = api.width; H = api.height; d = Math.min(devicePixelRatio || 1, 2.5); canvas.width = W * d; canvas.height = H * d;
    const pad = 5.5; scale = Math.min(W / (r.TW + pad * 2), (H - 130) / (r.TL + pad * 2)); left = (W - r.TW * scale) / 2; top = 34 + pad * scale;
    bar = { x: 24, y: Math.min(H - 52, Y(r.TL) + pad * scale + 14), w: W - 48, h: 30 }; wake();
  }
  const mine = () => !over && !rolling && !timer && (friend || s.turn === 0) && s.winner < 0;
  const who = (p: number) => (friend ? `Player ${p + 1}` : p === 0 ? "You" : "Computer");

  // ---- drawing ------------------------------------------------------------------------------
  function draw(dt: number) {
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    if (sc) sc.draw({ scale, left, top }, W, H, s.balls, dt);
    else { c.fillStyle = "#5A2E14"; c.fillRect(X(-4), Y(-4), (r.TW + 8) * scale, (r.TL + 8) * scale); c.fillStyle = "#13784A"; c.fillRect(X(0), Y(0), r.TW * scale, r.TL * scale); for (const [px, py, pr] of r.POCKETS) { c.fillStyle = "#050505"; c.beginPath(); c.arc(X(px), Y(py), pr * scale, 0, 7); c.fill(); } for (const b of s.balls) if (!b.in) { c.fillStyle = ballColour(b.n); c.beginPath(); c.arc(X(b.x), Y(b.y), r.BR * scale, 0, 7); c.fill(); if (b.n > 8) { c.fillStyle = "#fff"; c.fillRect(X(b.x) - r.BR * scale, Y(b.y) - r.BR * scale * 0.35, r.BR * scale * 2, r.BR * scale * 0.7); } } }
    const cue = s.balls[0];
    // Head string while placing behind it.
    if (s.inHand && s.behindLine && !rolling) { c.strokeStyle = "rgba(255,255,255,.4)"; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(X(0), Y(r.HEAD)); c.lineTo(X(r.TW), Y(r.HEAD)); c.stroke(); c.setLineDash([]); }
    if (!rolling && s.winner < 0 && !over) {
      const a = botAim ?? k.aim, path = guide(cue.x, cue.y, a);
      c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(cue.x), Y(cue.y)); c.lineTo(X(path.gx), Y(path.gy)); c.stroke();
      c.strokeStyle = "rgba(255,255,255,.6)"; c.beginPath(); c.arc(X(path.gx), Y(path.gy), r.BR * scale, 0, 7); c.stroke();
      if (path.hit) { c.strokeStyle = "rgba(255,226,122,.8)"; c.beginPath(); c.moveTo(X(path.hit.x), Y(path.hit.y)); c.lineTo(X(path.hit.x + path.ox * 9), Y(path.hit.y + path.oy * 9)); c.stroke(); }
      // The cue stick, pulled back by the power.
      const back = 2 + power * 10, sx = cue.x - Math.cos(a) * (r.BR + back), sy = cue.y - Math.sin(a) * (r.BR + back), ex = sx - Math.cos(a) * 46, ey = sy - Math.sin(a) * 46;
      const st = c.createLinearGradient(X(sx), Y(sy), X(ex), Y(ey)); st.addColorStop(0, "#F4F1EA"); st.addColorStop(0.03, "#3A6BC8"); st.addColorStop(0.05, "#E8C98A"); st.addColorStop(0.7, "#B07A3A"); st.addColorStop(1, "#2A160A");
      c.strokeStyle = st; c.lineCap = "round"; c.lineWidth = Math.max(3, scale * 0.75); c.beginPath(); c.moveTo(X(sx), Y(sy)); c.lineTo(X(ex), Y(ey)); c.stroke(); c.lineCap = "butt";
    }
    // The power strip.
    c.fillStyle = "rgba(0,0,0,.45)"; c.beginPath(); c.roundRect(bar.x, bar.y, bar.w, bar.h, 15); c.fill();
    const pg = c.createLinearGradient(bar.x, 0, bar.x + bar.w, 0); pg.addColorStop(0, "#5BD08A"); pg.addColorStop(0.6, "#F2C230"); pg.addColorStop(1, "#E0384E"); c.fillStyle = pg; c.beginPath(); c.roundRect(bar.x, bar.y, Math.max(30, bar.w * power), bar.h, 15); c.fill();
    c.fillStyle = "#fff"; c.font = "700 13px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(mine() ? (s.inHand ? "Drag the cue ball, tap to aim, drag here to shoot" : "Tap to aim · drag here and let go to shoot") : rolling ? "" : "Computer's shot", W / 2, bar.y + bar.h / 2 + 1);
    // Groups and turn.
    c.font = "700 13px Figtree"; c.textBaseline = "middle";
    for (const p of [0, 1] as const) { const g = s.groups[p], x = p ? W - 12 : 12; c.textAlign = p ? "right" : "left"; c.fillStyle = s.turn === p && s.winner < 0 ? "#FFE27A" : "rgba(255,255,255,.75)"; c.fillText(`${who(p)}${g ? `: ${g}` : ""}`, x, 14);
      const left2 = r.targets(s, p).filter((b) => b.n !== 8 || s.groups[p]), list = g ? s.balls.filter((b) => r.kind(b.n) === g) : []; list.forEach((b, i) => { const bx = p ? x - 8 - i * 12 : x + 8 + i * 12; c.globalAlpha = b.in ? 0.25 : 1; c.fillStyle = ballColour(b.n); c.beginPath(); c.arc(bx, 28, 5, 0, 7); c.fill(); c.globalAlpha = 1; }); void left2; }
    if (s.note && !rolling) { c.textAlign = "center"; c.font = "800 14px Figtree"; c.fillStyle = "#fff"; c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 3; c.strokeText(s.note, W / 2, Y(r.TL / 2)); c.fillText(s.note, W / 2, Y(r.TL / 2)); }
  }
  /** Where the cue ball first meets a ball along an aim, and which way that ball would go. */
  function guide(cx: number, cy: number, a: number) {
    const dx = Math.cos(a), dy = Math.sin(a); let best = 200, hit = null as r.Ball | null;
    for (const b of s.balls) { if (b.in || b.n === 0) continue; const px = b.x - cx, py = b.y - cy, t = px * dx + py * dy; if (t <= 0) continue; const off = Math.hypot(px - dx * t, py - dy * t); if (off >= r.BR * 2) continue; const back = Math.sqrt(4 * r.BR * r.BR - off * off), at = t - back; if (at < best) { best = at; hit = b; } }
    // Without a ball, stop at the cushion.
    if (!hit) { const tx = dx > 0 ? (r.TW - r.BR - cx) / dx : dx < 0 ? (r.BR - cx) / dx : 1e9, ty = dy > 0 ? (r.TL - r.BR - cy) / dy : dy < 0 ? (r.BR - cy) / dy : 1e9; best = Math.min(tx, ty); }
    const gx = cx + dx * best, gy = cy + dy * best; let ox = 0, oy = 0; if (hit) { const l = Math.hypot(hit.x - gx, hit.y - gy); ox = (hit.x - gx) / l; oy = (hit.y - gy) / l; }
    return { gx, gy, hit, ox, oy };
  }

  // ---- play ---------------------------------------------------------------------------------
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    frame = 0; const dt = Math.max(0, Math.min(0.5, (now - last) / 1000)); last = now;
    if (rolling && !api.paused) {
      const ev: r.Event[] = []; r.step(s, dt * (api.look.calm ? 2 : 1), ev, first, potted);
      for (const e of ev) { if (sounds > 40) break; if (e.t === "hit") { sounds++; api.tone("click", 0.9 + Math.min(1, (e.v ?? 0) / 60), Math.min(0.8, 0.1 + (e.v ?? 0) / 80)); } else if (e.t === "rail" && (e.v ?? 0) > 6) { sounds++; api.tone("thud", 1.2, Math.min(0.5, (e.v ?? 0) / 100)); } else if (e.t === "pot") { sfx.land(); api.buzz(10); if (e.n !== 0) { const p = r.POCKETS.reduce((a, q) => (Math.hypot(q[0] - s.balls.find((b) => b.n === e.n)!.x, q[1] - s.balls.find((b) => b.n === e.n)!.y) < Math.hypot(a[0] - s.balls.find((b) => b.n === e.n)!.x, a[1] - s.balls.find((b) => b.n === e.n)!.y) ? q : a)); api.burst(X(p[0]), Y(p[1]), e.n === 8 ? 7 : 4, 0.6); } } }
      if (!r.moving(s)) stopped();
    }
    draw(dt);
    settle = Math.max(0, settle - dt);
    if (rolling || drag || settle > 0) frame = requestAnimationFrame(tick);
  }
  function shoot(shot: r.Shot) {
    const broke = s.shots === 0; k.pending = { shot, broke }; api.save(k);
    r.strike(s, shot); rolling = true; first = { n: -1 }; potted = []; sounds = 0; power = 0; botAim = null; api.tone("hit", 1 + shot.power * 0.4, 0.4 + shot.power * 0.5); api.buzz(8); wake();
  }
  function stopped() {
    rolling = false; settle = 0.6; const before = s.turn, broke = k.pending?.broke ?? false; r.judge(s, first.n, potted, broke); k.pending = null;
    const mineGood = potted.some((n) => n !== 0 && n !== 8 && (!s.groups[before] || r.kind(n) === s.groups[before]));
    if (potted.includes(0)) sfx.nope(); else if (mineGood && !friend && before === 0) { sfx.burst(Math.min(9, potted.length)); api.chime(6); api.reward(4, 1, W / 2, Y(r.TL / 2)); }
    k.s = s; api.save(k);
    if (s.winner >= 0) { over = true; const won = friend ? true : s.winner === 0; if (won) sfx.win(); else sfx.lose(); timer = window.setTimeout(() => { timer = 0; api.end(friend ? { won: false, title: `${who(s.winner)} wins!`, figures: [["Shots", `${s.shots}`]] } : won ? { won: true, figures: [["Shots", `${s.shots}`]], perfect: s.shots <= 12 } : { won: false, title: "The computer wins", text: s.note, figures: [["Shots", `${s.shots}`]] }); }, 1300); return; }
    next();
  }
  function next() {
    api.status(`${who(s.turn)} to shoot${s.groups[s.turn] ? ` (${s.groups[s.turn]})` : s.open ? " · table open" : ""}`); wake();
    if (!friend && s.turn === 1) {
      timer = window.setTimeout(() => {
        const p = r.plan(s, SKILL[skill], Math.random); if (p.place) { s.balls[0].x = p.place[0]; s.balls[0].y = p.place[1]; }
        botAim = p.shot.a; wake();
        timer = window.setTimeout(() => { timer = 0; shoot(p.shot); }, api.look.calm ? 100 : 700);
      }, api.look.calm ? 150 : 700);
    }
  }

  // ---- touch --------------------------------------------------------------------------------
  const toTable = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.x - left) / scale, (e.clientY - b.y - top) / scale]; };
  const inBar = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y; return x >= bar.x - 10 && x <= bar.x + bar.w + 10 && y >= bar.y - 14 && y <= bar.y + bar.h + 14; };
  const setPower = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); power = Math.max(0, Math.min(1, (e.clientX - b.x - bar.x) / bar.w)); };
  canvas.addEventListener("pointerdown", (e) => {
    if (!mine() || api.paused) return; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ }
    if (inBar(e)) { drag = "power"; setPower(e); wake(); return; }
    const [x, y] = toTable(e), cue = s.balls[0];
    if (s.inHand && Math.hypot(x - cue.x, y - cue.y) < r.BR * 3.2) { drag = "cue"; wake(); return; }
    drag = "aim"; k.aim = Math.atan2(y - cue.y, x - cue.x); wake();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return; const [x, y] = toTable(e), cue = s.balls[0];
    if (drag === "power") setPower(e);
    else if (drag === "cue") { [cue.x, cue.y] = r.freeSpot(s, x, y, s.behindLine); }
    else k.aim = Math.atan2(y - cue.y, x - cue.x);
    wake();
  });
  const up = () => { const was = drag; drag = null; if (was === "power") { if (power > 0.03 && mine()) shoot({ a: k.aim, power }); else power = 0; } else if (was) api.save(k); wake(); };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  layout(); sc = PoolScene.make(api.host, canvas); wake();
  // A shot cut off while rolling is played out to its end at once: the physics give the same result every time.
  if (k.pending) { r.strike(s, k.pending.shot); const ev: r.Event[] = []; first = { n: -1 }; potted = []; for (let t = 0; t < 40 && r.moving(s); t += 1 / 60) r.step(s, 1 / 60, ev, first, potted); stopped(); }
  else next();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); sc?.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (!mine()) return over || s.winner >= 0 ? null : [[W / 2, 6]]; const key = `${s.shots} ${s.turn} ${s.inHand}`; if (planned?.key !== key) planned = { key, p: r.plan(s, 0.9, Math.random) }; const p = planned.p, cue = s.balls[0];
      if (p.place && s.inHand && Math.hypot(p.place[0] - cue.x, p.place[1] - cue.y) > 1) return [[X(cue.x), Y(cue.y)], [X(p.place[0]), Y(p.place[1])]];
      if (Math.abs(((k.aim - p.shot.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > 0.004) { const dx = Math.cos(p.shot.a), dy = Math.sin(p.shot.a), room = Math.min(dx > 0 ? (r.TW - 1 - cue.x) / dx : dx < 0 ? (1 - cue.x) / dx : 99, dy > 0 ? (r.TL - 1 - cue.y) / dy : dy < 0 ? (1 - cue.y) / dy : 99), t = Math.max(Math.min(room, 30), Math.min(room, 6)); return [[X(cue.x + dx * t), Y(cue.y + dy * t)]]; }
      return [[bar.x + 4, bar.y + bar.h / 2], [bar.x + bar.w * p.shot.power, bar.y + bar.h / 2]];
    },
  };
}
