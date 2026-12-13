// Trinket Heap: touch, movement and drawing. The rules answer at once; things here fly to wherever the rules put them.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix } from "../../art";
import { Sprites, things } from "./art";
import * as r from "./rules";
import { BUILD, CHEST, load, save, TOP, UPGRADE } from "./store";
import { drawPlace, places, wide } from "./town";

interface Saved { v: 1; s: r.State; log: r.State[]; helped: boolean; saves: number }
interface View { x: number; y: number; z: number; rot: number; go: { x: number; y: number; z: number; rot: number; t: number; d: number; arc: number } | null; hop: number }
interface Set3 { ids: number[]; t: number }

const { min, max, floor, sin, PI } = Math;
const JOIN = 0.16;
const outBack = (t: number, k = 1.3) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const glide = (t: number) => 1 - (1 - t) ** 3;
const clock = (sec: number) => { const t = max(0, Math.ceil(sec)); return `${floor(t / 60)}:${`${t % 60}`.padStart(2, "0")}`; };

function usable(v: any, L: r.Level): v is Saved {
  const n = L.items.length, ids = (a: any) => Array.isArray(a) && a.every((i: any) => Number.isInteger(i) && i >= 0 && i < n);
  const ok = (s: any) => s && ids(s.tray) && ids(s.gone) && s.tray.length < r.TRAY + 1 && Array.isArray(s.at) && s.at.length === n * 3 && s.at.every((x: any) => Number.isFinite(x)) && Number.isFinite(s.used) && Number.isFinite(s.extra) && new Set([...s.tray, ...s.gone]).size === s.tray.length + s.gone.length;
  return v && v.v === 1 && ok(v.s) && Array.isArray(v.log) && v.log.every(ok) && Number.isInteger(v.saves);
}

export function start(api: Api): Handle {
  const L = r.make(api.level, things.length, api.random), n = L.items.length, isNew = !usable(api.saved, L), gem = (i: number) => things[L.items[i].k][1];
  let { s, log, helped, saves }: Saved = isNew ? { v: 1, s: r.fresh(L), log: [], helped: false, saves: 0 } : structuredClone(api.saved);
  const my = load(places.length), daily = api.daily;
  // Levels cleared before stars came in count too: two stars each.
  if (!daily && api.level - 1 > my.best) { const gain = (api.level - 1 - my.best) * 2; my.stars += gain; my.earned += gain; my.chests = Math.floor(my.earned / CHEST); my.best = api.level - 1; save(my); }
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const back = document.createElement("canvas"), b = back.getContext("2d")!;

  let d = 1, U = 300, fx = 0, fy = 0, band = 60, slot = 50, tray = { x: 0, y: 0, w: 0, h: 0 }, art = new Sprites(64), small = new Sprites(48);
  let panel = false, newest = -1, frozen = 0, frame = 0, last = 0, time = 0, over = false, dead = false, hint = -1, chain = 0, merged = -9, flash = 0, flights = 0, dealt = !isNew || api.look.calm, rise = -1, warned = 0, order: number[] = [];
  let line = [...s.tray], sets: Set3[] = [];
  const view: View[] = L.items.map(() => ({ x: 0, y: 0, z: 40, rot: 0, go: null, hop: 0 }));

  // ---- layout ---------------------------------------------------------------------------------

  function layout(first = false) {
    const W = api.width, H = api.height; d = min(devicePixelRatio || 1, 2.5); canvas.width = back.width = W * d; canvas.height = back.height = H * d;
    band = Math.round(max(44, min(96, H * 0.11)));
    slot = min((min(W, 560) - 22) / 7, 62); tray = { w: slot * 7 + 10, h: slot + 10, x: 0, y: 0 }; tray.x = (W - tray.w) / 2; tray.y = H - tray.h - 8;
    const top = band + 8, room = tray.y - 10 - top; U = min(W - 16, room / r.FIELD_H); fx = (W - U) / 2; fy = top + (room - U * r.FIELD_H) / 2;
    const R = max(...L.items.map((t) => t.r)); art = new Sprites(Math.ceil(((R * U * 2) / 0.94) * d)); small = new Sprites(Math.ceil(slot * d));
    paintBack();
    view.forEach((v, i) => { const t = home(i); if (!t) return; if (first || v.go) { v.go = null; [v.x, v.y, v.z] = t; v.rot = rotOf(i); } else send(i, 0.2, 0); });
    wake();
  }
  const rotOf = (i: number) => (r.onHeap(s, i) ? L.items[i].a : 0);
  const sizeOf = (i: number) => ((L.items[i].r * U * 2) / 0.94);
  function slotAt(j: number): [number, number, number] { const gap = line.length > 7 ? (slot * 6) / (line.length - 1) : slot; return [tray.x + 5 + slot / 2 + j * gap, tray.y + 5 + slot / 2, slot - 2]; }
  /** Middle and size where an item belongs now. Null once it has gone. */
  function home(i: number): [number, number, number] | null {
    const j = line.indexOf(i); if (j >= 0) return slotAt(j);
    if (s.gone.includes(i)) return null;
    return [fx + s.at[i * 3] * U, fy + s.at[i * 3 + 1] * U, sizeOf(i)];
  }
  function send(i: number, dur = 0.16, arc = 0, wait = 0) { const v = view[i], t = home(i); if (!t) return; if (!v.go && Math.abs(v.x - t[0]) + Math.abs(v.y - t[1]) + Math.abs(v.z - t[2]) < 0.5) return; v.go = { x: v.x, y: v.y, z: v.z, rot: v.rot, t: -wait, d: api.look.calm ? 0.09 : dur, arc }; }
  const tidy = () => line.forEach((i) => { if (!sets.some((q) => q.t > 0 && q.ids.includes(i))) send(i); });
  const sortHeap = () => { order = r.heap(L, s).sort((a, b) => s.at[a * 3 + 2] - s.at[b * 3 + 2]); };

  // ---- drawing --------------------------------------------------------------------------------

  /** Sky, town and the table the heap lies on: drawn once per layout. */
  function paintBack() {
    const S = api.look.scheme, W = api.width, H = api.height; b.setTransform(d, 0, 0, d, 0, 0); b.clearRect(0, 0, W, H);
    const sky = b.createLinearGradient(0, 0, 0, band); sky.addColorStop(0, S.light ? "#BFE3F2" : "#2B4A66"); sky.addColorStop(1, S.light ? "#EAF6F2" : "#41677A"); b.fillStyle = sky; b.fillRect(0, 0, W, band);
    b.fillStyle = S.light ? "#8CC084" : "#3E6B4A"; b.fillRect(0, band - 7, W, 7);
    town(b, 1);
    // The table: a soft round tray with a rim.
    const x = fx - 6, y = fy - 6, w = U + 12, h = U * r.FIELD_H + 12, g = b.createRadialGradient(x + w / 2, y + h * 0.42, 10, x + w / 2, y + h / 2, max(w, h) * 0.7);
    g.addColorStop(0, S.light ? "#F7EEDD" : "#3A4F57"); g.addColorStop(1, S.light ? "#E3D2B4" : "#25343B");
    b.fillStyle = g; b.beginPath(); b.roundRect(x, y, w, h, 26); b.fill(); b.strokeStyle = S.light ? "#C9B48E" : "#4D6670"; b.lineWidth = 3; b.stroke();
    b.fillStyle = S.light ? "#B8A584" : S.panel; b.strokeStyle = S.light ? "#8F7F62" : S.line; b.lineWidth = 2.5; b.beginPath(); b.roundRect(tray.x, tray.y, tray.w, tray.h, 14); b.fill(); b.stroke();
    for (let j = 0; j < 7; j++) { b.fillStyle = S.light ? "rgba(0,0,0,.12)" : "rgba(0,0,0,.25)"; b.beginPath(); b.roundRect(tray.x + 6 + j * slot, tray.y + 6, slot - 2, slot - 2, 10); b.fill(); }
  }
  /** The town along the top, newest on the right; bigger levels stand taller. `up` lifts the newest from the ground. */
  function town(g: CanvasRenderingContext2D, up: number) {
    const W = api.width, h0 = band * 0.72, gap = h0 * 0.1, ground = band - 6, list: [number, number, number][] = [], built = my.town; let x = W - 104;
    for (let j = built.length - 1; j >= 0; j--) { const [p, lvl] = built[j], h = h0 * (0.62 + lvl * 0.14), w = wide(p) * h; if (x - w < 92 && list.length) break; list.push([j, x - w / 2, h]); x -= w + gap; }
    g.save(); g.beginPath(); g.rect(0, 0, W, ground); g.clip();
    for (const [j, at, h] of list) { const k = j === newest ? up : 1; drawPlace(g, built[j][0], at, ground + (1 - glide(k)) * h, h); }
    g.restore();
    if (!built.length && !daily) { g.fillStyle = api.look.scheme.light ? "rgba(30,50,60,.6)" : "rgba(255,255,255,.65)"; g.font = "600 12px Figtree"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(my.stars ? "Tap here to build your town" : "Clear levels for stars to build a town", W / 2 - 6, band / 2 - 3); }
  }
  /** Stars to spend: a badge on the sky. */
  function badge() {
    if (daily) return; const W = api.width, bw = 92, bx = W - bw - 8, by = 6, pulse = my.stars && !api.look.calm ? sin(time * 4) * 0.06 : 0;
    c.save(); c.translate(bx + bw / 2, by + 14); c.scale(1 + pulse, 1 + pulse); c.fillStyle = my.stars ? "#F2B33A" : "rgba(20,30,40,.6)"; c.beginPath(); c.roundRect(-bw / 2, -14, bw, 28, 14); c.fill();
    c.fillStyle = my.stars ? "#3A2A08" : "#fff"; c.font = "800 13px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`★ ${my.stars}  Build`, 0, 1); c.restore();
  }
  function panelBoxes() {
    const W = api.width, H = api.height, w = min(W - 20, 420), x = (W - w) / 2, rows = 10, rowH = 36, h = 80 + rows * rowH, y = max(8, (H - h) / 2), colW = (w - 24) / 3;
    return { card: { x, y, w, h }, close: { x: x + w - 44, y: y + 8, w: 36, h: 36 }, items: places.map(([name], k) => ({ k, name, x: x + 12 + (k % 3) * colW, y: y + 66 + floor(k / 3) * rowH, w: colW - 6, h: rowH - 6 })) };
  }
  const levelOf = (k: number) => my.town.find((t) => t[0] === k)?.[1] ?? 0;
  const costOf = (k: number) => (levelOf(k) ? UPGRADE : BUILD);
  function drawPanel() {
    const S = api.look.scheme, q = panelBoxes();
    c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(0, 0, api.width, api.height);
    c.fillStyle = S.panel; c.strokeStyle = S.line; c.lineWidth = 2; c.beginPath(); c.roundRect(q.card.x, q.card.y, q.card.w, q.card.h, 18); c.fill(); c.stroke();
    c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "800 20px Figtree"; c.fillText("Your town", q.card.x + 16, q.card.y + 24);
    c.fillStyle = "#F2B33A"; c.font = "800 14px Figtree"; c.fillText(`★ ${my.stars} to spend · build ★${BUILD}, upgrade ★${UPGRADE}`, q.card.x + 16, q.card.y + 46);
    c.fillStyle = S.soft; c.font = "800 22px Figtree"; c.textAlign = "center"; c.fillText("×", q.close.x + 18, q.close.y + 18);
    for (const it of q.items) {
      const lvl = levelOf(it.k), top = lvl >= TOP, can = !top && my.stars >= costOf(it.k);
      c.fillStyle = top ? "rgba(79,195,106,.18)" : can ? "rgba(242,179,58,.22)" : S.light ? "rgba(0,0,0,.05)" : "rgba(255,255,255,.05)"; c.beginPath(); c.roundRect(it.x, it.y, it.w, it.h, 8); c.fill();
      c.fillStyle = top ? "#4FC36A" : can ? S.text : S.soft; c.font = "700 11px Figtree"; c.textAlign = "left"; c.fillText(it.name, it.x + 6, it.y + it.h / 2 - 5);
      c.font = "600 10px Figtree"; c.fillStyle = top ? "#4FC36A" : "#F2B33A"; c.fillText(top ? "Finished ✓" : lvl ? `Level ${lvl} · up ★${UPGRADE}` : `Build ★${BUILD}`, it.x + 6, it.y + it.h / 2 + 8);
    }
  }
  function buildPlace(k: number) {
    const lvl = levelOf(k), cost = costOf(k); if (lvl >= TOP || my.stars < cost) { api.sound("blocked", 0.5); return; }
    my.stars -= cost; if (lvl) my.town = my.town.map((t) => (t[0] === k ? [k, lvl + 1] : t)); else my.town.push([k, 1]);
    // What changed moves to the right end, where it can be seen rising.
    const at = my.town.findIndex((t) => t[0] === k), [t] = my.town.splice(at, 1); my.town.push(t); newest = my.town.length - 1; rise = 0; panel = false;
    save(my); paintBack(); api.tone("sparkle", 1, 0.8); api.chime(8); api.buzz(20); api.say(lvl ? `${places[k][0]}: level ${lvl + 1}` : `Built: ${places[k][0]}`, api.width / 2, band + 26, 4); wake();
  }

  function drawItem(i: number, scale = 1, sprites = art) {
    const v = view[i], k = v.hop > 0 ? sin(v.hop * PI) : 0, z = v.z * scale * (1 + k * 0.12);
    c.save(); c.translate(v.x, v.y - k * v.z * 0.1); if (v.rot) c.rotate(v.rot); c.drawImage(sprites.get(L.items[i].k), -z / 2, -z / 2, z, z); c.restore();
    if (hint === i) { c.strokeStyle = "#FFB43A"; c.lineWidth = 4 + (api.look.calm ? 0 : sin(time * 7) * 1.5); c.beginPath(); c.arc(v.x, v.y, z * 0.5, 0, PI * 2); c.stroke(); }
  }
  function draw() {
    const W = api.width; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(back, 0, 0);
    c.setTransform(d, 0, 0, d, 0, 0);
    if (rise >= 0) { const S = api.look.scheme, sky = c.createLinearGradient(0, 0, 0, band); sky.addColorStop(0, S.light ? "#BFE3F2" : "#2B4A66"); sky.addColorStop(1, S.light ? "#EAF6F2" : "#41677A"); c.fillStyle = sky; c.fillRect(0, 0, W, band - 7); town(c, min(1, rise)); }
    badge();
    // Time running low: the tray and clock glow.
    const left = L.time + s.extra - s.used, heat = s.tray.length >= 6 ? 1 : s.tray.length === 5 ? 0.5 : 0, hurry = !over && dealt && left < 15 ? 0.5 + 0.5 * sin(time * 8) : 0;
    if (heat || flash > 0) { c.strokeStyle = flash > 0 ? "#FFE08A" : "#F0705A"; c.globalAlpha = flash > 0 ? flash : heat; c.lineWidth = 4; c.beginPath(); c.roundRect(tray.x, tray.y, tray.w, tray.h, 14); c.stroke(); c.globalAlpha = 1; }
    // The clock sits on the sky.
    const cw = 74, cx = 10, cy = band - 6 - 32;
    c.fillStyle = frozen > 0 ? "#3E8FD8" : hurry ? mix("#1E2430", "#E0384E", hurry) : "rgba(20,30,40,.72)"; c.beginPath(); c.roundRect(cx, cy, cw, 26, 13); c.fill();
    c.fillStyle = "#fff"; c.font = "700 15px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${frozen > 0 ? "❄" : "⏱"} ${clock(left)}`, cx + cw / 2, cy + 14);
    // The heap, lowest first, each with a soft shadow below.
    const flying: number[] = [], inLine = new Set(line), sh = art.shadow();
    for (const i of order) { if (inLine.has(i)) continue; const v = view[i]; if (v.go?.arc) { flying.push(i); continue; } c.globalAlpha = 0.38; c.drawImage(sh, v.x - v.z * 0.5 + v.z * 0.05, v.y - v.z * 0.44 + v.z * 0.1, v.z * 1.02, v.z * 1.02); c.globalAlpha = 1; drawItem(i); }
    for (const i of line) { const v = view[i], q = sets.find((x) => x.ids.includes(i)); if (v.go?.arc) { flying.push(i); continue; } if (q && q.t > 0) continue; drawItem(i, 1, v.z < slot * 1.2 ? small : art); }
    for (const q of sets) {
      if (q.t <= 0) continue; const e = min(1, q.t / JOIN), a = view[q.ids[1]], k = e * e;
      for (const i of [q.ids[0], q.ids[2], q.ids[1]]) { const v = view[i], x = v.x, y = v.y; v.x += (a.x - x) * k; v.y += (a.y - y) * k - sin(e * PI * 0.5) * v.z * 0.25; drawItem(i, 1 + e * 0.2, small); v.x = x; v.y = y; }
    }
    for (const i of flying) { const v = view[i]; c.globalAlpha = 0.25; c.drawImage(sh, v.x - v.z * 0.4, v.y + v.z * 0.1, v.z * 0.8, v.z * 0.8); c.globalAlpha = 1; drawItem(i); }
    if (frozen > 0) { c.strokeStyle = `rgba(140,200,255,${0.5 + 0.2 * sin(time * 3)})`; c.lineWidth = 6; c.beginPath(); c.roundRect(fx - 6, fy - 6, U + 12, U * r.FIELD_H + 12, 26); c.stroke(); }
    if (panel) drawPanel();
  }

  // ---- time -----------------------------------------------------------------------------------

  const busy = () => sets.length > 0 || view.some((v) => v.go);
  function wake() { if (!frame && !dead) { last = performance.now(); frame = requestAnimationFrame(step); } }
  const moving = () => busy() || flash > 0 || (rise >= 0 && rise < 1.2) || panel || (hint >= 0 && !api.look.calm) || view.some((v) => v.hop > 0);

  function step(now: number) {
    const dt = min(0.04, max(0, now - last) / 1000); last = now; frame = 0;
    if (api.paused) { frame = window.setTimeout(() => { frame = 0; wake(); }, 250) as unknown as number; return; }
    time += dt; flash = max(0, flash - dt * 2.5);
    view.forEach((v, i) => {
      v.hop = max(0, v.hop - dt * 4.5);
      const g = v.go; if (!g) return; g.t += dt; if (g.t < 0) return; const t = home(i) ?? [v.x, v.y, v.z], q = min(1, g.t / g.d), e = g.arc ? glide(q) : outBack(q, 0.8), up = sin(q * PI), to = rotOf(i);
      v.x = g.x + (t[0] - g.x) * e; v.y = g.y + (t[1] - g.y) * e - up * g.arc * 0.5; v.z = (g.z + (t[2] - g.z) * e) * (1 + (g.arc ? up * 0.18 : 0)); v.rot = g.rot + (to - g.rot) * e;
      if (q >= 1) { const flew = g.arc; v.go = null; [v.x, v.y, v.z] = t; v.rot = to; if (flew) landed(i); }
    });
    for (const q of sets) if (q.t > 0 || q.ids.every((i) => !view[i].go)) { q.t += dt; if (q.t >= JOIN) merge(q); }
    sets = sets.filter((q) => q.t < JOIN);
    if (rise >= 0) { rise += dt / 0.9; if (rise >= 1.2) { rise = -1; paintBack(); } }
    if (!dealt && !view.some((v) => v.go)) dealt = true;
    if (!busy()) still();
    draw(); if (moving() && !frame) frame = requestAnimationFrame(step);
  }
  /** The clock: counts while the game is on screen and the heap has landed. */
  const ticker = window.setInterval(() => {
    if (dead || api.paused || over || !dealt || panel) return;
    if (frozen > 0) { frozen -= 0.25; if (frozen <= 0) { api.tone("pop", 0.8, 0.5); bar(); } wake(); return; }
    s.used += 0.25; const left = L.time + s.extra - s.used;
    if (left <= 10 && left > 0 && Math.abs(left - Math.round(left)) < 0.01) { api.tone("click", left <= 5 ? 1.5 : 1.2, 0.35); if (left === 10 && warned < 1) { warned = 1; api.say("10 seconds!", api.width / 2, band + 30, 2); } }
    bar();
    if (r.timeUp(L, s) && !busy()) still(); else wake();
  }, 250);

  /** A pair gives a little hop: one more and they go. */
  function landed(i: number) { if (!line.includes(i)) return; const same = line.filter((t) => L.items[t].k === L.items[i].k); if (same.length === 2) same.forEach((t) => (view[t].hop = 1)); else view[i].hop = 0.6; api.sound("deselect", same.length === 2 ? 0.7 : 0.35); }
  function merge(q: Set3) {
    const v = view[q.ids[1]], g = gem(q.ids[0]); chain = time - merged < 2.4 ? chain + 1 : 1; merged = time; flash = 1;
    line = line.filter((i) => !q.ids.includes(i)); api.burst(v.x, v.y, g, min(2.2, 0.8 + chain * 0.22)); api.chime(min(12, 1 + chain * 2)); api.buzz(min(20, 11 + chain * 2)); api.reward(g, chain > 2 ? 2 : 1, v.x, v.y);
    const praise = ["", "", "", "Quick!", "", "Super", "", "Lightning"][chain]; if (chain > 1) api.say(praise ? `${praise} ×${chain}` : `×${chain}`, max(70, min(api.width - 70, v.x)), v.y - slot, g); if (chain === 5) api.sound("surge", 0.5);
    tidy();
  }
  function still() {
    if (over) return;
    if (r.won(L, s)) {
      over = true; api.sound("surge", 0.7); keep();
      if (!daily && api.level > my.best) {
        // Stars for a new level: three when quick, two when steady, one otherwise. A chest for every ten.
        const got = s.used <= L.time * 0.5 ? 3 : s.used <= L.time * 0.75 ? 2 : 1; my.best = api.level; my.stars += got; my.earned += got;
        window.setTimeout(() => { if (!dead) api.say(`★ +${got} star${got > 1 ? "s" : ""}: build your town!`, api.width / 2, band + 26, 4); }, 300);
        if (floor(my.earned / CHEST) > my.chests) { my.chests = floor(my.earned / CHEST); my.freeze++; window.setTimeout(() => { if (dead) return; api.say("Star chest: +1 Freeze and gems", api.width / 2, fy + U * 0.5, 7); api.reward(4, 6, api.width / 2, fy + U * 0.5); }, 900); }
        save(my);
      }
      for (let k = 0; k < (api.look.calm ? 1 : 6); k++) window.setTimeout(() => { if (dead) return; api.chime(5 + k); api.burst(tray.x + 5 + slot * (k + 1), tray.y + slot / 2, (k * 3) % 8, 1); }, k * 80);
      const used = s.used;
      window.setTimeout(() => { if (!dead) api.end({ won: true, perfect: !helped && !saves && used <= L.time * 0.75, figures: [["Time", clock(used)], ["Trios", `${n / 3}`]] }); }, 1300);
    } else if (r.full(s)) {
      over = true; api.sound("blocked"); s.tray.forEach((i) => (view[i].hop = 0.8));
      window.setTimeout(() => { if (!dead) api.end({ won: false, title: "The tray is full", text: `${n - s.gone.length} things to go.`, more: { label: "Put three back", act: () => { over = false; putBack(); } } }); }, 650);
    } else if (r.timeUp(L, s)) {
      over = true; api.sound("blocked"); keep();
      window.setTimeout(() => { if (!dead) api.end({ won: false, title: "Time's up", text: `${n - s.gone.length} things to go.`, more: { label: "30 more seconds", act: () => { over = false; s.extra += 30; helped = true; keep(); bar(); wake(); } } }); }, 400);
    }
  }

  // ---- moves ----------------------------------------------------------------------------------

  const keep = () => api.save(structuredClone({ v: 1, s, log, helped, saves }));
  /** Moves one thing in the rules and starts it flying. */
  function lift(i: number, wait = 0) {
    const was = s.at.slice(i * 3, i * 3 + 3), [next, set] = r.take(L, s, i), k = L.items[i].k; s = next;
    // What lay on it slides into the gap.
    { const [t, moved] = r.sink(L, s, i, was[0], was[1], was[2]); s = t; for (const j of moved) send(j, 0.28, 0, 0.08); }
    const gone = new Set(sets.flatMap((q) => q.ids)); let at = line.length; line.forEach((t, j) => { if (L.items[t].k === k && !gone.has(t)) at = j + 1; }); line.splice(at, 0, i);
    if (set.length) sets.push({ ids: line.filter((t) => set.includes(t)), t: 0 });
    tidy(); const v = view[i]; v.go = { x: v.x, y: v.y, z: v.z, rot: v.rot, t: -wait, d: api.look.calm ? 0.1 : 0.3, arc: slot * (0.9 + 0.2 * (flights++ % 3)) };
  }
  function tap(i: number) { log = [...log, s].slice(-10); hint = -1; lift(i); sortHeap(); api.sound("select", 0.9); api.buzz(7); keep(); bar(); wake(); }
  function putBack() { let out: number[]; [s, out] = r.rescue(L, s, saves * 7919 + api.level); line = line.filter((i) => !out.includes(i)); saves++; log = []; sortHeap(); out.forEach((i, j) => send(i, 0.4, slot * 1.5, j * 0.06)); api.sound("deal", 0.9); api.buzz(14); keep(); bar(); wake(); }
  function power() {
    api.power({ icon: "star", label: "Magnet", need: 15, act: (spend) => {
      if (over || r.won(L, s) || sets.some((q) => q.t > 0)) return; const list = r.magnet(L, s); if (!list.length || s.tray.length + list.length > r.TRAY + 2) return;
      spend(); log = [...log, s].slice(-10); hint = -1; list.forEach((i, j) => lift(i, j * 0.09)); sortHeap(); keep(); bar(); wake();
    } });
  }
  function bar() {
    const left = n - s.gone.length; api.status(left ? `${left} left · ${clock(L.time + s.extra - s.used)}` : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length, act: () => { if (over || !log.length) return; const was = s; s = { ...log.at(-1)!, used: was.used, extra: was.extra }; log = log.slice(0, -1); helped = true; hint = -1; sets = []; line = [...s.tray]; sortHeap(); view.forEach((_, i) => { if (home(i)) send(i, 0.24, 0); }); api.sound("undo"); keep(); bar(); wake(); } },
      { icon: "shuffle", label: "Stir", act: () => { if (over || sets.length) return; log = [...log, s].slice(-10); s = r.stir(L, s, api.level * 131 + log.length * 17 + floor(s.used)); helped = true; hint = -1; sortHeap(); order.forEach((i, j) => send(i, 0.45, U * 0.15, j * 0.004)); api.sound("shuffle"); keep(); bar(); wake(); } },
      { icon: "bolt", label: `Freeze ${my.freeze}`, off: !my.freeze || frozen > 0 || over, act: () => { if (over || frozen > 0 || !my.freeze || !dealt) return; my.freeze--; save(my); frozen = 10; helped = true; api.tone("sparkle", 0.7, 0.7); api.say("Clock frozen for 10 seconds", api.width / 2, band + 26, 6); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: () => { if (over) return; const i = r.best(L, s); if (i === null) return; hint = i; api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }

  // ---- touch ----------------------------------------------------------------------------------

  function down(e: PointerEvent) {
    const q = canvas.getBoundingClientRect(), px = e.clientX - q.x, py = e.clientY - q.y;
    const inside = (b: { x: number; y: number; w: number; h: number }) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
    if (panel) { const p = panelBoxes(); if (inside(p.close) || !inside(p.card)) { panel = false; wake(); return; } for (const it of p.items) if (inside(it)) buildPlace(it.k); return; }
    if (py < band && !daily && !busy()) { panel = true; api.sound("select", 0.6); wake(); return; }
    if (over || !dealt) return;
    const x = (px - fx) / U, y = (py - fy) / U;
    const i = r.top(L, s, x, y, 0.01); if (i < 0 || r.full(s)) return;
    tap(i);
  }
  canvas.addEventListener("pointerdown", down);

  sortHeap(); layout(true); bar(); power();
  // The heap tumbles in from above, bottom first.
  if (isNew && !api.look.calm) order.forEach((i, j) => { const v = view[i]; v.go = { x: v.x + (api.random() - 0.5) * 40, y: v.y - api.height * 0.8, z: v.z * 1.3, rot: v.rot + 2, t: -j * min(0.012, 0.9 / n), d: 0.42, arc: 0 }; v.y = v.go.y; });

  return {
    destroy() { dead = true; cancelAnimationFrame(frame); clearTimeout(frame); clearInterval(ticker); canvas.remove(); },
    resize: () => layout(), relook: () => { paintBack(); wake(); },
    demo(): Gesture | null {
      if (panel) { const p = panelBoxes().close; return [[p.x + p.w / 2, p.y + p.h / 2]]; }
      if (over || !dealt || r.won(L, s) || r.full(s) || sets.some((q) => q.t > 0)) return null;
      const i = r.best(L, s); if (i === null) return null; const p = r.reach(L, s, i); if (!p) return null;
      return [[fx + p[0] * U, fy + p[1] * U]];
    },
  };
}
