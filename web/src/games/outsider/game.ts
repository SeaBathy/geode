// Who's Out?: a party game for one phone and three to eight people. Everyone sees the secret word except the outsider.
import { slab } from "../../arcade/solid";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { type C, Prints, grit, linear, radial, words as inked } from "../../arcade/paint";
import { framed } from "../../arcade/people";
import * as r from "./rules";
import { CATEGORIES } from "./words";

type Phase = "setup" | "pass" | "card" | "talk" | "vote" | "guess";
interface Saved { players: number; seed: number; phase: Phase; seat: number; accused: number }
interface Button { x: number; y: number; w: number; h: number; label: string; act: () => void; strong?: boolean; gem?: number; who?: number }

export function start(api: Api): Handle {
  const ok = (v: any): v is Saved => v && Number.isInteger(v.players) && v.players >= 3 && v.players <= 8 && Number.isInteger(v.seed) && ["setup", "pass", "card", "talk", "vote", "guess"].includes(v.phase) && Number.isInteger(v.seat) && Number.isInteger(v.accused);
  let k: Saved = ok(api.saved) ? api.saved : { players: 4, seed: Math.floor(api.random() * 2 ** 31), phase: "setup", seat: 0, accused: -1 };
  let R = r.deal(k.players, k.seed, CATEGORIES), over = false, timer = 0, buttons: Button[] = [];
  const words = () => CATEGORIES[R.category], name = (p: number) => `Player ${p + 1}`, gemOf = (p: number) => [0, 2, 1, 4, 5, 3, 0, 2][p];

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let W = 360, H = 600, dpr = 1, room: HTMLCanvasElement | null = null; const prints = new Prints();
  function layout() { room = null; prints.clear(); W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; draw(); }
  function go(phase: Phase, seat = k.seat) { k.phase = phase; k.seat = seat; api.save(k); draw(); }
  function text(t: string, y: number, size: number, colour: string, weight = 700, wide = Math.min(W - 40, 560), x = W / 2) {
    c.font = `${weight} ${size}px Figtree`; c.fillStyle = colour; const words2 = t.split(" "), lines: string[] = []; let line = "";
    for (const w of words2) { const tryLine = line ? `${line} ${w}` : w; if (c.measureText(tryLine).width > wide && line) { lines.push(line); line = w; } else line = tryLine; } lines.push(line);
    lines.forEach((l, i) => c.fillText(l, x, y + i * size * 1.28)); return y + lines.length * size * 1.28;
  }
  /** A lamp-lit club room: panelled wall, a hanging lamp and the edge of a round table. */
  function parlour() {
    if (room) return room; room = document.createElement("canvas"); room.width = W * dpr; room.height = H * dpr; const g = room.getContext("2d")!; g.scale(dpr, dpr);
    g.fillStyle = linear(g, 0, 0, 0, H, [0, "#3A1F4A"], [0.6, "#5A2A52"], [1, "#2A1230"]); g.fillRect(0, 0, W, H);
    // Damask on the wall, faint.
    const q = Math.max(46, W / 9); g.strokeStyle = "rgba(255,210,160,.09)"; g.lineWidth = 2; for (let y = 0, r2 = 0; y < H + q; y += q * 0.8, r2++) for (let x = (r2 % 2) * q * 0.5; x < W + q; x += q) { g.beginPath(); g.moveTo(x, y - q * 0.34); g.bezierCurveTo(x + q * 0.3, y - q * 0.1, x + q * 0.22, y + q * 0.2, x, y + q * 0.3); g.bezierCurveTo(x - q * 0.22, y + q * 0.2, x - q * 0.3, y - q * 0.1, x, y - q * 0.34); g.moveTo(x, y - q * 0.14); g.lineTo(x, y + q * 0.14); g.stroke(); }
    g.fillStyle = radial(g, W / 2, H * 0.12, 0, Math.max(W, H) * 0.62, [0, "rgba(255,214,130,.62)"], [0.45, "rgba(255,170,110,.2)"], [1, "rgba(20,0,30,.55)"]); g.fillRect(0, 0, W, H);
    grit(g, 0, 0, W, H, 1.4, 8, 0.05, 1800);
    // The round table they sit at, with the cards face down on it.
    if (H > 340) { const ty = H * 0.95, a = Math.max(W * 0.62, 260), b = H * 0.17; g.fillStyle = "rgba(10,0,20,.5)"; g.beginPath(); g.ellipse(W / 2, ty + 10, a + 14, b + 12, 0, 0, 7); g.fill(); g.fillStyle = linear(g, W / 2 - a, 0, W / 2 + a, 0, [0, "#7A3E1C"], [0.4, "#D08A46"], [1, "#6A3216"]); g.beginPath(); g.ellipse(W / 2, ty, a, b, 0, 0, 7); g.fill(); g.fillStyle = radial(g, W / 2, ty - b * 0.3, 0, a, [0, "#3F9A6C"], [1, "#14492F"]); g.beginPath(); g.ellipse(W / 2, ty + 3, a - 16, b - 11, 0, 0, 7); g.fill(); for (let i = 0; i < 5; i++) { g.save(); g.translate(W / 2 + (i - 2) * 46, ty - b * 0.42 + Math.abs(i - 2) * 5); g.rotate((i - 2) * 0.16); g.scale(1, 0.62); g.fillStyle = "#FFF6E0"; g.beginPath(); g.roundRect(-17, -24, 34, 48, 5); g.fill(); g.fillStyle = ["#A3453A", "#5B3A86"][i % 2]; g.beginPath(); g.roundRect(-14, -21, 28, 42, 3); g.fill(); g.strokeStyle = "#F2C14E"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 0); g.lineTo(0, 13); g.lineTo(-8, 0); g.closePath(); g.stroke(); g.restore(); } }
    return room;
  }
  /** A thick paper card with a printed border. */
  function paper(x: number, y: number, w: number, h: number, dark = false) {
    prints.put(c, `card${dark}${w | 0}${h | 0}`, x + w / 2, y + h / 2, w + 40, h + 40, (g) => {
      g.translate(-w / 2, -h / 2); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 18 * dpr; g.shadowOffsetY = 7 * dpr; g.fillStyle = dark ? "#1C0E2C" : "#C9AE7C"; g.beginPath(); g.roundRect(0, 4, w, h, 18); g.fill(); g.shadowColor = "transparent"; g.fillStyle = dark ? linear(g, 0, 0, w, h, [0, "#5B3A86"], [0.5, "#3A2160"], [1, "#22113E"]) : linear(g, 0, 0, w, h, [0, "#FFFBEE"], [0.6, "#F8EBCB"], [1, "#EBD4A0"]); g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill(); g.save(); g.clip(); grit(g, 0, 0, w, h, 1.2, 3, 0.04); g.restore();
      g.strokeStyle = dark ? "#F2C14E" : "#A3453A"; g.lineWidth = 2; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 12); g.stroke(); g.lineWidth = 1; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 9); g.stroke(); g.fillStyle = dark ? "#F2C14E" : "#A3453A"; for (const [a, b] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]]) { g.beginPath(); g.moveTo(a, b - 6); g.lineTo(a + 5, b); g.lineTo(a, b + 6); g.lineTo(a - 5, b); g.fill(); }
    });
  }
  const face = (p: number, x: number, y: number, R: number, mask = false, rim = ramps[gemOf(p)][1]) => prints.put(c, `face${p} ${mask} ${R.toFixed(0)} ${rim}`, x, y, R * 2.2, R * 2.3, (g: C) => framed(g, p, R, rim, mask));
  /** Everyone round the table, from the back row to the front; one of them could be masked. */
  function company(y: number, R: number, mask: number, lit = -1) {
    const n = k.players, wide = Math.min(W - R * 2.4, R * 2.15 * (n - 1), 640);
    for (let p = 0; p < n; p++) { const f = n > 1 ? p / (n - 1) : 0.5, x = W / 2 - wide / 2 + f * wide, up = Math.sin(f * Math.PI) * R * 0.75; if (p === lit) prints.glow(c, "#FFE08A", x, y - up, R * 2); face(p, x, y - up, R, p === mask); }
  }
  function draw() {
    const S = { text: "#FFF6E6", soft: "#F0D3DC" }; buttons = [];
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); prints.at(dpr); c.drawImage(parlour(), 0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    const low = H < 340, bh = low ? 44 : 58, big = (label: string, y: number, act: () => void, gem = 4) => buttons.push({ x: W / 2 - 145, y: Math.min(y, H - bh - 14), w: 290, h: bh, label, act, strong: true, gem });
    if (k.phase === "setup") {
      const z = Math.min(low ? 26 : 44, (W - 24) / (k.players * 1.45 + 1.2), H * 0.075 + 6); let y = low ? 22 : H * 0.075 + 8; c.font = `800 ${low ? 26 : 36}px Figtree`; inked(c, "Who's Out?", W / 2, y, "#FFE3A0", "rgba(40,5,30,.7)", 6); company(y + (low ? 24 : 34) + z * 1.9, z, Math.floor(k.players / 2)); y += (low ? 24 : 34) + z * 3.35;
      const cy = low ? H - bh - 48 : H * 0.6; text("Everyone but one gets the secret word. Say one word each about it, then vote out the outsider.", y, low ? 14 : 17, S.text, 600);
      c.font = "700 28px Figtree"; inked(c, `${k.players} players`, W / 2, cy, "#fff", "rgba(40,5,30,.6)", 5);
      buttons.push({ x: W / 2 - 150, y: cy - 27, w: 54, h: 54, label: "−", act: () => { k.players = Math.max(3, k.players - 1); api.tone("click", 0.9, 0.3); draw(); } });
      buttons.push({ x: W / 2 + 96, y: cy - 27, w: 54, h: 54, label: "+", act: () => { k.players = Math.min(8, k.players + 1); api.tone("click", 1.1, 0.3); draw(); } });
      big("Deal the cards", low ? H : H * 0.6 + 56, () => { R = r.deal(k.players, k.seed, CATEGORIES); api.sound("shuffle", 0.6); go("pass", 0); });
    } else if (k.phase === "pass") {
      const R = Math.min(W * 0.27, H * (low ? 0.24 : 0.2), 130), y0 = R + (low ? 12 : H * 0.07); prints.glow(c, "#FFE08A", W / 2, y0, R * 1.6); face(k.seat, W / 2, y0, R); c.font = `800 ${low ? 20 : 26}px Figtree`;
      const y = text(`Pass the phone to ${name(k.seat)}`, y0 + R + (low ? 18 : 44), low ? 20 : 27, S.text, 800); text("Nobody else look!", y + 4, 17, "#FFD98A", 600);
      big("Show my card", low ? H : y0 + R + 130, () => { api.sound("deal", 0.5); go("card"); }, gemOf(k.seat));
    } else if (k.phase === "card") {
      const out = k.seat === R.outsider, w = Math.min(W - 36, low ? 520 : 400), x = (W - w) / 2, y1 = low ? 8 : 18, h = Math.min(H - bh - 44 - (low ? -14 : 14), 470), z = low ? h * 0.3 : Math.min(w * 0.2, h * 0.2, 74), cx = low ? W / 2 + z + 8 : W / 2, ink = out ? "#FFF3DC" : "#3A2016", pale = out ? "#D9C4F2" : "#7A5A40", wide = low ? w - z * 2 - 90 : w - 56; paper(x, y1, w, h, out);
      face(k.seat, low ? x + z + 34 : W / 2, low ? y1 + h / 2 : y1 + 26 + z, z, out, out ? "#F2C14E" : ramps[gemOf(k.seat)][1]); let y = text(name(k.seat), low ? y1 + 32 : y1 + 26 + z * 2 + 20, 17, pale, 700, wide, cx); const left = (y1 + h - y) / 2;
      if (out) { y = text("You're the outsider!", y + left * 0.16, Math.min(29, w / 12.5), "#FF9DB0", 800, wide, cx); y = text(`The category is ${R.category}.`, y + 6, 18, ink, 700, wide, cx); text("Listen to the others, blend in, and try to work out the word.", y + 8, 15, pale, 600, wide, cx); }
      else { y = text(`${R.category}`, y + left * 0.2, 17, "#A3453A", 700, wide, cx); const word = words()[R.word].toUpperCase(); y = text(word, y + left * 0.22, Math.min(46, (wide / Math.max(...word.split(" ").map((t) => t.length))) * 1.35), ink, 800, wide, cx); text("Don't say it out loud!", y + left * 0.12, 15, pale, 600, wide, cx); }
      const last = k.seat === k.players - 1;
      big(last ? "Hide it. Everyone's ready" : "Hide it and pass on", y1 + h + 20, () => { api.tone("whoosh", 1, 0.3); if (last) go("talk"); else go("pass", k.seat + 1); });
    } else if (k.phase === "talk") {
      const R2 = Math.min(low ? 24 : 42, (W - 24) / (k.players * 1.45 + 1.2)); company(R2 * 2.1 + 10, R2, -1, R.starter); let y = R2 * 3.6 + (low ? 8 : 34); c.font = `800 ${low ? 22 : 31}px Figtree`; inked(c, "Time to talk", W / 2, y, "#FFE3A0", "rgba(40,5,30,.7)", 6);
      const w = Math.min(W - 28, 560), h = low ? 92 : 216; paper((W - w) / 2, y + (low ? 14 : 26), w, h); y = text(`${name(R.starter)} goes first. Going round, everyone says one word about the secret: close enough to prove you know it, not so close the outsider guesses it.`, y + (low ? 32 : 58), low ? 13 : 16, "#3A2016", 600, w - 48);
      text("Go round once or twice, then vote together.", y + 4, low ? 13 : 16, "#A3453A", 700, w - 48);
      big("Vote", low ? H : Math.max(H * 0.7, y + 60), () => { api.sound("select", 0.5); go("vote"); });
    } else if (k.phase === "vote") {
      c.font = `800 ${low ? 20 : 29}px Figtree`; inked(c, "Who's the outsider?", W / 2, low ? 16 : 34, "#FFE3A0", "rgba(40,5,30,.7)", 6); if (!low) text("Agree together, then tap them.", 66, 16, S.soft, 600);
      const cols = W > 620 ? 4 : 2, rows = Math.ceil(k.players / cols), top = low ? 34 : 90, bw = Math.min(210, (W - 28 - (cols - 1) * 12) / cols), h2 = Math.min(140, (H - top - 12) / rows - 10), x0 = W / 2 - (cols * bw + (cols - 1) * 12) / 2;
      for (let p = 0; p < k.players; p++) buttons.push({ x: x0 + (p % cols) * (bw + 12), y: top + Math.max(0, (H * 0.72 - top - rows * (h2 + 10)) / 2) + Math.floor(p / cols) * (h2 + 10), w: bw, h: h2, label: name(p), gem: gemOf(p), who: p, act: () => accuse(p) });
    } else if (k.phase === "guess") {
      const R2 = low ? 26 : 48; face(R.outsider, W / 2, R2 + 10, R2, true, "#F2C14E"); let y = text(`Caught! ${name(R.outsider)} was the outsider.`, R2 * 2 + (low ? 20 : 34), low ? 16 : 20, "#8DF0C2", 800); y = text(`${name(R.outsider)}: one last chance. Which word was it?`, y + 2, low ? 14 : 16, S.text, 600);
      const cols = W > 620 ? 4 : 2, all = Math.min(W - 28, 760), bw = (all - (cols - 1) * 10) / cols, rows = Math.ceil(R.options.length / cols), h2 = Math.min(56, (H - y - 14) / rows - 8); R.options.forEach((w, i) => buttons.push({ x: (W - all) / 2 + (i % cols) * (bw + 10), y: y + 4 + Math.floor(i / cols) * (h2 + 8), w: bw, h: h2, label: words()[w], act: () => finish(k.accused, w) }));
    }
    for (const b of buttons) {
      if (b.who !== undefined) { const q = ramps[b.gem!]; slab(c, b.x, b.y, b.w, b.h, 14, mix(q[0], "#2A1230", 0.25), 1); const side = b.h < 84, z = side ? b.h * 0.4 : Math.min(b.h * 0.34, b.w * 0.3); face(b.who, side ? b.x + z + 9 : b.x + b.w / 2, side ? b.y + b.h / 2 : b.y + z + 9, z); c.fillStyle = "#fff"; c.font = `700 ${side ? 15 : 18}px Figtree`; c.fillText(b.label, side ? b.x + z * 2 + 14 + (b.w - z * 2 - 18) / 2 : b.x + b.w / 2, side ? b.y + b.h / 2 + 1 : b.y + b.h - (b.h - z * 2 - 9) / 2, side ? b.w - z * 2 - 20 : b.w - 10); continue; }
      const word = !b.strong && b.label.length > 1; slab(c, b.x, b.y, b.w, b.h, 13, b.strong ? (b.gem === 4 || b.gem === undefined ? "#D9952A" : ramps[b.gem][1]) : word ? "#FBF1D8" : "#7A3A66", 1);
      c.font = `700 ${b.strong ? (b.label.length > 20 ? 19 : 21) : word ? 17 : 26}px Figtree`; if (word) { c.fillStyle = "#3A2016"; c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 14); } else if (b.label.length === 1) { c.fillStyle = "#FFE3A0"; const mx = b.x + b.w / 2, my = b.y + b.h / 2; c.fillRect(mx - 10, my - 2.5, 20, 5); if (b.label === "+") c.fillRect(mx - 2.5, my - 10, 5, 20); } else inked(c, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, "#fff", "rgba(50,15,10,.6)", 3.5);
    }
  }
  function accuse(p: number) {
    k.accused = p; api.save(k);
    if (p === R.outsider) { api.tone("sparkle", 1.1, 0.6); api.burst(W / 2, H * 0.1, gemOf(p), 1); go("guess"); }
    else finish(p, -1);
  }
  function finish(accused: number, guess: number) {
    if (over) return; over = true; const win = r.result(R, accused, guess), word = words()[R.word];
    api.sound(win === "group" ? "surge" : "diamond"); api.burst(W / 2, H * 0.4, win === "group" ? 1 : 2, 1.5); sfx.win(); jc.confetti(W / 2, H * 0.3, W);
    const title = win === "group" ? "The outsider is caught!" : accused !== R.outsider ? `Wrong! ${name(R.outsider)} was the outsider` : `${name(R.outsider)} guessed the word!`;
    timer = window.setTimeout(() => api.end({ won: false, title, text: `The word was ${word.toUpperCase()} (${R.category}).`, figures: [["Outsider", name(R.outsider)], ["Voted out", name(accused)]] }), 900);
  }
  canvas.addEventListener("pointerdown", (e) => { if (over || api.paused) return; const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y; const hit = buttons.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h); hit?.act(); });
  api.status(""); api.tools([]); layout();

  return {
    destroy() { clearTimeout(timer); jc.destroy(); canvas.remove(); }, resize: layout, relook: draw,
    demo(): Gesture | null {
      if (over || !buttons.length) return null;
      // In the vote the players tend to suspect the outsider about half the time; the demo always picks the outsider, then guesses right.
      const pick = k.phase === "vote" ? buttons[R.outsider] : k.phase === "guess" ? buttons[R.options.indexOf(R.word)] : buttons.find((b) => b.strong) ?? buttons[0];
      return [[pick.x + pick.w / 2, pick.y + pick.h / 2]];
    },
  };
}
