import type { Api, Gesture, Handle } from "../../arcade/types";
import { sfx } from "../../arcade/sfx";
import { DIAMOND, mix, ramps } from "../../art";
import { letters as plain, wordList } from "../guess/words";
import { levels, pool } from "./data";
import { build, canSpell, cellsOf, type Level, shape, unpack } from "./rules";
import { ease, inkOn, outBack, stage, write } from "./stage";

interface Saved { found: string[]; shown: number[]; bonus: string[]; order: number[] }
interface Cell { x: number; y: number; l: string; lit: boolean; pop: number; nudge: number }
interface Flight { l: string; x: number; y: number; cell: number; t: number; step: number }

/** Stored levels first, then new ones for ever. Daily games come from the middle of the stored ones. */
export function levelFor(level: number, daily: boolean, random: () => number): Level {
  if (daily) return unpack(levels[40 + Math.floor(random() * 160)]);
  if (level <= levels.length) return unpack(levels[level - 1]);
  const [size, count] = shape(level), bases = pool.filter((w) => w.length === size);
  for (let t = 0; t < 400; t++) { const l = build(bases[Math.floor(random() * bases.length)], Math.max(4, count - Math.floor(t / 12)), pool, random, 6); if (l) return l; }
  return unpack(levels[Math.floor(random() * levels.length)]);
}

export async function start(api: Api): Promise<Handle> {
  const list = wordList("dictionary"), level = levelFor(api.level, api.daily, api.random), dictionary = new Set(await list), n = level.letters.length, gem = (api.level * 3) % 7;
  const cells: Cell[] = [], index = new Map<string, number>();
  const spans = level.words.map((p) => cellsOf(p).map(([x, y], i) => { const k = `${x},${y}`; if (!index.has(k)) { index.set(k, cells.length); cells.push({ x, y, l: p.word[i], lit: false, pop: 1, nudge: 0 }); } return index.get(k)!; }));
  const s = restore(api.saved);
  function restore(v: any): Saved {
    const words = (a: unknown) => (Array.isArray(a) ? [...new Set(a.filter((w): w is string => !!plain(w)))] : []);
    const order = Array.isArray(v?.order) && v.order.length === n && Array.from({ length: n }, (_, i) => i).every((i) => v.order.includes(i)) ? [...v.order] : Array.from({ length: n }, (_, i) => i);
    return { found: words(v?.found).filter((w) => level.words.some((p) => p.word === w)), bonus: words(v?.bonus).filter((w) => canSpell(w, level.letters)), shown: Array.isArray(v?.shown) ? v.shown.filter((i: unknown) => Number.isInteger(i) && !!cells[i as number]) : [], order };
  }
  const isDone = (i: number) => s.found.includes(level.words[i].word);
  level.words.forEach((_, i) => isDone(i) && spans[i].forEach((c) => (cells[c].lit = true)));
  s.shown.forEach((c) => (cells[c].lit = true));
  /** Cells that are or will be filled, whatever is still in the air. */
  const filled = () => new Set([...s.shown, ...spans.flatMap((x, i) => (isDone(i) ? x : []))]);

  let over = false, picks: number[] = [], finger: [number, number] | null = null, pointer = -1, typed = false;
  let flights: Flight[] = [], gone: { text: string; picks: number[]; t: number; bad: boolean } | null = null;
  let cell = 30, ox = 0, oy = 0, wx = 0, wy = 0, R = 100, ring = 70, hit = 24, pill = 0;
  const spots: [number, number][] = [], grow: number[] = Array(n).fill(0), timers = new Set<number>();
  const later = (f: () => void, ms: number) => { const t = window.setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };
  const st = stage(api, "Letter wheel and crossword. You can also type words and press Enter.", draw);

  const home = (slot: number): [number, number] => { const a = (slot / n) * 2 * Math.PI - Math.PI / 2; return [wx + Math.cos(a) * ring, wy + Math.sin(a) * ring]; };
  const target = (i: number) => home(s.order.indexOf(i));
  function layout() {
    const W = api.width, H = api.height, side = W > H * 1.15; st.size();
    let gw = W, gh: number;
    if (side) { R = Math.min(W * 0.24, (H - 50) / 2 - 4, 210); gw = W / 2; gh = H; wx = W * 0.5 + Math.min(W * 0.25, R + 60); pill = Math.max(22, (H - R * 2 - 50) / 2 + 20); wy = pill + 30 + R; if (W > 900) gw = wx - R - 30; }
    else { R = Math.min(W * 0.4, H * (H < 480 ? 0.228 : 0.245), 190); gh = H - R * 2 - 50; wx = W / 2; wy = H - R - 4; pill = wy - R - 24; }
    cell = Math.floor(Math.min((gw - 6) / level.w, (gh - 4) / level.h, W > 900 ? 74 : 56)); ox = (gw - cell * level.w) / 2; oy = (gh - cell * level.h) / 2;
    if (side) ox = Math.max(4, Math.min(ox, gw - cell * level.w - 8));
    ring = R * 0.69; hit = Math.min(ring * (1 - Math.cos((2 * Math.PI) / n)) * 0.86, ring * Math.sin(Math.PI / n) * 0.96, R * 0.31);
    for (let i = 0; i < n; i++) spots[i] = target(i);
    st.wake();
  }
  const middle = (i: number): [number, number] => [ox + (cells[i].x + 0.5) * cell, oy + (cells[i].y + 0.5) * cell];

  function draw(c: CanvasRenderingContext2D, dt: number): boolean {
    const S = api.look.scheme, ink = inkOn(gem), calm = api.look.calm, r = Math.max(4, cell * 0.17);
    let busy = false;
    cells.forEach((q, i) => {
      if (q.pop < 1) { q.pop = Math.min(1, q.pop + dt / 0.26); busy = true; }
      if (q.nudge > 0) { q.nudge = Math.max(0, q.nudge - dt / 0.4); busy = true; }
      const [x, y] = middle(i), k = q.lit ? (calm ? 1 : outBack(q.pop) * 0.4 + 0.6) : 1, z = (cell - 3) * k * (1 + (calm ? 0 : Math.sin(q.nudge * Math.PI) * 0.12));
      c.beginPath(); c.roundRect(x - z / 2, y - z / 2, z, z, r);
      if (q.lit) {
        c.fillStyle = q.nudge > 0 ? mix(ramps[gem][1], ramps[gem][2], q.nudge) : ramps[gem][1]; c.fill();
        c.fillStyle = ramps[gem][0]; c.globalAlpha = 0.35; c.beginPath(); c.roundRect(x - z / 2, y + z * 0.4, z, z * 0.1, [0, 0, r, r]); c.fill(); c.globalAlpha = 1;
        write(c, q.l, x, y, Math.max(19, cell * 0.62) * k, ink);
      } else { c.fillStyle = S.light ? "#F4F5F0" : S.panel; c.fill(); c.lineWidth = 1.5; c.strokeStyle = S.light ? "#8E978A" : mix(S.line, S.soft, 0.35); c.stroke(); }
    });

    // The wheel, the line through the picked letters, then the letters.
    c.beginPath(); c.arc(wx, wy, R, 0, 7); c.fillStyle = S.panel; c.fill(); c.lineWidth = 2; c.strokeStyle = S.line; c.stroke();
    if (gone && (gone.t += dt / 0.32) >= 1) gone = null;
    const path = picks.length ? picks : (gone?.picks ?? []), fade = picks.length ? 1 : gone ? 1 - gone.t : 0, tone = gone?.bad && !picks.length ? S.soft : ramps[gem][1];
    if (path.length) {
      c.globalAlpha = fade; c.beginPath(); path.forEach((i, k) => (k ? c.lineTo(...spots[i]) : c.moveTo(...spots[i])));
      if (picks.length && finger) c.lineTo(...finger);
      c.lineWidth = Math.max(9, R * 0.085); c.lineCap = c.lineJoin = "round"; c.strokeStyle = tone; c.stroke(); c.globalAlpha = 1;
    }
    for (let i = 0; i < n; i++) {
      const [tx, ty] = target(i), p = spots[i], k = calm ? 1 : Math.min(1, dt * 16), on = picks.includes(i) ? 1 : 0;
      p[0] += (tx - p[0]) * k; p[1] += (ty - p[1]) * k;
      if (Math.hypot(tx - p[0], ty - p[1]) > 0.4) busy = true; else { p[0] = tx; p[1] = ty; }
      grow[i] += (on - grow[i]) * Math.min(1, dt * 24); if (Math.abs(on - grow[i]) > 0.01) busy = true; else grow[i] = on;
      const ghost = !on && gone?.picks.includes(i) ? 1 - gone.t : 0, size = hit * (1 + (calm ? 0 : grow[i] * 0.12));
      if (on || ghost) { c.globalAlpha = on ? 1 : ghost; c.beginPath(); c.arc(p[0], p[1], size, 0, 7); c.fillStyle = on ? ramps[gem][1] : tone; c.fill(); c.globalAlpha = 1; }
      write(c, level.letters[i], p[0], p[1], Math.max(24, Math.min(R * 0.36, hit * 1.45)) * (1 + (calm ? 0 : grow[i] * 0.1)), on ? ink : S.text);
    }

    const text = picks.length ? picks.map((i) => level.letters[i]).join("") : (gone?.text ?? "");
    if (text) {
      const px = Math.min(26, R * 0.22 + 4); c.font = `700 ${px}px Figtree, sans-serif`;
      const w = c.measureText(text.toUpperCase()).width + 30, x = wx + (gone?.bad && !picks.length && !calm ? Math.sin(gone.t * 18) * 7 * (1 - gone.t) : 0);
      c.globalAlpha = picks.length ? 1 : Math.min(1, fade * 2); c.beginPath(); c.roundRect(x - w / 2, pill - 19, w, 38, 10); c.fillStyle = gone && !picks.length && gone.bad ? mix(S.panel, S.soft, 0.3) : ramps[gem][1]; c.fill();
      write(c, text, x, pill, px, gone && !picks.length && gone.bad ? S.text : ink); c.globalAlpha = 1;
    }

    flights = flights.filter((f) => {
      f.t += dt / (calm ? 0.05 : 0.24);
      if (f.t < 0) return true;
      if (f.t >= 1) { land(f); return false; }
      const [x, y] = middle(f.cell), t = ease(f.t), px = f.x + (x - f.x) * t, py = f.y + (y - f.y) * t - Math.sin(t * Math.PI) * 24, z = cell - 3;
      c.beginPath(); c.roundRect(px - z / 2, py - z / 2, z, z, r); c.fillStyle = ramps[gem][1]; c.fill(); write(c, f.l, px, py, Math.max(19, cell * 0.62), ink);
      return true;
    });
    return busy || !!gone || flights.length > 0;
  }

  function land(f: Flight) {
    const q = cells[f.cell];
    if (q.lit) q.nudge = 1; else { q.lit = true; q.pop = 0; }
    api.chime(f.step); api.burst(...middle(f.cell), gem, 0.25);
  }
  function bar() {
    api.status(`${s.found.length} of ${level.words.length} words${s.bonus.length ? `, ${s.bonus.length} bonus` : ""}`);
    api.tools([
      { icon: "shuffle", label: "Shuffle", off: over, act: () => { if (over) return; picks = []; const was = s.order.join(); while (s.order.join() === was) for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.order[i], s.order[j]] = [s.order[j], s.order[i]]; } api.sound("shuffle"); api.save({ ...s }); st.wake(); } },
      { icon: "hint", label: "Hint", off: over, act: hint },
    ]);
  }
  /** Reveal: fills in the longest word still missing. */
  const power = () => api.power({ icon: "eye", label: "Reveal", need: 10, act: (spend) => {
    if (over) return;
    const have = filled(), i = spans.map((x, k) => [isDone(k) ? 0 : x.length, k]).sort((a, b) => b[0] - a[0])[0][1];
    if (isDone(i)) return;
    spans[i].filter((c) => !have.has(c)).forEach((c, k) => { s.shown.push(c); cells[c].lit = true; cells[c].pop = 0; later(() => { api.burst(...middle(c), gem, 0.6); api.chime(3 + k); }, k * 70); });
    spend(); settle(400);
  } });
  function hint() {
    if (over) return;
    const have = filled(), todo = spans.map((x) => x.filter((c) => !have.has(c))).filter((x) => x.length).sort((a, b) => a.length - b.length), at = todo[0]?.[0];
    if (at === undefined) return;
    s.shown.push(at); cells[at].lit = true; cells[at].pop = 0; api.sound("hint"); api.hinted(); api.burst(...middle(at), gem, 0.5); settle(150);
  }
  /** After anything is filled: words completed by their neighbours count too, and the last one ends the level. */
  function settle(wait: number) {
    const have = filled();
    spans.forEach((x, i) => { if (!isDone(i) && x.every((c) => have.has(c))) s.found.push(level.words[i].word); });
    over = cells.every((_, i) => have.has(i));
    if (over) finish(wait); else api.save({ ...s });
    bar(); st.wake();
  }
  function finish(wait: number) {
    const order = cells.map((q, i) => [q.x + q.y, i] as const).sort((a, b) => a[0] - b[0]), gap = 420 / cells.length;
    order.forEach(([, i], k) => later(() => { cells[i].nudge = 1; if (k % 3 === 0) { api.burst(...middle(i), (gem + k / 3) % 7, 0.6); api.chime(4 + (k / cells.length) * 8); } st.wake(); }, wait + 120 + k * gap));
    later(() => { api.buzz(20); api.reward(gem, 3, ox + (level.w * cell) / 2, oy + (level.h * cell) / 2); }, wait + 520);
    later(() => api.end({ won: true, figures: [["Words", `${level.words.length}`], ...(s.bonus.length ? [["Bonus", `${s.bonus.length}`] as [string, string]] : [])] }), wait + 1150);
  }

  function submit() {
    const path = picks, word = path.map((i) => level.letters[i]).join(""), i = level.words.findIndex((p) => p.word === word);
    picks = []; finger = null; typed = false; st.wake();
    if (path.length < 2 || over) { if (path.length) gone = { text: "", picks: path, t: 0.4, bad: true }; return; }
    gone = { text: word, picks: path, t: 0, bad: false };
    if (i >= 0 && !isDone(i)) {
      const wait = api.look.calm ? 0 : 0.055, chain = Math.min(6, s.found.length);
      spans[i].forEach((c, k) => flights.push({ l: word[k], x: spots[path[k]][0], y: spots[path[k]][1], cell: c, t: (-k * wait) / 0.24, step: 1 + chain + k }));
      s.found.push(word); api.buzz(12);
      const ms = api.look.calm ? 60 : 260 + word.length * 55, mid = spans[i][Math.floor(word.length / 2)];
      later(() => { api.burst(...middle(mid), gem, 0.9); sfx.made(); api.reward(gem, 1, ...middle(mid)); if (word.length >= 6) api.say("Great", ...middle(mid), gem); }, ms);
      settle(ms);
    } else if (i >= 0) { spans[i].forEach((c) => (cells[c].nudge = 1)); api.sound("deselect"); api.say("Already there", wx, pill - 16, gem); }
    else if (word.length >= 3 && dictionary.has(word)) {
      if (s.bonus.includes(word)) { api.sound("deselect"); api.say("Had that one", wx, pill - 16, gem); return; }
      s.bonus.push(word); api.save({ ...s }); bar(); api.chime(3); sfx.pick(word.length); api.burst(wx, pill, DIAMOND, 0.5); api.buzz(8);
      if (s.bonus.length % 3 === 0) { api.sound("diamond"); api.reward(DIAMOND, 1, wx, pill); api.say("Bonus gem", wx, pill - 16, DIAMOND); } else api.say("Bonus word", wx, pill - 16, DIAMOND);
    } else { gone.bad = true; gone.t = 0; api.sound("blocked", 0.6); }
  }
  const near = (x: number, y: number, r: number) => spots.findIndex(([a, b]) => Math.hypot(x - a, y - b) < r);
  function touch(x: number, y: number) {
    const i = near(x, y, hit);
    if (i < 0 || i === picks.at(-1)) return;
    if (i === picks.at(-2)) { picks.pop(); api.sound("deselect", 0.5); } else if (!picks.includes(i)) { picks.push(i); api.sound("select", 0.5 + picks.length * 0.06); api.buzz(6); }
  }
  const down = (e: PointerEvent) => {
    if (over || pointer >= 0) return;
    const [x, y] = st.at(e), i = near(x, y, Math.max(hit, 24));
    if (i < 0) return;
    e.preventDefault(); pointer = e.pointerId; st.canvas.setPointerCapture(pointer); picks = [i]; typed = false; gone = null; finger = [x, y]; api.sound("select", 0.5); api.buzz(6); st.wake();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointer || !finger) return;
    // A fast swipe skips pixels, so walk the gap.
    const [x, y] = st.at(e), [fx, fy] = finger, k = Math.ceil(Math.hypot(x - fx, y - fy) / 8);
    for (let j = 1; j <= k; j++) touch(fx + ((x - fx) * j) / k, fy + ((y - fy) * j) / k);
    finger = [x, y]; st.wake();
  };
  const up = (e: PointerEvent) => { if (e.pointerId !== pointer) return; pointer = -1; if (e.type === "pointercancel") { picks = []; finger = null; st.wake(); } else submit(); };
  const key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || over || pointer >= 0 || st.canvas.closest("[inert]")) return;
    const button = (e.target as HTMLElement).closest?.("button");
    if (e.key === "Enter" && typed) { e.preventDefault(); submit(); }
    else if (e.key === "Backspace" && typed) { picks.pop(); typed = picks.length > 0; st.wake(); }
    else if (/^[a-z]$/i.test(e.key) && !e.repeat) { const i = s.order.find((j) => level.letters[j] === e.key.toLowerCase() && !picks.includes(j)); button?.blur(); if (i === undefined) api.sound("blocked", 0.4); else { typed = true; gone = null; finger = null; picks.push(i); api.sound("select", 0.5); st.wake(); } }
  };
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointermove", move); st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up); addEventListener("keydown", key);
  layout(); bar(); power();

  return {
    destroy() { removeEventListener("keydown", key); timers.forEach(clearTimeout); st.end(); },
    resize: layout, relook: st.wake,
    demo(): Gesture | null {
      if (over || flights.length || pointer >= 0 || spots.some((p, i) => { const t = target(i); return Math.hypot(p[0] - t[0], p[1] - t[1]) > 1; })) return null;
      const next = level.words.filter((_, i) => !isDone(i)).sort((a, b) => a.word.length - b.word.length)[0];
      if (!next) return null;
      const used: number[] = [];
      for (const l of next.word) used.push([...level.letters].findIndex((m, i) => m === l && !used.includes(i)));
      return used.map((i) => [...spots[i]]);
    },
  };
}
