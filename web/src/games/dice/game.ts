// Five Dice: roll up to three times, keep what you like, then fill a box on the card.
import { frameNow } from "../../arcade/clock";
import { Dice3D } from "../../arcade/dice3d";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

interface Saved { card: r.Card; dice: number[]; held: boolean[]; rolls: number }
const PIP = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
const GEMS = [0, 2, 1, 4, 3, 5, 6];

export function start(api: Api): Handle {
  const good = (v: any): v is Saved => v && v.card && Array.isArray(v.card.box) && v.card.box.length === 13 && Array.isArray(v.dice) && v.dice.length === 5 && v.dice.every((d: any) => Number.isInteger(d) && d >= 0 && d <= 6) && Array.isArray(v.held) && Number.isInteger(v.rolls);
  let s: Saved = good(api.saved) ? api.saved : { card: { box: r.BOXES.map(() => null), extra: 0 }, dice: [0, 0, 0, 0, 0], held: [false, false, false, false, false], rolls: 0 };
  let over = false, frame = 0, last = 0, spin = [0, 0, 0, 0, 0], timer = 0, flash = -1, flashT = 0;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  // Real 3D dice over the table where the phone can draw them.
  const d3 = Dice3D.make(api.host);
  const sync = () => d3?.set(s.dice.map((v, i) => ({ x: dieX(i) + die / 2, y: dy + die / 2, size: die * 0.86, value: v, held: s.held[i] && s.rolls > 0 && s.rolls < 3, hidden: v === 0 })));
  let W = 360, H = 600, dpr = 1, die = 56, dy = 20, rollBox = { x: 0, y: 0, w: 0, h: 0 }, rows: { x: number; y: number; w: number; h: number }[] = [];
  function layout() {
    W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr;
    const pad = 12, cw = Math.min(W - pad * 2, 560), x0 = (W - cw) / 2;
    die = Math.min((cw - 4 * 12) / 5, 84, H * 0.13); dy = Math.max(10, H * 0.025);
    rollBox = { x: x0, y: dy + die + 18, w: cw, h: Math.max(48, Math.min(60, H * 0.075)) };
    const top = rollBox.y + rollBox.h + 34, rh = Math.min(64, (H - top - 44) / 7.3), colW = (cw - 10) / 2;
    rows = r.BOXES.map((_, i) => (i < 6 ? { x: x0, y: top + i * rh, w: colW, h: rh - 4 } : { x: x0 + colW + 10, y: top + (i - 6) * rh, w: colW, h: rh - 4 }));
    d3?.resize(W, H); sync(); wake();
  }
  const dieX = (i: number) => rollBox.x + (rollBox.w - (die * 5 + 12 * 4)) / 2 + i * (die + 12);
  function drawDie(x: number, y: number, v: number, held: boolean, t: number) {
    const S = api.look.scheme, q = ramps[GEMS[v] ?? 7];
    c.save(); c.translate(x + die / 2, y + die / 2 + (held ? die * 0.12 : 0)); c.rotate(Math.sin(t * 9) * t * 0.6);
    c.beginPath(); c.roundRect(-die / 2, -die / 2 + 3, die, die, die * 0.2); c.fillStyle = "rgba(0,0,0,.3)"; c.fill();
    c.beginPath(); c.roundRect(-die / 2, -die / 2, die, die, die * 0.2); c.fillStyle = v ? "#FBF8F1" : mix(S.panel, "#fff", 0.1); c.fill();
    if (held) { c.lineWidth = 4; c.strokeStyle = S.accent; c.stroke(); }
    if (v) for (const [px, py] of PIP[v]) { if (api.look.colourblind || v === 1) drawGem(c, GEMS[v], px * die * 0.26, py * die * 0.26, die * (v === 1 ? 0.2 : 0.09)); else { c.beginPath(); c.arc(px * die * 0.26, py * die * 0.26, die * 0.085, 0, 7); c.fillStyle = q[1]; c.fill(); } }
    c.restore();
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    s.dice.forEach((v, i) => { if (!d3 || v === 0) drawDie(dieX(i), dy, spin[i] > 0 && !d3 ? 1 + Math.floor(Math.random() * 6) : d3 ? 0 : v, s.held[i], d3 ? 0 : spin[i]); });
    const can = !over && s.rolls < 3;
    c.beginPath(); c.roundRect(rollBox.x, rollBox.y, rollBox.w, rollBox.h, 12); c.fillStyle = can ? S.accent : S.panel; c.fill();
    c.fillStyle = can ? S.onAccent : S.soft; c.font = "700 18px Figtree"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(over ? "Card full" : s.rolls === 0 ? "Roll" : s.rolls < 3 ? `Roll again  (${3 - s.rolls} left)` : "Pick a box below", rollBox.x + rollBox.w / 2, rollBox.y + rollBox.h / 2);
    if (s.rolls > 0 && s.rolls < 3) { c.font = "600 13px Figtree"; c.fillStyle = S.soft; c.fillText("Tap dice to keep them", rollBox.x + rollBox.w / 2, rollBox.y + rollBox.h + 16); }
    r.BOXES.forEach((name, i) => {
      const b = rows[i], have = s.card.box[i], open = have === null, could = open && s.rolls > 0 && !over ? r.worth(s.dice, i) : null, hot = flash === i ? flashT : 0;
      c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 8); c.fillStyle = hot ? mix(S.panel, S.accent, hot * 0.6) : open && could !== null ? mix(S.panel, S.accent, could > 0 ? 0.16 : 0.04) : S.panel; c.fill();
      c.textAlign = "left"; c.font = `600 ${Math.min(16, b.h * 0.42)}px Figtree`; c.fillStyle = open ? S.text : S.soft; c.fillText(name, b.x + 10, b.y + b.h / 2);
      c.textAlign = "right"; c.font = `700 ${Math.min(18, b.h * 0.48)}px Figtree`;
      if (!open) { c.fillStyle = S.text; c.fillText(`${have}`, b.x + b.w - 10, b.y + b.h / 2); }
      else if (could !== null) { c.fillStyle = could > 0 ? S.accent : S.soft; c.fillText(`${could}`, b.x + b.w - 10, b.y + b.h / 2); }
    });
    const up = r.upper(s.card), b6 = rows[5], b12 = rows[12], y = Math.max(b6.y, b12.y) + b6.h + 14;
    c.textAlign = "left"; c.font = "600 14px Figtree"; c.fillStyle = up >= r.BONUS_AT ? S.accent : S.soft; c.fillText(up >= r.BONUS_AT ? `Bonus +${r.BONUS}` : `Bonus at ${r.BONUS_AT}: ${up}`, b6.x + 10, y);
    c.textAlign = "right"; c.font = "700 18px Figtree"; c.fillStyle = S.text; c.fillText(`${r.total(s.card)}${s.card.extra ? `  (+${s.card.extra})` : ""}`, b12.x + b12.w - 10, y);
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; let more = false;
    spin = spin.map((t, i) => { if (t <= 0) return 0; const n = Math.max(0, t - dt); if (n === 0) { api.sound("select", 0.5 + i * 0.05); } more = true; return n; });
    if (flashT > 0) { flashT = Math.max(0, flashT - dt * 1.5); more = true; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  function roll() {
    if (over || s.rolls >= 3 || spin.some((t) => t > 0)) return;
    s.dice = s.dice.map((v, i) => (s.held[i] && s.rolls ? v : 1 + Math.floor(Math.random() * 6)));
    if (!s.rolls) s.held = [false, false, false, false, false];
    spin = s.dice.map((_, i) => (s.held[i] && s.rolls ? 0 : api.look.calm ? 0.05 : d3 ? 0.95 + i * 0.05 : 0.35 + i * 0.07));
    const moving = s.dice.map((_, i) => i).filter((i) => spin[i] > 0);
    s.rolls++; sync(); if (d3 && moving.length) void d3.roll(moving, [rollBox.x + rollBox.w / 2, rollBox.y + rollBox.h / 2], api.look.calm); api.sound("shuffle", 0.6); api.buzz(10); api.save(s); wake();
    if (r.worth(s.dice, r.FIVE) === 50) timer = window.setTimeout(() => { api.say("Five alike!", W / 2, dy + die, 4); api.sound("surge"); for (let i = 0; i < 5; i++) api.burst(dieX(i) + die / 2, dy + die / 2, GEMS[s.dice[0]], 0.9); }, api.look.calm ? 60 : 800);
  }
  function score(i: number) {
    if (over || !s.rolls || s.card.box[i] !== null || spin.some((t) => t > 0)) return;
    const v = r.worth(s.dice, i), b = rows[i], x = b.x + b.w - 20, y = b.y + b.h / 2;
    if (s.card.box[r.FIVE] === 50 && r.worth(s.dice, r.FIVE) === 50) { s.card.extra += r.EXTRA; api.say(`+${r.EXTRA} bonus`, W / 2, dy + die * 1.5, 4); }
    const wasUp = r.upper(s.card);
    s.card.box[i] = v; s.dice = [0, 0, 0, 0, 0]; s.held = [false, false, false, false, false]; s.rolls = 0; flash = i; flashT = 1; sync();
    if (v > 0) { api.burst(x, y, GEMS[(i % 6) + 1], Math.min(1.6, 0.3 + v / 40)); api.chime(Math.min(12, 1 + Math.floor(v / 5))); if (v >= 25) api.reward(GEMS[(i % 6) + 1], v >= 40 ? 2 : 1, x, y); } else api.sound("deselect");
    if (wasUp < r.BONUS_AT && r.upper(s.card) >= r.BONUS_AT) { api.say(`Bonus +${r.BONUS}`, rows[5].x + 60, rows[5].y + 40, 4); api.reward(4, 2, rows[5].x + 60, rows[5].y); api.sound("surge", 0.6); }
    api.score(r.total(s.card)); api.save(s); wake();
    if (r.done(s.card)) { over = true; const t = r.total(s.card); timer = window.setTimeout(() => api.end({ won: true, title: "Card full", figures: [["Total", `${t}`]] }), 900); }
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return;
    const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.x, y = e.clientY - rect.y, inside = (b: { x: number; y: number; w: number; h: number }) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    if (inside(rollBox)) return roll();
    for (let i = 0; i < 5; i++) if (s.rolls > 0 && s.rolls < 3 && x >= dieX(i) && x <= dieX(i) + die && y >= dy - 4 && y <= dy + die * 1.3) { s.held[i] = !s.held[i]; sync(); api.sound(s.held[i] ? "select" : "deselect", 0.6); api.buzz(4); api.save(s); wake(); return; }
    rows.forEach((b, i) => { if (inside(b)) score(i); });
  });
  layout(); api.score(r.total(s.card)); api.status("");
  api.tools([]);

  const centre = (b: { x: number; y: number; w: number; h: number }): [number, number] => [b.x + b.w / 2, b.y + b.h / 2];
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); d3?.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || spin.some((t) => t > 0)) return null;
      if (!s.rolls) return [centre(rollBox)];
      if (s.rolls < 3) { const want = r.keep(s.card, s.dice), i = want.findIndex((k, j) => k !== s.held[j]); if (i >= 0) return [[dieX(i) + die / 2, dy + die / 2]]; const best = r.pick(s.card, s.dice); if (r.worth(s.dice, best) >= 25 || s.held.every(Boolean)) return [centre(rows[best])]; return [centre(rollBox)]; }
      return [centre(rows[r.pick(s.card, s.dice)])];
    },
  };
}
