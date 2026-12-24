// Dots and Boxes against the computer or a friend. Tap between two dots to draw a line.
import { frameNow } from "../../arcade/clock";
import { tray } from "../../arcade/solid";
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

type Skill = "easy" | "medium" | "hard";
interface Saved { moves: number[]; first: number }
const GEM = [1, 2];

export function start(api: Api): Handle {
  const friend = api.variant === "friend", skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as Skill, g = r.grid(skill === "easy" && !friend ? 4 : 5);
  const replay = (moves: number[], first: number) => { let s = r.begin(g), who = first; for (const l of moves) { if (!Number.isInteger(l) || l < 0 || l >= g.lines || s.drawn[l]) return null; const x = r.draw(g, s, l, who); s = x.s; if (!x.closed.length) who = 1 - who; } return { s, who }; };
  const fresh = (): Saved => ({ moves: [], first: friend ? 0 : runOf(runKey("dots", api.variant)).plays % 2 });
  let k: Saved = api.saved && Array.isArray(api.saved.moves) && (api.saved.first === 0 || api.saved.first === 1) && replay(api.saved.moves, api.saved.first) ? api.saved : fresh();
  let { s, who } = replay(k.moves, k.first)!;
  let thinking = 0, timer = 0, over = false, frame = 0, last = 0, flash = -1, flashT = 0, hint = -1, loaded = true;
  const pop = new Float32Array(g.n * g.n);
  const mine = () => !over && !thinking && !r.over(s) && (friend || who === 0);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 50, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 40) / g.n, (api.height - 90) / g.n, 90); ox = (api.width - u * g.n) / 2; oy = (api.height - u * g.n) / 2 + 16; wake(); }
  const ends = (l: number): [number, number, number, number] => {
    const across = g.n * (g.n + 1);
    if (l < across) { const row = Math.floor(l / g.n), col = l % g.n; return [ox + col * u, oy + row * u, ox + (col + 1) * u, oy + row * u]; }
    const q = l - across, row = Math.floor(q / (g.n + 1)), col = q % (g.n + 1); return [ox + col * u, oy + row * u, ox + col * u, oy + (row + 1) * u];
  };
  /** A square coloured in with crayon, in three hands. */
  const crayon = new Map<string, HTMLCanvasElement>();
  function shaded(col: string, way: number) {
    const key = `${col} ${way} ${Math.round(u)}`; let e = crayon.get(key); if (e) return e; e = document.createElement("canvas"); e.width = e.height = Math.ceil(u * dpr); const n = e.getContext("2d")!; n.scale(dpr, dpr); n.fillStyle = col; n.globalAlpha = 0.24; n.fillRect(u * 0.07, u * 0.07, u * 0.86, u * 0.86);
    n.beginPath(); n.rect(u * 0.06, u * 0.06, u * 0.88, u * 0.88); n.clip(); n.strokeStyle = col; n.lineCap = "round"; let seed = way * 91 + 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = -u; i < u; i += u * 0.075) { n.globalAlpha = 0.45 + rnd() * 0.35; n.lineWidth = u * (0.035 + rnd() * 0.035); n.beginPath(); n.moveTo(i + rnd() * 4, u + 4); n.quadraticCurveTo(i + u * 0.5 + rnd() * 5, u * 0.5, i + u + rnd() * 4, -4); n.stroke(); }
    crayon.set(key, e); return e;
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); tray(c, ox, oy, u * g.n, u * g.n, api.look.scheme.line, 19);
    for (let b = 0; b < g.n * g.n; b++) {
      if (s.owner[b] < 0) continue; const x = ox + (b % g.n) * u, y = oy + Math.floor(b / g.n) * u, q = ramps[GEM[s.owner[b]]], k = 1 - pop[b] * 0.25;
      const z = u * k; c.drawImage(shaded(q[1], b % 3), x + (u - z) / 2, y + (u - z) / 2, z, z); drawGem(c, GEM[s.owner[b]], x + u / 2, y + u / 2, u * 0.22 * k);
    }
    for (let l = 0; l < g.lines; l++) {
      const [x1, y1, x2, y2] = ends(l); c.lineCap = "round";
      if (s.drawn[l]) { const by = k.moves.indexOf(l), turnOf = replay(k.moves.slice(0, by), k.first)?.who ?? 0; c.strokeStyle = l === flash ? "#fff" : ramps[GEM[turnOf]][2]; c.lineWidth = Math.max(4, u * 0.09); }
      else { c.strokeStyle = l === hint ? "#FFE27A" : S.light ? "rgba(0,0,0,.08)" : "rgba(255,255,255,.07)"; c.lineWidth = l === hint ? 5 : Math.max(3, u * 0.06); }
      if (!s.drawn[l]) { c.setLineDash(l === hint ? [] : [2, 9]); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); continue; }
      // A crayon stroke: never quite straight, and gone over twice.
      const w = c.lineWidth, dx = (x2 - x1) / u, dy = (y2 - y1) / u, wob = (n: number) => (((l * 37 + n * 53) % 17) / 17 - 0.5) * u * 0.07;
      for (const [part, a, t] of [[0, 1, w], [1, 0.55, w * 0.55]] as const) { c.globalAlpha = a; c.lineWidth = t; c.beginPath(); c.moveTo(x1 + dy * wob(part), y1 + dx * wob(part)); c.quadraticCurveTo((x1 + x2) / 2 + dy * wob(part + 2) * 1.6, (y1 + y2) / 2 + dx * wob(part + 2) * 1.6, x2 + dy * wob(part + 4), y2 + dx * wob(part + 4)); c.stroke(); } c.globalAlpha = 1;
    }
    for (let i = 0; i <= g.n; i++) for (let j = 0; j <= g.n; j++) { c.fillStyle = S.text; c.beginPath(); c.arc(ox + j * u, oy + i * u, Math.max(4, u * 0.07), 0, 7); c.fill(); }
    c.textBaseline = "middle"; c.font = "700 18px Figtree"; c.textAlign = "left"; drawGem(c, GEM[0], ox + 10, oy - 34, 11); c.fillStyle = S.text; c.fillText(`${r.score(s, 0)}`, ox + 26, oy - 33);
    c.textAlign = "right"; drawGem(c, GEM[1], ox + u * g.n - 10, oy - 34, 11); c.fillText(`${r.score(s, 1)}`, ox + u * g.n - 26, oy - 33);
    c.textAlign = "center"; c.font = "600 15px Figtree"; c.fillStyle = S.soft; c.fillText(over ? "" : friend ? (who === 0 ? "Emerald to play" : "Ruby to play") : who === 1 ? "Thinking…" : "Your move", api.width / 2, oy - 33);
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; let more = false;
    for (let b = 0; b < pop.length; b++) if (pop[b] > 0) { pop[b] = Math.max(0, pop[b] - dt * 4); more = true; }
    if (flashT > 0) { flashT -= dt; more = true; if (flashT <= 0) flash = -1; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  function play(l: number) {
    const by = who, res = r.draw(g, s, l, who); s = res.s; k.moves.push(l); flash = l; flashT = 0.35; hint = -1;
    if (res.closed.length) {
      for (const b of res.closed) { pop[b] = 1; const x = ox + (b % g.n + 0.5) * u, y = oy + (Math.floor(b / g.n) + 0.5) * u; api.burst(x, y, GEM[by], 0.6); if (by === 0 && !friend) api.reward(GEM[0], 1, x, y); }
      api.chime(Math.min(12, 3 + res.closed.length * 2)); api.buzz(10); if (res.closed.length > 1) api.say("Two at once!", ox + u * g.n / 2, oy - 6, GEM[by]);
    } else { who = 1 - who; api.sound("select", 0.5); api.buzz(4); }
    api.save(k); api.score(r.score(s, 0)); next();
  }
  function next() {
    bar(); wake();
    if (r.over(s)) return finish();
    if (!friend && who === 1) { thinking = window.setTimeout(() => { thinking = 0; play(r.choose(g, s, skill, Math.random)); }, (api.look.calm ? 120 : 380) + (loaded ? 1200 : 0)); loaded = false; }
  }
  function finish() {
    over = true; bar();
    const me = r.score(s, 0), it = r.score(s, 1), fig: [string, string][] = [[friend ? "Emerald" : "Yours", `${me}`], [friend ? "Ruby" : "Computer", `${it}`]];
    if (friend) { api.sound("surge"); timer = window.setTimeout(() => api.end({ won: false, title: me === it ? "A draw" : me > it ? "Emerald wins!" : "Ruby wins!", figures: fig }), 900); return; }
    if (me > it) { api.sound("surge"); api.reward(GEM[0], skill === "hard" ? 5 : skill === "medium" ? 3 : 2, api.width / 2, api.height / 2); }
    timer = window.setTimeout(() => api.end(me > it ? { won: true, figures: fig, perfect: me >= it * 2 } : { won: false, title: me === it ? "A draw" : "The computer wins", text: "Avoid drawing the third side of a box until you have to.", figures: fig, undo }), 900);
  }
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0;
    let n = k.moves.length - 1;
    while (!friend && n >= 0 && replay(k.moves.slice(0, n), k.first)!.who !== 0) n--;
    if (n < 0) return;
    k.moves = k.moves.slice(0, n); ({ s, who } = replay(k.moves, k.first)!); over = false; hint = -1;
    api.sound("undo"); api.save(k); api.score(r.score(s, 0)); next();
  }
  function bar() {
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: over || !k.moves.length, act: undo },
      { icon: "hint", label: "Hint", off: !mine(), act: () => { if (!mine()) return; hint = r.choose(g, s, "hard", Math.random); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!mine() || api.paused) return;
    const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.x, y = e.clientY - rect.y;
    let best = -1, near = u * 0.35;
    for (const l of r.open(s)) { const [x1, y1, x2, y2] = ends(l), d = Math.hypot(x - (x1 + x2) / 2, y - (y1 + y2) / 2); if (d < near) { near = d; best = l; } }
    if (best >= 0) play(best);
  });
  layout(); api.score(r.score(s, 0)); next();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null { if (!mine()) return null; const [x1, y1, x2, y2] = ends(r.choose(g, s, "medium", Math.random)); return [[(x1 + x2) / 2, (y1 + y2) / 2]]; },
  };
}
