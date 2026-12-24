// Firefly Hour: drawing, touch and sound. What happens is decided in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, mix, ramps } from "../../art";
import { bot } from "./bot";
import * as k from "./look";
import * as r from "./rules";

const W = 11, H = 13;
const POWER = ["Spark", "Petals", "Embers", "Thunder", "Frost", "Crescent", "Seeds", "Wisps"], CHARMS = ["Haste", "Reach", "Swift", "Might", "Heart", "Echo", "Magnet", "Shell"], FINAL = ["Star Stream", "Great Bloom", "Comet Tail", "Storm Crown", "Deep Winter", "Moon Wheel", "Black Tulip", "Wisp Choir"];
/** What a card does, by the level it brings. */
const SAYS = [
  ["Light darts at the nearest", "One dart more", "Goes through one", "One dart more", "Goes through two"], ["Petals circle you", "One petal more", "A wider circle", "One petal more", "One more, sharper"], ["Your path burns", "Bigger, longer", "Hotter", "Bigger, longer", "Hotter still"], ["Lightning from above", "One bolt more", "Stronger, faster", "One bolt more", "One bolt more"],
  ["A cold ring slows them", "Wider", "Colder", "Wider", "Colder still"], ["Flies out and comes back", "Sharper", "One more", "Bigger", "One more"], ["Lands in a crowd and bursts", "Stronger", "One seed more", "A bigger burst", "One seed more"], ["A friend that hunts", "One wisp more", "One wisp more", "Bites faster", "One wisp more"],
], CHARM_SAYS = ["Every power is faster", "Every power is bigger", "You fly faster", "Every power hits harder", "More life, and it heals", "One more of everything", "Shards fly to you", "Hits hurt less"], FINAL_SAYS = ["One endless stream of stars", "Two rings of blossom", "Your path erupts", "Lightning leaps on and on", "The whole meadow freezes", "Two great moons go round", "Draws them in, then bursts", "A whole choir that bursts"];
const BOSSES = ["Stag King", "Orb Weaver", "Night Queen"], EVENTS = ["They close the ring", "Stampede", "From both sides"], DROPS = ["Berry", "Lodestar", "Flash"];
interface Splint { x: number; y: number; vx: number; vy: number; s: number; a: number; w: number; t: number; life: number; hue: number }

export function start(api: Api): Handle {
  const kept = r.ok(api.saved), s: r.State = kept ? api.saved : r.begin(api.random()); let ready = true, over = false, timer = 0, saved = s.t, shown = -1, shownAt = 0;
  let finger: { id: number; ax: number; ay: number; x: number; y: number } | null = null, clock = 0, flap = 0, flip = 1, hurt = 0, title = "", under = "", titleT = 0, cardT = s.cards.length ? 9 : 0, grow = 0, dawn = s.bosses > 2 && s.t > r.DAWN + 25;
  let splints: Splint[] = [], rings: { x: number; y: number; r: number; t: number; life: number; hue: number; wide: number; fill: boolean }[] = [], bolts: { x: number; y: number; x2: number; y2: number; t: number; chain: boolean }[] = [], gifts: { cards: number[]; t: number } | null = null;
  const keys = new Set<string>(), ev: r.Event[] = [], f = (a: number, b: number) => a + (b - a) * Math.random();
  const toHost = (x: number, y: number) => st.toHost(x - s.x + W / 2, y - s.y + H / 2);
  const splash = (x: number, y: number, hue: number, n: number, v: number) => { if (api.look.calm) n = Math.ceil(n / 3); for (let i = 0; i < n && splints.length < 130; i++) { const a = f(0, 6.28), q = v * f(0.35, 1); splints.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 1, s: f(0.07, 0.17), a: f(0, 6), w: f(-9, 9), t: 0, life: f(0.28, 0.6), hue }); } };
  const ringAt = (x: number, y: number, size: number, hue: number, life = 0.35, wide = 0.1, fill = false) => { if (rings.length < 26) rings.push({ x, y, r: size, t: 0, life, hue, wide, fill }); };
  const call = (a: string, b = "") => { title = a; under = b; titleT = 2.2; }, save = () => { if (!s.dead && s.t > 1) { saved = s.t; api.save(s); } }, tell = () => { if (s.score !== shown) { shown = s.score; shownAt = clock; api.score(shown); } };
  const nameOf = (c: number) => (c >= r.BERRY ? "Berry" : c >= r.FINAL ? FINAL[c - r.FINAL] : c >= r.CHARM ? CHARMS[c - r.CHARM] : POWER[c]);

  function heard(e: r.Event) {
    if (e.type === "kill") {
      const q = e.f, hue = q.k === r.BOSS ? k.HUE[7 + q.n] : k.HUE[q.k]; splash(q.x, q.y, hue, q.k === r.BOSS ? 40 : q.k === r.ELITE ? 22 : s.foes.length > 90 ? 3 : 5, q.k >= r.ELITE ? 8 : 4);
      if (q.k === r.BOSS) { const [x, y] = toHost(q.x, q.y); api.burst(x, y, hue, 2.3); api.tone("boom", 0.7); api.sound("surge", 0.8); api.buzz(30); st.shake(0.6); st.slow(0.25, 450); api.reward(hue, 5 + q.n, x, y); ringAt(q.x, q.y, 5, hue, 0.7, 0.3); } else if (q.k === r.ELITE) { const [x, y] = toHost(q.x, q.y); api.burst(x, y, 4, 1.3); api.tone("boom", 1.3, 0.7); api.reward(4, 2, x, y); api.buzz(14); st.shake(0.25); } else api.tone("hit", 1.1 + Math.random() * 0.5, 0.35);
    } else if (e.type === "hit") { hurt = 1; splash(s.x, s.y, 4, 8, 6); api.tone("boom", 1.5, 0.7); api.buzz(24); st.shake(0.35); }
    else if (e.type === "dead") { const [x, y] = toHost(s.x, s.y); api.burst(x, y, 4, 2); splash(s.x, s.y, 4, 26, 8); st.slow(0.2, 400); lose(); }
    else if (e.type === "shard") api.tone("coin", 0.85 + (s.xp / r.need(s.level)) * 0.75, 0.16);
    else if (e.type === "level") { cardT = 0; finger = null; keys.clear(); api.chime(Math.min(12, 2 + Math.floor(s.level / 3))); api.buzz(12); const [x, y] = toHost(s.x, s.y); if (s.level % 5 === 0) api.reward(4, 1, x, y); save(); }
    else if (e.type === "take") { const [x, y] = toHost(s.x, s.y), hue = e.card >= r.BERRY ? 2 : e.card >= r.CHARM && e.card < r.FINAL ? k.CHARM_TINT[e.card % 10] : k.TINT[e.card % 10]; api.tone("power", e.card >= r.FINAL ? 0.9 : 1.3, 0.8); ringAt(s.x, s.y, 3, hue, 0.5, 0.2); if (e.card >= r.FINAL && e.card < r.BERRY) final(e.card, x, y); else api.burst(x, y, hue, 0.6); save(); }
    else if (e.type === "gift") { gifts = { cards: e.cards, t: 0 }; api.sound("diamond", 0.8); const c = e.cards.find((v) => v >= r.FINAL && v < r.BERRY), [x, y] = toHost(s.x, s.y); if (c !== undefined) final(c, x, y); save(); }
    else if (e.type === "dart") api.tone("shoot", 1.2, 0.1);
    else if (e.type === "bolt") { if (bolts.length < 30) bolts.push({ ...e, t: 0 }); if (!e.chain) api.tone("boom", 2.2, 0.22); }
    else if (e.type === "frost") { ringAt(s.x, s.y, e.r, 0, 0.5, 0.22, true); ringAt(s.x, s.y, e.r * 0.8, 7, 0.4, 0.08); api.tone("whoosh", 1.8, 0.6); }
    else if (e.type === "blast") { const hue = k.TINT[e.k]; ringAt(e.x, e.y, e.r, hue, 0.3, 0.14, e.k !== 7); if (e.k === 6 || e.k === 2) { splash(e.x, e.y, hue, 4, 5); api.tone("boom", 1.8, 0.3); } }
    else if (e.type === "throw") api.tone("whoosh", 1.3, 0.5);
    else if (e.type === "boss") { call(BOSSES[e.n], "Something big is coming"); api.tone("lose", 0.55, 0.9); api.buzz(26); }
    else if (e.type === "elite") { call("A crowned one", "It carries a gift"); api.tone("lose", 1.1, 0.4); }
    else if (e.type === "event") { call(EVENTS[e.k]); api.tone("whoosh", 0.6, 1.2); }
    else if (e.type === "pool") call("Moon pool", "Stay in it for a free level");
    else if (e.type === "poolDone") { const [x, y] = toHost(s.x, s.y); api.burst(x, y, 6, 1.2); api.reward(6, 1, x, y); api.tone("power"); }
    else if (e.type === "drop") { const [x, y] = toHost(s.x, s.y); api.say(DROPS[e.k], x, y - 40, [2, 4, 7][e.k]); api.burst(x, y, [2, 4, 7][e.k], 0.8); api.tone("power", 1.5, 0.7); if (e.k === 2) { ringAt(s.x, s.y, 12, 7, 0.6, 0.6); st.shake(0.4); } }
    else if (e.type === "dawn") { dawn = true; sky(); call("First light", "Now the long dark. Hold on!"); api.sound("surge"); }
    else if (e.type === "fade") { call("Your light is fading", "Every second counts"); api.tone("lose", 0.8, 0.7); }
    else if (e.type === "lock") api.tone("bounce", e.f.k === r.BOSS ? 0.7 : 1.8, 0.5);
  }
  function final(c: number, x: number, y: number) { call(FINAL[c - r.FINAL], FINAL_SAYS[c - r.FINAL]); api.burst(x, y, k.TINT[c - r.FINAL], 2.2); api.reward(k.TINT[c - r.FINAL], 2, x, y); api.chime(12); api.buzz(26); st.shake(0.5); ringAt(s.x, s.y, 7, 4, 0.8, 0.4); }

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      if (ready || over || s.cards.length) return;
      let mx = +(keys.has("ArrowRight") || keys.has("d")) - +(keys.has("ArrowLeft") || keys.has("a")), my = +(keys.has("ArrowDown") || keys.has("s")) - +(keys.has("ArrowUp") || keys.has("w"));
      if (finger) { const dx = finger.x - finger.ax, dy = finger.y - finger.ay, l = Math.hypot(dx, dy); if (l > 5) { const q = Math.min(1, l / 30) / l; mx = dx * q; my = dy * q; } }
      if (Math.abs(mx) > 0.2) flip = mx > 0 ? 1 : -1;
      ev.length = 0; r.step(s, dt, mx, my, ev); for (const e of ev) heard(e);
      if (s.t - saved > 8) save();
    },
    draw,
    sleep: () => (over ? timer === 0 && !splints.length && !rings.length : ready ? api.look.calm : s.cards.length > 0 && cardT > 1 && !splints.length),
    paused() { if (!over) { ready = true; finger = null; keys.clear(); save(); } },
  });
  // The ground is painted once, under the canvas, with the light of the firefly in its middle: it never leaves the middle of the screen.
  const ground = document.createElement("div"); ground.style.cssText = "position:absolute;inset:0;pointer-events:none"; api.host.prepend(ground); st.canvas.style.position = "relative";
  let stageNo = -1; const part = () => (dawn ? 3 : Math.min(2, Math.floor(s.t / 120))), night = () => { const S = api.look.scheme, hue = [0, 3, 6, 5][part()]; return S.light ? mix(S.bottom, ramps[1][2], 0.3) : mix(mix("#0C1B26", S.bottom, 0.4), ramps[hue][0], 0.34); };
  function sky() { const S = api.look.scheme, n = night(), hue = [0, 3, 6, 5][part()]; stageNo = part(); art.forEach((_, key) => { if (key.startsWith("plant")) art.delete(key); }); const lit = S.light ? mix(S.top, ramps[4][3], 0.5) : mix(n, ramps[1][1], 0.36), mid = S.light ? mix(n, ramps[hue][2], 0.12) : mix(n, ramps[1][0], 0.4), px = Math.round(st.scale * 5.2); ground.style.background = `radial-gradient(circle ${px}px at 50% 50%, ${lit}, ${mix(lit, mid, 0.55)} 45%, ${mid}), ${mid}`; ground.style.backgroundColor = mid; }

  // ---- pictures drawn once -----------------------------------------------------------------------------

  const art = new Map<string, HTMLCanvasElement>(), texts = new Map<string, HTMLCanvasElement>(), fit = canvas(1, 1)[1], dpr = () => Math.min(devicePixelRatio || 1, 2.5);
  function pic(key: string, size: number, reach: number, paint: (c: CanvasRenderingContext2D) => void, tint = "", strong = 0) {
    let e = art.get(key); if (e) return e;
    const px = Math.max(6, size * st.scale * dpr()), [a, c] = canvas(px * reach * 2, px * reach * 2); e = a; c.translate(e.width / 2, e.height / 2); c.scale(px, px); paint(c);
    if (tint) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-atop"; c.globalAlpha = strong; c.fillStyle = tint; c.fillRect(0, 0, e.width, e.height); }
    art.set(key, e); return e;
  }
  const put = (c: CanvasRenderingContext2D, e: HTMLCanvasElement, x: number, y: number, R: number, a = 0, sx = 1, sy = 1) => { if (!a && sx === 1 && sy === 1) { c.drawImage(e, x - R, y - R, R * 2, R * 2); return; } c.save(); c.translate(x, y); if (a) c.rotate(a); c.scale(sx, sy); c.drawImage(e, -R, -R, R * 2, R * 2); c.restore(); };
  /** Words are slow to draw, so each is drawn once. u is world units for one pixel. Returns its width. */
  function word(c: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, u: number, fill: string, weight = 700, rim = "", align = 0) {
    const d = dpr(), key = `${t}|${px}|${fill}|${weight}|${rim}`; let e = texts.get(key);
    if (!e) { if (texts.size > 120) texts.clear(); fit.font = `${weight} ${px}px Figtree`; const w = Math.ceil(fit.measureText(t).width) + px * 0.5, [a, g] = canvas(w * d, px * 1.5 * d); e = a; g.scale(d, d); g.font = fit.font; g.textAlign = "center"; if (rim) { g.strokeStyle = rim; g.lineWidth = px * 0.24; g.lineJoin = "round"; g.strokeText(t, w / 2, px * 1.1); } g.fillStyle = fill; g.fillText(t, w / 2, px * 1.1); texts.set(key, e); }
    const w = (e.width / d) * u, h = (e.height / d) * u, pad = px * 0.25 * u; c.drawImage(e, align < 0 ? x - pad : align > 0 ? x - w + pad : x - w / 2, y - px * 1.1 * u, w, h); return w - pad * 2;
  }
  const digits = (c: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, u: number, fill: string, rim: string) => { const w = px * 0.6 * u; let at = x - ((t.length - 1) * w) / 2; for (const q of t) { word(c, q, at, y, px, u, fill, 800, rim); at += w; } };

  // ---- the meadow --------------------------------------------------------------------------------------

  const order: r.Foe[] = [];
  function foe(c: CanvasRenderingContext2D, q: r.Foe) {
    const boss = q.k === r.BOSS, b = boss ? 7 + q.n : q.k, hit = q.hurt > 0, cold = q.cold > 0, R = q.r * (boss ? 1.05 : 1.16), reach = boss ? 1.75 : [1.13, 1.18, 1.18, 1.15, 1.12, 1.25, 1.4][q.k], face = q.x < s.x ? -1 : 1, t = q.t * (boss ? 5 : 8) + q.id, hop = api.look.calm ? 0 : Math.abs(Math.sin(t)) * 0.1 * R, squash = 1 + Math.sin(t * 2) * 0.05;
    const e = hit ? pic(`b${b}w`, boss ? 1.4 : Math.min(0.9, R), reach, (d) => k.drawBody(d, b), "#ffffff", boss ? 0.3 : 0.6) : cold ? pic(`b${b}c`, boss ? 1.4 : Math.min(0.9, R), reach, (d) => k.drawBody(d, b), ramps[0][3], 0.55) : pic(`b${b}`, boss ? 1.4 : Math.min(0.9, R), reach, (d) => k.drawBody(d, b));
    // The line a wasp or a boss is about to rush along.
    if ((q.k === r.WASP || boss) && q.cool < 0 && q.cool > -(boss ? 0.8 : 0.6) && (q.ax || q.ay)) { const L = boss ? 6.8 : 4; c.globalAlpha = 0.28; c.strokeStyle = ramps[2][1]; c.lineWidth = q.r * 1.3; c.lineCap = "round"; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + q.ax * L, q.y + q.ay * L); c.stroke(); c.globalAlpha = 1; }
    if (q.k === r.ELITE) { c.globalAlpha = 0.5; c.strokeStyle = ramps[4][2]; c.lineWidth = 0.07; c.beginPath(); c.arc(q.x, q.y, q.r * (1.35 + Math.sin(clock * 5) * 0.06), 0, 7); c.stroke(); c.globalAlpha = 1; }
    put(c, e, q.x, q.y - hop, R * reach, 0, face * squash, 2 - squash);
    if ((q.k === r.ELITE || boss) && q.hp < q.max && !boss) { const w = q.r * 1.6; c.fillStyle = "#10121E"; c.fillRect(q.x - w / 2, q.y - q.r * 1.75, w, 0.13); c.fillStyle = ramps[4][2]; c.fillRect(q.x - w / 2, q.y - q.r * 1.75, (w * q.hp) / q.max, 0.13); }
  }
  function draw(c: CanvasRenderingContext2D, _m: number, dt: number) {
    const S = api.look.scheme, u = 1 / st.scale, vw = api.width * u * 0.5, vh = api.height * u * 0.5, still = ready || over || s.cards.length > 0; s.vw = Math.min(18, vw); s.vh = Math.min(14, vh);
    clock += dt; if (!still) flap += dt; else if (!api.look.calm) flap += dt * 0.5; hurt = Math.max(0, hurt - dt * 3); titleT = Math.max(0, titleT - dt * (s.cards.length ? 0 : 1)); cardT += dt; grow += (s.xp / r.need(s.level) - grow) * Math.min(1, dt * 10);
    if (stageNo !== part()) sky();
    c.save(); c.translate(W / 2 - s.x, H / 2 - s.y); const x0 = s.x - vw, x1 = s.x + vw, y0 = s.y - vh, y1 = s.y + vh;

    // Plants, always the same ones in the same place.
    const cell = 2.1, n = night(); for (let gy = Math.floor(y0 / cell); gy <= Math.ceil(y1 / cell) + 0.5; gy++) for (let gx = Math.floor(x0 / cell) - 1; gx <= x1 / cell; gx++) { const a = Math.abs(Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453) % 1, b = (a * 977) % 1, d = (a * 7919) % 1; if (a > 0.62) continue; const kind = b < 0.62 ? Math.floor(b * 4.8) : 3 + Math.floor((b - 0.62) * 15.7), size = 0.75 + d * 0.65, q = Math.min(8, kind), e = pic(`plant${q}`, 0.9, 0.68, (t) => { t.translate(0, 0.48); k.drawPlant(t, q, S, n); }); put(c, e, (gx + b) * cell, (gy + d) * cell - 0.48 * size, size * 0.68, 0, d > 0.5 ? 1 : -1); }
    if (s.pool) { const p = s.pool, q = S.light ? ramps[0] : ramps[6]; c.globalAlpha = Math.min(1, p.t / 2) * 0.35; c.fillStyle = q[1]; c.beginPath(); c.ellipse(p.x, p.y, 1.5, 1.5, 0, 0, 7); c.fill(); c.globalAlpha *= 1.6; c.fillStyle = q[2]; c.beginPath(); c.arc(p.x, p.y, 1.5 * Math.min(1, p.full), 0, 7); c.fill(); c.globalAlpha = Math.min(1, p.t / 2); c.strokeStyle = q[2]; c.lineWidth = 0.09; c.beginPath(); c.arc(p.x, p.y, 1.5 + (api.look.calm ? 0 : Math.sin(clock * 3) * 0.05), 0, 7); c.stroke(); put(c, pic("poolmoon", 0.5, 1.2, (d) => k.drawMoon(d, true)), p.x + 0.1, p.y, 0.5, -0.4); c.globalAlpha = 1; }
    for (const p of s.patches) { const a = Math.min(1, p.t * 6, (p.life - p.t) * 3); c.globalAlpha = Math.max(0, a); put(c, pic(`flame${p.big}`, 0.8, 1.25, (d) => k.drawFlame(d, p.big)), p.x, p.y, p.r * 1.25, 0, 1, 0.92 + Math.sin(clock * 11 + p.x * 5) * 0.1); } c.globalAlpha = 1;
    for (const q of rings) if (q.fill) { const t = Math.min(1, q.t); c.globalAlpha = (1 - t) * 0.3; c.fillStyle = ramps[q.hue][2]; c.beginPath(); c.arc(q.x, q.y, q.r * (1 - (1 - t) ** 2.5), 0, 7); c.fill(); } c.globalAlpha = 1;
    for (const b of s.bits) { if (b.x < x0 - 1 || b.x > x1 + 1 || b.y < y0 - 1 || b.y > y1 + 1) continue; const big = b.n >= 12 ? 2 : b.n >= 4 ? 1 : 0; put(c, pic(`bit${big}`, 0.25, 1.15, (d) => k.drawShard(d, [S.light ? 0 : 6, 1, 2][big])), b.x, b.y, [0.19, 0.25, 0.33][big] * 1.15); }
    for (const d of s.drops) { const b = api.look.calm ? 0 : Math.sin(clock * 3 + d.x) * 0.08; put(c, glow(), d.x, d.y, 0.95); put(c, pic(`drop${d.k}`, 0.48, 1.3, (q) => { if (d.k === 0) k.drawCard(q, 30); else if (d.k === 1) { k.stone(q, ramps[4], Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.2832 - 1.5708, v = i % 2 ? 0.5 : 1.05; return [Math.cos(a) * v, Math.sin(a) * v] as [number, number]; }), [0, 0], 0.5, 0.1); } else k.stone(q, ramps[7], k.ring(8, 1), [0, 0], 0.55, 0.1); }), d.x, d.y + b, 0.48 * 1.3); }

    // Creatures from the back to the front, with the firefly among them.
    order.length = 0; for (const q of s.foes) if (q.x > x0 - 2 && q.x < x1 + 2 && q.y > y0 - 2 && q.y < y1 + 2) order.push(q); order.sort((a, b) => a.y - b.y); let me = over;
    for (const q of order) { if (!me && q.y > s.y) { hero(c); me = true; } foe(c, q); } if (!me) hero(c);

    r.petals(s).forEach(([m, R], ring) => { for (let i = 0; i < m; i++) { const a = (ring ? -0.7 : 1) * s.spin + (i / m) * 6.2832; put(c, pic("petal", 0.36, 1.15, k.drawPetal), s.x + Math.cos(a) * R, s.y + Math.sin(a) * R, 0.42, a + (ring ? 3.14 : 0)); } });
    for (const q of s.seeds) { const t = Math.min(1, q.t / 0.45), x = q.fx + (q.x - q.fx) * t, y = q.fy + (q.y - q.fy) * t - Math.sin(t * 3.14) * 1.6; if (t >= 1) { c.globalAlpha = 0.5; c.strokeStyle = ramps[q.big ? 3 : 1][2]; c.lineWidth = 0.06; c.beginPath(); c.arc(q.x, q.y, q.r * (q.big ? 1.5 - ((q.t * 1.6) % 1) * 1.2 : 1), 0, 7); c.stroke(); c.globalAlpha = 1; } put(c, pic(`seed${q.big}`, 0.36, 1.4, (d) => k.drawSeed(d, q.big)), x, y, (q.big ? 0.55 : 0.36) * 1.4, q.big ? q.t * 9 : t * 5); }
    for (const q of s.moons) put(c, pic(`moon${q.big}`, q.big ? 1 : 0.55, 1.1, (d) => k.drawMoon(d, q.big)), q.x, q.y, q.r * 1.2 * 1.1, q.t * 13);
    for (const q of s.darts) put(c, pic(`dart${q.big}`, 0.24, 2.5, (d) => k.drawDart(d, q.big)), q.x, q.y, q.r * 2.2, Math.atan2(q.vy, q.vx));
    s.wisps.forEach((q) => put(c, pic(`wisp${s.finals[7]}`, 0.34, 1.15, (d) => k.drawWisp(d, s.finals[7])), q.x, q.y, 0.34 * 1.15, Math.max(-0.6, Math.min(0.6, q.vx * 0.08))));
    for (const b of bolts) { b.t += dt * 5.5; c.globalAlpha = Math.max(0, 1 - b.t); const L = Math.hypot(b.x2 - b.x, b.y2 - b.y), m = Math.max(3, Math.round(L * 1.2)), nx = -(b.y2 - b.y) / L, ny = (b.x2 - b.x) / L; c.beginPath(); c.moveTo(b.x, b.y); for (let i = 1; i < m; i++) { const j = Math.sin(i * 12.9 + b.x2 * 37) * 0.32; c.lineTo(b.x + ((b.x2 - b.x) * i) / m + nx * j, b.y + ((b.y2 - b.y) * i) / m + ny * j); } c.lineTo(b.x2, b.y2); c.strokeStyle = ramps[3][1]; c.lineWidth = b.chain ? 0.16 : 0.26; c.stroke(); c.strokeStyle = S.light ? ramps[3][3] : "#fff"; c.lineWidth = b.chain ? 0.06 : 0.1; c.stroke(); } if (bolts.length) bolts = bolts.filter((b) => b.t < 1); c.globalAlpha = 1;
    for (const q of rings) { q.t += dt / q.life; c.globalAlpha = Math.max(0, 1 - q.t) * 0.85; c.strokeStyle = ramps[q.hue][S.light ? 1 : 2]; c.lineWidth = q.wide * (1.2 - Math.min(1, q.t)); c.beginPath(); c.arc(q.x, q.y, q.r * (1 - (1 - Math.min(1, q.t)) ** 2.5), 0, 7); c.stroke(); } if (rings.length) rings = rings.filter((q) => q.t < 1); c.globalAlpha = 1;
    for (const q of splints) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - dt * 2.5; q.vy += 6 * dt; q.a += q.w * dt; const R = q.s * (1 - (q.t / q.life) ** 2); if (R > 0.01) put(c, pic(`spl${q.hue}`, 0.2, 1.1, (d) => k.drawSplinter(d, q.hue)), q.x, q.y, R * 1.3, q.a); } if (splints.length) splints = splints.filter((q) => q.t < q.life);
    for (const q of s.spits) put(c, pic("spit", 0.2, 1.3, k.drawSpit), q.x, q.y, 0.2 * 1.3);
    c.restore(); hud(c, u, vw, vh, dt);
  }
  const glow = () => pic("glow", 0.7, 1, (c) => { const t = ramps[4][2], rgb = [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16)).join(","), g = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(${rgb},${(0.55 * (1 - i / 8) ** 1.8).toFixed(3)})`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); });
  function hero(c: CanvasRenderingContext2D) {
    const bob = api.look.calm ? 0 : Math.sin(flap * 5) * 0.07, y = s.y - 0.1 + bob, beat = api.look.calm ? 0.7 : 0.55 + 0.45 * Math.abs(Math.sin(flap * 24)), blink = s.safe > 0 && hurt > 0 && Math.floor(s.safe * 18) % 2 === 0;
    put(c, glow(), s.x, y + 0.2, 1.15 + (api.look.calm ? 0 : Math.sin(flap * 3) * 0.05)); const w = pic("wing", 0.5, 1.5, k.drawWing); for (const e of [-1, 1]) put(c, w, s.x + e * 0.06, y - 0.05, 0.84, 0, e, beat);
    if (blink) c.globalAlpha = 0.4; put(c, pic("hero", 0.52, 1.4, k.drawHero), s.x, y, 0.52 * 1.4, 0, flip); c.globalAlpha = 1;
    // Life, right under the firefly where the eyes are.
    const full = r.most(s), q = s.hp / full, w2 = 1.15; c.fillStyle = "#10121E"; c.beginPath(); c.roundRect(s.x - w2 / 2 - 0.04, s.y + 0.72, w2 + 0.08, 0.2, 0.1); c.fill(); if (q > 0.02) { c.fillStyle = q > 0.5 ? ramps[1][2] : q > 0.25 ? ramps[4][2] : ramps[2][2]; c.beginPath(); c.roundRect(s.x - w2 / 2, s.y + 0.76, w2 * q, 0.12, 0.06); c.fill(); }
    if (s.pool && Math.hypot(s.pool.x - s.x, s.pool.y - s.y) < 1.5) { c.strokeStyle = ramps[6][2]; c.lineWidth = 0.12; c.beginPath(); c.arc(s.x, s.y, 1, -1.57, -1.57 + s.pool.full * 6.2832); c.stroke(); }
  }

  // ---- over the meadow ---------------------------------------------------------------------------------

  const clockText = (t: number) => `${Math.floor(t / 60)}:${`${Math.floor(t % 60)}`.padStart(2, "0")}`;
  function hud(c: CanvasRenderingContext2D, u: number, vw: number, vh: number, dt: number) {
    const S = api.look.scheme, ink = S.light ? "#1B2430" : "#FFFFFF", rim = S.light ? "#F4F6F0" : "#0A1018", gold = S.light ? ramps[4][0] : ramps[4][2], x0 = W / 2 - vw, x1 = W / 2 + vw, y0 = H / 2 - vh, y1 = H / 2 + vh, mid = W / 2;
    // Shards to the next level along the top.
    const bar = Math.max(0, Math.min(1, grow)), bw = x1 - x0 - 20 * u; c.fillStyle = "#10121E"; c.globalAlpha = 0.7; c.beginPath(); c.roundRect(x0 + 10 * u, y0 + 8 * u, bw, 12 * u, 6 * u); c.fill(); c.globalAlpha = 1; if (bar > 0.02) { c.fillStyle = ramps[6][1]; c.beginPath(); c.roundRect(x0 + 12 * u, y0 + 10 * u, (bw - 4 * u) * bar, 8 * u, 4 * u); c.fill(); c.fillStyle = ramps[6][2]; c.fillRect(x0 + 15 * u, y0 + 11.5 * u, Math.max(0, (bw - 10 * u) * bar), 2.5 * u); }
    word(c, `Level ${s.level}`, x0 + 12 * u, y0 + 42 * u, 18, u, ink, 800, rim, -1); if (!s.cards.length) digits(c, clockText(s.t), mid, y0 + 48 * u, 26, u, ink, rim); const kw = `${s.kills}`.length * 10.5 * u; digits(c, `${s.kills}`, x1 - 14 * u - kw / 2, y0 + 42 * u, 18, u, ink, rim); put(c, pic("killed", 0.3, 1.3, (d) => k.drawBody(d, 0)), x1 - 28 * u - kw, y0 + 36 * u, 13 * u);
    const boss = s.foes.find((q) => q.k === r.BOSS); if (boss) { const w = Math.min(x1 - x0 - 60 * u, 300 * u), y = y0 + 60 * u, q = Math.max(0, boss.hp / boss.max), hue = ramps[k.HUE[7 + boss.n]]; c.fillStyle = "#10121E"; c.beginPath(); c.roundRect(mid - w / 2 - 3 * u, y - 3 * u, w + 6 * u, 16 * u, 8 * u); c.fill(); if (q > 0.02) { c.fillStyle = hue[1]; c.beginPath(); c.roundRect(mid - w / 2, y, w * q, 10 * u, 5 * u); c.fill(); c.fillStyle = hue[2]; c.fillRect(mid - w / 2 + 4 * u, y + 2 * u, Math.max(0, w * q - 8 * u), 3 * u); } }
    // What the firefly carries.
    const own: number[] = []; for (let i = 0; i < 8; i++) if (s.weapons[i]) own.push(s.finals[i] ? r.FINAL + i : i); const charms: number[] = []; for (let i = 0; i < 8; i++) if (s.charms[i]) charms.push(r.CHARM + i);
    const row = (l: number[], x: number, dir: number, size: number) => l.forEach((q, i) => { const px = x + dir * i * (size * 2 + 8) * u, py = y1 - 34 * u; put(c, pic(`card${q}`, 0.8, 1.15, (d) => k.drawCard(d, q)), px, py, size * 1.15 * u); const lv = q >= r.FINAL ? 0 : q >= r.CHARM ? s.charms[q - r.CHARM] : s.weapons[q], top = q >= r.CHARM ? r.CHARM_TOP : r.TOP; if (lv) for (let j = 0; j < top; j++) { c.globalAlpha = j < lv ? 1 : 0.3; c.fillStyle = j < lv ? gold : ink; c.beginPath(); c.arc(px + (j - (top - 1) / 2) * 6.4 * u, py + (size + 9) * u, 2.2 * u, 0, 7); c.fill(); } c.globalAlpha = 1; });
    if (!over) { row(own, x0 + 26 * u, 1, 16); row(charms, x1 - 24 * u, -1, 13); }
    // Arrows to what is out of sight.
    if (!s.cards.length && !over) { const arrow = (x: number, y: number, e: HTMLCanvasElement, hue: number) => { const dx = x - s.x, dy = y - s.y, ax = vw - 30 * u, ay = vh - 92 * u; if (Math.abs(dx) < vw && Math.abs(dy) < vh - 30 * u) return; const q = Math.min(ax / Math.abs(dx || 0.001), ay / Math.abs(dy || 0.001)), px = mid + dx * q, py = H / 2 + dy * q, a = Math.atan2(dy, dx); c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = ramps[hue][2]; c.strokeStyle = rim; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(27 * u, 0); c.lineTo(17 * u, -8 * u); c.lineTo(17 * u, 8 * u); c.closePath(); c.stroke(); c.fill(); c.restore(); put(c, e, px, py, 16 * u); }; if (s.pool) arrow(s.pool.x, s.pool.y, pic("poolmoon", 0.5, 1.2, (d) => k.drawMoon(d, true)), 6); for (const d of s.drops) { const e = art.get(`drop${d.k}`); if (e) arrow(d.x, d.y, e, 4); } for (const q of s.foes) if (q.k >= r.ELITE) { const b = q.k === r.BOSS ? 7 + q.n : q.k, e = art.get(`b${b}`); if (e) arrow(q.x, q.y, e, 2); } }
    if (gifts) { gifts.t += s.cards.length ? 0 : dt; const l = gifts.cards, q = Math.min(1, gifts.t * 4), y = H * 0.5 + 2.5; if (gifts.t > 2.4) gifts = null; else { c.globalAlpha = Math.min(1, (2.4 - gifts.t) * 3); l.forEach((v, i) => { const x = mid + (i - (l.length - 1) / 2) * 2.6; put(c, pic(`card${v}`, 0.8, 1.15, (d) => k.drawCard(d, v)), x, y, 0.62 * 1.15 * (1.3 - 0.3 * q)); word(c, nameOf(v), x, y + 1.05, 18, u, ink, 800, rim); }); c.globalAlpha = 1; } }
    if (titleT > 0 && !over && !ready && !s.cards.length) { c.globalAlpha = Math.max(0, Math.min(1, titleT * 2, (2.2 - titleT) * 6)); const y = H / 2 - Math.min(4.2, vh * 0.48); word(c, title, mid, y, 32, u, ink, 800, rim); if (under) word(c, under, mid, y + 28 * u, 19, u, gold, 700, rim); c.globalAlpha = 1; }
    if (finger && !s.cards.length) { const [ax, ay] = local(finger.ax, finger.ay), dx = (finger.x - finger.ax) * u, dy = (finger.y - finger.ay) * u, l = Math.hypot(dx, dy) || 1, q = Math.min(1, (34 * u) / l); c.globalAlpha = 0.32; c.strokeStyle = ink; c.lineWidth = 2.5 * u; c.beginPath(); c.arc(ax, ay, 46 * u, 0, 7); c.stroke(); c.fillStyle = gold; c.globalAlpha = 0.55; c.beginPath(); c.arc(ax + dx * q, ay + dy * q, 19 * u, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (ready && !over && !s.cards.length) {
      const y = H / 2 - Math.min(3.4, vh * 0.42); word(c, s.t > 1 ? "Drag to carry on" : "Drag anywhere to fly", mid, y, 26, u, ink, 800, rim); if (s.t < 1) word(c, "Your light fights by itself", mid, y + 27 * u, 19, u, gold, 700, rim);
      const a = api.look.calm ? 0.6 : clock * 1.8, ty = H / 2 + Math.min(4, vh * 0.56); c.strokeStyle = ink; c.globalAlpha = 0.45; c.lineWidth = 2.5 * u; c.beginPath(); c.arc(mid, ty, 40 * u, 0, 7); c.stroke(); c.globalAlpha = 0.95; c.fillStyle = gold; c.beginPath(); c.arc(mid + Math.cos(a) * 28 * u, ty + Math.sin(a) * 28 * u, 17 * u, 0, 7); c.fill(); c.globalAlpha = 1;
    }
    if (s.cards.length && !over) cards(c, u, x0, y0, x1, y1);
    if (clock - shownAt > 0.3 || over) tell();
  }
  const local = (x: number, y: number): [number, number] => st.toWorld({ clientX: x, clientY: y });
  /** Where the cards lie, in host pixels: one above the other, or side by side on a wide screen. */
  function places() { const n = s.cards.length, wide = api.width > api.height * 1.15, gap = 12, w = wide ? Math.min(250, (api.width - 24 - gap * (n - 1)) / n) : Math.min(380, api.width - 24), h = wide ? Math.min(250, api.height - 84) : Math.min(124, (api.height - 110 - gap * 2) / 3), total = wide ? w * n + gap * (n - 1) : h * n + gap * (n - 1), top = wide ? Math.max(66, (api.height - h) / 2 + 20) : (api.height - total) / 2 + 26; return s.cards.map((_, i) => (wide ? { x: (api.width - total) / 2 + i * (w + gap), y: top, w, h, wide } : { x: (api.width - w) / 2, y: top + i * (h + gap), w, h, wide })); }
  function cards(c: CanvasRenderingContext2D, u: number, x0: number, y0: number, x1: number, y1: number) {
    const S = api.look.scheme, q = Math.min(1, cardT * 5), l = places(), gold = ramps[4][2]; c.globalAlpha = 0.66 * q; c.fillStyle = S.light ? "#22303A" : "#05080F"; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.globalAlpha = 1;
    const mid = (x0 + x1) / 2, ty = y0 + (l[0].y - 34) * u; word(c, `Level ${s.level}`, mid, ty, 30, u, "#fff", 800); word(c, "Choose one", mid, ty + 23 * u, 18, u, gold, 700);
    l.forEach((b, i) => {
      const card = s.cards[i], n = card % 10, final = card >= r.FINAL && card < r.BERRY, charm = card >= r.CHARM && card < r.FINAL, berry = card >= r.BERRY, lv = berry || final ? 0 : charm ? s.charms[n] + 1 : s.weapons[n] + 1, top = charm ? r.CHARM_TOP : r.TOP, pop = api.look.calm ? 1 : Math.max(0, Math.min(1, cardT * 6 - i * 0.5)), off = (1 - pop) ** 2 * 60, x = x0 + b.x * u, y = y0 + (b.y + off) * u, w = b.w * u, h = b.h * u, hue = berry ? 2 : charm ? k.CHARM_TINT[n] : k.TINT[n]; if (pop <= 0) return; c.globalAlpha = pop;
      c.fillStyle = S.panel; c.strokeStyle = final ? gold : mix(S.panel, ramps[hue][2], S.light ? 0.75 : 0.6); c.lineWidth = (final ? 4 : 2.5) * u; c.beginPath(); c.roundRect(x, y, w, h, 14 * u); c.fill(); c.stroke(); if (final) { c.globalAlpha = 0.16 * pop; c.fillStyle = ramps[4][1]; c.fill(); c.globalAlpha = pop; }
      const R = b.wide ? Math.min(38, b.h * 0.19) : Math.min(36, b.h * 0.32), ix = b.wide ? x + w / 2 : x + (R + 16) * u, iy = b.wide ? y + (R + 18) * u : y + h / 2; put(c, pic(`card${card}`, 0.8, 1.15, (d) => k.drawCard(d, card)), ix, iy, R * 1.15 * u);
      const name = nameOf(card), says = berry ? "Heals a good part" : final ? FINAL_SAYS[n] : charm ? CHARM_SAYS[n] : SAYS[n][lv - 1], size = b.w < 200 ? 16 : 18, tx = b.wide ? x + w / 2 : ix + (R + 14) * u, al = b.wide ? 0 : -1, yy = b.wide ? iy + (R + 30) * u : y + h / 2 - (b.h > 100 ? 14 : 8) * u;
      word(c, name, tx, yy, 23, u, S.text, 800, "", al); fit.font = `600 ${size}px Figtree`; const most = b.wide ? b.w - 16 : b.w - R * 2 - 44, lines: string[] = [""]; for (const v of says.split(" ")) { const t = `${lines[lines.length - 1]} ${v}`.trim(); if (fit.measureText(t).width > most && lines[lines.length - 1]) lines.push(v); else lines[lines.length - 1] = t; } lines.forEach((t, j) => word(c, t, tx, yy + (25 + j * 21) * u, size, u, S.soft, 600, "", al));
      // Level dots, and the match that completes it.
      const dy = yy + (b.wide ? 25 + lines.length * 21 : 25 + lines.length * 21 - 3) * u; if (lv === 1) word(c, "New", b.wide ? tx : x + w - 14 * u, b.wide ? dy + 4 * u : y + 26 * u, 17, u, S.light ? ramps[hue][0] : ramps[hue][2], 800, "", b.wide ? 0 : 1); else if (lv) for (let j = 0; j < top; j++) { c.fillStyle = j < lv ? (S.light ? ramps[hue][1] : ramps[hue][2]) : S.line; c.beginPath(); c.arc((b.wide ? tx - ((top - 1) / 2) * 13 * u : x + w - (top - j) * 13 * u - 8 * u + 0) + (b.wide ? j * 13 * u : 0), b.wide ? dy - 2 * u : y + 20 * u, 4.2 * u, 0, 7); c.fill(); }
      if (final) word(c, "Final form", b.wide ? tx : x + w - 14 * u, b.wide ? dy + 4 * u : y + 26 * u, 17, u, S.light ? ramps[4][0] : gold, 800, "", b.wide ? 0 : 1);
      if (!berry && !final) { const mate = charm ? n : r.CHARM + n, has = charm ? s.weapons[n] > 0 : s.charms[n] > 0, px = x + w - 24 * u, py = y + h - 24 * u; c.globalAlpha = pop * (has ? 1 : 0.4); put(c, pic(`card${mate}`, 0.8, 1.15, (d) => k.drawCard(d, mate)), px, py, 15 * u); c.globalAlpha = pop; if (has) { c.strokeStyle = S.light ? ramps[4][0] : gold; c.lineWidth = 2.5 * u; c.beginPath(); c.arc(px, py, 17.5 * u, 0, 7); c.stroke(); } }
      c.globalAlpha = 1;
    });
  }

  // ---- play --------------------------------------------------------------------------------------------

  function lose() {
    over = true; finger = null; api.tone("lose"); tell(); const won = dawn;
    timer = window.setTimeout(() => { timer = 0; tell(); api.end({ won: false, title: won ? "You saw the dawn" : "The light went out", text: won ? undefined : s.bosses > 2 ? "The Night Queen was the last one before dawn." : undefined, figures: [["Time", clockText(s.t)], ["Kills", s.kills.toLocaleString("en")]], more: { label: "Shine again", act: () => { r.rescue(s); over = false; ready = true; save(); api.sound("surge", 0.6); st.wake(); } } }); }, 600);
  }
  function pick(i: number) { if (!s.cards[i] && s.cards[i] !== 0) return; ready = false; ev.length = 0; r.choose(s, i, ev); for (const e of ev) heard(e); }
  const down = (e: PointerEvent) => {
    if (over || api.paused || e.button > 0) return; st.wake();
    if (s.cards.length) { if (cardT < 0.3) return; const b = st.canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y, i = places().findIndex((q) => x >= q.x - 5 && x <= q.x + q.w + 5 && y >= q.y - 5 && y <= q.y + q.h + 5); if (i < 0) return; pick(i); if (s.cards.length) return; }
    else if (finger) return; else if (ready) { ready = false; api.tone("whoosh", 1.2); if (s.t < 1) call("The night begins"); }
    finger = { id: e.pointerId, ax: e.clientX, ay: e.clientY, x: e.clientX, y: e.clientY }; try { st.canvas.setPointerCapture(e.pointerId); } catch { /* A made-up pointer cannot be held. */ }
  };
  // The ring follows a thumb that wanders off, so turning round is always a short way.
  const drag = (e: PointerEvent) => { if (!finger || e.pointerId !== finger.id) return; finger.x = e.clientX; finger.y = e.clientY; const dx = finger.x - finger.ax, dy = finger.y - finger.ay, l = Math.hypot(dx, dy); if (l > 58) { finger.ax += dx * (1 - 58 / l); finger.ay += dy * (1 - 58 / l); } };
  const up = (e: PointerEvent) => { if (finger?.id === e.pointerId) finger = null; };
  const steer = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "d", "w", "s"], key = (e: KeyboardEvent) => { if (api.paused || over) return; if (s.cards.length) { const n = +e.key - 1; if (n >= 0 && n < s.cards.length && cardT > 0.3) { pick(n); st.wake(); } return; } if (steer.includes(e.key)) { e.preventDefault(); keys.add(e.key); ready = false; st.wake(); } }, let_ = (e: KeyboardEvent) => keys.delete(e.key);
  const el = st.canvas; el.addEventListener("pointerdown", down); el.addEventListener("pointermove", drag); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); addEventListener("keydown", key); addEventListener("keyup", let_);

  const mind = bot({ every: 0.08, far: 5.5, blur: 0.05, miss: 0, greed: 0.9, plan: 1 }), clean = () => { art.clear(); texts.clear(); st.resize(); sky(); };
  const cardSpot = (): [number, number] | null => { if (cardT < 0.45) return null; const b = places()[mind.pick(s)]; return [b.x + b.w / 2, b.y + b.h / 2]; };
  let lifted = false; sky();
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", key); removeEventListener("keyup", let_); st.destroy(); ground.remove(); }, resize: clean, relook: clean,
    pilot() {
      if (over) return null; if (s.cards.length) { if (!lifted) { lifted = true; return null; } return cardSpot(); } lifted = false;
      if (!finger) return [api.width / 2, api.height * 0.74]; const [x, y] = mind.think(s, s.t), b = el.getBoundingClientRect(), px = finger.ax - b.x + x * 40, py = finger.ay - b.y + y * 40; return px < 4 || py < 4 || px > api.width - 4 || py > api.height - 4 ? null : [px, py];
    },
    demo(): Gesture | null { if (over) return null; if (s.cards.length) { const p = cardSpot(); return p && [p]; } const a: [number, number] = [api.width / 2, api.height * 0.72], [x, y] = mind.think(s, s.t); return [a, [a[0] + x * 40, a[1] + y * 40]]; },
  };
}
