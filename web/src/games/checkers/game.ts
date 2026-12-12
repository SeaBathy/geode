// Checkers against the computer. Tap a piece, then where it goes; a double jump is tapped hop by hop.
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

type Skill = "easy" | "medium" | "hard";
interface Saved { moves: r.Move[]; first: number }
const GEM: Record<number, number> = { 1: 0, [-1]: 2 }, QUIET = 80;

export function start(api: Api): Handle {
  /** Two people on one phone: no computer, no gems. */
  const friend = api.variant === "friend";
  const skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as Skill;
  const fresh = (): Saved => ({ moves: [], first: runOf(runKey("checkers", api.variant)).plays % 2 ? -1 : 1 });
  const replay = (list: r.Move[], first: number) => { let b = r.begin(), who = first, quiet = 0; for (const m of list) { if (!r.moves(b, who).some((x) => x.join() === m.join())) return null; quiet = r.over(m).length ? 0 : quiet + 1; b = r.play(b, m); who = -who; } return { b, who, quiet }; };
  let s: Saved = api.saved && Array.isArray(api.saved.moves) && (api.saved.first === 1 || api.saved.first === -1) && replay(api.saved.moves, api.saved.first) ? api.saved : fresh();
  let { b, who, quiet } = replay(s.moves, s.first)!;
  /** Just opened: the computer takes a moment before carrying on. */
  let loaded = true;
  let over = false, thinking = 0, timer = 0, frame = 0, last = 0, pick: number[] = [], hint: r.Move | null = null;
  /** A piece on its way: the squares it hops through and how far it has come. */
  let hop: { m: r.Move; v: number; t: number; done(): void } | null = null;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let u = 40, ox = 0, oy = 0, dpr = 1;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 16) / 8, (api.height - 70) / 8, 80); ox = (api.width - u * 8) / 2; oy = (api.height - u * 8) / 2 + 18; wake(); }
  const mid = (i: number): [number, number] => [ox + (i % 8 + 0.5) * u, oy + (Math.floor(i / 8) + 0.5) * u];
  /** Moves of yours that begin with what has been tapped so far. */
  const along = () => (pick.length ? r.moves(b, who).filter((m) => pick.every((q, k) => m[k] === q)) : []);

  function piece(x: number, y: number, v: number, lift = 0) {
    const g = GEM[Math.sign(v)], q = ramps[g];
    c.beginPath(); c.ellipse(x, y + u * 0.08, u * 0.38, u * 0.33, 0, 0, 7); c.fillStyle = "rgba(0,0,0,.35)"; c.fill();
    const top = y - lift * u * 0.25;
    c.beginPath(); c.arc(x, top + u * 0.05, u * 0.38, 0, 7); c.fillStyle = mix(q[0], "#000", 0.2); c.fill();
    c.beginPath(); c.arc(x, top, u * 0.38, 0, 7); c.fillStyle = q[1]; c.fill(); c.lineWidth = u * 0.04; c.strokeStyle = q[2]; c.stroke();
    c.beginPath(); c.arc(x, top, u * 0.26, 0, 7); c.strokeStyle = q[0]; c.lineWidth = u * 0.03; c.stroke();
    if (Math.abs(v) === 2) drawGem(c, 4, x, top, u * 0.2);
    if (api.look.colourblind && v < 0) { c.fillStyle = "#fff"; c.beginPath(); c.arc(x, top, u * 0.07, 0, 7); c.fill(); }
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    c.beginPath(); c.roundRect(ox - 8, oy - 8, u * 8 + 16, u * 8 + 16, 14); c.fillStyle = S.light ? "#6E4E35" : "#3E2C20"; c.fill();
    for (let i = 0; i < 64; i++) { const x = ox + (i % 8) * u, y = oy + Math.floor(i / 8) * u; c.fillStyle = (i % 8 + Math.floor(i / 8)) % 2 ? "#5C4330" : "#D8C3A0"; c.fillRect(x, y, u, u); }
    const next = along(), targets = new Set(next.map((m) => m[pick.length]).filter((v) => v !== undefined)), movable = !pick.length && ready() ? new Set(r.moves(b, who).map((m) => m[0])) : new Set<number>();
    for (const i of movable) { const [x, y] = mid(i); c.beginPath(); c.arc(x, y, u * 0.46, 0, 7); c.strokeStyle = "rgba(255,226,122,.55)"; c.lineWidth = 3; c.stroke(); }
    for (const i of targets) { const [x, y] = mid(i); c.beginPath(); c.arc(x, y, u * 0.16, 0, 7); c.fillStyle = "rgba(255,226,122,.85)"; c.fill(); }
    if (hint) { for (const i of hint) { const [x, y] = mid(i); c.beginPath(); c.arc(x, y, u * 0.45, 0, 7); c.strokeStyle = "#FFE27A"; c.lineWidth = 4; c.stroke(); } }
    for (let i = 0; i < 64; i++) { if (!b[i] || (hop && i === hop.m[0])) continue; const [x, y] = mid(i); piece(x, y, b[i], pick[0] === i ? 1 : 0); }
    if (hop) {
      const legs = hop.m.length - 1, k = Math.min(legs - 1e-6, hop.t * legs), leg = Math.floor(k), f = k - leg, e = f * f * (3 - 2 * f), [ax, ay] = mid(hop.m[leg]), [bx, by] = mid(hop.m[leg + 1]);
      piece(ax + (bx - ax) * e, ay + (by - ay) * e - Math.sin(f * Math.PI) * u * (Math.abs(hop.m[leg + 1] - hop.m[leg]) > 9 ? 0.45 : 0.15), hop.v, 0.8);
    }
    c.textBaseline = "middle"; c.font = "700 18px Figtree"; c.textAlign = "left"; drawGem(c, GEM[1], ox + 12, oy - 26, 11); c.fillStyle = S.text; c.fillText(`${r.pieces(b, 1)}`, ox + 28, oy - 25);
    c.textAlign = "right"; drawGem(c, GEM[-1], ox + u * 8 - 12, oy - 26, 11); c.fillText(`${r.pieces(b, -1)}`, ox + u * 8 - 28, oy - 25);
    c.textAlign = "center"; c.font = "600 15px Figtree"; c.fillStyle = S.soft; c.fillText(over ? "" : friend ? (who === 1 ? "Sapphire to play" : "Ruby to play") : thinking || who === -1 ? "Thinking…" : "Your move", api.width / 2, oy - 25);
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0;
    if (hop) { hop.t += dt / ((api.look.calm ? 0.05 : 0.22) * (hop.m.length - 1)); if (hop.t >= 1) { const h = hop; hop = null; h.done(); } }
    draw(); if ((hop) && !frame) frame = requestAnimationFrame(tick);
  }

  function move(m: r.Move) {
    const by = who, taken = r.over(m), v = b[m[0]];
    pick = []; hint = null;
    hop = { m, v, t: 0, done: () => {
      b = r.play(b, m); who = -who; quiet = taken.length ? 0 : quiet + 1; s.moves.push(m); api.save(s);
      const [x, y] = mid(m[m.length - 1]);
      if (taken.length) { taken.forEach((j, k) => { const [tx, ty] = mid(j); api.burst(tx, ty, GEM[-by], 0.5 + k * 0.3); }); api.chime(Math.min(12, taken.length * 3)); api.buzz(by === 1 ? 14 : 8); }
      else { api.sound("deselect", 0.7); api.buzz(5); }
      if (by === 1 && !friend && taken.length >= 2) { api.say(taken.length === 2 ? "Double jump!" : `${taken.length} in one go!`, x, y - u * 0.6, 4); api.reward(GEM[1], taken.length, x, y); }
      else if (by === 1 && !friend && taken.length) api.reward(GEM[1], 1, x, y);
      if (Math.abs(b[m[m.length - 1]]) === 2 && Math.abs(v) === 1) { api.say("Crowned", x, y - u * 0.6, 4); api.sound("surge", 0.5); api.burst(x, y, 4, 0.8); }
      next();
    } };
    wake();
  }
  function next() {
    bar(); wake();
    if (!r.moves(b, who).length) return finish(who === -1);
    if (quiet >= QUIET) return finish(null);
    if (who === -1 && !friend) { thinking = window.setTimeout(() => { thinking = 0; const m = r.choose(b, -1, skill, Math.random); if (m) move(m); }, (api.look.calm ? 150 : 450) + (loaded ? 1200 : 0)); loaded = false; bar(); }
  }
  function finish(win: boolean | null) {
    over = true; bar();
    if (friend) { api.sound("surge"); timer = window.setTimeout(() => api.end({ won: false, title: win === null ? "A draw" : win ? "Sapphire wins!" : "Ruby wins!", figures: [["Sapphire", `${r.pieces(b, 1)}`], ["Ruby", `${r.pieces(b, -1)}`]] }), 1000); return; }
    if (win) { api.sound("surge"); api.reward(GEM[1], skill === "hard" ? 6 : skill === "medium" ? 4 : 2, api.width / 2, api.height / 2); for (let k = 0; k < 6; k++) setTimeout(() => api.burst(api.width * (0.2 + 0.12 * k), api.height * 0.4, GEM[1], 1.1), k * 90); }
    const figures: [string, string][] = [["Yours left", `${r.pieces(b, 1)}`], ["Computer's", `${r.pieces(b, -1)}`]];
    timer = window.setTimeout(() => api.end(win ? { won: true, figures, perfect: r.pieces(b, 1) >= 8 } : win === null ? { won: false, title: "A draw", text: "Forty moves each without a capture.", figures } : { won: false, title: "The computer wins", text: "Take back a move and try another way.", figures, undo }), 1000);
  }
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0; hop = null;
    let k = s.moves.length - 1;
    while (!friend && k >= 0 && replay(s.moves.slice(0, k), s.first)!.who !== 1) k--;
    if (k < 0) return;
    s.moves = s.moves.slice(0, k); ({ b, who, quiet } = replay(s.moves, s.first)!); over = false; pick = []; hint = null;
    api.sound("undo"); api.save(s); next();
  }
  const ready = () => !over && !thinking && !hop && (friend || who === 1);
  function bar() {
    api.status("");
    api.notice(ready() && r.moves(b, who).some((m) => r.over(m).length) ? "You must jump." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: over || !s.moves.some((_, i) => friend || replay(s.moves.slice(0, i), s.first)?.who === 1), act: undo },
      { icon: "hint", label: "Hint", off: !ready(), act: () => { if (!ready()) return; hint = r.choose(b, who, "hard", () => 0.5); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  function tap(i: number) {
    if (!ready()) return;
    const next = along();
    if (pick.length && next.some((m) => m[pick.length] === i)) {
      pick.push(i); const done = next.filter((m) => pick.every((q, k) => m[k] === q));
      const whole = done.find((m) => m.length === pick.length);
      if (whole) move(whole); else { api.sound("select", 0.6); wake(); }
      return;
    }
    if (r.moves(b, who).some((m) => m[0] === i)) { pick = [i]; hint = null; api.sound("select", 0.6); api.buzz(4); }
    else { if (Math.sign(b[i]) === who) { api.sound("blocked", 0.6); if (r.moves(b, who).some((m) => r.over(m).length)) api.notice("You must jump with another piece."); } pick = []; }
    wake();
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused) return;
    const rect = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - rect.x - ox) / u), y = Math.floor((e.clientY - rect.y - oy) / u);
    if (x >= 0 && y >= 0 && x < 8 && y < 8) tap(y * 8 + x);
  });
  layout(); next();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (!ready()) return null;
      const want = pick.length ? along()[0] : r.choose(b, who, "medium", Math.random);
      if (!want) return null;
      return [mid(want[pick.length])];
    },
  };
}
