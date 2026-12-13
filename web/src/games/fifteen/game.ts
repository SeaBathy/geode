// Slide Tiles: slide the pieces back into place. Tap any tile in line with the gap and the row slides.
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";

/** Size by level: 3 by 3 to begin, 6 by 6 far on, with a smaller one now and then. */
const sizeOf = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.4) : n; return e <= 4 ? 3 : e <= 20 ? 4 : e <= 60 ? 5 : 6; };

export function start(api: Api): Handle {
  const N = sizeOf(api.daily ? 12 : api.level), n = N * N, theme = api.level % 4, gemA = (api.level * 3) % 7, gemB = (gemA + 3) % 7;
  // Shuffled by sliding from the finished board, so it can always be put back.
  const solvedBoard = Array.from({ length: n }, (_, i) => (i + 1) % n);
  const fresh = () => { const b = solvedBoard.slice(); let gap = n - 1, prev = -1; const steps = 30 + N * N * 8; for (let k = 0; k < steps; k++) { const x = gap % N, opts = [gap - N, gap + N, x ? gap - 1 : -1, x < N - 1 ? gap + 1 : -1].filter((j) => j >= 0 && j < n && j !== prev); const j = opts[Math.floor(api.random() * opts.length)]; [b[gap], b[j]] = [b[j], b[gap]]; prev = gap; gap = j; } return b; };
  const valid = (v: any) => v && Array.isArray(v.b) && v.b.length === n && new Set(v.b).size === n && v.b.every((t: any) => Number.isInteger(t) && t >= 0 && t < n) && Number.isInteger(v.moves);
  let b: number[] = valid(api.saved) ? api.saved.b : fresh(), moves: number = valid(api.saved) ? api.saved.moves : 0;
  if (b.every((t, i) => t === solvedBoard[i])) b = fresh();
  let over = false, frame = 0, last = 0, timer = 0, glow = 0;
  const shown = new Map<number, [number, number]>();
  b.forEach((t, i) => shown.set(t, [i % N, Math.floor(i / N)]));

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let dpr = 1, u = 60, ox = 0, oy = 0, art: HTMLCanvasElement | null = null;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 20) / N, (api.height - 20) / N, 110); ox = (api.width - u * N) / 2; oy = (api.height - u * N) / 2; art = null; wake(); }
  /** The picture the tiles make, painted once at full size. */
  function picture() {
    if (art) return art;
    const size = Math.round(u * N * dpr); art = document.createElement("canvas"); art.width = art.height = size; const g = art.getContext("2d")!; g.scale(size / 100, size / 100);
    const sky = g.createLinearGradient(0, 0, 0, 100); sky.addColorStop(0, mix(ramps[gemA][0], "#101830", 0.5)); sky.addColorStop(1, ramps[gemB][1]); g.fillStyle = sky; g.fillRect(0, 0, 100, 100);
    let k = api.level * 17 + 5; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    if (theme === 0) { for (let i = 0; i < 9; i++) { const x = rnd() * 100, h = 30 + rnd() * 50, w = 8 + rnd() * 10, q = ramps[Math.floor(rnd() * 7)]; g.fillStyle = q[1]; g.beginPath(); g.moveTo(x - w, 100); g.lineTo(x, 100 - h); g.lineTo(x + w, 100); g.fill(); g.fillStyle = q[3]; g.beginPath(); g.moveTo(x - w * 0.2, 100); g.lineTo(x, 100 - h * 0.92); g.lineTo(x + w * 0.4, 100); g.fill(); } }
    else if (theme === 1) { g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(70, 26, 12, 0, 7); g.fill(); for (let i = 0; i < 4; i++) { g.fillStyle = mix(ramps[gemA][0], "#000", 0.2 + i * 0.15); g.beginPath(); g.moveTo(0, 100); for (let x = 0; x <= 100; x += 5) g.lineTo(x, 55 + i * 12 + Math.sin(x * 0.08 + i * 2) * (8 - i)); g.lineTo(100, 100); g.fill(); } }
    else if (theme === 2) { for (let i = 0; i < 26; i++) drawGem(g, Math.floor(rnd() * 8), 8 + rnd() * 84, 8 + rnd() * 84, 5 + rnd() * 7); }
    else { for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) { g.fillStyle = ramps[(r + q) % 7][(r * q) % 3 + 1]; g.beginPath(); g.moveTo(q * 17, r * 17 + 8); g.lineTo(q * 17 + 8, r * 17); g.lineTo(q * 17 + 17, r * 17 + 8); g.lineTo(q * 17 + 8, r * 17 + 17); g.fill(); } }
    return art;
  }
  function draw() {
    const S = api.look.scheme, img = picture(), cell = img.width / N;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    c.fillStyle = S.panel; c.beginPath(); c.roundRect(ox - 6, oy - 6, u * N + 12, u * N + 12, 12); c.fill();
    for (const [t, [x, y]] of shown) {
      if (t === 0 && !over) continue;
      const home = (t + n - 1) % n, hx = home % N, hy = Math.floor(home / N), px = ox + x * u, py = oy + y * u, right = b.indexOf(t) === home;
      c.save(); c.beginPath(); c.roundRect(px + 2, py + 2, u - 4, u - 4, u * 0.1); c.clip(); c.drawImage(img, hx * cell, hy * cell, cell, cell, px, py, u, u);
      if (!over) { c.fillStyle = right ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.18)"; c.fillRect(px, py, u, u); c.fillStyle = "rgba(0,0,0,.45)"; c.beginPath(); c.arc(px + u * 0.2, py + u * 0.2, u * 0.15, 0, 7); c.fill(); c.fillStyle = right ? "#FFE27A" : "#fff"; c.font = `700 ${u * 0.18}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${t}`, px + u * 0.2, py + u * 0.21); }
      c.restore();
      if (glow > 0 && over) { c.fillStyle = `rgba(255,255,255,${glow * 0.4})`; c.fillRect(px, py, u, u); }
    }
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; let more = false;
    b.forEach((t, i) => { const want: [number, number] = [i % N, Math.floor(i / N)], at = shown.get(t)!; if (Math.abs(at[0] - want[0]) + Math.abs(at[1] - want[1]) > 0.001) { const k = Math.min(1, dt * (api.look.calm ? 60 : 16)); shown.set(t, [at[0] + (want[0] - at[0]) * k, at[1] + (want[1] - at[1]) * k]); more = true; } else shown.set(t, want); });
    if (glow > 0) { glow = Math.max(0, glow - dt); more = true; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  /** Slides every tile between the one tapped and the gap. */
  function tap(i: number) {
    if (over) return;
    const gap = b.indexOf(0), gx = gap % N, gy = Math.floor(gap / N), x = i % N, y = Math.floor(i / N);
    if (i === gap || (x !== gx && y !== gy)) { api.sound("blocked", 0.4); return; }
    const step = x === gx ? (y > gy ? N : -N) : x > gx ? 1 : -1, before = b.filter((t, k) => t && t === solvedBoard[k]).length;
    for (let at = gap; at !== i; at += step) { [b[at], b[at + step]] = [b[at + step], b[at]]; moves++; }
    const after = b.filter((t, k) => t && t === solvedBoard[k]).length;
    api.tone("click", 0.9 + Math.random() * 0.2, 0.7); api.buzz(4);
    if (after > before) api.tone("pluck", 0.7 + after / n, 0.4);
    api.save({ b, moves }); bar(); wake();
    if (b.every((t, k) => t === solvedBoard[k])) {
      over = true; glow = 1; api.sound("surge"); sfx.made(); jc.ring(api.width / 2, api.height / 2, api.width * 0.4); api.chime(10); api.buzz(20); api.burst(api.width / 2, api.height / 2, gemA, 1.8); api.reward(gemA, N, api.width / 2, api.height / 2);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Moves", `${moves}`]], perfect: moves <= [0, 0, 0, 40, 140, 320, 600][N] }), 1300);
    }
  }
  function bar() { api.status(`${moves} moves`); api.tools([]); }
  canvas.addEventListener("pointerdown", (e) => { if (api.paused) return; const r = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - r.x - ox) / u), y = Math.floor((e.clientY - r.y - oy) / u); if (x >= 0 && y >= 0 && x < N && y < N) tap(y * N + x); });
  layout(); bar();

  // A careful solver for the tests: the shortest way for small boards, a row by row method otherwise.
  const centre = (i: number): [number, number] => [ox + (i % N + 0.5) * u, oy + (Math.floor(i / N) + 0.5) * u];
  let plan: number[] = [];
  function solveSmall(): number[] {
    const key = (a: number[]) => a.join(","), goal = key(solvedBoard), seen = new Map<string, string | null>([[key(b), null]]), q = [b.slice()], moveOf = new Map<string, number>();
    for (let h = 0; h < q.length && q.length < 400000; h++) {
      const a = q[h], g = a.indexOf(0), x = g % N, k = key(a);
      if (k === goal) { const out: number[] = []; let at: string | null = k; while (seen.get(at!) !== null) { out.unshift(moveOf.get(at!)!); at = seen.get(at!)!; } return out; }
      for (const j of [g - N, g + N, x ? g - 1 : -1, x < N - 1 ? g + 1 : -1]) { if (j < 0 || j >= n) continue; const t = a.slice(); [t[g], t[j]] = [t[j], t[g]]; const tk = key(t); if (!seen.has(tk)) { seen.set(tk, k); moveOf.set(tk, j); q.push(t); } }
    }
    return [];
  }
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); jc.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      if (N === 3) { if (!plan.length) plan = solveSmall(); const j = plan.shift(); return j === undefined ? null : [centre(j)]; }
      // Bigger boards: undo the shuffle is unknown, so show honest progress by moving the gap towards the most out-of-place tile.
      const g = b.indexOf(0), wrong = b.map((t, k) => (t && t !== solvedBoard[k] ? k : -1)).filter((k) => k >= 0), x = g % N, y = Math.floor(g / N);
      const target = wrong[0] ?? g, tx = target % N, ty = Math.floor(target / N);
      return [centre(tx !== x ? y * N + tx : ty * N + x)];
    },
  };
}
