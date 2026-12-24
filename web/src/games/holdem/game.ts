// Poker at an oval 3D table with a dealer: Texas Hold'em and Omaha, cash tables of six or nine, a Sit & Go
// tournament, heads-up, and games with friends on other phones. Computer players each have a style you can read.
import { frameNow } from "../../arcade/clock";
import { BUY, buyChips, buyLabel, canBuy, type Button, drawButtons, drawChip, hitButton, mid, money, START } from "../../arcade/casino";
import { CasinoRoom } from "../../arcade/casino3d";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { lobby } from "../../net/lobby";
import { type Running, run } from "../../net/match";
import { type Net, practice } from "../../net/session";
import { BACK, Deck } from "../klondike/cards";
import * as r from "./rules";
import { PokerScene } from "./scene";
import { type Input, type Mode, type State, table, unlock, type View } from "./table";

interface Kind { game: r.Game; mode: Mode; seats: number; tough: boolean; friends: boolean; stack: number }
const KINDS: Record<string, Kind> = {
  "": { game: "holdem", mode: "cash", seats: 6, tough: false, friends: false, stack: START },
  nine: { game: "holdem", mode: "cash", seats: 9, tough: false, friends: false, stack: START },
  sng: { game: "holdem", mode: "sng", seats: 9, tough: false, friends: false, stack: 1500 },
  omaha: { game: "omaha", mode: "cash", seats: 6, tough: false, friends: false, stack: START },
  hard: { game: "holdem", mode: "cash", seats: 6, tough: true, friends: false, stack: START },
  duel: { game: "holdem", mode: "cash", seats: 2, tough: true, friends: false, stack: START },
  friends: { game: "holdem", mode: "cash", seats: 6, tough: false, friends: true, stack: START },
};
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

export function start(api: Api): Handle {
  const kind = KINDS[api.variant] ?? KINDS[""], saved = api.saved && api.saved.s && api.saved.s.v === 3 ? (api.saved.s as State) : null;
  let best = Math.max(api.best, api.saved?.best ?? 0);
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!; canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  // This phone's own key for its hidden cards; it goes to the dealer once and is never shown to anyone.
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  let ps: PokerScene | null = null;
  let net: Net | null = null, match: Running<View> | null = null, g: ReturnType<typeof table> | null = null, room: CasinoRoom | null = null, seq = 1, over = false, timer = 0;
  let pre: "" | "checkfold" | "callany" = "", raiseTo = 0, panel: "" | "history" | "stats" = "", buttons: Button[] = [], slider = { x: 0, y: 0, w: 0, h: 0 }, dragging = false;
  const lob = kind.friends ? lobby(api, { id: "holdem", title: "Poker with friends", min: 2, max: 8, fill: kind.seats, blurb: "Texas Hold'em on everyone's own phone. Empty seats get computer players." }) : null;
  const begin = (n: Net) => {
    net = n; const names = n.seats.map((s, i) => (i === n.me ? "You" : s.name.replace(" (computer)", ""))), bots = n.seats.map((s) => s.bot), gems = n.seats.map((s) => s.gem);
    g = table({ game: kind.game, mode: kind.mode, seats: n.seats.length, stack: kind.stack, timer: kind.friends, tough: kind.tough }, names, bots, gems, n.solo ? saved : null);
    ps = PokerScene.make(api.host, canvas, (f) => cardArt(f), kind.game === "omaha" ? "#123A6A" : "#0E5A3C");
    if (!ps) room = CasinoRoom.make(api.host, canvas, { felt: kind.game === "omaha" ? "#123A6A" : "#0E5A3C", text: [kind.game === "omaha" ? "POT LIMIT OMAHA" : "NO LIMIT HOLD'EM"], oval: (W, H) => oval(W, H) });
    match = run(n, g, { event, done }, () => api.paused);
    match.control({ seq: 0, key } satisfies Input); layout(); wake();
  };

  // ---- layout -------------------------------------------------------------------------------
  let W = 360, H = 640, d = 1, deck = new Deck(40, 57, 1, false), big = new Deck(60, 85, 1, false), cw = 40, ch = 57, bw = 60, bh = 85, av = 22;
  function oval(w: number, h: number) { const wide = w > h; return { cx: w / 2, cy: wide ? h * 0.44 : h * 0.4, rx: wide ? w * 0.34 : w * 0.39, ry: wide ? h * 0.3 : h * 0.25 }; }
  function layout() {
    W = api.width; H = api.height; d = Math.min(devicePixelRatio || 1, 2.5); canvas.width = W * d; canvas.height = H * d;
    const o = oval(W, H); av = Math.max(15, Math.min(28, Math.min(W, H) * 0.052)); cw = Math.max(26, Math.min(48, o.rx * 0.24)); ch = cw * 1.42; bw = Math.max(44, Math.min(72, W * 0.15)); bh = bw * 1.42;
    deck = new Deck(cw, ch, d, api.look.colourblind); big = new Deck(bw, bh, d, api.look.colourblind); faces.clear();
    room?.draw(W, H); ps?.resize(W, H); wake();
  }
  const view = () => match?.view() ?? null, me = () => net?.me ?? 0;
  /** Where each seat sits, counted from this phone's seat at the bottom, round the table clockwise. */
  function seatXY(i: number, n: number): [number, number] { if (ps) return ps.seatScreen(i, n); const o = oval(W, H), k = (i - me() + n) % n, a = Math.PI / 2 + (k * Math.PI * 2) / n; return [Math.max(44, Math.min(W - 44, o.cx + Math.cos(a) * (o.rx + av * 0.9))), o.cy + Math.sin(a) * (o.ry + av * 1.15)]; }
  const toward = (x: number, y: number, f: number): [number, number] => { const o = oval(W, H); return [x + (o.cx - x) * f, y + (o.cy - y) * f]; };
  const betXY = (i: number, n: number): [number, number] => (ps ? ps.betScreen(i, n) : toward(...seatXY(i, n), 0.42));
  const dealerXY = (): [number, number] => { if (ps) return ps.dealerScreen(); const o = oval(W, H); return [o.cx, o.cy - o.ry * 0.62]; };

  const art3 = new Deck(128, 182, 1, false);
  const cardArt = (f: number) => art3.card(f < 0 ? BACK : f);

  // ---- faces --------------------------------------------------------------------------------
  const faces = new Map<string, HTMLCanvasElement>();
  /** A little portrait: skin, hair and something that hints at how a computer player plays. */
  function face(gem: number, style: string, dealer = false) {
    const k = `${gem} ${style} ${dealer} ${Math.round(av)}`; let e = faces.get(k); if (e) return e;
    e = document.createElement("canvas"); const S = Math.ceil(av * 2 * d); e.width = e.height = S; const x = e.getContext("2d")!; x.scale(S / 100, S / 100);
    const q = ramps[gem % ramps.length], skins = ["#F2C9A0", "#D9A27A", "#A8714A", "#7A4A2E", "#F5D6B8"], skin = skins[(gem * 7 + style.length) % skins.length], hair = ["#2A1A10", "#6A3A1A", "#C8A050", "#1A1A1A", "#8A2A1A", "#D0D0D0"][(gem + style.length * 3) % 6];
    const bg = x.createRadialGradient(40, 35, 5, 50, 50, 55); bg.addColorStop(0, dealer ? "#3A3A44" : q[2]); bg.addColorStop(1, dealer ? "#101014" : q[0]); x.fillStyle = bg; x.beginPath(); x.arc(50, 50, 50, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(50, 50, 48, 0, 7); x.clip();
    x.fillStyle = dealer ? "#FFFFFF" : mix(q[1], "#000", 0.35); x.beginPath(); x.ellipse(50, 102, 40, 30, 0, 0, 7); x.fill();
    if (dealer) { x.fillStyle = "#1A1A20"; x.beginPath(); x.moveTo(20, 100); x.lineTo(42, 76); x.lineTo(50, 100); x.lineTo(58, 76); x.lineTo(80, 100); x.fill(); x.fillStyle = "#B8202E"; x.beginPath(); x.moveTo(42, 74); x.lineTo(50, 79); x.lineTo(58, 74); x.lineTo(58, 84); x.lineTo(50, 79); x.lineTo(42, 84); x.closePath(); x.fill(); }
    x.fillStyle = skin; x.fillRect(43, 60, 14, 14); x.beginPath(); x.ellipse(50, 46, 20, 23, 0, 0, 7); x.fill();
    x.fillStyle = hair; if (style === "Wild") { for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(30 + i * 6.6, 34); x.lineTo(33 + i * 6.6, 14); x.lineTo(37 + i * 6.6, 34); x.fill(); } } else { x.beginPath(); x.ellipse(50, 33, 22, 14, 0, Math.PI, 0); x.fill(); x.fillRect(29, 31, 5, 14); x.fillRect(66, 31, 5, 14); }
    x.fillStyle = "#1A1A1A"; x.beginPath(); x.arc(42, 47, 2.4, 0, 7); x.arc(58, 47, 2.4, 0, 7); x.fill(); x.strokeStyle = "#7A3A2A"; x.lineWidth = 2; x.beginPath(); x.arc(50, 55, 6, 0.3, Math.PI - 0.3); x.stroke();
    if (style === "Pro") { x.fillStyle = "#101014"; x.fillRect(32, 42, 15, 9); x.fillRect(53, 42, 15, 9); x.fillRect(46, 44, 8, 2); }
    if (style === "Tight") { x.fillStyle = "#2A2A30"; x.fillRect(26, 22, 48, 6); x.fillRect(34, 6, 32, 18); }
    if (style === "Calls a lot") { x.fillStyle = q[2]; x.beginPath(); x.ellipse(50, 28, 22, 10, 0, Math.PI, 0); x.fill(); x.fillRect(48, 26, 26, 4); }
    if (style === "Aggressive") { x.strokeStyle = "#3A1A10"; x.lineWidth = 3; x.beginPath(); x.moveTo(36, 40); x.lineTo(46, 43); x.moveTo(64, 40); x.lineTo(54, 43); x.stroke(); }
    x.restore(); x.strokeStyle = dealer ? "#D9B567" : "rgba(255,255,255,.7)"; x.lineWidth = 3; x.beginPath(); x.arc(50, 50, 48, 0, 7); x.stroke();
    faces.set(k, e); return e;
  }

  // ---- what this phone may see ---------------------------------------------------------------
  const myCards = (v: View) => { const s = v.seats[me()]; return s?.cards.map((x, k) => (v.best.some((b) => b.seat === me()) ? x : unlock(x, key, v.handNo, k))) ?? []; };
  let eqKey = "", eqVal = -1;
  function strength(v: View) {
    const mine = myCards(v); if (mine.length < 2 || mine.some((x) => x < 0) || v.seats[me()].folded) return null;
    const live = v.seats.filter((s, i) => i !== me() && !s.folded && !s.out && v.dealt.includes(i)).length, k = `${v.handNo} ${v.board.join()} ${live}`;
    if (k !== eqKey) { eqKey = k; eqVal = live ? r.equity(v.game, mine, v.board, live, v.game === "omaha" ? 120 : 400, Math.random) : 1; }
    return { eq: eqVal, name: v.board.length >= 3 ? r.best(v.game, mine, v.board).name : "" };
  }

  // ---- animation ----------------------------------------------------------------------------
  interface Fly { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; amount: number; from: number; to: number }
  let flies: Fly[] = [], lastV: View | null = null, dealAt = 0, frame = 0, last = 0, still = 0, sig = "";
  function track(v: View, now: number) {
    const o = oval(W, H), p = lastV;
    if (p && v.handNo !== p.handNo) dealAt = now;
    if (p && v.handNo === p.handNo) v.seats.forEach((s, i) => { if (p.seats[i] && p.seats[i].bet > 0 && s.bet === 0) { const [x, y] = toward(...seatXY(i, v.seats.length), 0.42); flies.push({ x0: x, y0: y, x1: o.cx, y1: o.cy + o.ry * 0.38, t: 0, dur: 0.35, amount: p.seats[i].bet, from: i, to: -1 }); } });
    if (p && v.won.length && !p.won.length) v.won.forEach((w, i) => { if (w > 0) { const [x, y] = seatXY(i, v.seats.length); flies.push({ x0: o.cx, y0: o.cy + o.ry * 0.38, x1: x, y1: y, t: -0.4, dur: 0.6, amount: w, from: -1, to: i }); } });
    lastV = v;
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    frame = 0; const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; const v = view();
    if (v) track(v, now); flies.forEach((f) => (f.t += dt)); flies = flies.filter((f) => f.t < f.dur);
    draw(v, now);
    sig = sigOf(v, now); void still; void dt;
    // Full speed only while something moves; otherwise one picture per change, checked a few times a second.
    if (flies.length || now - dealAt < 1700 || dragging || boardAnim(now)) frame = requestAnimationFrame(tick); else { clearTimeout(poll); poll = window.setTimeout(pollView, 150); }
  }
  let poll = 0, boardLen = 0, boardAt = 0;
  const boardAnim = (now: number) => { const v = view(), n2 = v?.board.length ?? 0; if (n2 !== boardLen) { boardLen = n2; boardAt = now; } return now - boardAt < 450; };
  const sigOf = (v: View | null, now: number) => (v ? `${v.handNo} ${v.turn} ${v.phase} ${v.street} ${v.pot} ${v.seats.map((x) => x.stack + x.last + x.bet + x.cards.join("")).join()} ${v.wait > 0} ${Math.ceil(v.clock)} ${v.turn >= 0 && v.seats[v.turn]?.bot ? Math.floor(now / 300) % 3 : 0} ${panel}` : "");
  function pollView() { poll = 0; if (sigOf(view(), performance.now()) !== sig) wake(); else if (!over) poll = window.setTimeout(pollView, 150); }

  // ---- drawing ------------------------------------------------------------------------------
  function card(x: number, y: number, face2: number, small: boolean, glow = false, dim = false) {
    const dk = small ? deck : big, w = small ? cw : bw, h = small ? ch : bh;
    c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.roundRect(x + 2, y + 3, w, h, w * 0.1); c.fill();
    c.drawImage(dk.card(face2 < 0 ? BACK : face2), x, y, w, h);
    if (dim) { c.fillStyle = "rgba(10,14,20,.5)"; c.beginPath(); c.roundRect(x, y, w, h, w * 0.1); c.fill(); }
    if (glow) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.shadowColor = "#FFD040"; c.shadowBlur = 12; c.beginPath(); c.roundRect(x - 1, y - 1, w + 2, h + 2, w * 0.12); c.stroke(); c.shadowBlur = 0; }
  }
  function draw(v: View | null, now: number) {
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    if (ps && v) { const nn = v.seats.length, mineC = myCards(v), win2 = new Set(v.won.map((w, k) => (w > 0 ? k : -1)).filter((k) => k >= 0)), hot2 = new Set(v.best.filter((b) => win2.has(b.seat)).flatMap((b) => b.cards));
      ps.draw({ n: nn, me: me(), seats: v.seats.map((s, k) => ({ face: face(s.gem, s.bot ? s.style : "You"), folded: s.folded, out: s.out, cards: k === me() ? mineC : s.cards, shown: v.best.some((b) => b.seat === k), bet: s.bet, turn: v.turn === k, win: win2.has(k) && v.won.length > 0, hide: s.out && v.mode === "sng" })), board: v.board, hot: hot2, pot: Math.max(0, v.pot - v.seats.reduce((a, s) => a + s.bet, 0)) * (v.won.length ? 0 : 1), button: v.button, dealAt, felt: "", flies: flies.filter((f) => f.t >= 0).map((f) => ({ from: f.from, to: f.to, k: Math.min(1, f.t / f.dur), amount: f.amount })) }, now); }
    if (!room && !ps) { const gr = c.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H * 0.4, H * 0.7); gr.addColorStop(0, "#17674A"); gr.addColorStop(1, "#071A12"); c.fillStyle = gr; c.fillRect(0, 0, W, H); const o = oval(W, H); c.fillStyle = "#3A1E0C"; c.beginPath(); c.ellipse(o.cx, o.cy, o.rx + 16, o.ry + 16, 0, 0, 7); c.fill(); c.fillStyle = "#0E5A3C"; c.beginPath(); c.ellipse(o.cx, o.cy, o.rx, o.ry, 0, 0, 7); c.fill(); }
    if (!v) return;
    const o = oval(W, H), n = v.seats.length, mine = myCards(v), winners = new Set(v.won.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0)), hot = new Set(v.best.filter((b) => winners.has(b.seat)).flatMap((b) => b.cards));
    c.textAlign = "center"; c.textBaseline = "middle";
    // The dealer, at the head of the table.
    const [dx, dy] = dealerXY(); { const dr = ps ? av * 0.8 : av * 1.1; c.drawImage(face(7, "dealer", true), dx - dr, dy - dr, dr * 2, dr * 2); }
    // Board, pot and side pots.
    const gap = Math.min(cw * 1.12, (o.rx * 1.6) / 5), bx = o.cx - (gap * 5) / 2 + (gap - cw) / 2, by = o.cy - ch * 0.62;
    if (!ps) for (let k = 0; k < 5; k++) { if (k < v.board.length) card(bx + k * gap, by, v.board[k], true, hot.has(v.board[k])); else { c.strokeStyle = "rgba(255,240,200,.16)"; c.lineWidth = 1.2; c.beginPath(); c.roundRect(bx + k * gap, by, cw, ch, cw * 0.1); c.stroke(); } }
    const middle = v.pot - v.seats.reduce((a, s) => a + s.bet, 0);
    if (middle > 0 && !v.won.length) { const [pqx, pqy] = ps ? ps.potScreen() : [o.cx, o.cy + o.ry * 0.38], py = pqy + (ps ? 22 : 0); if (!ps) drawChip(c, pqx - 18, py, 9, middle); c.fillStyle = "#fff"; c.font = "800 13px Figtree"; c.textAlign = "left"; c.textAlign = ps ? "center" : "left"; c.fillText(`Pot ${money(middle)}`, ps ? pqx : pqx - 4, py + 1); c.textAlign = "center"; }
    if (v.pots.length > 1) { c.font = "700 10px Figtree"; c.fillStyle = "rgba(255,240,200,.85)"; c.fillText(v.pots.map((p, k) => `${k ? `Side ${k}` : "Main"} ${money(p.amount)}`).join("  ·  "), o.cx, by + ch + 12); }
    // Seats.
    v.seats.forEach((s, i) => {
      if (s.out && v.mode === "sng") return; const [x, y] = seatXY(i, n), turn = v.turn === i, isMe = i === me(), folded = s.folded || s.out;
      if (!ps) { if (turn) { c.strokeStyle = "#FFD34D"; c.lineWidth = 4; c.shadowColor = "#FFD34D"; c.shadowBlur = 14; c.beginPath(); c.arc(x, y, av + 3, 0, 7); c.stroke(); c.shadowBlur = 0; if (v.clock >= 0) { c.strokeStyle = v.clock < 6 ? "#FF6B6B" : "#7CF29C"; c.lineWidth = 4; c.beginPath(); c.arc(x, y, av + 7, -Math.PI / 2, -Math.PI / 2 + (v.clock / 25) * Math.PI * 2); c.stroke(); } } }
      if (!ps) { c.globalAlpha = folded ? 0.45 : 1; c.drawImage(face(s.gem, s.bot ? s.style : "You"), x - av, y - av, av * 2, av * 2); c.globalAlpha = 1; }
      if (!ps) { if (winners.has(i) && v.won.length) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.beginPath(); c.arc(x, y, av + 2, 0, 7); c.stroke(); } }
      // Name and stack.
      const ny = y + av + 11; c.fillStyle = "rgba(0,0,0,.72)"; c.beginPath(); c.roundRect(x - 38, ny - 9, 76, 26, 7); c.fill();
      c.fillStyle = folded ? "#9AA4B0" : "#fff"; c.font = "700 10.5px Figtree"; c.fillText(s.name.slice(0, 11), x, ny - 1); c.fillStyle = s.allIn ? "#FF9AA8" : "#FFE27A"; c.font = "800 11px Figtree"; c.fillText(s.allIn ? "ALL IN" : s.out ? (v.mode === "cash" && isMe ? "Out of chips" : "Out") : money(s.stack), x, ny + 10);
      // Hole cards: small and face down for the others, unless shown.
      if (!ps) { if (!isMe && s.cards.length) { const shownCards = v.best.some((b) => b.seat === i); s.cards.forEach((q, k) => { const sx = x + (x > W / 2 ? -av * 0.55 - cw * 0.75 : av * 0.35) + k * cw * (s.cards.length > 2 ? 0.2 : 0.3), sy = y - av * 0.75; const late = (now - dealAt) / 1000 < 0.3 + k * 0.1 + i * 0.05; if (late) return; c.save(); c.translate(sx, sy); c.rotate(0.12 + k * 0.08); c.scale(0.6, 0.6); card(0, 0, shownCards ? q : -1, true, shownCards && hot.has(q)); c.restore(); }); } }
      // Bets in front of the seat, the dealer button, and the last move.
      if (s.bet > 0) { const [px, py] = betXY(i, n); if (!ps) drawChip(c, px, py, 8, s.bet); c.fillStyle = "#fff"; c.font = "700 10px Figtree"; c.fillText(money(s.bet), px, py + (ps ? 18 : 15)); }
      if (!ps) { if (v.button === i) { const [px, py] = toward(x, y, 0.25); c.fillStyle = "#F4F1EA"; c.beginPath(); c.arc(px + av * 0.9, py, 8, 0, 7); c.fill(); c.fillStyle = "#222"; c.font = "900 9px Figtree"; c.fillText("D", px + av * 0.9, py + 1); } }
      const said = turn && s.bot ? ["·", "··", "···"][Math.floor(now / 300) % 3] : s.last;
      if (said) { c.font = "800 10px Figtree"; const tw = c.measureText(said).width + 12; c.fillStyle = said === "Fold" ? "rgba(100,40,50,.92)" : /Raise|Bet|All/.test(said) ? "rgba(170,90,10,.95)" : "rgba(30,70,130,.92)"; c.beginPath(); c.roundRect(x - tw / 2, y - av - 20, tw, 16, 8); c.fill(); c.fillStyle = "#fff"; c.fillText(said, x, y - av - 12); }
      if (v.won[i] > 0) { c.fillStyle = "#7CF29C"; c.font = "900 13px Figtree"; c.fillText(`+${money(v.won[i])}`, x, y - av - 34); const b = v.best.find((q) => q.seat === i); if (b) { c.font = "700 10px Figtree"; c.fillText(b.name, x, y - av - 48); } }
    });
    // My cards, big, with what they make and how often they win from here.
    if (mine.length && !v.seats[me()].out) { const [mx, my] = seatXY(me(), n), k2 = mine.length, step = bw * (k2 > 2 ? 0.5 : 0.72), x0 = mx - (step * (k2 - 1) + bw) / 2, y0 = my - av - 22 - bh; mine.forEach((q, k) => card(x0 + k * step, y0, q, false, hot.has(q), v.seats[me()].folded));
      const st = strength(v); if (st && v.phase === "act") { const sx = ps ? mx - 32 : mx - av - 74, sy = ps ? my + av + 52 : my - 2; c.fillStyle = "rgba(0,0,0,.6)"; c.beginPath(); c.roundRect(sx, sy - 16, 64, 34, 8); c.fill(); c.fillStyle = "#fff"; c.font = "800 12px Figtree"; c.fillText(`${Math.round(st.eq * 100)}%`, sx + 32, sy - 4); c.fillStyle = st.eq > 0.5 ? "#7CF29C" : st.eq > 0.25 ? "#FFE27A" : "#FF9AA8"; c.fillRect(sx + 6, sy + 5, 52 * st.eq, 4); c.font = "600 8.5px Figtree"; c.fillStyle = "#D8E0E8"; c.fillText(st.name || "to win", sx + 32, sy + 14); } }
    if (!ps) for (const f of flies) { const k = Math.max(0, Math.min(1, f.t / f.dur)), e = 1 - (1 - k) ** 2; if (f.t >= 0) drawChip(c, f.x0 + (f.x1 - f.x0) * e, f.y0 + (f.y1 - f.y0) * e, 8, f.amount); }
    // Top line: hand, blinds and the panels.
    c.textAlign = "left"; c.fillStyle = "rgba(255,255,255,.85)"; c.font = "700 11px Figtree"; c.fillText(`Hand ${v.handNo} · Blinds ${money(v.blinds[0])}/${money(v.blinds[1])}${v.ante ? ` · Ante ${v.ante}` : ""}${v.mode === "sng" ? ` · Level ${v.level + 1}` : ""}`, 8, 12);
    if (v.mode === "sng") { const left = v.seats.filter((s) => !s.out).length; c.fillText(`${left} of ${n} left`, 8, 27); }
    controls(v); drawButtons(c, buttons);
    if (v.phase === "act" && v.turn === me() && !dragging) { c.fillStyle = "#FFE27A"; c.font = "800 12px Figtree"; c.textAlign = "center"; c.fillText("Your turn", W / 2, H - 126); }
    if (panel) drawPanel(v);
  }

  // ---- controls -----------------------------------------------------------------------------
  function controls(v: View) {
    const y = H - 112, s = v.seats[me()], mineTurn = v.phase === "act" && v.turn === me() && !panel, list: Button[] = [];
    list.push({ x: W - 132, y: 2, w: 62, h: 24, label: "History", act: () => { panel = panel === "history" ? "" : "history"; wake(); } }, { x: W - 66, y: 2, w: 60, h: 24, label: "Stats", act: () => { panel = panel === "stats" ? "" : "stats"; wake(); } });
    slider = { x: 0, y: 0, w: 0, h: 0 };
    if (panel) { buttons = list; return; }
    if (mineTurn) {
      const call = v.call, can = v.maxTo > v.high && s.stack > call, potTo = Math.min(v.maxTo, v.high + v.pot + call);
      raiseTo = Math.max(v.minTo, Math.min(v.maxTo, raiseTo || v.minTo));
      if (can) {
        const pres: [string, number][] = [["Min", v.minTo], ["½ pot", v.high + Math.round((v.pot + call) / 2)], ["¾ pot", v.high + Math.round(((v.pot + call) * 3) / 4)], ["Pot", potTo], [v.game === "omaha" ? "Max" : "All in", v.maxTo]];
        const bw2 = (W - 16 - 4 * 5) / 5; pres.forEach(([label, to], k) => { const t2 = Math.max(v.minTo, Math.min(v.maxTo, to)); list.push({ x: 8 + k * (bw2 + 5), y, w: bw2, h: 28, label, strong: raiseTo === t2, act: () => { raiseTo = t2; sfx.tick(); wake(); } }); });
        slider = { x: 20, y: y + 36, w: W - 40, h: 26 };
      }
      const aw = (W - 16 - 12) / 3, ay = y + 68;
      list.push({ x: 8, y: ay, w: aw, h: 40, label: "Fold", off: call === 0, act: () => send({ k: "fold" }) });
      list.push({ x: 8 + aw + 6, y: ay, w: aw, h: 40, label: call === 0 ? "Check" : `Call ${money(call)}`, act: () => send({ k: "call" }) });
      if (can) list.push({ x: 8 + (aw + 6) * 2, y: ay, w: aw, h: 40, label: `${v.high ? "Raise" : "Bet"} ${money(raiseTo)}`, strong: true, act: () => send({ k: "raise", to: raiseTo }) });
    } else if (s && (s.out || s.stack <= 0) && v.mode === "cash" && !v.dealt.includes(me())) {
      list.push({ x: W / 2 - 90, y: H - 52, w: 180, h: 42, label: canBuy() ? `Rebuy ${money(BUY.chips)} · ${BUY.gems} gems` : buyLabel(), strong: true, off: !canBuy(), act: () => { if (!buyChips()) return; match?.control({ seq: seq++, key, rebuy: true } satisfies Input); sfx.magic(2); } });
    } else if (v.phase === "act" && s && !s.folded && !s.allIn && v.dealt.includes(me())) {
      const aw = (W - 16 - 6) / 2;
      list.push({ x: 8, y: H - 50, w: aw, h: 40, label: "Check / Fold", strong: pre === "checkfold", act: () => { pre = pre === "checkfold" ? "" : "checkfold"; wake(); } });
      list.push({ x: 8 + aw + 6, y: H - 50, w: aw, h: 40, label: "Call any", strong: pre === "callany", act: () => { pre = pre === "callany" ? "" : "callany"; wake(); } });
    }
    buttons = list;
    if (slider.w) { const k = (raiseTo - v.minTo) / Math.max(1, v.maxTo - v.minTo); c.fillStyle = "rgba(0,0,0,.5)"; c.beginPath(); c.roundRect(slider.x, slider.y + 9, slider.w, 8, 4); c.fill(); c.fillStyle = "#E0A92E"; c.beginPath(); c.roundRect(slider.x, slider.y + 9, slider.w * k, 8, 4); c.fill(); drawChip(c, slider.x + slider.w * k, slider.y + 13, 12, raiseTo); }
    // A pre-chosen move goes as soon as the turn comes round.
    if (mineTurn && pre) { const p = pre; pre = ""; if (p === "checkfold") send(v.call === 0 ? { k: "call" } : { k: "fold" }); else send({ k: "call" }); }
  }
  function send(a: r.Act) { if (!match) return; match.control({ seq: seq++, key, a } satisfies Input); raiseTo = 0; if (a.k === "fold") api.sound("deselect", 0.5); else sfx.tray(a.k === "raise"); wake(); }

  function drawPanel(v: View) {
    const px = 12, py = 32, pw = W - 24, ph = H - 32 - 70; c.fillStyle = "rgba(8,12,18,.94)"; c.beginPath(); c.roundRect(px, py, pw, ph, 12); c.fill(); c.strokeStyle = "rgba(255,255,255,.2)"; c.stroke();
    c.textAlign = "left"; c.fillStyle = "#fff"; c.font = "800 15px Figtree"; c.fillText(panel === "history" ? "Hand history" : "Your table stats", px + 14, py + 20);
    c.font = "600 12px Figtree";
    if (panel === "history") v.log.slice().reverse().forEach((l, k) => { if (py + 46 + k * 20 > py + ph - 10) return; c.fillStyle = l.mine > 0 ? "#7CF29C" : l.mine < 0 ? "#FF9AA8" : "#D8E0E8"; c.fillText(`#${l.n}  ${l.text}`.slice(0, Math.floor(pw / 6.2)), px + 14, py + 46 + k * 20); });
    else { const mineLog = v.log, s = v.seats[me()]; const lines = [`Hands dealt: ${v.handNo}`, `Hands won: ${mineLog.filter((l) => l.mine > 0).length} of the last ${mineLog.length}`, `Biggest win: ${money(Math.max(0, ...mineLog.map((l) => l.mine)))}`, `Hands you played (VPIP): ${s?.vpip ?? 0}%`, `Chips now: ${money(s?.stack ?? 0)}`, `Best stack: ${money(best)}`, "", "The table:", ...v.seats.filter((x, i) => i !== me() && !x.out).map((x) => `${x.name}: ${x.style || "player"}, plays ${x.vpip}% of hands`)];
      lines.forEach((t2, k) => { c.fillStyle = "#D8E0E8"; c.fillText(t2, px + 14, py + 46 + k * 20); }); }
  }

  // ---- events -------------------------------------------------------------------------------
  function event(e: { k: string; seat?: number; a?: string; last?: string; won?: number[]; lv?: number }) {
    const v = view();
    if (e.k === "deal") { sfx.stir(); flies = []; }
    else if (e.k === "act") { if (e.seat !== me()) { if (e.a === "fold") api.sound("deselect", 0.3); else if (e.last === "All in") sfx.combo(); else if (e.a === "raise") sfx.tray(true); else sfx.tick(); } }
    else if (e.k === "street") sfx.pick(3);
    else if (e.k === "level") { api.say("Blinds up!", W / 2, H * 0.3, 4); sfx.warn(); }
    else if (e.k === "win" && e.won) { const w = e.won[me()] ?? 0; if (w > 0) { sfx.win(); const [x, y] = seatXY(me(), e.won.length); api.burst(x, y, 4, Math.min(2, 0.6 + w / 500)); if (w >= kind.stack / 4) api.reward(4, 1, x, y); } else sfx.land(); }
    // Alone at the table, the game is kept, so it carries on exactly where it was.
    if (net?.solo && g?.state() && (e.k === "act" || e.k === "end" || e.k === "deal" || e.k === "rebuy")) { const st = g.state()!; const stack = st.t.seats[me()].stack; best = Math.max(best, stack); api.save({ s: { ...st, keys: st.keys.map(() => null), turnT: 0, think: 0, pend: null, seq: st.seq.map(() => 0) }, best }); api.score(best); }
    void v; wake();
  }
  function done(w: number, v: View) {
    if (over) return; over = true;
    const placeOf = () => { if (w === me()) return 1; const at = v.places.indexOf(me()); return at < 0 ? 2 : v.seats.length - at; }, place = placeOf();
    if (place <= 3) api.reward(4, [6, 3, 2][place - 1], W / 2, H * 0.4);
    timer = window.setTimeout(() => api.end({ won: place === 1, title: place === 1 ? "You won the tournament!" : `You finished ${ordinal(place)}`, figures: [["Place", `${ordinal(place)} of ${v.seats.length}`], ["Hands", `${v.handNo}`]] }), 1200);
  }

  // ---- touch --------------------------------------------------------------------------------
  const at = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const setRaise = (x: number) => { const v = view(); if (!v) return; const k = Math.max(0, Math.min(1, (x - slider.x) / slider.w)), bb = v.blinds[1]; raiseTo = Math.max(v.minTo, Math.min(v.maxTo, Math.round((v.minTo + (v.maxTo - v.minTo) * k) / bb) * bb)); if (k >= 0.999) raiseTo = v.maxTo; };
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused) return; const [x, y] = at(e);
    if (slider.w && y >= slider.y - 6 && y <= slider.y + slider.h + 6 && x >= slider.x - 14 && x <= slider.x + slider.w + 14) { dragging = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } setRaise(x); wake(); return; }
    const b = hitButton(buttons, x, y); if (b) { b.act(); wake(); return; }
    if (panel) { panel = ""; wake(); }
  });
  canvas.addEventListener("pointermove", (e) => { if (dragging) { setRaise(at(e)[0]); wake(); } });
  const up = () => { if (dragging) { dragging = false; sfx.tick(); wake(); } };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  api.status("");
  // Topping up: between hands or after folding, on a cash table, paid in gems.
  let toolKey = "";
  const toolTimer = window.setInterval(() => { const v = view(); if (!v || kind.mode !== "cash" || over) return; const s = v.seats[me()], free = !!s && (v.phase !== "act" || !v.dealt.includes(me()) || s.folded), k2 = `${free} ${canBuy()}`; if (k2 === toolKey) return; toolKey = k2;
    api.tools([{ icon: "plus", label: `+${money(BUY.chips)} · ${BUY.gems} gems`, off: !free || !canBuy(), act: () => { const v2 = view(), s2 = v2?.seats[me()]; if (!v2 || !s2 || !(v2.phase !== "act" || !v2.dealt.includes(me()) || s2.folded) || !buyChips()) return; match?.control({ seq: seq++, key, topup: true } satisfies Input); sfx.magic(2); toolKey = ""; } }]); }, 400);
  if (lob) void lob.result.then(begin); else begin(practice(kind.seats, Math.floor(api.random() * 2 ** 31)));

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(poll); clearTimeout(timer); clearInterval(toolTimer); match?.stop(); lob?.destroy(); room?.destroy(); ps?.destroy(); canvas.remove(); },
    resize: layout, relook: () => { faces.clear(); layout(); },
    demo(): Gesture | null {
      if (!match) return lob?.demo() ?? null; const v = view(); if (!v || over) return null;
      if (panel) return [[W / 2, H / 2]];
      if (v.phase === "act" && v.turn === me()) {
        // A sensible move: what a solid computer player would do with these cards.
        const st = strength(v), live = v.seats.filter((s, i) => i !== me() && !s.folded && !s.out && v.dealt.includes(i)).length + 1, eq = st?.eq ?? 0, odds = v.call / Math.max(1, v.pot + v.call);
        const want = eq > 1.8 / live && v.maxTo > v.high ? "Raise" : v.call === 0 ? "Check" : eq >= odds ? "Call" : "Fold";
        const b = buttons.find((x) => x.label.startsWith(want) && !x.off) ?? buttons.find((x) => x.label.startsWith(v.high ? "Raise" : "Bet")) ?? buttons.find((x) => (x.label.startsWith("Call") || x.label === "Check") && !x.off);
        return b ? [mid(b)] : null;
      }
      const reb = buttons.find((x) => x.label.startsWith("Rebuy") && !x.off); if (reb) return [mid(reb)];
      // Waiting for the others: a tap on the felt does nothing, and shows the game is still going.
      return [[W / 2, oval(W, H).cy]];
    },
  };
}
