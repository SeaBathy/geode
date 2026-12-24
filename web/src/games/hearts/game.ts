// Hearts against three computer players: pass three cards, then take as few hearts (and not the queen of spades) as you can.
import { slab } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { framed } from "../../arcade/people";
import { radial, words } from "../../arcade/paint";
import { BACK, gemOf, suitPath } from "../klondike/cards";
import { type Spot, Table } from "../klondike/table";
import * as r from "./rules";

const NAMES = ["You", "Amber", "Jade", "Opal"];

export function start(api: Api): Handle {
  const skill: r.Skill = api.variant === "hard" ? "hard" : "easy";
  const kept = api.saved as r.Saved | undefined;
  let k: r.Saved = kept && Number.isInteger(kept.seed) && r.replay(kept) ? kept : { seed: Math.floor(api.random() * 2 ** 31), pass: [], plays: [] };
  let s = r.replay(k)!; if (r.done(s)) { k = { seed: Math.floor(api.random() * 2 ** 31), pass: [], plays: [] }; s = r.replay(k)!; }
  let picks: number[] = [], over = false, thinking = 0, timer = 0, loaded = true, gather = 0, hint = -1;
  /** The last full trick stays on the table a moment before it's gathered up. */
  let shown: { cards: number[]; leader: number; taker: number } | null = null;

  let W = 360, H = 640, w = 50, h = 72, handY = 520, mid = 280, btn = { x: 0, y: 0, w: 0, h: 0 };
  /** Where the three others sit, and how big their pictures are. */
  let seats: [number, number][] = [], face = 24, art: HTMLCanvasElement | null = null;
  function layout() {
    W = api.width; H = api.height; const low = H < 340; w = Math.min((W - 16) / 5.4, H / (low ? 4.9 : 7.4), 100); h = w * 1.45; handY = H - h - 12; face = Math.max(17, Math.min(33, w * 0.42)); art = null;
    const fan = face * 2.05, side = Math.min(W / 2 - face - 12, w * 3.1); mid = low ? h * 1.13 : Math.max(fan + face + 8 + h * 1.05, (handY - h * 0.6) / 2 + 22);
    seats = low ? [[0, 0], [W / 2 - w * 4.6, fan], [W / 2 - w * 2.6, fan], [W / 2 + w * 3, fan]] : [[0, 0], [W / 2 - side, mid - h * 0.42], [W / 2, fan], [W / 2 + side, mid - h * 0.42]];
    btn = { x: W / 2 - 90, y: handY - h * 0.3 - 48, w: 180, h: 44 }; table.size(w, h); show(true);
  }
  const seatXY = (p: number): [number, number] => (p ? [seats[p][0] - w / 2, seats[p][1] - h / 2] : [W / 2 - w / 2, handY]);
  const playXY = (p: number): [number, number] => [[W / 2 - w / 2, mid - h * 0.15], [W / 2 - w * 1.35, mid - h * 0.6], [W / 2 - w / 2, mid - h * 1.05], [W / 2 + w * 0.35, mid - h * 0.6]][p] as [number, number];
  const mine = () => !over && !thinking && !timer && !gather && s.passed && s.turn === 0 && !r.done(s);
  const sorted = () => s.hands[0].slice().sort((a, b) => [0, 3, 2, 1].indexOf(r.suitOf(a)) - [0, 3, 2, 1].indexOf(r.suitOf(b)) || r.high(a) - r.high(b));
  function spots(): Spot[] {
    const out: Spot[] = [], hand = sorted(), n = hand.length, gap = n > 1 ? Math.min(w * 0.92, (W - 12 - w) / (n - 1)) : 0, can = mine() ? r.legal(s) : [];
    hand.forEach((c, i) => { const up = picks.includes(c) ? h * 0.3 : can.includes(c) ? h * 0.12 : 0; out[c] = { x: W / 2 - ((n - 1) * gap + w) / 2 + i * gap, y: handY - up, up: true, z: 200 + i, dim: mine() && !can.includes(c) }; });
    for (let p = 1; p < 4; p++) s.hands[p].forEach((c) => { const [x, y] = seatXY(p); out[c] = { x, y, up: false, z: 10, hide: true }; });
    const trick = shown ? shown.cards : s.trick, lead = shown ? shown.leader : s.leader;
    trick.forEach((c, i) => { const p = (lead + i) % 4, [x, y] = playXY(p); out[c] = { x, y, up: true, z: 100 + i }; });
    for (let p = 0; p < 4; p++) s.taken[p].forEach((c) => { if (out[c]) return; const [x, y] = seatXY(p); out[c] = { x, y, up: true, z: 5, hide: true }; });
    return out;
  }
  function show(now = false) { table.slots = []; table.show(spots(), { now }); }
  const table = new Table(api, Array.from({ length: 52 }, (_, i) => i), {
    lift: () => [], drops: () => [],
    tap(c, x, y) {
      if (over || api.paused) return;
      if (!s.passed) {
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h && picks.length === 3) { give(); return; }
        if (!s.hands[0].includes(c)) return;
        if (picks.includes(c)) picks = picks.filter((q) => q !== c); else if (picks.length < 3) picks.push(c); else { table.shake(c); return; }
        api.sound("select", 0.5); show(); bar(); return;
      }
      if (!mine() || !s.hands[0].includes(c)) return;
      if (!r.legal(s).includes(c)) { table.shake(c); api.sound("blocked", 0.5); api.notice(s.trick.length ? "Follow the suit that was led." : s.tricks === 0 ? "The two of clubs starts." : "Hearts can't lead until they're broken."); return; }
      act(c);
    },
  });
  /** The cloth's gold ring and heart, the seats and their pictures: painted once per size. */
  function setting() {
    if (art) return art; const d = Math.min(devicePixelRatio || 1, 2.5), e = (art = document.createElement("canvas")); e.width = W * d; e.height = H * d; const g = e.getContext("2d")!; g.scale(d, d);
    const cx = W / 2, cy = mid - h * 0.1, R = Math.min(w * 2.05, W / 2 - face * 2 - 6, h * 1.25); g.fillStyle = radial(g, cx, cy, 0, R * 1.7, [0, "rgba(255,240,190,.22)"], [1, "rgba(255,240,190,0)"]); g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(232,190,96,.75)"; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R - 6, 0, 7); g.stroke();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, x = cx + Math.cos(a) * (R + 9), y = cy + Math.sin(a) * (R + 9); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = "rgba(232,190,96,.7)"; g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(0, -3.5, 5, 0); g.quadraticCurveTo(0, 3.5, -3, 0); g.fill(); g.restore(); }
    suitPath(g, 1, cx, cy, R * 0.62); g.fillStyle = "rgba(10,50,32,.5)"; g.fill(); g.strokeStyle = "rgba(232,190,96,.5)"; g.lineWidth = 1.6; g.stroke();
    for (let p = 1; p < 4; p++) { g.save(); g.translate(...seats[p]); framed(g, [0, 3, 2, 6][p], face, "#E0AE4C"); g.restore(); } return e;
  }
  table.under = (c) => {
    // Their cards, fanned out behind each picture.
    const cw = face * 0.95, ch = cw * 1.45, back = table.deck.card(BACK);
    for (let p = 1; p < 4; p++) { const n = s.hands[p].length, [x, y] = seats[p], step = Math.min(0.17, 1.9 / Math.max(1, n)); for (let i = 0; i < n; i++) { c.save(); c.translate(x, y); c.rotate((i - (n - 1) / 2) * step); c.drawImage(back, -cw / 2, -face * 0.62 - ch, cw, ch); c.restore(); } if (s.turn === p && s.passed && !over && !gather) { c.fillStyle = "#FFD23F"; c.beginPath(); c.arc(x, y, face + 4, 0, 7); c.fill(); } }
    c.drawImage(setting(), 0, 0, W, H);
  };
  table.over = (c) => {
    const S = api.look.scheme, sc = s.taken.map((t) => t.reduce((a, q) => a + r.points(q), 0));
    c.textBaseline = "middle"; const heart = (x: number, y: number, n: number) => { const z = Math.max(9, face * 0.42); suitPath(c, 1, x, y, z * 1.25); c.fillStyle = n ? "#E0223F" : "#5C6B62"; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 1.6; c.stroke(); c.textAlign = "center"; c.fillStyle = "#fff"; c.font = `700 ${z * 1.05}px Figtree`; c.fillText(`${n}`, x, y - z * 0.08); };
    for (let p = 1; p < 4; p++) { const [x, y] = seats[p], beside = p === 2 && H >= 340; c.textAlign = beside ? "left" : "center"; c.font = "700 15px Figtree"; words(c, NAMES[p], beside ? x + face + 10 : x, beside ? y - 2 : y + face + 13, s.turn === p && s.passed && !over && !gather ? "#FFD779" : S.text, "rgba(3,30,18,.75)", 4); heart(x + face * 0.78, y + face * 0.72, sc[p]); }
    c.textAlign = "center"; const ly = handY - h * 0.12 - 21 - (s.passed ? 0 : 58); if (s.passed || H >= 340) { c.font = "700 15px Figtree"; words(c, "Your points", W / 2 - 14, ly, mine() ? "#FFD779" : S.text, "rgba(3,30,18,.75)", 4); heart(W / 2 + 52, ly, sc[0]); }
    if (!s.passed && !over) {
      const full = picks.length === 3; slab(c, btn.x, btn.y, btn.w, btn.h, 12, full ? "#E2A62E" : "#1C7049", 1);
      c.fillStyle = full ? "#2E1B02" : S.text; c.font = "700 18px Figtree"; c.fillText(full ? `Pass to ${NAMES[1]}` : `Pick ${3 - picks.length} to pass`, W / 2, btn.y + btn.h / 2);
    }
  };

  function give() {
    k.pass = picks.slice(); s = r.replay(k)!; picks = []; api.sound("deal", 0.6); api.save(k);
    const got = s.got[0]; api.notice(`${NAMES[3]} passed you ${got.length} cards.`); hint = -1;
    for (const c of got) table.hint([c], null);
    show(); next();
  }
  function act(c: number) {
    if (!r.legal(s).includes(c)) return;
    const before = s.tricks, lead0 = s.leader, trick0 = [...s.trick, c]; s = r.play(s, c); k.plays.push(c); api.save(k); hint = -1; api.notice("");
    api.tone("pluck", 0.9 + Math.random() * 0.2, 0.45);
    if (c === r.QUEEN) api.tone("boom", 1.6, 0.4);
    if (s.tricks > before) {
      const pts = trick0.reduce((a, q) => a + r.points(q), 0);
      shown = { cards: trick0, leader: lead0, taker: s.leader };
      show();
      gather = window.setTimeout(() => {
        gather = 0; const taker = shown!.taker; shown = null;
        if (taker === 0 && pts) { api.tone("hit", 1.3, 0.5); api.buzz(12); } else if (taker !== 0 && pts >= 13) { api.tone("sparkle", 1.2, 0.5); api.say("Queen dodged!", W / 2, mid, 2); } else if (taker !== 0 && pts) api.tone("chirp", 1, 0.35);
        else api.sound("deal", 0.4);
        show(); next();
      }, api.look.calm ? 350 : 950);
      bar(); return;
    }
    show(); next();
  }
  function next() {
    bar();
    if (r.done(s)) { finish(); return; }
    if (!s.passed) return;
    if (s.turn !== 0) { thinking = window.setTimeout(() => { thinking = 0; act(r.choose(s, skill, Math.random)); }, (api.look.calm ? 250 : 650) + (loaded ? 1200 : 0)); }
    loaded = false; show();
  }
  function finish() {
    over = true; bar(); const sc = r.score(s), low = Math.min(...sc), moon = sc.indexOf(0) >= 0 && sc.filter((x) => x === 26).length === 3 ? sc.indexOf(0) : -1;
    const figures: [string, string][] = sc.map((v, p) => [NAMES[p], `${v} point${v === 1 ? "" : "s"}`]);
    if (sc[0] === low) {
      api.sound("surge"); for (let i = 0; i < 4; i++) setTimeout(() => api.burst(W * (0.2 + i * 0.2), H * 0.4, gemOf[i], 1), i * 90); api.reward(4, (skill === "hard" ? 4 : 2) + (moon === 0 ? 4 : 0) + (sc[0] === 0 ? 2 : 0), W / 2, H / 2);
      timer = window.setTimeout(() => api.end({ won: true, title: moon === 0 ? "You shot the moon!" : sc[0] === 0 ? "Not a single point!" : "Fewest points!", figures, perfect: sc[0] === 0 }), 1200);
    } else timer = window.setTimeout(() => api.end({ won: false, title: moon > 0 ? `${NAMES[moon]} shot the moon` : `${NAMES[sc.indexOf(low)]} took the fewest`, text: "Pass your high spades and hearts, and play under the winning card when you can.", figures, undo }), 1200);
  }
  /** Back to before your last card. */
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); clearTimeout(gather); thinking = timer = gather = 0; shown = null;
    let t = r.replay({ ...k, plays: [] })!; const turns: number[] = []; for (const c of k.plays) { turns.push(t.turn); t = r.play(t, c); }
    let i = k.plays.length - 1; while (i >= 0 && turns[i] !== 0) i--; if (i < 0) return;
    k.plays = k.plays.slice(0, i); s = r.replay(k)!; over = false; api.sound("undo"); api.save(k); show(); next();
  }
  function bar() {
    api.status(s.passed ? `Trick ${Math.min(13, s.tricks + 1)} of 13${s.broken ? "  ·  hearts broken" : ""}` : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !k.plays.length || over, act: undo },
      { icon: "hint", label: "Hint", off: over || (s.passed && !mine()), act: () => {
        if (over) return;
        // Before the pass: pick the three cards most worth getting rid of.
        if (!s.passed) { picks = r.choosePass(s.hands[0]); api.sound("hint"); api.hinted(); api.notice("These three are a good pass: high spades and hearts first."); show(); bar(); return; }
        if (!mine()) return; hint = r.choose(s, "hard", () => 0.5); api.sound("hint"); api.hinted(); table.hint([hint], null);
      } },
    ]);
  }
  layout(); next();
  if (!k.plays.length && !k.pass.length && !api.look.calm) { table.place(W / 2 - w / 2, mid - h / 2); api.sound("shuffle", 0.6); table.show(spots(), { quiet: true, delay: (c) => sorted().indexOf(c) * 30 }); }

  return {
    destroy() { clearTimeout(timer); clearTimeout(thinking); clearTimeout(gather); table.destroy(); }, resize: layout, relook: layout,
    demo(): Gesture | null {
      if (over || table.busy) return null;
      if (!s.passed) { const want = r.choosePass(s.hands[0]); const next2 = want.find((c) => !picks.includes(c)); if (picks.length === 3 && want.every((c) => picks.includes(c))) return [[btn.x + btn.w / 2, btn.y + btn.h / 2]]; if (next2 !== undefined && picks.length < 3) return [table.grip(next2)]; const wrong = picks.find((c) => !want.includes(c)); return wrong !== undefined ? [table.grip(wrong)] : null; }
      if (!mine()) return null;
      return [table.grip(r.choose(s, "hard", Math.random))];
    },
  };
}
