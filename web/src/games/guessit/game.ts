// Guess It!: hold the phone to your forehead. Your friends act out or describe the word; you guess as many as you can in a minute.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { CATEGORIES, CATEGORY_NAMES } from "../outsider/words";

type Phase = "pick" | "ready" | "count" | "play" | "done";
interface Button { x: number; y: number; w: number; h: number; label: string; act: () => void; gem?: number }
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
  let W = 360, H = 600, dpr = 1;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; draw(); }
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
  function text(t: string, y: number, size: number, colour: string, weight = 700, wide = W - 40) {
    c.font = `${weight} ${size}px Figtree`; c.fillStyle = colour; const words = t.split(" "), lines: string[] = []; let line = "";
    for (const w of words) { const tryLine = line ? `${line} ${w}` : w; if (c.measureText(tryLine).width > wide && line) { lines.push(line); line = w; } else line = tryLine; } lines.push(line);
    lines.forEach((l, i) => c.fillText(l, W / 2, y + (i - (lines.length - 1) / 2) * size * 1.15)); return y + lines.length * size * 0.65;
  }
  function draw() {
    const S = api.look.scheme; buttons = [];
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    if (phase === "pick") {
      text("Guess It!", H * 0.08, 30, S.text, 800); text("Pick a pile of words", H * 0.08 + 34, 15, S.soft, 600);
      const names = [...CATEGORY_NAMES, "Mixed"], cols = 2, bw = (W - 52) / cols, bh = Math.min(54, (H * 0.78) / Math.ceil(names.length / cols) - 8);
      names.forEach((n, i) => buttons.push({ x: 20 + (i % cols) * (bw + 12), y: H * 0.18 + Math.floor(i / cols) * (bh + 8), w: bw, h: bh, label: n, gem: [0, 1, 2, 4, 5, 3][i % 6], act: () => choose(n) }));
    } else if (phase === "ready") {
      let y = text(left < ROUND ? `${category}: ${left} seconds left` : category, H * 0.16, 26, S.text, 800); y = text("Hold the phone up to your forehead, screen facing your friends. They act out or describe each word, without saying it.", H * 0.3, 16, S.soft, 600);
      text("Tap the RIGHT side when you get it, the LEFT side to pass. You have one minute.", y + 40, 16, S.soft, 600);
      buttons.push({ x: W / 2 - 120, y: H * 0.66, w: 240, h: 60, label: "Ready!", gem: 4, act: begin });
    } else if (phase === "count") { text(`${count}`, H / 2, 120, S.text, 800); text("Phone to your forehead!", H / 2 + 90, 18, S.soft, 600); }
    else if (phase === "play") {
      if (flash > 0) { c.fillStyle = flashGood ? `rgba(60,200,140,${flash * 0.6})` : `rgba(255,170,60,${flash * 0.5})`; c.fillRect(0, 0, W, H); }
      c.fillStyle = mix(S.panel, "#000", 0.1); c.fillRect(0, 0, W / 2, H); c.fillStyle = mix(S.panel, ramps[1][1], 0.15); c.fillRect(W / 2, 0, W / 2, H);
      text(`${left}`, 30, 22, left <= 10 ? "#FF8A9B" : S.soft, 800);
      text(deck[at].toUpperCase(), H * 0.45, Math.min(64, (W - 30) / Math.max(4, deck[at].length * 0.62)), S.text, 800, W - 20);
      c.font = "700 16px Figtree"; c.fillStyle = S.soft; c.fillText("Pass", W * 0.25, H - 40); c.fillText("Got it!", W * 0.75, H - 40);
      text(`${got.length} guessed`, 62, 14, S.soft, 600);
    } else { text(`${got.length} guessed!`, H * 0.4, 40, S.text, 800); }
    for (const b of buttons) { c.fillStyle = mix(S.panel, ramps[b.gem ?? 4][1], 0.35); c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 12); c.fill(); c.fillStyle = S.text; c.font = `700 ${b.label.length > 12 ? 14 : 17}px Figtree`; c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1); }
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; flash = Math.max(0, flash - dt * 3); draw(); if ((flash > 0) && !frame) frame = requestAnimationFrame(tick); }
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
