// Duel Pack: two people at either end of one phone, five quick duels, first to three. Or one person against the computer.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

interface Saved { wins: [number, number]; order: r.Game[]; round: number }
const TITLE: Record<r.Game, [string, string]> = {
  draw: ["Quick Draw", "Wait for the gem, then tap your side first. Too soon and you lose!"],
  race: ["Tap Race", "Tap your side as fast as you can to pull the crystal home."],
  snap: ["Gem Snap", "Tap your side the moment the target gem shows. Wrong gem and you lose!"],
  sumo: ["Sumo", "Drag on your side to steer your disc. Push the other one out of the ring."],
  count: ["Count Up", "Count the gems asked for, then tap the right number on your side."],
};
const GEM = [0, 2];

export function start(api: Api): Handle {
  const friend = api.variant === "friend", hard = api.variant === "hard", AI = r.cpu(hard), NAMES = friend ? ["Sapphire", "Ruby"] : ["You", "Computer"];
  const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(api.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const okSave = (v: any): v is Saved => v && Array.isArray(v.wins) && v.wins.length === 2 && v.wins.every((x: any) => Number.isInteger(x) && x >= 0 && x < 3) && Array.isArray(v.order) && v.order.length === 5 && v.order.every((g: any) => r.GAMES.includes(g)) && Number.isInteger(v.round);
  const k: Saved = okSave(api.saved) ? api.saved : { wins: [0, 0], order: shuffle([...r.GAMES]), round: 0 };

  let phase: "intro" | "play" | "result" | "over" = "intro", t = 0, frame = 0, last = 0, timer = 0, banner = "", winner = -1;
  // Round state.
  let goAt = 0, pos = 0.5, target = 0, shown = -1, showAt = 0, sinceTarget = -1, seq: number[] = [], sumo = r.sumoBegin(), grid: number[] = [], ask = 0, answers: [number[], number[]] = [[], []];
  let cpuAt = 0, cpuAim: [number, number] | null = null, cpuAimAt = 0;
  const fingers = new Map<number, { p: number; x: number; y: number }>();

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 640, dpr = 1, sc = 50;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; sc = Math.min(W, H * 0.62) / (r.RING * 2 + 0.8); wake(); }
  const game = () => k.order[k.round % 5];
  /** Words for both players: the top player's copy is upside down so it faces them. */
  function say2(text: string, y: number, size: number, colour: string) { c.font = `800 ${size}px Figtree`; c.fillStyle = colour; c.fillText(text, W / 2, H / 2 + y); c.save(); c.translate(W / 2, H / 2 - y); c.rotate(Math.PI); c.fillText(text, 0, 0); c.restore(); }
  function begin() {
    phase = "intro"; t = 0; banner = ""; winner = -1; api.tone("rise", 0.9, 0.4);
    goAt = 1.6 + api.random() * 2.6; pos = 0.5; target = Math.floor(api.random() * 6); seq = []; let lastG = -1; const before = 2 + Math.floor(api.random() * 5);
    for (let i = 0; i < 14; i++) { let g = Math.floor(api.random() * 6); if (i < before) while (g === target || g === lastG) g = Math.floor(api.random() * 6); else if (i === before) g = target; else while (g === lastG) g = Math.floor(api.random() * 6); seq.push(g); lastG = g; }
    shown = -1; showAt = 0.6; sinceTarget = -1; sumo = r.sumoBegin(); grid = Array.from({ length: 25 }, () => [0, 2, 4][Math.floor(api.random() * 3)]); ask = [0, 2, 4][Math.floor(api.random() * 3)];
    const right = grid.filter((g) => g === ask).length; answers = [shuffle([right, right + 1 + Math.floor(api.random() * 2), Math.max(0, right - 1 - Math.floor(api.random() * 2))]), []]; answers[1] = shuffle(answers[0].slice());
    if (new Set(answers[0]).size < 3) answers[0] = answers[1] = [right, right + 1, right + 2];
    cpuAt = 0; cpuAim = null; cpuAimAt = 0; fingers.clear();
    timer = window.setTimeout(() => { timer = 0; phase = "play"; t = 0; api.tone("click", 1.3, 0.5); wake(); }, api.look.calm ? 1200 : 2200);
    wake();
  }
  function decide(w: number, why = "") {
    if (phase !== "play") return; phase = "result"; winner = w; k.wins[w]++; api.save(k);
    banner = `${NAMES[w]} win${!friend && w === 0 ? "" : "s"}${why ? ` (${why})` : ""}`;
    api.tone(!friend && w === 1 ? "lose" : "sparkle", 1, 0.6); api.buzz(20); api.burst(W / 2, w === 0 ? H * 0.75 : H * 0.25, GEM[w], 1);
    if (!friend && w === 0) { api.chime(6 + k.wins[0]); api.reward(4, 1, W / 2, H * 0.75); }
    timer = window.setTimeout(() => {
      timer = 0;
      if (k.wins[w] >= 3) { finish(w); return; }
      k.round++; api.save(k); begin();
    }, api.look.calm ? 1200 : 2000);
    wake();
  }
  function finish(w: number) {
    phase = "over"; api.sound("surge"); const figures: [string, string][] = [[NAMES[0], `${k.wins[0]}`], [NAMES[1], `${k.wins[1]}`]];
    if (friend) timer = window.setTimeout(() => api.end({ won: false, title: `${NAMES[w]} wins the duel!`, figures }), 900);
    else if (w === 0) { api.reward(4, hard ? 5 : 3, W / 2, H / 2); timer = window.setTimeout(() => api.end({ won: true, title: "You won the duel!", figures, perfect: k.wins[1] === 0 }), 900); }
    else timer = window.setTimeout(() => api.end({ won: false, title: "The computer wins", figures }), 900);
  }
  /** A tap on player p's side. */
  function tap(p: number, x: number, y: number) {
    if (phase !== "play") return;
    const g = game();
    if (g === "draw") { if (t < goAt) decide(1 - p, "too soon"); else decide(p); }
    else if (g === "race") { pos += p === 0 ? 0.028 : -0.028; api.tone("click", p === 0 ? 1.2 : 0.9, 0.2); if (pos >= 0.86) decide(0); else if (pos <= 0.14) decide(1); }
    else if (g === "snap") { if (shown >= 0 && seq[shown] === target) decide(p); else decide(1 - p, "wrong gem"); }
    else if (g === "count") { const i = buttonAt(p, x, y); if (i < 0) return; const right = grid.filter((q) => q === ask).length; if (answers[p][i] === right) decide(p); else decide(1 - p, "wrong count"); }
  }
  /** Player p's three answer buttons for Count Up. */
  function countButton(p: number, i: number): [number, number, number, number] { const w = Math.min(90, (W - 60) / 3), x = W / 2 + (i - 1) * (w + 12) - w / 2, y = p === 0 ? H - 80 : 24; return [x, y, w, 56]; }
  function buttonAt(p: number, x: number, y: number) { for (let i = 0; i < 3; i++) { const [bx, by, bw, bh] = countButton(p, i); if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) return i; } return -1; }
  const toWorld = (x: number, y: number): [number, number] => [(x - W / 2) / sc, (y - H / 2) / sc], toScreen = (x: number, y: number): [number, number] => [W / 2 + x * sc, H / 2 + y * sc];
  function computer(dt: number) {
    if (friend || phase !== "play") return;
    const g = game(), react = AI.react + (Math.random() - 0.5) * AI.jitter * 2;
    if (g === "draw" && t >= goAt + react) tap(1, W / 2, H * 0.25);
    else if (g === "race") { cpuAt -= dt; if (cpuAt <= 0) { tap(1, W / 2, H * 0.25); cpuAt = (1 / AI.taps) * (0.7 + Math.random() * 0.6); } }
    else if (g === "snap" && sinceTarget >= 0 && sinceTarget >= react) tap(1, W / 2, H * 0.25);
    else if (g === "count" && t > AI.count + Math.random() * 0.02) { const right = grid.filter((q) => q === ask).length, pick = Math.random() < AI.right ? answers[1].indexOf(right) : answers[1].findIndex((v) => v !== right); const [bx, by, bw, bh] = countButton(1, pick); tap(1, bx + bw / 2, by + bh / 2); }
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    // Two arena halves, each with rays from its own player, and a bright seam between.
    for (const p of [0, 1]) { const q = ramps[GEM[p]], y0 = p ? 0 : H / 2, oy = p ? 0 : H, g = c.createLinearGradient(0, oy, 0, H / 2); g.addColorStop(0, mix(q[1], "#ffffff", 0.08)); g.addColorStop(1, mix(q[0], "#000000", 0.35)); c.save(); c.beginPath(); c.rect(0, y0, W, H / 2); c.clip(); c.fillStyle = g; c.fillRect(0, y0, W, H / 2);
      c.fillStyle = "rgba(255,255,255,.07)"; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + (api.look.calm ? 0 : t * 0.05), R = Math.max(W, H); c.beginPath(); c.moveTo(W / 2, oy); c.lineTo(W / 2 + Math.cos(a) * R, oy + Math.sin(a) * R); c.lineTo(W / 2 + Math.cos(a + 0.26) * R, oy + Math.sin(a + 0.26) * R); c.fill(); } c.restore(); }
    c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(0, H / 2 - 7, W, 14); c.fillStyle = "#FFFFFF"; c.fillRect(0, H / 2 - 2, W, 4);
    // Scores, each on its own side.
    c.font = "800 22px Figtree"; c.fillStyle = "#fff"; c.fillText(`${NAMES[0]}  ${k.wins[0]}`, W / 2, H - 22 - (game() === "count" && phase === "play" ? 70 : 0));
    c.save(); c.translate(W / 2, 22 + (game() === "count" && phase === "play" ? 70 : 0)); c.rotate(Math.PI); c.fillStyle = "#fff"; c.fillText(`${NAMES[1]}  ${k.wins[1]}`, 0, 0); c.restore();
    const g = game();
    if (phase === "intro") {
      say2(TITLE[g][0], 70, 30, S.text);
      // The rule, wrapped, once for each player.
      c.font = "600 14px Figtree"; const words = TITLE[g][1].split(" "), lines: string[] = []; let line = "";
      for (const w of words) { const t2 = line ? `${line} ${w}` : w; if (c.measureText(t2).width > W - 40 && line) { lines.push(line); line = w; } else line = t2; } lines.push(line);
      c.fillStyle = S.soft; lines.forEach((l, i) => { c.fillText(l, W / 2, H / 2 + 110 + i * 19); c.save(); c.translate(W / 2, H / 2 - 110 - i * 19); c.rotate(Math.PI); c.fillText(l, 0, 0); c.restore(); });
    }
    else if (phase === "play" || phase === "result") {
      if (g === "draw") { if (t >= goAt || phase === "result") drawGem(c, 4, W / 2, H / 2, Math.min(W, H) * 0.16); else say2("Wait for it…", 60, 22, S.soft); }
      else if (g === "race") { const y = H * pos; c.fillStyle = S.line; c.fillRect(W / 2 - 3, H * 0.12, 6, H * 0.76); c.fillStyle = ramps[GEM[0]][1]; c.fillRect(W / 2 - 40, H * 0.86, 80, 6); c.fillStyle = ramps[GEM[1]][1]; c.fillRect(W / 2 - 40, H * 0.14 - 6, 80, 6); drawGem(c, 4, W / 2, y, 30); say2("Tap tap tap!", 150, 18, S.soft); }
      else if (g === "snap") { drawGem(c, target, W * 0.14, H / 2, 20); c.font = "600 12px Figtree"; c.fillStyle = S.soft; c.fillText("target", W * 0.14, H / 2 + 34); if (shown >= 0) drawGem(c, seq[shown], W / 2, H / 2, Math.min(W, H) * 0.14); }
      else if (g === "sumo") {
        const R = r.ringAt(sumo.t); c.fillStyle = S.light ? "#E7DCC6" : "#3A3048"; c.beginPath(); c.arc(W / 2, H / 2, r.RING * sc, 0, 7); c.fill();
        c.strokeStyle = "#FFD779"; c.lineWidth = 3; c.beginPath(); c.arc(W / 2, H / 2, R * sc, 0, 7); c.stroke();
        for (const [b, p] of [[sumo.a, 0], [sumo.b, 1]] as const) { const [x, y] = toScreen(b.x, b.y); c.fillStyle = ramps[GEM[p]][0]; c.beginPath(); c.arc(x, y, r.DISC * sc, 0, 7); c.fill(); drawGem(c, GEM[p], x, y, r.DISC * sc * 0.6); }
      } else if (g === "count") {
        const cell = Math.min(W - 40, H * 0.36) / 5; for (let i = 0; i < 25; i++) drawGem(c, grid[i], W / 2 + ((i % 5) - 2) * cell, H / 2 + (Math.floor(i / 5) - 2) * cell, cell * 0.36);
        const q = `How many ${["sapphires", "", "rubies", "", "citrines"][ask]}?`; c.font = "700 16px Figtree"; c.fillStyle = S.text; c.fillText(q, W / 2, H / 2 + cell * 2.5 + 26); c.save(); c.translate(W / 2, H / 2 - cell * 2.5 - 26); c.rotate(Math.PI); c.fillText(q, 0, 0); c.restore();
        for (const p of [0, 1]) for (let i = 0; i < 3; i++) { const [bx, by, bw, bh] = countButton(p, i); c.fillStyle = mix(S.panel, ramps[GEM[p]][1], 0.4); c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill(); c.save(); c.translate(bx + bw / 2, by + bh / 2); if (p) c.rotate(Math.PI); c.fillStyle = S.text; c.font = "800 24px Figtree"; c.fillText(`${answers[p][i]}`, 0, 1); c.restore(); }
      }
      if (phase === "result") { c.fillStyle = S.light ? "rgba(255,255,255,.75)" : "rgba(0,0,0,.55)"; c.fillRect(0, H / 2 - 34, W, 68); say2(banner, 0, 20, ramps[GEM[winner]][2]); }
    }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0;
    if (!api.paused && phase === "play") {
      t += dt; const g = game();
      if (g === "snap") { showAt -= dt; if (showAt <= 0) { shown++; showAt = Math.max(0.45, 0.8 - k.round * 0.03); if (seq[shown] === target) sinceTarget = 0; else if (sinceTarget >= 0) { sinceTarget = -1; } if (shown >= seq.length) { shown = -1; begin(); return; } api.tone("pop", 0.8 + seq[shown] * 0.08, 0.3); } if (sinceTarget >= 0) sinceTarget += dt; }
      if (g === "race" && t > 12) decide(pos >= 0.5 ? 0 : 1, "time");
      if (g === "sumo") {
        const f0 = [...fingers.values()].find((f) => f.p === 0), f1 = [...fingers.values()].find((f) => f.p === 1);
        let b: [number, number] | null = f1 ? toWorld(f1.x, f1.y) : null;
        if (!friend) { cpuAimAt -= dt; if (cpuAimAt <= 0) { cpuAim = r.sumoAim(sumo, sumo.b, sumo.a); cpuAimAt = AI.react * 0.6; } b = cpuAim; }
        const lose = r.sumoStep(sumo, dt, f0 ? toWorld(f0.x, f0.y) : null, b, 1, friend ? 1 : AI.force);
        if (lose >= 0) decide(1 - lose);
      }
      computer(dt);
    }
    draw(); if ((phase === "play" || phase === "intro") && !frame) frame = requestAnimationFrame(tick);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused || phase === "over") return; const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y, p = y >= H / 2 ? 0 : 1;
    if (!friend && p === 1) return;
    fingers.set(e.pointerId, { p, x, y }); try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ }
    if (game() !== "sumo") tap(p, x, y);
  });
  canvas.addEventListener("pointermove", (e) => { const f = fingers.get(e.pointerId); if (!f) return; const b = canvas.getBoundingClientRect(); f.x = e.clientX - b.x; f.y = e.clientY - b.y; });
  const up = (e: PointerEvent) => fingers.delete(e.pointerId); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  api.status(""); api.tools([]); layout(); begin();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (phase !== "play") return null;
      const g = game(), bottom: [number, number] = [W / 2, H * 0.8];
      if (g === "draw") return t >= goAt + 0.25 ? [bottom] : null;
      if (g === "race") return [bottom];
      if (g === "snap") return shown >= 0 && seq[shown] === target && sinceTarget > 0.2 ? [bottom] : null;
      if (g === "count") { if (t < 1.2) return null; const right = grid.filter((q) => q === ask).length, [bx, by, bw, bh] = countButton(0, answers[0].indexOf(right)); return [[bx + bw / 2, by + bh / 2]]; }
      const [ax, ay] = toScreen(sumo.a.x, sumo.a.y), [bx, by] = toScreen(sumo.b.x, sumo.b.y), dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
      return [[ax, Math.max(H / 2 + 4, ay)], [Math.max(4, Math.min(W - 4, bx + (dx / d) * 60)), Math.max(H / 2 + 4, Math.min(H - 4, by + (dy / d) * 60))]];
    },
  };
}
