// Spot Three on screen: a little world to drag and zoom, cards with what to find, the clock, and the tray.
import { frameNow } from "../../arcade/clock";
import { pay } from "../../arcade/lives";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import * as r from "./rules";
import { CHEST, load, PRICE, save } from "./store";

const { min, max, floor, round, abs, hypot, sin, PI, exp } = Math, FACE = "w-lilita, Figtree, sans-serif", BASE = "./spot/";
const CSS = `
.sp{position:absolute;inset:0;overflow:hidden;font-family:${FACE};color:#fff;user-select:none;-webkit-user-select:none;background:#6FB24E}
.sp canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.sp .ic{background-image:url(${BASE}icons.webp);background-size:800% 500%;background-repeat:no-repeat}
.sp .top{position:absolute;left:0;right:0;top:0;display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 8px 0;pointer-events:none}
.sp .goals{display:flex;gap:6px;padding:6px;border-radius:20px;background:rgba(20,34,66,.88);box-shadow:0 4px 14px rgba(10,16,40,.35)}
.sp .goal{position:relative;width:54px;height:62px;border-radius:14px;background:#FFF9EC;color:#2A2140;text-align:center;transition:transform .16s}
.sp .goal .ic{width:40px;height:40px;margin:2px auto 0}
.sp .goal b{display:block;font:400 19px/19px ${FACE};margin-top:-2px}
.sp .goal.ok{background:#BDEBA8}.sp .goal.ok .ic{opacity:.55}
.sp .goal svg{width:22px;height:19px;display:block;margin:-2px auto 0}
.sp .clock{min-width:84px;padding:3px 14px 4px;border-radius:14px;background:#FFC93A;color:#3A2404;font:400 19px/22px ${FACE};text-align:center;box-shadow:0 3px 8px rgba(10,16,40,.35);font-variant-numeric:tabular-nums}
.sp .clock.low{background:#E8364A;color:#fff}.sp .clock.ice{background:#8FE3FF;color:#083B55}
.sp .tray{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);border-radius:20px;background:rgba(20,34,66,.92);box-shadow:0 4px 16px rgba(10,16,40,.4);pointer-events:none}
.sp .slot{position:absolute;border-radius:12px;background:#33497C;box-shadow:inset 0 3px 0 rgba(0,0,0,.28)}
.sp .tray.near .slot{background:#8A2F48}
.sp .it{position:absolute;left:0;top:0;pointer-events:none;will-change:transform;filter:drop-shadow(0 3px 2px rgba(0,0,0,.35))}
.sp .veil{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(14,22,48,.38);transition:opacity .22s}
.sp .card{width:min(320px,86%);border-radius:28px;background:#FFF9EC;color:#2A2140;text-align:center;overflow:hidden;box-shadow:0 14px 40px rgba(8,12,34,.5)}
.sp .card h2{margin:0;padding:14px 12px 12px;font:400 26px/28px ${FACE};color:#fff;background:#2E7FD6}
.sp .card.hard h2{background:#8E3FC4}.sp .card h2 small{display:block;font:700 15px/20px Figtree,sans-serif;opacity:.95}
.sp .card p{margin:14px 16px 8px;font:700 16px/20px Figtree,sans-serif;color:#5A4F72}
.sp .card .list{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:0 14px}
.sp .card .list>div{width:72px;height:88px;border-radius:16px;background:#EFE4CC;font:400 22px/22px ${FACE}}
.sp .card .list .ic{width:60px;height:60px;margin:3px auto 0}
.sp .card button{margin:16px 0 18px;min-width:190px;height:56px;border:0;border-radius:20px;background:#4DB848;box-shadow:inset 0 -5px 0 #2F8A34;color:#fff;font:400 26px/50px ${FACE};cursor:pointer}
.sp .card button:active{transform:translateY(2px)}
@media (max-height:480px){.sp .goal{height:44px;width:76px;display:flex;align-items:center;justify-content:center}.sp .goal .ic{margin:0;width:36px;height:36px}.sp .goal b{margin:0 0 0 4px}.sp .goal svg{margin:0 0 0 4px}.sp .top{flex-direction:row;justify-content:center;align-items:flex-start;padding-top:5px}.sp .card{width:min(540px,94%)}.sp .card h2{padding:6px;font-size:22px;line-height:24px}.sp .card p{margin:6px}.sp .card button{margin:8px 0 10px;height:46px;line-height:40px}.sp .card .list>div{height:64px;display:flex;align-items:center;width:90px;justify-content:center}.sp .card .list .ic{width:52px;height:52px;margin:0}}
@media (max-width:350px){.sp .goal{width:48px}.sp .goals{gap:4px;padding:5px}}`;

const el = (cls: string, into?: HTMLElement, tag = "div") => { const e = document.createElement(tag); e.className = cls; into?.append(e); return e; };
const face = (e: HTMLElement, k: number) => { e.style.backgroundPosition = `${((k % 8) / 7) * 100}% ${(floor(k / 8) / 4) * 100}%`; return e; };
const clockText = (t: number) => { const s = max(0, Math.ceil(t)); return `${floor(s / 60)}:${`${s % 60}`.padStart(2, "0")}`; };
const TICK = `<svg viewBox="0 0 24 20"><path d="M3 11l6 6L21 3" fill="none" stroke="#2F8A34" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const sheets = new Map<string, Promise<{ info: r.Sheet; img: HTMLImageElement }>>();
function sheet(name: string) {
  let p = sheets.get(name); if (p) return p;
  p = (async () => { const img = new Image(); img.src = `${BASE}${name}.webp`; const [info] = await Promise.all([fetch(`${BASE}${name}.json`).then((a) => a.json() as Promise<r.Sheet>), img.decode()]); return { info, img }; })();
  sheets.set(name, p); p.catch(() => sheets.delete(name)); return p;
}

export async function start(api: Api): Promise<Handle> {
  const theme = r.themeOf(api.level), [place, things] = await Promise.all([sheet(theme.id), sheet("things")]); { const i = new Image(); i.src = `${BASE}icons.webp`; await i.decode().catch(() => {}); }
  const L = r.make(api.level, () => api.random(), { place: place.info, things: things.info }), P = r.plan(api.level), my = load();
  let s = r.read(L, api.saved) ?? r.begin(), over = false, dead = false, helped = !!api.saved?.helped, playing = false, frozen = 0, streak = 0, lastFind = -9;

  // ---- the page ----
  const root = el("sp", api.host), style = document.createElement("style"); style.textContent = CSS; root.append(style);
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d", { alpha: false })!; root.append(canvas);
  const top = el("top", root), cards = el("goals", top), clock = el("clock", top), tray = el("tray", root), air = el("", root); air.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden";
  const goals = L.goals.map(([k]) => { const g = el("goal", cards); face(el("ic", g), k); const n = el("", g, "b"); return { g, n, was: -1 }; });
  const slots = Array.from({ length: r.SLOTS }, () => el("slot", tray));
  let W = 0, H = 0, D = 1, headroom = 90, foot = 80, S = 46, GAP = 5, trayX = 0, trayY = 0;

  // ---- where the player looks ----
  const cam = { x: L.w / 2, y: L.h / 2, z: 1 }; let goal: { x: number; y: number; z: number; x0: number; y0: number; z0: number; t0: number; t1: number } | null = null, vx = 0, vy = 0;
  const least = () => max(W / L.w, (H - headroom - foot) / L.h), most = () => max(2.8, least() * 1.7), usual = () => max(least(), min(1.5, max(1.12, W / 420)));
  const midY = () => (headroom + H - foot) / 2, sx = (x: number) => W / 2 + (x - cam.x) * cam.z, sy = (y: number) => midY() + (y - cam.y) * cam.z, wx = (x: number) => cam.x + (x - W / 2) / cam.z, wy = (y: number) => cam.y + (y - midY()) / cam.z;
  const clampTo = (q: { x: number; y: number; z: number }) => { q.z = min(most(), max(least(), q.z)); const a = W / 2 / q.z, b = (H - headroom - foot) / 2 / q.z; q.x = min(max(a, L.w - a), max(min(a, L.w - a), q.x)); q.y = min(max(b, L.h - b), max(min(b, L.h - b), q.y)); return q; };
  function lookAt(x: number, y: number, z: number, secs = 0.45) { const q = clampTo({ x, y, z }); vx = vy = 0; if (api.look.calm) secs = min(secs, 0.15); goal = { ...q, x0: cam.x, y0: cam.y, z0: cam.z, t0: frameNow() / 1000, t1: frameNow() / 1000 + secs }; wake(); }

  function layout() {
    W = max(1, api.width); H = max(1, api.height); D = min(3, window.devicePixelRatio || 1); const w = round(W * D), h = round(H * D); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const low = H < 480; GAP = W < 380 ? 4 : 6; S = floor(min(low ? 42 : 56, (W - 16 - GAP * 8) / 7)); const tw = S * 7 + GAP * 8, th = S + GAP * 2; tray.style.width = `${tw}px`; tray.style.height = `${th}px`; trayX = (W - tw) / 2; trayY = H - 8 - th;
    slots.forEach((e, i) => { e.style.cssText = `left:${GAP + i * (S + GAP)}px;top:${GAP}px;width:${S}px;height:${S}px`; }); foot = th + 14; headroom = top.offsetHeight + 6; clampTo(cam); for (const v of shown) { v.e.style.width = v.e.style.height = `${S}px`; } settle(false);
  }

  // ---- drawing ----
  const taken = new Set(s.gone), hops = new Map<r.Put, number>(); let frame = 0, last = 0, hint: { ids: number[]; t0: number } | null = null;
  const pic = (img: HTMLImageElement, b: r.Box, x: number, y: number) => c.drawImage(img, b[0], b[1], b[2], b[3], x + b[4], y + b[5], b[6], b[7]);
  function draw(t: number) {
    const k = cam.z * D; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = k < 2 ? "medium" : "low"; c.setTransform(k, 0, 0, k, (W / 2 - cam.x * cam.z) * D, (midY() - cam.y * cam.z) * D);
    const x0 = wx(0), x1 = wx(W), y0 = wy(0), y1 = wy(H), inView = (b: r.Box, x: number, y: number) => x + b[4] < x1 && x + b[4] + b[6] > x0 && y + b[5] < y1 && y + b[5] + b[7] > y0;
    for (const p of L.ground) { const b = place.info[p.n].b; if (inView(b, p.x, p.y)) pic(place.img, b, p.x, p.y); }
    for (const p of L.puts) { if (p.i >= 0 && taken.has(p.i)) continue; const q = p.i >= 0 ? things : place, b = q.info[p.n].s; if (b && inView(b, p.x, p.y)) pic(q.img, b, p.x, p.y); }
    for (const p of L.puts) {
      if (p.i >= 0 && taken.has(p.i)) continue; const q = p.i >= 0 ? things : place, b = q.info[p.n].b; if (!inView(b, p.x, p.y)) continue; const h = hops.get(p);
      if (h === undefined) { pic(q.img, b, p.x, p.y); continue; }
      const u = (t - h) / 0.32; if (u >= 1) { hops.delete(p); pic(q.img, b, p.x, p.y); continue; } const f = 1 + 0.09 * sin(u * PI * 2) * (1 - u); c.save(); c.translate(p.x, p.y - 7 * sin(min(1, u * 1.4) * PI)); c.scale(2 - f, f); pic(q.img, b, 0, 0); c.restore();
    }
    if (hint) {
      const a = t - hint.t0, beat = api.look.calm ? 0.5 : 0.5 + 0.5 * sin(a * 6), ids = hint.ids.filter((i) => !taken.has(i));
      if (!ids.length || a > 8) hint = null; else { c.save(); c.fillStyle = "rgba(12,20,46,.42)"; c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); for (const i of ids) { const o = L.items[i]; c.moveTo(o.x + 30, o.y - 13); c.arc(o.x, o.y - 13, 30, 0, 7, true); } c.fill("evenodd"); c.lineWidth = 3; c.strokeStyle = "#FFD23F"; for (const i of ids) { const o = L.items[i]; c.beginPath(); c.arc(o.x, o.y - 13, 26 + beat * 6, 0, 7); c.stroke(); } c.restore(); }
    }
  }
  function step() {
    frame = 0; if (dead) return; const now = frameNow() / 1000, dt = min(0.05, max(0, now - last)); last = now; let more = false;
    if (goal) { const u = min(1, (now - goal.t0) / max(0.001, goal.t1 - goal.t0)), e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2; cam.x = goal.x0 + (goal.x - goal.x0) * e; cam.y = goal.y0 + (goal.y - goal.y0) * e; cam.z = goal.z0 + (goal.z - goal.z0) * e; if (u >= 1) goal = null; else more = true; }
    else if (!fingers.size && (vx || vy)) { const x = cam.x, y = cam.y; cam.x -= vx * dt; cam.y -= vy * dt; clampTo(cam); const f = exp(-dt * 4.6); vx = abs(cam.x - x) < 1e-6 ? 0 : vx * f; vy = abs(cam.y - y) < 1e-6 ? 0 : vy * f; if (hypot(vx, vy) * cam.z < 12) vx = vy = 0; else more = true; }
    draw(now); if (more || hops.size || hint) wake();
  }
  function wake() { if (!frame && !dead) { frame = requestAnimationFrame(step); if (frameNow() / 1000 - last > 0.1) last = frameNow() / 1000; } }

  // ---- the tray: what is shown trails a little behind what is so ----
  interface Seen { i: number; k: number; e: HTMLElement; here: boolean; set: Seen[] | null; x: number }
  let shown: Seen[] = []; const slotX = (n: number) => trayX + GAP + min(n, r.SLOTS - 0.6) * (S + GAP), slotY = () => trayY + GAP;
  const at = (x: number, y: number, z = 1) => `translate(${x}px,${y}px) scale(${z})`;
  function settle(move = true) { shown.forEach((v, n) => { const x = slotX(n); if (v.here && !(v.set && v.set.every((q) => q.here))) { const was = v.x; v.e.style.transform = at(x, slotY()); if (move && was !== x) v.e.animate([{ transform: at(was, slotY()) }, { transform: at(x, slotY()) }], { duration: 130, easing: "ease-out" }); } v.x = x; }); tray.classList.toggle("near", s.tray.length >= r.SLOTS - 1); }
  function lay(i: number, here: boolean): Seen { const k = L.items[i].k, e = face(el("it ic", air), k); e.style.width = e.style.height = `${S}px`; return { i, k, e, here, set: null, x: 0 }; }
  function gather(set: Seen[]) {
    const mid = set[1] ?? set[0], x = slotX(shown.indexOf(mid)), y = slotY(), long = api.look.calm ? 90 : 210; sfx.trio(min(5, streak));
    set.forEach((v, n) => { const a = v.e.animate([{ transform: at(v.x, y) }, { transform: at(v.x + (n - 1) * 5, y - S * 0.35, 1.12), offset: 0.45 }, { transform: at(x, y - S * 0.2, n === 1 ? 1.2 : 0.7) }], { duration: long, easing: "ease-in", fill: "forwards" }); if (n === 0) a.onfinish = () => {
      if (dead) return; for (const q of set) q.e.remove(); shown = shown.filter((q) => !set.includes(q)); settle(); const px = x + S / 2, py = y + S * 0.3, gem = set[0].k % 8; api.burst(px, py, gem, streak > 2 ? 1.4 : 0.9); api.chime(min(12, 2 + streak * 2)); api.reward(gem, streak > 2 ? 2 : 1, px, py); if (streak > 1) api.say(`×${streak}`, px, py - 34, gem); api.buzz(14); finish();
    }; });
  }
  function fly(i: number, trio: number[] | null, delay = 0) {
    const o = L.items[i], v = lay(i, false), size = max(26, 30 * cam.z), x0 = sx(o.x) - S / 2, y0 = sy(o.y - 13) - S / 2; let n = shown.length; for (let q = 0; q < shown.length; q++) if (shown[q].k === v.k && !shown[q].set) n = q + 1; shown.splice(n, 0, v);
    if (trio) { const set = trio.map((q) => shown.find((w) => w.i === q)!).filter(Boolean); for (const q of set) q.set = set; } settle();
    const x1 = v.x, y1 = slotY(), long = api.look.calm ? 140 : 250 + min(130, hypot(x1 - x0, y1 - y0) * 0.16), lift = min(70, 26 + abs(y1 - y0) * 0.06), z0 = size / S; v.e.style.transform = at(x0, y0, z0);
    const a = v.e.animate([{ transform: at(x0, y0, z0), easing: "ease-out" }, { transform: at(x0 + (x1 - x0) * 0.12, y0 - lift, z0 * 1.35), offset: 0.32, easing: "ease-in" }, { transform: at(x1, y1, 1) }], { duration: long, delay, fill: "both" });
    a.onfinish = () => { if (dead || !shown.includes(v)) return; a.cancel(); v.here = true; v.e.style.transform = at(v.x, y1); if (!v.set) { sfx.tray(shown.filter((q) => q.k === v.k).length > 1); if (!api.look.calm) v.e.animate([{ transform: at(v.x, y1, 1) }, { transform: at(v.x, y1 + 3, 0.9) }, { transform: at(v.x, y1, 1) }], { duration: 130 }); } else if (v.set.every((q) => q.here)) gather(v.set); finish(); };
  }
  const quiet = () => shown.every((v) => v.here && !v.set);
  function rebuild() { for (const v of shown) v.e.remove(); shown = s.tray.map((i) => lay(i, true)); settle(false); }

  // ---- playing ----
  const left = () => L.time + s.extra - s.used, keep = () => api.save({ ...s, helped });
  function hud() {
    r.need(L, s).forEach((n, i) => { const g = goals[i]; if (g.was === n) return; if (n === 0) { g.g.classList.add("ok"); g.n.innerHTML = TICK; } else { g.g.classList.remove("ok"); g.n.textContent = `${n}`; } if (g.was > n && !api.look.calm) g.g.animate([{ transform: "scale(1)" }, { transform: "scale(1.16)" }, { transform: "scale(1)" }], { duration: 220 }); g.was = n; });
    const t = left(); clock.textContent = clockText(t); clock.classList.toggle("low", t <= 15 && !frozen); clock.classList.toggle("ice", frozen > 0);
  }
  let warn = 0;
  function bar() {
    const free = () => !over && playing;
    api.tools([
      { icon: "undo", label: "Undo", off: r.lastIn(s) < 0 || over, act: () => { const i = r.lastIn(s); if (!free() || i < 0) return; helped = true; putBack([i]); } },
      { icon: "hint", label: "Hint", act: () => { if (!playing) begin(); if (!free()) return; const ids = r.next(L, s, cam.x, cam.y); if (!ids.length) return; const o = ids.map((i) => L.items[i]), a = min(...o.map((q) => q.x)), b = max(...o.map((q) => q.x)), d = min(...o.map((q) => q.y)), e = max(...o.map((q) => q.y)); hint = { ids, t0: frameNow() / 1000 }; lookAt((a + b) / 2, (d + e) / 2 - 13, min(1.6, W / (b - a + 90), (H - headroom - foot) / (e - d + 90)), 0.5); hint.t0 += 0.3; helped = true; sfx.magic(9); api.hinted(); } },
      { icon: "star", label: my.magnet ? `Magnet ${my.magnet}` : `Magnet ${PRICE}`, off: over, act: () => boost("magnet") },
      { icon: "bolt", label: my.freeze ? `Freeze ${my.freeze}` : `Freeze ${PRICE}`, off: over || frozen > 0, act: () => boost("freeze") },
    ]);
  }
  function boost(what: "magnet" | "freeze") {
    if (!playing) begin(); if (over) return; const ids = what === "magnet" ? r.next(L, s, cam.x, cam.y) : []; if (what === "magnet" ? !ids.length : frozen > 0) return;
    if (!my[what]) { const now = performance.now(); if (now - warn > 4000) { warn = now; api.notice(`Tap again to buy one for ${PRICE} gems`); window.setTimeout(() => { if (!dead) api.notice(""); }, 4000); return; } warn = 0; api.notice(""); if (!pay(PRICE)) { sfx.nope(); api.say("Not enough gems yet", W / 2, trayY - 20, 2); return; } } else my[what]--;
    save(my); helped = true; if (what === "freeze") { frozen = 15; sfx.freeze(); api.say("Clock stopped", W / 2, headroom + 24, 6); hud(); bar(); return; }
    sfx.magnet(); ids.forEach((i, n) => pick(i, n * 90, true)); bar();
  }
  function putBack(ids: number[]) { s = r.back(s, ids); for (const i of ids) taken.delete(i); shown = shown.filter((v) => { if (!ids.includes(v.i)) return true; v.e.remove(); return false; }); settle(); sfx.swap(); for (const p of L.puts) if (ids.includes(p.i)) hops.set(p, frameNow() / 1000); hud(); bar(); keep(); wake(); }
  function pick(i: number, delay = 0, pulled = false) {
    if (over || taken.has(i) || r.full(s)) return; const o = L.items[i], res = r.take(L, s, i), now = s.used; s = res.s; taken.add(i); if (!pulled) sfx.pick(o.k); api.buzz(7);
    const mine = L.goals.some(([k]) => k === o.k); if (mine && !pulled) api.burst(sx(o.x), sy(o.y - 13), o.k % 8, 0.3); if (res.trio) { streak = now - lastFind < 9 ? streak + 1 : 1; lastFind = now; }
    fly(i, res.trio, delay); hud(); bar(); keep(); if (hint && !hint.ids.includes(i)) hint = null; wake(); if (r.done(L, s)) won(); else if (r.full(s)) lost("full");
  }
  let ending: (() => void) | null = null; const finish = () => { if (ending && quiet()) { const f = ending; ending = null; f(); } };
  function won() {
    over = true; bar(); const used = s.used; if (!api.daily && api.level > my.best) { my.best = api.level; if (api.level % CHEST === 0) { my.magnet++; my.freeze++; my.chests++; } save(my); }
    ending = () => { sfx.win(); for (let n = 0; n < (api.look.calm ? 1 : 5); n++) window.setTimeout(() => { if (!dead) api.burst(W * (0.18 + 0.16 * n), H * (0.35 + 0.12 * (n % 2)), n + 1, 1.5); }, n * 110);
      window.setTimeout(() => { if (!dead) api.end({ won: true, title: r.plan(api.level).hard ? "Hard level cleared!" : "All found!", perfect: !helped && used <= L.time * 0.6, text: !api.daily && api.level % CHEST === 0 ? "The chest held a Magnet and a Freeze." : undefined, figures: [["Time", clockText(used)], ["Found", `${s.gone.length}`]] }); }, 950); }; finish();
  }
  function lost(why: "full" | "time") {
    over = true; bar(); const n = r.need(L, s).reduce((a, b) => a + b, 0), again = () => { over = false; ending = null; bar(); hud(); keep(); wake(); };
    ending = () => { sfx.lose(); api.buzz(40); tray.animate([0, -7, 6, -4, 0].map((x) => ({ marginLeft: `${x}px` })), { duration: api.look.calm ? 1 : 300 }); window.setTimeout(() => { if (dead) return;
      if (why === "full") api.end({ won: false, title: "The tray is full", text: `${n} still to find.`, more: { label: "Put three back", act: () => { const count = (i: number) => s.tray.filter((q) => L.items[q].k === L.items[i].k).length, ids = [...s.tray].sort((a, b) => count(a) - count(b)).slice(0, 3); over = false; putBack(ids); again(); } } });
      else api.end({ won: false, title: "Time is up", text: `${n} still to find.`, more: { label: "30 more seconds", act: () => { s = { ...s, extra: s.extra + 30 + max(0, -left()) }; again(); } } }); }, 520); }; finish();
  }
  let tickAt = performance.now(), kept = s.used; const timer = window.setInterval(() => {
    const now = performance.now(), dt = min(0.5, (now - tickAt) / 1000); tickAt = now; if (!playing || over || api.paused || dead) return; if (frozen > 0) { frozen = max(0, frozen - dt); if (!frozen) bar(); hud(); return; }
    const was = Math.ceil(left()); s = { ...s, used: s.used + dt }; const t = left(); if (Math.ceil(t) !== was) { hud(); if (t <= 10 && t > 0) sfx.tick(t <= 5); } if (s.used - kept > 5) { kept = s.used; keep(); } if (t <= 0) lost("time");
  }, 100);

  // ---- fingers ----
  const fingers = new Map<number, { x: number; y: number; x0: number; y0: number; t: number; moved: boolean }>(); let trail: { x: number; y: number; t: number }[] = [];
  const where = (e: { clientX: number; clientY: number }): [number, number] => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * (W / max(1, b.width)), (e.clientY - b.top) * (H / max(1, b.height))]; };
  function hit(x: number, y: number) { const px = wx(x), py = wy(y); let best = -1, near = max(17, 25 / cam.z); L.items.forEach((o, i) => { if (taken.has(i)) return; const d = hypot(o.x - px, o.y - 13 - py); if (d < near) { near = d; best = i; } }); return best; }
  function tap(x: number, y: number) {
    if (over || !playing) return; const i = hit(x, y); if (i >= 0) { pick(i); return; } const px = wx(x), py = wy(y);
    for (let n = L.puts.length - 1; n >= 0; n--) { const p = L.puts[n]; if (p.i >= 0) continue; if (r.solid(place.info[p.n], p.x, p.y, px, py)) { if (!hops.has(p)) { hops.set(p, frameNow() / 1000); sfx.land(); wake(); } return; } }
  }
  const down = (e: PointerEvent) => { if (!playing) return; const [x, y] = where(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } fingers.set(e.pointerId, { x, y, x0: x, y0: y, t: performance.now(), moved: false }); goal = null; vx = vy = 0; trail = [{ x, y, t: performance.now() }]; if (fingers.size > 1) for (const f of fingers.values()) f.moved = true; };
  const move = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId); if (!f) return; const [x, y] = where(e); if (!f.moved && hypot(x - f.x0, y - f.y0) < 9) return; const two = [...fingers.values()];
    if (two.length === 1) { const dx = x - f.x, dy = y - f.y; f.moved = true; cam.x -= dx / cam.z; cam.y -= dy / cam.z; const now = performance.now(); trail.push({ x, y, t: now }); while (trail.length > 2 && now - trail[0].t > 90) trail.shift(); f.x = x; f.y = y; clampTo(cam); wake(); return; }
    const o = two.find((q) => q !== f)!, d0 = hypot(f.x - o.x, f.y - o.y), mx = (f.x + o.x) / 2, my2 = (f.y + o.y) / 2, ax = wx(mx), ay = wy(my2); f.x = x; f.y = y; const d1 = hypot(f.x - o.x, f.y - o.y), nx = (f.x + o.x) / 2, ny = (f.y + o.y) / 2;
    cam.z = min(most(), max(least(), cam.z * (d0 > 1 ? d1 / d0 : 1))); cam.x = ax - (nx - W / 2) / cam.z; cam.y = ay - (ny - midY()) / cam.z; clampTo(cam); trail = []; wake();
  };
  const up = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); if (e.type !== "pointerup") return; if (!f.moved) { tap(f.x0, f.y0); return; } if (fingers.size || trail.length < 2) { trail = []; return; }
    const a = trail[0], b = trail[trail.length - 1], dt = (b.t - a.t) / 1000; if (dt > 0.008 && performance.now() - b.t < 60) { const k = 1 / cam.z, top2 = 2600; vx = max(-top2, min(top2, (b.x - a.x) / dt)) * k; vy = max(-top2, min(top2, (b.y - a.y) / dt)) * k; wake(); } trail = [];
  };
  const zoomAt = (x: number, y: number, f: number) => { const ax = wx(x), ay = wy(y); goal = null; vx = vy = 0; cam.z = min(most(), max(least(), cam.z * f)); cam.x = ax - (x - W / 2) / cam.z; cam.y = ay - (y - midY()) / cam.z; clampTo(cam); wake(); };
  const wheel = (e: WheelEvent) => { e.preventDefault(); if (playing) zoomAt(...where(e), exp(-max(-120, min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0022)); };
  const key = (e: KeyboardEvent) => { if (!playing || api.paused || e.ctrlKey || e.metaKey || e.altKey) return; const d = 120 / cam.z, m: Record<string, () => void> = { ArrowLeft: () => lookAt(cam.x - d, cam.y, cam.z, 0.18), ArrowRight: () => lookAt(cam.x + d, cam.y, cam.z, 0.18), ArrowUp: () => lookAt(cam.x, cam.y - d, cam.z, 0.18), ArrowDown: () => lookAt(cam.x, cam.y + d, cam.z, 0.18), "+": () => zoomAt(W / 2, midY(), 1.2), "=": () => zoomAt(W / 2, midY(), 1.2), "-": () => zoomAt(W / 2, midY(), 1 / 1.2), h: () => api.press("hint"), u: () => api.press("undo") }; const f = m[e.key]; if (f) { e.preventDefault(); f(); } };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); for (const n of ["pointerup", "pointercancel", "lostpointercapture"] as const) canvas.addEventListener(n, up); canvas.addEventListener("wheel", wheel, { passive: false }); window.addEventListener("keydown", key);

  // ---- before the clock starts ----
  let play: HTMLElement | null = null, veil: HTMLElement | null = null;
  function begin(quick = false) {
    if (playing) return; playing = true; tickAt = performance.now(); const v = veil; veil = play = null; if (v) { v.style.opacity = "0"; v.style.pointerEvents = "none"; window.setTimeout(() => v.remove(), 230); }
    const near = r.next(L, s)[0], o = near === undefined ? { x: L.w / 2, y: L.h / 2 } : L.items[near]; if (quick) { Object.assign(cam, clampTo({ x: o.x, y: o.y, z: usual() })); wake(); } else { sfx.start(); lookAt((o.x + L.w / 2) / 2, (o.y + L.h / 2) / 2, usual(), 0.7); } bar();
  }
  function intro() {
    veil = el("veil", root); const card = el(`card${P.hard ? " hard" : ""}`, veil), h = el("", card, "h2"); h.textContent = r.fresh(api.level) && api.level > 1 ? `New world: ${theme.name}` : theme.name; const sm = el("", h, "small"); sm.textContent = api.daily ? "Today's search" : `Level ${api.level}${P.hard ? " · hard" : ""}`;
    el("", card, "p").textContent = `Find these in ${clockText(L.time)}`; const list = el("list", card); for (const [k, n] of L.goals) { const q = el("", list); face(el("ic", q), k); q.append(`${n}`); }
    play = el("", card, "button"); play.textContent = "Play"; (play as HTMLButtonElement).type = "button"; play.addEventListener("click", () => begin()); if (!api.look.calm) card.animate([{ transform: "translateY(26px) scale(.94)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2,1.3,.4,1)" });
  }

  hud(); layout(); cam.z = least(); clampTo(cam); rebuild(); bar(); api.status(theme.name);
  if (api.saved && s.gone.length) begin(true); else intro();
  if (r.done(L, s)) won(); else if (r.full(s)) lost("full"); wake(); last = frameNow() / 1000;

  return {
    destroy() { dead = true; cancelAnimationFrame(frame); clearInterval(timer); window.removeEventListener("keydown", key); root.remove(); },
    resize() { layout(); wake(); }, relook() { wake(); },
    peek: () => ({ left: left(), need: r.need(L, s), tray: s.tray.length, shown: shown.length, over, playing, cam: { ...cam }, items: L.items.length, helped }),
    demo(): Gesture | null {
      if (over || goal || vx || vy || api.paused) return null; if (play) { const b = play.getBoundingClientRect(), h = canvas.getBoundingClientRect(); return [[b.left + b.width / 2 - h.left, b.top + b.height / 2 - h.top]]; } if (!playing || shown.length > s.tray.length + 3) return null;
      const i = r.next(L, s, cam.x, cam.y)[0]; if (i === undefined) return null; const x = sx(L.items[i].x), y = sy(L.items[i].y - 13), pad = 16; if (x > pad && x < W - pad && y > headroom && y < H - foot && hit(x, y) === i) return [[x, y]];
      const a = W / 2, b = midY(), go = (d: number, m: number) => max(-m, min(m, -d)), dx = go(x - a, W * 0.4), dy = go(y - b, (H - headroom - foot) * 0.4); if (hypot(dx, dy) < 14) return [[x, y]]; const path: [number, number][] = []; for (let n = 0; n <= 6; n++) path.push([a - dx / 2 + (dx * n) / 6, b - dy / 2 + (dy * n) / 6]); return path;
    },
  };
}
