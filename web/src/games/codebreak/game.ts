// Code Breaker: find the hidden row of gems. Each try tells you how many are right, and how many are right but in the wrong place.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix } from "../../art";

/** Length, colours, tries and whether a colour may repeat, by level. */
function plan(n: number) { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return { len: e < 6 ? 4 : e < 25 ? 4 : e < 60 ? 5 : 6, colours: Math.min(8, 5 + Math.floor(e / 10)), tries: e < 10 ? 10 : e < 40 ? 9 : 8, repeat: e >= 15 }; }
export function mark(code: number[], guess: number[]): [number, number] {
  let right = 0; const a: number[] = [], b: number[] = [];
  code.forEach((c, i) => { if (guess[i] === c) right++; else { a.push(c); b.push(guess[i]); } });
  let near = 0; for (const g of b) { const k = a.indexOf(g); if (k >= 0) { near++; a.splice(k, 1); } }
  return [right, near];
}

export function start(api: Api): Handle {
  const p = plan(api.daily ? 14 : api.level), pool = Array.from({ length: p.colours }, (_, i) => i);
  const code: number[] = []; while (code.length < p.len) { const c = Math.floor(api.random() * p.colours); if (p.repeat || !code.includes(c)) code.push(c); }
  const valid = (v: any) => v && Array.isArray(v.rows) && v.rows.every((r: any) => Array.isArray(r) && r.length === p.len && r.every((c: any) => Number.isInteger(c) && c >= 0 && c < p.colours)) && Array.isArray(v.now) && Number.isInteger(v.extra);
  let rows: number[][] = valid(api.saved) ? api.saved.rows : [], now: (number | -1)[] = valid(api.saved) ? api.saved.now : Array(p.len).fill(-1), extra: number = valid(api.saved) ? api.saved.extra : 0;
  let over = false, frame = 0, last = 0, timer = 0, flip = 1, reveal = 0;
  const tries = () => p.tries + extra, keep = () => api.save({ rows, now, extra });

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, W = 360, H = 600, slot = 40, rowH = 44, x0 = 0, y0 = 0, keys: { x: number; y: number; r: number; c: number }[] = [], check = { x: 0, y: 0, w: 0, h: 0 };
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 3); W = api.width; H = api.height; canvas.width = W * dpr; canvas.height = H * dpr;
    const keysH = 130; rowH = Math.min(56, (H - keysH - 40) / (tries() + 1)); slot = Math.min(rowH * 0.8, (W - 120) / p.len); x0 = (W - (slot * p.len + 70)) / 2; y0 = 14;
    const kr = Math.min(26, (W - 40) / p.colours / 2.4), ky = H - keysH + 20; keys = pool.map((col, i) => ({ x: W / 2 + (i - (p.colours - 1) / 2) * kr * 2.4, y: ky + kr, r: kr, c: col }));
    check = { x: W / 2 - 90, y: ky + kr * 2 + 16, w: 180, h: 46 }; wake();
  }
  function pegs(x: number, y: number, right: number, near: number) {
    const all = [...Array(right).fill(2), ...Array(near).fill(1), ...Array(p.len - right - near).fill(0)];
    all.forEach((k, i) => { const px = x + (i % 3) * 11, py = y + Math.floor(i / 3) * 11; c.beginPath(); c.arc(px, py, 4.2, 0, 7); c.fillStyle = k === 2 ? "#FFE27A" : k === 1 ? "#F4F4F4" : "rgba(127,127,127,.3)"; c.fill(); if (k === 1) { c.strokeStyle = "#555"; c.lineWidth = 1; c.stroke(); } });
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    for (let r = 0; r < tries(); r++) {
      const y = y0 + r * rowH, row = rows[r], current = r === rows.length && !over;
      c.fillStyle = current ? mix(S.panel, S.accent, 0.12) : S.panel; c.beginPath(); c.roundRect(x0 - 8, y, slot * p.len + 86, rowH - 6, 10); c.fill();
      for (let i = 0; i < p.len; i++) {
        const cx = x0 + slot * (i + 0.5), cy = y + (rowH - 6) / 2, v = row ? row[i] : current ? now[i] : -1;
        c.beginPath(); c.arc(cx, cy, slot * 0.34, 0, 7); c.fillStyle = S.light ? "rgba(0,0,0,.08)" : "rgba(0,0,0,.25)"; c.fill();
        if (v >= 0) { const k = row && r === rows.length - 1 ? flip : 1; c.save(); c.translate(cx, cy); c.scale(Math.max(0.05, k), 1); drawGem(c, v, 0, 0, slot * 0.3); c.restore(); }
      }
      if (row) { const [a, b] = mark(code, row); pegs(x0 + slot * p.len + 14, y + (rowH - 6) / 2 - 6, a, b); }
    }
    // The hidden row, shown at the end.
    if (over) { const y = y0 + tries() * rowH; for (let i = 0; i < p.len; i++) { const k = Math.min(1, Math.max(0, reveal * 3 - i * 0.4)); c.save(); c.translate(x0 + slot * (i + 0.5), y + rowH / 2); c.scale(k, k); drawGem(c, code[i], 0, 0, slot * 0.32); c.restore(); } }
    for (const k of keys) { c.beginPath(); c.arc(k.x, k.y, k.r, 0, 7); c.fillStyle = S.panel; c.fill(); drawGem(c, k.c, k.x, k.y, k.r * 0.72); }
    const full = now.every((v) => v >= 0);
    c.beginPath(); c.roundRect(check.x, check.y, check.w, check.h, 23); c.fillStyle = full && !over ? S.accent : S.panel; c.fill(); c.fillStyle = full && !over ? S.onAccent : S.soft; c.font = "700 17px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Check", check.x + check.w / 2, check.y + check.h / 2);
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now2: number) { const dt = Math.min(0.05, (now2 - last) / 1000); last = now2; frame = 0; let more = false; if (flip < 1) { flip = Math.min(1, flip + dt * 4); more = true; } if (over && reveal < 1) { reveal = Math.min(1, reveal + dt); more = true; } draw(); if ((more) && !frame) frame = requestAnimationFrame(tick); }
  function put(col: number) { if (over) return; const i = now.indexOf(-1); if (i < 0) return; if (!p.repeat && now.includes(col)) { api.sound("blocked", 0.5); api.notice("Each colour appears once in this code."); return; } now[i] = col; api.tone("pop", 0.8 + col * 0.08, 0.5); api.buzz(4); keep(); wake(); }
  function submit() {
    if (over || now.some((v) => v < 0)) return;
    const row = now as number[], [right, near] = mark(code, row); rows.push(row.slice()); now = Array(p.len).fill(-1); flip = 0; api.notice("");
    api.tone(right ? "chirp" : "click", 1 + right * 0.15, 0.6); if (right + near) api.chime(Math.min(12, right * 2 + near));
    keep(); bar(); wake();
    if (right === p.len) {
      over = true; api.sound("surge"); const y = y0 + (rows.length - 1) * rowH; api.burst(W / 2, y, code[0], 1.6); api.reward(code[0], Math.max(1, tries() - rows.length + 1), W / 2, y);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Tries", `${rows.length}`]], perfect: rows.length <= Math.ceil(p.tries / 2) }), 1300);
    } else if (rows.length >= tries()) {
      over = true; api.tone("lose", 1.2, 0.5);
      timer = window.setTimeout(() => api.end({ won: false, title: "Out of tries", text: "The code is shown under your tries.", more: { label: "Two more tries", act: () => { extra += 2; over = false; reveal = 0; keep(); layout(); bar(); } } }), 1500);
    }
  }
  function bar() {
    api.status(`${tries() - rows.length} tries left`);
    api.tools([
      { icon: "erase", label: "Clear", off: over || now.every((v) => v < 0), act: () => { const i = [...now].reverse().findIndex((v) => v >= 0); if (i < 0) return; now[now.length - 1 - i] = -1; api.sound("deselect", 0.5); keep(); bar(); wake(); } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused || over) return;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y;
    const k = keys.find((q) => Math.hypot(q.x - x, q.y - y) < q.r * 1.1); if (k) { put(k.c); bar(); return; }
    if (x >= check.x && x <= check.x + check.w && y >= check.y && y <= check.y + check.h) return submit();
    // Tapping a gem in the current row takes it out again.
    const ry = y0 + rows.length * rowH; if (y >= ry && y <= ry + rowH) { const i = Math.floor((x - x0) / slot); if (i >= 0 && i < p.len && now[i] >= 0) { now[i] = -1; api.sound("deselect", 0.5); keep(); bar(); wake(); } }
  });
  layout(); bar();

  /** A careful player: always tries a code that fits every answer so far. */
  let idea: number[] | null = null;
  function fits(): number[] {
    for (let t = 0; t < 20000; t++) { const g: number[] = []; while (g.length < p.len) { const col = Math.floor(Math.random() * p.colours); if (p.repeat || !g.includes(col)) g.push(col); } if (rows.every((row) => { const [a, b] = mark(g, row), [c2, d] = mark(code, row); return a === c2 && b === d; })) return g; }
    return code.slice();
  }
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      if (now.every((v) => v >= 0)) { idea = null; return [[check.x + check.w / 2, check.y + check.h / 2]]; }
      if (!idea || now.some((v, i) => v >= 0 && v !== idea![i])) { if (now.some((v) => v >= 0)) { const ry = y0 + rows.length * rowH, i = now.findIndex((v) => v >= 0); return [[x0 + slot * (i + 0.5), ry + rowH / 2]]; } idea = fits(); }
      const k = keys.find((q) => q.c === idea![now.indexOf(-1)])!; return [[k.x, k.y]];
    },
  };
}
