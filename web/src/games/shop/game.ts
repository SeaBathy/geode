// Merge Workshop: drawing and touch. The rules and the sensible player are in rules.ts, the pictures in art.ts.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { ramps } from "../../art";
import { drawCustomer, drawDust, drawGift, drawItem, drawMaker, HUE } from "./art";
import * as r from "./rules";

const { abs, floor, max, min, PI, sin } = Math;
const KEEP = 12, GREEN = "#2FA36B";
interface Saved { s: r.State; log: r.State[] }
interface Fly { v: number; x: number; y: number; to: () => [number, number]; from: number; size: number; t: number; time: number; cell: number; arc: number; land?(): void }
interface Ghost { o: r.Order; k: number; t: number; wait: number; off: number }

const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const things = (makers: number) => (v: unknown) => int(v, 0, 203) && ((v as number) === 0 || (r.isItem(v as number) && r.fam(v as number) < r.FAMILIES && r.tier(v as number) < r.TIERS) || (r.isMaker(v as number) && (v as number) < 100 + makers) || (v as number) > 200);
const fine = (s: any, makers: number): s is r.State => !!s && Array.isArray(s.cells) && s.cells.length === r.N && s.cells.every(things(makers)) && Array.isArray(s.dust) && s.dust.length === r.N && s.dust.every((d: unknown) => int(d, 0, 9))
  && Array.isArray(s.orders) && s.orders.every((o: any) => o && int(o.who, 0, 7) && Array.isArray(o.want) && o.want.length > 0 && o.want.length <= 3 && o.want.every((w: any) => w === 0 || (int(w, 1, 99) && things(0)(w))))
  && [s.filled, s.sold, s.merges, s.taps].every((n) => int(n, 0, 1e6)) && Number.isInteger(s.seed) && Array.isArray(s.best) && s.best.length === r.FAMILIES && s.best.every((b: unknown) => int(b, 0, 6));

export function start(api: Api): Handle {
  const made = r.make(api.level, api.random), day = made.day, kind = day.makers.map((m) => (m[0] === 2 || m[0] === 3 ? 0 : m[0] === 1 || m[0] === 4 ? 1 : 2));
  const old = api.saved, kept = old && fine(old.s, day.makers.length) && Array.isArray(old.log) && old.log.every((x: any) => fine(x, day.makers.length));
  let s: r.State = kept ? old.s : made.state, log: r.State[] = kept ? old.log : [];
  let over = false, frame = 0, armed = false, polish: (() => void) | null = null, hint: r.Move | null = null, picked = -1, look = 0, bye = false;
  let drag: { i: number; x: number; y: number; sx: number; sy: number; moved: boolean; held: number } | null = null;
  let chain: { at: number; t: number; n: number } | null = null, streak = 0, calmFor = 9;
  let flies: Fly[] = [], ghosts: Ghost[] = [], puffs: { x: number; y: number; t: number; n: number }[] = [], later: { t: number; f: () => void }[] = [], shown: { v: number; t: number }[] = [];
  const pulse: number[] = Array(r.N).fill(0), swept: number[] = Array(r.N).fill(0), was: number[] = Array(r.N).fill(0), joy = [0, 0, 0], slide = [0, 0, 0, 0];
  let slideWait = 0, panel = 0;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; canvas.setAttribute("aria-label", "Workshop board and customers"); api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  // ---- where things are -----------------------------------------------------------------------

  let u = 40, bx = 0, by = 0, wide = false, dpr = 1, seat = { x: 0, y: 0, w: 100, h: 100 }, strip = { x: 0, y: 0, w: 0, h: 0 };
  let sprites = new Map<string, HTMLCanvasElement>();
  function layout() {
    const W = api.width, H = api.height;
    dpr = min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; sprites = new Map(); drag = null;
    wide = W > H * 1.15;
    if (wide) {
      u = min((H - 8) / r.COLS, (W - max(170, W * 0.24)) / r.ROWS, 92);
      const side = min(300, W - u * r.ROWS - 16), all = side + 12 + u * r.ROWS, x = (W - all) / 2, tall = u * r.COLS, info = H > 480 ? 112 : 0;
      bx = x + side + 12; by = (H - tall) / 2; seat = { x, y: by, w: side, h: (tall - info - 12) / 3 };
      strip = { x, y: by + tall - info + 4, w: side, h: info - 4 };
    } else {
      const head = min(128, max(84, H * 0.2));
      let info = 52; u = min(W / r.COLS, (H - head - info - 10) / r.ROWS, 78);
      if (u < min(W / r.COLS, 50)) { info = 0; u = min(W / r.COLS, (H - head - 10) / r.ROWS); }
      const spare = max(0, H - head - info - 10 - u * r.ROWS), w = min(W, max(u * r.COLS, 330));
      const h = head + min(24, spare * 0.4); seat = { x: (W - w) / 2, y: max(0, (spare - (h - head)) / 3), w: w / 3, h };
      bx = (W - u * r.COLS) / 2; by = seat.y + h + 6; strip = { x: (W - w) / 2, y: by + u * r.ROWS + 4, w, h: info };
    }
    wake();
  }
  // Sideways, the board lies on its side.
  const at = (i: number): [number, number] => { const x = i % r.COLS, y = floor(i / r.COLS); return wide ? [bx + (y + 0.5) * u, by + (x + 0.5) * u] : [bx + (x + 0.5) * u, by + (y + 0.5) * u]; };
  const cell = (x: number, y: number) => { const a = floor((x - bx) / u), b = floor((y - by) / u), [p, q] = wide ? [b, a] : [a, b]; return p >= 0 && q >= 0 && p < r.COLS && q < r.ROWS ? q * r.COLS + p : -1; };
  const card = (k: number) => (wide ? { x: seat.x, y: seat.y + k * (seat.h + 4), w: seat.w, h: seat.h } : { x: seat.x + k * seat.w + 3, y: seat.y, w: seat.w - 6, h: seat.h });
  const seatAt = (x: number, y: number) => { for (let k = 0; k < min(r.SEATS, s.orders.length); k++) { const b = card(k); if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return k; } return -1; };
  function slot(k: number, n: number, i: number): [number, number, number] {
    const b = card(k);
    if (wide) { const face = min(b.h * 0.86, b.w * 0.36), q = min(b.h * 0.72, (b.w - face - 12) / 3); return [b.x + face + 8 + q * (i + 0.5) + ((3 - n) * q) / 2, b.y + b.h / 2, q]; }
    const q = min((b.w - 6) / max(2.1, n), b.h * 0.42, 60); return [b.x + b.w / 2 + (i - (n - 1) / 2) * q, b.y + b.h - q / 2 - 4, q];
  }
  const button = () => { const w = min(260, api.width - 40), x = bx + (u * (wide ? r.ROWS : r.COLS)) / 2, y = by + (u * (wide ? r.COLS : r.ROWS)) / 2; return { x: x - w / 2, y: y + 16, w, h: 54, mx: x, my: y }; };

  // ---- moves ----------------------------------------------------------------------------------

  const stuck = () => !over && !chain && r.dead(s);
  const save = () => api.save({ s, log } satisfies Saved);
  const keep = () => { log = [...log, r.copy(s)].slice(-KEEP); };
  function changed() { hint = null; save(); bar(); wake(); }
  function bar() {
    api.status(over ? "" : `${s.orders.length} ${s.orders.length === 1 ? "order" : "orders"}`);
    const full = stuck();
    api.notice(armed ? "Tap what to sell. One more customer will come by." : polish ? "Tap anything to make it one step finer." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length || over, act: () => { const p = log.at(-1); if (!p || over) return; settle(); log = log.slice(0, -1); s = r.copy(p); picked = -1; armed = false; later = []; flies = []; ghosts = []; slide.fill(0); api.sound("undo"); changed(); } },
      { icon: "hint", label: "Hint", off: over || full, act: () => { if (over || stuck()) return; settle(); hint = r.advise(day, s); picked = -1; armed = false; api.sound("hint"); api.hinted(); save(); if (hint?.k === "sell") api.notice("Little room left. Selling would make some."); wake(); } },
      { icon: "erase", label: armed ? "Cancel" : "Sell", off: over || full, strong: armed, act: () => { if (over || stuck()) return; armed = !armed; drop(); picked = -1; api.sound("select"); bar(); wake(); } },
    ]);
  }
  const drop = () => { if (polish) { polish = null; power(); } };
  function power() { api.power({ icon: "star", label: "Polish", need: 14, armed: !!polish, act: (spend) => { if (over || stuck()) return; armed = false; polish = polish ? null : spend; power(); bar(); wake(); } }); }

  const puff = (i: number, n = 4) => { const [x, y] = at(i); puffs.push({ x, y, t: 0, n }); };
  function swish(list: number[]) { for (const i of list) { was[i] = s.dust[i] + 1; swept[i] = 1; puff(i); if (!s.dust[i] && s.cells[i]) pulse[i] = 1; } }
  function fresh(v: number) { look = v; if (r.tier(v) < 2) return; shown.push({ v, t: 0 }); const [x, y] = middle(); later.push({ t: 0.12, f: () => { api.sound("surge", 0.7); api.burst(x, y, HUE[r.fam(v)], 1 + r.tier(v) * 0.2); api.buzz(20); } }); }
  const middle = (): [number, number] => [bx + (u * (wide ? r.ROWS : r.COLS)) / 2, by + (u * (wide ? r.COLS : r.ROWS)) / 2];

  /** One join, with everything that goes with it. n counts the links of a chain. */
  function join(a: number, b: number, n: number) {
    const out = r.merge(s, a, b), v = s.cells[b], t = r.tier(v), g = HUE[r.fam(v)], [x, y] = at(b);
    streak = calmFor < 2 ? streak + 1 : 0; calmFor = 0;
    pulse[b] = 1; look = v; swish(out.swept);
    api.burst(x, y, g, min(2, 0.35 + t * 0.2 + n * 0.25)); sfx.made(); jc.ring(x, y, u * (0.8 + n * 0.3)); jc.stars(x, y, u * 0.8, 4 + t); api.chime(min(12, t + n * 2 + min(3, floor(streak / 2)))); api.buzz(min(20, 6 + t * 2 + n * 3));
    if (t >= 3 || n) api.reward(g, t >= 5 ? 2 : 1, x, y);
    if (n) api.say(`Chain ×${n + 1}`, x, y - u * 0.5, g);
    if (out.fresh) fresh(v);
    chain = r.follow(s, b) >= 0 ? { at: b, t: api.look.calm ? 0.12 : 0.26, n: n + 1 } : null;
    changed();
    if (!chain) check();
  }
  function link() { if (!chain) return; const { at: b, n } = chain, a = r.follow(s, b); chain = null; if (a < 0) { check(); return; } const v = s.cells[a], [x, y] = at(a); flies.push({ v, x, y, to: () => at(b), from: u, size: u, t: 0, time: 0.1, cell: -1, arc: 0 }); join(a, b, n); }
  /** Finishes whatever is still joining, so a quick hand is never held up. */
  function settle() { while (chain) link(); }

  function pop(i: number) {
    if (r.room(s) === 0 && s.cells[i] !== 201) { sfx.nope(); pulse[i] = 0.5; api.say("No room", ...at(i)); wake(); return false; }
    keep();
    const gift = r.isGift(s.cells[i]), j = r.pop(day, s, i);
    if (j < 0) { log = log.slice(0, -1); return false; }
    const v = s.cells[j], [x, y] = at(i);
    if (j !== i) flies.push({ v, x, y, to: () => at(j), from: u * 0.35, size: u, t: 0, time: api.look.calm ? 0.1 : 0.2, cell: j, arc: u * 0.7, land: () => { pulse[j] = 0.6; } }); else pulse[j] = 1;
    if (s.puffed !== undefined && s.puffed >= 0) { const k = s.puffed; was[k] = 0; later.push({ t: 0.15, f: () => puff(k, 7) }); }
    pulse[i] = max(pulse[i], 0.7); look = v; api.sound(gift ? "deal" : "select", gift ? 0.9 : 0.7); api.buzz(6);
    if (gift) api.burst(x, y, 3, 0.7);
    changed(); check(); return true;
  }

  function give(i: number, k: number, px?: number, py?: number) {
    const v = s.cells[i], o = s.orders[k], before: r.Order = { ...o, want: [...o.want] }, [x0, y0] = at(i);
    keep();
    const out = r.give(s, i, k);
    if (!out.ok) { log = log.slice(0, -1); return false; }
    const n = o.want.length, target = slot(k, n, out.slot), fast = api.look.calm ? 0.1 : 0.24, g = HUE[r.fam(v)];
    if (out.filled) {
      before.want[out.slot] = 0;
      ghosts.push({ o: before, k, t: 0, wait: fast, off: 0 });
      for (let q = k; q < r.SEATS; q++) slide[q] = slide[q + 1] + 1;
      slideWait = fast + (api.look.calm ? 0.2 : 0.55);
    }
    flies.push({ v, x: px ?? x0, y: py ?? y0, to: () => [target[0], target[1]], from: u, size: target[2], t: 0, time: fast, cell: -1, arc: px === undefined ? u * 0.5 : 0, land: () => {
      const b = card(k), cx = b.x + (wide ? b.h * 0.45 : b.w / 2), cy = b.y + b.h * 0.4;
      if (!out.filled) { joy[k] = 1; api.burst(target[0], target[1], g, 0.5); api.chime(3 + r.tier(v)); api.buzz(8); return; }
      api.burst(cx, cy, o.grand ? 4 : g, o.grand ? 2.2 : 0.9 + n * 0.25); sfx.magic(n * 2); if (o.grand) { jc.confetti(cx, cy, u * 4); jc.shake(5); } api.chime(min(12, 5 + n + (s.filled % 4))); api.buzz(16);
      if (!o.extra) api.reward(g, o.grand ? 5 : n + (r.tier(v) > 3 ? 1 : 0), cx, cy);
      if (o.grand) api.sound("diamond"); if (n === 3 || o.grand) api.say(o.grand ? "Magnificent!" : "All three!", cx, cy + 20, 4);
    } });
    look = v; picked = -1; changed(); check(); return true;
  }
  /** Hands a customer everything that is ready. */
  function serve(k: number) {
    const o = s.orders[k];
    for (const w of o.want) if (w) { const i = s.cells.findIndex((v, j) => v === w && !s.dust[j]); if (i >= 0) { const last = o.want.filter((q) => q).length === 1; give(i, k); if (last) return; } }
  }

  function check(quiet = false) {
    if (over || chain) return;
    if (r.won(s)) {
      over = true; bar();
      // Everything left on the benches goes off in turn.
      const all = s.cells.flatMap((v, i) => (r.isItem(v) && !s.dust[i] ? [i] : [])).sort((a, b) => r.tier(s.cells[a]) - r.tier(s.cells[b])), n = min(10, all.length);
      all.slice(-n).forEach((i, q) => later.push({ t: 0.75 + q * 0.07, f: () => { pulse[i] = 1; api.burst(...at(i), HUE[r.fam(s.cells[i])], 0.8); api.chime(2 + q); } }));
      later.push({ t: 1.35 + n * 0.07, f: () => { const top = s.best.map((t, f) => [t, f]).sort((a, b) => b[0] - a[0])[0]; api.end({ won: true, title: api.daily ? undefined : `Day ${api.level} done`, perfect: !s.sold, text: s.sold ? "Finish without selling anything for the third star." : undefined, figures: [["Orders", `${s.filled}`], ["Joins", `${s.merges}`], ["Finest", r.NAME[top[1]][top[0]]]] }); } });
      wake();
    } else if (r.dead(s)) {
      panel = 0; armed = false; drop(); if (!quiet) { api.buzz(20); sfx.lose(); }
      if (!api.chances) { over = true; later.push({ t: 0.8, f: () => api.end({ won: false, title: "No room left", text: `${s.orders.length} ${s.orders.length === 1 ? "order" : "orders"} to go. Have another go.`, more: { label: "Clear away five items", act: () => { over = false; sweep(); } } }) }); }
      bar(); wake();
    }
  }
  function sweep() {
    const before = [...s.cells], gone = r.clear(s);
    // No way back to before the rescue: it would be given away for nothing.
    log = [];
    gone.forEach((i, n) => { const [x, y] = at(i), v = before[i]; flies.push({ v, x, y, to: () => [x, y - u * 0.4], from: u, size: 2, t: -n * 0.05, time: 0.25, cell: -1, arc: 0, land: () => api.burst(x, y, HUE[r.fam(v)], 0.6) }); });
    api.sound("shuffle"); api.buzz(16); changed(); check();
  }
  const rescue = () => { if (stuck() && api.chance()) sweep(); };

  // ---- drawing --------------------------------------------------------------------------------

  function sprite(id: string, size: number, draw: (x: CanvasRenderingContext2D, q: number) => void) {
    const key = `${id} ${Math.round(size * dpr)}`; let e = sprites.get(key);
    if (!e) { e = document.createElement("canvas"); e.width = e.height = max(1, Math.round(size * dpr * 1.16)); draw(e.getContext("2d")!, e.width); sprites.set(key, e); }
    return e;
  }
  /** Draws any thing a cell can hold. grow scales a picture made for this size, so a pulse costs nothing. */
  function thing(v: number, x: number, y: number, size: number, grow = 1, shade = false) {
    const e = sprite(`${v}${shade}`, size, (k, q) => {
      const m = q / 2, z = q / 1.16;
      if (r.isItem(v)) drawItem(k, r.fam(v), r.tier(v), m, m, z); else if (r.isMaker(v)) drawMaker(k, kind[v - 100], day.makers[v - 100], m, m, z); else drawGift(k, v - 200, m, m, z);
      if (shade) { k.globalCompositeOperation = "source-in"; k.fillStyle = api.look.scheme.light ? "#8B958E" : "#0D1917"; k.fillRect(0, 0, q, q); }
    }), w = size * 1.16 * grow;
    c.drawImage(e, x - w / 2, y - w / 2, w, w);
  }
  const tick = (x: number, y: number, q: number) => { c.beginPath(); c.arc(x, y, q, 0, 7); c.fillStyle = GREEN; c.fill(); c.lineWidth = 1.5; c.strokeStyle = "#FFF"; c.stroke(); c.lineWidth = q * 0.34; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(x - q * 0.45, y + q * 0.02); c.lineTo(x - q * 0.1, y + q * 0.38); c.lineTo(x + q * 0.48, y - q * 0.34); c.stroke(); };
  const bump = (p: number) => (api.look.calm ? 1 : 1 + sin(p * PI) * 0.22 * p);

  function customer(o: r.Order, k: number, dx: number, dy: number, glad: number, alpha: number, counts: Map<number, number>) {
    const S = api.look.scheme, b = card(k), x = b.x + dx, y = b.y + dy, n = o.want.length, left = o.want.filter((w) => w), ready = left.length > 0 && left.every((w) => (counts.get(w) ?? 0) >= left.filter((q) => q === w).length);
    c.globalAlpha = alpha;
    c.beginPath(); c.roundRect(x, y, b.w, b.h, 12); c.fillStyle = S.panel; c.fill(); c.lineWidth = ready ? 3 : 1.5; c.strokeStyle = ready ? S.accent : S.line; c.stroke();
    const q0 = slot(k, n, 0)[2], size = wide ? min(b.h * 0.86, b.w * 0.36) : min(b.h - q0 - 8, b.w * 0.8), hop = api.look.calm ? 0 : abs(sin(glad * PI * 2)) * 8 * glad;
    c.save(); c.beginPath(); c.roundRect(x, y - 14, b.w, b.h + 14, 12); c.clip();
    drawCustomer(c, o.who, wide ? x + size / 2 + 4 : x + b.w / 2, (wide ? y + b.h / 2 + 2 : y + size / 2 + (o.grand ? 8 : 5)) - hop, size, glad, !!o.grand); c.restore();
    for (let i = 0; i < n; i++) {
      const [sx, sy, q] = slot(k, n, i), w = o.want[i], px = sx + dx, py = sy + dy;
      c.beginPath(); c.roundRect(px - q / 2 + 1.5, py - q / 2 + 1.5, q - 3, q - 3, 8); c.fillStyle = S.light ? "rgba(0,0,0,.08)" : "rgba(0,0,0,.24)"; c.fill();
      if (!w) tick(px, py, q * 0.28); else { thing(w, px, py, q * 0.9); if ((counts.get(w) ?? 0) > 0) tick(px + q * 0.32, py - q * 0.32, max(7, q * 0.17)); }
    }
    c.globalAlpha = 1;
  }

  function draw(dt: number) {
    const S = api.look.scheme, W = api.width, H = api.height, ink = S.light ? "0,0,0" : "255,255,255", BW = u * (wide ? r.ROWS : r.COLS), BH = u * (wide ? r.COLS : r.ROWS);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const counts = new Map<number, number>(), hidden = new Set(flies.filter((f) => f.cell >= 0).map((f) => f.cell));
    s.cells.forEach((v, i) => { if (r.isItem(v) && !s.dust[i]) counts.set(v, (counts.get(v) ?? 0) + 1); });

    // Customers. Those still to come wait out of sight and slide in.
    c.save(); c.beginPath(); if (wide) c.rect(seat.x - 3, 0, seat.w + 6, seat.y + 3 * (seat.h + 4)); else c.rect(0, 0, W, by); c.clip();
    for (let k = 0; k < min(r.SEATS, s.orders.length); k++) { const d = slide[k] * ((wide ? seat.h + 4 : seat.w)); customer(s.orders[k], k, wide ? 0 : d, wide ? d : 0, joy[k], 1, counts); }
    for (const g of ghosts) { const t = max(0, g.t - g.wait), out = max(0, (t - 0.4) / 0.25), d = api.look.calm ? 0 : -out * out * seat.h * 1.1; customer(g.o, g.k, wide ? d : 0, wide ? 0 : d, t ? max(0.35, 1 - t) : 0, 1 - min(1, out), counts); }
    c.restore();

    // Benches.
    c.beginPath(); c.roundRect(bx - 3, by - 3, BW + 6, BH + 6, 12); c.fillStyle = S.light ? "#B9926A" : "#5B4334"; c.fill();
    const held = drag?.moved ? s.cells[drag.i] : picked >= 0 ? s.cells[picked] : 0, from = drag?.moved ? drag.i : picked;
    for (let i = 0; i < r.N; i++) {
      const [x, y] = at(i), v = s.cells[i], q = u - 3;
      c.beginPath(); c.roundRect(x - q / 2, y - q / 2, q, q, 8); c.fillStyle = S.light ? ((i + floor(i / r.COLS)) % 2 ? "#F3E6D2" : "#EDDDC5") : (i + floor(i / r.COLS)) % 2 ? "#3B2D28" : "#43342D"; c.fill();
      if (r.isMaker(v) && !s.dust[i]) { c.fillStyle = S.light ? "#CFE3CF" : "#3F6154"; c.fill(); c.strokeStyle = S.accent; c.lineWidth = 2; c.stroke(); }
      if (s.dust[i] < 2 && v && !hidden.has(i) && !(drag?.moved && drag.i === i)) {
        thing(v, x, y, u * 0.9, bump(pulse[i]));
        if (!s.dust[i] && r.isItem(v) && r.needed(s, v)) tick(x + u * 0.33, y - u * 0.33, max(7, u * 0.14));
      }
      const fade = swept[i], dust = s.dust[i];
      if (dust && !(s.puffed === i && later.some((l) => l.t > 0) && was[i] === 0)) c.drawImage(sprite(`dust${i}:${dust}${!v}`, u - 3, (k, z) => drawDust(k, i, v ? dust : max(dust, 1), z / 2, z / 2, z / 1.16, !!S.light)), x - (u - 3) * 0.58, y - (u - 3) * 0.58, (u - 3) * 1.16, (u - 3) * 1.16);
      if (fade > 0 && was[i] > dust) { c.globalAlpha = fade; const z = (u - 3) * 1.16 * (api.look.calm ? 1 : 1 + (1 - fade) * 0.25); c.drawImage(sprite(`dust${i}:${was[i]}${!v}`, u - 3, (k, e) => drawDust(k, i, was[i], e / 2, e / 2, e / 1.16, !!S.light)), x - z / 2, y - z / 2, z, z); c.globalAlpha = 1; }
      const twin = held && i !== from && r.canMerge(s, from, i), lit = twin || i === picked || (hint && ((hint.k === "merge" && (hint.a === i || hint.b === i)) || (hint.k !== "merge" && hint.i === i)));
      if (lit || (armed && r.isItem(v) && !s.dust[i]) || (polish && r.isItem(v) && !s.dust[i] && r.tier(v) < 6)) { c.beginPath(); c.roundRect(x - q / 2 + 1, y - q / 2 + 1, q - 2, q - 2, 8); c.strokeStyle = armed ? ramps[2][2] : S.light ? "#1D7A5F" : "#FFE08A"; c.lineWidth = lit ? 4 : 2; c.stroke(); }
    }
    if (hint?.k === "give") { const b = card(hint.to); c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 12); c.strokeStyle = S.accent; c.lineWidth = 5; c.stroke(); }
    if (drag?.moved) {
      const i = cell(drag.x, drag.y), k = seatAt(drag.x, drag.y);
      if (i >= 0 && i !== drag.i && !s.dust[i]) { const [x, y] = at(i); c.beginPath(); c.roundRect(x - u / 2 + 2, y - u / 2 + 2, u - 4, u - 4, 8); c.fillStyle = `rgba(${ink},.14)`; c.fill(); }
      if (k >= 0 && s.orders[k].want.includes(s.cells[drag.i])) { const b = card(k); c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 12); c.strokeStyle = GREEN; c.lineWidth = 5; c.stroke(); }
    }
    puffs = puffs.filter((p) => { p.t += dt * 2.2; if (p.t >= 1) return false; if (api.look.calm) return true; c.fillStyle = S.light ? "#8F8C82" : "#CFCBC4"; for (let i = 0; i < p.n; i++) { const a = i * 2.4 + p.x, d = u * (0.2 + 0.5 * p.t); c.globalAlpha = (1 - p.t) * 0.5; c.beginPath(); c.arc(p.x + Math.cos(a) * d, p.y + sin(a) * d - p.t * 8, u * 0.16 * (1 - p.t * 0.5), 0, 7); c.fill(); } c.globalAlpha = 1; return true; });

    // The family of whatever was last touched, with what is still to be found in the dark.
    if (strip.h > 30) {
      const v = look || s.orders[0]?.want.find((w) => w) || r.item(day.families[0], 0), f = r.fam(v), t = r.tier(v), two = wide, label = two ? 0 : min(112, strip.w * 0.28), q = min(two ? 46 : 46, (strip.w - label - 8) / (two ? 4 : 7));
      c.beginPath(); c.roundRect(strip.x, strip.y, strip.w, strip.h - 4, 10); c.fillStyle = `rgba(${ink},.07)`; c.fill();
      if (!two) { c.fillStyle = S.text; c.textAlign = "left"; c.textBaseline = "middle"; c.font = "600 16px Figtree"; c.fillText(r.NAME[f][t], strip.x + 10, strip.y + strip.h / 2 - 2, label - 8); }
      for (let k = 0; k < r.TIERS; k++) {
        const row = two && k > 3 ? 1 : 0, x = strip.x + (two ? (strip.w - q * (row ? 3 : 4)) / 2 + q * ((row ? k - 4 : k) + 0.5) : label + 4 + q * (k + 0.5)), y = two ? strip.y + 4 + q * (row + 0.5) : strip.y + strip.h / 2 - 2;
        if (k === t) { c.beginPath(); c.roundRect(x - q / 2, y - q / 2, q, q, 8); c.strokeStyle = S.accent; c.lineWidth = 2.5; c.stroke(); }
        const known = k <= s.best[f]; thing(r.item(f, k), x, y, q * 0.86, 1, !known);
        if (!known) { c.fillStyle = S.light ? "#FFF" : S.soft; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 18px Figtree"; c.fillText("?", x, y + 1); }
      }
    }

    for (const f of flies) if (f.t >= 0) { const p = min(1, f.t / f.time), e = 1 - (1 - p) ** 2, [x1, y1] = f.to(), size = f.from + (f.size - f.from) * e; thing(f.v, f.x + (x1 - f.x) * e, f.y + (y1 - f.y) * e - sin(p * PI) * f.arc, u * 0.9, size / u); }
    if (drag?.moved) thing(s.cells[drag.i], drag.x, drag.y - u * 0.18, u * 0.9, 1.18);

    // Something never made before.
    const now = shown[0];
    if (now && !stuck()) {
      const [x, y] = middle(), t = now.t, grow = api.look.calm ? 1 : t < 0.25 ? 1 - (1 - t / 0.25) ** 3 : 1, a = min(1, (1.7 - t) / 0.3), w = min(BW * 0.72, 290), h = min(BH * 0.6, 240), big = h * 0.56;
      c.save(); c.globalAlpha = max(0, a); c.translate(x, y); c.scale(grow, grow);
      c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 18); c.fillStyle = S.panel; c.fill(); c.strokeStyle = S.accent; c.lineWidth = 3; c.stroke(); c.clip();
      c.fillStyle = ramps[HUE[r.fam(now.v)]][1]; c.globalAlpha = max(0, a) * 0.3; for (let i = 0; i < 12; i++) { const q = (i * PI) / 6 + (api.look.calm ? 0 : t * 0.5); c.beginPath(); c.moveTo(0, -h * 0.08); c.lineTo(Math.cos(q) * w, sin(q) * w); c.lineTo(Math.cos(q + 0.26) * w, sin(q + 0.26) * w); c.fill(); }
      c.globalAlpha = max(0, a); thing(now.v, 0, -h * 0.08, big, api.look.calm ? 1 : 1 + sin(min(1, t / 0.45) * PI) * 0.16);
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.accent; c.font = "700 16px Figtree"; c.fillText("First ever", 0, -h / 2 + 18); c.fillStyle = S.text; c.font = "700 22px Figtree"; c.fillText(r.NAME[r.fam(now.v)][r.tier(now.v)], 0, h / 2 - 24); c.restore();
    }

    if (stuck()) {
      panel = min(1, panel + dt * (api.look.calm ? 20 : 5));
      c.globalAlpha = panel * 0.62; c.fillStyle = S.bottom; c.fillRect(bx - 3, by - 3, BW + 6, BH + 6); c.globalAlpha = panel;
      const b = button(), h = 176; c.beginPath(); c.roundRect(b.mx - b.w / 2 - 14, b.my - h / 2, b.w + 28, h, 16); c.fillStyle = S.panel; c.fill(); c.strokeStyle = S.line; c.lineWidth = 2; c.stroke();
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "700 22px Figtree"; c.fillText("No room left", b.mx, b.my - 58); c.fillStyle = S.soft; c.font = "500 16px Figtree"; c.fillText("Nothing to join, nobody to serve.", b.mx, b.my - 28, b.w + 10); c.fillText("Clear away the five smallest?", b.mx, b.my - 6, b.w + 10);
      c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 12); c.fillStyle = S.accent; c.fill(); c.fillStyle = S.onAccent; c.font = "700 20px Figtree"; c.fillText(`Clear five (${api.chances} left)`, b.mx, b.y + b.h / 2 + 1); c.globalAlpha = 1;
    }
  }

  let last = 0;
  function wake() { if (!frame && !bye) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = min(0.05, max(0, now - last) / 1000); last = now; frame = 0; calmFor += dt;
    if (chain && (chain.t -= dt) <= 0) link();
    flies = flies.filter((f) => { f.t += dt; if (f.t < f.time) return true; f.land?.(); return false; });
    const due = later.filter((l) => (l.t -= dt) <= 0); later = later.filter((l) => l.t > 0); due.forEach((l) => l.f());
    ghosts = ghosts.filter((g) => (g.t += dt) < g.wait + 0.65);
    if (slideWait > 0) slideWait -= dt; else for (let k = 0; k < 4; k++) slide[k] = slide[k] < 0.01 ? 0 : slide[k] * (1 - min(1, dt * (api.look.calm ? 40 : 11)));
    for (let i = 0; i < r.N; i++) { pulse[i] = max(0, pulse[i] - dt * 4); swept[i] = max(0, swept[i] - dt * 3.2); }
    for (let k = 0; k < 3; k++) joy[k] = max(0, joy[k] - dt * 1.4);
    if (shown[0] && (shown[0].t += dt) > 1.7) shown.shift();
    // Holding a maker keeps it going.
    if (drag && !drag.moved && r.isMaker(s.cells[drag.i]) && !armed && !polish && (drag.held += dt) > 0.4) { drag.held -= 0.17; settle(); if (stuck() || !pop(drag.i)) drag = null; }
    draw(dt);
    if (busy() || drag || puffs.length || shown.length || pulse.some((p) => p) || swept.some((p) => p) || joy.some((j) => j) || (stuck() && panel < 1)) frame ||= requestAnimationFrame(step);
  }
  const busy = () => !!(chain || flies.length || later.length || ghosts.length || slide.some((x) => x));

  // ---- touch ----------------------------------------------------------------------------------

  const spot = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const down = (e: PointerEvent) => {
    if (over || drag || (e.pointerType === "mouse" && e.button)) return;
    const [x, y] = spot(e); settle(); hint = null;
    if (over) return;
    if (stuck()) { const b = button(); if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) rescue(); return; }
    const k = seatAt(x, y), i = cell(x, y), v = i >= 0 ? s.cells[i] : 0;
    if (shown[0] && shown[0].t > 0.3) shown[0].t = max(shown[0].t, 1.45);
    if (armed) {
      if (i >= 0 && r.isItem(v) && !s.dust[i]) { const [a, b] = at(i); keep(); r.sell(day, s, i); armed = false; flies.push({ v, x: a, y: b, to: () => [a, b - u * 0.6], from: u, size: 2, t: 0, time: 0.25, cell: -1, arc: 0 }); api.say("Sold", a, b, HUE[r.fam(v)]); api.sound("deselect"); picked = -1; changed(); check(); }
      else { armed = false; bar(); wake(); }
      return;
    }
    if (polish) {
      if (i >= 0 && r.isItem(v) && !s.dust[i] && r.tier(v) < r.TIERS - 1) { const spend = polish; keep(); s.cells[i]++; const w = s.cells[i], t = r.tier(w); if (t > s.best[r.fam(w)]) { s.best[r.fam(w)] = t; fresh(w); } pulse[i] = 1; look = w; api.burst(...at(i), HUE[r.fam(w)], 1.4); spend(); drop(); picked = -1; if (r.follow(s, i) >= 0) chain = { at: i, t: 0.28, n: 1 }; changed(); check(); }
      else { drop(); bar(); wake(); }
      return;
    }
    if (k >= 0) { const o = s.orders[k], any = o.want.find((w) => w && s.cells.some((q, j) => q === w && !s.dust[j])); picked = -1; if (any) serve(k); else { look = o.want.find((w) => w)!; joy[k] = 0; api.sound("select", 0.5); } wake(); return; }
    if (i < 0 || !v || s.dust[i]) {
      // A twin under thin dust can be woken by tapping too.
      if (i >= 0 && picked >= 0 && r.canMerge(s, picked, i)) { const a = picked; picked = -1; hop(a, i); return; }
      if (i >= 0 && s.dust[i]) { api.sound("blocked", 0.5); api.say("Join beside it", ...at(i)); }
      picked = -1; wake(); return;
    }
    canvas.setPointerCapture(e.pointerId);
    if (r.isItem(v)) { if (picked >= 0 && r.canMerge(s, picked, i)) { const a = picked; picked = -1; hop(a, i); return; } look = v; }
    pulse[i] = max(pulse[i], 0.35); drag = { i, x, y, sx: x, sy: y, moved: false, held: 0 }; api.buzz(4); wake();
  };
  const hop = (a: number, b: number) => { const [x, y] = at(a), v = s.cells[a]; flies.push({ v, x, y, to: () => at(b), from: u, size: u, t: 0, time: 0.1, cell: -1, arc: 0 }); keep(); join(a, b, 0); };
  const move = (e: PointerEvent) => { if (!drag) return; [drag.x, drag.y] = spot(e); if (!drag.moved && Math.hypot(drag.x - drag.sx, drag.y - drag.sy) > 9) { drag.moved = true; picked = -1; if (s.cells[drag.i]) api.sound("select", 0.5); } wake(); };
  const up = (e: PointerEvent) => {
    const d = drag; if (!d) return;
    [d.x, d.y] = spot(e); drag = null; wake();
    const v = s.cells[d.i];
    if (!d.moved) { if (r.isItem(v)) { picked = picked === d.i ? -1 : d.i; api.sound("select", 0.6); } else if (d.held < 0.4 && pop(d.i)) picked = -1; return; }
    const k = seatAt(d.x, d.y);
    if (k >= 0) { if (s.orders[k].want.includes(v)) give(d.i, k, d.x, d.y); else back(d, v); return; }
    let j = cell(d.x, d.y);
    // A near miss still finds the twin.
    if (r.isItem(v) && !(j >= 0 && r.canMerge(s, d.i, j))) { let near = u * 0.8; for (let q = 0; q < r.N; q++) if (r.canMerge(s, d.i, q)) { const [x, y] = at(q), z = Math.hypot(x - d.x, y - d.y); if (z < near) { near = z; j = q; } } }
    if (j < 0 || j === d.i) { back(d, v); return; }
    if (r.canMerge(s, d.i, j)) { keep(); join(d.i, j, 0); return; }
    if (s.dust[j]) { api.sound("blocked"); back(d, v); return; }
    // Anything else changes places.
    const other = s.cells[j]; keep(); s.cells[j] = v; s.cells[d.i] = other;
    flies.push({ v, x: d.x, y: d.y, to: () => at(j), from: u * 1.1, size: u, t: 0, time: 0.1, cell: j, arc: 0 });
    if (other) { const [x, y] = at(j); flies.push({ v: other, x, y, to: () => at(d.i), from: u, size: u, t: 0, time: 0.16, cell: d.i, arc: 0 }); }
    sfx.land(); changed();
  };
  const back = (d: { i: number; x: number; y: number }, v: number) => { flies.push({ v, x: d.x, y: d.y, to: () => at(d.i), from: u, size: u, t: 0, time: 0.16, cell: d.i, arc: 0 }); wake(); };
  const cancel = () => { drag = null; wake(); };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", cancel);

  layout(); bar(); power(); check(true);

  return {
    destroy() { bye = true; cancelAnimationFrame(frame); jc.destroy(); canvas.remove(); },
    resize: layout, relook() { sprites = new Map(); bar(); wake(); },
    demo(): Gesture | null {
      if (over || busy() || drag) return null;
      if (stuck()) { const b = button(); return api.chances ? [[b.mx, b.y + b.h / 2]] : null; }
      if (armed || polish) { const i = s.cells.findIndex((v, j) => r.isItem(v) && !s.dust[j]); return i >= 0 ? [at(i)] : null; }
      const m = r.advise(day, s);
      if (!m) return null;
      if (m.k === "give") { const b = card(m.to); return [[b.x + b.w / 2, b.y + b.h / 2]]; }
      if (m.k === "merge") return [at(m.a), at(m.b)];
      if (m.k === "pop") return [at(m.i)];
      // Selling starts with a button outside the board, so move something instead and let the player decide.
      const free = s.cells.findIndex((_, j) => r.open(s, j)), maker = s.cells.findIndex((v, j) => r.isMaker(v) && !s.dust[j]);
      return free >= 0 && maker >= 0 ? [at(maker)] : null;
    },
  };
}
