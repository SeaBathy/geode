import type { Api, Gesture, Handle } from "../../arcade/types";
import { sfx } from "../../arcade/sfx";
import { ramps } from "../../art";
import { answers } from "./data";
import { fits, type Mark, marksOf } from "./rules";
import { letters, wordList } from "./words";

const ROWS = ["qwertyuiop", "asdfghjkl", ">zxcvbnm<"];
const [, violet] = ramps[3], [, pink] = ramps[5];
const css = `
.wg { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; gap: 6px; }
.wg.side { flex-direction: row; justify-content: center; gap: 28px; }
.wg .rows { display: grid; gap: var(--g); position: relative; } .wg .row5 { display: flex; gap: var(--g); }
.wg .cell { width: var(--t); height: var(--t); display: grid; place-items: center; position: relative; font-weight: 700; font-size: calc(var(--t) * .56); line-height: 1; text-transform: uppercase; }
.wg .cell::before, .wg .key::before { content: ""; position: absolute; inset: 0; z-index: 0; border-radius: 8px; }
.wg .cell::before { border: 2px solid var(--line); } .wg .cell span, .wg .key span { position: relative; }
.wg.light .cell::before { border-color: #8e978a; }
.wg .cell.now::before { border-color: var(--soft); } .wg .cell.on::before { border-color: var(--text); background: var(--panel); }
.wg .cell.ghost span { opacity: .5; }
.wg .m2 { color: #fff; } .wg .m2::before { border: 0 !important; background: ${violet} !important; border-radius: 0; clip-path: polygon(24% 0, 76% 0, 100% 24%, 100% 76%, 76% 100%, 24% 100%, 0 76%, 0 24%); }
.wg .cell.m2::after { content: ""; position: absolute; inset: 0; background: rgba(255, 255, 255, .22); clip-path: polygon(24% 0, 76% 0, 88% 12%, 12% 12%, 12% 88%, 0 76%, 0 24%); }
.wg .m1 { color: var(--text); } .wg .m1::before { border: max(3px, calc(var(--t) * .085)) solid ${pink} !important; border-radius: 50% !important; background: color-mix(in srgb, ${pink} 22%, transparent) !important; }
.wg.light .m1::before { border-color: #b8406f !important; }
.wg .m0 { color: var(--soft); } .wg .m0::before { border-color: transparent !important; background: color-mix(in srgb, var(--shade) 45%, transparent) !important; }
.wg.light .m0::before { background: rgba(0, 0, 0, .1) !important; }
.wg .board5 { position: relative; display: grid; gap: 5px; width: 100%; max-width: 520px; touch-action: none; } .wg.side .board5 { max-width: 460px; flex: 1; }
.wg .krow { display: flex; justify-content: center; gap: 3px; }
.wg .key { flex: 1 1 0; max-width: 10%; min-width: 0; height: var(--k); padding: 0; position: relative; display: grid; place-items: center; font: 700 21px Figtree, sans-serif; text-transform: uppercase; border: 0; background: none; color: var(--text); cursor: pointer; transition: transform .08s; }
.wg .key.m2 { color: #fff; } .wg .key::before { background: var(--panel); } .wg .key.wide { flex: 1.5 1 0; max-width: 15.6%; text-transform: none; font-size: 16px; letter-spacing: -.5px; } .wg .key:active, .wg .key.hit { transform: translateY(2px) scale(.94); }
.wg .key.m1::before { border-width: 3px !important; border-radius: 16px !important; } .wg .key.m2::before { clip-path: polygon(24% 0, 76% 0, 100% 16%, 100% 84%, 76% 100%, 24% 100%, 0 84%, 0 16%); }
.wg .key.m0 { color: color-mix(in srgb, var(--soft) 75%, transparent); } .wg .key.m0::before { background: none !important; }
.wg .key.go { color: var(--onAccent); } .wg .key.go::before { background: var(--accent); }
.wg .key svg { position: relative; width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.wg .tell { position: absolute; left: 50%; top: -22px; translate: -50% 0; background: var(--text); color: var(--bottom); font-weight: 700; font-size: 16px; padding: 7px 14px; border-radius: 9px; white-space: nowrap; opacity: 0; transition: opacity .15s; pointer-events: none; z-index: 2; } .wg .tell.on { opacity: 1; }
.wg .offer { display: grid; gap: 8px; width: 100%; max-width: 340px; text-align: center; } .wg.side .offer { max-width: 300px; } .wg .offer p { color: var(--text); font-size: 18px; }
.wg .offer button { min-height: 50px; border: 0; border-radius: 10px; font: 700 18px Figtree, sans-serif; background: var(--panel); color: var(--text); cursor: pointer; } .wg .offer .yes { background: var(--accent); color: var(--onAccent); }
`;

interface Saved { guesses: string[]; typed: string; tries: number; hints: number[] }

export async function start(api: Api): Promise<Handle> {
  const size = +api.variant || 5, pool = answers[size].split(" "), dictionary = new Set(await wordList("dictionary"));
  const word = !api.daily && api.level <= pool.length ? pool[api.level - 1] : pool[Math.floor(api.random() * pool.length)];
  const s: Saved = restore(api.saved);
  function restore(v: any): Saved {
    const fresh = { guesses: [], typed: "", tries: 6, hints: [] };
    if (!v || !Array.isArray(v.guesses) || letters(v.typed) === null || v.typed.length > size || !v.guesses.every((g: unknown) => letters(g)?.length === size) || !Array.isArray(v.hints) || v.guesses.includes(word)) return fresh;
    return { guesses: v.guesses, typed: v.typed, tries: Math.max(6, v.guesses.length, Math.min(99, Math.floor(+v.tries) || 6)), hints: v.hints.filter((i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < size) };
  }
  let over = false, flipping = false;
  const timers = new Set<number>(), later = (f: () => void, ms: number) => { const t = window.setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };

  const el = (tag: string, cls = "", text = "") => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const style = el("style"), root = el("div", "wg"), rows = el("div", "rows"), low = el("div", "board5"), tell = el("div", "tell");
  style.textContent = css; tell.setAttribute("role", "status"); api.host.append(style, root); root.append(rows, low);
  const keys = new Map<string, HTMLElement>();
  for (const r of ROWS) {
    const row = el("div", "krow");
    for (const k of r) {
      const b = el("button", `key${k === ">" || k === "<" ? " wide" : ""}`);
      if (k === "<") { b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/></svg>'; b.setAttribute("aria-label", "Delete"); } else b.append(el("span", "", k === ">" ? "Enter" : k));
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); press(k); }); b.addEventListener("mousedown", (e) => e.preventDefault());
      // Screen readers and the space bar send a click with no pointer.
      b.addEventListener("click", (e) => { if (!e.detail) press(k); });
      keys.set(k, b); row.append(b);
    }
    low.append(row);
  }
  low.append(tell);
  let grid: HTMLElement[][] = [], from = 0;

  /** The letters known to be in place from hints, shown faintly in the row being typed. */
  const known = (i: number) => (s.hints.includes(i) ? word[i] : "");
  const spent = () => s.guesses.length >= s.tries && !over;

  function build() {
    const total = s.tries, show = Math.min(total, 8); from = total - show;
    rows.replaceChildren(); grid = [];
    for (let r = from; r < total; r++) { const row = el("div", "row5"); grid.push(Array.from({ length: size }, () => { const c = el("div", "cell"); c.append(el("span")); row.append(c); return c; })); rows.append(row); }
    layout(); for (let r = from; r < total; r++) paint(r);
  }
  function layout() {
    const W = api.width, H = api.height, side = W > H * 1.35 && H < 520, n = grid.length || 6;
    root.classList.toggle("side", side); root.classList.toggle("light", !!api.look.scheme.light);
    const k = side ? Math.min(58, (H - 20) / 3) : Math.max(44, Math.min(60, H * 0.105)), g = H < 480 ? 4 : 6;
    const t = Math.floor(Math.min(64, ((side ? H - 6 : H - k * 3 - 32) - g * (n - 1)) / n, ((side ? W * 0.45 : W) - g * (size - 1)) / size));
    root.style.setProperty("--k", `${Math.floor(k)}px`); root.style.setProperty("--t", `${t}px`); root.style.setProperty("--g", `${g}px`);
  }
  function paint(r: number) {
    const cells = grid[r - from]; if (!cells) return;
    const done = s.guesses[r], marks = done && marksOf(done, word), now = r === s.guesses.length && !over;
    cells.forEach((c, i) => {
      const typed = done?.[i] ?? (now ? s.typed[i] : ""), l = typed || (now ? known(i) : "");
      c.firstChild!.textContent = l ?? ""; c.className = `cell${marks ? ` m${marks[i]}` : now ? (typed ? " on" : l ? " now ghost" : " now") : ""}`;
      if (marks) c.setAttribute("aria-label", `${l}, ${["not in the word", "in the word, wrong place", "right place"][marks[i]]}`);
    });
  }
  function best(): Map<string, Mark> {
    const m = new Map<string, Mark>();
    for (const g of s.guesses) marksOf(g, word).forEach((k, i) => m.set(g[i], Math.max(k, m.get(g[i]) ?? 0) as Mark));
    return m;
  }
  function paintKeys() {
    const m = best();
    for (const [k, b] of keys) { if (k === ">") b.classList.toggle("go", s.typed.length === size); else if (k !== "<") { b.className = `key${m.has(k) ? ` m${m.get(k)}` : ""}`; b.setAttribute("aria-label", m.has(k) ? `${k}, ${["not in the word", "wrong place", "right place"][m.get(k)!]}` : k); } }
  }
  function bar() {
    api.status(over ? "" : `Try ${Math.min(s.guesses.length + 1, s.tries)} of ${s.tries}`);
    const off = flipping || over || spent();
    api.tools([{ icon: "erase", label: "Clear", off: off || !s.typed, act: () => { s.typed = ""; api.sound("deselect"); changed(); } }, { icon: "hint", label: "Hint", off: off || open().length === 0, act: hint }]);
  }
  const changed = () => { api.save({ ...s }); paint(s.guesses.length); paintKeys(); bar(); };
  const say = (t: string) => { tell.textContent = t; tell.classList.add("on"); later(() => { if (tell.textContent === t) tell.classList.remove("on"); }, 1600); };
  const middle = (e: Element): [number, number] => { const a = e.getBoundingClientRect(), b = api.host.getBoundingClientRect(); return [a.x - b.x + a.width / 2, a.y - b.y + a.height / 2]; };

  /** Places nobody has found yet. */
  const open = () => [...word].map((_, i) => i).filter((i) => !s.hints.includes(i) && !s.guesses.some((g) => g[i] === word[i]));
  function hint() {
    const o = open(); if (!o.length || over || flipping || spent()) return;
    const i = o[(s.guesses.length * 3 + s.hints.length * 2 + 1) % o.length];
    s.hints.push(i); s.typed = ""; api.sound("hint"); api.hinted(); changed();
    const c = grid[s.guesses.length - from][i]; api.burst(...middle(c), 3, 0.4);
    if (!api.look.calm) c.animate([{ scale: 0.6 }, { scale: 1.15 }, { scale: 1 }], 220);
  }

  function press(k: string) {
    if (over || spent() || flipping) return;
    keys.get(k)?.classList.add("hit"); later(() => keys.get(k)?.classList.remove("hit"), 90);
    if (k === ">") { enter(); return; }
    if (k === "<") { if (!s.typed) return; s.typed = s.typed.slice(0, -1); api.sound("deselect", 0.6); changed(); return; }
    if (s.typed.length >= size) { api.sound("blocked", 0.5); return; }
    s.typed += k; api.sound("select", 0.6); api.buzz(5); changed();
    if (!api.look.calm) grid[s.guesses.length - from][s.typed.length - 1].animate([{ scale: 0.86 }, { scale: 1.08 }, { scale: 1 }], { duration: 130, easing: "ease-out" });
  }
  function refuse(text: string) {
    say(text); sfx.nope(); api.buzz(12);
    if (!api.look.calm) grid[s.guesses.length - from][0].parentElement!.animate([0, -7, 7, -5, 5, 0].map((x) => ({ translate: `${x}px` })), 260);
  }
  function enter() {
    const g = s.typed, r = s.guesses.length;
    if (g.length < size) return refuse(`${size} letters, please`);
    if (!dictionary.has(g) && g !== word) return refuse("Not in the word list");
    if (s.guesses.includes(g)) return refuse("You have tried that one");
    const before = best(), old = new Set(s.guesses.flatMap((x) => [...x].map((l, i) => (l === word[i] ? i : -1)))), marks = marksOf(g, word), cells = grid[r - from], calm = api.look.calm;
    s.guesses.push(g); s.typed = ""; flipping = true; over = g === word;
    if (!over) api.save({ ...s });
    const gap = calm ? 40 : 130, half = calm ? 0 : 120;
    let step = 0;
    cells.forEach((c, i) => {
      c.className = "cell on";
      if (!calm) c.animate([{ transform: "rotateX(0)" }, { transform: "rotateX(90deg)", offset: 0.5 }, { transform: "rotateX(0)" }], { duration: half * 2, delay: i * gap, easing: "ease-in-out" });
      later(() => {
        c.className = `cell m${marks[i]}`;
        if (marks[i] === 2) { api.chime(++step); if (!old.has(i) || over) api.burst(...middle(c), 3, 0.35); } else api.sound(marks[i] ? "select" : "deselect", 0.5);
      }, i * gap + half);
    });
    bar();
    later(() => {
      flipping = false; paintKeys();
      const fresh = marks.findIndex((m, i) => m === 2 && !old.has(i));
      if (over) return won(cells);
      if (fresh >= 0) { api.reward(3, 1, ...middle(cells[fresh])); api.buzz(10); } else if (marks.some((m, i) => m === 1 && !before.has(g[i]))) api.reward(5, 1, ...middle(cells[marks.indexOf(1)]));
      for (let k = r; k <= r + 1; k++) paint(k);
      bar(); lower();
    }, (size - 1) * gap + half * 2 + 30);
  }
  function won(cells: HTMLElement[]) {
    const left = s.tries - s.guesses.length, words = ["Just in time", "Well found", "Good", "Great", "Superb", "Wow"];
    cells.forEach((c, i) => {
      if (!api.look.calm) c.animate([{ translate: "0 0" }, { translate: "0 -22px", offset: 0.4, easing: "ease-in" }, { translate: "0 0", offset: 0.75 }, { translate: "0 -5px", offset: 0.88 }, { translate: "0 0" }], { duration: 480, delay: i * 70, easing: "ease-out" });
      later(() => { api.burst(...middle(c), [3, 5, 0, 6, 4, 1][i], 0.9); api.chime(5 + i); if (!i) sfx.made(); }, 120 + i * 70);
    });
    const [x, y] = middle(cells[Math.floor(size / 2)]);
    api.buzz(20); api.say(words[Math.min(left, 5)], x, Math.max(50, y - 40), 3); api.reward(3, 3 + Math.min(left, 3), x, y);
    later(() => api.end({ won: true, perfect: s.guesses.length <= 4, title: word.toUpperCase(), text: "That's the word.", figures: [["Tries", `${s.guesses.length}`]] }), 1100);
  }

  /** The keyboard, or the offer of another try once they have run out. */
  let offer: HTMLElement | null = null;
  function lower() {
    if (!spent()) { offer?.remove(); offer = null; low.style.display = ""; return; }
    if (offer) return;
    low.style.display = "none"; offer = el("div", "offer");
    const more = el("button", "yes", `One more try (${api.chances} left)`), show = el("button", "", "Show me the word");
    more.onclick = () => { if (!api.chance()) return; s.tries++; api.sound("deal"); api.save({ ...s }); lower(); build(); paintKeys(); bar(); };
    show.onclick = () => {
      if (over) return;
      over = true; const last = grid[grid.length - 1]; api.sound("hint");
      last.forEach((c, i) => { c.firstChild!.textContent = word[i]; c.className = "cell m2"; if (!api.look.calm) c.animate([{ transform: "rotateX(90deg)" }, { transform: "rotateX(0)" }], { duration: 180, delay: i * 60, fill: "backwards" }); });
      later(() => api.end({ won: false, title: `It was ${word.toUpperCase()}`, text: "A tricky one. Now you know it, have another go." }), 1000);
    };
    if (api.chances) offer.append(el("p", "", "So close. That was the last try, but you can have another."), more); else offer.append(el("p", "", "That was the last try."));
    offer.append(show); root.append(offer);
  }

  const typed = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || root.closest("[inert]")) return;
    const t = e.target as HTMLElement, elsewhere = t.closest?.("button") && !low.contains(t);
    if (e.key === "Enter" && !elsewhere && !offer) { e.preventDefault(); if (!e.repeat) press(">"); }
    else if (e.key === "Backspace") { e.preventDefault(); press("<"); }
    else if (/^[a-z]$/i.test(e.key) && !e.repeat) { if (elsewhere) t.blur(); press(e.key.toLowerCase()); }
  };
  addEventListener("keydown", typed);
  build(); paintKeys(); bar(); lower();

  return {
    destroy() { removeEventListener("keydown", typed); timers.forEach(clearTimeout); style.remove(); root.remove(); },
    resize: layout, relook: layout,
    demo(): Gesture | null {
      if (over || flipping) return null;
      if (offer) return [middle(offer.querySelector("button")!)];
      const past = s.guesses.map((g) => [g, marksOf(g, word)] as const), aim = pool.find((w) => s.hints.every((i) => w[i] === word[i]) && past.every(([g, m]) => fits(w, g, m)) && (past.length > 0 || w !== word)) ?? word;
      return [middle(keys.get(!aim.startsWith(s.typed) ? "<" : s.typed.length === size ? ">" : aim[s.typed.length])!)];
    },
  };
}
