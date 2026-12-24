// Count drill: cards from a securely shuffled deck flash past, faster each level, sometimes two at a time. Keep the
// Hi-Lo running count in your head and give it at the end. Later levels also ask for the true count.
import { frameNow } from "../../arcade/clock";
import { fairShuffle, hiLo } from "../../arcade/fair";
import { type Button, drawButtons, hitButton, mid, row } from "../../arcade/casino";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { BACK, Deck } from "../klondike/cards";

/** Cards, seconds per flash, cards per flash, and whether the true count is asked. */
export function plan(level: number) {
  const n = Math.min(52, 8 + level * 4), each = Math.max(0.28, 1.3 - level * 0.07), pair = level >= 8 && level % 2 === 0 ? 2 : 1, decks = level >= 12 ? 1 + (level % 5) : 0;
  return { n, each, pair, decks };
}
interface Saved { cards: number[]; at: number; answer: number | null }

export function start(api: Api): Handle {
  const P = plan(api.level), sv = api.saved as Saved | null;
  let k: Saved = sv && Array.isArray(sv.cards) && sv.cards.length === P.n ? sv : { cards: fairShuffle(Array.from({ length: 52 }, (_, i) => i)).slice(0, P.n), at: 0, answer: null };
  let phase: "ready" | "flash" | "ask" | "true" = k.at >= P.n ? "ask" : "ready", frame = 0, last = 0, clock = 0, buttons: Button[] = [], over = false, shownRc = 0;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!; canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 640, d = 1, deck = new Deck(110, 156, 1, false);
  const rc = () => k.cards.slice(0, k.at).reduce((a, c2) => a + hiLo(c2), 0);
  function layout() { W = api.width; H = api.height; d = Math.min(devicePixelRatio || 1, 3); canvas.width = W * d; canvas.height = H * d; const cw = Math.min(W * 0.34, 140); deck = new Deck(cw, cw * 1.42, d, api.look.colourblind); bar(); draw(); }
  function bar() {
    if (phase === "ready") buttons = row([{ label: k.at ? "Carry on" : "Start", strong: true, act: go }], W, H - 90, 48, 6, 200);
    else if (phase === "ask" || phase === "true") {
      const right = phase === "ask" ? rc() : Math.round(rc() / P.decks), set = new Set([right]);
      let seed = k.cards[0] + k.cards[1] * 7 + (phase === "true" ? 3 : 0); while (set.size < 6) { seed = (seed * 16807) % 2147483647; set.add(right + ((seed % 9) - 4)); }
      const list = [...set].sort((a, b) => a - b).map((n) => ({ label: `${n > 0 ? "+" : ""}${n}`, act: () => answer(n, right) }));
      buttons = [...row(list.slice(0, 3), W, H - 140, 48, 8, 100), ...row(list.slice(3), W, H - 84, 48, 8, 100)];
    } else buttons = [];
    api.status(`${P.n} cards · ${P.each.toFixed(2)} s each${P.pair > 1 ? " · two at a time" : ""}`);
    draw();
  }
  /** Green baize with a gold arc, a wooden rail and the dealer's shoe, painted once. */
  let table: HTMLCanvasElement | null = null;
  function paint() {
    const e = document.createElement("canvas"); e.width = Math.round(W * d); e.height = Math.round(H * d); const q = e.getContext("2d")!; q.scale(d, d); const g = q.createRadialGradient(W / 2, H * 0.36, 10, W / 2, H * 0.4, H * 0.8); g.addColorStop(0, "#1F8560"); g.addColorStop(0.55, "#12573D"); g.addColorStop(1, "#062318"); q.fillStyle = g; q.fillRect(0, 0, W, H);
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 2600; i++) { q.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.07)"; q.fillRect(rnd() * W, rnd() * H, 1.3, 1.3); }
    q.strokeStyle = "rgba(233,185,73,.55)"; q.lineWidth = 2; for (const o of [0, 7]) { q.beginPath(); q.arc(W / 2, -W * 0.55, W * 1.02 + o + H * 0.36, 0.3, Math.PI - 0.3); q.stroke(); }
    // The rail along the bottom and the shoe at the top right.
    const y = H - 26, w = q.createLinearGradient(0, y, 0, H); w.addColorStop(0, "#A5683A"); w.addColorStop(0.2, "#7A4522"); w.addColorStop(1, "#3E1F0D"); q.fillStyle = "rgba(0,0,0,.35)"; q.fillRect(0, y - 7, W, 8); q.fillStyle = w; q.fillRect(0, y, W, 26); q.fillStyle = "rgba(255,225,180,.45)"; q.fillRect(0, y, W, 1.5);
    q.fillStyle = "rgba(0,0,0,.4)"; q.beginPath(); q.roundRect(W - 84, 14, 78, 94, 12); q.fill(); q.fillStyle = "#1B1D2B"; q.beginPath(); q.roundRect(W - 86, 8, 78, 94, 12); q.fill(); q.strokeStyle = "rgba(255,255,255,.28)"; q.lineWidth = 1.5; q.stroke(); return e;
  }
  function draw() {
    c.setTransform(d, 0, 0, d, 0, 0); if (!table || table.width !== Math.round(W * d) || table.height !== Math.round(H * d)) table = paint(); c.drawImage(table, 0, 0, W, H);
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff";
    // The shoe empties and the pile of dealt cards grows as the cards go by.
    const pw = 44, ph = 62; if (k.at < P.n) for (let i = 0; i < Math.ceil((P.n - k.at) / 4); i++) c.drawImage(deck.card(BACK), W - 66 - i * 1.4, 26 - i * 1.4, pw, ph);
    for (let i = 0; i < Math.ceil((phase === "flash" ? Math.max(0, k.at - P.pair) : k.at) / 4); i++) { c.save(); c.translate(44 + i * 1.2, 58 - i * 1.2); c.rotate(-0.12 + ((i * 37) % 7) * 0.035); c.drawImage(deck.card(BACK), -pw / 2, -ph / 2, pw, ph); c.restore(); }
    if (phase === "flash") {
      const shown = k.cards.slice(Math.max(0, k.at - P.pair), k.at), cw = deck.w, ch = deck.h, fly = api.look.calm ? 1 : Math.min(1, clock / Math.min(0.16, P.each * 0.35)), u = 1 - (1 - fly) ** 3;
      shown.forEach((card, i) => { const x = W / 2 - (shown.length * (cw + 12) - 12) / 2 + i * (cw + 12) + cw / 2, y = H * 0.38, X = W - 44 + (x - W + 44) * u, Y = 56 + (y - 56) * u; c.save(); c.translate(X, Y); c.rotate((1 - u) * 0.5 + (i - (shown.length - 1) / 2) * 0.05); const z = 0.4 + u * 0.6; c.scale(z, z); c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.roundRect(-cw / 2 + 5, -ch / 2 + 8, cw, ch, 9); c.fill(); c.drawImage(deck.card(card), -cw / 2, -ch / 2, cw, ch); c.restore(); });
      const bw = Math.min(W * 0.6, 240), by = H * 0.38 + deck.h / 2 + 34; c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.roundRect(W / 2 - bw / 2, by, bw, 10, 5); c.fill(); c.fillStyle = "#E9B949"; c.beginPath(); c.roundRect(W / 2 - bw / 2, by, Math.max(10, (bw * k.at) / P.n), 10, 5); c.fill();
      c.font = "700 14px Figtree"; c.fillStyle = "rgba(255,255,255,.85)"; c.fillText(`${k.at} of ${P.n}`, W / 2, by + 28);
    } else if (phase === "ready") {
      c.font = "800 26px Figtree"; c.fillText(`Level ${api.level}`, W / 2, H * 0.2);
      // What each card is worth, shown with cards rather than told.
      const mini = Math.min(W * 0.115, 46), tall = mini * 1.42, groups: [number[], string, string][] = [[[1, 2, 3, 4, 5], "+1", "#7CE3A1"], [[6, 7, 8], "0", "#E9E4D4"], [[9, 10, 11, 12, 0], "−1", "#FF9BA8"]];
      groups.forEach(([ranks, worth, col], q) => { const y = H * 0.3 + q * (tall + 18), n = ranks.length, gap = mini * 0.86, x0 = W / 2 - 34 - ((n - 1) * gap + mini) / 2; ranks.forEach((v, i) => c.drawImage(deck.card(v + 13 * ((i + q) % 4)), x0 + i * gap, y, mini, tall)); c.fillStyle = col; c.font = "800 28px Figtree"; c.fillText(worth, W / 2 + 34 + ((5 - 1) * gap + mini) / 2 - 4, y + tall / 2); });
      c.font = "600 14px Figtree"; c.fillStyle = "rgba(255,255,255,.85)"; const ly = H * 0.3 + 3 * (tall + 18) + 14;
      [`${P.n} cards, ${P.each.toFixed(2)} seconds each${P.pair > 1 ? ", two at a time" : ""}`, P.decks ? `Then the true count, with ${P.decks} deck${P.decks > 1 ? "s" : ""} left in the shoe` : ""].forEach((t, i) => c.fillText(t, W / 2, ly + i * 24));
    } else {
      c.font = "800 20px Figtree"; c.fillText(phase === "ask" ? "What is the running count?" : `True count with ${P.decks} deck${P.decks > 1 ? "s" : ""} left?`, W / 2, H * 0.34);
      if (phase === "true") { c.font = "600 13px Figtree"; c.fillStyle = "rgba(255,255,255,.7)"; c.fillText(`Running count ${shownRc > 0 ? "+" : ""}${shownRc}, divided by decks left, rounded`, W / 2, H * 0.34 + 28); }
    }
    drawButtons(c, buttons);
  }
  function go() { phase = "flash"; clock = 0; sfx.start(); wake(); bar(); }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    frame = 0; if (api.paused) { if (phase === "flash") { phase = "ready"; bar(); } return; }
    clock += Math.min(0.1, (now - last) / 1000); last = now; if (clock < 0.22) draw();
    if (phase === "flash" && clock >= P.each) { clock = 0; k.at = Math.min(P.n, k.at + P.pair); api.tone("click", 1.4, 0.25); api.save(k); if (k.at >= P.n && clock === 0) { window.setTimeout(() => { phase = "ask"; bar(); }, P.each * 1000); } draw(); }
    if (phase === "flash" && k.at < P.n) frame = requestAnimationFrame(tick);
  }
  function answer(n: number, right: number) {
    if (over) return;
    if (n !== right) { over = true; sfx.nope(); api.end({ won: false, title: "Not quite", text: `The ${phase === "ask" ? "running" : "true"} count was ${right > 0 ? "+" : ""}${right}. Take it slower: say the count to yourself with every card.`, figures: [["Cards", `${P.n}`]] }); return; }
    sfx.made(); if (phase === "ask" && P.decks) { shownRc = right; phase = "true"; bar(); return; }
    over = true; api.reward(4, 1 + Math.floor(api.level / 4), W / 2, H * 0.4); api.end({ won: true, figures: [["Cards", `${P.n}`], ["Per card", `${P.each.toFixed(2)} s`]] });
  }
  canvas.addEventListener("pointerdown", (e) => { if (api.paused) return; const b = canvas.getBoundingClientRect(), x = hitButton(buttons, e.clientX - b.x, e.clientY - b.y); x?.act(); });
  layout();

  return {
    destroy() { cancelAnimationFrame(frame); canvas.remove(); }, resize: layout, relook: layout,
    demo(): Gesture | null {
      if (phase === "flash") return [[W / 2, H * 0.08]];
      if (phase === "ready") return [mid(buttons[0])];
      const right = phase === "ask" ? rc() : Math.round(rc() / P.decks), b = buttons.find((x) => x.label === `${right > 0 ? "+" : ""}${right}`); return b ? [mid(b)] : null;
    },
  };
}
