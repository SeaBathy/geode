// Fleet Hunt: find and sink the computer's hidden fleet before it sinks yours. Rules are in rules.ts.
import { frameNow } from "../../arcade/clock";
import { slab, tray } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem } from "../../art";
import * as r from "./rules";

type Skill = "easy" | "medium" | "hard";
interface Saved { mine: number; theirs: number; myShots: number[]; theirShots: number[] }

export function start(api: Api): Handle {
  const skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as Skill;
  const ok = (v: any): v is Saved => v && Number.isInteger(v.mine) && Number.isInteger(v.theirs) && [v.myShots, v.theirShots].every((a) => Array.isArray(a) && a.every((c: any) => Number.isInteger(c) && c >= 0 && c < 100));
  let k: Saved = ok(api.saved) ? api.saved : { mine: Math.floor(api.random() * 1e9), theirs: Math.floor(api.random() * 1e9), myShots: [], theirShots: [] };
  /** Their sea is where you shoot; your sea is where they shoot. */
  let theirs: r.Sea = { ships: r.fleet(k.theirs), shots: k.myShots }, mine: r.Sea = { ships: r.fleet(k.mine), shots: k.theirShots };
  let said = "", over = false, thinking = 0, timer = 0, frame = 0, last = 0, splash: { big: boolean; i: number; t: number; hit: boolean } | null = null, loaded = true;
  const started = () => k.myShots.length > 0;
  const ready = () => !over && !thinking && !splash;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, big = { x: 0, y: 0, u: 30 }, small = { x: 0, y: 0, u: 14 }, shuffleBox = { x: 0, y: 0, w: 0, h: 0 };
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr;
    const W = api.width, H = api.height;
    if (W > H * 1.1) { const u = Math.min((W * 0.6 - 20) / 10, (H - 40) / 10); big = { x: 10, y: (H - u * 10) / 2 + 10, u }; const v = Math.min((W - big.x - u * 10 - 30) / 10, (H - 100) / 10); small = { x: W - v * 10 - 12, y: (H - v * 10) / 2, u: v }; }
    else { const u = Math.min((W - 20) / 10, (H * 0.6) / 10); big = { x: (W - u * 10) / 2, y: 30, u }; const v = Math.min((W - 20) / 10 * 0.55, (H - big.y - u * 10 - 60) / 10); small = { x: (W - v * 10) / 2, y: big.y + u * 10 + 40, u: v }; }
    shuffleBox = { x: small.x, y: small.y + small.u * 10 + 8, w: small.u * 10, h: 40 }; wake();
  }
  /** A warship seen from above: pointed bow, deck, bridge and gun turrets. */
  function boat(x: number, y: number, w: number, h: number, u: number, down: boolean) {
    const flat = w >= h, L = Math.max(w, h) - u * 0.16, B = u * 0.68; c.save(); c.translate(x + w / 2, y + h / 2); if (!flat) c.rotate(-Math.PI / 2);
    const hull = (g: number) => { c.beginPath(); c.moveTo(L / 2 - g, 0); c.quadraticCurveTo(L / 2 - u * 0.35, -B / 2 + g, L / 2 - u * 0.75, -B / 2 + g); c.lineTo(-L / 2 + u * 0.18, -B / 2 + g); c.quadraticCurveTo(-L / 2 + g, -B / 2 + g, -L / 2 + g, 0); c.quadraticCurveTo(-L / 2 + g, B / 2 - g, -L / 2 + u * 0.18, B / 2 - g); c.lineTo(L / 2 - u * 0.75, B / 2 - g); c.quadraticCurveTo(L / 2 - u * 0.35, B / 2 - g, L / 2 - g, 0); };
    c.save(); c.translate(flat ? 0 : -u * 0.07, u * 0.09); c.fillStyle = "rgba(0,25,50,.42)"; hull(0); c.fill(); c.restore();
    const g = c.createLinearGradient(0, -B / 2, 0, B / 2); g.addColorStop(0, down ? "#5A3B3B" : "#DCE4EA"); g.addColorStop(1, down ? "#2C1D1F" : "#76879A"); c.fillStyle = g; hull(0); c.fill(); c.fillStyle = down ? "#40292B" : "#A97F52"; hull(u * 0.11); c.fill();
    const n = Math.max(1, Math.round(L / u)); for (let i = 0; i < n; i++) { const px = -L / 2 + u * 0.5 + i * u * 0.96; if (px > L / 2 - u * 0.45) continue; const mid = i === Math.floor((n - 1) / 2); c.fillStyle = down ? "#241719" : mid ? "#F1F4F6" : "#66788A"; c.beginPath(); if (mid) c.roundRect(px - u * 0.24, -u * 0.17, u * 0.48, u * 0.34, u * 0.07); else c.arc(px, 0, u * 0.15, 0, 7); c.fill(); if (mid) { c.fillStyle = down ? "#180F10" : "#D0304E"; c.beginPath(); c.arc(px, 0, u * 0.09, 0, 7); c.fill(); } else { c.strokeStyle = c.fillStyle; c.lineWidth = u * 0.07; c.beginPath(); c.moveTo(px, 0); c.lineTo(px + u * 0.34, 0); c.stroke(); } }
    c.restore();
  }
  function sea(at: { x: number; y: number; u: number }, s: r.Sea, show: boolean, label: string) {
    const S = api.look.scheme, { x, y, u } = at;
    tray(c, x, y, u * 10, u * 10, "#8A5A34", Math.min(9, x - 1)); slab(c, x, y, u * 10, u * 10, 5, "#2389C4");
    c.save(); c.beginPath(); c.rect(x, y, u * 10, u * 10); c.clip(); c.strokeStyle = "rgba(255,255,255,.16)"; c.lineWidth = Math.max(1.2, u * 0.06); c.lineCap = "round";
    for (let i = 0; i < 44; i++) { const wx = x + ((i * 0.618034) % 1) * u * 10, wy = y + ((i * 0.381966 + (i % 7) * 0.13) % 1) * u * 10; c.beginPath(); c.arc(wx - u * 0.16, wy, u * 0.16, Math.PI * 1.15, Math.PI * 1.85); c.arc(wx + u * 0.16, wy, u * 0.16, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); } c.restore();
    c.strokeStyle = "rgba(255,255,255,.2)"; c.lineWidth = 1;
    for (let i = 0; i <= 10; i++) { c.beginPath(); c.moveTo(x, y + i * u); c.lineTo(x + u * 10, y + i * u); c.moveTo(x + i * u, y); c.lineTo(x + i * u, y + u * 10); c.stroke(); }
    c.fillStyle = S.soft; c.font = "600 14px Figtree"; c.textAlign = "left"; c.textBaseline = "bottom"; c.fillText(label, x, y - 6);
    for (const ship of s.ships) {
      const down = r.sunk(s, ship); if (!show && !down) continue;
      const a = ship.cells[0], b = ship.cells[ship.cells.length - 1], x0 = x + (a % 10) * u, y0 = y + Math.floor(a / 10) * u, x1 = x + (b % 10 + 1) * u, y1 = y + (Math.floor(b / 10) + 1) * u;
      boat(x0, y0, x1 - x0, y1 - y0, u, down);
    }
    for (const i of s.shots) {
      const cx = x + (i % 10 + 0.5) * u, cy = y + (Math.floor(i / 10) + 0.5) * u;
      if (r.hit(s, i)) drawGem(c, 2, cx, cy, u * 0.3); else { c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = Math.max(1.5, u * 0.08); c.beginPath(); c.arc(cx, cy, u * 0.24, 0, 7); c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.arc(cx, cy, u * 0.09, 0, 7); c.fill(); }
    }
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    const left = (s: r.Sea) => s.ships.filter((x) => !r.sunk(s, x)).length;
    sea(big, theirs, over, `Their sea  ·  ${left(theirs)} ships left`); sea(small, mine, true, `Your fleet  ·  ${left(mine)} left`);
    if (splash) { const at = splash.big ? big : small, cx = at.x + (splash.i % 10 + 0.5) * at.u, cy = at.y + (Math.floor(splash.i / 10) + 0.5) * at.u, k = splash.t / 0.5; c.strokeStyle = splash.hit ? "#FF8C69" : "#fff"; c.globalAlpha = 1 - k; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, at.u * (0.3 + k * 0.9), 0, 7); c.stroke(); c.globalAlpha = 1; }
    if (!started() && !over) { slab(c, shuffleBox.x, shuffleBox.y, shuffleBox.w, shuffleBox.h, 12, S.panel, 1); c.fillStyle = S.text; c.font = "700 15px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Move my ships", shuffleBox.x + shuffleBox.w / 2, shuffleBox.y + shuffleBox.h / 2); }
    const say = over ? "" : thinking ? "They are aiming…" : "Tap their sea to fire";
    if (say !== said) { said = say; api.status(say); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0;
    if (splash) { splash.t += dt; if (splash.t > 0.5) splash = null; }
    draw(); if ((splash) && !frame) frame = requestAnimationFrame(tick);
  }
  function shoot(i: number) {
    k.myShots = [...k.myShots, i]; theirs = { ...theirs, shots: k.myShots };
    const was = theirs.ships.find((s) => s.cells.includes(i)), isHit = !!was, cx = big.x + (i % 10 + 0.5) * big.u, cy = big.y + (Math.floor(i / 10) + 0.5) * big.u;
    splash = { big: true, i, t: 0, hit: isHit };
    if (isHit) { api.tone("boom", 1.4, 0.5); api.buzz(14); api.burst(cx, cy, 2, 0.5); if (was && r.sunk(theirs, was)) { api.say("Sunk!", cx, cy - 20, 4); api.chime(9); api.reward(4, was.cells.length >= 4 ? 2 : 1, cx, cy); api.sound("surge", 0.6); } }
    else api.tone("whoosh", 1.6, 0.5);
    api.save(k); wake();
    if (r.lost(theirs)) return finish(true);
    // A hit earns another shot.
    if (!isHit) { thinking = window.setTimeout(answer, (api.look.calm ? 200 : 700) + (loaded ? 600 : 0)); loaded = false; }
  }
  function answer() {
    thinking = 0;
    const i = r.aim(mine, skill, Math.random); k.theirShots = [...k.theirShots, i]; mine = { ...mine, shots: k.theirShots };
    const was = mine.ships.find((s) => s.cells.includes(i)); splash = { big: false, i, t: 0, hit: !!was };
    if (was) { api.tone("boom", 0.8, 0.5); api.buzz(20); if (r.sunk(mine, was)) api.say("They sank one", api.width / 2, small.y - 20, 2); }
    else api.tone("whoosh", 1.1, 0.4);
    api.save(k); wake();
    if (r.lost(mine)) return finish(false);
    if (was) thinking = window.setTimeout(answer, api.look.calm ? 200 : 750);
  }
  function finish(won: boolean) {
    over = true; wake();
    const fig: [string, string][] = [["Your shots", `${k.myShots.length}`], ["Ships left", `${mine.ships.filter((s) => !r.sunk(mine, s)).length}`]];
    if (won) { api.sound("surge"); api.reward(4, skill === "hard" ? 5 : skill === "medium" ? 3 : 2, api.width / 2, api.height / 3); }
    timer = window.setTimeout(() => api.end(won ? { won: true, title: "Their fleet is sunk", figures: fig, perfect: mine.ships.every((s) => !r.sunk(mine, s)) } : { won: false, title: "Your fleet is sunk", figures: fig }), 1200);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!ready() || api.paused) return;
    const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.x, y = e.clientY - rect.y;
    if (!started() && x >= shuffleBox.x && x <= shuffleBox.x + shuffleBox.w && y >= shuffleBox.y && y <= shuffleBox.y + shuffleBox.h) { k.mine = Math.floor(Math.random() * 1e9); mine = { ships: r.fleet(k.mine), shots: [] }; api.sound("shuffle", 0.6); api.save(k); wake(); return; }
    const cx = Math.floor((x - big.x) / big.u), cy = Math.floor((y - big.y) / big.u);
    if (cx < 0 || cy < 0 || cx > 9 || cy > 9) return;
    const i = cy * 10 + cx; if (k.myShots.includes(i)) { api.sound("blocked", 0.4); return; }
    shoot(i);
  });
  layout(); api.tools([]);
  // Their turn was under way when the game was put away.
  if (!over && k.theirShots.length && k.myShots.length && !r.hit(theirs, k.myShots[k.myShots.length - 1]) && k.theirShots.length < k.myShots.length - k.myShots.filter((i) => r.hit(theirs, i)).length) thinking = window.setTimeout(answer, 1200);

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null { if (!ready()) return null; const i = r.aim(theirs, "hard", Math.random); return [[big.x + (i % 10 + 0.5) * big.u, big.y + (Math.floor(i / 10) + 0.5) * big.u]]; },
  };
}
