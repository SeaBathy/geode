// Guess It!: hold the phone to your forehead. Your friends act out or describe the word; you guess as many as you can in a minute.
import { frameNow } from "../../arcade/clock";
import { slab } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { type C, Prints, linear, radial, shape, star, wood, words as inked } from "../../arcade/paint";
import { person } from "../../arcade/people";
import { CATEGORIES, CATEGORY_NAMES } from "../outsider/words";

type Phase = "pick" | "ready" | "count" | "play" | "done";
interface Button { x: number; y: number; w: number; h: number; label: string; act: () => void; gem?: number; pile?: boolean }
const ROUND = 60;

export function start(api: Api): Handle {
  let phase: Phase = "pick", category = "", deck: string[] = [], at = 0, left = ROUND, count = 3, got: string[] = [], passed: string[] = [], over = false, timer = 0, clock = 0, flash = 0, flashGood = true, buttons: Button[] = [], frame = 0, last = 0;
  // A round in progress comes back at the Ready screen, with its words, score and time left.
  const kept = api.saved as any;
  if (kept && typeof kept.category === "string" && Array.isArray(kept.deck) && kept.deck.every((w: unknown) => typeof w === "string") && kept.deck.length && Number.isInteger(kept.at) && Array.isArray(kept.got) && Array.isArray(kept.passed) && Number.isInteger(kept.left) && kept.left > 0) {
    ({ category, deck, at, got, passed, left } = kept); at %= deck.length; phase = "ready";
  }
  const keep = () => api.save({ category, deck, at, got, passed, left });
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 600, dpr = 1, house: HTMLCanvasElement | null = null; const prints = new Prints();
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; house = null; prints.clear(); draw(); }
  function shuffle(a: string[]) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(api.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function choose(cat: string) { category = cat; deck = shuffle(cat === "Mixed" ? CATEGORY_NAMES.flatMap((n) => CATEGORIES[n]) : CATEGORIES[cat].slice()); at = 0; left = ROUND; got = []; passed = []; phase = "ready"; api.sound("select", 0.5); keep(); draw(); }
  function begin() { phase = "count"; count = 3; api.tone("click", 1, 0.5); clearInterval(clock); clock = window.setInterval(() => { if (api.paused) return; count--; if (count > 0) { api.tone("click", 1 + (3 - count) * 0.1, 0.5); draw(); return; } clearInterval(clock); play(); }, 1000); draw(); }
  function play() { phase = "play"; api.tone("rise", 1, 0.6); clock = window.setInterval(() => { if (api.paused) return; left--; if (left <= 5 && left > 0) api.tone("click", 1.6, 0.5); if (left <= 0) finish(); else if (left % 5 === 0) keep(); draw(); }, 1000); draw(); }
  function answer(good: boolean) {
    if (phase !== "play") return; (good ? got : passed).push(deck[at]); at = (at + 1) % deck.length; flash = 1; flashGood = good;
    keep();
    if (good) { api.tone("sparkle", 1 + Math.min(1, got.length * 0.05), 0.7); api.buzz(20); } else { api.tone("whoosh", 0.7, 0.5); api.buzz(8); }
    wake();
  }
  function finish() {
    clearInterval(clock); if (over) return; over = true; phase = "done"; api.sound("surge"); draw();
    timer = window.setTimeout(() => api.end({ won: false, title: `${got.length} guessed!`, text: got.length ? `Got: ${got.join(", ")}.` : "Nothing this time. Try again!", figures: [["Guessed", `${got.length}`], ["Passed", `${passed.length}`], ["Category", category]] }), 900);
  }
  function text(t: string, y: number, size: number, colour: string, weight = 700, wide = Math.min(W - 40, 620)) {
    c.font = `${weight} ${size}px Figtree`; c.fillStyle = colour; const words = t.split(" "), lines: string[] = []; let line = "";
    for (const w of words) { const tryLine = line ? `${line} ${w}` : w; if (c.measureText(tryLine).width > wide && line) { lines.push(line); line = w; } else line = tryLine; } lines.push(line);
    lines.forEach((l, i) => c.fillText(l, W / 2, y + (i - (lines.length - 1) / 2) * size * 1.15)); return y + lines.length * size * 0.65;
  }
  /** The stage: red curtains tied back, a gold fringe, footlights and bare boards under a spotlight. */
  function theatre() {
    if (house) return house; house = document.createElement("canvas"); house.width = W * dpr; house.height = H * dpr; const g = house.getContext("2d")!; g.scale(dpr, dpr); const floor = H * 0.8, side = Math.min(W * 0.17, 150);
    g.fillStyle = radial(g, W / 2, H * 0.4, 10, Math.max(W, H) * 0.62, [0, "#3E5BB8"], [0.45, "#22327C"], [1, "#0C1238"]); g.fillRect(0, 0, W, floor); g.fillStyle = "rgba(255,236,170,.7)"; for (const [x, y, z] of [[0.3, 0.2, 5], [0.72, 0.16, 7], [0.24, 0.46, 4], [0.8, 0.42, 5], [0.6, 0.62, 4], [0.36, 0.68, 5]]) { star(g, x * W, y * H, z); g.fill(); }
    g.save(); g.beginPath(); g.rect(0, floor, W, H - floor); g.clip(); wood(g, 0, floor, W, H - floor, "#A4602C", 1.3, 5); for (let i = -9; i <= 9; i++) { g.strokeStyle = "rgba(50,20,0,.5)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(W / 2 + i * W * 0.07, floor); g.lineTo(W / 2 + i * W * 0.13, H); g.stroke(); } g.fillStyle = linear(g, 0, floor, 0, H, [0, "rgba(20,5,0,.55)"], [0.3, "rgba(20,5,0,0)"], [1, "rgba(20,5,0,.4)"]); g.fillRect(0, floor, W, H - floor); g.restore();
    shape(g, [[W * 0.42, 0], [W * 0.58, 0], [W * 0.96, floor + 26], [W * 0.04, floor + 26]]); g.fillStyle = linear(g, 0, 0, 0, floor, [0, "rgba(255,246,200,.34)"], [1, "rgba(255,246,200,.05)"]); g.fill(); g.fillStyle = "rgba(255,240,180,.35)"; g.beginPath(); g.ellipse(W / 2, floor + 26, W * 0.4, 22, 0, 0, 7); g.fill();
    // Curtains: folds are light and dark bands that lean in to the tie.
    for (const s2 of [-1, 1]) { g.save(); g.translate(s2 < 0 ? 0 : W, 0); g.scale(-s2, 1); const n = 6; for (let i = n - 1; i >= 0; i--) { const x0 = (i / n) * side * 1.25, x1 = ((i + 1.15) / n) * side * 1.25, tie = floor * 0.62; g.fillStyle = linear(g, x0, 0, x1, 0, [0, "#6E0F1E"], [0.35, "#D4303F"], [0.6, "#B01F30"], [1, "#5A0A18"]); g.beginPath(); g.moveTo(x0, 0); g.lineTo(x1, 0); g.bezierCurveTo(x1, tie * 0.6, x1 * 0.5, tie * 0.8, x1 * 0.46, tie); g.bezierCurveTo(x1 * 0.5, tie * 1.2, x1 * 0.86, floor * 0.9, x1 * 0.86, floor + 14); g.lineTo(x0 * 0.86, floor + 14); g.bezierCurveTo(x0 * 0.86, floor * 0.9, x0 * 0.5, tie * 1.2, x0 * 0.46, tie); g.bezierCurveTo(x0 * 0.5, tie * 0.8, x0, tie * 0.6, x0, 0); g.fill(); } g.fillStyle = linear(g, 0, floor * 0.6, 0, floor * 0.64, [0, "#FFE49A"], [1, "#B57A1E"]); g.beginPath(); g.roundRect(-4, floor * 0.6, side * 0.66, 12, 6); g.fill(); g.restore(); }
    const nv = Math.max(5, Math.round(W / 78)), vw = W / nv, vh = Math.min(38, H * 0.08); for (let i = 0; i < nv; i++) { g.fillStyle = linear(g, i * vw, 0, (i + 1) * vw, 0, [0, "#7A1022"], [0.4, "#D93445"], [1, "#6A0C1C"]); g.beginPath(); g.moveTo(i * vw, 0); g.lineTo((i + 1) * vw, 0); g.lineTo((i + 1) * vw, vh * 0.55); g.quadraticCurveTo((i + 0.5) * vw, vh * 1.55, i * vw, vh * 0.55); g.fill(); g.strokeStyle = "#F0C050"; g.lineWidth = 3.5; g.beginPath(); g.moveTo(i * vw, vh * 0.55); g.quadraticCurveTo((i + 0.5) * vw, vh * 1.55, (i + 1) * vw, vh * 0.55); g.stroke(); }
    return house;
  }
  /** What a pile of words is about, drawn small, about 1 unit across. */
  function sign(g: C, i: number) {
    const dot = (x: number, y: number, a: number, b = a, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); }, box = (x: number, y: number, w: number, h: number, r2 = 0.05) => { g.beginPath(); g.roundRect(x, y, w, h, r2); g.fill(); }, line = (col: string, w: number, ...p: number[]) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.beginPath(); for (let q = 0; q < p.length; q += 2) g.lineTo(p[q], p[q + 1]); g.stroke(); }, ink = (col: string) => { g.fillStyle = col; };
    if (i === 0) { ink("#C9762E"); dot(0, 0.02, 0.44); dot(-0.33, -0.3, 0.14); dot(0.33, -0.3, 0.14); ink("#F0A850"); dot(0, 0.05, 0.31); ink("#2A1810"); dot(-0.12, -0.02, 0.05); dot(0.12, -0.02, 0.05); dot(0, 0.12, 0.07, 0.05); line("#2A1810", 0.03, -0.08, 0.21, 0, 0.17, 0.08, 0.21); }
    else if (i === 1) { shape(g, [[-0.42, -0.28], [0.42, -0.28], [0, 0.48]]); ink("#F6C24A"); g.fill(); ink("#B86A28"); box(-0.46, -0.4, 0.92, 0.17, 0.08); ink("#D8352E"); dot(-0.16, -0.08, 0.09); dot(0.17, -0.06, 0.09); dot(0, 0.18, 0.08); }
    else if (i === 2) { ink("#F3E3C2"); box(-0.32, -0.08, 0.64, 0.5); shape(g, [[-0.48, -0.04], [0, -0.46], [0.48, -0.04]]); ink("#C8402F"); g.fill(); ink("#6B3F1C"); box(-0.09, 0.12, 0.18, 0.3, 0.02); ink("#6FC3F2"); box(-0.27, 0.04, 0.13, 0.13, 0.02); box(0.14, 0.04, 0.13, 0.13, 0.02); }
    else if (i === 3) { ink("#7CC4F2"); box(-0.46, -0.36, 0.92, 0.72, 0.1); ink("#F5DE9A"); dot(0, 0.36, 0.5, 0.16); line("#8A5A2A", 0.08, 0.02, 0.3, -0.03, 0, 0.04, -0.12); ink("#2E9A50"); for (const t of [-0.6, 0.3, 1.1, 2.4]) { g.save(); g.translate(0.04, -0.14); g.rotate(t); dot(0.17, 0, 0.18, 0.06); g.restore(); } }
    else if (i === 4) { ink("#FFFFFF"); dot(-0.22, -0.2, 0.2); dot(0.22, -0.2, 0.2); dot(0, -0.28, 0.24); box(-0.27, -0.14, 0.54, 0.42, 0.04); ink("#D9DEE8"); box(-0.27, 0.14, 0.54, 0.16, 0.03); }
    else if (i === 5) { ink("#FFFFFF"); dot(0, 0, 0.42); ink("#22252E"); g.beginPath(); for (let q = 0; q < 5; q++) { const a = (q / 5) * 6.283 - 1.57; g.lineTo(Math.cos(a) * 0.16, Math.sin(a) * 0.16); } g.fill(); for (let q = 0; q < 5; q++) { const a = (q / 5) * 6.283 - 1.57; line("#22252E", 0.035, Math.cos(a) * 0.16, Math.sin(a) * 0.16, Math.cos(a) * 0.29, Math.sin(a) * 0.29); dot(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.07); } }
    else if (i === 6) { ink("#FFC93C"); star(g, -0.12, -0.12, 0.38, 0.68, 9); g.fill(); ink("#FFE48A"); dot(-0.12, -0.12, 0.2); ink("#FFFFFF"); dot(0.02, 0.2, 0.18); dot(0.24, 0.16, 0.2); dot(0.38, 0.24, 0.12); box(-0.1, 0.2, 0.56, 0.17, 0.08); }
    else if (i === 7) { ink("#D8352E"); box(-0.46, -0.06, 0.92, 0.28, 0.1); g.beginPath(); g.moveTo(-0.28, -0.04); g.lineTo(-0.16, -0.3); g.lineTo(0.16, -0.3); g.lineTo(0.3, -0.04); g.fill(); ink("#BFE6FF"); g.beginPath(); g.moveTo(-0.19, -0.05); g.lineTo(-0.11, -0.23); g.lineTo(0.12, -0.23); g.lineTo(0.2, -0.05); g.fill(); ink("#20242E"); dot(-0.24, 0.23, 0.12); dot(0.25, 0.23, 0.12); ink("#C9D0DA"); dot(-0.24, 0.23, 0.05); dot(0.25, 0.23, 0.05); }
    else if (i === 8) { ink("#2B2F3C"); dot(0, 0.24, 0.48, 0.12); box(-0.26, -0.36, 0.52, 0.6, 0.05); ink("#D8352E"); box(-0.26, 0.04, 0.52, 0.12, 0); }
    else if (i === 9) { ink("#FFD23F"); dot(0, 0, 0.42); ink("#4A2E00"); dot(-0.14, -0.1, 0.055, 0.08); dot(0.14, -0.1, 0.055, 0.08); g.beginPath(); g.moveTo(-0.23, 0.07); g.quadraticCurveTo(0, 0.42, 0.23, 0.07); g.quadraticCurveTo(0, 0.16, -0.23, 0.07); g.fill(); }
    else if (i === 10) { ink("#58C98A"); dot(0.08, -0.34, 0.11); line("#58C98A", 0.13, 0.04, -0.18, -0.04, 0.08); line("#58C98A", 0.09, -0.04, 0.08, 0.16, 0.2, 0.1, 0.42); line("#58C98A", 0.09, -0.04, 0.08, -0.16, 0.26, -0.36, 0.26); line("#58C98A", 0.08, 0.04, -0.16, 0.22, 0, 0.36, -0.08); line("#58C98A", 0.08, 0.02, -0.16, -0.18, -0.12, -0.24, 0.04); }
    else { for (const [q, x, y] of [[0, -0.2, 0.08], [2, 0.2, 0.08], [4, 0, -0.2]]) { ink(ramps[q][1]); star(g, x, y, 0.25, 0.5); g.fill(); } }
  }
  const card = (x: number, y: number, w: number, h: number, tone = "#FFF8E6") => prints.put(c, `card${tone}${w | 0} ${h | 0}`, x + w / 2, y + h / 2, w + 36, h + 36, (g) => { g.translate(-w / 2, -h / 2); g.shadowColor = "rgba(0,0,10,.6)"; g.shadowBlur = 14 * dpr; g.shadowOffsetY = 6 * dpr; g.fillStyle = mix(tone, "#6A4A20", 0.45); g.beginPath(); g.roundRect(0, 4, w, h, 14); g.fill(); g.shadowColor = "transparent"; g.fillStyle = linear(g, 0, 0, w * 0.3, h, [0, mix(tone, "#ffffff", 0.6)], [1, mix(tone, "#D8B878", 0.22)]); g.beginPath(); g.roundRect(0, 0, w, h, 14); g.fill(); });
  function draw() {
    buttons = []; const mx = W / 2, low = H < 340;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); prints.at(dpr); c.drawImage(theatre(), 0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    if (phase === "pick") {
      const names = [...CATEGORY_NAMES, "Mixed"], cols = W > 620 ? (low ? 6 : 4) : 3, rows = Math.ceil(names.length / cols), all = Math.min(W - 20, 760), top = low ? 62 : Math.max(108, H * 0.17), gap = low ? 7 : 10, bw = (all - (cols - 1) * gap) / cols, bh = Math.min(bw * 1.15, (H - top - 10) / rows - gap);
      c.font = `800 ${low ? 24 : 38}px Figtree`; inked(c, "Guess It!", mx, low ? 32 : top * 0.56, "#FFE08A", "rgba(60,5,20,.8)", 7); if (!low) { c.font = "700 17px Figtree"; inked(c, "Pick a pile of words", mx, top - 18, "#fff", "rgba(10,15,50,.8)", 4); }
      names.forEach((n, i) => buttons.push({ x: (W - all) / 2 + (i % cols) * (bw + gap), y: top + Math.floor(i / cols) * (bh + gap), w: bw, h: bh, label: n, gem: i, pile: true, act: () => choose(n) }));
    } else if (phase === "ready") {
      const w = Math.min(W - 32, low ? 560 : 420), x = (W - w) / 2, art = low ? 0 : Math.min(H * 0.27, w * 0.52), top = low ? 44 : Math.max(56, H * 0.1), h = low ? H - top - 74 : H * 0.8 - top - 10; card(x, top, w, h);
      let y = top + (low ? 20 : 32); c.font = "800 26px Figtree"; y = text(left < ROUND ? `${category}: ${left} seconds left` : category, y, low ? 20 : 27, "#B5243A", 800, w - 40);
      // Somebody with the phone up at their forehead.
      if (art) { prints.put(c, "me", mx, y + art / 2, art * 1.5, art, (g) => { g.save(); g.beginPath(); g.roundRect(-art * 0.72, -art / 2, art * 1.44, art, 12); g.clip(); g.fillStyle = linear(g, 0, -art / 2, 0, art / 2, [0, "#8CCBF0"], [1, "#D9F0FA"]); g.fillRect(-art, -art, art * 2, art * 2); g.translate(0, art * 0.2); g.scale(art * 0.52, art * 0.52); person(g, 0, false, true); g.restore(); const pw = art * 0.62, ph = art * 0.3; g.fillStyle = "#1D2230"; g.beginPath(); g.roundRect(-pw / 2, -art * 0.42, pw, ph, 6); g.fill(); g.fillStyle = "#FFF8E6"; g.beginPath(); g.roundRect(-pw / 2 + 4, -art * 0.42 + 4, pw - 8, ph - 8, 3); g.fill(); g.fillStyle = "#3A2016"; g.font = `800 ${ph * 0.42}px Figtree`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("LION", 0, -art * 0.42 + ph / 2 + 1); for (const q of [-1, 1]) { g.fillStyle = "#F2C7A0"; g.beginPath(); g.ellipse(q * pw * 0.52, -art * 0.27, art * 0.05, art * 0.09, q * 0.2, 0, 7); g.fill(); } }); y += art + 18; }
      const rest = top + h - y, z = low ? 13.5 : Math.min(17, w / 21, rest / 8.6); y = text("Hold the phone up to your forehead, screen facing your friends. They act out or describe each word, without saying it.", y + z * 2.2, z, "#3A2016", 600, w - 40);
      text("Tap the RIGHT side when you get it, the LEFT side to pass. You have one minute.", y + z * 1.9, z, "#7A5A40", 600, w - 40);
      buttons.push({ x: mx - 130, y: low ? H - 62 : H * 0.8 + (H * 0.2 - 60) / 2, w: 260, h: low ? 50 : 60, label: "Ready!", act: begin });
    } else if (phase === "count") {
      const R = Math.min(W, H) * 0.29; prints.put(c, "round", mx, H * 0.44, R * 2.4, R * 2.4, (g) => { g.fillStyle = "#8A1226"; g.beginPath(); g.arc(0, 4, R * 1.1, 0, 7); g.fill(); g.fillStyle = linear(g, -R, -R, R, R, [0, "#F0505F"], [1, "#A51A30"]); g.beginPath(); g.arc(0, 0, R * 1.1, 0, 7); g.fill(); g.fillStyle = "#FFF8E6"; g.beginPath(); g.arc(0, 0, R * 0.86, 0, 7); g.fill(); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; g.fillStyle = i % 2 ? "#FFE48A" : "#FFFFFF"; g.beginPath(); g.arc(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98, R * 0.055, 0, 7); g.fill(); } });
      text(`${count}`, H * 0.45, R * 1.25, "#B5243A", 800); c.font = `800 ${low ? 18 : 22}px Figtree`; inked(c, "Phone to your forehead!", mx, Math.min(H - 16, H * 0.44 + R * 1.1 + 36), "#fff", "rgba(10,15,50,.8)", 5);
    } else if (phase === "play") {
      // Left to pass, right for a hit; the word on a big card over both.
      for (const [x, a, b] of [[0, "#E8902A", "#B85A10"], [mx, "#2FB070", "#0F7446"]] as const) prints.put(c, `half${a}`, x + mx / 2, H / 2, mx, H, (g) => { g.fillStyle = linear(g, 0, -H / 2, 0, H / 2, [0, a], [1, b]); g.fillRect(-mx / 2, -H / 2, mx, H); g.fillStyle = "rgba(255,255,255,.07)"; for (let i = -3; i < 9; i++) { shape(g, [[-mx / 2 + i * 70, -H / 2], [-mx / 2 + i * 70 + 32, -H / 2], [-mx / 2 + i * 70 - 100, H / 2], [-mx / 2 + i * 70 - 132, H / 2]]); g.fill(); } });
      const w = Math.min(W - 28, 860), h = low ? H * 0.42 : Math.min(H * 0.4, 300), y0 = low ? H * 0.27 : Math.max(136, H * 0.24); card((W - w) / 2, y0, w, h, flash > 0.05 ? (flashGood ? "#C6F5D8" : "#FFE0B0") : "#FFF8E6");
      const word = deck[at].toUpperCase(), long = Math.max(...word.split(" ").map((t) => t.length)); text(word, y0 + h / 2 + 2, Math.min(low ? 58 : 92, ((w - 36) / Math.max(3, long)) * 1.28, word.includes(" ") ? h * 0.36 : h * 0.6), "#2B1A3A", 800, w - 30);
      const cr = low ? 24 : 34, cy = low ? 34 : 50; c.fillStyle = "#fff"; c.beginPath(); c.arc(mx, cy, cr, 0, 7); c.fill(); c.strokeStyle = left <= 10 ? "#D8213C" : "#2B3A8A"; c.lineWidth = 6; c.beginPath(); c.arc(mx, cy, cr - 4, -Math.PI / 2, -Math.PI / 2 + (left / ROUND) * Math.PI * 2); c.stroke(); text(`${left}`, cy + 1, cr * 0.8, left <= 10 ? "#D8213C" : "#2B1A3A", 800);
      if (!low) { c.font = "800 19px Figtree"; inked(c, `${got.length} guessed`, mx, cy + cr + 24, "#fff", "rgba(0,0,0,.55)", 4); }
      const by = H - (low ? 40 : H * 0.17), z = low ? 20 : 34; for (const [x, good] of [[W * 0.25, false], [W * 0.75, true]] as const) { c.fillStyle = "rgba(255,255,255,.95)"; c.beginPath(); c.arc(low ? x - 46 : x, low ? by + 8 : by, z, 0, 7); c.fill(); c.strokeStyle = good ? "#0F8A50" : "#C76512"; c.lineWidth = z * 0.2; c.lineCap = c.lineJoin = "round"; c.beginPath(); const X = low ? x - 46 : x, Y = low ? by + 8 : by; if (good) { c.moveTo(X - z * 0.42, Y + z * 0.04); c.lineTo(X - z * 0.1, Y + z * 0.36); c.lineTo(X + z * 0.45, Y - z * 0.34); } else { c.moveTo(X - z * 0.35, Y - z * 0.38); c.lineTo(X + z * 0.08, Y); c.lineTo(X - z * 0.35, Y + z * 0.38); c.moveTo(X + z * 0.08, Y - z * 0.38); c.lineTo(X + z * 0.5, Y); c.lineTo(X + z * 0.08, Y + z * 0.38); } c.stroke(); c.font = "800 22px Figtree"; inked(c, good ? "Got it!" : "Pass", low ? x + 24 : x, low ? by + 9 : by + z + 22, "#fff", "rgba(0,0,0,.5)", 4); }
    } else { const w = Math.min(W - 40, 420); card((W - w) / 2, H * 0.3, w, H * 0.28); text(`${got.length} guessed!`, H * 0.44, 42, "#B5243A", 800); }
    for (const b of buttons) {
      if (b.pile) { // A little deck: two cards behind, the picture and the name on top.
        const tone = [0, 2, 1, 4, 5, 3][b.gem! % 6], q = ramps[tone]; prints.put(c, `pile${b.gem}`, b.x + b.w / 2, b.y + b.h / 2, b.w + 16, b.h + 16, (g) => { g.translate(-b.w / 2, -b.h / 2); const w = b.w, h = b.h, z = Math.min(w * 0.66, h * 0.52); g.fillStyle = "rgba(0,0,20,.4)"; g.beginPath(); g.roundRect(3, 7, w - 3, h - 3, 11); g.fill(); g.fillStyle = "#D9C79C"; g.beginPath(); g.roundRect(3, 5, w - 5, h - 7, 11); g.fill(); g.fillStyle = "#F2E6C6"; g.beginPath(); g.roundRect(1.5, 2.5, w - 4, h - 7, 11); g.fill(); g.fillStyle = "#FFFBF0"; g.beginPath(); g.roundRect(0, 0, w - 3, h - 7, 11); g.fill(); g.fillStyle = linear(g, 0, 0, w, h, [0, q[2]], [1, q[1]]); g.beginPath(); g.roundRect(5, 5, w - 13, h - 34, 8); g.fill(); g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.arc(w / 2 - 1.5, (h - 24) / 2, z * 0.5, 0, 7); g.fill(); g.save(); g.translate(w / 2 - 1.5, (h - 24) / 2); g.scale(z, z); g.shadowColor = "rgba(0,0,30,.4)"; g.shadowBlur = 4 * dpr; g.shadowOffsetY = 2 * dpr; sign(g, b.gem!); g.restore(); g.fillStyle = "#3A2016"; g.font = "700 14px Figtree"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(b.label, w / 2 - 1.5, h - 18, w - 13); });
        continue;
      }
      slab(c, b.x, b.y, b.w, b.h, 14, "#E0A02C", 1); c.font = "800 25px Figtree"; inked(c, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, "#fff", "rgba(90,40,0,.7)", 4);
    }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; flash = Math.max(0, flash - dt * 3); draw(); if ((flash > 0) && !frame) frame = requestAnimationFrame(tick); }
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return; const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    if (phase === "play") { answer(x > W / 2); return; }
    buttons.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h)?.act();
  });
  api.status(""); api.tools([]); layout();

  return {
    destroy() { clearInterval(clock); clearTimeout(timer); cancelAnimationFrame(frame); canvas.remove(); }, resize: layout, relook: draw,
    demo(): Gesture | null {
      if (over) return null;
      if (phase === "play") return flash > 0.2 ? null : [[Math.random() < 0.7 ? W * 0.75 : W * 0.25, H / 2]];
      const b = buttons[phase === "pick" ? Math.floor(Math.random() * buttons.length) : 0]; return b ? [[b.x + b.w / 2, b.y + b.h / 2]] : null;
    },
  };
}
