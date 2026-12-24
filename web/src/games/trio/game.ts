// Tile Trio: touch, movement and drawing. The rules answer at once; tiles here fly to wherever the rules have put them.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix } from "../../art";
import { DEEP, drawFace, faces, Sprites } from "./art";
import * as r from "./rules";

interface Saved { s: r.State; log: r.State[]; undone: boolean; saves: number }
type At = [x: number, y: number, size: number];
interface View { x: number; y: number; z: number; go: { x: number; y: number; z: number; t: number; d: number; arc: number } | null; shade: number; no: number; hop: number }
/** Three alike on their way out: they wait for the last to land, then run together. */
interface Set3 { ids: number[]; t: number }

const { min, max, floor, sin, cos, PI } = Math;
const JOIN = 0.17;
const outBack = (t: number, k = 1.3) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const glide = (t: number) => 1 - (1 - t) ** 3;

function usable(v: any, L: r.Level): v is Saved {
  const ok = (s: any) => {
    if (!s || ![s.tray, s.shelf, s.gone].every((a) => Array.isArray(a) && a.every((i: any) => Number.isInteger(i) && i >= 0 && i < L.tiles.length))) return false;
    const all = [...s.tray, ...s.shelf, ...s.gone], n = new Map<number, number>(), t = new Map<number, number>(); s.gone.forEach((i: number) => n.set(L.tiles[i].k, (n.get(L.tiles[i].k) ?? 0) + 1)); s.tray.forEach((i: number) => t.set(L.tiles[i].k, (t.get(L.tiles[i].k) ?? 0) + 1));
    return new Set(all).size === all.length && s.tray.length <= r.TRAY && [...n.values()].every((x) => x % 3 === 0) && [...t.values()].every((x) => x < 3);
  };
  return v && ok(v.s) && Array.isArray(v.log) && v.log.every(ok) && Number.isInteger(v.saves);
}

export function start(api: Api): Handle {
  const L = r.make(api.level, faces.length, api.random), n = L.tiles.length, isNew = !usable(api.saved, L), gem = (i: number) => faces[L.tiles[i].k][1];
  let { s, log, undone, saves }: Saved = isNew ? { s: r.fresh(), log: [], undone: false, saves: 0 } : structuredClone(api.saved);
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  const xs = L.tiles.map((t) => t.x), ys = L.tiles.map((t) => t.y), x0 = min(...xs), y0 = min(...ys), wide = (max(...xs) - x0) / 2 + 1, tall = (max(...ys) - y0) / 2 + 1;
  const order = L.tiles.map((_, i) => i).sort((a, b) => +L.tiles[a].pile - +L.tiles[b].pile || L.tiles[a].z - L.tiles[b].z || L.tiles[a].y - L.tiles[b].y || L.tiles[a].x - L.tiles[b].x);
  let d = 1, side = false, u = 40, ox = 0, oy = 0, slot = 50, tray = { x: 0, y: 0, w: 0, h: 0 }, shelfAt = [0, 0], art = new Sprites(40);
  let frame = 0, last = 0, time = 0, over = false, dead = false, card = 0, hint: number[] = [], chain = 0, merged = -9, finale = -1, flash = 0, flights = 0;
  let line = [...s.tray], sets: Set3[] = [], open = new Set<number>();
  const view: View[] = L.tiles.map(() => ({ x: 0, y: 0, z: 40, go: null, shade: 0, no: 0, hop: 0 }));

  // ---- layout ---------------------------------------------------------------------------------

  function layout(first = false) {
    const W = api.width, H = api.height; d = min(devicePixelRatio || 1, 3); canvas.width = W * d; canvas.height = H * d; side = W > H * 1.1;
    const shelf = s.shelf.length > 0, bw = side ? tall : wide, bh = side ? wide : tall, lift = 0.28;
    if (side) {
      slot = min((H - 14) / 7, 70); const tw = slot + 14, sw = shelf ? slot + 8 : 0, room = W - tw - sw - 24; u = floor(min(room / bw, (H - 8) / (bh + lift), 74));
      const all = u * bw + 18 + sw + tw, l = (W - all) / 2; ox = l; oy = (H - u * (bh + DEEP)) / 2 + u * 0.1; tray = { x: l + all - tw, y: (H - slot * 7 - 10) / 2, w: tw, h: slot * 7 + 10 }; shelfAt = [tray.x - sw, tray.y + 5];
    } else {
      slot = min((W - 14) / 7, 62); const th = slot * 1.14 + 10, sh = shelf ? slot * 1.12 + 8 : 0, room = H - th - sh - 14; u = floor(min((W - 6) / bw, room / (bh + lift), 84));
      const used = u * (bh + lift) + 14 + sh + th, y = max(2, (H - used) / 2); ox = (W - u * bw) / 2; oy = y + u * 0.18; tray = { x: (W - slot * 7 - 10) / 2, y: min(H - th - 2, y + u * (bh + lift) + 12 + sh), w: slot * 7 + 10, h: th }; shelfAt = [tray.x + 5, tray.y - sh];
    }
    art = new Sprites(Math.round(max(u, slot) * d));
    view.forEach((v, i) => { const t = home(i); if (!t) return; if (first || v.go) { v.go = null; [v.x, v.y, v.z] = t; } else send(i, 0.2, 0); });
    wake();
  }
  function slotAt(j: number): At { const z = slot - 4, gap = line.length > 7 ? (slot * 7 - z) / (line.length - 1) : slot; return side ? [tray.x + 7 + 2, tray.y + 5 + 2 + j * gap, z] : [tray.x + 5 + 2 + j * gap, tray.y + 5, z]; }
  /** Where a tile belongs now. Null once it has gone. */
  function home(i: number): At | null {
    const j = line.indexOf(i); if (j >= 0) return slotAt(j);
    const k = s.shelf.indexOf(i); if (k >= 0) { const z = slot - 4, gap = min(slot, (slot * 7 - z) / max(1, s.shelf.length - 1)); return side ? [shelfAt[0], shelfAt[1] + k * gap, z] : [shelfAt[0] + k * gap, shelfAt[1], z]; }
    if (s.gone.includes(i)) return null;
    const t = L.tiles[i], a = (t.x - x0) / 2, b = (t.y - y0) / 2, up = t.pile ? 0 : t.z * u * 0.045; return side ? [ox + b * u, oy + a * u - up, u - 1] : [ox + a * u, oy + b * u - up, u - 1];
  }
  function send(i: number, dur = 0.16, arc = 0) { const v = view[i], t = home(i); if (!t) return; if (v.go ? false : Math.abs(v.x - t[0]) + Math.abs(v.y - t[1]) + Math.abs(v.z - t[2]) < 0.5) return; const left = v.go && v.go.arc && !arc ? v.go : null; v.go = { x: v.x, y: v.y, z: v.z, t: 0, d: api.look.calm ? 0.09 : left ? max(0.08, left.d - left.t) : dur, arc: left ? left.arc * 0.5 : arc }; }
  const tidy = () => [...line, ...s.shelf].forEach((i) => { if (!sets.some((q) => q.t > 0 && q.ids.includes(i))) send(i); });

  // ---- drawing --------------------------------------------------------------------------------

  function drawTile(i: number, z = 1) {
    const v = view[i], k = v.hop > 0 ? sin(v.hop * PI) : 0, w = v.z * z * (1 + k * 0.1), e = v.no > 0 ? sin(v.no * 24) * v.no * v.z * 0.07 : 0, x = v.x + v.z / 2 - w / 2 + e, y = v.y + v.z / 2 - w / 2 - k * v.z * 0.12;
    c.drawImage(art.tile(L.tiles[i].k), x, y, w, w * (1 + DEEP));
    if (v.shade > 0.01) { c.globalAlpha = v.shade * 0.43; c.drawImage(art.shade(), x, y, w, w * (1 + DEEP)); c.globalAlpha = 1; }
    if (hint.includes(i)) { c.strokeStyle = "#E8902A"; c.lineWidth = 4 + (api.look.calm ? 0 : sin(time * 7) * 1.5); c.beginPath(); c.roundRect(x + 1, y + 1, w - 2, w - 2, w * 0.17); c.stroke(); }
  }
  const shadow = (x: number, y: number, w: number, a: number) => { c.globalAlpha = a; c.drawImage(art.shade(), x, y, w, w * (1 + DEEP)); c.globalAlpha = 1; };

  function button() { const w = min(290, api.width - 50), x = side ? ox + (u * tall) / 2 : api.width / 2, y = oy + (u * (side ? wide : tall)) / 2; return { x: max(12, x - w / 2), y: y + 2, w, h: 54 }; }
  function drawCard() {
    const S = api.look.scheme, b = button(), q = outBack(card, 1), x = b.x + b.w / 2;
    c.save(); c.globalAlpha = card; c.translate(x, b.y); c.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q); c.translate(-x, -b.y);
    c.fillStyle = S.panel; c.strokeStyle = S.line; c.lineWidth = 2; c.beginPath(); c.roundRect(b.x - 10, b.y - 66, b.w + 20, 134, 20); c.fill(); c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "700 24px Figtree"; c.fillText("The tray is full", x, b.y - 34);
    c.fillStyle = S.accent; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.fill(); c.fillStyle = S.onAccent; c.font = "700 20px Figtree"; c.fillText(`Put three back (${api.chances} left)`, x, b.y + b.h / 2 + 1); c.restore();
  }

  function draw() {
    const S = api.look.scheme, W = api.width, H = api.height, t = tray; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    // The tray warms up as it fills.
    const heat = s.tray.length >= 6 ? 1 : s.tray.length === 5 ? 0.5 : 0;
    c.fillStyle = S.light ? "#AAB4AE" : S.panel; c.strokeStyle = flash > 0 ? mix(S.line, "#FFE08A", flash) : heat ? mix(S.line, "#F0705A", heat) : S.light ? "#8F9B95" : S.line; c.lineWidth = heat || flash ? 4 : 2.5; c.beginPath(); c.roundRect(t.x, t.y, t.w, t.h, 16); c.fill(); c.stroke();
    for (let j = 0; j < 7; j++) { const z = slot - 4, x = side ? t.x + 9 : t.x + 7 + j * slot, y = side ? t.y + 7 + j * slot : t.y + 5; c.fillStyle = S.light ? "rgba(0,0,0,.1)" : "rgba(0,0,0,.22)"; c.beginPath(); c.roundRect(x, y + (side ? 0 : 1), z, z * (side ? 1 : 1 + DEEP), z * 0.17); c.fill(); }
    const board = new Set([...line, ...s.gone, ...s.shelf]), flying: number[] = [];
    for (const i of order) { if (board.has(i)) continue; const v = view[i]; if (v.go && v.go.arc) { flying.push(i); continue; } shadow(v.x + u * 0.03, v.y + u * 0.09, v.z, 0.26); drawTile(i); }
    s.shelf.forEach((i) => (view[i].go?.arc ? flying.push(i) : (shadow(view[i].x + 2, view[i].y + 4, view[i].z, 0.22), drawTile(i))));
    for (const i of line) { const v = view[i], q = sets.find((x) => x.ids.includes(i)); if (v.go?.arc) { flying.push(i); continue; } if (q && q.t > 0) continue; drawTile(i); }
    for (const q of sets) {
      if (q.t <= 0) continue; const e = min(1, q.t / JOIN), [a, b] = [view[q.ids[1]], e * e];
      for (const i of [q.ids[0], q.ids[2], q.ids[1]]) { const v = view[i], x = v.x, y = v.y; v.x += (a.x - x) * b; v.y += (a.y - y) * b - sin(e * PI * 0.5) * v.z * 0.22; drawTile(i, 1 + e * 0.16); v.x = x; v.y = y; }
    }
    for (const i of flying) { const v = view[i]; shadow(v.x + v.z * 0.08, v.y + v.z * 0.3, v.z, 0.2); drawTile(i); }
    if (finale >= 0) parade();
    if (card > 0) drawCard();
  }
  /** Every picture of the board comes out once more to take a bow. */
  function parade() {
    const X = side ? ox + (u * tall) / 2 : api.width / 2, Y = oy + (u * (side ? wide : tall)) / 2, m = L.kinds.length, R = min(api.width, api.height) * 0.36;
    L.kinds.forEach((k, i) => { const t = max(0, min(1, (finale - (i / m) * 0.25) / 0.55)); if (t <= 0) return; const out = m > 12 && i % 2 ? 0.58 : 1, a = (i / m) * 2 * PI - PI / 2 + (1 - glide(t)) * 1.4, q = outBack(t, 1.6); c.globalAlpha = min(1, t * 3); drawFace(c, k, X + cos(a) * R * out * q, Y + sin(a) * R * out * q, min(64, (R * 5) / max(6, m) + 14) * q); });
    c.globalAlpha = 1;
  }

  // ---- time -----------------------------------------------------------------------------------

  const busy = () => sets.length > 0 || view.some((v) => v.go);
  const stuck = () => !over && r.lost(s);
  const asking = () => stuck() && api.chances > 0 && !busy();
  function wake() { if (!frame && !dead) { last = frameNow(); frame = requestAnimationFrame(step); } }
  const dark = (i: number) => (open.has(i) || s.tray.includes(i) || line.includes(i) ? 0 : 1);
  const moving = () => busy() || flash > 0 || (finale >= 0 && finale < 1) || card !== (asking() ? 1 : 0) || (hint.length > 0 && !api.look.calm) || view.some((v, i) => v.no > 0 || v.hop > 0 || Math.abs(v.shade - dark(i)) > 0.01);

  function step(now: number) {
    const dt = min(0.04, max(0, now - last) / 1000); last = now; frame = 0; time += dt; flash = max(0, flash - dt * 2.5);
    view.forEach((v, i) => {
      v.no = max(0, v.no - dt * 3.2); v.hop = max(0, v.hop - dt * 4.5); const to = dark(i); v.shade += (to - v.shade) * min(1, dt * 11); if (Math.abs(v.shade - to) < 0.011) v.shade = to;
      const g = v.go; if (!g) return; g.t += dt; if (g.t < 0) return; const t = home(i) ?? [v.x, v.y, v.z], q = min(1, g.t / g.d), e = g.arc ? glide(q) : outBack(q, 0.8), up = sin(q * PI);
      v.x = g.x + (t[0] - g.x) * e; v.y = g.y + (t[1] - g.y) * e - up * g.arc * 0.5; v.z = (g.z + (t[2] - g.z) * e) * (1 + (g.arc ? up * 0.14 : 0));
      if (q >= 1) { const flew = g.arc; v.go = null; [v.x, v.y, v.z] = t; if (flew) landed(i); }
    });
    for (const q of sets) if (q.t > 0 || q.ids.every((i) => !view[i].go)) { q.t += dt; if (q.t >= JOIN) merge(q); }
    sets = sets.filter((q) => q.t < JOIN);
    if (finale >= 0) finale += dt / 0.8;
    if (!busy()) still();
    card = asking() ? min(1, card + dt * 6) : 0;
    draw(); if (moving()) frame ||= requestAnimationFrame(step);
  }
  /** A pair gives a little hop: one more and it goes. */
  function landed(i: number) { if (!line.includes(i)) return; const same = line.filter((t) => L.tiles[t].k === L.tiles[i].k); if (same.length === 2) same.forEach((t) => (view[t].hop = 1)); else view[i].hop = 0.6; api.sound("deselect", same.length === 2 ? 0.7 : 0.35); }
  function merge(q: Set3) {
    const v = view[q.ids[1]], x = v.x + v.z / 2, y = v.y + v.z * 0.35, g = gem(q.ids[0]); chain = time - merged < 2.6 ? chain + 1 : 1; merged = time; flash = 1;
    line = line.filter((i) => !q.ids.includes(i)); api.burst(x, y, g, min(2.2, 0.8 + chain * 0.22)); sfx.trio(chain - 1); jc.gem(x, y, g, slot * 0.6, 1.2); jc.ring(x, y, slot); if (chain >= 3) { sfx.combo(); jc.shake(3 + chain); } api.chime(min(12, 1 + chain * 2)); api.buzz(min(20, 11 + chain * 2)); api.reward(g, chain > 2 ? 2 : 1, x, y);
    const praise = ["", "", "", "Lovely", "", "Splendid", "", "Magnificent"][chain]; if (chain > 1) api.say(praise ? `${praise} ×${chain}` : `×${chain}`, max(70, min(api.width - 70, x)), y - slot * 0.8, g); if (chain === 5) api.sound("surge", 0.5);
    tidy();
  }
  function still() {
    if (over) return;
    if (r.won(L, s)) {
      over = true; finale = 0; api.sound("surge", 0.7); sfx.win(); jc.confetti(api.width / 2, oy, api.width);
      for (let k = 0; k < (api.look.calm ? 1 : 7); k++) setTimeout(() => { if (dead) return; api.chime(5 + k); const [x, y, z] = slotAt(k); api.burst(x + z / 2, y + z / 2, (k * 3) % 8, 1); }, k * 80);
      setTimeout(() => { if (!dead) api.end({ won: true, perfect: !saves && !undone, figures: [["Tiles", `${n}`], ["Trios", `${n / 3}`]] }); }, 1050);
    } else if (r.lost(s) && api.chances <= 0) {
      over = true; sfx.lose(); s.tray.forEach((i) => (view[i].no = 1)); const left = n - s.gone.length;
      setTimeout(() => { if (!dead) api.end({ won: false, title: "The tray is full", text: `${left} tiles to go. Have another go.`, more: { label: "Put three back", act: () => { over = false; putBack(); } } }); }, 650);
    }
  }

  // ---- moves ----------------------------------------------------------------------------------

  const sync = () => { open = new Set(r.free(L, s)); };
  const keep = () => api.save({ s, log, undone, saves });
  /** Moves one tile in the rules and starts it flying. */
  function lift(i: number, wait = 0) {
    const [next, set] = r.take(L, s, i), k = L.tiles[i].k, shelf = s.shelf.length; s = next;
    const gone = new Set(sets.flatMap((q) => q.ids)); let at = line.length; line.forEach((t, j) => { if (L.tiles[t].k === k && !gone.has(t)) at = j + 1; }); line.splice(at, 0, i);
    if (set.length) sets.push({ ids: line.filter((t) => set.includes(t)), t: 0 });
    const v = view[i]; v.go = null; if (shelf && !s.shelf.length) layout(); else tidy(); v.go = { x: v.x, y: v.y, z: v.z, t: -wait, d: api.look.calm ? 0.1 : 0.27, arc: u * (0.5 + 0.12 * (flights++ % 3)) };
  }
  function tap(i: number) { log = [...log, s].slice(-12); hint = []; lift(i); sync(); sfx.pick(L.tiles[i].k); api.buzz(7); keep(); bar(); wake(); }
  function putBack() { let out: number[]; [s, out] = r.rescue(L, s); line = line.filter((i) => !out.includes(i)); saves++; log = []; sync(); layout(); out.forEach((i, j) => { const v = view[i]; v.go = { x: v.x, y: v.y, z: v.z, t: -j * 0.06, d: 0.3, arc: slot }; }); api.sound("deal", 0.9); api.buzz(14); keep(); bar(); wake(); }
  function power() {
    api.power({ icon: "star", label: "Magnet", need: 15, act: (spend) => {
      if (over || r.won(L, s) || sets.some((q) => q.t > 0)) return; const list = r.magnet(L, s); if (!list.length) return;
      spend(); log = [...log, s].slice(-12); hint = []; list.forEach((i, j) => { lift(i, j * 0.09); view[i].shade = 0; }); sync(); keep(); bar(); wake();
    } });
  }
  function bar() {
    const left = n - s.gone.length; api.status(left ? `${left} tiles` : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length, act: () => { if (over || !log.length) return; s = log.at(-1)!; log = log.slice(0, -1); undone = true; hint = []; sets = []; line = [...s.tray]; sync(); layout(); view.forEach((v, i) => { const t = home(i); if (t && v.go) v.go.d = 0.22; }); api.sound("undo"); keep(); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: () => { if (over || stuck()) return; const p = r.solve(L, s); hint = p ? p.slice(0, 1) : []; if (p) { api.sound("hint"); api.hinted(); } else api.say("Try undo", api.width / 2, oy + u); keep(); wake(); } },
    ]);
  }

  // ---- touch ----------------------------------------------------------------------------------

  function down(e: PointerEvent) {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    if (asking()) { const q = button(); if (x >= q.x && x <= q.x + q.w && y >= q.y - 6 && y <= q.y + q.h + 6 && api.chance()) putBack(); return; }
    if (over || stuck()) return;
    const on = (i: number, slack: number) => { const t = home(i)!; return x >= t[0] - slack && x <= t[0] + t[2] + slack && y >= t[1] - slack && y <= t[1] + t[2] * (1 + DEEP) + slack; };
    const here = s.shelf.filter((i) => on(i, 3)).at(-1); if (here !== undefined) { tap(here); return; }
    const away = new Set([...s.tray, ...s.gone, ...s.shelf]), list = order.filter((i) => !away.has(i)).reverse(), hit = list.find((i) => on(i, 0)) ?? list.find((i) => open.has(i) && on(i, 7));
    if (hit === undefined) return;
    if (open.has(hit)) { tap(hit); return; }
    view[hit].no = 1; L.over[hit].forEach((j) => { if (!away.has(j)) view[j].hop = 0.7; }); sfx.nope(); api.buzz(8); wake();
  }
  canvas.addEventListener("pointerdown", down);

  sync(); layout(true); view.forEach((v, i) => (v.shade = dark(i))); bar(); power();
  // Dealt layer by layer from above.
  if (isNew && !api.look.calm) view.forEach((v, i) => { const t = L.tiles[i]; v.go = { x: v.x, y: v.y - api.height * 0.5 - u * 2, z: v.z, t: -(t.pile ? 0.3 + t.z * 0.02 : t.z * 0.11 + (t.x + t.y) * 0.006), d: 0.34, arc: 0 }; v.y = v.go.y - api.height; });

  return {
    destroy() { dead = true; cancelAnimationFrame(frame); jc.destroy(); canvas.remove(); },
    resize: () => layout(), relook: wake,
    demo(): Gesture | null {
      if (over || r.won(L, s)) return null;
      if (stuck()) { const b = button(); return asking() ? [[b.x + b.w / 2, b.y + b.h / 2]] : null; }
      if (busy()) return null;
      const i = r.solve(L, s)?.[0] ?? [...open][0]; if (i === undefined) return null; const [x, y, z] = home(i)!, away = new Set([...s.tray, ...s.gone, ...s.shelf]);
      // A fanned tile may peek out under its neighbours: aim where nothing else lies.
      for (const [a, b] of [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5], [0.5, 0.15], [0.5, 0.85]]) { const p: [number, number] = [x + z * a, y + z * b], top = s.shelf.includes(i) ? i : order.filter((j) => !away.has(j)).reverse().find((j) => { const t = home(j)!; return p[0] >= t[0] && p[0] <= t[0] + t[2] && p[1] >= t[1] && p[1] <= t[1] + t[2] * (1 + DEEP); }); if (top === i) return [p]; }
      return [[x + z / 2, y + z / 2]];
    },
  };
}
