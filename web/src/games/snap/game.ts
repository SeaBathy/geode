// Twin Snap, together: race to tap the symbol your card shares with the middle card. Or practise against the computer.
import { frameNow } from "../../arcade/clock";
import { scenic } from "../../arcade/worlds";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { ramps } from "../../art";
import { lobby } from "../../net/lobby";
import { type Running, run } from "../../net/match";
import type { Net } from "../../net/session";
import * as r from "./rules";
import { drawSymbol } from "./symbols";

/** Where each symbol sits on a card: one in the middle-ish, five round it, sizes and turns fixed per card. */
function layoutOf(card: number): { x: number; y: number; size: number; rot: number }[] {
  let a = (card * 2654435761) >>> 0; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const turn = rnd() * Math.PI * 2, out = [{ x: (rnd() - 0.5) * 0.12, y: (rnd() - 0.5) * 0.12, size: 0.42 + rnd() * 0.12, rot: rnd() * 6.3 }];
  for (let i = 0; i < r.PER - 1; i++) { const ang = turn + (i / (r.PER - 1)) * Math.PI * 2, d = 0.6 + rnd() * 0.06; out.push({ x: Math.cos(ang) * d, y: Math.sin(ang) * d, size: 0.3 + rnd() * 0.16, rot: rnd() * 6.3 }); }
  return out;
}

export function start(api: Api): Handle {
  const kept = api.saved && Number.isInteger(api.saved.matches) ? api.saved : { matches: 0, wins: 0 };
  const lob = lobby(api, { id: "snap", title: "Twin Snap", min: 2, max: 8, fill: 3, blurb: "Your card and the middle card share exactly one symbol. Tap it first and the middle card is yours." });
  let net: Net | null = null, match: Running<r.View> | null = null, over = false, timer = 0, frame = 0, last = 0, t = 0, seq = 0, shake = 0, flash = 0, lastRound = 0;
  const memos = new Map<number, { round: number; at: number; tap: number; seq: number }>();
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:none;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 600, dpr = 1, R = 120, top: [number, number] = [0, 0], mine: [number, number] = [0, 0];
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 2.5); canvas.width = W * dpr; canvas.height = H * dpr; R = Math.min(W * 0.44, (H - 90) * 0.24); top = [W / 2, 60 + R]; mine = [W / 2, H - R - 16]; wake(); }
  const name = (i: number) => (i === net?.me ? "You" : net!.seats[i].name.replace(" (computer)", ""));
  const DECK = r.deck();

  lob.result.then((n) => {
    net = n; kept.matches++; api.save(kept); canvas.style.display = "block"; layout();
    match = run(n, { begin: r.begin, step: r.step, bot: (s, i) => { if (!memos.has(i)) memos.set(i, { round: -1, at: 0, tap: 0, seq: 0 }); return r.bot(s, i, memos.get(i)!, n.solo ? 0.85 : 1); }, view: r.view, winner: r.winner }, {
      event(e: r.Event) {
        if (!net) return;
        if (e.t === "snap") { flash = 1; if (e.who === net.me) { api.tone("sparkle", 1.1, 0.7); api.buzz(20); api.chime(8); api.burst(mine[0], mine[1], 4, 0.8); if (n.solo) api.reward(4, 1, mine[0], mine[1]); } else { api.tone("pluck", 0.7, 0.5); api.say(`${name(e.who)} snapped it`, W / 2, top[1] + R + 16, net.seats[e.who].gem); } }
        else if (e.t === "wrong" && e.who === net.me) { shake = 1; api.tone("hit", 1.4, 0.6); api.buzz(30); }
      },
      done(w) {
        over = true; const S = net!.seats, v = match?.view(), mineWon = w === net!.me; if (mineWon) kept.wins++; api.save(kept);
        api.sound("surge"); if (w >= 0) api.burst(W / 2, H / 2, S[w].gem, 1.5); if (mineWon && n.solo) api.reward(4, 4, W / 2, H / 2);
        timer = window.setTimeout(() => api.end({ won: mineWon && n.solo, title: w === -2 ? "A tie at the top!" : mineWon ? "Sharpest eyes!" : `${S[w].name} wins`, figures: S.map((s, i) => [s.name, `${v?.sc[i] ?? 0} cards`]) }), 1100);
      },
    }, () => api.paused);
    wake();
  });

  function card(at: [number, number], cardId: number, glow: number, dim: boolean) {
    const [x, y] = at; c.save(); c.translate(x, y);
    c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.arc(4, 6, R, 0, 7); c.fill();
    c.fillStyle = dim ? "#C9C4B8" : "#FBF8F0"; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
    if (glow) { c.strokeStyle = `rgba(255,215,121,${glow})`; c.lineWidth = 6; c.stroke(); }
    const syms = DECK[cardId], spots = layoutOf(cardId);
    syms.forEach((sym, k) => drawSymbol(c, sym, spots[k].x * R, spots[k].y * R, spots[k].size * R, spots[k].rot));
    c.restore();
  }
  function draw(dt: number) {
    const v = match?.view(); if (!v || !net) return;
    if (v.r !== lastRound) { lastRound = v.r; }
    shake = Math.max(0, shake - dt * 3); flash = Math.max(0, flash - dt * 2);
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); if (!scenic()) { c.fillStyle = S.light ? "#E9EEF3" : "#101826"; c.fillRect(0, 0, W, H); }
    // Scores across the top.
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 12px Figtree";
    net.seats.forEach((s, i) => { const x = W * (i + 0.5) / net!.seats.length; c.fillStyle = ramps[s.gem][1]; c.beginPath(); c.roundRect(x - 26, 8, 52, 30, 8); c.fill(); c.fillStyle = "#fff"; c.fillText(`${name(i)}`, x, 17); c.font = "800 13px Figtree"; c.fillText(`${v.sc[i]}`, x, 31); c.font = "700 12px Figtree"; if (v.f[i]) { c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(x - 26, 8, 52, 30); } });
    if (v.m >= 0) card(top, v.m, flash, false);
    c.fillStyle = S.text; c.font = "700 14px Figtree"; if (!v.f[net.me] && t >= 5) c.fillText(v.left ? `${v.left} card${v.left === 1 ? "" : "s"} left` : "", W / 2, top[1] + R + 16);
    c.save(); c.translate(Math.sin(t * 50) * shake * 8, 0); card(mine, v.y[net.me], 0, v.f[net.me] === 1); c.restore();
    if (v.f[net.me]) { c.fillStyle = "#E0445A"; c.font = "800 18px Figtree"; c.fillText("Wrong! Wait a moment…", W / 2, mine[1] - R - 14); }
    else if (t < 5) { c.fillStyle = S.text; c.font = "700 14px Figtree"; c.fillText("Find the one symbol both cards share", W / 2, mine[1] - R - 14); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0;
    // Paused: look again now and then instead of drawing every frame.
    if (api.paused && match && !over) { frame = window.setTimeout(() => { frame = 0; wake(); }, 250) as unknown as number; return; } t += dt; draw(dt); if (match && !over && !frame) frame = requestAnimationFrame(tick); }
  /** Which symbol on this phone's card is under a point, or -1. */
  function symbolAt(x: number, y: number): number {
    const v = match?.view(); if (!v || !net) return -1; const cardId = v.y[net.me], spots = layoutOf(cardId), syms = DECK[cardId];
    let best = -1, bd = 1e9; spots.forEach((p, k) => { const d = Math.hypot(x - (mine[0] + p.x * R), y - (mine[1] + p.y * R)); if (d < p.size * R * 0.7 && d < bd) { bd = d; best = syms[k]; } }); return best;
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!match || over || !net) return; const v = match.view(); if (!v || v.f[net.me] || v.lag) return;
    const b = canvas.getBoundingClientRect(), sym = symbolAt(e.clientX - b.x, e.clientY - b.y); if (sym < 0) return;
    seq++; match.control({ tap: sym, round: v.r, seq }); api.tone("click", 1.2, 0.3);
  });
  api.status(""); api.tools([]);

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(frame); clearTimeout(timer); lob.destroy(); match?.stop(); canvas.remove(); }, resize: layout, relook: () => {},
    demo(): Gesture | null {
      if (!match) return lob.demo(); if (over || !net) return null; const v = match.view(); if (!v || v.f[net.me] || v.lag || v.m < 0 || t < 1.5) return null;
      const want = r.shared(DECK[v.y[net.me]], DECK[v.m]), k = DECK[v.y[net.me]].indexOf(want), p = layoutOf(v.y[net.me])[k];
      return [[mine[0] + p.x * R, mine[1] + p.y * R]];
    },
  };
}
