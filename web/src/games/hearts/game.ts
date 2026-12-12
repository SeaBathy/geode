// Hearts against three computer players: pass three cards, then take as few hearts (and not the queen of spades) as you can.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemOf } from "../klondike/cards";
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
  function layout() {
    W = api.width; H = api.height; w = Math.min((W - 16) / 6.2, H / 8.6, 90); h = w * 1.45; handY = H - h - 12; mid = Math.max(h * 1.6, (handY - h * 0.6) / 2 + 10);
    btn = { x: W / 2 - 70, y: handY - h * 0.55 - 46, w: 140, h: 38 }; table.size(w, h); show(true);
  }
  const seatXY = (p: number): [number, number] => [[W / 2 - w / 2, handY], [-w * 1.2, mid - h / 2], [W / 2 - w / 2, -h * 1.3], [W + w * 0.2, mid - h / 2]][p] as [number, number];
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
  table.over = (c) => {
    const S = api.look.scheme, sc = s.taken.map((t) => t.reduce((a, q) => a + r.points(q), 0));
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 13px Figtree";
    const label = (p: number, x: number, y: number) => { c.fillStyle = s.turn === p && s.passed && !over && !gather ? "#FFD779" : S.text; c.fillText(`${NAMES[p]}  ${s.hands[p].length}`, x, y); c.fillStyle = sc[p] ? "#FF8A9B" : S.soft; c.font = "600 12px Figtree"; c.fillText(`${sc[p]} point${sc[p] === 1 ? "" : "s"}`, x, y + 16); c.font = "700 13px Figtree"; };
    label(1, 40, mid - h * 1.25); label(2, W / 2, 16); label(3, W - 40, mid - h * 1.25);
    c.fillStyle = sc[0] ? "#FF8A9B" : S.soft; c.font = "600 12px Figtree"; c.fillText(`Your points: ${sc[0]}`, W / 2, handY - h * 0.55 - (s.passed ? 4 : 62));
    if (!s.passed && !over) {
      c.fillStyle = picks.length === 3 ? "#FFD779" : S.panel; c.beginPath(); c.roundRect(btn.x, btn.y, btn.w, btn.h, 10); c.fill();
      c.fillStyle = picks.length === 3 ? "#1B1B1B" : S.soft; c.font = "700 15px Figtree"; c.fillText(picks.length === 3 ? `Pass to ${NAMES[1]}` : `Pick ${3 - picks.length} to pass`, W / 2, btn.y + btn.h / 2);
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
