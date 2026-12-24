// European roulette with one zero. The winning pocket is drawn from the secure random source the moment you spin,
// and saved before the wheel starts turning, so closing the app mid-spin can't change it.
import { frameNow } from "../../arcade/clock";
import { BUY, buyChips, buyLabel, canBuy, type Button, drawButtons, drawChip, hitButton, mid, money, row, START } from "../../arcade/casino";
import { fairInt } from "../../arcade/fair";
import { sfx } from "../../arcade/sfx";
import { WheelScene } from "./scene";
import type { Api, Gesture, Handle } from "../../arcade/types";

export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
/** Outside bets: name, what they cover, and what they pay to one. */
export const OUTSIDE: [string, (n: number) => boolean, number][] = [
  ["Red", (n) => RED.has(n), 1], ["Black", (n) => n > 0 && !RED.has(n), 1], ["Odd", (n) => n % 2 === 1, 1], ["Even", (n) => n > 0 && n % 2 === 0, 1],
  ["1-18", (n) => n >= 1 && n <= 18, 1], ["19-36", (n) => n >= 19, 1], ["1st 12", (n) => n >= 1 && n <= 12, 2], ["2nd 12", (n) => n >= 13 && n <= 24, 2], ["3rd 12", (n) => n >= 25, 2],
];
interface Saved { bank: number; bets: Record<string, number>; spin: { n: number; at: number } | null; history: number[]; best: number; spins: number; last: Record<string, number> }

export function start(api: Api): Handle {
  const sv = api.saved as Saved | null;
  let k: Saved = sv && Number.isFinite(sv.bank) ? sv : { bank: START, bets: {}, spin: null, history: [], best: START, spins: 0, last: {} };
  let chip = 25, buttons: Button[] = [], cells: { key: string; x: number; y: number; w: number; h: number }[] = [], frame = 0, last = 0, t = 0, angle = 0, result = "";
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!; canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 640, d = 1, R = 120, cx = 180, cy = 140;
  const total = () => Object.values(k.bets).reduce((a, v) => a + v, 0);
  const colour = (n: number) => (n === 0 ? "#1E8C4E" : RED.has(n) ? "#C0283A" : "#1B1B22");
  function layout() {
    W = api.width; H = api.height; d = Math.min(devicePixelRatio || 1, 3); canvas.width = W * d; canvas.height = H * d;
    R = Math.max(36, Math.min(W * 0.36, H * 0.17, (H - 34 - 210 - 18 * 9) / 2)); cx = W / 2; cy = R + 14;
    // The betting cloth: numbers in seven columns, then the outside bets.
    cells = []; const top = cy + R + 20, cw = (W - 16) / 7, ch = Math.max(16, Math.min(30, (H - top - 210) / 9));
    cells.push({ key: "0", x: 8, y: top, w: W - 16, h: ch });
    for (let n = 1; n <= 36; n++) { const i = n - 1; cells.push({ key: `${n}`, x: 8 + (i % 7) * cw, y: top + ch * (1 + Math.floor(i / 7)), w: cw, h: ch }); }
    const oy = top + ch * 7 + 6, ow = (W - 16) / 3; OUTSIDE.forEach(([name], i) => cells.push({ key: name, x: 8 + (i % 3) * ow, y: oy + Math.floor(i / 3) * (ch + 2), w: ow - 2, h: ch }));
    bar(); draw();
  }
  function bar() {
    const y = H - 92, idle = !k.spin;
    buttons = idle ? [...row([5, 25, 100, 500].map((v) => ({ label: "", chip: v, strong: v === chip, act: () => { chip = v; sfx.tray(); bar(); draw(); } })), W, y - 46, 40, 14, 40),
      ...row(k.bank < 5 && !total() ? [{ label: buyLabel(), strong: true, off: !canBuy(), act: () => { if (!buyChips()) return; k.bank += BUY.chips; sfx.magic(2); api.save(k); bar(); draw(); } }] : [{ label: "Clear", off: !total(), act: () => { k.bets = {}; api.save(k); bar(); draw(); } }, { label: "Again", off: !Object.keys(k.last).length || total() > 0 || Object.values(k.last).reduce((a, v) => a + v, 0) > k.bank, act: () => { k.bets = { ...k.last }; sfx.tray(true); api.save(k); bar(); draw(); } }, { label: `Spin ${money(total())}`, strong: true, off: !total() || total() > k.bank, act: spin }], W, y, 42)] : [];
    api.tools([{ icon: "plus" as const, label: `+${money(BUY.chips)} · ${BUY.gems} gems`, off: !canBuy(), act: () => { if (!buyChips()) return; k.bank += BUY.chips; sfx.magic(2); api.save(k); bar(); draw(); } }]);
    api.status(`${k.spins} spin${k.spins === 1 ? "" : "s"}`);
  }
  function draw() {
    c.setTransform(d, 0, 0, d, 0, 0); const g = c.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H * 0.4, H); g.addColorStop(0, "#17674A"); g.addColorStop(1, "#06261A"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // The wheel: in 3D where the phone can draw it, painted flat otherwise.
    const spinning = k.spin || k.history.length > 0, pocketOf = (n: number) => WHEEL.indexOf(n) * ((Math.PI * 2) / 37), p = Math.min(1, t / 5), ease = 1 - (1 - p) ** 3, drop = Math.min(1, Math.max(0, (p - 0.7) / 0.3));
    const showN = k.spin ? k.spin.n : k.history.at(-1) ?? 0, ballA = angle + pocketOf(showN) - Math.PI / 2 + (1 - ease) * -26;
    if (sc) { const top = 0, wh = cy + R + 14; c.clearRect(0, top, W, wh); sc.draw(0, top, W, wh, angle, spinning ? { a: ballA, r: drop } : null); }
    else {
    c.save(); c.translate(cx, cy);
    const rim = c.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 1.08); rim.addColorStop(0, "#5A3418"); rim.addColorStop(1, "#2A160A"); c.fillStyle = rim; c.beginPath(); c.arc(0, 0, R * 1.08, 0, 7); c.fill();
    c.rotate(angle); const seg = (Math.PI * 2) / 37;
    WHEEL.forEach((n, i) => { c.fillStyle = colour(n); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, i * seg - seg / 2 - Math.PI / 2, (i + 1) * seg - seg / 2 - Math.PI / 2); c.closePath(); c.fill(); c.save(); c.rotate(i * seg); c.fillStyle = "#fff"; c.font = `700 ${Math.max(8, R * 0.09)}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${n}`, 0, -R * 0.86); c.restore(); });
    c.strokeStyle = "rgba(220,190,120,.9)"; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, R * 0.76, 0, 7); c.stroke();
    const hub = c.createRadialGradient(-R * 0.1, -R * 0.1, 2, 0, 0, R * 0.5); hub.addColorStop(0, "#E8C77A"); hub.addColorStop(1, "#6A4418"); c.fillStyle = hub; c.beginPath(); c.arc(0, 0, R * 0.5, 0, 7); c.fill();
    for (let a = 0; a < 4; a++) { c.save(); c.rotate(a * Math.PI / 2); c.fillStyle = "#E8D9A8"; c.fillRect(-R * 0.03, -R * 0.45, R * 0.06, R * 0.38); c.restore(); }
    c.restore();
    // The ball runs the other way and drops into its pocket as the wheel slows.
    if (k.spin || result) {
      const n = k.spin ? k.spin.n : k.history.at(-1) ?? 0, pocket = WHEEL.indexOf(n) * ((Math.PI * 2) / 37), p = Math.min(1, t / 5);
      const ease = 1 - (1 - p) ** 3, ballA = angle + pocket - Math.PI / 2 + (1 - ease) * -26, ballR = R * (0.95 - 0.13 * Math.min(1, Math.max(0, (p - 0.7) / 0.3)));
      c.fillStyle = "#fff"; c.beginPath(); c.arc(cx + Math.cos(ballA) * ballR, cy + Math.sin(ballA) * ballR, Math.max(3, R * 0.045), 0, 7); c.fill();
    }
    }
    // The cloth.
    c.textAlign = "center"; c.textBaseline = "middle";
    for (const q of cells) {
      const n = +q.key, num = q.key === "0" || (n >= 1 && n <= 36), win = !k.spin && result && k.history.length && (num ? n === k.history.at(-1) : OUTSIDE.find(([nm]) => nm === q.key)?.[1](k.history.at(-1)!));
      c.fillStyle = num ? colour(n) : q.key === "Red" ? "#C0283A" : q.key === "Black" ? "#1B1B22" : "rgba(0,0,0,.25)"; c.beginPath(); c.roundRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2, 4); c.fill();
      if (win) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.stroke(); }
      c.fillStyle = "#fff"; c.font = `700 ${Math.min(13, q.h * 0.45)}px Figtree`; c.fillText(q.key, q.x + q.w / 2, q.y + q.h / 2 + 1);
      const v = k.bets[q.key]; if (v) drawChip(c, q.x + q.w - Math.min(11, q.h * 0.38), q.y + q.h / 2, Math.min(10, q.h * 0.36), v);
    }
    // Recent numbers.
    k.history.slice(-8).forEach((n, i, a) => { const x = W - 14 - (a.length - 1 - i) * 22, y = 14; c.fillStyle = colour(n); c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = "700 9px Figtree"; c.fillText(`${n}`, x, y + 1); });
    if (result && !k.spin) { c.font = "800 18px Figtree"; c.fillStyle = result.startsWith("+") ? "#7CF29C" : result.startsWith("−") ? "#FF8A9B" : "#fff"; c.fillText(result, cx, cy); }
    c.font = "700 14px Figtree"; c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(`Chips ${money(k.bank)}  ·  bet ${money(total())}`, 10, H - 14);
    drawButtons(c, buttons);
  }
  function place(key: string) {
    if (k.spin) return; if (total() + chip > k.bank) { api.sound("blocked", 0.4); return; } k.bets[key] = (k.bets[key] ?? 0) + chip; result = ""; sfx.tray(true); api.save(k); bar(); draw();
  }
  function spin() {
    if (k.spin || !total() || total() > k.bank) return; k.bank -= total(); k.last = { ...k.bets };
    k.spin = { n: WHEEL[fairInt(37)], at: Date.now() }; api.save(k); t = 0; result = ""; sfx.stir(); bar(); wake();
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    frame = 0; const dt = Math.max(0, Math.min(0.25, (now - last) / 1000)); last = now;
    if (k.spin) { t += api.look.calm ? dt * 4 : dt; angle += dt * (3.5 * Math.max(0.05, 1 - t / 5.2)); if (Math.floor(t * 8) !== Math.floor((t - dt) * 8) && t < 4.5) api.tone("click", 1.6 + Math.random() * 0.2, 0.15); if (t >= 5) land(); }
    draw(); if (k.spin) frame = requestAnimationFrame(tick);
  }
  function land() {
    const n = k.spin!.n; k.spin = null; k.history.push(n); if (k.history.length > 50) k.history = k.history.slice(-50); k.spins++;
    let back = 0; for (const [key, v] of Object.entries(k.bets)) { const num = +key; if (key === "0" || (num >= 1 && num <= 36)) { if (num === n) back += v * 36; } else { const o = OUTSIDE.find(([nm]) => nm === key); if (o && o[1](n)) back += v * (o[2] + 1); } }
    const net = back - Object.values(k.bets).reduce((a, v) => a + v, 0); k.bank += back; k.best = Math.max(k.best, k.bank); k.bets = {};
    result = `${n} ${n === 0 ? "green" : RED.has(n) ? "red" : "black"}  ${net > 0 ? `+${money(net)}` : net < 0 ? `−${money(-net)}` : ""}`.trim();
    if (net > 0) { result = `+${money(net)} on ${n}`; sfx.win(); api.burst(cx, cy, 4, Math.min(2.2, 0.6 + net / 200)); api.chime(9); if (net >= 200) api.reward(4, 1, cx, cy); } else if (net < 0) { result = `−${money(-net)} · ${n}`; sfx.lose(); } else sfx.land();
    api.save(k); api.score(k.best); bar();
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused) return; const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y, btn = hitButton(buttons, x, y); if (btn) { btn.act(); return; }
    const q = cells.find((q2) => x >= q2.x && x <= q2.x + q2.w && y >= q2.y && y <= q2.y + q2.h); if (q) place(q.key);
  });
  const sc = WheelScene.make(api.host, canvas); if (sc) sc.canvas.style.background = "radial-gradient(circle at 50% 45%, #1C6A4C, #06261A 75%)";
  layout(); api.score(k.best);
  // A spin cut short lands on its saved number.
  if (k.spin) { t = 0; wake(); }

  return {
    destroy() { cancelAnimationFrame(frame); sc?.destroy(); canvas.remove(); }, resize: layout, relook: () => draw(),
    demo(): Gesture | null {
      if (k.spin) return null; const b = buttons.find((x) => x.label.startsWith("Spin") || x.label.startsWith("Buy "));
      if (b && !b.off) return [mid(b)];
      const q = cells.find((q2) => q2.key === ["Red", "Black", "17", "1st 12"][k.spins % 4])!; return [[q.x + q.w / 2, q.y + q.h / 2]];
    },
  };
}
