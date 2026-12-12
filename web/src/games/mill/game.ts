// Mill against the computer or a friend. Place your nine, then move along the lines; three in a row takes a piece.
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem } from "../../art";
import * as r from "./rules";

type Skill = "easy" | "medium" | "hard";
const GEM = [0, 1, 2];

export function start(api: Api): Handle {
  const friend = api.variant === "friend", skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as Skill;
  const same = (a: r.Move, b: r.Move) => a.from === b.from && a.to === b.to && a.take === b.take;
  const replay = (list: r.Move[], first: number) => { let s = r.begin(first); for (const m of list) { if (!m || !r.moves(s).some((x) => same(x, m))) return null; s = r.play(s, m); } return s; };
  const fresh = () => ({ moves: [] as r.Move[], first: friend ? 1 : runOf(runKey("mill", api.variant)).plays % 2 ? 2 : 1 });
  let k = api.saved && Array.isArray(api.saved.moves) && (api.saved.first === 1 || api.saved.first === 2) && replay(api.saved.moves, api.saved.first) ? api.saved as ReturnType<typeof fresh> : fresh();
  let s = replay(k.moves, k.first)!, from = -1, pending: r.Move[] | null = null, over = false, thinking = 0, timer = 0, frame = 0, last = 0, hint: r.Move | null = null, loaded = true, flash = 0;
  const human = () => friend || s.who === 1, ready = () => !over && !thinking && human() && !r.result(s);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 40, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 40) / 6, (api.height - 160) / 6, 80); ox = (api.width - u * 6) / 2; oy = (api.height - u * 6) / 2 + 10; wake(); }
  const at = (i: number): [number, number] => [ox + r.XY[i][0] * u, oy + r.XY[i][1] * u];
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    c.beginPath(); c.roundRect(ox - u * 0.5, oy - u * 0.5, u * 7, u * 7, 18); c.fillStyle = S.light ? "#D9B77E" : "#5A3E26"; c.fill();
    c.strokeStyle = S.light ? "rgba(60,40,20,.7)" : "rgba(255,230,190,.55)"; c.lineWidth = Math.max(2, u * 0.05);
    for (const k2 of [0, 1, 2]) c.strokeRect(ox + k2 * u, oy + k2 * u, (6 - 2 * k2) * u, (6 - 2 * k2) * u);
    c.beginPath(); for (const [a, b] of [[1, 7], [16, 22], [9, 11], [12, 14]]) { c.moveTo(...at(a)); c.lineTo(...at(b)); } c.stroke();
    const mine = ready() ? r.moves(s) : [], targets = pending ? new Set(pending.map((m) => m.take)) : new Set(mine.filter((m) => m.from === from).map((m) => m.to)), movable = ready() && !pending ? new Set(mine.map((m) => m.from)) : new Set<number>();
    for (let i = 0; i < 24; i++) {
      const [x, y] = at(i), v = s.b[i];
      c.fillStyle = S.light ? "rgba(60,40,20,.6)" : "rgba(255,230,190,.6)"; c.beginPath(); c.arc(x, y, u * 0.1, 0, 7); c.fill();
      if (targets.has(i) && !v) { c.fillStyle = "rgba(255,226,122,.9)"; c.beginPath(); c.arc(x, y, u * 0.16, 0, 7); c.fill(); }
      if (v) {
        const lift = i === from ? -u * 0.08 : 0;
        c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.arc(x, y + 3, u * 0.32, 0, 7); c.fill(); drawGem(c, GEM[v], x, y + lift, u * 0.32);
        if (r.inMill(s.b, i)) { c.strokeStyle = `rgba(255,226,122,${0.5 + flash * 0.5})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, u * 0.38, 0, 7); c.stroke(); }
        if (targets.has(i)) { c.strokeStyle = "#FF6B6B"; c.lineWidth = 3; c.beginPath(); c.arc(x, y, u * 0.4, 0, 7); c.stroke(); }
        else if (movable.has(i) && from < 0 && s.hand[s.who - 1] === 0) { c.strokeStyle = "rgba(255,226,122,.6)"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, u * 0.4, 0, 7); c.stroke(); }
      }
      if (hint && (hint.to === i || hint.from === i)) { c.strokeStyle = "#FFE27A"; c.lineWidth = 4; c.beginPath(); c.arc(x, y, u * 0.44, 0, 7); c.stroke(); }
    }
    // Pieces still to place, at the sides.
    for (const p of [1, 2]) for (let n = 0; n < s.hand[p - 1]; n++) drawGem(c, GEM[p], api.width / 2 + (n - 4) * u * 0.42, p === 1 ? oy + u * 6.9 : oy - u * 0.95, u * 0.16);
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "600 15px Figtree"; c.fillStyle = S.soft;
    const say = over ? "" : pending ? "Three in a row! Tap a piece to take" : friend ? (s.who === 1 ? "Sapphire to play" : "Ruby to play") : s.who === 2 ? "Thinking…" : s.hand[0] ? "Tap a point to place a gem" : "Tap a gem, then where it goes";
    api.status(say);
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; flash = Math.max(0, flash - dt * 1.5); draw(); if ((flash > 0) && !frame) frame = requestAnimationFrame(tick); }
  function play(m: r.Move) {
    const by = s.who; s = r.play(s, m); k.moves.push(m); from = -1; pending = null; hint = null;
    const [x, y] = at(m.to);
    api.tone(m.from < 0 ? "thud" : "click", 1.2, 0.5); api.buzz(5);
    if (m.take >= 0) { flash = 1; const [tx, ty] = at(m.take); api.burst(tx, ty, GEM[3 - by], 1); api.tone("boom", 1.8, 0.3); api.chime(8); api.say("Mill!", x, y - u * 0.5, GEM[by]); if (by === 1 && !friend) api.reward(GEM[1], 1, x, y); }
    api.save(k); next();
  }
  function next() {
    wake(); bar();
    const res = r.result(s); if (res) return finish(res);
    if (!friend && s.who === 2) { thinking = window.setTimeout(() => { thinking = 0; play(r.choose(s, skill, Math.random)); }, (api.look.calm ? 150 : 500) + (loaded ? 1200 : 0)); loaded = false; }
  }
  function finish(res: number) {
    over = true; bar();
    const fig: [string, string][] = [["Sapphires", `${r.left(s, 1)}`], ["Rubies", `${r.left(s, 2)}`]];
    if (friend) { api.sound("surge"); timer = window.setTimeout(() => api.end({ won: false, title: res === 3 ? "A draw" : res === 1 ? "Sapphire wins!" : "Ruby wins!", figures: fig }), 900); return; }
    if (res === 1) { api.sound("surge"); api.reward(GEM[1], skill === "hard" ? 6 : skill === "medium" ? 4 : 2, api.width / 2, api.height / 2); }
    timer = window.setTimeout(() => api.end(res === 1 ? { won: true, figures: fig, perfect: r.left(s, 1) >= 7 } : { won: false, title: res === 3 ? "A draw" : "The computer wins", text: "Two in a row with the third point open is a threat: block it.", figures: fig, undo }), 900);
  }
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0;
    let n = k.moves.length - 1;
    while (!friend && n >= 0 && replay(k.moves.slice(0, n), k.first)!.who !== 1) n--;
    if (n < 0) return;
    k.moves = k.moves.slice(0, n); s = replay(k.moves, k.first)!; over = false; from = -1; pending = null; hint = null;
    api.sound("undo"); api.save(k); next();
  }
  function bar() {
    api.tools([
      { icon: "undo", label: "Undo", off: over || !k.moves.length, act: undo },
      { icon: "hint", label: "Hint", off: !ready(), act: () => { if (!ready()) return; hint = r.choose(s, "hard", () => 0.5); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  function tap(i: number) {
    if (!ready()) return;
    const all = r.moves(s);
    if (pending) { const m = pending.find((q) => q.take === i); if (m) play(m); else api.sound("blocked", 0.5); return; }
    if (s.hand[s.who - 1] > 0) { const list = all.filter((m) => m.from < 0 && m.to === i); if (!list.length) return api.sound("blocked", 0.5); if (list[0].take < 0) play(list[0]); else { pending = list; api.sound("surge", 0.5); wake(); } return; }
    if (s.b[i] === s.who) { from = all.some((m) => m.from === i) ? i : -1; api.sound(from >= 0 ? "select" : "blocked", 0.5); wake(); return; }
    if (from >= 0) { const list = all.filter((m) => m.from === from && m.to === i); if (!list.length) return api.sound("blocked", 0.5); if (list[0].take < 0) play(list[0]); else { pending = list; s = { ...s }; wake(); } }
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused) return;
    const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.x, y = e.clientY - rect.y;
    let best = -1, near = u * 0.45; for (let i = 0; i < 24; i++) { const [px, py] = at(i), d = Math.hypot(px - x, py - y); if (d < near) { near = d; best = i; } }
    if (best >= 0) tap(best);
  });
  layout(); next();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (!ready()) return null;
      const m = hint && r.moves(s).some((q) => same(q, hint!)) ? hint : (hint = r.choose(s, "medium", Math.random));
      if (pending) return [at(m.take >= 0 ? m.take : pending[0].take)];
      if (m.from >= 0 && from !== m.from) return [at(m.from)];
      return [at(m.to)];
    },
  };
}
