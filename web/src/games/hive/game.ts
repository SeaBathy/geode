// Letter Hive: make words from seven letters; every word needs the one in the middle.
import { frameNow } from "../../arcade/clock";
import { slab } from "../../arcade/solid";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { wordList } from "../guess/words";

/** Words a family game should not ask for or show. */
const NOT = new Set(["anal", "anus", "arse", "bitch", "boob", "boobs", "butt", "cock", "coon", "crap", "cunt", "damn", "dick", "dildo", "dyke", "fag", "fuck", "gook", "hell", "homo", "jism", "kike", "nazi", "nigger", "piss", "porn", "prick", "pube", "rape", "rapist", "semen", "sexy", "shit", "slut", "spic", "tits", "titty", "twat", "whore", "abortion", "aborted", "suicide", "murder", "murderer", "kill", "killer", "drug", "drugs", "heroin", "cocaine", "penis", "vagina", "sperm", "erotic", "orgasm"]);
const ok = (w: string) => /^[a-z]+$/.test(w) && !NOT.has(w) && ![...NOT].some((b) => b.length > 4 && w.includes(b));
export const points = (w: string, letters: string) => (w.length === 4 ? 1 : w.length) + (new Set(w).size === 7 && [...letters].every((ch) => w.includes(ch)) ? 7 : 0);

interface Puzzle { letters: string; centre: string; answers: string[]; goal: number }
interface Saved { found: string[]; order: string; typed?: string }

async function make(level: number, random: () => number): Promise<Puzzle> {
  const [easy, common] = await Promise.all([wordList("easy"), wordList("common")]), four = common.filter((w) => w.length >= 4 && ok(w));
  const bases = easy.filter((w) => w.length >= 7 && ok(w) && new Set(w).size === 7 && !w.includes("s"));
  // More answers, and so more to find, as the levels go on, with a lighter one now and then.
  const e = level > 10 && level % 5 === 1 ? level * 0.5 : level, lo = 14 + Math.min(20, e / 4), hi = 30 + Math.min(60, e * 0.8);
  let best: Puzzle | null = null;
  for (let k = 0; k < 400; k++) {
    const base = bases[Math.floor(random() * bases.length)], letters = [...new Set(base)].sort().join(""), centre = letters[Math.floor(random() * 7)], set = new Set(letters);
    const answers = four.filter((w) => w.includes(centre) && [...w].every((ch) => set.has(ch)));
    const p = { letters, centre, answers, goal: Math.min(answers.length, Math.round(5 + Math.min(25, e * 0.35) + answers.length * 0.12)) };
    if (answers.length >= lo && answers.length <= hi) return p;
    if (!best || Math.abs(answers.length - (lo + hi) / 2) < Math.abs(best.answers.length - (lo + hi) / 2)) best = p;
  }
  return best!;
}

export async function start(api: Api): Promise<Handle> {
  const p = await make(api.daily ? 12 : api.level, api.random), dictionary = new Set((await wordList("dictionary")).filter(ok));
  for (const w of p.answers) dictionary.add(w);
  const good = (v: any): v is Saved => v && Array.isArray(v.found) && v.found.every((w: any) => typeof w === "string" && /^[a-z]+$/.test(w)) && typeof v.order === "string" && v.order.length === 6;
  const outer = [...p.letters].filter((ch) => ch !== p.centre).join("");
  let s: Saved = good(api.saved) && [...api.saved.order].sort().join("") === [...outer].sort().join("") ? api.saved : { found: [], order: outer };
  let typed = typeof s.typed === "string" && /^[a-z]{0,19}$/.test(s.typed) ? s.typed : "", over = false, frame = 0, last = 0, timer = 0, shake = 0, pop = -1, popT = 0, note = "", noteT = 0, hintWord = "";
  const score = () => s.found.reduce((n, w) => n + points(w, p.letters), 0), counted = () => s.found.length;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let W = 360, H = 600, dpr = 1, R = 40, cx = 180, cy = 300, typedY = 100, keys: { x: number; y: number; w: number; h: number; t: string }[] = [], listY = 0;
  const cells = () => [[0, 0], ...[0, 1, 2, 3, 4, 5].map((k) => { const a = (k / 6) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * R * 1.78, Math.sin(a) * R * 1.78]; })];
  function layout() {
    W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr;
    R = Math.min(W / 7.6, H / 11, 54); typedY = Math.max(56, H * 0.12); cx = W / 2; cy = typedY + 46 + R * 2.8;
    const bw = Math.min(110, (W - 40) / 3), by = cy + R * 2.9;
    keys = ["Delete", "Mix", "Enter"].map((t, i) => ({ x: W / 2 + (i - 1.5) * (bw + 10) + 5, y: by, w: bw, h: 46, t }));
    listY = by + 62; wake();
  }
  function hex(x: number, y: number, r: number) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
  function draw() {
    const S = api.look.scheme, gem = (api.level * 3) % 7;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    // Progress towards the goal.
    const bw = Math.min(W - 40, 420), bx = (W - bw) / 2, k = Math.min(1, counted() / p.goal);
    slab(c, bx, 12, bw, 10, 5, S.panel, 1); c.fillStyle = ramps[gem][2]; c.beginPath(); c.roundRect(bx, 12, Math.max(10, bw * k), 10, 5); c.fill();
    c.font = "600 14px Figtree"; c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = S.soft; c.fillText(`${counted()} of ${p.goal} words`, bx, 36);
    c.textAlign = "right"; c.fillText(`${score()} points`, bx + bw, 36);
    // What is being typed, with the middle letter in its colour.
    const shakeX = Math.sin(shake * 40) * shake * 10;
    c.textAlign = "center"; c.font = "700 32px Figtree";
    const total = c.measureText(typed.toUpperCase()).width; let x = W / 2 - total / 2 + shakeX;
    for (const ch of typed) { const w = c.measureText(ch.toUpperCase()).width; c.fillStyle = ch === p.centre ? ramps[gem][2] : S.text; c.textAlign = "left"; c.fillText(ch.toUpperCase(), x, typedY); x += w; }
    if (!typed) { c.fillStyle = S.soft; c.font = "600 18px Figtree"; c.textAlign = "center"; c.fillText(noteT > 0 ? note : "Tap letters to make a word", W / 2, typedY); }
    else if (noteT > 0) { c.fillStyle = S.accent; c.font = "700 16px Figtree"; c.textAlign = "center"; c.fillText(note, W / 2, typedY + 30); }
    // The hive.
    const order = [p.centre, ...s.order];
    cells().forEach(([dx, dy], i) => {
      const scale = pop === i ? 1 - Math.sin(popT * Math.PI) * 0.08 : 1;
      hex(cx + dx, cy + dy, R * scale); c.fillStyle = i === 0 ? ramps[gem][1] : mix(S.panel, S.text, 0.1); c.fill();
      c.lineWidth = 2; c.strokeStyle = i === 0 ? ramps[gem][2] : S.line; c.stroke();
      c.fillStyle = i === 0 ? "#fff" : S.text; c.font = `700 ${R * 0.72}px Figtree`; c.textAlign = "center"; c.fillText(order[i].toUpperCase(), cx + dx, cy + dy + 2);
    });
    for (const b of keys) { c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 23); c.fillStyle = b.t === "Enter" && typed.length >= 4 ? S.accent : S.panel; c.fill(); c.strokeStyle = S.line; c.lineWidth = 1.5; c.stroke(); c.fillStyle = b.t === "Enter" && typed.length >= 4 ? S.onAccent : S.text; c.font = "700 16px Figtree"; c.fillText(b.t, b.x + b.w / 2, b.y + b.h / 2); }
    // Words found so far, newest first.
    c.font = "600 15px Figtree"; c.textAlign = "left"; let lx = 16, ly = listY + 8;
    for (const w of [...s.found].reverse()) { const t = w.toUpperCase(), tw = c.measureText(t).width + 18; if (lx + tw > W - 10) { lx = 16; ly += 26; } if (ly > H - 10) break; const pang = points(w, p.letters) > w.length; c.fillStyle = pang ? ramps[4][2] : S.soft; c.fillText(t, lx, ly); lx += tw; }
    if (hintWord && !s.found.includes(hintWord)) { c.textAlign = "center"; c.fillStyle = S.accent; c.font = "700 15px Figtree"; c.fillText(`Try a word starting ${hintWord.slice(0, 2).toUpperCase()}, ${hintWord.length} letters`, W / 2, cy - R * 2.6); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0;
    shake = Math.max(0, shake - dt * 3); popT = Math.min(1, popT + dt * 7); noteT = Math.max(0, noteT - dt);
    draw(); if ((shake > 0 || popT < 1 || noteT > 0) && !frame) frame = requestAnimationFrame(tick);
  }
  const keep = () => api.save({ ...s, typed });
  const say = (t: string) => { note = t; noteT = 1.4; wake(); };
  function press(ch: string) { if (over || typed.length >= 19) return; typed += ch; keep(); api.sound("select", 0.4); api.buzz(3); const i = [p.centre, ...s.order].indexOf(ch); pop = i; popT = 0; wake(); }
  function enter() {
    if (over) return;
    const w = typed; typed = ""; keep();
    const bad = (why: string) => { shake = 1; sfx.nope(); say(why); };
    if (w.length < 4) return bad("At least four letters");
    if (!w.includes(p.centre)) return bad(`Every word needs ${p.centre.toUpperCase()}`);
    if (s.found.includes(w)) return bad("Found already");
    if (!dictionary.has(w)) return bad("Not in the word list");
    s.found.push(w); const pts = points(w, p.letters), pang = pts > w.length;
    api.chime(Math.min(12, w.length - 2)); api.buzz(pang ? 25 : 8); api.burst(W / 2, typedY, pang ? 4 : (api.level * 3) % 7, pang ? 2 : 0.3 + w.length * 0.1); if (pang) { sfx.orb(); jc.confetti(W / 2, typedY, W); jc.shake(5); } else sfx.burst(Math.min(9, w.length - 3)); jc.ring(W / 2, typedY, 30 + w.length * 8);
    say(pang ? `Every letter! +${pts}` : w.length >= 7 ? `Splendid! +${pts}` : w.length >= 5 ? `Good +${pts}` : `+${pts}`);
    if (pang || w.length >= 6) api.reward(pang ? 4 : (api.level * 3) % 7, pang ? 3 : 1, W / 2, typedY);
    if (pang) { api.sound("surge"); api.say("All seven!", W / 2, cy, 4); }
    if (w === hintWord) hintWord = "";
    api.score(score()); keep(); bar();
    if (counted() >= p.goal) { over = true; timer = window.setTimeout(() => api.end({ won: true, figures: [["Words", `${counted()}`], ["Points", `${score()}`]], perfect: s.found.some((x) => points(x, p.letters) > x.length) }), 900); }
  }
  function mixUp() { const a = [...s.order]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } s.order = a.join(""); api.sound("shuffle", 0.6); keep(); wake(); }
  function bar() {
    api.status("");
    api.tools([{ icon: "hint", label: "Hint", off: over, act: () => { const left = p.answers.filter((w) => !s.found.includes(w)).sort((a, b) => a.length - b.length); if (!left.length) return; hintWord = left[0]; api.sound("hint"); api.hinted(); wake(); } }]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return;
    const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.x, y = e.clientY - rect.y, order = [p.centre, ...s.order];
    const i = cells().findIndex(([dx, dy]) => Math.hypot(x - cx - dx, y - cy - dy) < R * 0.92);
    if (i >= 0) return press(order[i]);
    const b = keys.find((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h);
    if (b?.t === "Delete") { typed = typed.slice(0, -1); keep(); api.sound("deselect", 0.5); wake(); } else if (b?.t === "Mix") mixUp(); else if (b?.t === "Enter") enter();
  });
  const type = (e: KeyboardEvent) => {
    if (over || api.paused || e.ctrlKey || e.metaKey) return;
    if (e.key === "Enter") { e.preventDefault(); enter(); } else if (e.key === "Backspace") { typed = typed.slice(0, -1); wake(); } else if (e.key === " ") { e.preventDefault(); mixUp(); }
    else if (/^[a-z]$/i.test(e.key) && p.letters.includes(e.key.toLowerCase())) press(e.key.toLowerCase());
  };
  addEventListener("keydown", type);
  layout(); bar(); api.score(score());

  const tapFor = (ch: string): [number, number] => { const i = [p.centre, ...s.order].indexOf(ch), [dx, dy] = cells()[i]; return [cx + dx, cy + dy]; };
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("keydown", type); jc.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      const want = p.answers.filter((w) => !s.found.includes(w)).sort((a, b) => b.length - a.length)[0];
      if (!want) return null;
      if (!want.startsWith(typed)) { const k = keys[0]; return [[k.x + k.w / 2, k.y + k.h / 2]]; }
      if (typed === want) { const k = keys[2]; return [[k.x + k.w / 2, k.y + k.h / 2]]; }
      return [tapFor(want[typed.length])];
    },
  };
}
