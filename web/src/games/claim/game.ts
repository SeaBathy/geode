// Land Claim: drawing and touch. rules.ts moves everything, paint.ts makes the pictures.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemCanvas, ramps } from "../../art";
import { bodySprite, cover, haloSprite, type Mark, named, picture, signStone } from "./paint";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2, SLACK = 16, SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], BODY = { beast: [3, 2, 5, 0], mite: [4, 4, 4, 4], dart: [2, 5, 2, 5], crawl: [0, 0, 0, 0] };
const SIGN: Record<r.Relic | Exclude<r.Boost, "gem">, [gem: number, name: string]> = { boots: [1, "Faster feet"], fuse: [4, "Slower fire"], heart: [5, "One more life"], hush: [0, "Slower creatures"], purse: [4, "Land pays more"], long: [3, "Longer boosts"], keen: [6, "Less land to claim"], frost: [6, "Frost"], swift: [4, "Swift"], ward: [7, "Fireproof line"] };
interface Chip { x: number; y: number; vx: number; vy: number; a: number; g: number; size: number; t: number; life: number; gem: boolean }
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function start(api: Api): Handle {
  /** The shape of a new field, for the screen as it is now. The score needs room above it, or beside it on a wide screen. */
  const shape = (): [number, number] => { const k = api.height / Math.max(1, api.width); return k > 0.95 ? [36, Math.min(62, Math.max(38, Math.round(37 * k) - 8))] : [Math.min(64, Math.max(38, Math.round(31 / k) - 21)), 30]; };
  let s: r.State = r.ok(api.saved) ? copy(api.saved) : r.begin(Math.floor(api.random() * 2 ** 31), ...shape()), over = false, timer = 0, clock = 0, kept = 0, shown = 0;
  /** Waits for a touch: at the start of every field, after a pause and after a rescue. */
  let ready = true, hurt = 0, hop = 0, numb = 0, won = 0, scorch = 0;
  let chips: Chip[] = [], rings: { x: number; y: number; t: number; size: number; g: number }[] = [], ash: { l: number[]; t: number } | null = null, spin = 0;
  /** Cells waiting to be uncovered, nearest first, and how many are done. */
  let wave: { l: number[]; i: number; rate: number; g: number } | null = null;
  const keep = () => { kept = clock; api.save(copy(s)); }, hue = () => [3, 5, 0, 2, 6, 1, 4][(s.n + Math.floor(s.n / 7) * 2) % 7], place = (i: number): [number, number] => [(i % s.w) + 0.5, Math.floor(i / s.w) + 0.5];

  // ---- pictures -------------------------------------------------------------------------------

  const store = new Map<string, HTMLCanvasElement>(), pic = (key: string, make: () => HTMLCanvasElement) => { let e = store.get(key); if (!e) { if (store.size > 60) store.clear(); store.set(key, (e = make())); } return e; }, sharp = () => st.scale * Math.min(devicePixelRatio || 1, 2);
  const halo = (t: string) => pic(`h${t}`, () => haloSprite(t)), gem = (g: number) => pic(`g${g}`, () => gemCanvas(g, Math.ceil(4 * sharp()))), sign = (g: number, m: Mark) => pic(`s${g}${m}`, () => signStone(g, m, Math.ceil(5 * sharp())));
  // The board is one sheet: rock, with every claimed cell replaced by the picture below, and the shore drawn on top. It lies behind the moving picture and changes only when land is claimed.
  let board: HTMLCanvasElement | null = null, below: HTMLCanvasElement, edges: number[] = [], made = "", cell = 8;
  const frame = document.createElement("div"); frame.style.cssText = "position:absolute;pointer-events:none"; api.host.append(frame);
  const lay = (i: number) => { const x = i % s.w, y = Math.floor(i / s.w), c = board!.getContext("2d")!; c.drawImage(below, x * cell, y * cell, cell, cell, x * cell, y * cell, cell, cell); };
  function build(key: string) { made = key; store.clear(); cell = Math.max(4, Math.min(24, Math.round(sharp()))); const S = api.look.scheme; below = picture(s.n, s.w, s.h, cell); board = cover(s.w, s.h, cell, S.bottom, !!S.light); edges = []; const wait = new Set(wave ? wave.l.slice(wave.i) : []); s.cells.forEach((v, i) => { if ((v === 1 || s.phase === "won") && !wait.has(i)) lay(i); }); shore();
    board.style.cssText = "display:block;width:100%;height:100%"; frame.replaceChildren(board); const [x, y] = host(0, 0), k = st.scale; Object.assign(frame.style, { left: `${x}px`, top: `${y}px`, width: `${s.w * k}px`, height: `${s.h * k}px`, borderRadius: `${k * 0.2}px`, boxShadow: `0 0 0 ${k * 0.45}px ${ramps[hue()][0]}` });
  }
  function shore() {
    // The old shore is land by now: the picture goes over it.
    const c = board!.getContext("2d")!, S = api.look.scheme, land = (x: number, y: number) => r.at(s, x, y) === 1; for (const i of edges) lay(i); edges = []; if (s.phase === "won") return; c.save(); c.scale(cell, cell); c.lineCap = "round"; c.beginPath();
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (land(x, y)) { const was = edges.length; for (const [u, v, a, b, d, e] of [[1, 0, 1, 0, 1, 1], [-1, 0, 0, 0, 0, 1], [0, 1, 0, 1, 1, 1], [0, -1, 0, 0, 1, 0]]) if (!land(x + u, y + v)) { c.moveTo(x + a, y + b); c.lineTo(x + d, y + e); if (edges.length === was) edges.push(y * s.w + x); } if (edges.length === was && [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([u, v]) => !land(x + u, y + v))) edges.push(y * s.w + x); }
    for (const [w, t] of [[0.75, ramps[hue()][0]], [0.34, S.light ? "#ffffff" : ramps[hue()][3]]] as const) { c.lineWidth = w; c.strokeStyle = t; c.stroke(); } c.restore();
  }

  /** The way the test player means to go. */
  let path: number[] = [];
  let side = false, ox = 0.5, oy = 7.5;
  const world = {
    width: 37, height: 62,
    step(dt: number) {
      clock += dt; hurt = Math.max(0, hurt - dt * 1.8); hop = Math.max(0, hop - dt * 5); numb = Math.max(0, numb - dt); shown += (r.share(s) - shown) * Math.min(1, dt * 7); if (Math.abs(r.share(s) - shown) < 0.0005) shown = r.share(s); spin += dt * (s.frost > 0 ? 0.3 : 1);
      for (const b of chips) { b.t += dt; b.vy += 60 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 7; } if (chips.length) chips = chips.filter((b) => b.t < b.life);
      if (wave) { const to = Math.min(wave.l.length, wave.i + Math.max(1, wave.rate * dt)); while (wave.i < to) { if (board) lay(wave.l[Math.floor(wave.i)]); wave.i++; } if (wave.i >= wave.l.length) { wave = null; if (board) shore(); } }
      if (ready || over) return;
      if (s.phase === "won") { won += dt; if (won > 3) forward(); return; }
      for (const e of [...r.step(s, dt)]) happen(e); if (s.burn >= 0 && clock - scorch > 0.09) { scorch = clock; api.tone("shoot", 0.5 + (s.burn / Math.max(1, s.line.length)) * 1.2, 0.8); } if (clock - kept > 4 && s.phase === "play") keep();
    },
    draw,
    sleep: () => (ready || over) && !chips.length && !rings.length && !wave && !ash && hurt <= 0 && hop <= 0 && shown === r.share(s),
    paused() { thumb = null; if (!over) { ready = true; if (s.t) keep(); } },
  };
  function fit() { side = api.width > api.height * 1.05; if (side ? s.h > s.w * 1.15 : s.w > s.h * 1.15) { r.tilt(s); wave = ash = null; chips = []; rings = []; path = []; } [ox, oy] = side ? [20.5, 0.5] : [0.5, 7.4]; world.width = s.w + (side ? 21 : 1); world.height = s.h + (side ? 1 : 8); }
  fit(); const st = stage(api, Object.assign(world, { reach: false })); shown = r.share(s);
  st.canvas.style.position = "relative";
  /** Shakes the board and everything on it together. */
  const shake = (p: number) => { if (!api.look.calm) { const d = p * p * 10; api.host.animate([0, 1, -0.8, 0.6, -0.4, 0.2, 0].map((k, i) => ({ transform: `translate(${k * d}px, ${(i % 2 ? -0.7 : 0.5) * k * d}px)` })), 320); } };
  const host = (x: number, y: number) => st.toHost(ox + x, oy + y);

  // ---- what happens ---------------------------------------------------------------------------

  function spray(x: number, y: number, g: number, n: number, force: number, gems = false) { if (!api.look.calm) for (let i = 0; i < n && chips.length < 130; i++) { const a = Math.random() * TAU, v = force * (0.3 + Math.random()); chips.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.4, a, g, size: gems ? 1 + Math.random() : 0.3 + Math.random() * 0.45, t: 0, life: gems ? 1.1 : 0.4 + Math.random() * 0.5, gem: gems }); } }
  function uncover(l: number[], from: [number, number], secs: number) { if (wave) { for (; wave.i < wave.l.length; wave.i++) if (board) lay(wave.l[Math.floor(wave.i)]); } const d = (i: number) => { const [x, y] = place(i); return (x - from[0]) ** 2 + (y - from[1]) ** 2; }; wave = { l: l.map((i) => [d(i), i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), i: 0, rate: l.length / (api.look.calm ? 0.05 : secs), g: hue() }; }
  function happen(e: r.Event) {
    const px = s.x + 0.5, py = s.y + 0.5;
    if (e.k === "step") { if (s.line.length % 3 === 0) api.tone("bounce", 0.8 + Math.min(1.4, s.line.length * 0.012), 0.22); }
    else if (e.k === "leave") { api.tone("whoosh", 1.3, 0.5); hop = 1; }
    else if (e.k === "block") api.tone("land", 1.6, 0.4);
    else if (e.k === "claim") {
      for (const q of e.things) got(q); if (!e.cells.length) return; const part = Math.round(e.share * 100), big = part >= 15, l = e.cells; numb = 0.25; let mx = 0, my = 0; for (const i of l) { const [x, y] = place(i); mx += x; my += y; } mx /= l.length; my /= l.length; const [bx, by] = host(mx, my), g = hue();
      uncover(l, [px, py], 0.25 + Math.min(0.55, e.share * 1.6)); hop = 1;
      // A larger piece runs further up the scale.
      const n = Math.min(11, 1 + Math.floor(Math.sqrt(part) * 1.5)); for (let i = 0; i < n; i++) setTimeout(() => api.note(SCALE[i] - 5, 260, 0.75), i * 46); api.tone("land", 1.2); api.buzz(Math.min(36, 8 + part)); api.burst(bx, by, g, Math.min(2.4, 0.4 + part * 0.06)); if (part >= 6) rings.push({ x: mx, y: my, t: 0, size: 6 + part * 0.6, g });
      if (part >= 3 || e.caught.length) api.say(`${part >= 40 ? "Enormous! " : part >= 25 ? "Huge! " : part >= 12 ? "Great! " : ""}+${e.points}`, bx, by, part >= 12 ? 4 : g); if (big) { shake(Math.min(0.9, 0.2 + part * 0.014)); st.slow(0.25, 130); api.tone("boom", 1.5, Math.min(1, part / 40)); } if (part >= 10) api.reward(g, part >= 30 ? 2 : 1, bx, by);
      for (const [i, b] of e.caught.entries()) { const [x, y] = host(b.x, b.y); spray(b.x, b.y, BODY[b.kind][0], 12, 22); api.burst(x, y, BODY[b.kind][0], 0.8); setTimeout(() => api.tone("coin", 1 + i * 0.15), 120 + i * 90); if (!i) api.say(e.caught.length > 1 ? `${e.caught.length} trapped!` : "Trapped!", x, y - 34, 4); }
      if (e.split) api.say("Split apart!", bx, by + 40, 6); else if (e.narrow) { api.say("Just in time! ×1.5", bx, by + 40, 2); api.sound("surge", 0.6); } api.score(s.score); if (s.phase === "play") keep();
    } else if (e.k === "won") {
      won = 0; const l = s.cells.flatMap((v, i) => (v === 1 ? [] : [i])); setTimeout(() => { if (s.phase === "won") { uncover(l, [px, py], 0.8); st.wake(); } }, 380); for (const b of s.beasts) { spray(b.x, b.y, BODY[b.kind][s.n % 4], 14, 34, true); spray(b.x, b.y, BODY[b.kind][s.n % 4], 20, 30); rings.push({ x: b.x, y: b.y, t: 0, size: 16, g: BODY[b.kind][s.n % 4] }); } const [x, y] = host(s.w / 2, s.h * 0.42);
      api.tone("boom", 0.9); api.sound("diamond"); api.buzz(44); shake(0.8); st.slow(0.15, 200); api.burst(x, y, hue(), 2.4); api.say(`Field ${s.n + 1} uncovered  +${e.points}`, x, y, 4); api.reward(hue(), 3, x, y); api.score(s.score); keep();
    } else if (e.k === "burn") { const [x, y] = place(e.at); spray(x, y, 4, 10, 18); rings.push({ x, y, t: 0, size: 5, g: 2 }); api.tone("hit", 1.2); api.buzz(22); const [a, b] = host(x, y); api.say("Fire! Get home!", a, b - 20, 2); }
    else if (e.k === "hurt") { hurt = 1; ash = { l: e.line, t: 0 }; const end = e.line[e.line.length - 1]; const [x, y] = end === undefined ? [px, py] : place(end); spray(x, y, 7, 16, 26); spray(x, y, 2, 12, 20); rings.push({ x, y, t: 0, size: 9, g: 2 }); api.tone("boom", 1.1, 0.8); api.tone("lose", 1.3, 0.7); api.buzz(40); shake(0.7); st.slow(0.15, 240); thumb = null; if (s.phase === "over") lose(e.by); else keep(); }
    else if (e.k === "hatch") { const [x, y] = host(e.b.x, e.b.y); api.say("Dusk: something crawls", x, Math.max(90, y), 3); api.tone("power", 0.5, 0.7); api.buzz(16); }
    else if (e.k === "dash") api.tone("whoosh", 0.8, 0.7); else if (e.k === "thing") { rings.push({ x: e.q.x + 0.5, y: e.q.y + 0.5, t: 0, size: 5, g: 7 }); api.tone("coin", 0.7, 0.5); }
  }
  function got(q: r.Thing) { const [x, y] = host(q.x, q.y), g = q.kind === "gem" ? 4 : SIGN[q.kind][0]; api.burst(x, y, g, 1.1); api.sound("surge", 0.6); api.tone("power"); api.buzz(16); api.say(q.kind === "gem" ? `+${150 * (s.n + 1)}` : SIGN[q.kind][1], x, y - 26, g); if (q.kind === "gem") api.reward(4, 1, x, y); }
  function forward() { r.next(s, ...shape()); ready = true; won = 0; wave = null; shown = 0; thumb = null; board = null; chips = []; fit(); st.resize(); api.tone("whoosh", 0.8); keep(); }
  function lose(by: "fire" | "touch") {
    over = true; timer = window.setTimeout(() => api.end({ won: false, title: by === "fire" ? "The fire was faster" : "Caught", figures: [["Fields", `${s.n}`], ["Largest piece", `${s.biggest}%`], ["Trapped", `${s.caught}`]], more: { label: "Carry on, two lives", act: () => { r.rescue(s); over = false; ready = true; hurt = 0; keep(); api.sound("surge", 0.6); st.wake(); } } }), 660);
  }

  // ---- drawing --------------------------------------------------------------------------------

  function draw(c: C, _: number, dt: number) {
    const S = api.look.scheme, key = `${sharp()} ${S.top} ${s.n} ${s.w} ${s.h} ${st.left} ${st.top}`; if (key !== made || !board) build(key); const v = S.light ? 1 : 2, play = s.phase === "play";
    c.save(); c.translate(ox, oy);
    if (wave) { const from = Math.max(0, Math.floor(wave.i) - 110); c.fillStyle = "#fff"; for (let i = from; i < wave.i; i++) { const [x, y] = place(wave.l[i]); c.globalAlpha = ((i - from) / 110) * 0.85; c.fillRect(x - 0.5, y - 0.5, 1.02, 1.02); } c.globalAlpha = 1; }
    if (s.frost > 0 && play) { c.globalAlpha = Math.min(1, s.frost) * 0.22; c.fillStyle = ramps[6][2]; c.fillRect(0, 0, s.w, s.h); c.globalAlpha = 1; }
    if (play) for (const q of s.things) thing(c, q);
    if (ash) { ash.t += dt * 1.7; c.fillStyle = ramps[2][2]; for (const i of ash.l) { const [x, y] = place(i), k = Math.max(0, 1 - ash.t) * 0.5; c.globalAlpha = Math.max(0, 1 - ash.t); c.fillRect(x - k, y - k + ash.t * 1.5, k * 2, k * 2); } c.globalAlpha = 1; if (ash.t >= 1) ash = null; }
    if (s.line.length) line(c); if (play) for (const b of s.beasts) beast(c, b); if (!over && play) player(c);
    for (const b of chips) { const k = b.size * (1 - b.t / b.life) ** 0.5; if (b.gem) c.drawImage(gem(b.g), b.x - k, b.y - k, k * 2, k * 2); else { c.fillStyle = ramps[b.g][b.size > 0.5 ? 2 : 3]; c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.beginPath(); c.moveTo(0, -k); c.lineTo(k * 0.7, k * 0.7); c.lineTo(-k * 0.7, k * 0.5); c.fill(); c.restore(); } }
    if (rings.length) { for (const q of rings) { q.t += dt * 2.2; const k = Math.max(0, 1 - q.t); c.globalAlpha = k; c.strokeStyle = ramps[q.g][2]; c.lineWidth = 0.9 * k; c.beginPath(); c.arc(q.x, q.y, q.size * (1 - k ** 3), 0, TAU); c.stroke(); } rings = rings.filter((q) => q.t < 1); c.globalAlpha = 1; }
    if (hurt > 0) { c.globalAlpha = hurt * 0.8; c.strokeStyle = ramps[2][1]; c.lineWidth = 1.6 * hurt; c.strokeRect(0.5, 0.5, s.w - 1, s.h - 1); c.globalAlpha = 1; }
    if (ready && !over && play) words(c); else if (s.phase === "won" && (ready || won > 1.2)) tag(c, "Tap for the next field", s.w / 2, s.h - 2.4, 1.7); c.restore(); hud(c, v);
  }
  function thing(c: C, q: r.Thing) {
    const calm = api.look.calm, x = q.x + 0.5, y = q.y + 0.5, z = (q.relic ? 1.75 : 1.4) * (q.left < 3 && !q.relic && !calm ? 0.75 + 0.25 * Math.abs(Math.sin(clock * 8)) : 1) * (calm ? 1 : 1 + 0.05 * Math.sin(clock * 4 + q.x)), g = q.kind === "gem" ? 4 : SIGN[q.kind][0]; c.globalAlpha = 0.6; c.drawImage(halo(ramps[g][1]), x - z * 2.2, y - z * 2.2, z * 4.4, z * 4.4); c.globalAlpha = 1;
    c.drawImage(q.kind === "gem" ? gem(4) : sign(g, q.kind), x - z * 1.1, y - z * 1.1, z * 2.2, z * 2.2); if (q.relic && (ready || s.field < 5)) tag(c, SIGN[q.kind as r.Relic][1], x, y + 3.6);
  }
  /** White words with a dark edge, kept inside the field. */
  function tag(c: C, text: string, x: number, y: number, size = 1.45) { const z = Math.max(size, 15 / st.scale); c.font = `700 ${z}px Figtree`; c.textAlign = "center"; c.lineJoin = "round"; const half = c.measureText(text).width / 2 + 0.6, at = Math.min(s.w - half, Math.max(half, x)); c.lineWidth = z * 0.32; c.strokeStyle = "#0B1014"; c.strokeText(text, at, y); c.fillStyle = "#fff"; c.fillText(text, at, y); }
  function words(c: C) { const first = !s.t; tag(c, s.field > 0 ? "Slide to carry on" : `Field ${s.n + 1}: ${named(s.n)}`, s.w / 2, s.h * 0.47, 2); if (s.field > 0) return; tag(c, first ? "Slide your thumb to move" : "Slide to start", s.w / 2, s.h * 0.47 + 3.2, 1.6); if (s.n < 2) tag(c, `Close off ${Math.round(r.need(s) * 100)}% of it`, s.w / 2, s.h * 0.47 + 5.9, 1.6); }
  function at(): [number, number] { const d = s.dir, k = d < 0 ? 0 : Math.min(1, s.go); return [s.x + 0.5 + (d < 0 ? 0 : r.DX[d] * k), s.y + 0.5 + (d < 0 ? 0 : r.DY[d] * k)]; }
  function line(c: C) {
    const p = at(), all = [s.from, ...s.line], path = (from: number, to: number) => { c.beginPath(); for (let i = from; i < to; i++) { const [x, y] = place(all[i]); if (i === from) c.moveTo(x, y); else c.lineTo(x, y); } if (to === all.length) c.lineTo(...p); }, g = s.ward > 0 ? 7 : 4; c.lineCap = c.lineJoin = "round"; for (const [w, t] of [[1.05, "#12100C"], [0.72, ramps[g][1]], [0.28, ramps[g][3]]] as const) { path(0, all.length); c.lineWidth = w; c.strokeStyle = t; c.stroke(); }
    if (s.burn >= 0) { const n = Math.min(all.length, Math.floor(s.burn) + 2); for (const [w, t] of [[1.1, ramps[2][0]], [0.6, ramps[2][2]]] as const) { path(0, n); c.lineWidth = w; c.strokeStyle = t; c.stroke(); } const [x, y] = place(all[Math.max(0, n - 1)]), z = 1.5 + (api.look.calm ? 0 : Math.random() * 0.6); c.drawImage(halo(ramps[4][1]), x - z * 2, y - z * 2, z * 4, z * 4); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + clock * 9; c.fillStyle = i % 2 ? "#fff" : ramps[4][2]; c.beginPath(); c.moveTo(x + Math.cos(a) * z, y + Math.sin(a) * z); c.lineTo(x + Math.cos(a + 0.8) * 0.45, y + Math.sin(a + 0.8) * 0.45); c.lineTo(x + Math.cos(a - 0.8) * 0.45, y + Math.sin(a - 0.8) * 0.45); c.fill(); } }
  }
  function player(c: C) {
    const [x, y] = at(), z = 1.25 + hop * 0.3, warded = s.ward > 0; if (s.safe > 0 && !api.look.calm && Math.sin(clock * 26) > 0.3) return; c.globalAlpha = 0.8; c.drawImage(halo(warded ? "#FFFFFF" : ramps[6][2]), x - 3, y - 3, 6, 6); c.globalAlpha = 1; c.fillStyle = "#12100C"; c.beginPath(); c.arc(x, y, z * 1.06, 0, TAU); c.fill(); c.lineWidth = 0.26; c.strokeStyle = "#fff"; c.stroke(); c.drawImage(gem(6), x - z * 0.95, y - z * 0.95, z * 1.9, z * 1.9);
    if (s.dir >= 0) { const a = (s.dir * Math.PI) / 2, m = z + 0.55; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = "#fff"; c.beginPath(); c.moveTo(m + 0.9, 0); c.lineTo(m, -0.62); c.lineTo(m, 0.62); c.fill(); c.restore(); }
    if (s.swift > 0) { c.strokeStyle = ramps[4][2]; c.lineWidth = 0.2; c.beginPath(); c.arc(x, y, z + 0.6, clock * 8, clock * 8 + 3.6); c.stroke(); }
  }
  function beast(c: C, b: r.Beast) {
    const calm = api.look.calm, crawl = b.kind === "crawl", x = b.x + (crawl ? 0.5 : 0), y = b.y + (crawl ? 0.5 : 0), g = BODY[b.kind][s.n % 4], p = b.kind === "dart" ? b.t % 4.2 : 0, aim = p > 2.6 && p < 3.4, [px, py] = at(), eye = Math.atan2(py - y, px - x), z = b.r * (b.kind === "beast" ? 1.4 : 1.65) * (crawl && b.t < 0 ? Math.max(0.1, 1 + b.t / 2) : 1) * (b.kind === "beast" && !calm ? 1 + 0.05 * Math.sin(clock * 5) : 1), j = aim && !calm ? Math.sin(clock * 70) * 0.18 : 0;
    if (aim) { c.strokeStyle = ramps[2][2]; c.lineWidth = 0.22; c.setLineDash([0.8, 0.8]); c.globalAlpha = (p - 2.6) / 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(px, py); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
    if (b.kind === "beast") { c.globalAlpha = 0.5; c.drawImage(halo(ramps[g][1]), x - z * 2, y - z * 2, z * 4, z * 4); c.globalAlpha = 1; }
    c.save(); c.translate(x + j, y); c.rotate(b.kind === "dart" ? b.a : crawl ? spin * 2 : spin * (b.kind === "beast" ? 0.9 : 2.4) + b.v); c.drawImage(pic(`b${b.kind}${g}`, () => bodySprite(b.kind, g, Math.ceil(b.r * 3.3 * sharp()))), -z, -z, z * 2, z * 2); c.restore();
    // Eyes on whoever draws a line.
    const n = b.kind === "beast" ? 2 : 1, w = b.r * (n > 1 ? 0.3 : 0.36); for (let i = 0; i < n; i++) { const ex = x + j + (n > 1 ? (i ? 1 : -1) * b.r * 0.32 : 0), ey = y - (n > 1 ? b.r * 0.06 : 0); c.fillStyle = crawl ? ramps[2][2] : "#fff"; c.beginPath(); c.arc(ex, ey, w, 0, TAU); c.fill(); c.fillStyle = "#14101C"; c.beginPath(); c.arc(ex + Math.cos(eye) * w * 0.4, ey + Math.sin(eye) * w * 0.4, w * 0.52, 0, TAU); c.fill(); } if (n > 1) { c.strokeStyle = "#14101C"; c.lineWidth = b.r * 0.13; c.lineCap = "round"; c.beginPath(); c.moveTo(x - b.r * 0.62, y - b.r * 0.46); c.lineTo(x - b.r * 0.14, y - b.r * 0.28); c.moveTo(x + b.r * 0.62, y - b.r * 0.46); c.lineTo(x + b.r * 0.14, y - b.r * 0.28); c.stroke(); }
  }
  function hud(c: C, v: number) {
    const S = api.look.scheme, x0 = 0.8, x1 = side ? 19 : 36.2, n = Math.max(r.LIVES, s.lives), g = hue(), need = r.need(s); c.textBaseline = "alphabetic"; c.textAlign = "left"; c.fillStyle = S.text; c.font = `700 ${side ? 3.2 : 3.6}px Figtree`; c.fillText(`${s.score}`, x0, side ? 4 : 3.6);
    for (let i = 0; i < n; i++) { const on = i < s.lives, z = on ? 1.4 : 1, x = side ? x0 + 1.4 + i * 3 : x1 - 1.4 - (n - 1 - i) * 3, y = side ? 15 : 2.5; c.globalAlpha = on ? 1 : 0.22; c.drawImage(gem(5), x - z, y - z, z * 2, z * 2); } c.globalAlpha = 1;
    const by = side ? 8.6 : 5.1, text = `${Math.floor(shown * 100)}%`, tw = 5.4, w = x1 - x0 - tw; c.fillStyle = S.line; c.beginPath(); c.roundRect(x0, by, w, 1.1, 0.55); c.fill(); const k = Math.min(1, shown / Math.max(0.01, Math.max(need, shown))); if (k > 0.01) { c.fillStyle = ramps[g][v]; c.beginPath(); c.roundRect(x0, by, Math.max(1.1, w * k), 1.1, 0.55); c.fill(); } c.textAlign = "right"; c.fillStyle = S.text; c.font = `700 ${Math.max(1.75, 16 / st.scale)}px Figtree`; c.fillText(text, x1, by + 1.2);
    let x = side ? x0 + 1.5 : x1 - 2 - n * 3 - 1.6; const y = side ? 20 : 2.5, run = (m: "frost" | "swift" | "ward", left: number, most: number) => { const q = SIGN[m][0]; c.drawImage(sign(q, m), x - 1.4, y - 1.4, 2.8, 2.8); c.lineWidth = 0.35; c.lineCap = "round"; c.strokeStyle = ramps[q][v]; c.beginPath(); c.arc(x, y, 1.75, -Math.PI / 2, -Math.PI / 2 + Math.min(1, left / most) * TAU); c.stroke(); x += side ? 4.4 : -4.4; }, more = 1 + 0.4 * r.has(s, "long"); if (s.frost > 0) run("frost", s.frost, 6 * more); if (s.swift > 0) run("swift", s.swift, 8 * more); if (s.ward > 0) run("ward", s.ward, 9 * more);
    if (side) s.relics.slice(-10).forEach((m, i) => c.drawImage(sign(SIGN[m][0], m), x0 + (i % 5) * 3.4, 23.4 + Math.floor(i / 5) * 3.2, 2.8, 2.8));
  }

  // ---- touch ----------------------------------------------------------------------------------

  let thumb: (r.Thumb & { id: number; t: number; moved: boolean }) | null = null;
  function turn(d: number) { if (over || api.paused) return; st.wake(); if (s.phase === "won") return; if (ready) { ready = false; api.tone("whoosh"); } if (numb > 0 && s.dir < 0) return; r.steer(s, d === s.dir ? -1 : d); }
  const down = (e: PointerEvent) => { if (e.button || over || api.paused) return; st.wake(); try { st.canvas.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } thumb = { x: e.clientX, y: e.clientY, id: e.pointerId, t: clock, moved: false }; if (s.phase === "won") { if (won > 1 || ready) forward(); thumb = null; } };
  const move = (e: PointerEvent) => { if (!thumb || thumb.id !== e.pointerId || over) return; const all = e.getCoalescedEvents?.() ?? []; for (const m of all.length ? all : [e]) { const d = r.slide(thumb, m.clientX, m.clientY, SLACK); if (d >= 0) { thumb.moved = true; turn(d); if (!thumb) return; } } };
  /** A tap without a slide stops on land. */
  const up = (e: PointerEvent) => { if (!thumb || thumb.id !== e.pointerId) return; if (!thumb.moved && clock - thumb.t < 0.3 && !ready) r.halt(s); thumb = null; };
  const keys = (e: KeyboardEvent) => { const d = [["ArrowRight", "d"], ["ArrowDown", "s"], ["ArrowLeft", "a"], ["ArrowUp", "w"]].findIndex((l) => l.includes(e.key)); if ((e.target as Element).closest?.("button")) return; if (d >= 0) { e.preventDefault(); turn(d); } else if (e.key === " ") { e.preventDefault(); if (s.phase === "won" && won > 0.8 && !api.paused) { forward(); st.wake(); } else r.halt(s); } };
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointermove", move); st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up); addEventListener("keydown", keys);
  if (s.score) api.score(s.score);

  // A careful player for the tests: plans a piece, waits while something is in the way, and runs when it must.
  let thought = -999, finger: [number, number] | null = null;
  function wish(): number {
    if (s.phase !== "play") return -1; if (s.line.length) { if (!path.length) path = r.undo(s); if (s.burn >= 0) path = r.home(s); else if (r.meets(s, path, 0.6) < 9) { const l = [path, r.home(s), r.undo(s)].filter((w) => w.length).map((w) => [r.meets(s, w, 0.9) * 10 - w.length * 0.1, w] as const).sort((a, b) => b[0] - a[0]); path = [...l[0][1]]; } }
    else { if (path.length && (s.cells[path[0]] === 0 || s.cells[path[1]] === 0) && r.meets(s, path, 0.9) < 9) { path = []; r.halt(s); } if (!path.length) { const now = performance.now(); if (now - thought < 120) return -1; thought = now; path = r.plan(s, 16, 2.6, 24, Math.random); } } const d = r.follow(s, path); if (d < 0) path = s.line.length && d === -2 ? r.home(s) : []; return d;
  }
  const centre = (): [number, number] => [api.width / 2, api.height * 0.6];
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", keys); st.destroy(); frame.remove(); }, relook: st.wake, resize() { fit(); st.resize(); },
    pilot() {
      if (over) return (finger = null); if (s.phase === "won") return (finger = !finger && won > 1.5 ? centre() : null); if (!finger) return (finger = centre()); const d = wish(); if (d < 0 || (d === s.dir && !ready)) return finger;
      const n: [number, number] = [finger[0] + r.DX[d] * 24, finger[1] + r.DY[d] * 24]; if (n[0] < 10 || n[1] < 10 || n[0] > api.width - 10 || n[1] > api.height - 10) return (finger = null); return (finger = n);
    },
    demo(): Gesture | null { if (over) return null; const [x, y] = centre(); if (s.phase === "won") return won > 1.2 || ready ? [[x, y]] : null; const d = wish(); return d < 0 || (d === s.dir && !ready) ? null : [[x, y], [x + r.DX[d] * 50, y + r.DY[d] * 50]]; },
  };
}
