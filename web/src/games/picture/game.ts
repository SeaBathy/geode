// Picture Cross: drawing and touch. Clues and solver are in rules.ts, the drawings in pictures.ts.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { pictures } from "./pictures";
import { type Cell, clueOf, lineOf, parse, pattern, runs, settle } from "./rules";

const CARD = "#FBF6EA";
const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

export function start(api: Api): Handle {
  const p = !api.daily && api.level <= pictures.length ? parse(pictures[api.level - 1]) : pattern(api.daily ? 11 : api.level, api.random);
  const { w, h, art } = p, size = w * h, count = w + h, filled = art.filter((a) => a >= 0).length, lines = Array.from({ length: count }, (_, l) => lineOf(p, l));
  const paint = art.map((a) => (a < 0 ? "" : a < 8 ? ramps[a][1] : mix(ramps[a - 8][0], ramps[a - 8][1], 0.12)));

  const kept = api.saved, ok = kept && typeof kept.g === "string" && kept.g.length === size && /^[012]*$/.test(kept.g);
  let g: Cell[] = ok ? [...kept.g].map((v) => +v as Cell) : art.map(() => 0);
  /** Each step back as pairs: a cell and what it was. */
  let history: number[][] = ok && Array.isArray(kept.history) ? kept.history.filter((s: unknown) => Array.isArray(s) && s.length % 2 === 0 && s.every((v, i) => Number.isInteger(v) && v >= 0 && v < (i % 2 ? 3 : size))) : [];
  let hints: number = ok && Number.isInteger(kept.hints) ? Math.max(0, kept.hints) : 0;
  let mode: 1 | 2 = 1, over = false, frame = 0, last = 0, timer = 0, reveal = -1, centre = 0;
  let told = false;
  let drag: { id: number; from: number; to: number; was: Cell; put: Cell; before: Cell[]; axis: 0 | 1 | 2; x: number; y: number } | null = null;
  /** How far each square has grown into its fill or its mark, and the flash running over each line. */
  const grown = g.map<number>((v) => (v ? 1 : 0)), looks: Cell[] = [...g], flash = new Float32Array(count), bad = new Float32Array(size);
  const isDone = (l: number) => { const r = runs(lines[l].map((c) => g[c] === 1)), q = clueOf(p, l); return r.length === q.length && r.every((v, i) => v === q[i]); };
  let done = lines.map((_, l) => isDone(l)); const paid = new Set(done.flatMap((d, l) => (d ? [l] : [])));

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);
  let u = 24, fs = 16, ox = 0, oy = 0, rowW = 0, colH = 0, note = 0, focus = -1;
  const font = (s: number) => `700 ${s}px Figtree, sans-serif`, text = (q: number[]) => (q.length ? q.map(String) : ["0"]);
  function layout() {
    const W = api.width, H = api.height, d = Math.min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    // The largest digits that still fit their squares.
    for (fs = 24; fs >= 11; fs -= 0.5) {
      c.font = font(fs); const gap = fs * 0.64;
      rowW = Math.max(...p.rows.map((q) => text(q).reduce((s, t) => s + c.measureText(t).width + gap, fs * 0.2)));
      colH = Math.max(...p.cols.map((q) => text(q).length)) * fs * 1.06 + fs * 0.5;
      note = fs < 18 ? 30 : 0; u = Math.min((W - rowW - 4) / w, (H - colH - 4) / h, 62);
      // Small digits are repeated in large print above the board, if that costs no space.
      if (H - colH - h * u < note * 2) note = 0;
      if (fs <= u * 0.76) break;
    }
    ox = (W - rowW - u * w) / 2 + rowW; oy = (H - colH - u * h) / 2 + colH + note / 2; wake();
  }
  const spot = (q: number): [number, number] => [ox + ((q % w) + 0.5) * u, oy + (Math.floor(q / w) + 0.5) * u];

  /** Which numbers of a clue are settled, counting in from both ends. */
  function settled(l: number): boolean[] {
    const q = clueOf(p, l), n = lines[l].length, out = q.map(() => done[l]); if (done[l]) return out;
    const v = lines[l].map((x) => (g[x] === 0 && (done[x % w + h] || done[Math.floor(x / w)]) ? 2 : g[x]));
    for (const back of [false, true]) {
      const a = back ? [...v].reverse() : v;
      for (let i = 0, j = 0; i < n && j < q.length;) {
        if (a[i] === 2) { i++; continue; }
        if (a[i] === 0) break;
        let k = 0; while (a[i + k] === 1) k++;
        const at = back ? q.length - 1 - j : j; if (k !== q[at]) break;
        out[at] = true; j++; i += k;
      }
    }
    return out;
  }

  function draw() {
    const S = api.look.scheme, W = api.width, H = api.height, out = reveal < 0 ? 0 : ease(reveal / 0.5), box = (x: number, y: number, a: number, b: number, r: number) => { c.beginPath(); c.roundRect(x, y, a, b, r); c.fill(); };
    c.clearRect(0, 0, W, H); c.save();
    // At the end the picture slides to the middle, where the clues were is no longer needed.
    if (out) c.translate(-(rowW / 2) * out, -((colH + note) / 2) * out);
    const here = drag ? [Math.floor(drag.to / w), h + (drag.to % w)] : [];
    if (out < 1) {
      c.globalAlpha = 1 - out; c.font = font(fs); c.textBaseline = "middle";
      for (let l = 0; l < count; l++) {
        const row = l < h, q = text(clueOf(p, l)), fin = settled(l), hot = here.includes(l), i = row ? l : l - h;
        c.fillStyle = hot ? mix(S.panel, S.accent, 0.3) : S.light ? "rgba(255,255,255,.6)" : "rgba(255,255,255,.075)";
        if (row) box(ox - rowW, oy + i * u + 1, rowW - 3, u - 2, Math.min(8, u * 0.2)); else box(ox + i * u + 1, oy - colH, u - 2, colH - 3, Math.min(8, u * 0.2));
        let x = ox - 3 - fs * 0.36, y = oy - 3 - fs * 0.68;
        for (let j = q.length - 1; j >= 0; j--) {
          const faint = fin.length ? fin[j] : true;
          c.fillStyle = faint ? mix(S.panel, S.soft, S.light ? 0.5 : 0.5) : S.text;
          if (row) { c.textAlign = "right"; c.fillText(q[j], x, oy + (i + 0.5) * u + fs * 0.04); x -= c.measureText(q[j]).width + fs * 0.64; } else { c.textAlign = "center"; c.fillText(q[j], ox + (i + 0.5) * u, y); y -= fs * 1.06; }
        }
      }
      if (note && focus >= 0) {
        const part = (head: string, l: number, x: number) => { const nums = text(clueOf(p, l)).join("  "); c.textAlign = "left"; c.font = font(14); c.fillStyle = S.soft; c.fillText(head, x, oy - colH - 18); x += c.measureText(head).width + 8; c.font = font(20); c.fillStyle = S.text; c.fillText(nums, x, oy - colH - 18); return x + c.measureText(nums).width; };
        part("Down", h + (focus % w), part("Across", Math.floor(focus / w), ox - rowW + 4) + 22);
      }
      c.globalAlpha = 1;
    }
    if (out) { c.globalAlpha = out; c.fillStyle = CARD; const m = Math.min(u * 0.5, 14); box(ox - m, oy - m, w * u + 2 * m, h * u + 2 * m, 12); c.globalAlpha = 1; }
    const gx = centre % w, gy = Math.floor(centre / w);
    for (let q = 0; q < size; q++) {
      const x = ox + (q % w) * u, y = oy + Math.floor(q / w) * u, t = grown[q], v = g[q] || looks[q], col = q % w, row = Math.floor(q / w);
      const turn = reveal < 0 ? 0 : ease((reveal - 0.15 - Math.hypot(col - gx, row - gy) / Math.hypot(w, h) * 0.55) / 0.3);
      if (out < 1) { c.globalAlpha = 1 - out; c.fillStyle = S.light ? ((Math.floor(col / 5) + Math.floor(row / 5)) % 2 ? "#F7F8F4" : "#FFFFFF") : (Math.floor(col / 5) + Math.floor(row / 5)) % 2 ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.145)"; box(x + 0.75, y + 0.75, u - 1.5, u - 1.5, u * 0.1); c.globalAlpha = 1; }
      if (v === 1 && t > 0) {
        // A little overshoot on the way in, then flush with its neighbours once revealed.
        const s = (u - 1.5) * (t >= 1 ? 1 : 0.55 + 0.45 * t + 0.12 * Math.sin(t * Math.PI)), k = s + (u + 0.6 - s) * turn;
        c.globalAlpha = Math.min(1, t * 2); c.fillStyle = turn ? mix(S.accent, paint[q] || S.accent, turn) : S.accent; box(x + (u - k) / 2, y + (u - k) / 2, k, k, u * 0.14 * (1 - turn)); c.globalAlpha = 1;
        // Cut like a stone: light on the upper left, shade on the lower right.
        if (turn > 0 && art[q] >= 0) { const r = ramps[art[q] % 8], m = u * 0.5; for (const [col, a, dx, dy] of [[r[2], 0.34, 0, 0], [r[0], 0.2, u, u]] as const) { c.fillStyle = col; c.globalAlpha = a * turn; c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + u - dx, y + dy); c.lineTo(x + m, y + m); c.closePath(); c.fill(); c.globalAlpha = a * 0.55 * turn; c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx, y + u - dy); c.lineTo(x + m, y + m); c.closePath(); c.fill(); } c.globalAlpha = 1; }
      } else if (reveal < 0 && (v === 2 || (!v && (done[row] || done[h + col])))) {
        const auto = v !== 2, r = u * 0.2 * (auto ? 1 : t); c.strokeStyle = c.fillStyle = S.light ? "#5D6A64" : S.soft; c.globalAlpha = auto ? 0.4 : 0.95;
        if (auto) { c.beginPath(); c.arc(x + u / 2, y + u / 2, Math.max(1.3, u * 0.07), 0, 7); c.fill(); } else { c.lineWidth = Math.max(1.6, u * 0.085); c.lineCap = "round"; c.beginPath(); c.moveTo(x + u / 2 - r, y + u / 2 - r); c.lineTo(x + u / 2 + r, y + u / 2 + r); c.moveTo(x + u / 2 + r, y + u / 2 - r); c.lineTo(x + u / 2 - r, y + u / 2 + r); c.stroke(); }
        c.globalAlpha = 1;
      }
      if (bad[q] > 0) { c.strokeStyle = ramps[2][S.light ? 1 : 2]; c.globalAlpha = Math.min(1, bad[q]); c.lineWidth = 2.5; c.beginPath(); c.roundRect(x + 2, y + 2, u - 4, u - 4, u * 0.14); c.stroke(); c.globalAlpha = 1; }
    }
    if (out < 1) {
      // Heavier rules every five squares help with counting.
      c.fillStyle = S.light ? "rgba(40,60,52,.5)" : "rgba(255,255,255,.4)"; c.globalAlpha = 1 - out;
      for (let i = 5; i < w; i += 5) c.fillRect(ox + i * u - 0.75, oy, 1.5, h * u); for (let i = 5; i < h; i += 5) c.fillRect(ox, oy + i * u - 0.75, w * u, 1.5);
      c.globalAlpha = 1;
    }
    for (let l = 0; l < count; l++) if (flash[l] > 0 && reveal < 0) {
      const a = 1 - flash[l], n = lines[l].length;
      lines[l].forEach((q, i) => { const k = Math.max(0, 1 - Math.abs(a * 1.5 - 0.15 - i / n) * 3.2); if (k > 0) { c.fillStyle = S.light ? `rgba(47,102,87,${k * 0.45})` : `rgba(255,255,255,${k * 0.7})`; box(ox + (q % w) * u + 0.75, oy + Math.floor(q / w) * u + 0.75, u - 1.5, u - 1.5, u * 0.14); } });
    }
    c.restore();
    if (drag) {
      const n = Math.max(Math.abs((drag.from % w) - (drag.to % w)), Math.abs(Math.floor(drag.from / w) - Math.floor(drag.to / w))) + 1;
      if (n > 1) { const [sx, sy] = spot(drag.to), bx = Math.min(W - 26, Math.max(26, sx)), up = sy - Math.max(52, u * 1.7), by = up < 22 ? sy + Math.max(52, u * 1.7) : up; c.fillStyle = S.accent; box(bx - 23, by - 20, 46, 40, 12); c.fillStyle = S.onAccent; c.font = font(24); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${n}`, bx, by + 1); }
    }
    if (reveal > 0.8 && p.name) {
      const t = ease((reveal - 0.8) / 0.3), m = Math.min(u * 0.5, 14), low = H / 2 + (h * u) / 2 + m + 34, under = low < H - 12;
      c.globalAlpha = t; c.font = font(30); c.textAlign = "center"; c.textBaseline = "middle";
      const tw = c.measureText(p.name).width + 36, ty = under ? low : H - 28;
      if (!under) { c.fillStyle = S.accent; box(W / 2 - tw / 2, ty - 22, tw, 44, 14); }
      c.fillStyle = under ? S.text : S.onAccent; c.fillText(p.name, W / 2, ty + (1 - t) * 10); c.globalAlpha = 1;
    }
  }

  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0; let busy = false;
    for (let q = 0; q < size; q++) {
      const goal = g[q] ? 1 : 0;
      if (g[q] && looks[q] !== g[q]) { looks[q] = g[q]; grown[q] = 0.15; }
      if (grown[q] !== goal) { grown[q] = goal ? Math.min(1, grown[q] + dt * (api.look.calm ? 30 : 8)) : Math.max(0, grown[q] - dt * 10); busy = true; if (!grown[q]) looks[q] = 0; }
      if (bad[q] > 0) { bad[q] = Math.max(0, bad[q] - dt); busy = true; }
    }
    for (let l = 0; l < count; l++) if (flash[l] > 0) { flash[l] = Math.max(0, flash[l] - dt * 2.1); busy = true; }
    if (reveal >= 0 && reveal < 1.2) { reveal += api.look.calm ? dt * 2 : dt; busy = true; }
    draw();
    if ((busy) && !frame) frame = requestAnimationFrame(step);
  }

  function bar() {
    const n = g.reduce<number>((s, v) => s + (v === 1 ? 1 : 0), 0);
    api.status(`${n} of ${filled} filled`);
    api.tools([
      { icon: "pencil", label: "Fill", strong: mode === 1 && !over, off: over, act: () => set(1) },
      { icon: "flag", label: "Mark", strong: mode === 2 && !over, off: over, act: () => set(2) },
      { icon: "undo", label: "Undo", off: !history.length || over, act: () => { if (over || drag || !history.length) return; const s = history.pop()!; g = [...g]; for (let i = 0; i < s.length; i += 2) g[s[i]] = s[i + 1] as Cell; done = lines.map((_, l) => isDone(l)); api.sound("undo"); api.notice(""); changed(); } },
      { icon: "hint", label: "Hint", off: over, act: hint },
    ]);
  }
  function set(m: 1 | 2) { if (over) return; mode = m; api.sound("select"); bar(); }
  function changed() { if (!over) api.save({ g: g.join(""), history, hints }); bar(); wake(); }

  /** Takes in a finished move: keeps it for undo, then greets the lines it completed. */
  function commit(before: Cell[], near: number) {
    // Only now, not when the finger lands: the board moves a little when the notice goes.
    if (!told) api.notice(""); told = false;
    const step: number[] = []; g.forEach((v, q) => { if (v !== before[q]) step.push(q, before[q]); });
    if (!step.length) { wake(); return; }
    history = [...history, step].slice(-200);
    const now = lines.map((_, l) => isDone(l)), fresh = now.flatMap((d, l) => (d && !done[l] ? [l] : [])); done = now;
    if (done.every(Boolean)) { changed(); win(near); return; }
    fresh.forEach((l) => {
      flash[l] = 1; if (paid.has(l)) return; paid.add(l);
      const q = lines[l].filter((x) => g[x] === 1), m = q[q.length >> 1]; if (m === undefined) return;
      const [x, y] = spot(m), gem = art[m] < 0 ? 4 : art[m] % 8; api.reward(gem, 1, x, y); api.burst(x, y, gem, 0.5);
    });
    if (fresh.length) { api.chime(1 + Math.round((done.filter(Boolean).length / count) * 10)); api.buzz(14); if (fresh.length > 2) api.say(`${fresh.length} lines`, ...spot(near), 4); }
    changed();
  }
  function hint() {
    if (over || drag) return;
    const before = g, all = g.flatMap((v, q) => ((v === 1 && art[q] < 0) || (v === 2 && art[q] >= 0) ? [q] : []));
    // Only a few at a time, or filling in everything and asking once would solve it.
    const wrong = all.slice(0, 3), given = () => { api.sound("hint"); api.hinted(); hints++; told = true; };
    if (wrong.length) { given(); g = [...g]; for (const q of wrong) { g[q] = 0; bad[q] = 1.6; } api.notice(wrong.length === 1 ? "One square was wrong. It is clear again." : `${wrong.length} squares were wrong. They are clear again.`); commit(before, wrong[0]); return; }
    // The line that gives away the most next.
    let best = -1, most = 0, found: Cell[] = [];
    for (let l = 0; l < count; l++) { const s = settle(clueOf(p, l), lines[l].map((q) => g[q])); if (!s) continue; const k = s.reduce<number>((n, v, i) => n + (v !== g[lines[l][i]] ? (v === 1 ? 1 : 0.01) : 0), 0); if (k > most) { most = k; best = l; found = s; } }
    if (best < 0) return;
    given();
    g = [...g]; lines[best].forEach((q, i) => (g[q] = found[i])); flash[best] = 1;
    api.notice(`${best < h ? `Row ${best + 1}` : `Column ${best - h + 1}`}: its clue settles these squares.`); commit(before, lines[best][lines[best].length >> 1]);
  }
  function win(near: number) {
    if (over) return;
    over = true; drag = null; centre = near; reveal = 0; api.notice(""); bar(); wake(); api.chime(8); api.buzz(20); api.burst(...spot(near), art[near] < 0 ? 4 : art[near] % 8, 1.2);
    timer = window.setTimeout(() => {
      const gems = [...new Set(art.filter((a) => a >= 0).map((a) => a % 8))]; api.chime(12);
      gems.slice(0, 4).forEach((m, i) => { const x = api.width / 2 + (i - (Math.min(4, gems.length) - 1) / 2) * Math.min(90, api.width / 5), y = Math.max(24, (api.height - h * u) / 2 - 30); api.burst(x, y, m, 1); api.reward(m, 2, x, y); });
      timer = window.setTimeout(() => api.end({ won: true, title: p.name || "Pattern complete", text: hints ? undefined : "Solved without a hint.", figures: [["Size", `${w} × ${h}`], ["Hints", `${hints}`]] }), 1150);
    }, 900);
  }

  // ---- touch ----
  const place = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const down = (e: PointerEvent) => {
    if (over || drag) return;
    const [x, y] = place(e), a = Math.floor((x - ox) / u), b = Math.floor((y - oy) / u); if (a < 0 || b < 0 || a >= w || b >= h) return;
    const q = b * w + a, was = g[q], want = e.button === 2 ? (mode === 1 ? 2 : 1) : mode;
    drag = { id: e.pointerId, from: q, to: q, was, put: was ? 0 : want, before: g, axis: 0, x, y };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the touch may already be over */ }
    stroke(); api.sound(was ? "deselect" : "select"); api.buzz(6);
  };
  /** Paints from the first square to the one under the finger, over squares that were like the first. */
  function stroke() {
    const d = drag!; focus = d.to; const dx = Math.sign((d.to % w) - (d.from % w)), dy = Math.sign(Math.floor(d.to / w) - Math.floor(d.from / w));
    g = [...d.before];
    for (let q = d.from; ; q += dx + dy * w) { if (d.before[q] === d.was) g[q] = d.put; if (q === d.to) break; }
    wake();
  }
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = place(e), a = Math.min(w - 1, Math.max(0, Math.floor((x - ox) / u))), b = Math.min(h - 1, Math.max(0, Math.floor((y - oy) / u))), fa = drag.from % w, fb = Math.floor(drag.from / w);
    if (a === fa && b === fb) drag.axis = 0; else if (!drag.axis) drag.axis = Math.abs(x - drag.x) >= Math.abs(y - drag.y) ? 1 : 2;
    const to = drag.axis === 1 ? fb * w + a : drag.axis === 2 ? b * w + fa : drag.from;
    if (to !== drag.to) { drag.to = to; stroke(); api.sound("select", 0.3); api.buzz(4); }
  };
  const up = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) drop(); };
  function drop() { const d = drag!; drag = null; commit(d.before, d.to); }
  const menu = (e: Event) => e.preventDefault();
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("contextmenu", menu);
  layout(); bar();
  if (done.every(Boolean)) win(Math.floor(size / 2));

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); },
    resize() { if (drag) drop(); layout(); }, relook: wake,
    demo(): Gesture | null {
      if (over || drag) return null;
      if (mode !== 1) set(1);
      const wrong = g.findIndex((v, q) => (v === 1 && art[q] < 0) || (v === 2 && art[q] >= 0)); if (wrong >= 0) return [spot(wrong)];
      const from = g.findIndex((v, q) => !v && art[q] >= 0); if (from < 0) return null;
      let to = from; for (let q = from; Math.floor(q / w) === Math.floor(from / w) && art[q] >= 0; q++) if (!g[q]) to = q;
      return to === from ? [spot(from)] : [spot(from), spot(to)];
    },
  };
}
