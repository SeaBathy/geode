import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { ease, stage, write } from "../wheel/stage";
import { themes } from "./data";
import { make, type Spot } from "./rules";

const tones = [5, 6, 4, 3, 1, 0, 2];

export function start(api: Api): Handle {
  const pick = api.daily ? Math.floor(api.random() * themes.length) : ([0, 0, 5, 7][api.level] ?? (api.level * 37) % themes.length);
  const p = make(api.level, themes, pick, api.random), n = p.size;
  const ok = api.saved && Array.isArray(api.saved.found) ? (api.saved.found as unknown[]) : [];
  /** In the order they were found, which also sets their colours. */
  const found: string[] = [...new Set(ok)].filter((w): w is string => p.words.some((s) => s.word === w));
  const age = new Map<string, number>(found.map((w) => [w, 1])), hop = new Map<number, number>();
  let over = false, from: [number, number] | null = null, to: [number, number] = [0, 0], finger: [number, number] = [0, 0], pointer = -1, miss: { a: [number, number]; b: [number, number]; t: number } | null = null;
  let hint: { word: string; both: boolean; t: number } | null = null;
  let cell = 30, ox = 0, oy = 0, list: { word: string; x: number; y: number; w: number }[] = [], px = 17, head: [number, number] = [0, 0];
  const timers = new Set<number>(), later = (f: () => void, ms: number) => { const t = window.setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };
  const st = stage(api, `Word search. Theme: ${p.theme}. Words: ${p.words.map((w) => w.word).join(", ")}.`, draw);
  const centre = (x: number, y: number): [number, number] => [ox + (x + 0.5) * cell, oy + (y + 0.5) * cell];
  const end = (s: Spot): [number, number] => [s.x + s.dx * (s.word.length - 1), s.y + s.dy * (s.word.length - 1)];
  const tone = (w: string) => tones[(found.indexOf(w) + api.level) % tones.length];

  /** Rows of words centred in a box, in the largest type that fits. Returns the height used. */
  function flow(x: number, y: number, w: number, h: number) {
    const words = [...p.words].sort((a, b) => a.word.length - b.word.length || a.word.localeCompare(b.word));
    for (px = 21; px >= 16; px--) {
      st.c.font = `700 ${px}px Figtree, sans-serif`; list = [];
      const gap = px * 0.95, high = px * 1.6; let row: typeof list = [], used = 0, top = y;
      const close = () => { let q = x + (w - used + gap) / 2; for (const r of row) { r.x = q + r.w / 2; q += r.w + gap; } list.push(...row); top += high; row = []; used = 0; };
      for (const { word } of words) { const m = st.c.measureText(word.toUpperCase()).width; if (row.length && used + m > w) close(); row.push({ word, x: 0, y: top + high / 2, w: m }); used += m + gap; }
      close();
      if (top - y <= h || px === 16) return top - y;
    }
    return h;
  }
  function layout() {
    const W = api.width, H = api.height, side = W > H * 1.15; st.size();
    if (side) {
      const g = Math.min(H - 8, W * 0.62); cell = Math.min(g / n, 72); const w = Math.min(340, W - cell * n - 40), x0 = (W - cell * n - w - 30) / 2;
      ox = x0; oy = (H - cell * n) / 2; const used = flow(ox + cell * n + 30, 0, w, H); list.forEach((l) => (l.y += (H - used) / 2 + 16)); head = [ox + cell * n + 30 + w / 2, (H - used) / 2 - 8];
    } else {
      const top = H < 480 ? 24 : 34, H2 = H - top;
      const most = Math.min((W - 6) / n, (H2 - 70) / n, 62); let used = 0;
      for (cell = most; cell > most * 0.75; cell -= 0.5) { used = flow(2, 0, W - 4, H2 - cell * n - 10); if (used <= H2 - cell * n - 10) break; }
      ox = (W - cell * n) / 2; const spare = Math.max(0, H2 - cell * n - used - 10); oy = top + 2 + spare * 0.35; list.forEach((l) => (l.y += oy + cell * n + 7 + spare * 0.22)); head = [W / 2, oy - top * 0.5 - 2];
    }
    st.wake();
  }

  const capsule = (c: CanvasRenderingContext2D, a: [number, number], b: [number, number], colour: string, alpha: number, t = 1) => {
    const [x0, y0] = centre(...a), [x1, y1] = centre(...b), line = () => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); };
    c.lineCap = "round"; c.globalAlpha = alpha; c.strokeStyle = colour; c.lineWidth = cell * 0.8; line(); c.stroke(); c.globalAlpha = 1;
  };
  function draw(c: CanvasRenderingContext2D, dt: number): boolean {
    const S = api.look.scheme, calm = api.look.calm, soft = S.light ? 0.5 : 0.62;
    let busy = false;
    c.beginPath(); c.roundRect(ox - 3, oy - 3, cell * n + 6, cell * n + 6, 12); c.fillStyle = S.light ? "#F4F5F0" : S.panel; c.fill();
    c.font = "700 20px Figtree, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.accent; c.fillText(p.theme, ...head);
    for (const s of p.words) if (age.has(s.word)) {
      const t = Math.min(1, age.get(s.word)! + dt / (calm ? 0.01 : 0.2)); if (t < 1) busy = true; age.set(s.word, t);
      capsule(c, [s.x, s.y], end(s), ramps[tone(s.word)][1], soft);
    }
    if (miss) { miss.t += dt / 0.25; if (miss.t < 1) { busy = true; capsule(c, miss.a, miss.b, S.soft, 0.4 * (1 - miss.t)); } else miss = null; }
    if (from) capsule(c, from, to, S.accent, S.light ? 0.4 : 0.55);
    if (hint) {
      hint.t += dt; if (!calm && hint.t < 2) busy = true;
      const s = p.words.find((w) => w.word === hint!.word)!;
      for (const q of hint.both ? [[s.x, s.y], end(s)] : [[s.x, s.y]]) { const [x, y] = centre(q[0], q[1]); c.beginPath(); c.arc(x, y, cell * (0.4 + (calm || hint.t >= 2 ? 0 : 0.07 * Math.sin(hint.t * 9))), 0, 7); c.strokeStyle = S.accent; c.lineWidth = 3.5; c.stroke(); }
    }
    const size = Math.max(20, Math.min(cell * 0.6, 34));
    p.grid.forEach((l, i) => {
      let h = hop.get(i) ?? 0; if (h > 0) { h = Math.max(0, h - dt / 0.3); if (h) hop.set(i, h); else hop.delete(i); busy = true; }
      const [x, y] = centre(i % n, Math.floor(i / n)), up = calm ? 0 : Math.sin(h * Math.PI);
      write(c, l, x, y - up * cell * 0.22, size * (1 + up * 0.2), S.text);
    });
    for (const l of list) {
      const done = age.has(l.word), t = done ? ease(age.get(l.word)!) : 0;
      if (done) { const g = ramps[tone(l.word)]; c.globalAlpha = soft * t; c.fillStyle = g[1]; c.beginPath(); c.roundRect(l.x - l.w / 2 - 6, l.y - px * 0.68, l.w + 12, px * 1.36, px * 0.6); c.fill(); c.globalAlpha = 1; }
      write(c, l.word, l.x, l.y, px, done ? mix(S.text, S.light ? "#F4F5F0" : S.panel, 0.15) : S.text);
      if (done) { c.strokeStyle = S.text; c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(l.x - l.w / 2, l.y); c.lineTo(l.x - l.w / 2 + l.w * t, l.y); c.stroke(); }
    }
    return busy;
  }
  function bar() {
    api.status(`${found.length} of ${p.words.length} words`);
    api.tools([{ icon: "hint", label: "Hint", off: over, act: () => {
      if (over) return;
      const w = hint?.word ?? p.words.find((s) => !found.includes(s.word))!.word; hint = { word: w, both: !!hint, t: 0 }; api.sound("hint"); api.hinted(); st.wake();
    } }]);
  }

  /** The cell at the far end of the straight line nearest to the finger. */
  function snap(x: number, y: number): [number, number] {
    const [a, b] = from!, [cx, cy] = centre(a, b), vx = (x - cx) / cell, vy = (y - cy) / cell;
    if (Math.hypot(vx, vy) < 0.5) return [a, b];
    const turn = Math.round(Math.atan2(vy, vx) / (Math.PI / 4)), dx = Math.round(Math.cos((turn * Math.PI) / 4)), dy = Math.round(Math.sin((turn * Math.PI) / 4));
    let k = Math.round((vx * dx + vy * dy) / (dx * dx + dy * dy));
    while (k > 0 && (a + dx * k < 0 || b + dy * k < 0 || a + dx * k >= n || b + dy * k >= n)) k--;
    return [a + dx * k, b + dy * k];
  }
  function release() {
    const a = from!, b = to; from = null; pointer = -1; st.wake();
    if (a[0] === b[0] && a[1] === b[1]) return;
    const same = (q: number[], r: number[]) => q[0] === r[0] && q[1] === r[1];
    const s = p.words.find((w) => { const z = end(w), o = [w.x, w.y]; return (same(a, o) && same(b, z)) || (same(b, o) && same(a, z)); });
    if (!s || found.includes(s.word)) { miss = { a, b, t: 0 }; api.sound(s ? "deselect" : "blocked", 0.6); return; }
    found.push(s.word); age.set(s.word, 0); if (hint?.word === s.word) hint = null;
    const g = tone(s.word), len = s.word.length, step = api.look.calm ? 0 : 38, mid = centre(s.x + (s.dx * (len - 1)) / 2, s.y + (s.dy * (len - 1)) / 2);
    for (let j = 0; j < len; j++) later(() => { hop.set(s.x + s.dx * j + (s.y + s.dy * j) * n, 1); st.wake(); if (j % 2 === 0) api.burst(...centre(s.x + s.dx * j, s.y + s.dy * j), g, 0.3); }, j * step);
    api.chime(Math.min(12, 1 + found.length)); api.buzz(12); api.reward(g, 1, ...mid); if (len >= 8) api.say("Great", ...mid, g);
    over = found.length === p.words.length;
    if (over) finish(len * step + 160); else api.save({ found });
    bar();
  }
  function finish(wait: number) {
    for (let d = 0; d < 2 * n - 1; d++) later(() => { for (let x = 0; x < n; x++) if (d - x >= 0 && d - x < n) hop.set(x + (d - x) * n, 1); if (d % 3 === 1) { api.burst(...centre(Math.min(d / 2, n - 1), Math.min(d / 2, n - 1)), tones[(d / 3) % 7 | 0], 1); api.chime(5 + d / 3); } st.wake(); }, wait + d * 26);
    later(() => { api.buzz(20); api.reward(tones[api.level % 7], 3, ...centre(n / 2, n / 2)); }, wait + 300);
    later(() => api.end({ won: true, text: p.theme, figures: [["Words", `${p.words.length}`]] }), wait + 1100);
  }
  const down = (e: PointerEvent) => {
    if (over || pointer >= 0) return;
    const [x, y] = st.at(e), cx = Math.floor((x - ox) / cell), cy = Math.floor((y - oy) / cell);
    if (cx < 0 || cy < 0 || cx >= n || cy >= n) return;
    e.preventDefault(); pointer = e.pointerId; st.canvas.setPointerCapture(pointer); from = to = [cx, cy]; finger = [x, y]; miss = null; api.sound("select", 0.5); api.buzz(5); st.wake();
  };
  const move = (e: PointerEvent) => { if (e.pointerId !== pointer || !from) return; finger = st.at(e); const t = snap(...finger); if (t[0] !== to[0] || t[1] !== to[1]) { to = t; api.sound("select", 0.25); st.wake(); } };
  const up = (e: PointerEvent) => { if (e.pointerId !== pointer || !from) return; if (e.type === "pointercancel") { from = null; pointer = -1; st.wake(); } else release(); };
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointermove", move); st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up);
  layout(); bar();

  return {
    destroy() { timers.forEach(clearTimeout); st.end(); },
    resize: layout, relook: st.wake,
    demo(): Gesture | null {
      const s = over || pointer >= 0 ? undefined : p.words.find((w) => !found.includes(w.word));
      return s ? [centre(s.x, s.y), centre(...end(s))] : null;
    },
  };
}
