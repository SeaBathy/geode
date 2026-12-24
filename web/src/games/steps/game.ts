// Word Steps: change one letter at a time to climb from the first word to the last. Every step must be a real word.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { wordList } from "../guess/words";
import * as r from "./rules";

const KEYS = "QWERTYUIOP ASDFGHJKL ZXCVBNM".split(" ");

export async function start(api: Api): Promise<Handle> {
  const [easy, common] = await Promise.all([wordList("easy"), wordList("common")]);
  const P = r.make(api.daily ? 30 : api.level, Math.floor(api.random() * 1e9), easy, common), L = P.from.length;
  const words = new Set([...easy, ...common].filter((w) => w.length === L && /^[a-z]+$/.test(w)));
  const valid = (v: any) => v && Array.isArray(v.chain) && v.chain[0] === P.from && v.chain.every((w: any, i: number) => typeof w === "string" && words.has(w) && (!i || r.oneApart(v.chain[i - 1], w)));
  let chain: string[] = valid(api.saved) ? api.saved.chain.slice() : [P.from], pos = -1, over = false, frame = 0, last = 0, timer = 0, shake = 0, hint = "", popT = 1;
  if (chain[chain.length - 1] === P.to) chain = [P.from];
  const now = () => chain[chain.length - 1];

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let W = 360, H = 600, dpr = 1, kw = 32, kh = 46, ky = 400, tile = 50, curY = 300;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; kw = Math.min(46, (W - 16) / 10.2); kh = Math.min(54, kw * 1.3); ky = H - kh * 3 - 26; tile = Math.min(58, (W - 40) / L, (ky - 40) / 7); curY = ky - tile - 24; wake(); }
  const keyAt = (row: number, i: number): [number, number] => [W / 2 + (i - (KEYS[row].length - 1) / 2) * kw * 1.04, ky + row * (kh + 8)];
  const tileX = (i: number, size: number) => W / 2 + (i - L / 2) * size * 1.08 + size * 0.04;
  function word(w: string, y: number, size: number, look: "target" | "past" | "now", prev?: string) {
    const S = api.look.scheme;
    for (let i = 0; i < L; i++) {
      const x = tileX(i, size), changed = prev && prev[i] !== w[i], match = w[i] === P.to[i];
      let fill = S.panel;
      if (look === "target") fill = mix(S.panel, ramps[4][1], 0.55); else if (look === "now" && i === pos) fill = mix(S.panel, "#FFD779", 0.45); else if (match) fill = mix(S.panel, ramps[1][1], look === "now" ? 0.5 : 0.3);
      const k = look === "now" && changed ? 1 + Math.sin(popT * Math.PI) * 0.12 : 1, sx = look === "now" && i === pos ? Math.sin(shake * 40) * shake * 6 : 0;
      c.save(); c.translate(x + size / 2 + sx, y + size / 2); c.scale(k, k);
      c.fillStyle = fill; c.beginPath(); c.roundRect(-size / 2, -size / 2, size, size, size * 0.14); c.fill();
      if (look === "now" && hint && hint[i] !== w[i]) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.stroke(); }
      c.fillStyle = look === "past" ? S.soft : S.text; c.font = `700 ${size * 0.55}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(w[i].toUpperCase(), 0, 2);
      c.restore();
    }
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    word(P.to, 14, tile, "target");
    c.fillStyle = S.soft; c.font = "600 13px Figtree"; c.textAlign = "center"; c.fillText(`Reach this in ${P.steps} step${P.steps === 1 ? "" : "s"}`, W / 2, 14 + tile + 14);
    // The climb so far, newest nearest the bottom.
    const small = tile * 0.62, room = Math.floor((curY - (14 + tile + 30)) / (small * 1.12)), shown = chain.slice(0, -1).slice(-room);
    shown.forEach((w, i) => word(w, curY - (shown.length - i) * small * 1.12 - 6, small, "past", i ? shown[i - 1] : undefined));
    word(now(), curY, tile, "now", chain[chain.length - 2]);
    KEYS.forEach((row, rr) => [...row].forEach((Lt, i) => {
      const [x, y] = keyAt(rr, i), ch = Lt.toLowerCase(), off = pos < 0;
      c.beginPath(); c.roundRect(x - kw / 2, y, kw * 0.94, kh, 8); c.fillStyle = hint && pos >= 0 && hint[pos] === ch ? mix(S.panel, "#FFD779", 0.5) : S.panel; c.fill();
      c.fillStyle = off ? S.soft : S.text; c.font = `700 ${Math.min(20, kw * 0.5)}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(Lt, x - kw * 0.03, y + kh / 2);
    }));
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(t: number) { const dt = Math.min(0.05, (t - last) / 1000); last = t; frame = 0; shake = Math.max(0, shake - dt * 3); popT = Math.min(1, popT + dt * 4); draw(); if ((shake > 0 || popT < 1) && !frame) frame = requestAnimationFrame(tick); }
  function type(ch: string) {
    if (over) return;
    if (pos < 0) { api.notice("Tap a letter of your word first, then the new letter."); api.sound("blocked", 0.4); return; }
    const w = now(), v = w.slice(0, pos) + ch + w.slice(pos + 1);
    if (v === w) return;
    if (!words.has(v)) { shake = 1; api.tone("hit", 1.4, 0.4); api.buzz(10); api.notice(`${v.toUpperCase()} isn't in the word list.`); wake(); return; }
    if (chain.includes(v)) { shake = 1; sfx.nope(); api.notice("You've been there already."); wake(); return; }
    chain.push(v); hint = ""; popT = 0; api.notice("");
    const right = [...v].filter((x, i) => x === P.to[i]).length;
    api.tone("chirp", 0.8 + right * 0.12, 0.55); api.buzz(5); api.burst(tileX(pos, tile) + tile / 2, curY + tile / 2, 1, 0.3 + right * 0.1);
    pos = -1; api.save({ chain }); bar(); wake();
    if (v === P.to) {
      over = true; const used = chain.length - 1, best = used <= P.steps;
      api.sound("surge"); api.chime(10); api.burst(W / 2, curY, 4, 1.4); sfx.made(); jc.stars(W / 2, curY, 50, 10); jc.ring(W / 2, curY, W * 0.3); api.reward(4, 1 + Math.floor(L / 2) + (best ? 1 : 0), W / 2, curY);
      if (best) api.say("Shortest way!", W / 2, curY - 20, 4);
      timer = window.setTimeout(() => api.end({ won: true, title: P.to.toUpperCase(), figures: [["Steps", `${used}`], ["Fewest", `${P.steps}`]], perfect: best }), 1200);
    }
  }
  function undo() { if (over || chain.length < 2) return; chain.pop(); pos = -1; hint = ""; api.sound("undo"); api.save({ chain }); bar(); wake(); }
  function bar() {
    api.status(`${chain.length - 1} step${chain.length === 2 ? "" : "s"}`);
    api.tools([
      { icon: "undo", label: "Undo", off: chain.length < 2 || over, act: undo },
      { icon: "hint", label: "Hint", off: over, act: () => {
        if (over) return;
        const way = r.path(now(), P.to, words);
        if (!way) { api.notice("No way on from here. Undo a step or two."); return; }
        hint = way[1]; pos = [...hint].findIndex((x, i) => x !== now()[i]); api.sound("hint"); api.hinted(); api.notice("Change the marked letter to the lit key."); wake();
      } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused || over) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    if (y >= curY && y <= curY + tile) { for (let i = 0; i < L; i++) { const tx = tileX(i, tile); if (x >= tx && x <= tx + tile) { pos = pos === i ? -1 : i; api.sound("select", 0.4); api.notice(""); wake(); } } return; }
    KEYS.forEach((row, rr) => [...row].forEach((Lt, i) => { const [kx, k2] = keyAt(rr, i); if (x >= kx - kw / 2 && x <= kx + kw / 2 && y >= k2 && y <= k2 + kh) type(Lt.toLowerCase()); }));
  });
  const keys = (e: KeyboardEvent) => {
    if (api.paused || over || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft") { pos = pos <= 0 ? L - 1 : pos - 1; wake(); } else if (e.key === "ArrowRight") { pos = (pos + 1) % L; wake(); }
    else if (/^[1-9]$/.test(e.key) && Number(e.key) <= L) { pos = Number(e.key) - 1; wake(); } else if (/^[a-z]$/i.test(e.key)) type(e.key.toLowerCase());
  };
  addEventListener("keydown", keys);
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("keydown", keys); jc.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      const way = r.path(now(), P.to, words); if (!way) return null;
      const i = [...way[1]].findIndex((x, k) => x !== now()[k]);
      if (pos !== i) return [[tileX(i, tile) + tile / 2, curY + tile / 2]];
      const ch = way[1][i].toUpperCase(), rr = KEYS.findIndex((row) => row.includes(ch)), [x, y] = keyAt(rr, KEYS[rr].indexOf(ch));
      return [[x, y + kh / 2]];
    },
  };
}
