// Code Breaker: find the hidden row of gems. Each try tells you how many are right, and how many are right but in the wrong place.
import { frameNow } from "../../arcade/clock";
import { slab } from "../../arcade/solid";
import { scenic } from "../../arcade/worlds";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix } from "../../art";
import { Prints, grit, linear, radial, words } from "../../arcade/paint";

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
  let dpr = 1, W = 360, H = 600, slot = 40, rowH = 44, x0 = 0, y0 = 0, rad = 14, keys: { x: number; y: number; r: number; c: number }[] = [], check = { x: 0, y: 0, w: 0, h: 0 }, vault: HTMLCanvasElement | null = null;
  const prints = new Prints(), PEG = 74, side = () => W > H * 1.15;
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 3); W = api.width; H = api.height; canvas.width = W * dpr; canvas.height = H * dpr; vault = null;
    // Sideways the keys stand beside the wall instead of under it.
    const flat = side(), roomW = flat ? W * 0.56 : W, keysH = flat ? 0 : 140; rowH = Math.min(58, (H - keysH - 34) / (tries() + 1.15)); slot = Math.min(66, (roomW - 60 - PEG) / p.len, rowH * 1.7); rad = Math.min(rowH * 0.43, slot * 0.43); x0 = (flat ? W * 0.32 : W / 2) - (slot * p.len + PEG) / 2 + (flat ? -10 : 4); y0 = Math.max(16, (H - keysH - rowH * (tries() + 1.15)) / 2);
    const mid = flat ? W * 0.8 : W / 2, across = flat ? Math.min(W * 0.36, 420) : Math.min(W - 24, 560), rows2 = flat && p.colours > 4 ? 2 : 1, per = Math.ceil(p.colours / rows2), kr = Math.min(31, across / per / 2.25), ky = flat ? H / 2 - kr * (rows2 + 0.6) - 10 : H - keysH + 6;
    keys = pool.map((col, i) => ({ x: mid + ((i % per) - ((i < per ? per : p.colours - per) - 1) / 2) * kr * 2.25, y: ky + kr + Math.floor(i / per) * kr * 2.3, r: kr, c: col }));
    check = { x: mid - 100, y: ky + kr * (rows2 > 1 ? 4.3 : 2) + 16, w: 200, h: 50 }; wake();
  }
  /** Answers are small crystals set in the stone: gold for right, white for right gem in the wrong place. */
  function pegs(x: number, y: number, right: number, near: number) {
    const all = [...Array(right).fill(2), ...Array(near).fill(1), ...Array(p.len - right - near).fill(0)], per = p.len > 4 ? 3 : 2, z = Math.min(15, rowH * 0.4);
    all.forEach((k, i) => { const px = x + ((i % per) - (per - 1) / 2) * z * 1.25, py = y + (Math.floor(i / per) - 0.5) * z * 1.12; prints.put(c, `peg${k} ${z.toFixed(1)}`, px, py, z * 2, z * 2, (g) => {
      const q = z * 0.46; g.fillStyle = "rgba(0,0,0,.5)"; g.beginPath(); g.arc(0, 0, q * 1.1, 0, 7); g.fill(); if (!k) { g.strokeStyle = "rgba(190,205,255,.3)"; g.lineWidth = 1; g.stroke(); return; }
      const col = k === 2 ? "#FFC72E" : "#F2F6FF"; g.fillStyle = radial(g, 0, 0, 0, z, [0, col + "88"], [1, col + "00"]); g.fillRect(-z, -z, z * 2, z * 2); g.fillStyle = radial(g, -q * 0.3, -q * 0.35, 0, q * 1.1, [0, "#FFFFFF"], [0.45, col], [1, mix(col, "#000000", 0.35)]); g.beginPath(); if (k === 2) g.arc(0, 0, q, 0, 7); else { g.moveTo(0, -q * 1.1); g.lineTo(q * 1.1, 0); g.lineTo(0, q * 1.1); g.lineTo(-q * 1.1, 0); } g.fill();
    }); });
  }
  const mid = (r: number) => y0 + r * rowH + rowH / 2, vaultY = () => y0 + rowH * (tries() + 0.62);
  /** The carved wall: a stone slab with a groove for every try and a row of cut sockets in each. Painted once per size. */
  function wall() {
    if (vault) return vault; const e = (vault = document.createElement("canvas")); e.width = W * dpr; e.height = H * dpr; const g = e.getContext("2d")!; g.scale(dpr, dpr);
    if (!scenic()) { g.fillStyle = linear(g, 0, 0, 0, H, [0, "#1B2A5C"], [1, "#0A1130"]); g.fillRect(0, 0, W, H); }
    const x = x0 - 15, y = y0 - 9, w = slot * p.len + PEG + 26, h = rowH * (tries() + 1.15) + 16;
    g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = 22 * dpr; g.shadowOffsetY = 8 * dpr; g.fillStyle = "#1A2140"; g.beginPath(); g.roundRect(x, y + 5, w, h, 16); g.fill(); g.shadowColor = "transparent"; g.fillStyle = linear(g, x, y, x + w * 0.4, y + h, [0, "#8792BE"], [0.35, "#66709F"], [1, "#434C78"]); g.beginPath(); g.roundRect(x, y, w, h, 16); g.fill(); g.save(); g.clip(); grit(g, x, y, w, h, 1.6, 6, 0.11);
    g.strokeStyle = "rgba(20,24,60,.35)"; g.lineWidth = 1.2; for (const [a, b, d, q, k, m] of [[0.02, 0.3, 0.1, 0.34, 0.07, 0.42], [0.98, 0.62, 0.9, 0.66, 0.94, 0.73], [0.7, 0, 0.73, 0.03, 0.69, 0.07]]) { g.beginPath(); g.moveTo(x + a * w, y + b * h); g.lineTo(x + d * w, y + q * h); g.lineTo(x + k * w, y + m * h); g.stroke(); } g.restore();
    g.strokeStyle = "rgba(225,235,255,.6)"; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 14); g.stroke();
    const hole = (cx: number, cy: number, R: number) => { g.fillStyle = "rgba(215,228,255,.55)"; g.beginPath(); g.arc(cx, cy + 1.6, R, 0, 7); g.fill(); g.fillStyle = radial(g, cx, cy + R * 0.35, R * 0.1, R, [0, "#3A4371"], [0.7, "#222A50"], [1, "#12183A"]); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); };
    for (let r = 0; r < tries(); r++) { const cy = mid(r), rh = rowH - 5; g.fillStyle = "rgba(225,235,255,.3)"; g.beginPath(); g.roundRect(x0 - 7, cy - rh / 2 + 1.5, slot * p.len + PEG + 10, rh, 10); g.fill(); g.fillStyle = "rgba(26,32,72,.42)"; g.beginPath(); g.roundRect(x0 - 7, cy - rh / 2, slot * p.len + PEG + 10, rh, 10); g.fill(); for (let i = 0; i < p.len; i++) hole(x0 + slot * (i + 0.5), cy, rad * 1.06); }
    // The locked chest at the foot of the wall, where the answer hides.
    const vy = vaultY(), vh = rowH * 0.98; g.fillStyle = "#2A1A08"; g.beginPath(); g.roundRect(x0 - 9, vy - vh / 2 + 3, slot * p.len + PEG + 14, vh, 9); g.fill(); g.fillStyle = linear(g, 0, vy - vh / 2, 0, vy + vh / 2, [0, "#FFDF8C"], [0.4, "#D39A35"], [1, "#8A5A16"]); g.beginPath(); g.roundRect(x0 - 9, vy - vh / 2, slot * p.len + PEG + 14, vh, 9); g.fill(); g.fillStyle = "#4A2A10"; g.beginPath(); g.roundRect(x0 - 4, vy - vh / 2 + 5, slot * p.len + PEG + 4, vh - 10, 6); g.fill();
    for (let i = 0; i < p.len; i++) { const cx = x0 + slot * (i + 0.5); g.fillStyle = "#1E0F05"; g.beginPath(); g.arc(cx, vy, rad * 0.98, 0, 7); g.fill(); }
    const lx = x0 + slot * p.len + PEG / 2 - 2, k = Math.min(1, rowH / 44); g.strokeStyle = "#FFE7A8"; g.lineWidth = 3.4 * k; g.beginPath(); g.arc(lx, vy - 3 * k, 7 * k, Math.PI, 0); g.stroke(); g.fillStyle = linear(g, lx - 10, 0, lx + 10, 0, [0, "#FFE49A"], [1, "#B57A1E"]); g.beginPath(); g.roundRect(lx - 11 * k, vy - 3 * k, 22 * k, 15 * k, 3); g.fill(); g.fillStyle = "#4A2A10"; g.beginPath(); g.arc(lx, vy + 3 * k, 2.6 * k, 0, 7); g.fill(); g.fillRect(lx - 1.2 * k, vy + 3 * k, 2.4 * k, 6 * k);
    return e;
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); prints.at(dpr); c.drawImage(wall(), 0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    if (!over) { const cy = mid(rows.length); c.strokeStyle = "#58E1F2"; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x0 - 7, cy - (rowH - 5) / 2, slot * p.len + PEG + 10, rowH - 5, 10); c.fillStyle = "rgba(88,225,242,.2)"; c.fill(); c.stroke(); }
    for (let r = 0; r <= rows.length && r < tries(); r++) {
      const cy = mid(r), row = rows[r];
      for (let i = 0; i < p.len; i++) { const v = row ? row[i] : over ? -1 : now[i], cx = x0 + slot * (i + 0.5); if (v < 0) continue; const k = row && r === rows.length - 1 ? flip : 1; if (k === 1) prints.gem(c, v, cx, cy, rad); else { c.save(); c.translate(cx, cy); c.scale(Math.max(0.05, k), 1); prints.gem(c, v, 0, 0, rad); c.restore(); } if (api.look.colourblind) { c.font = `700 ${rad * 0.9}px Figtree`; words(c, "ABCDEFGH"[v], cx, cy + 1, "#fff", "rgba(0,0,0,.7)", 3); } }
      if (row) { const [a, b] = mark(code, row); pegs(x0 + slot * p.len + PEG / 2, cy, a, b); }
    }
    // The hidden row, shown at the end.
    const vy = vaultY(); for (let i = 0; i < p.len; i++) { const cx = x0 + slot * (i + 0.5), k = over ? Math.min(1, Math.max(0, reveal * 3 - i * 0.4)) : 0; if (k > 0) prints.gem(c, code[i], cx, vy, rad * 0.9 * k, rad); else { c.font = `700 ${rad * 1.15}px Figtree`; c.fillStyle = "#E7B95A"; c.fillText("?", cx, vy + 1); } }
    // The gems to pick from, each on a stone foot.
    for (const k of keys) {
      prints.put(c, `foot${k.r.toFixed(1)}`, k.x, k.y, k.r * 2.4, k.r * 2.6, (g) => { const R = k.r; g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.ellipse(0, R * 0.8, R * 0.95, R * 0.35, 0, 0, 7); g.fill(); g.fillStyle = "#2F3862"; g.beginPath(); g.arc(0, R * 0.14, R * 0.96, 0, 7); g.fill(); g.fillStyle = linear(g, -R, -R, R, R, [0, "#A5B0DA"], [0.5, "#6B76A6"], [1, "#49527F"]); g.beginPath(); g.arc(0, 0, R * 0.96, 0, 7); g.fill(); g.fillStyle = radial(g, 0, R * 0.2, 0, R * 0.8, [0, "#3A4371"], [1, "#171E42"]); g.beginPath(); g.arc(0, 0, R * 0.78, 0, 7); g.fill(); });
      const used = !p.repeat && !over && now.includes(k.c); c.globalAlpha = used ? 0.28 : 1; prints.gem(c, k.c, k.x, k.y - k.r * 0.06, k.r * 0.8); c.globalAlpha = 1; if (api.look.colourblind) { c.font = `700 ${k.r * 0.6}px Figtree`; words(c, "ABCDEFGH"[k.c], k.x, k.y, "#fff", "rgba(0,0,0,.7)", 3); }
    }
    const full = now.every((v) => v >= 0) && !over;
    slab(c, check.x, check.y, check.w, check.h, 14, full ? "#F0B93A" : S.panel, 1); c.fillStyle = full ? "#3A2404" : S.text; c.font = "700 21px Figtree"; c.fillText("Check", check.x + check.w / 2, check.y + check.h / 2);
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now2: number) { const dt = Math.min(0.05, (now2 - last) / 1000); last = now2; frame = 0; let more = false; if (flip < 1) { flip = Math.min(1, flip + dt * 4); more = true; } if (over && reveal < 1) { reveal = Math.min(1, reveal + dt); more = true; } draw(); if ((more) && !frame) frame = requestAnimationFrame(tick); }
  function put(col: number) { if (over) return; const i = now.indexOf(-1); if (i < 0) return; if (!p.repeat && now.includes(col)) { api.sound("blocked", 0.5); api.notice("Each colour appears once in this code."); return; } now[i] = col; api.tone("pop", 0.8 + col * 0.08, 0.5); api.buzz(4); keep(); wake(); }
  function submit() {
    if (over || now.some((v) => v < 0)) return;
    const row = now as number[], [right, near] = mark(code, row); rows.push(row.slice()); now = Array(p.len).fill(-1); flip = 0; api.notice("");
    api.tone(right ? "chirp" : "click", 1 + right * 0.15, 0.6); if (right + near) api.chime(Math.min(12, right * 2 + near));
    keep(); bar(); wake();
    if (right === p.len) {
      over = true; api.sound("surge"); const y = mid(rows.length - 1); api.burst(W / 2, y, code[0], 1.6); api.reward(code[0], Math.max(1, tries() - rows.length + 1), W / 2, y);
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
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); }, resize: layout, relook() { vault = null; prints.clear(); wake(); },
    demo(): Gesture | null {
      if (over) return null;
      if (now.every((v) => v >= 0)) { idea = null; return [[check.x + check.w / 2, check.y + check.h / 2]]; }
      if (!idea || now.some((v, i) => v >= 0 && v !== idea![i])) { if (now.some((v) => v >= 0)) { const ry = y0 + rows.length * rowH, i = now.findIndex((v) => v >= 0); return [[x0 + slot * (i + 0.5), ry + rowH / 2]]; } idea = fits(); }
      const k = keys.find((q) => q.c === idea![now.indexOf(-1)])!; return [[k.x, k.y]];
    },
  };
}
