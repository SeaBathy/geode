import type { Api, Gesture, Handle } from "../../arcade/types";
import { sfx } from "../../arcade/sfx";
import { drawGem, ramps } from "../../art";
import { wordList } from "../guess/words";
import { type Group, puzzles } from "./data";
import { mix } from "./rules";

/** One gem for each step of difficulty. */
const gems = [6, 5, 4, 3], inks = ["#06323B", "#4A1330", "#3A2203", "#FFFFFF"];
const css = `
.wgr { position: absolute; inset: 0; } .wgr .area { position: absolute; left: 50%; top: 0; translate: -50% 0; }
.wgr .tile, .wgr .band { position: absolute; left: 0; top: 0; transition: translate .24s cubic-bezier(.3, .9, .4, 1); }
.wgr .tile { padding: 0; border: 0; border-radius: 10px; background: var(--panel); color: var(--text); font-family: Figtree, sans-serif; font-weight: 700; line-height: 1; cursor: pointer; box-shadow: inset 0 0 0 1.5px var(--line); touch-action: none; white-space: nowrap; overflow: hidden; }
.wgr.light .tile { background: #f4f5f0; } .wgr .tile::first-letter { text-transform: uppercase; }
.wgr .tile.hint { box-shadow: inset 0 0 0 3px var(--accent); } .wgr .tile.on { background: var(--accent); color: var(--onAccent); scale: .95; box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--onAccent) 35%, transparent); }
.wgr .tile:focus-visible { outline: 3px solid var(--text); outline-offset: 1px; }
.wgr .band { border-radius: 10px; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 4px 8px; text-align: center; line-height: 1.22; } .wgr .band b { display: block; font-size: 18px; } .wgr .band span { font-size: 16px; } .wgr .band canvas { width: 40px; height: 40px; padding: 5px; border-radius: 50%; background: rgba(0, 0, 0, .28); flex: none; }
.wgr .foot { position: absolute; left: 0; display: flex; align-items: center; gap: 10px; height: 52px; }
.wgr .foot p { flex: 1; color: var(--text); font-size: 17px; font-weight: 700; line-height: 1.2; } .wgr .go { width: 124px; height: 50px; border: 0; border-radius: 10px; background: var(--accent); color: var(--onAccent); font: 700 18px Figtree, sans-serif; cursor: pointer; transition: scale .1s; } .wgr .go:active { scale: .96; }
.wgr .go[aria-disabled=true] { background: var(--panel); color: var(--soft); } .wgr.still .tile, .wgr.still .band { transition: none; }
`;

interface Saved { order: number[]; solved: number[]; picked: number[]; tried: string[]; mistakes: number; clue: number }

export async function start(api: Api): Promise<Handle> {
  // Stored puzzles in order; today's game and everything after the last one are fresh mixes.
  const p: Group[] = !api.daily && api.level <= puzzles.length ? puzzles[api.level - 1] : mix(puzzles, new Set(await wordList("dictionary")), api.random);
  const words = p.flatMap((g) => g.words), of = (i: number) => i >> 2, first = words.map((_, i) => i);
  for (let i = 15; i > 0; i--) { const j = Math.floor(api.random() * (i + 1)); [first[i], first[j]] = [first[j], first[i]]; }
  const s = restore(api.saved);
  function restore(v: any): Saved {
    const ints = (a: unknown, top: number): number[] => (Array.isArray(a) ? [...new Set(a.filter((i) => Number.isInteger(i) && i >= 0 && i < top))] : []);
    const order = ints(v?.order, 16), solved = ints(v?.solved, 4), count = (n: unknown, top: number) => Math.max(0, Math.min(top, Math.floor(Number(n)) || 0));
    if (order.length !== 16 || solved.length === 4) return { order: first, solved: [], picked: [], tried: [], mistakes: 0, clue: 0 };
    return { order, solved, picked: ints(v.picked, 16).filter((i) => !solved.includes(of(i))).slice(0, 4), tried: Array.isArray(v.tried) ? v.tried.filter((t: unknown) => typeof t === "string").slice(-200) : [], mistakes: count(v.mistakes, 999), clue: count(v.clue, 5) };
  }
  let over = false, busy = false, tw = 70, th = 70, gap = 6;
  const timers = new Set<number>(), later = (f: () => void, ms: number) => { const t = window.setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };
  const el = (tag: string, cls = "", text = "") => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const style = el("style"), root = el("div", "wgr"), area = el("div", "area"), foot = el("div", "foot"), note = el("p"), go = el("button", "go", "Submit");
  style.textContent = css; note.setAttribute("role", "status"); api.host.append(style, root); root.append(area); foot.append(note, go); area.append(foot);
  const press = (b: HTMLElement, f: () => void) => { b.addEventListener("pointerdown", (e) => { e.preventDefault(); f(); }); b.addEventListener("click", (e) => { if (!e.detail) f(); }); };
  const tiles = words.map((w, i) => { const b = el("button", "tile", w); press(b, () => toggle(i)); area.append(b); return b; }), bands = new Map<number, HTMLElement>();
  press(go, submit);

  const pen = document.createElement("canvas").getContext("2d")!;
  function layout() {
    const W = api.width, H = api.height; root.classList.toggle("light", !!api.look.scheme.light);
    const w = Math.min(W, 680); gap = W < 360 ? 4 : 7; tw = (w - gap * 3) / 4; th = Math.min((H - 58 - gap * 4) / 4, Math.max(104, tw * 0.8), 124);
    area.style.width = `${w}px`; area.style.height = `${th * 4 + gap * 4 + 52}px`; area.style.top = `${Math.max(0, (H - th * 4 - gap * 4 - 56) * 0.4)}px`;
    foot.style.top = `${th * 4 + gap * 4}px`; foot.style.width = `${w}px`;
    pen.font = "700 20px Figtree, sans-serif";
    const most = Math.min(24, th * 0.36, tw * 0.24);
    tiles.forEach((t, i) => { const m = pen.measureText(words[i][0].toUpperCase() + words[i].slice(1)).width / 20; t.style.width = `${tw}px`; t.style.height = `${th}px`; t.style.fontSize = `${Math.min(most, (tw - (gap < 5 ? 3 : 8)) / m)}px`; });
    place();
  }
  /** Solved groups fill rows from the top; the rest keep their order below. */
  function place() {
    const rest = s.order.filter((i) => !s.solved.includes(of(i))), at = (e: HTMLElement, c: number, r: number) => { e.style.translate = `${c * (tw + gap)}px ${r * (th + gap)}px`; };
    s.solved.forEach((g, r) => { for (let k = 0; k < 4; k++) at(tiles[g * 4 + k], k, r); const b = bands.get(g); if (b) { at(b, 0, r); b.style.width = `${tw * 4 + gap * 3}px`; b.style.height = `${th}px`; } });
    rest.forEach((i, k) => at(tiles[i], k % 4, s.solved.length + Math.floor(k / 4)));
  }
  function band(g: number) {
    const b = el("div", "band"), text = el("div"), icon = document.createElement("canvas");
    icon.width = icon.height = 102; drawGem(icon.getContext("2d")!, gems[g], 51, 51, 46);
    text.append(el("b", "", p[g].name), el("span", "", p[g].words.join(", "))); b.append(icon, text); b.style.background = ramps[gems[g]][1]; b.style.color = inks[g];
    bands.set(g, b); area.append(b); for (let k = 0; k < 4; k++) tiles[g * 4 + k].style.visibility = "hidden";
    return b;
  }
  function paint() {
    const clue = clueWords();
    tiles.forEach((t, i) => { t.classList.toggle("on", s.picked.includes(i)); t.classList.toggle("hint", clue.includes(i)); t.setAttribute("aria-pressed", `${s.picked.includes(i)}`); });
    go.setAttribute("aria-disabled", `${s.picked.length !== 4 || over}`);
    api.status(s.mistakes ? `${s.mistakes} ${s.mistakes === 1 ? "mistake" : "mistakes"}` : "");
    api.tools([
      { icon: "shuffle", label: "Shuffle", off: over, act: () => { if (over || busy) return; for (let i = 15; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.order[i], s.order[j]] = [s.order[j], s.order[i]]; } api.sound("shuffle"); changed(); place(); } },
      { icon: "erase", label: "Clear", off: over || !s.picked.length, act: () => { if (busy || over) return; s.picked = []; api.sound("deselect"); changed(); } },
      { icon: "hint", label: "Hint", off: over || s.clue >= 5, act: hint },
    ]);
  }
  const changed = () => { if (!over) api.save({ ...s }); paint(); };
  const middle = (e: Element): [number, number] => { const a = e.getBoundingClientRect(), b = api.host.getBoundingClientRect(); return [a.x - b.x + a.width / 2, a.y - b.y + a.height / 2]; };
  const next = () => [0, 1, 2, 3].find((g) => !s.solved.includes(g)) ?? 0;
  const clueWords = () => (s.clue > 1 && !over ? [0, 1, 2, 3].slice(0, s.clue - 1).map((k) => next() * 4 + k) : []);
  /** First the name of the easiest group left, then its words one at a time. */
  function hint() { if (over || busy || s.clue >= 5) return; s.clue++; note.textContent = `Look for: ${p[next()].name}`; api.sound("hint"); api.hinted(); changed(); }

  function toggle(i: number) {
    if (over || busy || s.solved.includes(of(i))) return;
    if (s.picked.includes(i)) { s.picked = s.picked.filter((x) => x !== i); api.sound("deselect", 0.7); }
    else if (s.picked.length >= 4) { api.sound("blocked", 0.5); note.textContent = "Four is enough. Submit, or put one back."; return; }
    else { s.picked.push(i); api.sound("select"); api.buzz(6); if (!api.look.calm) tiles[i].animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], 130); }
    note.textContent = s.clue ? `Look for: ${p[next()].name}` : ""; changed();
  }
  function submit() {
    if (over || busy) return;
    if (s.picked.length !== 4) { note.textContent = "Pick four words first."; api.sound("blocked", 0.5); return; }
    const key = [...s.picked].sort((a, b) => a - b).join(), tally = [0, 0, 0, 0]; s.picked.forEach((i) => tally[of(i)]++);
    const most = Math.max(...tally), g = tally.indexOf(most), calm = api.look.calm;
    if (most < 4) {
      const again = s.tried.includes(key); if (!again) { s.tried = [...s.tried, key].slice(-200); s.mistakes++; }
      note.textContent = again ? "You have tried those four." : most === 3 ? "So close: one away." : "Not a group. Try again.";
      sfx.nope(); api.buzz(14); if (!calm) s.picked.forEach((i) => tiles[i].animate([0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 280));
      changed(); return;
    }
    // The four hop, slide together into the next row, and turn into one band.
    const four = [...s.picked].sort((a, b) => s.order.indexOf(a) - s.order.indexOf(b)), row = s.solved.length, hop = calm ? 0 : 70;
    s.solved.push(g); s.picked = []; s.clue = 0; over = s.solved.length === 4; busy = true; note.textContent = ""; changed();
    four.forEach((i, k) => { tiles[i].classList.add("on"); later(() => { api.chime(1 + row * 2 + k); if (!calm) tiles[i].animate([{ transform: "translateY(0)" }, { transform: "translateY(-12px)" }, { transform: "translateY(0)" }], { duration: 200, easing: "ease-out" }); }, k * hop); });
    later(() => { four.forEach((i) => (tiles[i].style.zIndex = "1")); place(); }, hop * 4 + (calm ? 0 : 90));
    later(() => {
      const b = band(g); place(); if (!calm) b.animate([{ transform: "scale(.94)", opacity: 0.4 }, { transform: "scale(1.03)", opacity: 1 }, { transform: "scale(1)" }], 240);
      const [x, y] = middle(b); for (const k of [-1.5, -0.5, 0.5, 1.5]) api.burst(x + k * tw, y, gems[g], 0.6); api.reward(gems[g], 1 + g, x, y); sfx.made(); api.buzz(14); busy = false;
      if (over) finish();
    }, hop * 4 + (calm ? 20 : 350));
  }
  function finish() {
    s.solved.forEach((g, k) => later(() => { const b = bands.get(g)!; api.burst(...middle(b), gems[g], 1.3); api.chime(8 + k); if (!api.look.calm) b.animate([{ transform: "scale(1)" }, { transform: "scale(1.04)" }, { transform: "scale(1)" }], 220); }, 260 + k * 110));
    later(() => { api.buzz(20); if (!s.mistakes) api.say("Perfect", api.width / 2, th * 2, 4); }, 700);
    later(() => api.end({ won: true, perfect: !s.mistakes, title: s.mistakes ? undefined : "Perfect", figures: [["Mistakes", `${s.mistakes}`]] }), 1500);
  }
  root.classList.add("still"); s.solved.forEach(band); layout(); if (s.clue) note.textContent = `Look for: ${p[next()].name}`; paint();
  const thaw = requestAnimationFrame(() => root.classList.toggle("still", api.look.calm));

  return {
    destroy() { cancelAnimationFrame(thaw); timers.forEach(clearTimeout); style.remove(); root.remove(); },
    resize: layout, relook() { root.classList.toggle("still", api.look.calm); layout(); },
    demo(): Gesture | null {
      if (over || busy) return null;
      const g = next(), wrong = s.picked.find((i) => of(i) !== g);
      if (wrong !== undefined) return [middle(tiles[wrong])];
      return [middle(s.picked.length === 4 ? go : tiles[[0, 1, 2, 3].map((k) => g * 4 + k).find((i) => !s.picked.includes(i))!])];
    },
  };
}
