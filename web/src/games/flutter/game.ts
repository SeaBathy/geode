// Glow Moth: drawing, touch and sound. The flying itself is in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, drawGem, glowCanvas, mix, ramps } from "../../art";
import { Album, type C, frame, hash, shape, tinted } from "./kit";
import * as r from "./rules";

const W = 9, { H } = r, TUNE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const ZONES = ["Pillar Hall", "The Winding", "Living Stone", "Lantern Grove", "Twin Paths", "Falling Stars", "Warm Breath"];
const GIFTS = ["Shell", "Small", "Lure", "Bright", "Riches"], GIFT_HUE = [7, 1, 6, 4, 5];
const GIFT_TEXT = ["One hit is forgiven", "A smaller moth", "Light comes to you", "Blaze sooner, longer", "All light is worth more"];

function giftIcon(c: C, gift: number, x: number, y: number, u: number) {
  const q = ramps[GIFT_HUE[gift]]; c.save(); c.translate(x, y); c.scale(u, u); c.lineWidth = 0.16; c.lineCap = c.lineJoin = "round"; c.strokeStyle = q[0]; c.fillStyle = q[0];
  if (gift === r.SHELL) { c.beginPath(); c.moveTo(0, -0.62); c.lineTo(0.52, -0.4); c.lineTo(0.46, 0.2); c.lineTo(0, 0.64); c.lineTo(-0.46, 0.2); c.lineTo(-0.52, -0.4); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(-0.2, 0); c.lineTo(-0.02, 0.18); c.lineTo(0.24, -0.16); c.stroke(); }
  else if (gift === r.SMALL) { for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 0.62, k * 0.62); c.lineTo(k * 0.2, k * 0.2); c.moveTo(k * 0.2, k * 0.5); c.lineTo(k * 0.2, k * 0.2); c.lineTo(k * 0.5, k * 0.2); c.stroke(); } }
  else if (gift === r.LURE) { c.beginPath(); c.arc(0, 0, 0.16, 0, 7); c.fill(); for (const k of [0.38, 0.64]) for (const a of [-0.7, 2.44]) { c.beginPath(); c.arc(0, 0, k, a, a + 1.4); c.stroke(); } }
  else if (gift === r.BRIGHT) { c.beginPath(); c.arc(0, 0, 0.24, 0, 7); c.fill(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.moveTo(Math.cos(a) * 0.42, Math.sin(a) * 0.42); c.lineTo(Math.cos(a) * 0.66, Math.sin(a) * 0.66); c.stroke(); } }
  else { for (const [a, b] of [[0, -0.3], [-0.34, 0.28], [0.34, 0.28]]) shape(c, q[0], a, b - 0.3, a + 0.24, b, a, b + 0.3, a - 0.24, b); }
  c.restore();
}

export function start(api: Api): Handle {
  const fresh = () => r.begin(Math.floor(api.random() * 2 ** 31));
  let s: r.State = r.ok(api.saved) ? api.saved : fresh(), ready = true, over = false, timer = 0;
  /** Pictures only: nothing here changes the game. */
  let wasX = s.x, wasY = s.y, flap = 0, tilt = 0, clock = 0, told = 0, card = 0, cardText = "", cardSub = "", fall = 0, shown = s.score, pop = 0, ring = { x: 0, y: 0, t: 1 }, last = s.gifts.slice();
  const out: r.Event[] = [], trail: { x: number; y: number }[] = [], chips: { x: number; y: number; vx: number; vy: number; a: number; hue: number; t: number }[] = [];

  const glow = glowCanvas(128), warm = tinted(glow, "#FFD98A"), cool = tinted(glow, "#BFF6FF");
  const gold = canvas(96, 96)[0], spark = canvas(96, 96)[0];
  { const c = gold.getContext("2d")!; c.globalAlpha = 0.55; c.drawImage(warm, 0, 0, 96, 96); c.globalAlpha = 1; drawGem(c, 4, 48, 48, 27); const d = spark.getContext("2d")!; d.globalAlpha = 0.5; d.drawImage(cool, 4, 4, 88, 88); d.globalAlpha = 1; shape(d, "#FFFFFF", 48, 25, 63, 48, 48, 71, 33, 48); shape(d, "#A9EEF5", 48, 25, 63, 48, 48, 48); shape(d, "#62CBD8", 63, 48, 48, 71, 48, 48); d.strokeStyle = "#1E7F90"; d.lineWidth = 2.5; d.beginPath(); d.moveTo(48, 24); d.lineTo(64, 48); d.lineTo(48, 72); d.lineTo(32, 48); d.closePath(); d.stroke(); }
  const rays = canvas(320, 320)[0]; { const c = rays.getContext("2d")!, g = c.createRadialGradient(160, 160, 20, 160, 160, 158); g.addColorStop(0, "rgba(255,224,138,.9)"); g.addColorStop(1, "rgba(255,224,138,0)"); c.fillStyle = g; c.translate(160, 160); for (let i = 0; i < 9; i++) { const a = (i * Math.PI * 2) / 9, d = i % 2 ? 0.1 : 0.16; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - d) * 230, Math.sin(a - d) * 230); c.lineTo(Math.cos(a + d) * 230, Math.sin(a + d) * 230); c.setTransform(1, 0, 0, 1, 0, 0); c.fill(); c.translate(160, 160); } }
  // Night round the moth: clear in the middle.
  const night = canvas(256, 256)[0]; { const c = night.getContext("2d")!, g = c.createRadialGradient(118, 128, 34, 128, 128, 128); g.addColorStop(0, "rgba(4,5,14,0)"); g.addColorStop(0.55, "rgba(4,5,14,.45)"); g.addColorStop(1, "rgba(4,5,14,.86)"); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }

  /** The colours of a zone, kept until the background changes. */
  let book: Record<number, { sky: string; deep: string; rock: string; face: string; lit: string; rim: string; q: string[] }> = {};
  const paint = (hue: number) => (book[hue] ??= (() => {
    const q = ramps[hue], l = api.look.scheme.light;
    return l ? { sky: mix(q[2], "#ffffff", 0.62), deep: mix(q[2], "#ffffff", 0.2), rock: mix(q[0], q[1], 0.45), face: mix(q[0], q[1], 0.72), lit: mix(q[1], q[2], 0.35), rim: q[3], q }
      : { sky: mix(mix(q[0], q[1], 0.42), "#0B1024", 0.18), deep: mix(q[0], "#070914", 0.5), rock: mix(q[0], "#080A14", 0.8), face: mix(q[0], "#080A14", 0.52), lit: mix(q[0], q[1], 0.2), rim: q[2], q };
  })());
  let shelf = "";
  const album = new Album();
  const blend = { sky: "", deep: "", rock: "", face: "", lit: "", rim: "" };

  /** Left edge of the view and where the moth is in it. */
  const view = () => { const left = -st.left / st.scale, wide = api.width / st.scale, top = -st.top / st.scale; return { left, wide, top, tall: api.height / st.scale, home: left + Math.max(2.5, wide * 0.26) }; };
  const spot = (x: number, y: number) => st.toHost(x - s.x + view().home, y);

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      if (over) { fall += dt; s.v = Math.min(9, s.v + 22 * dt); wasY = s.y; s.y = Math.min(r.lowAt(s, s.x) - 0.2, s.y + s.v * dt); return; }
      if (ready) return;
      wasX = s.x; wasY = s.y; out.length = 0; r.step(s, dt, out);
      for (const e of out) happen(e);
      if (Math.floor(s.score) !== told && (clock > 0.2 || s.score < 2)) { told = Math.floor(s.score); api.score(told); clock = 0; } clock += dt;
    },
    draw,
    sleep: () => (ready || (over && fall > 1)) && card <= 0 && !chips.length && ring.t >= 1,
    paused() { if (!over && !ready) { ready = true; s.held = false; api.save(structuredClone(s)); } },
  });
  const pane = frame(api, st);

  function happen(e: r.Event) {
    const [x, y] = spot(s.x, s.y), hue = s.zones[s.zones.length - 1].hue;
    if (e.type === "mote") {
      const n = s.chain % 11; api.note(TUNE[n] + (e.gold ? 12 : 5), 130, e.gold ? 0.5 : 0.34); pop = 1;
      if (e.gold) api.burst(x, y, 4, 0.18);
      if (s.chain && s.chain % 15 === 0 && r.times(s) > 1 && s.chain <= 60) { api.say(`Light ×${r.times(s)}`, x + 20, y - 50, 4); api.chime(4 + r.times(s)); }
      if (s.got % 30 === 0) api.reward(e.gold ? 4 : 6, 1, x, y);
    } else if (e.type === "near") {
      api.chime(Math.min(12, e.n + 1)); api.buzz(8 + Math.min(10, e.n * 2)); api.say(e.n > 1 ? `Close ×${e.n}` : "Close!", x + 30, y - 46, 5); if (e.n > 1) st.slow(0.45, 110); if (e.n % 3 === 0) api.reward(5, 1, x, y);
    } else if (e.type === "gate") {
      api.tone("power", 1 + e.gift * 0.06); api.buzz(16); api.burst(x, y, GIFT_HUE[e.gift], 1.1); card = 2.4; cardText = GIFTS[e.gift]; cardSub = GIFT_TEXT[e.gift]; api.reward(GIFT_HUE[e.gift], 2, x, y);
    } else if (e.type === "zone") {
      const z = s.zones.filter((q) => q.x <= s.x).pop()!; card = 2.6; cardText = ZONES[z.kind]; cardSub = z.dark ? "and the dark" : `Zone ${e.n + 1}`; api.sound("surge", 0.45); api.save(structuredClone(s));
    } else if (e.type === "blaze") { api.tone("power", 1.2); api.sound("surge", 0.7); api.buzz(20); st.slow(0.3, 260); api.burst(x, y, 4, 1.6); api.say("Blaze!", x + 30, y - 60, 4); api.reward(4, 1, x, y); }
    else if (e.type === "dim") api.tone("whoosh", 0.7);
    else if (e.type === "smash") { const [a, b] = spot(e.x, e.y); api.tone("hit", 0.9 + Math.random() * 0.5); api.tone("boom", 1.6, 0.35); api.buzz(14); st.shake(0.35); api.burst(a, b, hue, 0.7); for (let i = 0; i < 12; i++) chips.push({ x: e.x, y: e.y + (Math.random() - 0.5) * 3, vx: 3 + Math.random() * 7, vy: (Math.random() - 0.6) * 9, a: Math.random() * 6, hue, t: 0 }); }
    else if (e.type === "shell") { api.tone("hit", 0.7); api.buzz(24); st.shake(0.5); st.slow(0.3, 200); api.burst(x, y, 7, 1); api.say("Shell broke", x + 30, y - 50, 7); }
    else if (e.type === "missed") api.tone("bounce", 0.5, 0.5);
    else if (e.type === "hit") lose();
  }
  function lose() {
    over = true; fall = 0; s.held = false; ring = { x: s.x, y: s.y, t: 0 }; const [x, y] = spot(s.x, s.y);
    api.score(Math.floor(s.score)); api.tone("hit", 0.8); api.tone("lose"); api.buzz(30); st.shake(0.6); api.burst(x, y, 4, 0.8); s.v = -4;
    timer = window.setTimeout(() => api.end({ won: false, title: "Out like a light", figures: [["Flown", `${Math.floor(s.x)} m`], ["Best chain", `${s.best}`], ["Zones", `${s.zone}`]], more: { label: "Glow again", act: () => { r.rescue(s); over = false; ready = true; wasX = s.x; wasY = s.y; ring.t = 1; api.save(structuredClone(s)); api.sound("surge", 0.6); st.wake(); } } }), 640);
  }

  // ---- the picture ----------------------------------------------------------------------------

  function draw(c: C, between: number, dt: number) {
    const look = api.look, { calm } = look, light = !!look.scheme.light, v = view(), X = over || ready ? s.x : wasX + (s.x - wasX) * between, Y = over || ready ? s.y : wasY + (s.y - wasY) * between, off = v.home - X, now = performance.now() / 1000;
    if (shelf !== look.scheme.top) { shelf = look.scheme.top; book = {}; album.clear(); }
    album.fit(st);
    let zi = 0; while (zi < s.zones.length - 1 && s.zones[zi + 1].x < X) zi++;
    const z = s.zones[zi], a = paint(z.hue), b = paint(s.zones[Math.max(0, zi - 1)].hue), t = Math.min(1, (X - z.x) / 7);
    for (const k of ["sky", "deep", "rock", "face", "lit", "rim"] as const) blend[k] = t < 1 ? mix(b[k], a[k], t) : a[k];
    const p = blend, x0 = v.left - 0.2, x1 = v.left + v.wide + 0.2, y0 = v.top - 0.2, y1 = v.top + v.tall + 0.2;

    // The cave behind, in two depths.
    const k0 = Math.round(Math.max(0, t) * 10) / 10; pane.sky(`linear-gradient(${mix(b.deep, a.deep, k0)} 12%, ${mix(b.sky, a.sky, k0)} 55%, ${mix(b.deep, a.deep, k0)} 90%)`);
    for (const [pace, gap, tall, seed] of [[0.16, 1.7, 5.6, 1], [0.38, 2.3, 4.2, 50]]) {
      const shift = X * pace, from = Math.floor((x0 + shift) / gap) - 1, to = Math.ceil((x1 + shift) / gap) + 1;
      // Many small plain shapes are far quicker to fill than one big ragged one.
      const bright = `rgba(255,255,255,${(light ? 0.3 : 0.07) * (seed > 1 ? 1.3 : 1)})`, dull = `rgba(255,255,255,${(light ? 0.15 : 0.035) * (seed > 1 ? 1.3 : 1)})`;
      for (let i = from; i <= to; i++) for (const way of [1, -1]) {
        const k = hash(i * 2 + way + seed), x = (i + k * 0.8) * gap - shift, n = tall * (0.45 + 0.55 * hash(i * 5 + way + seed)), b = way > 0 ? H : 0, u = n * 0.15, d = (k - 0.5) * 1.2, e = b - way * (2 + n);
        shape(c, bright, x - u, b, x + d * 0.8 - u, e + way * n * 0.22, x + d, e, x + d * 0.4, b); if (seed > 1) shape(c, dull, x + d, e, x + d * 0.8 + u, e + way * n * 0.27, x + u, b, x + d * 0.4, b);
      }
    }

    const first = Math.floor(x0 - off), end = Math.ceil(x1 - off);
    for (const q of s.vents) if (q.x + off < x1 && q.x + q.w + off > x0) {
      const x = q.x + off; c.drawImage(album.get("vent", 0.1, 2, (d) => { const g = d.createLinearGradient(0, 2, 0, 0); g.addColorStop(0, light ? "rgba(255,255,255,.75)" : "rgba(255,226,170,.34)"); g.addColorStop(1, "rgba(255,226,170,.04)"); d.fillStyle = g; d.fillRect(0, 0, 1, 2); }), x, 0, q.w, H);
      c.fillStyle = light ? "#B87A10" : "#FFE9B8"; for (let i = 0; i < 9; i++) { const k = (hash(i) + (calm ? 0 : now * (0.5 + hash(i + 9) * 0.4))) % 1; c.globalAlpha = 0.65 * (1 - k); const u = 0.05 + hash(i + 5) * 0.05; c.fillRect(x + 0.2 + hash(i + 3) * (q.w - 0.4), H - 1 - k * (H - 2), u, u * 9); } c.globalAlpha = 1;
    }

    // Crystals with a gap between them.
    const hard = light ? 0.12 : 0;
    const spike = (x: number, tip: number, way: number, hue: number) => {
      const q = ramps[hue], e = tip - way * 13, m = tip - way * 1.4, n = 0.75;
      shape(c, mix(q[2], q[1], hard * 3), x - n, e, x - n, m, x - 0.16, tip, x - 0.22, m - way * 0.5, x - 0.22, e);
      shape(c, mix(q[1], q[0], hard), x - 0.22, e, x - 0.22, m - way * 0.5, x - 0.16, tip, x + 0.16, tip, x + 0.34, m - way * 0.35, x + 0.34, e);
      shape(c, mix(q[1], q[0], 0.6 + hard), x + 0.34, e, x + 0.34, m - way * 0.35, x + 0.16, tip, x + n, m, x + n, e);
      c.strokeStyle = light ? q[0] : q[3]; c.globalAlpha = light ? 0.8 : 0.75; c.lineWidth = 0.06; c.beginPath(); c.moveTo(x - n, e); c.lineTo(x - n, m); c.lineTo(x - 0.16, tip); c.lineTo(x + 0.16, tip); c.lineTo(x + n, m); c.lineTo(x + n, e); c.stroke(); c.globalAlpha = 1;
    };
    const tone = (x: number) => { let h = s.zones[0].hue; for (const q of s.zones) if (q.x <= x) h = q.hue; return h; };
    for (const q of s.pillars) if (!q.broken && q.x + off > x0 - 1 && q.x + off < x1 + 1) { const g = r.gapAt(q, X), h = tone(q.x); spike(q.x + off, g - q.half, 1, h); spike(q.x + off, g + q.half, -1, h); }
    for (const q of s.rocks) if (!q.broken && q.kind && q.x + off > x0 - 3 && q.x + off < x1 + 3) {
      const x = r.rockX(q, X) + off, y = r.rockY(q, X), h = (tone(q.x) + (q.kind === 1 ? 4 : 3)) % 7, g = ramps[h];
      if (q.kind === 1) { const u = r.topAt(s, q.x) - 0.5; c.strokeStyle = light ? g[0] : g[2]; c.globalAlpha = 0.7; c.lineWidth = 0.06; c.beginPath(); c.moveTo(q.x + off, u); c.lineTo(x, y - q.b); c.stroke(); c.globalAlpha = light ? 0.5 : 0.35; c.drawImage(warm, x - 2, y - 2, 4, 4); c.globalAlpha = 1; }
      const shiver = q.kind === 2 && !calm && X > q.x - q.wave - 3 && X < q.x - q.wave ? Math.sin(now * 60) * 0.06 : 0;
      gemBody(c, x + shiver, y, q.a, q.b, g, light);
    }

    // The rock itself: one dark mass with a faceted, shining edge.
    for (const up of [true, false]) {
      const list = up ? s.top : s.low, yAt = (i: number) => list[Math.max(0, Math.min(list.length - 1, i - s.from))], way = up ? -1 : 1, back = up ? y0 : y1;
      for (let i = first; i < end; i++) {
        const n = hash(i * 2 + (up ? 0 : 1)), a = yAt(i), b = yAt(i + 1), x = i + off, m = (a + b) / 2;
        shape(c, p.rock, x, back, x, a, x + 1.02, b, x + 1.02, back); shape(c, p.face, x, a, x + 1, b, x + n, m + way * (0.8 + n * 1.5)); if (n < 0.45) shape(c, p.lit, x, a, x + 1, b, x + 0.3 + n * 0.8, m + way * (0.35 + n * 0.8));
      }
      c.strokeStyle = p.rim; c.lineWidth = 0.1; c.lineJoin = "round"; c.beginPath(); for (let i = first; i <= end; i++) c.lineTo(i + off, yAt(i)); c.stroke();
    }
    for (const q of s.rocks) if (!q.broken && !q.kind && q.x + off > x0 - 6 && q.x + off < x1 + 6) isle(c, q.x + off, q.y, q.a, q.b, p);

    for (const g of s.gates) if (g.x + off > x0 - 2 && g.x + off < x1 + 2) {
      const open = g.gift >= 0, gift = open ? g.gift : -1 - g.gift, q = ramps[GIFT_HUE[gift]], x = g.x + off; if (!open) continue;
      const u = Math.max(g.y - 2.6, r.topAt(s, g.x)); c.drawImage(album.get(`gate ${gift}`, 1, 0.1, (d) => { const f = d.createLinearGradient(0, 0, 1, 0); f.addColorStop(0, q[2] + "00"); f.addColorStop(0.5, q[2] + "B0"); f.addColorStop(1, q[2] + "00"); d.fillStyle = f; d.fillRect(0, 0, 1, 1); }), x - 0.5, u, 1, Math.min(g.y + 2.6, r.lowAt(s, g.x)) - u);
      c.fillStyle = q[3]; c.strokeStyle = q[1]; c.lineWidth = 0.12; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + Math.sin((i * Math.PI) / 3) * 1.05, g.y - 0.25 - Math.cos((i * Math.PI) / 3) * 1.05); c.closePath(); c.fill(); c.stroke(); giftIcon(c, gift, x, g.y - 0.25, 0.85);
      album.words(c, GIFTS[gift], x, g.y + 1.42, 0.62);
    }
    for (const m of s.motes) if (m.x + off > x0 - 1 && m.x + off < x1 + 1) { const y = m.y + (calm ? 0 : Math.sin(now * 3 + m.x) * 0.06), u = m.gold ? 1.25 : 1.3; c.drawImage(m.gold ? gold : spark, m.x + off - u / 2, y - u / 2, u, u); }
    const dark = z.dark ? Math.min(1, Math.max(0, (X - z.x) / 6)) : zi && s.zones[zi - 1].dark ? Math.max(0, 1 - (X - z.x) / 6) : 0;
    if (dark && !(s.blaze > 0)) {
      // Edges on whole pixels, or a thin line shows between the pieces.
      const snap = (n: number) => Math.round(n * album.sharp) / album.sharp, u = snap(8.5), x = snap(v.home + 1.6), y = snap(Y); c.globalAlpha = dark * (light ? 0.75 : 1); c.drawImage(night, x - u, y - u, u * 2, u * 2); c.fillStyle = "rgba(4,5,14,.86)";
      c.fillRect(x0, y0, x1 - x0, Math.max(0, y - u - y0)); c.fillRect(x0, y + u, x1 - x0, Math.max(0, y1 - y - u)); if (x - u > x0) c.fillRect(x0, y - u, x - u - x0, u * 2); if (x + u < x1) c.fillRect(x + u, y - u, x1 - x - u, u * 2); c.globalAlpha = 1;
      for (const m of s.motes) if (m.x + off > v.home && m.x + off < x1 + 1) c.drawImage(m.gold ? gold : spark, m.x + off - 0.5, m.y - 0.5, 1, 1);
    }

    for (let i = chips.length - 1; i >= 0; i--) { const k = chips[i]; k.t += dt; k.vy += 22 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.a += dt * 7; if (k.t > 0.9) { chips.splice(i, 1); continue; } const u = 0.36 * (1 - k.t * 0.8), q = ramps[k.hue]; c.save(); c.translate(k.x + off, k.y); c.rotate(k.a); shape(c, q[2], 0, -u, u * 0.5, 0, -u * 0.4, 0); shape(c, q[1], u * 0.5, 0, 0, u, -u * 0.4, 0); c.restore(); }

    if (s.blaze > 0 && !calm) {
      const k = Math.min(1, s.blaze * 2, 1); c.fillStyle = light ? "#E09A18" : "#FFE9A8";
      for (let i = 0; i < 16; i++) { const n = hash(i + 70), span = v.wide + 6, x = x1 + 3 - ((X * (2.2 + n * 1.6) + hash(i + 20) * 60) % span), w = 1 + n * 2.6; c.globalAlpha = k * (0.12 + 0.3 * n); c.fillRect(x, r.topAt(s, X + 3) + 0.4 + ((i + hash(i)) / 16) * (r.lowAt(s, X + 3) - r.topAt(s, X + 3) - 0.8), w, 0.05 + n * 0.05); }
      c.globalAlpha = 1;
      // Rays of light that turn with it.
      c.globalAlpha = k * (light ? 0.8 : 0.5); c.save(); c.translate(v.home, Y); c.rotate(now * 1.3); c.drawImage(rays, -4, -4, 8, 8); c.restore(); c.globalAlpha = 1;
    }
    // Light left behind.
    if (!ready && !over && dt) { if (!trail.length || X - trail[trail.length - 1].x > 0.16) trail.push({ x: X, y: Y }); if (trail.length > 14) trail.shift(); } if (over) trail.length = 0;
    if (!calm) trail.forEach((q, i) => { const k = i / trail.length, u = (s.blaze > 0 ? 1.7 : 0.62) * k; c.globalAlpha = k * (s.blaze > 0 ? 0.6 : 0.3); c.drawImage(warm, q.x + off - u / 2 - 0.3, q.y - u / 2, u, u); }); c.globalAlpha = 1;

    const k = r.size(s) / r.R, halo = (s.blaze > 0 ? 5.4 + Math.sin(now * 16) * 0.3 : 2.7 + pop * 0.5 + (s.light / r.need(s)) * 1.1) * (over ? Math.max(0, 1 - fall * 2) : 1); pop = Math.max(0, pop - dt * 5);
    c.globalAlpha = light ? 0.95 : 0.75; c.drawImage(warm, v.home - halo / 2, Y - halo / 2, halo, halo); c.globalAlpha = 1;
    flap += dt * (ready ? 0 : s.held || s.blaze > 0 ? 30 : 9); tilt += ((over ? fall * 5 : Math.max(-0.5, Math.min(0.6, s.v * 0.09))) - tilt) * Math.min(1, dt * 14);
    if (s.safe > 0 && !s.blaze && !ready && s.x > 20) c.globalAlpha = 0.65 + 0.35 * Math.sin(now * 26);
    moth(c, v.home, Y, k, over ? 0.15 : Math.sin(flap), tilt, light, s.blaze > 0); c.globalAlpha = 1;
    if (s.gifts[r.SHELL] > 0) { const u = 1.02 * k; c.strokeStyle = light ? "#4F7594" : "#EAF7FF"; c.lineWidth = 0.07; for (let j = 0; j < Math.min(3, s.gifts[r.SHELL]); j++) { c.globalAlpha = 0.85 - j * 0.2; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(v.home + Math.sin((i * Math.PI) / 3 + now * (calm ? 0 : 0.7)) * (u + j * 0.16), Y - Math.cos((i * Math.PI) / 3 + now * (calm ? 0 : 0.7)) * (u + j * 0.16)); c.closePath(); c.stroke(); } c.globalAlpha = 1; }
    if (ring.t < 1) { ring.t = Math.min(1, ring.t + dt * 2); c.globalAlpha = 1 - ring.t; c.strokeStyle = "#fff"; c.lineWidth = 0.16; c.beginPath(); c.arc(ring.x + off, ring.y, 0.5 + ring.t * 1.8, 0, 7); c.stroke(); c.globalAlpha = 1; }

    // Score, light gathered, and gifts.
    const cx = v.left + v.wide / 2, hy = v.top + 1.85; shown += (s.score - shown) * Math.min(1, dt * 12); if (Math.abs(shown - s.score) < 1 || ready) shown = s.score;
    album.words(c, `${Math.floor(shown)}`, cx, hy, 1.55); if (r.times(s) > 1) album.words(c, `×${r.times(s)}`, cx + `${Math.floor(shown)}`.length * 0.48 + 0.75, hy - 0.05, 0.8, "#FFE08A");
    const bw = 4.4, by = v.top + v.tall - 0.95, full = s.blaze > 0 ? s.blaze / (r.BLAZE + 0.5 * s.gifts[r.BRIGHT]) : s.light / r.need(s);
    c.fillStyle = "rgba(8,10,20,.55)"; c.beginPath(); c.roundRect(cx - bw / 2, by, bw, 0.42, 0.21); c.fill(); if (full > 0.02) { c.fillStyle = s.blaze > 0 ? "#FFF3C4" : "#FFC94A"; c.beginPath(); c.roundRect(cx - bw / 2 + 0.07, by + 0.07, Math.max(0.28, (bw - 0.14) * Math.min(1, full)), 0.28, 0.14); c.fill(); } drawGemAt(c, cx - bw / 2 - 0.05, by + 0.21);
    let gx = cx + bw / 2 + 0.55; s.gifts.forEach((n, i) => { if (!n || gx > v.left + v.wide - 0.3) return; const q = ramps[GIFT_HUE[i]], fresh = n > last[i]; if (fresh) last[i] = n; c.fillStyle = q[2]; c.beginPath(); c.arc(gx, by + 0.21, 0.36, 0, 7); c.fill(); giftIcon(c, i, gx, by + 0.21, 0.32); gx += 0.8; });
    if (card > 0) { card -= dt; const e = Math.min(1, card * 2, 1); c.globalAlpha = Math.max(0, e); album.words(c, cardText, cx, v.top + 3.5, 0.92); album.words(c, cardSub, cx, v.top + 4.35, 0.56); c.globalAlpha = 1; }
    if (ready && !over) { const y = Y > 8.6 ? H * 0.36 : H * 0.74; album.words(c, s.x > 1 ? "Hold to carry on" : "Hold to fly up", cx, y, 0.8); if (s.x < 1) album.words(c, "Let go to glide down", cx, y + 0.95, 0.58); }
    pane.corners(c);
  }
  const drawGemAt = (c: C, x: number, y: number) => c.drawImage(gold, x - 0.62, y - 0.62, 1.24, 1.24);
  function gemBody(c: C, x: number, y: number, a: number, b: number, g: string[], light: boolean) {
    shape(c, g[2], x - a, y, x, y - b, x - a * 0.25, y - b * 0.1); shape(c, mix(g[1], g[2], 0.45), x, y - b, x + a, y, x - a * 0.25, y - b * 0.1); shape(c, g[1], x - a, y, x - a * 0.25, y - b * 0.1, x, y + b); shape(c, mix(g[0], g[1], 0.45), x + a, y, x, y + b, x - a * 0.25, y - b * 0.1);
    c.strokeStyle = light ? g[0] : g[3]; c.lineWidth = 0.07; c.lineJoin = "round"; c.beginPath(); c.moveTo(x - a, y); c.lineTo(x, y - b); c.lineTo(x + a, y); c.lineTo(x, y + b); c.closePath(); c.stroke();
  }
  function isle(c: C, x: number, y: number, a: number, b: number, p: typeof blend) {
    shape(c, p.rock, x - a, y, x, y - b, x + a, y, x, y + b); shape(c, p.lit, x - a, y, x, y - b, x - a * 0.2, y - b * 0.15); shape(c, p.face, x, y - b, x + a, y, x - a * 0.2, y - b * 0.15); shape(c, p.face, x - a, y, x - a * 0.2, y - b * 0.15, x - a * 0.25, y + b * 0.75);
    c.strokeStyle = p.rim; c.lineWidth = 0.1; c.lineJoin = "round"; c.beginPath(); c.moveTo(x - a, y); c.lineTo(x, y - b); c.lineTo(x + a, y); c.lineTo(x, y + b); c.closePath(); c.stroke();
  }
  function moth(c: C, x: number, y: number, k: number, beat: number, turn: number, light: boolean, hot: boolean) {
    const pose = Math.round(beat * 6), e = album.get(`moth ${pose} ${hot} ${light} ${over}`, 3.2, 3.2, (g) => { g.translate(1.6, 1.6); body(g, pose / 6, light, hot); });
    c.save(); c.translate(x, y); c.rotate(turn); c.drawImage(e, -1.6 * k, -1.6 * k, 3.2 * k, 3.2 * k); c.restore();
  }
  function body(c: C, beat: number, light: boolean, hot: boolean) {
    const wing = (dx: number, size: number, lift: number, near: boolean) => {
      c.save(); c.translate(dx, -0.08); c.rotate(-0.35 + (near ? 0 : 0.18)); c.scale(size, size * lift); const [a, b, e] = near ? (hot ? ["#FFFDF0", "#FFE48A", "#C98A10"] : ["#FFE9B0", "#F2A93C", "#7C3F10"]) : (hot ? ["#FFE9A0", "#FFC94A", "#B87A10"] : ["#E79A4C", "#C4682C", "#5E2C10"]);
      c.fillStyle = b; c.strokeStyle = e; c.lineWidth = 0.055; c.beginPath(); c.moveTo(0.05, 0); c.bezierCurveTo(0.12, -0.7, -0.35, -1.25, -0.95, -1.12); c.bezierCurveTo(-1.02, -0.72, -0.72, -0.2, -0.1, 0.05); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = a; c.beginPath(); c.moveTo(-0.08, -0.18); c.bezierCurveTo(-0.08, -0.62, -0.38, -0.95, -0.72, -0.95); c.bezierCurveTo(-0.72, -0.62, -0.5, -0.3, -0.08, -0.18); c.fill(); c.fillStyle = e; c.beginPath(); c.arc(-0.52, -0.72, 0.11, 0, 7); c.fill();
      c.restore();
    };
    const up = beat * 0.75 + 0.25; wing(0.06, 0.86, up * 0.9 || 0.05, false);
    // A striped, round body with a soft collar.
    c.fillStyle = "#8A4B22"; c.strokeStyle = light ? "#3A1C0C" : "#4A2410"; c.lineWidth = 0.05; c.beginPath(); c.ellipse(-0.22, 0.1, 0.4, 0.21, -0.22, 0, 7); c.fill(); c.stroke(); c.strokeStyle = "#FFD98A"; c.lineWidth = 0.065; for (const q of [-0.42, -0.26]) { c.beginPath(); c.moveTo(q, -0.04 - q * 0.1); c.lineTo(q + 0.04, 0.27 - q * 0.1 - 0.06); c.stroke(); }
    c.fillStyle = "#FFF1D2"; c.beginPath(); for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7, u = i % 2 ? 0.23 : 0.31; c.lineTo(0.08 + Math.cos(a) * u, 0.02 + Math.sin(a) * u); } c.closePath(); c.fill();
    c.fillStyle = "#A9632E"; c.beginPath(); c.arc(0.3, -0.05, 0.24, 0, 7); c.fill(); c.strokeStyle = light ? "#3A1C0C" : "#FFE9B0"; c.lineWidth = 0.05; c.lineCap = "round"; for (const d of [0, 0.14]) { c.beginPath(); c.moveTo(0.36 - d, -0.26); c.quadraticCurveTo(0.44 - d, -0.58, 0.72 - d, -0.64); c.stroke(); c.fillStyle = "#FFE08A"; c.beginPath(); c.arc(0.73 - d, -0.64, 0.06, 0, 7); c.fill(); }
    c.fillStyle = "#fff"; c.beginPath(); c.arc(0.38, -0.07, 0.125, 0, 7); c.fill(); c.fillStyle = "#1B1024"; c.beginPath(); if (over) { c.fillRect(0.28, -0.1, 0.2, 0.05); } else { c.arc(0.42, -0.07, 0.078, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(0.445, -0.1, 0.028, 0, 7); c.fill(); }
    wing(0.1, 1, Math.abs(up) < 0.06 ? 0.06 : up, true);
  }

  // ---- touch ------------------------------------------------------------------------------------

  function hold(on: boolean) {
    if (on && (over || api.paused)) return;
    st.wake(); if (on && ready) { ready = false; wasX = s.x; wasY = s.y; s.safe = Math.max(s.safe, s.x > 1 ? 1.2 : 4); s.v = 0; api.tone("whoosh"); api.save(structuredClone(s)); }
    if (on && !s.held) { api.tone("whoosh", 1.35 + Math.random() * 0.15, 0.55); flap = 1.2; } if (!over) r.press(s, on);
  }
  const down = (e: PointerEvent) => { if (!e.button) { hold(true); try { st.canvas.setPointerCapture(e.pointerId); } catch { /* a made-up pointer in a test */ } } }, lift = () => hold(false);
  const keys = (e: KeyboardEvent) => { if ((e.key === " " || e.key === "ArrowUp") && !(e.target as Element).closest?.("button")) { e.preventDefault(); if (!e.repeat) hold(e.type === "keydown"); } };
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift); addEventListener("keydown", keys); addEventListener("keyup", keys);
  if (s.score) api.score(Math.floor(s.score));

  const up = () => r.steer(s, (x) => r.wayAt(s, x)), thumb = (): [number, number] => [api.width / 2, api.height * 0.8];
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", keys); removeEventListener("keyup", keys); st.destroy(); pane.remove(); }, resize: st.resize, relook: st.wake,
    pilot: () => (!over && (ready ? performance.now() % 400 < 200 : up()) ? thumb() : null),
    demo: (): Gesture | null => (!over && (ready || up()) ? [thumb()] : null),
  };
}
