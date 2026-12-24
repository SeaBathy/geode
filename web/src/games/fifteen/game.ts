// Slide Tiles: slide the pieces back into place. Tap any tile in line with the gap and the row slides.
import { frameNow } from "../../arcade/clock";
import { type C, Prints, linear, radial, shape, wood } from "../../arcade/paint";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";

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
  let dpr = 1, u = 60, ox = 0, oy = 0, art: HTMLCanvasElement | null = null, base: HTMLCanvasElement | null = null;
  const prints = new Prints();
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; base = null; prints.clear(); u = Math.min((api.width - 38) / N, (api.height - 38) / N, N === 3 ? 170 : 120); ox = (api.width - u * N) / 2; oy = (api.height - u * N) / 2; art = null; wake(); }
  /** The picture the tiles make, painted once at full size: a lake with crystals, a castle by night, balloons, or a reef. */
  function picture() {
    if (art) return art;
    const size = Math.round(u * N * dpr); art = document.createElement("canvas"); art.width = art.height = size; const g = art.getContext("2d")!; g.scale(size / 100, size / 100);
    let k = api.level * 17 + 5; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647); [lake, castle, balloons, reef][theme](g, rnd); return art;
  }
  const hills = (g: C, y: number, amp: number, f: number, p: number, col: string | CanvasGradient) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 101); for (let x = 0; x <= 100; x += 2) g.lineTo(x, y - amp * Math.sin(x * f + p) - amp * 0.4 * Math.sin(x * f * 2.7 + p * 2)); g.lineTo(100, 101); g.fill(); };
  const cloud = (g: C, x: number, y: number, z: number, col = "#ffffff") => { g.fillStyle = col; g.beginPath(); for (const [a, b, r] of [[-1.1, 0.1, 0.6], [-0.4, -0.35, 0.8], [0.45, -0.2, 0.7], [1.1, 0.12, 0.5]]) { g.moveTo(x + a * z + r * z, y + b * z); g.arc(x + a * z, y + b * z, r * z, 0, 7); } g.fill(); };
  function spike(g: C, x: number, y: number, w: number, h: number, q: string[], lean = 0) { const t = x + lean; shape(g, [[x - w, y], [t - w * 0.8, y - h * 0.8], [t, y - h], [x - w * 0.1, y]]); g.fillStyle = linear(g, 0, y - h, 0, y, [0, q[3]], [0.35, q[2]], [1, q[1]]); g.fill(); shape(g, [[x - w * 0.1, y], [t, y - h], [t + w * 0.8, y - h * 0.72], [x + w, y]]); g.fillStyle = linear(g, 0, y - h, 0, y, [0, q[1]], [1, q[0]]); g.fill(); g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 0.4; g.beginPath(); g.moveTo(t, y - h); g.lineTo(x - w * 0.1, y); g.stroke(); }
  function lake(g: C, rnd: () => number) {
    g.fillStyle = linear(g, 0, 0, 0, 62, [0, "#3B2A7E"], [0.35, "#8A4AA8"], [0.7, "#F07F86"], [1, "#FFD08A"]); g.fillRect(0, 0, 100, 100); g.fillStyle = radial(g, 64, 48, 0, 34, [0, "#FFF6C8"], [0.22, "#FFE7A0"], [0.24, "rgba(255,220,140,.55)"], [1, "rgba(255,200,120,0)"]); g.fillRect(0, 0, 100, 62);
    for (const [x, y, z] of [[20, 18, 5], [80, 12, 4], [48, 28, 3]]) cloud(g, x, y, z, "rgba(255,205,205,.6)");
    for (const [x, h, w] of [[12, 30, 26], [40, 22, 22], [88, 34, 28]]) { shape(g, [[x - w, 62], [x, 62 - h], [x + w, 62]]); g.fillStyle = linear(g, x - w, 0, x + w, 0, [0, "#7A5AB4"], [0.5, "#8D66C0"], [0.51, "#543A92"], [1, "#43307E"]); g.fill(); shape(g, [[x - w * 0.24, 62 - h * 0.76], [x, 62 - h], [x + w * 0.24, 62 - h * 0.76], [x + w * 0.08, 62 - h * 0.7], [x, 62 - h * 0.78], [x - w * 0.1, 62 - h * 0.69]]); g.fillStyle = "#FFEFF2"; g.fill(); }
    g.fillStyle = linear(g, 0, 60, 0, 100, [0, "#F49A92"], [0.3, "#A65AA6"], [1, "#2E2C7C"]); g.fillRect(0, 61, 100, 40); for (let i = 0; i < 34; i++) { const y = 62 + rnd() * 36, near = Math.abs(rnd() - 0.5) * 30; g.fillStyle = `rgba(255,236,180,${0.25 + rnd() * 0.45})`; g.fillRect(64 + (rnd() < 0.5 ? -near : near) - 4, y, 3 + rnd() * 8, 0.5); }
    for (let i = 0; i < 7; i++) { const left = i < 4, x = left ? 2 + i * 9 : 74 + (i - 4) * 11; spike(g, x, 101, 4 + rnd() * 2.6, 20 + rnd() * 24 - (left ? i * 3 : (6 - i) * 4), ramps[[gemA, gemB, 3, 6, 0, gemA, 1][i] % 7], (rnd() - 0.5) * 7); }
  }
  function castle(g: C, rnd: () => number) {
    g.fillStyle = linear(g, 0, 0, 0, 100, [0, "#0E1C52"], [0.5, "#27519A"], [1, "#5FA0C8"]); g.fillRect(0, 0, 100, 100); for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(255,255,230,${0.4 + rnd() * 0.6})`; const z = 0.3 + rnd() * 0.6; g.beginPath(); g.arc(rnd() * 100, rnd() * 55, z, 0, 7); g.fill(); }
    g.fillStyle = radial(g, 76, 22, 8, 26, [0, "rgba(255,245,200,.55)"], [1, "rgba(255,245,200,0)"]); g.fillRect(40, 0, 60, 60); g.fillStyle = "#FFF4CC"; g.beginPath(); g.arc(76, 22, 10, 0, 7); g.fill(); g.fillStyle = "rgba(225,200,140,.55)"; for (const [x, y, r] of [[73, 19, 2.2], [80, 24, 1.6], [76, 28, 1.2]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    hills(g, 66, 5, 0.07, 1, "#2C5C8E"); hills(g, 74, 5, 0.06, 3.4, "#1F4A6E");
    const tower = (x: number, y: number, w: number, h: number, roof: string) => { g.fillStyle = linear(g, x - w, 0, x + w, 0, [0, "#E9DDF2"], [0.45, "#C2B3DA"], [1, "#6E5E96"]); g.fillRect(x - w, y - h, w * 2, h); shape(g, [[x - w * 1.35, y - h], [x, y - h - w * 3.2], [x + w * 1.35, y - h]]); g.fillStyle = linear(g, x - w, 0, x + w, 0, [0, mix(roof, "#ffffff", 0.35)], [0.5, roof], [1, mix(roof, "#000000", 0.45)]); g.fill(); g.strokeStyle = "#3A2A50"; g.lineWidth = 0.4; g.beginPath(); g.moveTo(x, y - h - w * 3.2); g.lineTo(x, y - h - w * 3.2 - 5); g.stroke(); g.fillStyle = "#FFCE4A"; shape(g, [[x, y - h - w * 3.2 - 5], [x + 4, y - h - w * 3.2 - 3.6], [x, y - h - w * 3.2 - 2.2]]); g.fill(); g.fillStyle = "#FFD76A"; for (let q = 0; q < h / 9 - 0.6; q++) { g.beginPath(); g.roundRect(x - 1, y - h + 3 + q * 9, 2, 4, 1); g.fill(); } };
    const roof = ramps[gemA][1], roof2 = ramps[gemB][1]; tower(24, 78, 4, 26, roof2); tower(56, 78, 4, 30, roof2); g.fillStyle = linear(g, 20, 0, 60, 0, [0, "#D9CCE8"], [1, "#8474AC"]); g.fillRect(22, 58, 36, 22); for (let x = 22; x < 58; x += 5) g.fillRect(x, 55.4, 3, 3); tower(33, 80, 5, 40, roof); tower(47, 80, 5.5, 32, roof); g.fillStyle = "#4A2E24"; g.beginPath(); g.moveTo(35.5, 80); g.lineTo(35.5, 71); g.arc(40, 71, 4.5, Math.PI, 0); g.lineTo(44.5, 80); g.fill(); g.fillStyle = "#FFD76A"; for (const x of [27, 53]) { g.beginPath(); g.arc(x, 66, 1.4, 0, 7); g.fill(); }
    hills(g, 83, 4, 0.05, 0.6, linear(g, 0, 78, 0, 100, [0, "#3E8E62"], [1, "#123F3C"])); g.strokeStyle = "#E8CF9A"; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 80); g.bezierCurveTo(42, 88, 66, 88, 58, 102); g.stroke();
    for (const [x, y, z] of [[8, 98, 11], [18, 101, 8], [78, 97, 12], [90, 100, 15], [69, 101, 7]]) for (let q = 0; q < 3; q++) { shape(g, [[x - z * (0.5 - q * 0.1), y - q * z * 0.42], [x, y - z * 0.8 - q * z * 0.42], [x + z * (0.5 - q * 0.1), y - q * z * 0.42]]); g.fillStyle = linear(g, x - z / 2, 0, x + z / 2, 0, [0, "#2F8A6A"], [1, "#0C3836"]); g.fill(); }
  }
  function balloons(g: C, rnd: () => number) {
    g.fillStyle = linear(g, 0, 0, 0, 80, [0, "#2F8FE0"], [0.6, "#8FD0F5"], [1, "#FFF1C8"]); g.fillRect(0, 0, 100, 100); for (const [x, y, z] of [[14, 14, 5], [84, 30, 6], [52, 52, 5], [40, 8, 3]]) { cloud(g, x, y + 0.8, z, "rgba(120,170,210,.5)"); cloud(g, x, y, z); }
    hills(g, 70, 4, 0.06, 2, "#8CC7A4"); hills(g, 78, 5, 0.05, 0.4, linear(g, 0, 70, 0, 95, [0, "#7CC94E"], [1, "#3E9A3A"])); for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? "rgba(255,226,90,.75)" : "rgba(220,90,120,.6)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(52 + i * 5, 80 + i); g.quadraticCurveTo(66 + i * 5, 88, 60 + i * 8, 101); g.stroke(); } hills(g, 91, 3, 0.09, 4, linear(g, 0, 86, 0, 101, [0, "#4FA03A"], [1, "#1F6630"]));
    const one = (x: number, y: number, R: number, a: number, b: number) => { g.strokeStyle = "#6B4A2A"; g.lineWidth = R * 0.035; for (const q of [-0.5, 0.5]) { g.beginPath(); g.moveTo(x + q * R * 0.9, y + R * 0.75); g.lineTo(x + q * R * 0.34, y + R * 1.5); g.stroke(); } g.save(); g.beginPath(); g.moveTo(x - R * 0.3, y + R * 1.18); g.bezierCurveTo(x - R * 1.35, y + R * 0.3, x - R * 1.1, y - R, x, y - R); g.bezierCurveTo(x + R * 1.1, y - R, x + R * 1.35, y + R * 0.3, x + R * 0.3, y + R * 1.18); g.closePath(); g.clip(); g.fillStyle = ramps[a][1]; g.fillRect(x - R * 2, y - R * 2, R * 4, R * 4); g.fillStyle = ramps[b][2]; for (const q of [0.92, 0.36]) { g.beginPath(); g.ellipse(x, y + R * 0.08, R * q, R * 1.14, 0, 0, 7); g.ellipse(x, y + R * 0.08, R * (q - 0.28), R * 1.14, 0, 0, 7, true); g.fill("evenodd"); } g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(x - R * 2, y + R * 0.02, R * 4, R * 0.16); g.fillStyle = radial(g, x - R * 0.4, y - R * 0.45, R * 0.1, R * 1.7, [0, "rgba(255,255,255,.5)"], [0.35, "rgba(255,255,255,0)"], [1, "rgba(30,0,60,.55)"]); g.fillRect(x - R * 2, y - R * 2, R * 4, R * 4); g.restore(); g.fillStyle = linear(g, x - R * 0.2, 0, x + R * 0.2, 0, [0, "#C98B4A"], [1, "#6B3F1C"]); g.beginPath(); g.roundRect(x - R * 0.2, y + R * 1.42, R * 0.4, R * 0.32, R * 0.06); g.fill(); };
    one(74, 58, 8, 1, 4); one(18, 46, 11, gemB % 6, 4); one(52, 30, 19, gemA % 6 === 4 ? 2 : gemA % 6, (gemA + 4) % 7); void rnd;
  }
  function reef(g: C, rnd: () => number) {
    g.fillStyle = linear(g, 0, 0, 0, 100, [0, "#7FE6E8"], [0.35, "#22A6CE"], [1, "#0B3E86"]); g.fillRect(0, 0, 100, 100); for (let i = 0; i < 5; i++) { shape(g, [[8 + i * 20, -2], [18 + i * 20, -2], [4 + i * 22, 90], [-14 + i * 22, 90]]); g.fillStyle = "rgba(255,255,255,.13)"; g.fill(); }
    hills(g, 88, 3, 0.07, 1.5, linear(g, 0, 82, 0, 101, [0, "#FFE7A8"], [1, "#C99A56"])); const branch = (x: number, y: number, l: number, a: number, n: number, col: string) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.strokeStyle = col; g.lineCap = "round"; g.lineWidth = 0.7 + n * 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); if (n) for (const q of [-0.5, 0.45]) branch(X, Y, l * 0.74, a + q + (rnd() - 0.5) * 0.3, n - 1, col); };
    branch(12, 94, 13, -1.6, 4, "#E0437A"); branch(88, 95, 14, -1.5, 4, "#F08A2C"); branch(30, 98, 8, -1.7, 3, "#8A4FD6"); branch(70, 98, 7, -1.4, 3, "#F2C230");
    const fish = (x: number, y: number, R: number, q: number, w: number, way: number) => { g.save(); g.translate(x, y); g.scale(way, 1); shape(g, [[-R * 0.8, 0], [-R * 1.7, -R * 0.7], [-R * 1.45, 0], [-R * 1.7, R * 0.7]]); g.fillStyle = ramps[w][1]; g.fill(); g.beginPath(); g.moveTo(-R * 0.4, -R * 0.5); g.quadraticCurveTo(0, -R * 1.25, R * 0.5, -R * 0.5); g.fill(); g.save(); g.beginPath(); g.ellipse(0, 0, R, R * 0.66, 0, 0, 7); g.clip(); g.fillStyle = linear(g, 0, -R * 0.7, 0, R * 0.7, [0, ramps[q][2]], [0.6, ramps[q][1]], [1, ramps[q][0]]); g.fillRect(-R, -R, R * 2, R * 2); g.fillStyle = ramps[w][3]; g.fillRect(R * 0.2, -R, R * 0.17, R * 2); g.fillRect(-R * 0.35, -R, R * 0.17, R * 2); g.restore(); g.fillStyle = "#fff"; g.beginPath(); g.arc(R * 0.6, -R * 0.12, R * 0.17, 0, 7); g.fill(); g.fillStyle = "#102040"; g.beginPath(); g.arc(R * 0.64, -R * 0.12, R * 0.09, 0, 7); g.fill(); g.restore(); };
    fish(52, 44, 16, 4, 2, 1); fish(22, 24, 8, 5, 3, 1); fish(78, 66, 9, 2, 4, -1); fish(82, 18, 7, 1, 4, -1); fish(26, 66, 6, 3, 4, 1); for (let i = 0; i < 16; i++) { const x = 40 + rnd() * 30, y = rnd() * 90, R = 0.6 + rnd() * 1.7; g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 0.35; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.fillStyle = "rgba(255,255,255,.3)"; g.fill(); }
  }
  /** The box the tiles slide in: a dark well in a polished wooden frame with brass pins. */
  function box() {
    if (base) return base; base = document.createElement("canvas"); base.width = api.width * dpr; base.height = api.height * dpr; const g = base.getContext("2d")!; g.scale(dpr, dpr); const m = 15, n = u * N, x = ox - m, y = oy - m, z = n + m * 2;
    g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = 22 * dpr; g.shadowOffsetY = 8 * dpr; g.fillStyle = "#3A160A"; g.beginPath(); g.roundRect(x, y + 5, z, z, 13); g.fill(); g.shadowColor = "transparent"; g.save(); g.beginPath(); g.roundRect(x, y, z, z, 13); g.clip(); wood(g, x, y, z, z, "#B5622C", 1.2, 12); g.fillStyle = linear(g, x, y, x + z * 0.6, y + z, [0, "rgba(255,235,200,.5)"], [0.35, "rgba(255,235,200,.05)"], [1, "rgba(30,5,0,.45)"]); g.fillRect(x, y, z, z); g.restore();
    g.fillStyle = "#1D0E08"; g.beginPath(); g.roundRect(ox - 4, oy - 4, n + 8, n + 8, 7); g.fill(); g.strokeStyle = "rgba(255,220,170,.45)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(ox + 2, oy + n + 4.5); g.lineTo(ox + n - 2, oy + n + 4.5); g.stroke();
    for (const [a, b] of [[x + 7, y + 7], [x + z - 7, y + 7], [x + 7, y + z - 7], [x + z - 7, y + z - 7]]) { g.fillStyle = radial(g, a - 1, b - 1, 0, 4, [0, "#FFF2C0"], [0.5, "#D9A441"], [1, "#7A5210"]); g.beginPath(); g.arc(a, b, 3.6, 0, 7); g.fill(); } return base;
  }
  /** One tile: its part of the picture on a thick block, lit along the top, with a small number plate. */
  function tile(t: number, right: boolean) {
    const img = picture(), cell = img.width / N, home = (t + n - 1) % n, z = u - 3, R = u * 0.075;
    return (g: C) => {
      g.translate(-u / 2, -u / 2); g.fillStyle = "#6B3516"; g.beginPath(); g.roundRect(1.5, 3.5, z, z, R); g.fill(); g.save(); g.beginPath(); g.roundRect(1.5, 1.5, z, z - 1.5, R); g.clip(); g.drawImage(img, (home % N) * cell, Math.floor(home / N) * cell, cell, cell, 0, 0, u, u); g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(0, 1.5, u, 1.8); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(1.5, 0, 1.8, u); g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(0, u - 5, u, 3.5); g.fillRect(u - 3.6, 0, 2.2, u); g.restore();
      const b = Math.max(9, u * 0.145), x = b + 5, y = b + 5; g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.arc(x, y + 1.5, b, 0, 7); g.fill(); g.fillStyle = right ? linear(g, 0, y - b, 0, y + b, [0, "#FFE9A0"], [1, "#D9942A"]) : linear(g, 0, y - b, 0, y + b, [0, "#FFFFFF"], [1, "#D8CDB8"]); g.beginPath(); g.arc(x, y, b, 0, 7); g.fill(); g.fillStyle = "#3A1E08"; g.font = `700 ${b * 1.15}px Figtree`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(`${t}`, x, y + b * 0.06);
    };
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); prints.at(dpr); c.drawImage(box(), 0, 0, api.width, api.height);
    if (over) { c.drawImage(picture(), ox, oy, u * N, u * N); if (glow > 0) { c.fillStyle = `rgba(255,255,255,${glow * 0.5})`; c.fillRect(ox, oy, u * N, u * N); } return; }
    for (const [t, [x, y]] of shown) { if (!t) continue; const right = b.indexOf(t) === (t + n - 1) % n; prints.put(c, `t${t} ${right ? 1 : 0}`, ox + (x + 0.5) * u, oy + (y + 0.5) * u, u, u + 2, tile(t, right)); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; let more = false;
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
