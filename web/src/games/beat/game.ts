// Gem Carillon: drawing, sound and touch. rules.ts makes the songs and judges the taps, tunes.ts holds the music.
import { STEP, stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemCanvas, mix, ramps } from "../../art";
import { linear, orb, radial, words } from "../../arcade/paint";
import { scenic } from "../../arcade/worlds";
import * as r from "./rules";
import { tunes } from "./tunes";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2, ids = tunes.map((t) => t.id), LANE = [0, 1, 3, 2], TIER = [7, 6, 0, 3, 5, 4], KEYS = ["d", "f", "j", "k"], ARROWS = ["ArrowLeft", "ArrowDown", "ArrowUp", "ArrowRight"], PIPES = 19, FLAT = 1.15, FAR = 0.42;
const MOD: Record<r.Mod, string> = { plain: "As written", calm: "Slower, and it heals you", quick: "Faster", twin: "More pairs", fog: "Notes appear late", rich: "More gold", glass: "Misses cost double" };
interface Chip { x: number; y: number; vx: number; vy: number; g: number; size: number; t: number; life: number }
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved, ids) ? copy(api.saved) : r.begin(Math.floor(api.random() * 2 ** 31), ids), over = false, timer = 0, clock = 0, kept = 0, streak = 0;
  /** Waits for a touch: at the start, after a pause and after a rescue. */
  let ready = true, stamp = performance.now();
  const tune = () => tunes.find((t) => t.id === s.tune)!, make = () => r.compose(tune(), s.n, s.mod, s.seed), keep = () => { kept = clock; api.save(copy(s)); }; let song = make();
  // W is the whole screen; the four lanes are `broad` wide around the middle. TOP is the far end, LINE where notes are due.
  let W = 12, H = 20, broad = 12, TOP = 6, LINE = 17, side = false;
  const size = () => { const k = api.height / Math.max(1, api.width); side = k < 0.8; if (side) { H = 14; W = Math.max(16, 14 / k); broad = Math.min(15, W * 0.62); TOP = 3.6; LINE = 11.6; } else { W = 12; H = Math.min(24, Math.max(16.5, 12 * k)); broad = 12; TOP = Math.max(5.2, H * 0.28); LINE = H - 3.1; } };
  size();
  const glow = new Float32Array(4), down = new Float32Array(4), pipe = new Float32Array(PIPES), press = new Map<number | string, number>(); let pulse = 0, hurt = 0, jump = 0, chips: Chip[] = [], rings: { x: number; y: number; t: number; g: number; size: number }[] = [];
  const word: ({ text: string; g: number; t: number } | null)[] = [null, null, null, null], ticks: { at: number; t: number }[] = [];

  const store = new Map<string, HTMLCanvasElement>(); let made = ""; const sharp = () => st.scale * Math.min(devicePixelRatio || 1, 2.5);
  const gem = (g: number) => { let e = store.get(`${g}`); if (!e) store.set(`${g}`, (e = gemCanvas(g, Math.ceil(2.6 * sharp())))); return e; };
  const halo = (t: string) => { let e = store.get(t); if (!e) { e = document.createElement("canvas"); e.width = e.height = 128; const c = e.getContext("2d")!, g = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, t + Math.round(255 * (1 - i / 8) ** 2).toString(16).padStart(2, "0")); c.fillStyle = g; c.fillRect(0, 0, 128, 128); store.set(t, e); } return e; };

  const world = {
    width: W, height: H,
    step(dt: number) {
      clock += dt; pulse = Math.max(0, pulse - dt * 3.5); hurt = Math.max(0, hurt - dt * 2); jump = Math.max(0, jump - dt * 5); for (let i = 0; i < 4; i++) { glow[i] = Math.max(0, glow[i] - dt * 4); down[i] = Math.max(0, down[i] - dt * 7); } for (let i = 0; i < PIPES; i++) pipe[i] = Math.max(0, pipe[i] - dt * 2.2);
      for (const b of chips) { b.t += dt; b.vy += 24 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } if (chips.length) chips = chips.filter((b) => b.t < b.life);
      if (ready || over) return;
      const was = s.t; for (const e of [...r.step(s, song, ids, dt)]) happen(e);
      if (s.phase === "play") {
        // Four ticks count the player in, and every beat pulses, so it can be played without sound.
        const beat = song.beats[1] - song.beats[0]; for (let i = 1; i < 5; i++) if (was < -i * beat && s.t >= -i * beat) { api.tone("bounce", i === 4 ? 2.4 : 1.8, 0.7); pulse = 1; } for (const b of song.beats) { if (b > s.t) break; if (b > was) pulse = 1; }
        for (let l = 0; l < 4; l++) if (s.held[l] >= 0) { down[l] = 1; if (Math.random() < dt * 22) spray(laneX(l, 1), LINE, LANE[l], 1, 8); } if (clock - kept > 4) keep();
      }
    },
    draw,
    sleep: () => (ready || over || (s.phase === "pick" && s.p > 1.5)) && !chips.length && !rings.length && pulse <= 0 && hurt <= 0 && jump <= 0 && pipe.every((p) => p <= 0) && glow.every((g) => g <= 0) && down.every((g) => g <= 0) && word.every((w) => !w),
    paused() { press.clear(); if (!over && !ready) { ready = true; r.rewind(s); keep(); } },
  };
  const still = document.createElement("canvas"); let laid = ""; still.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"; api.host.append(still);
  const st = stage(api, Object.assign(world, { reach: false })); st.canvas.style.position = "relative";

  // ---- where things are -----------------------------------------------------------------------

  /** How far down the road something is: 0 at the far end, 1 on the line, for something due in `t` seconds. */
  const road = (t: number) => { const z = Math.max(0.55, 1 + (t / song.ahead) * FLAT), f = 1 / (1 + FLAT); return (1 / z - f) / (1 - f); };
  const yAt = (f: number) => TOP + (LINE - TOP) * f, wide = (f: number) => FAR + (1 - FAR) * f, edge = (i: number, f: number) => W / 2 + (i - 2) * (broad / 4) * wide(f), laneX = (l: number, f: number) => edge(l + 0.5, f);
  const laneOf = (x: number) => Math.max(0, Math.min(3, Math.floor((x - (W - broad) / 2) / (broad / 4)))), pad = (l: number): [number, number] => st.toHost(laneX(l, 1), LINE);
  const cards = () => { const flat = side && W > 25, w = flat ? Math.min(10.6, (W - 2) / 3 - 0.5) : 11, h = flat ? 7.6 : side ? 3.4 : 3.9; return [0, 1, 2].map((i) => ({ flat, w, h, x: flat ? W / 2 + (i - 1) * (w + 0.6) - w / 2 : W / 2 - w / 2, y: flat ? 4.4 : (side ? 2.6 : Math.max(5, H * 0.29)) + i * (h + (side ? 0.35 : 0.55)) })); };

  // ---- what happens ---------------------------------------------------------------------------

  function spray(x: number, y: number, g: number, n: number, force: number) { if (!api.look.calm) for (let i = 0; i < n && chips.length < 110; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = force * (0.4 + Math.random()); chips.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, size: 0.1 + Math.random() * 0.18, t: 0, life: 0.35 + Math.random() * 0.45 }); } }
  const ring = (step: number, k: number) => { const i = Math.max(0, Math.min(PIPES - 1, Math.round(((step + 24) / 52) * (PIPES - 1)))); pipe[i] = Math.max(pipe[i], k); };
  /** A struck bell: the note and two fainter ones above it. */
  const bell = (step: number, ms: number, k: number) => { api.note(step, Math.min(1600, ms), 0.95 * k); api.note(step + 12, Math.min(700, ms * 0.6), 0.3 * k); api.note(step + 19, 160, 0.12 * k); ring(step, 1); };
  function happen(e: r.Event) {
    if (e.k === "back") { const b = e.b; if (b.drum) api.tone(b.drum === 1 ? "land" : "hit", b.drum === 1 ? 0.75 : 3.4, b.gain * (b.drum === 1 ? 0.8 : 0.35)); else { api.note(b.step, b.ms, b.gain * 0.6); ring(b.step, b.own ? 0.7 : 0.4); } return; }
    if (e.k === "hit") {
      const q = song.notes[e.i], l = q.lane, g = q.kind === "gold" ? 4 : q.kind === "star" ? 7 : LANE[l], [x, y] = pad(l), k = r.times(s); bell(q.step, q.ms, e.grade === 2 ? 0.75 : 1); glow[l] = 1; jump = 1; api.buzz(e.grade ? 5 : 8); spray(laneX(l, 1), LINE, g, e.grade ? 4 : 9, 12); rings.push({ x: laneX(l, 1), y: LINE, t: 0, g, size: e.grade ? 1.7 : 2.6 });
      word[l] = { text: e.grade === 0 ? "Perfect" : e.early < 0 ? "Early" : "Late", g: e.grade === 0 ? 4 : e.grade === 1 ? LANE[l] : 5, t: 0 }; ticks.push({ at: e.early, t: 0 }); if (ticks.length > 10) ticks.shift();
      if (q.kind === "gold") { api.tone("coin"); api.say(`+${e.points}`, x, y - 70, 4); } if (r.STEPS.includes(s.combo)) { api.say(`×${k}`, api.width / 2, st.toHost(0, yAt(0.45))[1], TIER[k - 1]); api.sound("surge", 0.4); api.burst(x, y, TIER[k - 1], 1); } if (++streak % 22 === 0) api.reward(g, 1, x, y); api.score(s.score);
    } else if (e.k === "miss") { const l = song.notes[e.i].lane; word[l] = { text: "Missed", g: 2, t: 0 }; hurt = Math.max(hurt, 0.5); streak = 0; api.buzz(14); api.tone("land", 0.6, 0.35); }
    else if (e.k === "held") { const q = song.notes[e.i]; rings.push({ x: laneX(q.lane, 1), y: LINE, t: 0, g: LANE[q.lane], size: 2.6 }); spray(laneX(q.lane, 1), LINE, LANE[q.lane], 7, 11); api.score(s.score); }
    else if (e.k === "slip") word[song.notes[e.i].lane] = { text: "Let go", g: 5, t: 0 };
    else if (e.k === "stray") { down[e.lane] = Math.max(down[e.lane], 0.5); api.tone("bounce", 0.6, 0.25); }
    else if (e.k === "shine") { const [x, y] = st.toHost(W / 2, yAt(0.5)); api.say("Radiance! Double points", x, y, 7); api.burst(x, y, 7, 2); api.reward(7, 2, x, y); api.sound("diamond"); api.buzz(30); st.shake(0.4); pipe.fill(1); }
    else if (e.k === "end") { const [x, y] = st.toHost(W / 2, TOP); for (const [i, n] of [0, 4, 7, 12].entries()) setTimeout(() => { if (!over) bell(n + tune().shift, 900, 0.7); }, i * 70); api.say(e.full ? `Not one missed! +${e.points}` : `Well played +${e.points}`, x, Math.max(80, y - 40), e.full ? 4 : 6); api.burst(x, y, tune().gem, e.full ? 2.2 : 1.3); api.reward(tune().gem, e.full ? 4 : 2, x, y); if (e.full) st.shake(0.4); pipe.fill(1); api.buzz(24); api.score(s.score); keep(); }
    else lose();
  }
  function lose() {
    over = true; press.clear(); hurt = 1; api.tone("lose"); api.tone("boom", 1.2, 0.5); api.buzz(35); st.shake(0.5); const all = s.hits + s.missed;
    timer = window.setTimeout(() => api.end({ won: false, title: "The bells fell silent", figures: [["Songs", `${s.songs}`], ["Longest run", `${s.best}`], ["In time", `${all ? Math.round((100 * s.hits) / all) : 0}%`]], more: { label: "Carry on, more energy", act: () => { r.rescue(s, song); over = false; ready = true; keep(); api.sound("surge", 0.6); st.wake(); } } }), 660);
  }

  // ---- drawing --------------------------------------------------------------------------------

  const quad = (c: C, t: string, l: number, a: number, b: number, inset = 0) => { c.fillStyle = t; c.beginPath(); const p = (i: number, f: number, d: number) => c.lineTo(edge(i, f) + d * wide(f), yAt(f)); p(l, a, inset); p(l + 1, a, -inset); p(l + 1, b, -inset); p(l, b, inset); c.fill(); };
  function draw(c: C, rest: number, dt: number) {
    const S = api.look.scheme, key = `${sharp()} ${S.top} ${api.width} ${api.height}`; if (key !== made) { made = key; store.clear(); } stamp = performance.now();
    const t = tune(), now = s.t + (ready || over ? 0 : rest * STEP), v = S.light ? 1 : 2, q = ramps[t.gem], shine = s.shine > 0, calm = api.look.calm, low = H / LINE > 1 ? (H - TOP) / (LINE - TOP) : 1.2;
    if (key + t.gem !== laid) { laid = key + t.gem; backdrop(t.gem, low); }
    if (shine && !calm) { c.globalAlpha = Math.min(1, s.shine) * 0.16; c.fillStyle = ramps[4][v]; for (let i = 0; i < 14; i++) { const a = Math.PI + (i / 14) * Math.PI + Math.sin(clock * 0.4) * 0.1; c.beginPath(); c.moveTo(W / 2, TOP); c.lineTo(W / 2 + Math.cos(a) * 20, TOP + Math.sin(a) * 20); c.lineTo(W / 2 + Math.cos(a + 0.1) * 20, TOP + Math.sin(a + 0.1) * 20); c.fill(); } c.globalAlpha = 1; }
    for (let i = 0; i < PIPES; i++) if (pipe[i] > 0.02) bar(c, t.gem, i, pipe[i]);
    for (let l = 0; l < 4; l++) { if (down[l] > 0.01) { c.globalAlpha = down[l] * 0.3; quad(c, ramps[LANE[l]][v], l, 0.12, low); c.globalAlpha = down[l] * 0.3; quad(c, ramps[LANE[l]][v], l, 0.55, low, 0.25); c.globalAlpha = 1; } }
    if (s.phase === "play") { c.strokeStyle = S.line; for (let i = 0; i < song.beats.length; i++) { const d = song.beats[i] - now; if (d < -0.4) continue; if (d > song.ahead) break; const f = road(d); c.globalAlpha = Math.min(1, f * 3) * 0.75; c.lineWidth = 0.04 + 0.05 * f; c.beginPath(); c.moveTo(edge(0, f), yAt(f)); c.lineTo(edge(4, f), yAt(f)); c.stroke(); } c.globalAlpha = 1; }
    c.lineCap = "round"; c.strokeStyle = shine ? ramps[4][v] : q[v]; c.lineWidth = 0.12 + pulse * 0.1; c.beginPath(); for (const i of [0, 4]) { c.moveTo(edge(i, 0), yAt(0)); c.lineTo(edge(i, low), yAt(low)); } c.stroke();
    // Pads that were touched light up; the others are part of the backdrop.
    for (let l = 0; l < 4; l++) { const k = Math.max(glow[l], down[l] * 0.7); if (k > 0.02) pad1(c, l, k); }
    if (s.phase === "play") notes(c, now);
    for (const b of chips) { const k = b.size * (1 - b.t / b.life); c.fillStyle = ramps[b.g][b.size > 0.2 || S.light ? v : 3]; c.beginPath(); c.moveTo(b.x, b.y - k * 1.5); c.lineTo(b.x + k, b.y); c.lineTo(b.x, b.y + k * 1.5); c.lineTo(b.x - k, b.y); c.fill(); }
    if (rings.length) { for (const o of rings) { o.t += dt * 3; const k = Math.max(0, 1 - o.t); c.globalAlpha = k; c.strokeStyle = ramps[o.g][v]; c.lineWidth = 0.3 * k; c.beginPath(); c.ellipse(o.x, o.y, o.size * (1 - k ** 3), o.size * 0.5 * (1 - k ** 3), 0, 0, TAU); c.stroke(); } rings = rings.filter((o) => o.t < 1); c.globalAlpha = 1; }
    c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round"; word.forEach((w, l) => { if (!w) return; w.t += dt * 1.9; if (w.t >= 1) { word[l] = null; return; } c.globalAlpha = Math.min(1, (1 - w.t) * 2.5); c.font = `700 ${Math.max(0.66, 16 / st.scale)}px Figtree`; const y = LINE - 1.5 - w.t * 0.5; c.lineWidth = 0.22; c.strokeStyle = S.light ? "#ffffff" : ramps[w.g][0]; c.strokeText(w.text, laneX(l, 1), y); c.fillStyle = ramps[w.g][S.light ? 0 : 3]; c.fillText(w.text, laneX(l, 1), y); }); c.globalAlpha = 1;
    if (hurt > 0) { c.globalAlpha = hurt * 0.7; c.strokeStyle = ramps[2][1]; c.lineWidth = 0.6 * hurt; c.strokeRect(-st.left / st.scale, -st.top / st.scale, api.width / st.scale, api.height / st.scale); c.globalAlpha = 1; }
    hud(c, dt); if (s.phase === "pick") choices(c);
  }
  /** Everything that stands still, on a sheet of its own behind the moving picture: the organ at rest, the glass road, its rails and the pads. */
  function backdrop(g: number, low: number) {
    const S = api.look.scheme, d = Math.min(devicePixelRatio || 1, 2), k = st.scale * d, c = still.getContext("2d")!; still.width = Math.round(api.width * d); still.height = Math.round(api.height * d); c.setTransform(k, 0, 0, k, st.left * d, st.top * d); const L = st.left / st.scale, T = st.top / st.scale, foot = yAt(low);
    if (!scenic()) { c.fillStyle = linear(c, 0, -T, 0, H, [0, S.light ? "#5B3A9E" : "#24105C"], [1, "#0B0424"]); c.fillRect(-L, -T, W + L * 2, H + T * 2); }
    c.fillStyle = radial(c, W / 2, TOP, 0, broad * 0.8, [0, ramps[g][1] + "CC"], [0.5, ramps[g][1] + "44"], [1, ramps[g][1] + "00"]); c.fillRect(W / 2 - broad, Math.max(-T, TOP - broad), broad * 2, broad + 2);
    // The case of the organ: dark lacquer behind the pipes and a gold ledge under them.
    const all = side ? Math.min(W * 0.5, broad * 1.4) : 11.4, x0 = W / 2 - all / 2 - 0.25, w = all + 0.5; for (let i = 0; i < PIPES; i++) bar(c, g, i, 0); c.fillStyle = "rgba(6,0,26,.6)"; c.fillRect(x0, TOP + 0.3, w, 0.2); c.fillStyle = linear(c, 0, TOP - 0.28, 0, TOP + 0.34, [0, "#FFF2B8"], [0.35, "#F0B63C"], [1, "#7A4A0C"]); c.beginPath(); c.roundRect(x0, TOP - 0.28, w, 0.62, 0.16); c.fill(); for (let i = 0; i < 13; i++) orb(c, x0 + (w * (i + 0.5)) / 13, TOP + 0.03, 0.12, i % 2 ? "#FF6FC0" : "#5FE6FF");
    // The road: each lane tinted by its own gem, brighter towards you, with a sheen along the glass.
    for (let l = 0; l < 4; l++) { const q = ramps[LANE[l]]; quad(c, "#0A0428", l, 0, low); c.save(); c.beginPath(); for (const [e, f] of [[l, 0], [l + 1, 0], [l + 1, low], [l, low]] as const) c.lineTo(edge(e, f), yAt(f)); c.clip(); c.fillStyle = linear(c, 0, TOP, 0, foot, [0, q[0] + "30"], [0.55, q[1] + "55"], [0.86, q[1] + "AA"], [1, q[0] + "88"]); c.fillRect(-L, TOP, W + L * 2, foot - TOP); c.fillStyle = "rgba(255,255,255,.07)"; c.beginPath(); c.lineTo(edge(l + 0.12, 0), TOP); c.lineTo(edge(l + 0.36, 0), TOP); c.lineTo(edge(l + 0.36, low), foot); c.lineTo(edge(l + 0.12, low), foot); c.fill(); c.restore(); }
    for (let i = 0; i <= 4; i++) for (const [m, col] of i % 4 ? ([[0.12, "rgba(190,150,255,.3)"], [0.045, "rgba(240,225,255,.9)"]] as const) : ([[0.75, "#1A0A44"], [0.5, "#8A78D8"], [0.2, "#F4EEFF"]] as const)) { c.fillStyle = col; c.beginPath(); const a = m / 2, x = (f: number, q: number) => edge(i, f) + (i === 0 ? -0.22 * wide(f) : i === 4 ? 0.22 * wide(f) : 0) + q * a * wide(f); c.lineTo(x(0, -1), TOP); c.lineTo(x(0, 1), TOP); c.lineTo(x(low, 1), foot); c.lineTo(x(low, -1), foot); c.fill(); }
    for (let l = 0; l < 4; l++) pad1(c, l, 0);
  }
  /** One of the bells: a crystal pipe that leaps and lights up when its note sounds. Low ones are on the left. */
  function bar(c: C, g: number, i: number, k: number) {
    const S = api.look.scheme, v = S.light ? 1 : 2, all = side ? Math.min(W * 0.5, broad * 1.4) : 11.4, w = all / PIPES, foot = TOP, room = TOP - (side ? 0.5 : 3.1), u = (i / (PIPES - 1)) * 2 - 1, q = ramps[[g, (g + 3) % 8, g, (g + 5) % 8][i % 4]], h = room * (0.48 + 0.34 * u * u + (i % 2) * 0.07) * (1 + (api.look.calm ? 0 : k * 0.14)), x = W / 2 - all / 2 + (i + 0.5) * w, m = w * 0.44;
    const lit = Math.min(1, 0.3 + k * 0.7); c.fillStyle = mix(mix(q[0], q[1], 0.55), q[3], lit * 0.75); c.beginPath(); c.moveTo(x - m, foot); c.lineTo(x - m, foot - h * 0.88); c.lineTo(x, foot - h); c.lineTo(x, foot); c.fill(); c.fillStyle = mix(q[0], q[v], lit * 0.6 + k * 0.3); c.beginPath(); c.moveTo(x, foot); c.lineTo(x, foot - h); c.lineTo(x + m, foot - h * 0.88); c.lineTo(x + m, foot); c.fill(); c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(x - m * 0.72, foot - h * 0.84, m * 0.2, h * 0.6); c.fillStyle = "#F0B63C"; c.fillRect(x - m * 1.08, foot - h * 0.2, m * 2.16, 0.13); c.fillStyle = "#FFF2B8"; c.fillRect(x - m * 1.08, foot - h * 0.2, m * 2.16, 0.045);
    if (k > 0.25) { c.globalAlpha = k * 0.5; c.drawImage(halo(q[2]), x - 1.2, foot - h - 1, 2.4, 2.4); c.globalAlpha = 1; }
  }
  function pad1(c: C, l: number, k: number) {
    const x = laneX(l, 1), q = ramps[LANE[l]], m = (broad / 4) * 0.44, h = m * 0.56, sink = k ? down[l] * 0.12 : 0, y = LINE + sink; if (k) { c.globalAlpha = k * 0.7; c.drawImage(halo(q[2]), x - m * 2, y - m * 1.8, m * 4, m * 3.6); c.globalAlpha = 1; }
    const hex = (z: number, oy: number) => { c.beginPath(); for (const [a, b] of [[-1, 0], [-0.55, -1], [0.55, -1], [1, 0], [0.55, 1], [-0.55, 1]]) c.lineTo(x + a * m * z, y + oy + b * h * z); c.closePath(); };
    // A thick steel key with a jewelled face; it sinks when it is held.
    hex(1.1, 0.42 - sink); c.fillStyle = "rgba(4,0,22,.6)"; c.fill(); hex(1.06, 0.3 - sink); c.fillStyle = "#3A3270"; c.fill(); hex(1.06, 0); c.fillStyle = k ? "#FFFFFF" : linear(c, x - m, y - h, x + m, y + h, [0, "#FFFFFF"], [0.45, "#B9AEE8"], [1, "#5A4E98"]); c.fill(); hex(0.9, 0); c.fillStyle = k ? mix(q[1], q[3], k * 0.8) : linear(c, 0, y - h, 0, y + h, [0, q[2]], [0.45, q[1]], [1, q[0]]); c.fill(); hex(0.55, 0.02); c.fillStyle = mix(q[0], q[3], k * 0.6); c.fill(); c.lineWidth = 0.06; c.strokeStyle = mix(q[2], "#ffffff", 0.3 + k * 0.6); c.stroke(); c.drawImage(gem(LANE[l]), x - h * 0.62, y - h * 0.55, h * 1.24, h * 1.1);
  }
  function notes(c: C, now: number) {
    const S = api.look.scheme, v = S.light ? 1 : 2, fog = s.mod === "fog" ? 0.36 : 0, list = song.notes;
    // Far ones first.
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i], d = q.t - now, on = s.held[q.lane] === i; if (d > song.ahead || (s.got[i] !== undefined && s.got[i] !== -1 && !on && !(s.got[i] === 3 && d > -0.5)) || d < -0.5 - q.hold) continue;
      const g = q.kind === "gold" ? 4 : q.kind === "star" ? 7 : LANE[q.lane], f = on ? 1 : road(d), a = Math.min(1, Math.max(0, (f - fog) * 8)) * (s.got[i] === 3 ? 0.3 : 1); if (a <= 0 || f > 1.45) continue; c.globalAlpha = a;
      if (q.hold) { const e = Math.max(0, road(Math.min(song.ahead, d + q.hold))); if (e < f) { const tail = Math.max(fog, e); c.globalAlpha = a * (on ? 0.95 : 0.6); quad(c, ramps[LANE[q.lane]][on ? v : 1], q.lane, tail, f, (broad / 4) * 0.3); c.globalAlpha = a; quad(c, ramps[LANE[q.lane]][on ? 3 : v], q.lane, tail, f, (broad / 4) * 0.43); } }
      const x = laneX(q.lane, f), y = yAt(f), z = (broad / 4) * 0.46 * wide(f) * (on ? 1.1 : 1); if (q.kind !== "gem") { c.drawImage(halo(ramps[g][v]), x - z * 1.9, y - z * 1.9, z * 3.8, z * 3.8); }
      // Pairs are joined, so that both are seen.
      const o = list[i + 1]; if (o && o.t === q.t && s.got[i + 1] === -1 && s.got[i] === -1) { c.strokeStyle = S.text; c.lineWidth = 0.12 * wide(f); c.beginPath(); c.moveTo(x, y); c.lineTo(laneX(o.lane, f), y); c.stroke(); }
      c.fillStyle = "rgba(4,0,22,.45)"; c.beginPath(); c.ellipse(x, y + z * 0.72, z * 0.85, z * 0.26, 0, 0, TAU); c.fill(); if (q.kind === "gem") { const was = c.globalAlpha; c.globalAlpha = was * 0.55; c.drawImage(halo(ramps[g][v]), x - z * 1.6, y - z * 1.6, z * 3.2, z * 3.2); c.globalAlpha = was; } c.drawImage(gem(g), x - z * 1.08, y - z * 0.94, z * 2.16, z * 1.88);
    } c.globalAlpha = 1;
  }
  function hud(c: C, dt: number) {
    const S = api.look.scheme, v = S.light ? 1 : 2, k = r.times(s), g = TIER[k - 1], x0 = 0.6, x1 = W - 0.6, t = tune(); c.textAlign = "left"; c.textBaseline = "alphabetic"; c.lineJoin = "round"; c.font = "700 1.4px Figtree"; words(c, `${s.score}`, x0, 1.6, S.light ? S.text : "#fff", S.light ? "rgba(255,255,255,.7)" : "rgba(12,0,44,.85)", 0.35); c.textAlign = "right"; c.font = `700 ${1.35 + jump * 0.12}px Figtree`; words(c, `×${k}`, x1, 1.6, k > 1 ? ramps[g][S.light ? 0 : 3] : S.soft, S.light ? "rgba(255,255,255,.7)" : "rgba(12,0,44,.85)", 0.35);
    if (s.combo > 4 && s.phase === "play") { c.font = `600 ${Math.max(0.62, 16 / st.scale)}px Figtree`; c.fillStyle = S.soft; c.fillText(`${s.combo} in a row`, side ? x1 : x1 - 2.3, side ? 2.7 : 1.5); }
    // Energy, in ten crystals' worth of bar.
    const bar = side ? Math.min(W * 0.2, (W - broad) / 2) : W - 1.2, e = Math.max(0, s.energy / 100), hue = s.shine > 0 ? 4 : e > 0.5 ? 1 : e > 0.25 ? 4 : 2; c.fillStyle = "#C9B8FF"; c.beginPath(); c.roundRect(x0 - 0.1, 2, bar + 0.2, 0.56, 0.28); c.fill(); c.fillStyle = "#16083A"; c.beginPath(); c.roundRect(x0, 2.1, bar, 0.36, 0.18); c.fill(); if (e > 0.01) { c.fillStyle = ramps[hue][v]; c.beginPath(); c.roundRect(x0, 2.1, Math.max(0.36, bar * e), 0.36, 0.18); c.fill(); c.fillStyle = "rgba(255,255,255,.45)"; c.fillRect(x0 + 0.15, 2.16, Math.max(0.06, bar * e - 0.3), 0.07); } if (s.shine > 0) { c.fillStyle = "#fff"; c.beginPath(); c.roundRect(x0, 2.22, Math.max(0.1, bar * (s.shine / r.SHINE)), 0.12, 0.06); c.fill(); }
    // Where the last taps fell: early on the left, late on the right.
    const mx = W / 2, my = H - 0.55, span = 2.6; c.globalAlpha = 0.9; c.fillStyle = S.line; c.fillRect(mx - span, my - 0.05, span * 2, 0.1); c.fillStyle = S.soft; c.fillRect(mx - 0.05, my - 0.28, 0.1, 0.56); for (const q of ticks) { q.t += dt * 0.35; c.globalAlpha = Math.max(0, 1 - q.t); c.fillStyle = ramps[Math.abs(q.at) < r.WINDOW[0] ? 4 : 5][v]; c.fillRect(mx + (q.at / r.WINDOW[2]) * span - 0.06, my - 0.22, 0.12, 0.44); } c.globalAlpha = 1; c.textAlign = "center";
    c.font = `600 ${Math.max(0.5, 14 / st.scale)}px Figtree`; c.fillStyle = S.soft; c.textAlign = "right"; c.fillText("Early", mx - span - 0.3, my + 0.18); c.textAlign = "left"; c.fillText("Late", mx + span + 0.3, my + 0.18); c.textAlign = "center";
    if (s.phase !== "play" || over) return;
    const y = yAt(0.3); if (s.t < -0.5) {
      c.globalAlpha = Math.min(1, (-0.5 - s.t) * 3); const say = (text: string, z: number, at: number, tint: string) => { c.font = `700 ${z}px Figtree`; const wide2 = c.measureText(text).width; if (wide2 > broad * 0.95) c.font = `700 ${(z * broad * 0.95) / wide2}px Figtree`; c.lineWidth = 0.3; c.lineJoin = "round"; c.strokeStyle = S.bottom; c.strokeText(text, W / 2, at); c.fillStyle = tint; c.fillText(text, W / 2, at); }; say(t.name, 1.1, y, S.text); say(t.by === "Geode" ? "Composed for Geode" : t.by, 0.72, y + 1.15, S.soft); if (s.mod !== "plain") say(MOD[s.mod], 0.72, y + 2.2, ramps[4][S.light ? 0 : 2]); c.globalAlpha = 1;
    }
    if (ready) { c.font = `600 ${Math.max(0.85, 17 / st.scale)}px Figtree`; c.lineWidth = 0.3; c.strokeStyle = S.bottom; const text = s.hits ? "Tap to carry on" : "Tap to start"; c.strokeText(text, W / 2, yAt(0.75)); c.fillStyle = S.text; c.fillText(text, W / 2, yAt(0.75)); }
  }
  function choices(c: C) {
    const S = api.look.scheme, l = cards(), b0 = l[0], flat = b0.flat; c.globalAlpha = 0.82; c.fillStyle = S.bottom; c.fillRect(-st.left / st.scale, TOP, api.width / st.scale, H - TOP + 9); c.globalAlpha = 1; c.textAlign = "center"; c.fillStyle = S.text; c.font = "700 0.95px Figtree"; c.lineWidth = 0.3; c.strokeStyle = S.bottom; c.strokeText("What next?", W / 2, b0.y - 0.6); c.fillText("What next?", W / 2, b0.y - 0.6);
    l.forEach((b, i) => {
      const o = s.next[i], t = tunes.find((x) => x.id === o.tune)!, q = ramps[t.gem], e = api.look.calm ? 1 : 1 - (1 - Math.min(1, Math.max(0, s.p * 4 - 0.6 - i * 0.4))) ** 3, y = b.y + (1 - e) * 2, pay = r.PAY[o.mod], small = Math.max(0.62, 15 / st.scale), gx = flat ? b.x + b.w / 2 : b.x + 1.5, gy = flat ? y + 1.7 : y + b.h / 2, tx = flat ? gx : b.x + 2.9; c.globalAlpha = e;
      c.fillStyle = q[0]; c.beginPath(); c.roundRect(b.x, y + 0.18, b.w, b.h, 0.5); c.fill(); c.fillStyle = S.light ? S.panel : mix(S.panel, q[0], 0.35); c.strokeStyle = q[2]; c.lineWidth = 0.12; c.beginPath(); c.roundRect(b.x, y, b.w, b.h, 0.5); c.fill(); c.stroke(); c.drawImage(halo(q[2]), gx - 1.7, gy - 1.7, 3.4, 3.4); c.drawImage(gem(t.gem), gx - 1, gy - 1, 2, 2); c.textAlign = flat ? "center" : "left";
      const put = (text: string, z: number, at: number, tint: string, bold: number) => { c.font = `${bold} ${z}px Figtree`; const m = c.measureText(text).width, room = flat ? b.w - 0.8 : b.w - 3.2; if (m > room) c.font = `${bold} ${(z * room) / m}px Figtree`; c.fillStyle = tint; c.fillText(text, tx, y + at); }, off = flat ? 2.6 : 0;
      put(t.name, 0.88, off + b.h * (flat ? 0.16 : 0.33), S.text, 700); put(t.by === "Geode" ? "Composed for Geode" : t.by, small, off + (flat ? 2.35 : b.h * 0.57), S.soft, 600); put(`${MOD[o.mod]}${pay === 1 ? "" : `  ·  ×${pay}`}`, small, off + (flat ? 3.6 : b.h * 0.82), pay > 1 ? ramps[4][S.light ? 0 : 2] : S.soft, 700);
    }); c.globalAlpha = 1; c.textAlign = "center";
  }

  // ---- touch ----------------------------------------------------------------------------------

  /** The moment of the song an event belongs to: the clock of the last frame plus the time since. */
  const moment = (at: number) => s.t + Math.max(-0.06, Math.min(0.06, (at - stamp) / 1000));
  function hit(id: number | string, lane: number, at: number) { press.set(id, lane); down[lane] = 1; for (const e of [...r.press(s, song, lane, moment(at))]) happen(e); }
  function let_(id: number | string, at: number) { const l = press.get(id); if (l === undefined) return; press.delete(id); if (![...press.values()].includes(l)) for (const e of [...r.release(s, song, l, moment(at))]) happen(e); }
  function take(i: number) { const b = cards()[i]; api.burst(...st.toHost(b.x + b.w / 2, b.y + b.h / 2), tunes.find((t) => t.id === s.next[i].tune)!.gem, 1.2); api.sound("surge", 0.6); api.buzz(14); r.choose(s, i); song = make(); ready = false; ticks.length = 0; keep(); }
  const go = (x: number, y: number) => { st.wake(); if (s.phase === "pick") { if (s.p > 0.6 || ready) { const i = cards().findIndex((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); ready = false; if (i >= 0) take(i); } return true; } if (ready) { ready = false; api.tone("whoosh"); return true; } return false; };
  const touch = (e: PointerEvent) => { if (e.button || over || api.paused) return; const [x, y] = st.toWorld(e); if (!go(x, y)) { try { st.canvas.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } hit(e.pointerId, laneOf(x), e.timeStamp); } }, lift = (e: PointerEvent) => { st.wake(); let_(e.pointerId, e.timeStamp); };
  const key = (e: KeyboardEvent) => { if (e.repeat || over || api.paused || (e.target as Element).closest?.("button")) return; const l = Math.max(KEYS.indexOf(e.key.toLowerCase()), ARROWS.indexOf(e.key)); if (l < 0 && e.key !== " ") { if (s.phase === "pick" && "123".includes(e.key)) { take(+e.key - 1); st.wake(); } return; } e.preventDefault(); if (!go(-99, -99) && l >= 0) hit(e.key.toLowerCase(), l, e.timeStamp); }, keyUp = (e: KeyboardEvent) => let_(e.key.toLowerCase(), e.timeStamp);
  st.canvas.addEventListener("pointerdown", touch); st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift); addEventListener("keydown", key); addEventListener("keyup", keyUp);
  if (s.hits) api.score(s.score);

  /** The next note a single finger could take: due within `ahead` seconds. */
  const due = (ahead: number) => { for (let i = 0; i < song.notes.length; i++) { const d = song.notes[i].t + s.lean - s.t; if (d > ahead) return -1; if (d > -0.1 && (s.got[i] ?? -1) === -1) return i; } return -1; }, card = (): [number, number] => { const b = cards()[0]; return st.toHost(b.x + b.w / 2, b.y + b.h / 2); };
  let spot: [number, number] | null = null, hold = -1;
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", key); removeEventListener("keyup", keyUp); st.destroy(); still.remove(); }, relook: st.wake, resize() { size(); world.width = W; world.height = H; st.resize(); },
    pilot() {
      if (over) return (spot = null); if (spot) { const busy = hold >= 0 && s.held[song.notes[hold]?.lane] === hold && s.phase === "play" && due(0.02) < 0; if (busy) return spot; return (spot = null); }
      hold = -1; if (s.phase === "pick") return (spot = ready || s.p > 1.2 ? card() : null); if (ready) return (spot = pad(1)); const i = due(0.01); if (i < 0) return null; hold = song.notes[i].hold ? i : -1; return (spot = pad(song.notes[i].lane));
    },
    demo(): Gesture | null { if (over) return null; if (s.phase === "pick") return ready || s.p > 0.7 ? [card()] : null; if (ready) return [pad(1)]; const i = due(0.06); return i < 0 ? null : [pad(song.notes[i].lane)]; },
  };
}
