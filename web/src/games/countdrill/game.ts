// Count drill: cards from a securely shuffled deck flash past, faster each level, sometimes two at a time. Keep the
// Hi-Lo running count in your head and give it at the end. Later levels also ask for the true count.
import { fairShuffle, hiLo } from "../../arcade/fair";
import { type Button, drawButtons, hitButton, mid, row } from "../../arcade/casino";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { Deck } from "../klondike/cards";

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
  function draw() {
    c.setTransform(d, 0, 0, d, 0, 0); const g = c.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H * 0.4, H * 0.8); g.addColorStop(0, "#17674A"); g.addColorStop(1, "#08281C"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff";
    if (phase === "flash") {
      const shown = k.cards.slice(Math.max(0, k.at - P.pair), k.at), cw = deck.w, ch = deck.h;
      shown.forEach((card, i) => { const x = W / 2 - (shown.length * (cw + 12)) / 2 + i * (cw + 12), y = H * 0.38 - ch / 2; c.drawImage(deck.card(card), x, y, cw, ch); });
      c.font = "600 14px Figtree"; c.fillStyle = "rgba(255,255,255,.7)"; c.fillText(`${k.at} of ${P.n}`, W / 2, H * 0.38 + deck.h / 2 + 30);
    } else if (phase === "ready") {
      c.font = "800 22px Figtree"; c.fillText(`Level ${api.level}`, W / 2, H * 0.24);
      c.font = "600 14px Figtree"; c.fillStyle = "rgba(255,255,255,.8)";
      ["2 to 6: add one", "7, 8, 9: nothing", "10s, faces, aces: take one away", "", `${P.n} cards, ${P.each.toFixed(2)} seconds each${P.pair > 1 ? ", two at a time" : ""}`, P.decks ? `Then the true count, with ${P.decks} deck${P.decks > 1 ? "s" : ""} left in the shoe` : ""].forEach((t, i) => c.fillText(t, W / 2, H * 0.34 + i * 24));
    } else {
      c.font = "800 20px Figtree"; c.fillText(phase === "ask" ? "What is the running count?" : `True count with ${P.decks} deck${P.decks > 1 ? "s" : ""} left?`, W / 2, H * 0.34);
      if (phase === "true") { c.font = "600 13px Figtree"; c.fillStyle = "rgba(255,255,255,.7)"; c.fillText(`Running count ${shownRc > 0 ? "+" : ""}${shownRc}, divided by decks left, rounded`, W / 2, H * 0.34 + 28); }
    }
    drawButtons(c, buttons);
  }
  function go() { phase = "flash"; clock = 0; sfx.start(); wake(); bar(); }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    frame = 0; if (api.paused) { if (phase === "flash") { phase = "ready"; bar(); } return; }
    clock += Math.min(0.1, (now - last) / 1000); last = now;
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
