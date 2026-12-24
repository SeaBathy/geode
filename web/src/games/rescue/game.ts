// Word Rescue: guess the hidden word a letter at a time before the crystal cracks apart.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import { wordList } from "../guess/words";

const KEYS = "QWERTYUIOP ASDFGHJKL ZXCVBNM".split(" ");
/** Word length and cracks allowed by level: longer words, then fewer cracks. */
const plan = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return { len: Math.min(9, 5 + Math.floor(e / 8)), cracks: e < 10 ? 8 : e < 30 ? 7 : e < 70 ? 6 : 5 }; };

export async function start(api: Api): Promise<Handle> {
  const p = plan(api.daily ? 18 : api.level), easy = (await wordList("easy")).filter((w) => /^[a-z]+$/.test(w) && w.length === p.len);
  const word = easy[Math.floor(api.random() * easy.length)] ?? "crystal", gem = (api.level * 5) % 7;
  const valid = (v: any) => v && typeof v.tried === "string" && /^[a-z]*$/.test(v.tried) && Number.isInteger(v.extra);
  let tried: string = valid(api.saved) ? api.saved.tried : "", extra: number = valid(api.saved) ? api.saved.extra : 0, over = false, frame = 0, last = 0, timer = 0, shake = 0, pop = -1, popT = 0;
  const wrong = () => [...tried].filter((ch) => !word.includes(ch)).length, found = () => [...word].every((ch) => tried.includes(ch)), allowed = () => p.cracks + extra;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let W = 360, H = 600, dpr = 1, kw = 32, kh = 46, ky = 400, slot = 34;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; kw = Math.min(46, (W - 16) / 10.2); kh = Math.min(56, kw * 1.35); ky = H - kh * 3 - 30; slot = Math.min(44, (W - 24) / word.length); wake(); }
  const keyAt = (row: number, i: number): [number, number] => [W / 2 + (i - (KEYS[row].length - 1) / 2) * kw * 1.04, ky + row * (kh + 8)];
  function draw() {
    const S = api.look.scheme, k = wrong(), max = allowed(), cx = W / 2, cy = Math.max(110, (ky - 70) / 2), R = Math.min(W * 0.22, (ky - 140) * 0.42);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    // The crystal, cracking a little more with every wrong letter.
    c.save(); c.translate(cx + Math.sin(shake * 40) * shake * 8, cy);
    const q = ramps[gem], broke = over && !found();
    if (!broke) { drawGem(c, gem, 0, 0, R); c.strokeStyle = mix(q[0], "#000", 0.3); c.lineWidth = 2.5; c.lineCap = "round";
      for (let i = 0; i < k; i++) { const a = (i * 2.39) % (Math.PI * 2), len = R * (0.45 + (i % 3) * 0.15); c.beginPath(); c.moveTo(Math.cos(a) * R * 0.1, Math.sin(a) * R * 0.1); c.lineTo(Math.cos(a + 0.3) * len * 0.6, Math.sin(a + 0.3) * len * 0.6); c.lineTo(Math.cos(a) * len, Math.sin(a) * len); c.stroke(); } }
    c.restore();
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "600 15px Figtree"; c.fillStyle = k >= max - 1 && !over ? "#FF8A9B" : S.soft; c.fillText(over ? "" : `${max - k} crack${max - k === 1 ? "" : "s"} left`, cx, cy + R + 22);
    // The word.
    const y = ky - 50, x0 = W / 2 - (word.length * slot) / 2;
    [...word].forEach((ch, i) => {
      const x = x0 + i * slot + slot / 2, show = tried.includes(ch) || over;
      c.fillStyle = S.line; c.fillRect(x - slot * 0.38, y + slot * 0.42, slot * 0.76, 3);
      if (show) { const s2 = pop === i ? 1 + Math.sin(popT * Math.PI) * 0.25 : 1; c.save(); c.translate(x, y + 4); c.scale(s2, s2); c.font = `700 ${slot * 0.7}px Figtree`; c.fillStyle = tried.includes(ch) ? S.text : "#FF8A9B"; c.fillText(ch.toUpperCase(), 0, 0); c.restore(); }
    });
    KEYS.forEach((row, rr) => [...row].forEach((L, i) => {
      const [x, y2] = keyAt(rr, i), ch = L.toLowerCase(), used = tried.includes(ch), good = used && word.includes(ch);
      c.beginPath(); c.roundRect(x - kw / 2, y2, kw * 0.94, kh, 8); c.fillStyle = good ? mix(S.panel, q[1], 0.6) : used ? mix(S.panel, S.bottom, 0.6) : S.panel; c.fill();
      c.fillStyle = used && !good ? mix(S.soft, S.bottom, 0.5) : S.text; c.font = `700 ${Math.min(20, kw * 0.5)}px Figtree`; c.fillText(L, x - kw * 0.03, y2 + kh / 2);
    }));
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; shake = Math.max(0, shake - dt * 3); popT = Math.min(1, popT + dt * 5); draw(); if ((shake > 0 || popT < 1) && !frame) frame = requestAnimationFrame(tick); }
  function guess(ch: string) {
    if (over || tried.includes(ch)) return;
    tried += ch; api.save({ tried, extra });
    if (word.includes(ch)) {
      const n = [...word].filter((x) => x === ch).length, y = ky - 50, x0 = W / 2 - (word.length * slot) / 2; pop = word.indexOf(ch); popT = 0;
      api.tone("chirp", 1 + n * 0.1, 0.6); api.burst(x0 + pop * slot + slot / 2, y, gem, 0.3 + n * 0.2); if (n >= 2) api.say(`×${n}`, x0 + pop * slot + slot / 2, y - 30, gem);
      if (found()) { over = true; api.sound("surge"); sfx.win(); jc.confetti(W / 2, ky / 2, W); api.chime(10); api.burst(W / 2, ky / 2, gem, 1.6); api.reward(gem, 1 + Math.max(0, allowed() - wrong()) / 2, W / 2, ky / 2); timer = window.setTimeout(() => api.end({ won: true, title: word.toUpperCase(), figures: [["Wrong letters", `${wrong()}`]], perfect: wrong() <= 1 }), 1100); }
    } else {
      shake = 1; api.tone("hit", 1.4, 0.5); api.buzz(14);
      if (wrong() >= allowed()) { over = true; api.tone("boom", 1.4, 0.6); sfx.lose(); jc.smoke(W / 2, ky / 2, 60, 10); jc.shake(8); for (let i = 0; i < 6; i++) api.burst(W / 2 + (Math.random() - 0.5) * 80, ky / 2 + (Math.random() - 0.5) * 80, gem, 0.8); timer = window.setTimeout(() => api.end({ won: false, title: "The crystal broke", text: `The word was ${word.toUpperCase()}.`, more: { label: "Two more cracks", act: () => { extra += 2; over = false; api.save({ tried, extra }); bar(); wake(); } } }), 1100); }
    }
    bar(); wake();
  }
  function bar() {
    api.status("");
    api.tools([{ icon: "hint", label: "Hint", off: over, act: () => { const missing = [...new Set(word)].filter((ch) => !tried.includes(ch)); if (!missing.length || over) return; api.sound("hint"); api.hinted(); guess(missing.sort((a, b) => [...word].filter((x) => x === b).length - [...word].filter((x) => x === a).length)[0]); } }]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused) return;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y;
    KEYS.forEach((row, rr) => [...row].forEach((L, i) => { const [kx, k2] = keyAt(rr, i); if (x >= kx - kw / 2 && x <= kx + kw / 2 && y >= k2 && y <= k2 + kh) guess(L.toLowerCase()); }));
  });
  const type = (e: KeyboardEvent) => { if (!api.paused && /^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey) guess(e.key.toLowerCase()); };
  addEventListener("keydown", type);
  layout(); bar();

  /** A sensible guesser: common letters first, then letters that fit what is showing. */
  const ORDER = "etaoinsrhldcumfpgwybvkxjqz";
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("keydown", type); jc.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      const fit = easy.filter((w) => [...w].every((ch, i) => (tried.includes(word[i]) ? ch === word[i] : !tried.includes(ch)))), counts = new Map<string, number>();
      for (const w of fit) for (const ch of new Set(w)) if (!tried.includes(ch)) counts.set(ch, (counts.get(ch) ?? 0) + 1);
      const ch = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? [...ORDER].find((x) => !tried.includes(x))!;
      const rr = KEYS.findIndex((row) => row.includes(ch.toUpperCase())), [x, y] = keyAt(rr, KEYS[rr].indexOf(ch.toUpperCase()));
      return [[x, y + kh / 2]];
    },
  };
}
