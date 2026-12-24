// Ridge Run: drawing, touch and sound. The path and the rolling are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, glowCanvas, mix, ramps } from "../../art";
import { Album, type C, disc, frame, hash, shape, tinted } from "./kit";
import * as r from "./rules";

const W = 10.5, H = 17, TUNE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], R = 0.46;
const NAMES = ["Garden Path", "The Spine", "Two Ways", "Leaping Stones", "Prism Lanes", "Narrow Beam", "Rising Stones", "Swift Stones"];
const SUBS = ["Turn late, no harm done", "Turn after turn", "Steps are steeper and richer", "Tap in the air for tricks", "Follow your own colour", "Slow and thin", "The path comes late", "Hold your nerve"];
/** The gem colour of the stones, and the sky from top to bottom. */
const HUES = [1, 0, 3, 6, 7, 4, 5, 2], SKIES = [["#274C6B", "#0F2B36"], ["#2B3A78", "#0E1436"], ["#4A3270", "#170F33"], ["#1F5A70", "#0A2233"], ["#3A4464", "#141A2E"], ["#6B4A3A", "#25141C"], ["#6A3560", "#210F2C"], ["#6B2B3C", "#240C1C"]];
const PALE = [["#BFD9E6", "#7FB0A8"], ["#C3D0F2", "#8497D0"], ["#D9C8F0", "#A18BCB"], ["#C0E4EA", "#7CB7C4"], ["#D8DEEA", "#A0ABC2"], ["#F2DEC4", "#D0A987"], ["#F2D0E2", "#CB93B4"], ["#F2CACB", "#CB8A90"]];
/** The three colours a stone can take, each with its own mark. */
const DYES = [6, 2, 4];
const GIFTS = ["Net", "Broad", "Easy", "Light", "Rich"], GIFT_TEXT = ["Catches one fall", "More room at the edge", "A little slower", "Glide sooner", "Crystals are worth more"], GIFT_HUE = [7, 1, 6, 4, 5];

const iso = (x: number, z: number): [number, number] => [x - z, -(x + z) * 0.5];
function mark(c: C, k: number, x: number, y: number, u: number, colour: string) { c.save(); c.translate(x, y); c.scale(u, u * 0.5); if (k === 1) disc(c, colour, 0, 0, 0.8); else if (k) shape(c, colour, 0, -1.1, 1, 0.7, -1, 0.7); else shape(c, colour, 0, -1, 1, 0, 0, 1, -1, 0); c.restore(); }
function giftIcon(c: C, gift: number, x: number, y: number, u: number) {
  const q = ramps[GIFT_HUE[gift]][0]; c.save(); c.translate(x, y); c.scale(u, u); c.strokeStyle = c.fillStyle = q; c.lineWidth = 0.16; c.lineCap = c.lineJoin = "round"; c.beginPath();
  if (gift === r.NET) { c.moveTo(-0.55, -0.3); c.quadraticCurveTo(0, 0.75, 0.55, -0.3); c.moveTo(-0.28, 0); c.lineTo(0.2, 0.18); c.moveTo(0.28, 0); c.lineTo(-0.2, 0.18); c.stroke(); }
  else if (gift === r.BROAD) { for (const d of [-1, 1]) { c.moveTo(0, 0); c.lineTo(d * 0.56, 0); c.moveTo(d * 0.32, -0.26); c.lineTo(d * 0.58, 0); c.lineTo(d * 0.32, 0.26); } c.stroke(); }
  else if (gift === r.EASY) { c.arc(0, 0.12, 0.5, 3.14, 6.28); c.moveTo(0, 0.12); c.lineTo(-0.28, -0.12); c.stroke(); }
  else if (gift === r.LIGHT) { c.arc(0, 0, 0.22, 0, 7); c.fill(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.moveTo(Math.cos(a) * 0.4, Math.sin(a) * 0.4); c.lineTo(Math.cos(a) * 0.64, Math.sin(a) * 0.64); c.stroke(); } }
  else { for (const [a, b] of [[0, -0.3], [-0.34, 0.28], [0.34, 0.28]]) shape(c, q, a, b - 0.3, a + 0.24, b, a, b + 0.3, a - 0.24, b); }
  c.restore();
}

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31)), ready = true, over = false, timer = 0;
  // Pictures only from here: nothing below changes the game.
  let wasX = s.x, wasZ = s.z, camX = look(), camY = (s.x + s.z) * 0.5, whole = Math.max(4.4, s.air), drop = 0, dropV = 0, told = -1, clock = 0, card = 0, cardText = "", cardSub = "", pulse = 0, spin = 0;
  const out: r.Event[] = [], flashes: { x: number; z: number; t: number; hue: number }[] = [], bits: { x: number; y: number; vx: number; vy: number; a: number; hue: number; t: number; size: number }[] = [], trail: [number, number][] = [];
  const album = new Album(), glow = glowCanvas(128), warm = tinted(glow, "#FFE08A");
  /** Crystals set in the stone, as points on a ball that really rolls. */
  const spots = Array.from({ length: 13 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 13, a = i * 2.4, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q]; });

  /** Looks to where the path is going, but never loses the stone. */
  function look() { let n = 0, sum = 0; for (const q of s.tiles) if (!q.side && q.n > s.far && q.n < s.far + 11) { n++; sum += q.x - q.z; } const me = s.x - s.z, to = n ? me * 0.35 + (sum / n) * 0.65 : me; return Math.max(me - 3.3, Math.min(me + 3.3, to)); }

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      if (over) { drop += dt; dropV += 26 * dt; const v = r.pace(s.far) * 0.55 * dt; wasX = s.x; wasZ = s.z; if (s.dir) s.z += v; else s.x += v; return; }
      if (ready) return;
      wasX = s.x; wasZ = s.z; out.length = 0; r.step(s, dt, out); for (const e of out) happen(e);
      if (Math.floor(s.score) !== told && (clock += dt) > 0.15) { told = Math.floor(s.score); api.score(told); clock = 0; }
    },
    draw,
    sleep: () => (ready || (over && drop > 1.2)) && !bits.length && !flashes.length && card <= 0 && Math.abs(camX - look()) < 0.02,
    paused() { if (!over && !ready) { ready = true; api.save(structuredClone(s)); } },
  });
  const pane = frame(api, st);
  /** Grid to the picture. The stone stays two thirds of the way down. */
  const at = (x: number, z: number): [number, number] => { const [a, b] = iso(x, z); return [W / 2 + a - camX, H * 0.66 + b + camY]; }, spot = (x: number, z: number, up = 0) => { const [a, b] = at(x, z); return st.toHost(a, b - up); };
  const height = () => (s.air > 0 ? 4 * 1.5 * (s.air / whole) * (1 - s.air / whole) : 0), hueNow = () => HUES[r.zoneAt(s)];
  const splash = (x: number, z: number, n: number, hue: number, power = 1) => { const [a, b] = iso(x, z); if (bits.length < 90) for (let i = 0; i < n; i++) bits.push({ x: a, y: b, vx: (Math.random() - 0.5) * 6 * power, vy: -Math.random() * 6 * power, a: Math.random() * 6, hue, t: 0, size: 0.1 + Math.random() * 0.15 }); };
  const show = (a: string, b: string) => { cardText = a; cardSub = b; card = 2.3; };

  function happen(e: r.Event) {
    const [x, y] = spot(s.x, s.z, 0.6);
    if (e.type === "turn") {
      if (e.exact) { flashes.push({ x: Math.round(s.x), z: Math.round(s.z), t: 0, hue: 4 }); splash(s.x, s.z, 4, 4, 0.7); api.note(TUNE[(e.streak - 1) % 11], 150, 0.6); api.buzz(6 + Math.min(8, e.streak)); pulse = 1; if (e.streak % 5 === 0) { api.chime(Math.min(12, 2 + e.streak / 5)); api.say(r.times(s) > 1 && e.streak <= 20 ? `Exact ×${e.streak}` : `${e.streak} in a row`, x, y - 50, 4); if (e.streak % 10 === 0) api.reward(4, 1, x, y); } } else { api.tone("bounce", 0.8, 0.7); api.buzz(4); }
    } else if (e.type === "gem") {
      const [a, b] = spot(e.x, e.z, 0.6), h = e.hue >= 0 ? DYES[e.hue] : e.big ? 7 : 6; api.note(12 + TUNE[s.gems % 8], 110, e.big || e.match ? 0.6 : 0.4); if (e.big) { api.tone("coin"); api.burst(a, b, h, 0.6); api.say(`+${e.worth}`, a, b - 30, h); } else splash(e.x, e.z, e.match ? 7 : 4, h); if (s.gems % 20 === 0) api.reward(h, 1, a, b);
    } else if (e.type === "leap") { whole = s.air; api.tone("jump", 1.1); api.buzz(12); splash(s.x, s.z, 8, 6, 1.2); }
    else if (e.type === "trick") { spin += Math.PI * 2; api.tone("whoosh", 1.2 + e.n * 0.2); api.note(7 + e.n * 5, 120, 0.5); api.say(["Spin", "Double", "Triple", "Wild"][Math.min(3, e.n - 1)], x, y - 40, 6); }
    else if (e.type === "land") { api.tone("land", 1.2); api.buzz(14); splash(s.x, s.z, 8, hueNow()); flashes.push({ x: Math.round(s.x), z: Math.round(s.z), t: 0, hue: 6 }); if (e.tricks) { api.say(`+${e.worth}`, x, y - 40, 4); api.chime(Math.min(12, 2 + e.tricks * 2)); if (e.tricks > 2) api.reward(6, 1, x, y); } }
    else if (e.type === "dye") { api.tone("power", 1.4, 0.6); api.burst(x, y, DYES[e.hue], 0.6); }
    else if (e.type === "gift") { api.tone("power"); api.buzz(16); api.burst(x, y, GIFT_HUE[e.gift], 1.1); api.reward(GIFT_HUE[e.gift], 2, x, y); show(GIFTS[e.gift], GIFT_TEXT[e.gift]); }
    else if (e.type === "zone") { show(NAMES[e.kind], SUBS[e.kind]); api.sound("surge", 0.45); api.save(structuredClone(s)); }
    else if (e.type === "glide") { api.tone("power", 1.2); api.sound("surge", 0.7); api.buzz(20); st.slow(0.3, 220); api.burst(x, y, 4, 1.5); api.say("Glide!", x, y - 60, 4); api.reward(4, 1, x, y); }
    else if (e.type === "glideEnd") { api.tone("whoosh", 0.7); api.say("Steer!", x, y - 50, 6); }
    else if (e.type === "quick") api.tone("whoosh", 1.5, 0.5);
    else if (e.type === "net") { api.tone("bounce", 1.6); api.tone("power", 0.8); api.buzz(24); st.slow(0.3, 220); st.shake(0.4); api.burst(x, y, 7, 1); api.say("Caught!", x, y - 50, 7); wasX = s.x; wasZ = s.z; }
    else if (e.type === "fall") lose();
  }
  function lose() {
    over = true; drop = 0; dropV = -3; api.score(Math.floor(s.score)); api.tone("lose"); api.buzz(30); st.shake(0.4); const [x, y] = spot(s.x, s.z); api.burst(x, y, hueNow(), 0.6);
    timer = window.setTimeout(() => api.end({ won: false, title: "Over the edge", figures: [["Rolled", `${Math.floor(s.far)} m`], ["Exact in a row", `${s.best}`], ["Crystals", `${s.gems}`]], more: { label: "Back on the ridge", act: () => { r.rescue(s); over = false; ready = true; wasX = s.x; wasZ = s.z; drop = 0; api.save(structuredClone(s)); api.sound("surge", 0.6); st.wake(); } } }), 680);
  }

  // ---- the picture --------------------------------------------------------------------------------

  let shelf = "";
  function draw(c: C, between: number, dt: number) {
    album.fit(st); if (shelf !== api.look.scheme.top) { shelf = api.look.scheme.top; album.clear(); }
    const { calm } = api.look, light = !!api.look.scheme.light, t = performance.now() / 1000, x = ready ? s.x : wasX + (s.x - wasX) * between, z = ready ? s.z : wasZ + (s.z - wasZ) * between, up = height();
    const left = -st.left / st.scale, wide = api.width / st.scale, top = -st.top / st.scale, tall = api.height / st.scale, base = top + tall;
    camX += (look() - camX) * Math.min(1, dt * 3.2); if (!over) camY = (x + z) * 0.5;
    let zi = 0; while (zi < s.zones.length - 1 && s.zones[zi + 1].n < s.far + 3) zi++;
    const now = s.zones[zi].kind, old = s.zones[Math.max(0, zi - 1)].kind, k = Math.round(Math.min(1, (s.far + 3 - s.zones[zi].n) / 8) * 10) / 10, sk = light ? PALE : SKIES, sky = [0, 1].map((i) => mix(sk[old][i], sk[now][i], k)); pane.sky(`linear-gradient(${sky[0]}, ${sky[1]})`);
    peaks(c, left, wide, top, base, sky, light);

    // Farthest first. Stones rise as they come near and drop away once rolled over.
    const list = s.tiles.filter((q) => q.n < s.far + (q.zone === r.RISING ? 9.5 : 23)).sort((a, b) => b.x + b.z - a.x - a.z || a.x - b.x), me = over ? s.far - 0.2 : s.far;
    let shown = false; const ball = () => { if (!shown) { shown = true; stone(c, x, z, up, t, dt, calm, light); } };
    for (const q of list) {
      const behind = me - 1.1 - q.n, reach = q.zone === r.RISING ? 9.5 : 23, rise = Math.min(1, (s.far + reach - q.n) / 2.6), e = 1 - (1 - rise) ** 3, sink = behind > 0 ? behind * behind * 0.22 : 0, a = Math.max(0, Math.min(e, 1 - behind / 6)); if (a <= 0.02) continue;
      if (over && q.n <= s.far - 0.4 && drop > 0.1) ball();
      const [px, py] = at(q.x, q.z); if (px < left - 1.5 || px > left + wide + 1.5 || py > base + 2) continue; c.globalAlpha = a; tile(c, q, px, py + sink + (1 - e) * 2.4, t, calm);
      c.globalAlpha = 1;
      if (q.gem) { const big = q.gem === 2, u = big ? 1.15 : 0.86, n = calm ? 0 : Math.sin(t * 4 + q.n) * 0.06, h = q.hue >= 0 ? DYES[q.hue] : big ? 7 : 6; c.globalAlpha = a; c.drawImage(album.get(`gem ${h} ${big}`, 1.3, 1.3, (g) => { g.globalAlpha = 0.5; g.drawImage(big ? warm : glow, 0, 0, 1.3, 1.3); g.globalAlpha = 1; drawGem(g, h, 0.65, 0.65, 0.44); }), px - u * 0.62, py - 0.62 - u * 0.5 + n + (1 - e) * 2.4, u * 1.24, u * 1.24); c.globalAlpha = 1; }
      if (q.dye >= 0) hoop(c, q, px, py); if (q.gift >= 0) sign(c, q, px, py);
    }
    ball();

    for (let i = flashes.length - 1; i >= 0; i--) { const q = flashes[i]; q.t += dt * 2.8; if (q.t >= 1) { flashes.splice(i, 1); continue; } const [px, py] = at(q.x, q.z), u = 1 + q.t * 0.9; c.globalAlpha = 1 - q.t; c.strokeStyle = light ? ramps[q.hue][1] : ramps[q.hue][2]; c.lineWidth = 0.11; c.beginPath(); c.moveTo(px - u, py); c.lineTo(px, py - u / 2); c.lineTo(px + u, py); c.lineTo(px, py + u / 2); c.closePath(); c.stroke(); } c.globalAlpha = 1;
    for (let i = bits.length - 1; i >= 0; i--) { const q = bits[i]; q.t += dt * 1.8; if (q.t >= 1) { bits.splice(i, 1); continue; } q.vy += 18 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const u = q.size * (1 - q.t * 0.6), px = W / 2 + q.x - camX, py = H * 0.66 + q.y + camY - 0.4, a = q.a + q.t * 6, g = ramps[q.hue]; album.chip(c, light ? g[1] : g[2], px, py, u, a); }
    if (s.glide > 0 && !calm) { c.fillStyle = light ? "#B87A10" : "#FFE9A8"; for (let i = 0; i < 14; i++) { const n = hash(i + 4), h = tall + 4, py = top - 2 + ((hash(i) * h + t * (9 + n * 9)) % h), px = left + ((i + n) / 14) * wide; c.globalAlpha = Math.min(1, s.glide * 2) * (0.15 + n * 0.3); c.fillRect(px, py, 0.05, 1 + n * 1.6); } c.globalAlpha = 1; }

    const cx = left + wide / 2, score = `${Math.floor(s.score)}`; album.words(c, score, cx, top + 1.9, 1.6); if (r.times(s) > 1) album.words(c, `×${r.times(s)}`, cx + score.length * 0.5 + 0.85, top + 1.85, 0.85, "#FFE08A");
    const bw = 4.6, by = base - 1, full = s.glide > 0 ? s.glide / r.GLIDE : s.light / r.need(s); c.fillStyle = "rgba(8,10,20,.5)"; c.beginPath(); c.roundRect(cx - bw / 2, by, bw, 0.44, 0.22); c.fill(); if (full > 0.02) { c.fillStyle = s.glide > 0 ? "#FFF3C4" : "#FFC94A"; c.beginPath(); c.roundRect(cx - bw / 2 + 0.07, by + 0.07, Math.max(0.3, (bw - 0.14) * Math.min(1, full)), 0.3, 0.15); c.fill(); }
    c.drawImage(album.get("lamp", 1, 1, (g) => drawGem(g, 4, 0.5, 0.5, 0.46)), cx - bw / 2 - 0.5, by - 0.28, 1, 1);
    let gx = cx + bw / 2 + 0.65; s.gifts.forEach((n, i) => { if (!n || gx > left + wide - 0.3) return; c.drawImage(album.get(`held ${i}`, 0.8, 0.8, (g) => { disc(g, ramps[GIFT_HUE[i]][2], 0.4, 0.4, 0.39); giftIcon(g, i, 0.4, 0.4, 0.36); }), gx - 0.4, by - 0.18, 0.8, 0.8); if (n > 1) album.words(c, `${n}`, gx + 0.34, by + 0.72, 0.4); gx += 0.92; });
    if (card > 0) { card -= dt; c.globalAlpha = Math.max(0, Math.min(1, card * 2.5)); album.words(c, cardText, cx, top + 3.6, 0.98); album.words(c, cardSub, cx, top + 4.5, 0.58); c.globalAlpha = 1; }
    if (ready && !over) { album.words(c, s.far > 1 ? "Tap to carry on" : "Tap to start", cx, base - 3.1, 0.86); if (s.far < 1) album.words(c, "Then tap at every corner", cx, base - 2.15, 0.58); }
    pane.corners(c);
  }

  /** Crystal peaks far below and beyond. */
  function peaks(c: C, left: number, wide: number, top: number, base: number, sky: string[], light: boolean) {
    for (const [pace, gap, tall, seed, tone] of [[0.12, 2.6, 7, 0, 0.1], [0.28, 3.6, 5.2, 60, 0.2]]) {
      const rows = 2.2 * tall * 0.5, shift = camX * pace, y = camY * pace * 1.6, a = mix(sky[0], light ? "#ffffff" : mix(sky[0], "#ffffff", 0.35), light ? tone * 2.4 : tone * 2), b = mix(sky[1], sky[0], light ? 0.75 : 0.25 + tone);
      for (let row = Math.floor((top - y) / rows) - 1; row * rows + y < base + tall; row++) for (let i = Math.floor((left + shift) / gap) - 1; i * gap - shift < left + wide + gap; i++) {
        const n = hash(i * 7 + row * 31 + seed), m = hash(i * 13 + row * 17 + seed), px = (i + m * 0.7) * gap - shift, py = row * rows + y + n * 1.6, h = tall * (0.55 + n * 0.45), u = h * 0.2; if (n < 0.35) continue;
        c.globalAlpha = 0.5; shape(c, a, px, py, px - u, py + h * 0.3, px - u * 0.7, py + h, px + u * 0.1, py + h); shape(c, b, px, py, px + u, py + h * 0.26, px + u * 0.8, py + h, px + u * 0.1, py + h);
      }
      c.globalAlpha = 1;
    }
  }
  function tile(c: C, q: r.Tile, px: number, py: number, t: number, calm: boolean) {
    const hue = q.hue >= 0 ? DYES[q.hue] : q.pad ? 4 : HUES[q.zone], kind = q.pad ? 1 : q.quick ? 2 : q.hue >= 0 ? 3 : q.go === 2 ? 4 : q.n < 45 && q.n > 2 && !q.side && s.zone === 0 && s.tiles.some((o) => !o.side && o.n === q.n - 1 && o.go !== q.go) ? 5 : 0, dir = q.go === 2 ? 0 : q.go, odd = Math.abs(q.x + q.z) % 2;
    c.drawImage(album.get(`tile ${hue} ${kind} ${dir} ${odd} ${q.half} ${q.hue} ${q.side}`, 2.2, 2.5, (g) => {
      const w = q.half * 2 - 0.02, h = w / 2, e = ramps[hue], b = 0.14, tip = q.side ? 0.8 : 1.35, o = odd * 0.12, lift = q.side ? 0.2 : 0; g.translate(1.1, 0.62);
      // Cut like a gem: a table, a bevel and a point below.
      shape(g, mix(e[1], e[0], 0.15 + o), -w, 0, 0, h, 0, h + b, -w, b); shape(g, mix(e[1], e[0], 0.55 + o), w, 0, 0, h, 0, h + b, w, b);
      shape(g, mix(e[1], e[0], 0.3 + o), -w, b, -w * 0.45, b + h * 0.55, -w * 0.25, tip * 0.82); shape(g, mix(e[1], e[0], 0.5 + o), -w * 0.45, b + h * 0.55, 0, h + b, 0, tip, -w * 0.25, tip * 0.82); shape(g, mix(e[1], e[0], 0.85), 0, h + b, w * 0.45, b + h * 0.55, w * 0.25, tip * 0.82, 0, tip); shape(g, mix(e[0], e[1], 0.22), w * 0.45, b + h * 0.55, w, b, w * 0.25, tip * 0.82);
      const face = mix(e[2], e[1], 0.1 + o * 1.6 + lift), i = 0.78; shape(g, mix(e[2], e[3], 0.55), -w, 0, 0, -h, 0, -h * i, -w * i, 0); shape(g, mix(e[2], e[3], 0.25), 0, -h, w, 0, w * i, 0, 0, -h * i); shape(g, mix(e[2], e[1], 0.4), -w, 0, -w * i, 0, 0, h * i, 0, h); shape(g, mix(e[2], e[1], 0.75), 0, h, 0, h * i, w * i, 0, w, 0); shape(g, face, -w * i, 0, 0, -h * i, w * i, 0, 0, h * i); shape(g, mix(face, e[3], 0.4), -w * i, 0, 0, -h * i, w * 0.12, -h * 0.66, -w * 0.5, h * 0.14);
      if (kind === 3) mark(g, q.hue, 0, 0, 0.3, e[0]);
      if (kind === 1 || kind === 2) { const d = dir ? -1 : 1; g.strokeStyle = e[0]; g.lineWidth = 0.1; g.lineCap = g.lineJoin = "round"; for (const n of [-0.22, 0.12]) { const a = d * n, m = -n * 0.5, along: [number, number] = [d * 0.2, -0.1], across: [number, number] = [d * 0.24, 0.12]; g.beginPath(); g.moveTo(a - across[0], m - across[1]); g.lineTo(a + along[0], m + along[1]); g.lineTo(a + across[0], m + across[1]); g.stroke(); } }
      if (kind === 4) disc(g, e[0], 0, 0, 0.3, 0.15);
      // Early on, corners show where to turn.
      if (kind === 5) { const d = dir ? -1 : 1; shape(g, "#FFFFFF", d * 0.46, -0.23, d * -0.02, -0.17, d * 0.34, 0.1); shape(g, "#FFFFFF", d * 0.2, -0.02, d * -0.24, 0.2, d * -0.36, 0.1, d * 0.1, -0.12); }
    }), px - 1.1, py - 0.62, 2.2, 2.5); void t; void calm;
  }
  function stone(c: C, x: number, z: number, up: number, t: number, dt: number, calm: boolean, light: boolean) {
    const [px, gy] = at(x, z), fall = over ? Math.max(0, dropV * drop * 0.5 + drop) : 0, py = gy - up - R * 0.92 + fall, a = over ? Math.max(0, 1 - drop * 1.1) : 1, hue = DYES[s.hue], hot = s.glide > 0;
    if (a <= 0) return; if (!over) { c.globalAlpha = 0.35 * (1 - up * 0.3); disc(c, "#05070F", px, gy + 0.02, R * 0.95 * (1 - up * 0.2), R * 0.48 * (1 - up * 0.2)); c.globalAlpha = 1; }
    if (!ready && !over && dt) { trail.push([x, z]); if (trail.length > 12) trail.shift(); }
    if (!calm && !over && (hot || s.streak > 4)) { trail.forEach(([a, b], i) => { const n = i / trail.length, u = (hot ? 2 : 1.1) * n, [q, w] = at(a, b); c.globalAlpha = n * 0.45; c.drawImage(warm, q - u / 2, w - 0.4 - u / 2, u, u); }); }
    pulse = Math.max(0, pulse - dt * 4); const halo = (hot ? 4 : 1.7 + (s.light / r.need(s)) * 0.9 + pulse * 0.8) * a; c.globalAlpha = hot ? 0.95 : 0.6; c.drawImage(warm, px - halo / 2, py - halo / 2, halo, halo); c.globalAlpha = a;
    // Rolls about the axis across its way; a trick adds a whole turn.
    const go = ready ? 0 : Math.hypot(s.x - wasX, s.z - wasZ) * 120 * dt, extra = spin * Math.min(1, dt * 7), q = Math.min(1.2, go / 0.4 + extra), sn = Math.sin(q), cs = Math.cos(q); spin -= extra;
    if (q) for (const p of spots) { const f = s.dir ? 2 : 0, u = p[1], v = p[f]; p[1] = u * cs - v * sn; p[f] = v * cs + u * sn; }
    c.drawImage(album.get(`stone ${hot} ${light}`, 1.2, 1.2, (g) => { const e = hot ? ["#8A4A06", "#EBA21F", "#FFE08A"] : ["#2A2636", "#565068", "#8C86A0"]; disc(g, e[0], 0.6, 0.6, R + 0.035); disc(g, e[1], 0.6, 0.6, R); shape(g, e[2], 0.3, 0.36, 0.62, 0.18, 0.78, 0.3, 0.46, 0.52, 0.26, 0.6); shape(g, mix(e[1], e[0], 0.5), 0.9, 0.5, 1.02, 0.7, 0.72, 1.02, 0.5, 1.0, 0.74, 0.8); }), px - 0.6, py - 0.6, 1.2, 1.2);
    const e = ramps[hue]; for (const p of spots) { const near = -p[0] * 0.6 + p[1] * 0.53 - p[2] * 0.6; if (near < 0.12) continue; const a = px + (p[0] - p[2]) * 0.707 * R * 0.9, b = py - (p[0] * 0.37 + p[1] * 0.85 + p[2] * 0.37) * R * 0.9, u = 0.145 * Math.min(1, near + 0.25); shape(c, e[0], a, b - u * 1.3, a + u * 1.3, b, a, b + u * 1.3, a - u * 1.3, b); shape(c, e[2], a, b - u, a + u * 0.2, b, a, b + u, a - u, b); shape(c, e[3], a, b - u, a + u, b, a + u * 0.2, b); }
    c.globalAlpha = 1;
    if (s.gifts[r.NET] > 0 && !over) { c.strokeStyle = light ? "#4F7594" : "#EAF7FF"; c.lineWidth = 0.06; for (let i = 0; i < Math.min(3, s.gifts[r.NET]); i++) { c.beginPath(); c.ellipse(px, gy + 0.03, R * 1.35 + i * 0.15, R * 0.7 + i * 0.08, 0, 0, 7); c.stroke(); } }
  }
  function hoop(c: C, q: r.Tile, px: number, py: number) { const h = DYES[q.dye]; c.drawImage(album.get(`hoop ${q.dye}`, 2.4, 2.6, (g) => { g.strokeStyle = ramps[h][0]; g.lineWidth = 0.3; g.beginPath(); g.arc(1.2, 1.2, 0.95, 0, 7); g.stroke(); g.strokeStyle = ramps[h][2]; g.lineWidth = 0.18; g.stroke(); g.globalAlpha = 0.3; disc(g, ramps[h][2], 1.2, 1.2, 0.86); g.globalAlpha = 1; drawGem(g, h, 1.2, 0.28, 0.27); }), px - 1.2, py - 1.95, 2.4, 2.6); }
  function sign(c: C, q: r.Tile, px: number, py: number) {
    const e = ramps[GIFT_HUE[q.gift]]; c.drawImage(album.get(`sign ${q.gift}`, 2.4, 2.9, (g) => { g.globalAlpha = 0.7; g.drawImage(warm, 0, 0, 2.4, 2.4); g.globalAlpha = 1; g.fillStyle = e[3]; g.strokeStyle = e[1]; g.lineWidth = 0.12; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(1.2 + Math.sin((i * Math.PI) / 3) * 0.86, 1.1 - Math.cos((i * Math.PI) / 3) * 0.86); g.closePath(); g.fill(); g.stroke(); giftIcon(g, q.gift, 1.2, 1.1, 0.72); shape(g, e[1], 1.05, 2.1, 1.35, 2.1, 1.2, 2.5); }), px - 1.2, py - 3.1, 2.4, 2.9); album.words(c, GIFTS[q.gift], px, py - 3.05, 0.62);
  }

  // ---- touch ----------------------------------------------------------------------------------------

  function tap() {
    if (over || api.paused) return; st.wake(); if (ready) { ready = false; wasX = s.x; wasZ = s.z; if (s.far > 1) s.safe = Math.max(s.safe, 0.7); api.tone("whoosh"); api.save(structuredClone(s)); return; }
    out.length = 0; r.tap(s, out); wasX = s.x; wasZ = s.z; for (const e of out) happen(e); out.length = 0;
  }
  const down = (e: PointerEvent) => { if (!e.button) tap(); }, key = (e: KeyboardEvent) => { if (e.key === " " && !e.repeat && !(e.target as Element).closest?.("button")) { e.preventDefault(); tap(); } };
  st.canvas.addEventListener("pointerdown", down); addEventListener("keydown", key); if (s.score) api.score(Math.floor(s.score));

  const thumb = (): [number, number] => [api.width / 2, api.height * 0.86], bold = () => s.seed % 2 === 0;
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", key); st.destroy(); pane.remove(); }, resize: st.resize, relook: st.wake,
    pilot: () => (!over && (ready ? performance.now() % 400 < 200 : r.due(s, bold(), r.speed(s) * 0.012)) ? thumb() : null),
    // A touch from outside takes a moment to arrive.
    demo: (): Gesture | null => (!over && (ready || r.due(s, false, r.speed(s) * 0.04)) ? [thumb()] : null),
  };
}
