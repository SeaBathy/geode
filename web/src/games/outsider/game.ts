// Who's Out?: a party game for one phone and three to eight people. Everyone sees the secret word except the outsider.
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";
import { CATEGORIES } from "./words";

type Phase = "setup" | "pass" | "card" | "talk" | "vote" | "guess";
interface Saved { players: number; seed: number; phase: Phase; seat: number; accused: number }
interface Button { x: number; y: number; w: number; h: number; label: string; act: () => void; strong?: boolean; gem?: number }

export function start(api: Api): Handle {
  const ok = (v: any): v is Saved => v && Number.isInteger(v.players) && v.players >= 3 && v.players <= 8 && Number.isInteger(v.seed) && ["setup", "pass", "card", "talk", "vote", "guess"].includes(v.phase) && Number.isInteger(v.seat) && Number.isInteger(v.accused);
  let k: Saved = ok(api.saved) ? api.saved : { players: 4, seed: Math.floor(api.random() * 2 ** 31), phase: "setup", seat: 0, accused: -1 };
  let R = r.deal(k.players, k.seed, CATEGORIES), over = false, timer = 0, buttons: Button[] = [];
  const words = () => CATEGORIES[R.category], name = (p: number) => `Player ${p + 1}`, gemOf = (p: number) => [0, 2, 1, 4, 5, 3, 0, 2][p];

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let W = 360, H = 600, dpr = 1;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; draw(); }
  function go(phase: Phase, seat = k.seat) { k.phase = phase; k.seat = seat; api.save(k); draw(); }
  function text(t: string, y: number, size: number, colour: string, weight = 700) {
    c.font = `${weight} ${size}px Figtree`; c.fillStyle = colour; const words2 = t.split(" "), lines: string[] = []; let line = "";
    for (const w of words2) { const tryLine = line ? `${line} ${w}` : w; if (c.measureText(tryLine).width > W - 40 && line) { lines.push(line); line = w; } else line = tryLine; } lines.push(line);
    lines.forEach((l, i) => c.fillText(l, W / 2, y + i * size * 1.3)); return y + lines.length * size * 1.3;
  }
  function draw() {
    const S = api.look.scheme; buttons = [];
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    const big = (label: string, y: number, act: () => void, gem = 4) => buttons.push({ x: W / 2 - 130, y, w: 260, h: 56, label, act, strong: true, gem });
    if (k.phase === "setup") {
      let y = text("Who's Out?", H * 0.14, 30, S.text, 800); y = text("Everyone but one gets the secret word. Say one word each about it, then vote out the outsider.", y + 10, 15, S.soft, 600);
      text(`${k.players} players`, H * 0.44, 28, S.text, 800);
      buttons.push({ x: W / 2 - 150, y: H * 0.44 - 28, w: 56, h: 56, label: "−", act: () => { k.players = Math.max(3, k.players - 1); api.tone("click", 0.9, 0.3); draw(); } });
      buttons.push({ x: W / 2 + 94, y: H * 0.44 - 28, w: 56, h: 56, label: "+", act: () => { k.players = Math.min(8, k.players + 1); api.tone("click", 1.1, 0.3); draw(); } });
      big("Deal the cards", H * 0.62, () => { R = r.deal(k.players, k.seed, CATEGORIES); api.sound("shuffle", 0.6); go("pass", 0); });
    } else if (k.phase === "pass") {
      drawGem(c, gemOf(k.seat), W / 2, H * 0.24, 46);
      let y = text(`Pass the phone to ${name(k.seat)}`, H * 0.4, 24, S.text, 800); text("Nobody else look!", y + 6, 15, S.soft, 600);
      big("Show my card", H * 0.62, () => { api.sound("deal", 0.5); go("card"); }, gemOf(k.seat));
    } else if (k.phase === "card") {
      const out = k.seat === R.outsider;
      c.fillStyle = out ? mix(S.panel, ramps[2][1], 0.35) : mix(S.panel, ramps[1][1], 0.3); c.beginPath(); c.roundRect(24, H * 0.12, W - 48, H * 0.42, 18); c.fill();
      let y = text(name(k.seat), H * 0.17, 16, S.soft, 600);
      if (out) { y = text("You're the outsider!", y + 20, 28, "#FF8A9B", 800); y = text(`The category is ${R.category}.`, y + 10, 18, S.text, 600); text("Listen to the others, blend in, and try to work out the word.", y + 10, 14, S.soft, 600); }
      else { y = text(`${R.category}`, y + 14, 16, S.soft, 600); y = text(words()[R.word].toUpperCase(), y + 18, 36, S.text, 800); text("Don't say it out loud!", y + 10, 14, S.soft, 600); }
      const last = k.seat === k.players - 1;
      big(last ? "Hide it. Everyone's ready" : "Hide it and pass on", H * 0.64, () => { api.tone("whoosh", 1, 0.3); if (last) go("talk"); else go("pass", k.seat + 1); });
    } else if (k.phase === "talk") {
      let y = text("Time to talk", H * 0.14, 28, S.text, 800);
      y = text(`${name(R.starter)} goes first. Going round, everyone says one word about the secret: close enough to prove you know it, not so close the outsider guesses it.`, y + 10, 16, S.soft, 600);
      text("Go round once or twice, then vote together.", y + 10, 16, S.soft, 600);
      big("Vote", H * 0.66, () => { api.sound("select", 0.5); go("vote"); });
    } else if (k.phase === "vote") {
      text("Who's the outsider?", H * 0.1, 26, S.text, 800); text("Agree together, then tap them.", H * 0.1 + 32, 15, S.soft, 600);
      const cols = 2, bw = (W - 60) / cols; for (let p = 0; p < k.players; p++) buttons.push({ x: 20 + (p % cols) * (bw + 20), y: H * 0.2 + Math.floor(p / cols) * 66, w: bw, h: 56, label: name(p), gem: gemOf(p), act: () => accuse(p) });
    } else if (k.phase === "guess") {
      let y = text(`Caught! ${name(R.outsider)} was the outsider.`, H * 0.08, 20, "#4FD8A8", 800); text(`${name(R.outsider)}: one last chance. Which word was it?`, y + 6, 15, S.soft, 600);
      const cols = 3, bw = (W - 40 - (cols - 1) * 8) / cols; R.options.forEach((w, i) => buttons.push({ x: 20 + (i % cols) * (bw + 8), y: H * 0.24 + Math.floor(i / cols) * 58, w: bw, h: 50, label: words()[w], act: () => finish(k.accused, w) }));
    }
    for (const b of buttons) {
      c.fillStyle = b.strong ? mix(S.panel, ramps[b.gem ?? 4][1], 0.5) : b.gem !== undefined ? mix(S.panel, ramps[b.gem][1], 0.25) : S.panel; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 12); c.fill();
      c.fillStyle = S.text; c.font = `700 ${b.label.length > 12 ? 13 : b.strong ? 18 : 16}px Figtree`; c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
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
