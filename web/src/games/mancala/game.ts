// Mancala against the computer or a friend. Tap a pit on your side to sow its gems.
import { frameNow } from "../../arcade/clock";
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix } from "../../art";
import * as r from "./rules";
import { MancalaScene, type Pit3 } from "./scene";

type Skill = "easy" | "medium" | "hard";
interface Saved { moves: number[]; first: number }

export function start(api: Api): Handle {
  const friend = api.variant === "friend", skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as Skill;
  const replay = (moves: number[], first: number) => { let b = r.begin(), who = first, done = false; for (const m of moves) { if (done || r.side(m) !== who || !b[m]) return null; const x = r.sow(b, m); b = x.b; done = x.over; who = x.again ? who : 1 - who; } return { b, who, done }; };
  const fresh = (): Saved => ({ moves: [], first: friend ? 0 : runOf(runKey("mancala", api.variant)).plays % 2 });
  let s: Saved = api.saved && Array.isArray(api.saved.moves) && (api.saved.first === 0 || api.saved.first === 1) && replay(api.saved.moves, api.saved.first) ? api.saved : fresh();
  let { b, who, done } = replay(s.moves, s.first)!;
  /** What is drawn while seeds are being sown, one at a time. */
  let said = "";
  let shown = b.slice(), sowing: { path: number[]; k: number; t: number; then: () => void } | null = null, thinking = 0, timer = 0, frame = 0, last = 0, over = false, hint = -1, loaded = true;
  const mine = () => !over && !sowing && !thinking && !done && (friend || who === 0);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  // A carved board with real bowls and gem seeds, where the phone can draw it.
  const sc = MancalaScene.make(api.host, canvas, api.width, api.height);
  let dpr = 1, ox = 0, oy = 0, cw = 60, ch = 120, R = 26, turned = false;
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr;
    turned = api.height > api.width * 1.2;
    // Upright phones get the board along their length.
    const across = turned ? api.height : api.width, down = turned ? api.width : api.height;
    cw = Math.min((across - 20) / 8, down * 0.42); ch = Math.min(cw * 2.3, down - 40); R = cw * 0.42;
    ox = (across - cw * 8) / 2; oy = (down - ch) / 2; wake();
  }
  /** Board point to screen; the board runs left to right, or top to bottom on an upright phone. */
  const view = (x: number, y: number): [number, number] => (turned ? [api.width - y, x] : [x, y]);
  const centre = (p: number): [number, number] => {
    if (p === 6) return view(ox + cw * 7.5, oy + ch / 2); if (p === 13) return view(ox + cw * 0.5, oy + ch / 2);
    return p < 6 ? view(ox + cw * (p + 1.5), oy + ch * 0.75) : view(ox + cw * (12 - p + 1.5), oy + ch * 0.25);
  };
  function seeds(x: number, y: number, n: number, rad: number, store: boolean) {
    const shown = Math.min(n, store ? 24 : 12);
    for (let k = 0; k < shown; k++) { const a = k * 2.4, d = Math.sqrt(k / Math.max(1, shown)) * rad * 0.62; drawGem(c, k % 7, x + Math.cos(a) * d, y + Math.sin(a) * d * (store ? 1.8 : 1), rad * 0.22); }
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    const [bx, by] = view(ox, oy), [ex, ey] = view(ox + cw * 8, oy + ch);
    if (sc) sc.draw(api.width, api.height, [Math.min(bx, ex) - 8, Math.min(by, ey) - 8, Math.abs(ex - bx) + 16, Math.abs(ey - by) + 16], Array.from({ length: 14 }, (_, p): Pit3 => { const [x, y] = centre(p), store = p === 6 || p === 13, rad = store ? R * 1.05 : R; return { x, y, store, n: shown[p], rx: store && turned ? ch * 0.4 : rad, ry: store && !turned ? ch * 0.4 : rad }; }), S.light ? "#A86E40" : "#7A4E2C");
    else { c.beginPath(); c.roundRect(Math.min(bx, ex) - 8, Math.min(by, ey) - 8, Math.abs(ex - bx) + 16, Math.abs(ey - by) + 16, 22); c.fillStyle = S.light ? "#8A5A35" : "#5A3A22"; c.fill(); }
    const can = mine() ? r.legal(b, friend ? who : 0) : [];
    for (let p = 0; p < 14; p++) {
      const [x, y] = centre(p), store = p === 6 || p === 13, rad = store ? R * 1.05 : R;
      c.beginPath(); if (store) { if (turned) c.ellipse(x, y, ch * 0.4, rad, 0, 0, 7); else c.ellipse(x, y, rad, ch * 0.4, 0, 0, 7); } else c.arc(x, y, rad, 0, 7);
      if (!sc) { c.fillStyle = S.light ? "#5E3A1F" : "#3A2414"; c.fill(); }
      if (can.includes(p) || hint === p) { c.lineWidth = 3; c.strokeStyle = hint === p ? "#FFE27A" : mix(S.accent, "#fff", 0.2); c.stroke(); }
      if (!sc) seeds(x, y, shown[p], rad, store);
      c.fillStyle = "#fff"; c.font = `700 ${Math.max(14, R * 0.42)}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle";
      const [lx, ly] = store ? [x, y] : turned ? [x + (p < 6 ? -1 : 1) * R * 1.25, y] : [x, y + (p < 6 ? 1 : -1) * R * 1.3];
      if (sc) { c.lineWidth = 3; c.strokeStyle = "rgba(0,0,0,.55)"; c.strokeText(`${shown[p]}`, lx, ly); }
      c.fillText(`${shown[p]}`, lx, ly);
    }
    const say = over || done ? "" : friend ? (who === 0 ? "Near side to play" : "Far side to play") : thinking || who === 1 ? "Thinking…" : "Your move";
    if (say !== said) { said = say; api.status(say); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.3, (now - last) / 1000)); last = now; frame = 0;
    if (sowing) {
      sowing.t += dt;
      while (sowing && sowing.t > (api.look.calm ? 0.02 : 0.11)) {
        sowing.t -= api.look.calm ? 0.02 : 0.11; const p = sowing.path[sowing.k++]; shown[p]++; api.sound("select", 0.25 + Math.min(0.5, sowing.k * 0.04)); api.buzz(2);
        if (sowing.k >= sowing.path.length) { const f = sowing.then; sowing = null; f(); }
      }
    }
    draw(); if ((sowing) && !frame) frame = requestAnimationFrame(tick);
  }
  function play(p: number) {
    const by = who, res = r.sow(b, p);
    shown = b.slice(); shown[p] = 0; hint = -1;
    sowing = { path: res.path, k: 0, t: 0, then: () => {
      b = res.b; shown = b.slice(); done = res.over; who = res.again ? who : 1 - who; s.moves.push(p); api.save(s);
      const [x, y] = centre(res.path[res.path.length - 1]);
      if (res.took) { api.burst(x, y, by === 0 ? 1 : 2, 1); api.chime(Math.min(12, res.took)); api.say(`Took ${res.took}`, x, y - 30, 4); if (by === 0 && !friend) api.reward(1, res.took >= 6 ? 2 : 1, x, y); }
      if (res.again) { api.say("Again!", x, y - 30, 4); api.chime(5); }
      api.score(b[6]); next();
    } };
    api.sound("deal", 0.4); wake();
  }
  function next() {
    bar(); wake();
    if (done) return finish();
    if (!friend && who === 1) { thinking = window.setTimeout(() => { thinking = 0; play(r.choose(b, 1, skill, Math.random)); }, (api.look.calm ? 150 : 550) + (loaded ? 1200 : 0)); loaded = false; bar(); }
  }
  function finish() {
    over = true; bar();
    const me = b[6], it = b[13], fig: [string, string][] = [[friend ? "Near" : "Yours", `${me}`], [friend ? "Far" : "Computer", `${it}`]];
    if (friend) { api.sound("surge"); timer = window.setTimeout(() => api.end({ won: false, title: me === it ? "A draw" : me > it ? "Near side wins!" : "Far side wins!", figures: fig }), 1000); return; }
    if (me > it) { api.sound("surge"); api.reward(1, skill === "hard" ? 6 : skill === "medium" ? 4 : 2, api.width / 2, api.height / 2); }
    timer = window.setTimeout(() => api.end(me > it ? { won: true, figures: fig, perfect: me - it >= 10 } : { won: false, title: me === it ? "A draw" : "The computer wins", figures: fig, undo }), 1000);
  }
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0; sowing = null;
    let k = s.moves.length - 1;
    while (k >= 0 && !friend && replay(s.moves.slice(0, k), s.first)!.who !== 0) k--;
    if (k < 0) return;
    s.moves = s.moves.slice(0, k); ({ b, who, done } = replay(s.moves, s.first)!); shown = b.slice(); over = false; hint = -1;
    api.sound("undo"); api.save(s); api.score(b[6]); next();
  }
  function bar() {
    api.tools([
      { icon: "undo", label: "Undo", off: over || !s.moves.length, act: undo },
      { icon: "hint", label: "Hint", off: !mine(), act: () => { if (!mine()) return; hint = r.choose(b, who, "hard", () => 0.5); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!mine() || api.paused) return;
    const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.x, y = e.clientY - rect.y;
    const p = r.legal(b, who).find((q) => { const [px, py] = centre(q); return Math.hypot(px - x, py - y) < R * 1.15; });
    if (p !== undefined) play(p); else api.sound("blocked", 0.4);
  });
  layout(); api.score(b[6]); next();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); sc?.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null { return mine() ? [centre(r.choose(b, who, "medium", Math.random))] : null; },
  };
}
