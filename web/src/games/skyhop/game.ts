// Moon Hare: drawing, touch and sound. The hopping itself is in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, glowCanvas, mix, ramps } from "../../art";
import { Album, type C, disc, frame, hash, shape, tinted } from "./kit";
import * as r from "./rules";

const { W } = r, H = 16, TUNE = [0, 4, 7, 12, 16, 19, 24], GAIN = 1.7;
const NAMES = ["Meadow", "Treetops", "Cloud Sea", "Thunderhead", "Northern Lights", "Among the Stars", "Crystal Belt"];
const SUBS = ["Back on soft ground", "Dry leaves break", "Mind the thistles", "The wind pushes", "Ledges come and go", "You fall more slowly", "Almost at the moon"];
/** Sky from the top of the screen to the bottom, and the gem colour of the ledges. */
const SKIES = [["#4A4C94", "#E79A78"], ["#1C5A58", "#86BF86"], ["#4F86CC", "#C6DDF2"], ["#262D42", "#66748E"], ["#0D1838", "#1F6F70"], ["#090920", "#33205F"], ["#170B2E", "#74356F"]], HUES = [1, 1, 5, 0, 6, 7, 3];
const GIFTS = ["Legs", "Ears", "Bubble", "Sweet", "Comet", "Calm"], GIFT_TEXT = ["You hop higher", "Seeds come to you", "Saves you once", "Seeds are worth more", "Comets come by more often", "The mist is slower"], GIFT_HUE = [1, 5, 6, 4, 2, 3];
const INK = "#2E2850";

function giftIcon(c: C, gift: number, x: number, y: number, u: number) {
  const q = ramps[GIFT_HUE[gift]][0]; c.save(); c.translate(x, y); c.scale(u, u); c.strokeStyle = c.fillStyle = q; c.lineWidth = 0.17; c.lineCap = c.lineJoin = "round"; c.beginPath();
  if (gift === r.LEGS) { c.moveTo(-0.4, 0.05); c.lineTo(0, -0.4); c.lineTo(0.4, 0.05); c.moveTo(-0.4, 0.5); c.lineTo(0, 0.05); c.lineTo(0.4, 0.5); c.stroke(); }
  else if (gift === r.EARS) { for (const k of [-1, 1]) { c.save(); c.rotate(k * 0.32); c.beginPath(); c.ellipse(0, -0.1, 0.17, 0.52, 0, 0, 7); c.stroke(); c.restore(); } }
  else if (gift === r.BUBBLE) { c.arc(0, 0, 0.5, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 0.28, 3.4, 4.5); c.stroke(); }
  else if (gift === r.SWEET) { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, k = i % 2 ? 0.2 : 0.6; c.lineTo(Math.sin(a) * k, -Math.cos(a) * k); } c.fill(); }
  else if (gift === r.COMET) { c.arc(0.2, -0.2, 0.26, 0, 7); c.fill(); for (const k of [-0.22, 0, 0.22]) { c.beginPath(); c.moveTo(-0.08 + k, 0.08 + k); c.lineTo(-0.46 + k * 0.6, 0.46 + k * 0.6); c.stroke(); } }
  else { for (const k of [-0.32, 0, 0.32]) { c.beginPath(); c.moveTo(-0.5, k); c.quadraticCurveTo(-0.25, k - 0.2, 0, k); c.quadraticCurveTo(0.25, k + 0.2, 0.5, k); c.stroke(); } }
  c.restore();
}

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31)), ready = true, over = false, timer = 0;
  /** Where the player wants the hare, and the finger that says so. */
  let to = s.x, grab: { px: number; to: number } | null = null, keys = 0;
  // Pictures only from here: nothing below changes the game.
  let wasX = s.x, wasY = s.y, cam = Math.max(-4, s.top - 7.5), face = 1, squash = 0, fall = 0, card = 0, cardText = "", cardSub = "", told = -1, clock = 0, turn = 0;
  const out: r.Event[] = [], bits: { x: number; y: number; vx: number; vy: number; a: number; hue: number; t: number; size: number }[] = [], trail: { x: number; y: number }[] = [], rings: { x: number; y: number; t: number; hue: number }[] = [];
  const album = new Album(), glow = glowCanvas(128), warm = tinted(glow, "#FFE08A");

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      if (over) { fall += dt; wasX = s.x; wasY = s.y; s.v -= 30 * dt; s.y += s.v * dt; turn += dt * 9; return; }
      if (ready) return;
      if (keys) to = s.x + keys * 1.1; wasX = s.x; wasY = s.y; out.length = 0; r.step(s, to, dt, out); for (const e of out) happen(e);
      // Keeps both numbers small; the sides are joined, so a whole turn makes no difference.
      if (s.x < -W || s.x > 2 * W) { const d = s.x > 0 ? -W : W; s.x += d; wasX += d; to += d; if (grab) grab.to += d; for (const q of trail) q.x += d; }
      if (Math.floor(s.score) !== told && (clock += dt) > 0.15) { told = Math.floor(s.score); api.score(told); clock = 0; }
    },
    draw,
    sleep: () => (ready || (over && fall > 1.2)) && !bits.length && !rings.length && card <= 0 && squash === 0 && Math.abs(cam - aimCam()) < 0.01,
    paused() { if (!over && !ready) { ready = true; grab = null; keys = 0; to = s.x; api.save(structuredClone(s)); } },
  });
  const pane = frame(api, st), aimCam = () => Math.max(-4, s.top - 7.5);
  /** World height to the picture: the bottom of the screen is `cam`. */
  const bottom = () => (api.height - st.top) / st.scale, Y = (y: number) => bottom() - (y - cam), spot = (x: number, y: number) => st.toHost(r.wrap(x), Y(y));

  const dust = (x: number, y: number, n: number, hue: number, power = 1) => { if (bits.length < 90) for (let i = 0; i < n; i++) bits.push({ x, y, vx: (Math.random() - 0.5) * 7 * power, vy: Math.random() * 4 * power, a: Math.random() * 6, hue, t: 0, size: 0.12 + Math.random() * 0.14 }); };
  function happen(e: r.Event) {
    const [x, y] = spot(s.x, s.y + 0.5);
    if (e.type === "hop") {
      squash = 1; dust(e.x, e.y, e.crisp ? 5 : 3, e.crisp ? 4 : 7, 0.8);
      if (e.crisp) { rings.push({ x: e.x, y: e.y, t: 0, hue: 4 }); api.note(TUNE[Math.min(6, e.crisp - 1)], 170, 0.6); api.buzz(6 + Math.min(8, e.crisp)); if (e.crisp === 3 || e.crisp === 5 || (e.crisp > 5 && e.crisp % 5 === 0)) { api.say(`Crisp ×${e.crisp}`, x, y - 50, 4); api.chime(Math.min(12, e.crisp)); } if (e.crisp % 10 === 0) api.reward(4, 1, x, y); } else { api.tone("bounce", 0.85 + Math.random() * 0.1, 0.9); api.buzz(5); }
    } else if (e.type === "spring") { squash = 1.4; api.tone("jump", 1.25); api.buzz(14); dust(e.x, e.y, 10, 4, 1.5); rings.push({ x: e.x, y: e.y, t: 0, hue: 4 }); }
    else if (e.type === "break") { api.tone("hit", 1.5, 0.5); for (let i = 0; i < 7; i++) bits.push({ x: e.x + (Math.random() - 0.5) * e.w, y: e.y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 3, a: Math.random() * 6, hue: 4, t: 0, size: 0.25 }); }
    else if (e.type === "stomp") { squash = 1; const [a, b] = spot(e.x, e.y); api.tone("hit", 1.1); api.chime(Math.min(12, 2 + e.n * 2)); api.buzz(18); st.slow(0.25, 90); st.shake(0.25); api.burst(a, b, 3, 0.8); api.say(e.n > 1 ? `Hop ×${e.n}  +${e.worth}` : `+${e.worth}`, a, b - 40, 3); api.reward(3, 1, a, b); }
    else if (e.type === "seed") { const [a, b] = spot(e.x, e.y); api.note(12 + TUNE[s.eaten % 6], 110, e.big ? 0.6 : 0.36); if (e.big) { api.tone("coin", 1, 0.8); api.burst(a, b, 6, 0.35); } else dust(e.x, e.y, 2, 4, 0.6); if (s.eaten % 25 === 0) api.reward(4, 1, a, b); }
    else if (e.type === "gift") { const [a, b] = spot(e.x, e.y); api.tone("power"); api.buzz(16); api.burst(a, b, GIFT_HUE[e.gift], 1.1); api.reward(GIFT_HUE[e.gift], 2, a, b); show(GIFTS[e.gift], GIFT_TEXT[e.gift]); }
    else if (e.type === "zone") { show(NAMES[e.kind], SUBS[e.kind], 1.1); api.sound("surge", 0.45); api.save(structuredClone(s)); }
    else if (e.type === "ride") { api.tone("power", 1.3); api.tone("boom", 1.8, 0.3); api.buzz(22); st.slow(0.3, 160); st.shake(0.3); api.burst(x, y, 2, 1.4); api.say("Comet!", x, y - 50, 4); api.reward(2, 1, x, y); trail.length = 0; }
    else if (e.type === "rideEnd") { api.tone("jump", 0.9); api.burst(x, y, 4, 0.5); }
    else if (e.type === "bubble") { api.tone("power", 1.5, 0.7); api.say("Bubble", x, y - 50, 6); }
    else if (e.type === "pop") { api.tone("power", 0.8); api.tone("bounce", 1.8); api.buzz(24); st.shake(0.4); st.slow(0.3, 180); api.burst(x, Math.min(y, api.height - 20), 6, 1.2); api.say("Saved!", x, Math.min(y, api.height - 40) - 40, 6); }
    else if (e.type === "lost") lose(e.how);
  }
  let hold = 0, nextCard: [string, string] | null = null;
  function show(a: string, b: string, wait = 0) { if (wait && card > 0.6) { nextCard = [a, b]; hold = wait; } else { cardText = a; cardSub = b; card = 2.1; } }
  function lose(how: string) {
    over = true; fall = 0; grab = null; const [x, y] = spot(s.x, s.y + 0.5); api.score(Math.floor(s.score)); api.tone("lose"); api.buzz(30);
    if (how === "foe" || how === "thorn") { s.v = 9; api.tone("hit", 0.7); st.shake(0.6); api.burst(x, y, how === "foe" ? 3 : 2, 0.9); } else { s.v = Math.min(s.v, -8); api.tone("whoosh", 0.6); api.burst(x, Math.min(y, api.height - 12), 3, 0.6); }
    timer = window.setTimeout(() => api.end({ won: false, title: { foe: "Ouch, a thistle", thorn: "Landed on thorns", mist: "The mist got you", fell: "Missed the ledge" }[how] ?? "Down again", figures: [["Height", `${Math.floor(s.top)} m`], ["Crisp in a row", `${s.best}`], ["Seeds", `${s.eaten}`]], more: { label: "Hop on", act: () => { r.rescue(s); over = false; ready = true; to = wasX = s.x; wasY = s.y; turn = 0; api.save(structuredClone(s)); api.sound("surge", 0.6); st.wake(); } } }), 660);
  }

  // ---- the picture ------------------------------------------------------------------------------

  let shelf = "";
  function draw(c: C, between: number, dt: number) {
    album.fit(st); if (shelf !== api.look.scheme.top) { shelf = api.look.scheme.top; album.clear(); }
    const { calm } = api.look, light = !!api.look.scheme.light, t = performance.now() / 1000, x = ready ? s.x : wasX + (s.x - wasX) * between, y = ready ? s.y : wasY + (s.y - wasY) * between;
    cam += (aimCam() - cam) * Math.min(1, dt * (s.ride > 0 ? 12 : 7)); if (ready) cam += (aimCam() - cam) * 0.2;
    const left = -st.left / st.scale, wide = api.width / st.scale, top = -st.top / st.scale, base = bottom(), tall = base - top, mid = cam + tall * 0.45;
    let zi = 0; while (zi < s.zones.length - 1 && s.zones[zi + 1].y < mid) zi++;
    const z = s.zones[zi], old = s.zones[Math.max(0, zi - 1)], k = Math.round(Math.min(1, (mid - z.y) / 12) * 12) / 12, shade = (a: string) => (light ? mix(a, "#ffffff", 0.16) : mix(a, "#0A0E1E", 0.16));
    const sky = [0, 1].map((i) => shade(mix(SKIES[old.kind][i], SKIES[z.kind][i], k))); pane.sky(`linear-gradient(${sky[0]}, ${sky[1]})`);

    // The moon, always a little nearer.
    const size = 3.4 + Math.min(4.5, s.top / 400); c.globalAlpha = 0.4; c.drawImage(glow, W * 0.74 - size * 1.1, top + 3.9 - size * 1.1, size * 2.2, size * 2.2); c.globalAlpha = z.kind === r.STORM ? 0.45 : 0.95;
    c.drawImage(album.get("moon", 4, 4, (g) => { disc(g, "#F4F0DE", 2, 2, 1.9); for (const [a, b, q] of [[1.35, 1.4, 0.42], [2.5, 1.2, 0.26], [2.7, 2.5, 0.5], [1.5, 2.75, 0.3], [2, 2.02, 0.17]]) { disc(g, "#DCD6C2", a, b, q); disc(g, "#E9E3D0", a + q * 0.12, b + q * 0.12, q * 0.8); } }), W * 0.74 - size / 2, top + 3.9 - size / 2, size, size); c.globalAlpha = 1;
    scenery(c, left, wide, top, base, t, light, sky);

    // Ground at the very start.
    if (cam < 1) { const g = Y(0); for (let i = -6; i < 18; i++) { const n = hash(i), a = left - 1 + i * 1.4; if (a > left + wide + 1) break; shape(c, "#1F6B4C", a, g + 0.1, a + 1.45, g + 0.1, a + 1.45, base + 1, a, base + 1); shape(c, "#2E8F62", a, g + 0.05, a + 1.45, g + 0.05, a + 0.7 * n + 0.3, g + 1 + n); shape(c, "#5FCF95", a, g + 0.05, a + 1.45, g + 0.05, a + 1.45, g + 0.22, a, g + 0.22); for (let j = 0; j < 3; j++) { const b = a + (j + n) * 0.42; shape(c, "#5FCF95", b, g + 0.1, b + 0.08, g - 0.3 - hash(i * 3 + j) * 0.25, b + 0.16, g + 0.1); } } }

    const twice = (px: number, half: number, f: (x: number) => void) => { const q = r.wrap(px); f(q); if (q < half) f(q + W); if (q > W - half) f(q - W); };
    for (const l of s.ledges) { if (l.w > W) continue; const ly = r.ledgeY(l, s.t), py = Y(ly); if (py < top - 1 || py > base + 1) continue; twice(r.ledgeX(l, s.t), 1.6, (px) => ledge(c, l, px, py, t, calm)); }
    for (const q of s.seeds) { const py = Y(q.y); if (py < top - 1 || py > base + 1) continue; const u = q.big ? 1.15 : 0.82, bob = calm ? 0 : Math.sin(t * 3 + q.x * 2) * 0.07; twice(q.x, 0.5, (px) => c.drawImage(seedPic(!!q.big), px - u / 2, py - u / 2 + bob, u, u)); }
    for (const q of s.comets) { const py = Y(q.y); if (py > top - 2 && py < base + 2) twice(q.x, 1, (px) => { const n = calm ? 0 : Math.sin(t * 4) * 0.1; c.globalAlpha = 0.8; c.drawImage(warm, px - 1.7, py - 1.7 + n, 3.4, 3.4); c.globalAlpha = 1; c.drawImage(cometPic(), px - 1.2, py - 0.7 + n, 2.4, 2.4); }); }
    for (const f of s.foes) { const py = Y(f.y); if (!f.gone && py > top - 1 && py < base + 1) twice(r.foeX(f, s.t), 0.8, (px) => { c.save(); c.translate(px, py + (calm ? 0 : Math.sin(t * 2.4 + f.at) * 0.06)); c.drawImage(foePic(), -0.95, -0.95, 1.9, 1.9); c.restore(); }); }
    for (const q of s.lamps) if (q.gifts.length && Y(q.y) > top - 2 && Y(q.y) < base + 2) q.gifts.forEach((g, i) => {
      const px = (W * (1 + 2 * i)) / 6, py = Y(q.y), e = ramps[GIFT_HUE[g]]; if (i) { c.fillStyle = "rgba(255,255,255,.35)"; for (let j = 0; j < 6; j++) c.fillRect((W * i) / 3 - 0.03, py - 1.7 + j * 0.6, 0.06, 0.32); }
      c.globalAlpha = 0.7; c.drawImage(warm, px - 1.7, py - 1.7, 3.4, 3.4); c.globalAlpha = 1;
      c.drawImage(album.get(`lamp ${g}`, 2.2, 2.6, (d) => { d.strokeStyle = e[0]; d.lineWidth = 0.1; d.lineJoin = "round"; d.beginPath(); d.arc(1.1, 0.42, 0.2, 2.9, 6.5); d.stroke(); shape(d, e[1], 0.62, 0.5, 1.58, 0.5, 1.75, 0.75, 0.45, 0.75); d.fillStyle = e[3]; d.beginPath(); d.moveTo(0.45, 0.75); d.lineTo(1.75, 0.75); d.lineTo(1.95, 1.35); d.lineTo(1.75, 1.95); d.lineTo(0.45, 1.95); d.lineTo(0.25, 1.35); d.closePath(); d.fill(); d.stroke(); shape(d, e[1], 0.45, 1.95, 1.75, 1.95, 1.5, 2.2, 0.7, 2.2); giftIcon(d, g, 1.1, 1.35, 0.78); }), px - 1.1, py - 1.35, 2.2, 2.6); album.words(c, GIFTS[g], px, py + 1.5, 0.6);
    });

    for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.t += dt * 2.6; if (q.t >= 1) { rings.splice(i, 1); continue; } c.globalAlpha = 1 - q.t; c.strokeStyle = ramps[q.hue][2]; c.lineWidth = 0.09; twice(q.x, 1.5, (px) => { c.beginPath(); c.ellipse(px, Y(q.y), 0.4 + q.t * 1.3, 0.12 + q.t * 0.35, 0, 0, 7); c.stroke(); }); } c.globalAlpha = 1;
    for (let i = bits.length - 1; i >= 0; i--) { const q = bits[i]; q.t += dt * 1.7; if (q.t >= 1) { bits.splice(i, 1); continue; } q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const u = q.size * (1 - q.t * 0.7), a = q.a + q.t * 5; album.chip(c, ramps[q.hue][2], r.wrap(q.x), Y(q.y), u, a); }

    // The hare, shown on both sides while it crosses the edge.
    if (!ready && !over && dt) { if (!trail.length || Math.abs(y - trail[trail.length - 1].y) > 0.3) trail.push({ x, y }); if (trail.length > (s.ride > 0 ? 16 : 9)) trail.shift(); }
    if (!calm && !over && (s.ride > 0 || s.crisp > 2)) { trail.forEach((q, i) => { const n = i / trail.length, u = (s.ride > 0 ? 2.1 : 1) * n; c.globalAlpha = n * (s.ride > 0 ? 0.7 : 0.45); twice(q.x, 0.7, (px) => c.drawImage(warm, px - u / 2, Y(q.y + 0.4) - u / 2, u, u)); }); c.globalAlpha = 1; }
    if (Math.abs(s.vx) > 1.2) face = Math.sign(s.vx); squash = Math.max(0, squash - dt * 7);
    const pose = s.ride > 0 ? 2 : over ? 0 : ready ? 1 : s.v > 3 ? 2 : s.v > -4 ? 1 : 0, sy = 1 + (over || ready ? 0 : Math.max(-0.06, Math.min(0.14, s.v * 0.009))) - squash * 0.22, lean = over ? turn : Math.max(-0.35, Math.min(0.35, s.vx * 0.03));
    twice(x, 0.9, (px) => {
      const py = Y(y); if (s.ride > 0) { c.globalAlpha = 0.9; c.drawImage(warm, px - 2, py - 2.3, 4, 4); c.globalAlpha = 1; c.drawImage(cometPic(), px - 1.35, py - 1.15, 2.7, 2.7); }
      c.save(); c.translate(px, py - (over ? 0.55 : 0)); c.rotate(lean); c.scale(face * (2 - sy), sy); if (s.safe > 0 && !ready && !calm) c.globalAlpha = 0.7 + 0.3 * Math.sin(t * 24); c.drawImage(album.get(`hare ${pose} ${over}`, 3, 3, (g) => { g.translate(1.5, 2.3); hare(g, pose, over); }), -1.5, over ? -1.75 : -2.3, 3, 3); c.restore();
      if (s.gifts[r.BUBBLE] > 0 && !over) c.drawImage(album.get("bubble", 2.8, 2.8, (g) => { disc(g, "rgba(190,240,255,.16)", 1.4, 1.4, 1.3); g.strokeStyle = "rgba(220,250,255,.85)"; g.lineWidth = 0.07; g.beginPath(); g.arc(1.4, 1.4, 1.28, 0, 7); g.stroke(); g.lineWidth = 0.13; g.lineCap = "round"; g.beginPath(); g.arc(1.4, 1.4, 1.05, 3.5, 4.3); g.stroke(); }), px - 1.2, py - 1.85, 2.4, 2.4);
    });

    mist(c, left, wide, base, t, calm);
    if (wide > W + 0.1) { const e = light ? "rgba(60,70,90,.35)" : "rgba(5,7,16,.5)"; c.fillStyle = e; c.fillRect(left - 1, top - 1, -left + 1, tall + 2); c.fillRect(W, top - 1, left + wide - W + 1, tall + 2); }

    const cx = W / 2; album.words(c, `${Math.floor(s.score)}`, cx, top + 1.85, 1.5);
    let n = 0; const held = s.gifts.reduce((a, b) => a + (b ? 1 : 0), 0); s.gifts.forEach((q, i) => { if (!q) return; const px = cx + (n++ - (held - 1) / 2) * 1.05, py = base - 0.62; c.drawImage(album.get(`held ${i}`, 0.9, 0.9, (g) => { disc(g, ramps[GIFT_HUE[i]][2], 0.45, 0.45, 0.43); giftIcon(g, i, 0.45, 0.45, 0.4); }), px - 0.45, py - 0.45, 0.9, 0.9); if (q > 1) album.words(c, `${q}`, px + 0.4, py + 0.45, 0.42); });
    if (hold > 0 && (hold -= dt) <= 0 && nextCard) { [cardText, cardSub] = nextCard; nextCard = null; card = 2.1; }
    if (card > 0) { card -= dt; c.globalAlpha = Math.max(0, Math.min(1, card * 2.5)); album.words(c, cardText, cx, top + 3.5, 0.95); album.words(c, cardSub, cx, top + 4.35, 0.56); c.globalAlpha = 1; }
    if (ready && !over) { album.words(c, "Slide your thumb to steer", cx, base - 2.6, 0.64); album.words(c, s.top > 1 ? "Touch to carry on" : "Touch to start", cx, base - 1.75, 0.52); }
    pane.corners(c);
  }

  /** What floats past behind, by zone. Further things move less. */
  function scenery(c: C, left: number, wide: number, top: number, base: number, t: number, light: boolean, sky: string[]) {
    const kind = (y: number) => { let k = s.zones[0].kind; for (const z of s.zones) if (z.y <= y) k = z.kind; return k; };
    for (const [pace, gap, seed] of [[0.18, 2.6, 0], [0.42, 3.4, 100]]) {
      const from = Math.floor((cam * pace) / gap) - 2, to = Math.ceil((cam * pace + (base - top)) / gap) + 2;
      for (let i = from; i <= to; i++) {
        const h = i * gap, py = base - (h - cam * pace), k = kind(cam + (h - cam * pace)), n = hash(i + seed), m = hash(i * 3 + seed + 7), px = left + n * wide, near = seed > 0;
        if (k === r.STARS || k === r.AURORA || k === r.BELT || (k === r.MEADOW && py < top + 6)) { c.fillStyle = "#FFFFFF"; for (let j = 0; j < 4; j++) { const a = hash(i * 11 + j + seed), b = hash(i * 17 + j + seed), u = 0.04 + a * 0.06; c.globalAlpha = 0.35 + 0.5 * b; c.fillRect(left + a * wide, py + b * gap, u, u); } c.globalAlpha = 1; }
        if (k === r.CLOUDS || k === r.STORM || (k === r.MEADOW && i % 2 && h > 3)) { const u = (near ? 5 : 3.6) * (0.7 + m * 0.6); c.globalAlpha = k === r.STORM ? 0.5 : k === r.MEADOW ? 0.28 : near ? 0.6 : 0.4; c.drawImage(album.get(`cloud ${k === r.STORM}`, 5, 2.4, (g) => { const d = k === r.STORM ? "#39435A" : "#FFFFFF", e = k === r.STORM ? "#4B5670" : "#EAF3FC"; for (const [a, b, q] of [[1.2, 1.5, 0.75], [2.3, 1.1, 1], [3.5, 1.45, 0.8]]) disc(g, d, a, b, q); g.fillStyle = e; g.beginPath(); g.roundRect(0.45, 1.5, 4.1, 0.78, 0.39); g.fill(); }), px - u / 2, py, u, u * 0.48); c.globalAlpha = 1; }
        if (k === r.TREES) {
          const u = near ? 0.8 : 0.45, g = mix(sky[0], light ? "#2F7358" : "#0A2E2C", near ? 0.45 : 0.28), w = near ? 4.4 : 3, side = n < 0.5 ? -1 : 1, q = [0.1, 0.5, 0.88][Math.floor(m * 3)] + (near ? 0.06 : -0.06); c.fillStyle = g; for (const q of [0.1, 0.5, 0.88]) c.fillRect(left + (q + (near ? 0.06 : -0.06)) * wide - u / 2, py - 0.02, u, gap + 0.04);
          c.save(); c.translate(left + q * wide, py); c.scale(side, 1); c.drawImage(album.get(`bough ${g}`, 4, 2, (d) => { d.strokeStyle = g; d.lineWidth = 0.2; d.lineCap = "round"; d.beginPath(); d.moveTo(0, 1.7); d.quadraticCurveTo(1.6, 1.5, 3.2, 0.7); d.stroke(); for (let j = 0; j < 9; j++) { const e = 0.7 + j * 0.32, v = 1.62 - e * e * 0.085; disc(d, g, e, v + (j % 2 ? 0.28 : -0.3), 0.36, 0.17, j % 2 ? 0.9 : -0.9); } }), 0, -w * 0.4, w, w / 2); c.restore();
        }
        if (k === r.AURORA && !near) { const a = left + wide * (0.1 + n * 0.7), w = 1.2 + m * 1.6, sway = api.look.calm ? 0 : Math.sin(t * 0.5 + i) * 0.5; c.globalAlpha = 0.16; shape(c, ramps[i % 2 ? 1 : 6][2], a, py - 5, a + w, py - 4.4, a + w * 1.3 + sway, py + 1.5, a + 0.3 + sway, py + 1); c.globalAlpha = 0.1; shape(c, ramps[3][2], a + w, py - 4.4, a + w * 1.8, py - 5, a + w * 2 + sway, py + 0.6, a + w * 1.3 + sway, py + 1.5); c.globalAlpha = 1; }
        if (k === r.BELT) { const u = (near ? 1.6 : 0.9) * (0.6 + m), g = [3, 5, 6, 0][Math.floor(n * 4)]; c.globalAlpha = near ? 0.5 : 0.35; c.save(); c.translate(px, py); c.rotate(m * 6); c.drawImage(album.get(`far ${g}`, 2, 2, (d) => drawGem(d, g, 1, 1, 0.95)), -u / 2, -u / 2, u, u); c.restore(); c.globalAlpha = 1; }
      }
    }
    const push = r.wind(s); if (Math.abs(push) > 0.4 && kind(s.y) === r.STORM) { c.fillStyle = "#DCE8FA"; for (let i = 0; i < 14; i++) { const n = hash(i + 30), w = 0.8 + Math.abs(push) * 0.35 * n, x = left - 2 + ((hash(i) * 20 + (api.look.calm ? 0 : t * push * (1.6 + n)) + 1e4 * (wide + 4)) % (wide + 4)); c.globalAlpha = Math.min(0.5, Math.abs(push) * 0.1); c.fillRect(x, top + ((i + n) / 14) * (base - top), w, 0.05); } c.globalAlpha = 1; }
  }

  function ledge(c: C, l: r.Ledge, x: number, y: number, t: number, calm: boolean) {
    const z = r.zoneAt(s, l.y), hue = l.kind === r.THORN ? 2 : l.kind === r.BRITTLE ? 4 : l.kind === r.SLIDE ? (z === r.STORM ? 6 : 0) : HUES[z], w = Math.round(l.w * 8) / 8, dip = Math.max(0, 1 - (s.t - l.hit) * 4) * (l.hit ? 0.2 : 0), seen = r.shown(l, s.t);
    if (l.kind === r.BLINK && seen < 1) { c.globalAlpha = 0.4; c.strokeStyle = ramps[hue][3]; c.lineWidth = 0.05; c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x + w / 2, y); c.lineTo(x, y + 0.6); c.closePath(); c.stroke(); } if (seen <= 0) { c.globalAlpha = 1; return; }
    c.globalAlpha = seen * Math.max(0, 1 - l.gone);
    c.drawImage(album.get(`ledge ${w} ${hue} ${l.kind}`, w + 0.6, 1.7, (g) => {
      const q = ramps[hue], a = 0.3, b = w + 0.3, n = Math.max(3, Math.round(w / 0.55)); g.translate(0, 0.6);
      // A slab with a bright top and broken crystal hanging below.
      for (let i = 0; i < n; i++) { const p = a + (w * i) / n, e = a + (w * (i + 1)) / n, m = 1 - Math.abs((i + 0.5) / n - 0.5) * 1.7, d = 0.3 + m * 0.5 + hash(i + w * 8) * 0.16, j = p + (e - p) * (0.3 + hash(i * 5) * 0.4); shape(g, mix(q[1], q[2], 0.25 * hash(i * 7)), p, 0.1, e, 0.1, j, d); shape(g, mix(q[0], q[1], 0.45), j, 0.1, e, 0.1, j, d); }
      shape(g, q[1], a - 0.05, 0.02, b + 0.05, 0.02, b - 0.08, 0.26, a + 0.08, 0.26); shape(g, q[2], a, -0.02, b, -0.02, b + 0.05, 0.1, a - 0.05, 0.1); shape(g, q[3], a + 0.12, -0.02, a + w * 0.45, -0.02, a + w * 0.4, 0.05, a + 0.1, 0.05);
      g.strokeStyle = q[0]; g.lineWidth = 0.06; g.lineJoin = g.lineCap = "round";
      if (l.kind === r.BRITTLE) { g.beginPath(); g.moveTo(a + w * 0.3, 0); g.lineTo(a + w * 0.38, 0.16); g.lineTo(a + w * 0.33, 0.34); g.moveTo(a + w * 0.62, 0); g.lineTo(a + w * 0.56, 0.14); g.lineTo(a + w * 0.66, 0.3); g.lineTo(a + w * 0.6, 0.45); g.stroke(); }
      if (l.kind === r.SLIDE || l.kind === r.RISE) { g.strokeStyle = q[3]; g.lineWidth = 0.07; for (const d of [-1, 1]) { g.beginPath(); if (l.kind === r.SLIDE) { g.moveTo(a + w / 2 + d * 0.28, 0.06); g.lineTo(a + w / 2 + d * 0.42, 0.18); g.lineTo(a + w / 2 + d * 0.28, 0.3); } else { g.moveTo(a + w / 2 - 0.14, 0.26 + d * 0.1 - d * 0.0); g.lineTo(a + w / 2, 0.26 + d * 0.24); g.lineTo(a + w / 2 + 0.14, 0.26 + d * 0.1); } g.stroke(); } }
      if (l.kind === r.THORN) for (let i = 0; i < Math.round(w / 0.34); i++) { const p = a + 0.06 + i * 0.34; shape(g, q[2], p, 0.02, p + 0.15, -0.52, p + 0.16, 0.02); shape(g, q[1], p + 0.16, 0.02, p + 0.15, -0.52, p + 0.32, 0.02); }
    }), x - w / 2 - 0.3, y - 0.6 + dip + l.gone * 1.6, w + 0.6, 1.7);
    if (l.spring) { const u = 1 + (dip ? Math.sin((s.t - l.hit) * 40) * dip * 1.6 : 0); c.save(); c.translate(x, y + dip); c.scale(2 - u, u); c.drawImage(album.get("spring", 1.3, 1, (g) => { g.fillStyle = "#FFF3DA"; g.strokeStyle = "#8A4A06"; g.lineWidth = 0.05; g.beginPath(); g.roundRect(0.47, 0.45, 0.36, 0.5, 0.1); g.fill(); g.stroke(); g.fillStyle = "#E8573F"; g.beginPath(); g.moveTo(0.08, 0.56); g.quadraticCurveTo(0.12, 0.06, 0.65, 0.06); g.quadraticCurveTo(1.18, 0.06, 1.22, 0.56); g.quadraticCurveTo(0.65, 0.7, 0.08, 0.56); g.fill(); g.strokeStyle = "#7C1F14"; g.stroke(); for (const [a, b, q] of [[0.4, 0.32, 0.09], [0.72, 0.24, 0.11], [0.98, 0.42, 0.07]]) disc(g, "#FFF3DA", a, b, q); }), -0.65, -0.92, 1.3, 1); c.restore(); }
    c.globalAlpha = 1; void t; void calm;
  }
  const seedPic = (big: boolean) => album.get(`seed ${big}`, 1.2, 1.2, (g) => { g.globalAlpha = 0.6; g.drawImage(warm, 0, 0, 1.2, 1.2); g.globalAlpha = 1; if (big) return drawGem(g, 6, 0.6, 0.6, 0.42); g.fillStyle = "#FFD65A"; g.strokeStyle = "#8A4A06"; g.lineWidth = 0.05; g.lineJoin = "round"; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, k = i % 2 ? 0.17 : 0.36; g.lineTo(0.6 + Math.sin(a) * k, 0.6 - Math.cos(a) * k); } g.closePath(); g.fill(); g.stroke(); shape(g, "#FFF6CE", 0.6, 0.28, 0.69, 0.48, 0.6, 0.6, 0.51, 0.48); });
  const cometPic = () => album.get("comet", 2.4, 2.4, (g) => { shape(g, "rgba(255,170,90,.55)", 0.62, 0.8, 1.78, 0.8, 1.5, 1.7, 1.2, 2.35, 0.9, 1.7); shape(g, "rgba(255,226,150,.8)", 0.8, 0.8, 1.6, 0.8, 1.36, 1.5, 1.2, 1.95, 1.04, 1.5); drawGem(g, 4, 1.2, 0.72, 0.6); });
  const foePic = () => album.get("foe", 1.9, 1.9, (g) => { g.translate(0.95, 0.95); for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7, u = i % 2 ? 0.78 : 0.9; shape(g, i % 2 ? "#5B2E9A" : "#7A44C4", Math.cos(a - 0.2) * 0.5, Math.sin(a - 0.2) * 0.5, Math.cos(a) * u, Math.sin(a) * u, Math.cos(a + 0.2) * 0.5, Math.sin(a + 0.2) * 0.5); } disc(g, "#8A4FD6", 0, 0, 0.58); disc(g, "#B07CF0", -0.14, -0.18, 0.34, 0.26, -0.5); for (const d of [-1, 1]) { disc(g, "#fff", d * 0.22, -0.02, 0.17); disc(g, "#1B1024", d * 0.19, 0.03, 0.085); g.strokeStyle = "#2B1050"; g.lineWidth = 0.08; g.lineCap = "round"; g.beginPath(); g.moveTo(d * 0.4, -0.28); g.lineTo(d * 0.1, -0.16); g.stroke(); } g.beginPath(); g.arc(0, 0.36, 0.14, 3.5, 5.9); g.stroke(); });
  /** Faces right, feet at the origin. pose 0 falls with ears up, 1 floats, 2 leaps with ears back. */
  function hare(g: C, pose: number, hurt: boolean) {
    const fur = "#F3F1FB", dim = "#CFCBE8", pink = "#F2A0BC", ear = [-0.12, -0.75, -1.35][pose]; g.strokeStyle = INK; g.lineWidth = 0.055; g.lineJoin = g.lineCap = "round";
    const blob = (x: number, y: number, a: number, b: number, turn: number, f: string) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); g.stroke(); };
    const earAt = (x: number, y: number, turn: number, f: string) => { g.save(); g.translate(x, y); g.rotate(turn); blob(0, -0.48, 0.135, 0.5, 0, f); g.fillStyle = pink; g.beginPath(); g.ellipse(0.02, -0.48, 0.06, 0.36, 0, 0, 7); g.fill(); g.restore(); };
    earAt(0.12, -1.02, ear - 0.22, dim);
    if (pose === 2) { blob(-0.36, -0.14, 0.15, 0.34, 0.75, dim); blob(-0.2, -0.1, 0.16, 0.36, 0.5, fur); } else blob(-0.16, -0.12, 0.3, 0.13, pose ? 0.1 : -0.15, dim);
    blob(-0.46, -0.48, 0.16, 0.16, 0, "#FFFFFF"); blob(-0.05, -0.46, 0.42, 0.35, -0.35, fur); g.fillStyle = "#FFFFFF"; g.beginPath(); g.ellipse(0.08, -0.36, 0.2, 0.2, -0.3, 0, 7); g.fill();
    if (pose < 2) blob(0.02, -0.1, 0.32, 0.13, pose ? 0.05 : -0.2, fur); blob(0.3, -0.36 - pose * 0.06, 0.19, 0.095, pose === 2 ? -0.7 : 0.35, fur);
    earAt(0.24, -1.08, ear, fur); blob(0.3, -0.88, 0.31, 0.28, 0.1, fur);
    if (hurt) { for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0.35, -0.94 - d * 0.07); g.lineTo(0.49, -0.94 + d * 0.07); g.stroke(); } } else { disc(g, INK, 0.41, -0.92, 0.078, 0.095); disc(g, "#fff", 0.435, -0.955, 0.03); }
    disc(g, pink, 0.6, -0.85, 0.05, 0.04); disc(g, "rgba(242,160,188,.6)", 0.33, -0.76, 0.08, 0.05);
    // A short scarf.
    g.strokeStyle = "#D02C4B"; g.lineWidth = 0.12; g.beginPath(); g.moveTo(0.04, -0.7); g.quadraticCurveTo(0.22, -0.58, 0.44, -0.62); g.stroke(); g.beginPath(); g.moveTo(0.05, -0.69); g.lineTo(-0.2, pose === 0 ? -0.92 : pose === 1 ? -0.72 : -0.5); g.stroke();
  }
  function mist(c: C, left: number, wide: number, base: number, t: number, calm: boolean) {
    const y = Y(s.mist); if (y > base + 1.2) return; const e = album.get("mist", 2.6, 1.7, (g) => { disc(g, "rgba(214,190,255,.55)", 1.3, 1, 1.2, 0.72); disc(g, "rgba(238,226,255,.6)", 1.1, 0.84, 0.75, 0.4); });
    for (let k = 0; k < 2; k++) for (let i = -1; i * 1.7 < wide + 3; i++) { const d = calm ? 0 : Math.sin(t * (0.8 + k * 0.3) + i * 1.3) * 0.22; c.drawImage(e, left + i * 1.7 + k * 0.85 - 1 + d, y - 0.85 + k * 0.35 + d * 0.5, 2.6, 1.7); } c.fillStyle = "rgba(178,150,232,.82)"; c.fillRect(left - 1, y + 0.5, wide + 2, Math.max(0, base + 1 - y));
  }

  // ---- touch --------------------------------------------------------------------------------------

  const inner = (e: PointerEvent) => st.toWorld(e)[0];
  function begin() { if (ready && !over && !api.paused) { ready = false; s.v = Math.max(s.v, s.y - r.floor(s) < 5 || s.top < 1 ? r.jump(s) : s.v); wasX = s.x; wasY = s.y; s.safe = Math.max(s.safe, 1); api.tone("jump"); api.save(structuredClone(s)); } st.wake(); }
  const down = (e: PointerEvent) => { if (e.button || over || api.paused) return; begin(); to = s.x; grab = { px: inner(e), to }; try { st.canvas.setPointerCapture(e.pointerId); } catch { /* a made-up pointer in a test */ } };
  // Never lets the wish run further ahead than the hare can make up at once, so turning round is always immediate.
  const move = (e: PointerEvent) => { if (!grab || over) return; const x = inner(e); to = grab.to + (x - grab.px) * GAIN; const far = to - s.x; if (Math.abs(far) > 4.5) { to = s.x + Math.sign(far) * 4.5; grab = { px: x, to }; } };
  const up = () => { grab = null; };
  const key = (e: KeyboardEvent) => { const d = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[e.key]; if ((e.target as Element).closest?.("button")) return; if (d) { e.preventDefault(); if (over || api.paused) return; if (e.type === "keydown") { if (!e.repeat) begin(); keys = d; } else if (keys === d) { keys = 0; to = s.x; } } else if (e.key === " " && e.type === "keydown" && !e.repeat) { e.preventDefault(); begin(); } };
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointermove", move); st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up); addEventListener("keydown", key); addEventListener("keyup", key);
  if (s.score) api.score(Math.floor(s.score));

  const wish = () => r.guide(s, r.aim(s)), low = () => api.height * 0.82;
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", key); removeEventListener("keyup", key); st.destroy(); pane.remove(); }, resize: st.resize, relook: st.wake,
    pilot() {
      if (over) return null; if (ready) return performance.now() % 400 < 200 ? [api.width / 2, low()] : null; if (!grab) return [api.width / 2, low()];
      const x = st.left + (grab.px + (wish() - grab.to) / GAIN) * st.scale; return x < 4 || x > api.width - 4 ? null : [x, low()];
    },
    demo(): Gesture | null { if (over) return null; const d = ready ? 0 : ((Math.max(-4, Math.min(4, wish() - s.x))) / GAIN) * st.scale, x = api.width / 2; return Math.abs(d) < 3 ? [[x, low()]] : [[x, low()], [Math.max(4, Math.min(api.width - 4, x + d)), low()]]; },
  };
}
