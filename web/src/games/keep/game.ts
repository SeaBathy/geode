// Quartz Gate: drawing, touch and sound. What happens is decided in rules.ts.
import { type StageOptions, stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, mix, ramps } from "../../art";
import { bot } from "./bot";
import { STRENGTH } from "./data";
import * as k from "./look";
import * as r from "./rules";

const NAMES = ["Dart", "Burst", "Frost", "Arc", "Lance", "Bloom"], SAYS = ["Quick shots at one", "Blasts a group, not moths", "Slows all around it", "Leaps from one to the next", "Burns one, ever hotter", "Helps towers, brings coins"], BRIEF = ["Quick shots", "Blasts groups", "Slows them", "Leaps along", "Burns one", "Helps and pays"], GAINS = ["Harder, faster", "A bigger blast", "Colder, wider", "One more leap", "Hotter, farther", "More help, more coins"];
const FORMS: [string, string][][] = [[["Volley", "Twice as fast"], ["Needle", "Far, through armour"]], [["Scatter", "Three more blasts"], ["Thump", "Stuns them"]], [["Glacier", "Wide and very cold"], ["Icicle", "Freezes them solid"]], [["Storm", "Leaps to seven"], ["Static", "They take more from all"]], [["Prism", "Burns three at once"], ["Sunbeam", "Far, and hotter still"]], [["Harvest", "Many more coins"], ["Chorus", "Far more help"]]];
const HINTS = [["Rapid", "Pierces"], ["More blasts", "Stuns"], ["Very cold", "Freezes"], ["Leaps to 7", "Weakens"], ["Burns three", "Far, hotter"], ["More coins", "More help"]];
const CREATURES = ["Pebble", "Runner", "Shell", "Moth", "Cluster", "Mender", "Slick", "Giant"], ABOUT = ["Slow and simple", "Fast", "Armour stops small hits", "Flies straight to the gate", "Breaks into three", "Heals the others", "Cannot be slowed", "Takes three from the gate"], SHORT = ["Slow", "Fast", "Armoured", "Flies", "Breaks up", "Heals", "Never slowed", "Takes three"];
/** Levels past the last in data.ts play its last hundred again. */
export const real = (n: number) => (n <= STRENGTH.length ? n : STRENGTH.length - 99 + ((n - STRENGTH.length - 1) % 100));
interface Box { x: number; y: number; w: number; h: number; act(): void; off?: boolean; tag: string }
/** Where the board starts below the top line. */
const TOP = 1.15;

export function start(api: Api): Handle {
  const n = api.daily ? 12 + Math.floor(api.random() * 24) : real(api.level), level = r.make(n, STRENGTH[n - 1]), kept = r.ok(api.saved, level), s: r.State = kept ? api.saved : r.begin(level);
  let ready = kept && s.wave > 0, over = false, timer = 0, fast = false, clock = 0, pick: { pad: number } | null = null, pickT = 0, coinPop = 0, gateHit = 0, shownCoins = s.coins, title = "", under = "", titleT = 0, idle = 0, streak = 0, streakT = 0, wide = false, room = 6.5;
  let splints: { x: number; y: number; vx: number; vy: number; s: number; a: number; w: number; t: number; life: number; hue: number }[] = [], rings: { x: number; y: number; r: number; t: number; life: number; hue: number; fill: boolean }[] = [], arcs: { p: [number, number][]; t: number }[] = [], notes: { x: number; y: number; t: number; text: string }[] = [], boxes: Box[] = []; const ev: r.Event[] = [];
  const f = (a: number, b: number) => a + (b - a) * Math.random();
  const splash = (x: number, y: number, hue: number, m: number, v: number) => { if (api.look.calm) m = Math.ceil(m / 3); for (let i = 0; i < m && splints.length < 110; i++) { const a = f(0, 6.28), q = v * f(0.35, 1); splints.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 1.4, s: f(0.06, 0.15), a: f(0, 6), w: f(-9, 9), t: 0, life: f(0.3, 0.6), hue }); } };
  const ringAt = (x: number, y: number, size: number, hue: number, life = 0.35, fill = false) => { if (rings.length < 30) rings.push({ x, y, r: size, t: 0, life, hue, fill }); };
  const call = (a: string, b = "", long = 2) => { title = a; under = b; titleT = long; }, save = () => { if (!s.done && !s.lost) api.save(s); }, at = (pad: number): [number, number] => [level.pads[pad][0] + 0.5, level.pads[pad][1] + 0.5], chosen = () => (pick ? s.built.find((b) => b.pad === pick!.pad) : undefined), host = (x: number, y: number) => st.toHost(x, y + TOP);

  function heard(e: r.Event) {
    if (e.type === "kill") {
      const q = e.f, big = q.k === r.GIANT; splash(q.x + 0.5, q.y + 0.5, k.HUE[q.k], big ? 30 : 6, big ? 7 : 4); coinPop = 1; if (q.k !== r.CRUMB) notes.push({ x: q.x + 0.5, y: q.y + 0.1, t: 0, text: `+${r.KINDS[q.k].coin}` }); streak = streakT > 0 ? streak + 1 : 1; streakT = 0.7; api.tone("hit", 1 + Math.min(1.2, streak * 0.08), 0.5);
      if (streak >= 6 && streak % 6 === 0) { const [x, y] = host(q.x + 0.5, q.y); api.say(`×${streak}`, x, y, 4); api.chime(Math.min(12, streak / 2)); if (streak === 6) api.reward(k.HUE[q.k], 1, x, y); }
      if (big) { const [x, y] = host(q.x + 0.5, q.y + 0.5); api.burst(x, y, 2, 2); api.tone("boom", 0.8); api.reward(2, 4, x, y); api.buzz(24); st.shake(0.5); st.slow(0.3, 350); }
    } else if (e.type === "leak") { gateHit = 1; splash(4.5, 11, 6, 14, 6); api.tone("boom", 1.2); api.buzz(28); st.shake(0.4); const [x, y] = host(4.5, 10.4); api.say(e.f.k === r.GIANT ? "-3" : "-1", x, y, 2); }
    else if (e.type === "shot") { if (e.b.k === r.BURST) api.tone("land", 1.1, 0.5); else api.tone("shoot", 1.1, 0.14); }
    else if (e.type === "blast") { ringAt(e.x + 0.5, e.y + 0.5, e.r, 4, 0.28, true); splash(e.x + 0.5, e.y + 0.5, 4, 3, 3); api.tone("boom", 2, 0.22); }
    else if (e.type === "frost") { const [x, y] = at(e.b.pad); ringAt(x, y, r.TOWERS[2].range[r.index(e.b)], 0, 0.45, true); api.tone("whoosh", 1.9, 0.3); }
    else if (e.type === "arc") { if (arcs.length < 20) arcs.push({ p: e.p, t: 0 }); api.tone("bounce", 2.4, 0.3); }
    else if (e.type === "heal") ringAt(e.x + 0.5, e.y + 0.5, 1.7, 1, 0.5);
    else if (e.type === "wave") { call(e.n === level.waves.length ? "Last wave" : `Wave ${e.n}`, level.waves[e.n - 1].list.some((g) => g[0] === r.GIANT) ? "A giant is with them" : "", 1.6); api.tone("whoosh", 0.8, 1.2); if (e.n > 1) { const [x, y] = host(4.5, 0.5); api.reward(n % 7, 1, x, y); api.sound("gem", 0.5); coinPop = 1; } save(); }
    else if (e.type === "early") { const [x, y] = host(4.5, 2); api.say(`Early +${e.coins}`, x, y, 4); api.tone("coin", 1.3); }
    else if (e.type === "won") win(); else if (e.type === "lost") lose();
  }
  const o: StageOptions = {
    width: 9, height: 15.7,
    // Time slows while a menu is open, so nobody has to hurry a choice.
    step(dt) {
      if (ready || over || s.wave === 0) return; streakT -= dt; idle += dt; const slow = pick && !fast ? 0.4 : 1;
      for (let i = 0; i < (fast ? 2 : 1); i++) { ev.length = 0; r.step(s, level, dt * slow, ev); for (const e of ev) heard(e); if (over) return; }
    },
    draw, sleep: () => (over || ready || s.wave === 0) && timer === 0 && !splints.length && !rings.length && !arcs.length && !notes.length && titleT <= 0 && pickT > 0.4 && shownCoins === s.coins && coinPop <= 0 && (api.look.calm || s.wave > 0),
    paused() { if (!over) { if (s.wave > 0) ready = true; save(); } },
  };
  const st = stage(api, Object.assign(o, { reach: false }));

  // ---- pictures drawn once -----------------------------------------------------------------------------

  // Land, road and crystals are painted once, under the canvas.
  const ground = document.createElement("div"); ground.style.cssText = "position:absolute;inset:0;pointer-events:none;background-size:100% 100%"; api.host.prepend(ground); st.canvas.style.position = "relative";
  const art = new Map<string, HTMLCanvasElement>(), texts = new Map<string, HTMLCanvasElement>(), fit = canvas(1, 1)[1], dpr = () => Math.min(devicePixelRatio || 1, 2.5);
  /** Panel below the board on a tall screen, beside it on a wide one. */
  function shape() {
    wide = api.width > api.height * 1.05; o.height = wide ? 13.4 : 15.7; const tall = api.height / 13.4, side = Math.max(6.6, Math.min(api.width / tall - 9.8, Math.max(6.6, 380 / tall))); o.width = wide ? 9.7 + side : 9; room = side - 0.1; art.clear(); texts.clear(); st.resize();
    const d = Math.min(devicePixelRatio || 1, 2), u = 1 / st.scale, [e, c] = canvas(api.width * d, api.height * d), x0 = -st.left * u, y0 = -st.top * u - TOP; c.scale(st.scale * d, st.scale * d); c.translate(-x0, -y0); k.land(c, level, api.look.scheme, x0, y0, api.width * u, api.height * u, r.W, r.H); ground.style.backgroundImage = `url(${e.toDataURL("image/jpeg", 0.9)})`;
  }
  function pic(key: string, size: number, reach: number, paint: (c: CanvasRenderingContext2D) => void, tint = "", strong = 0) {
    let e = art.get(key); if (e) return e; const px = Math.max(6, size * st.scale * dpr()), [a, c] = canvas(px * reach * 2, px * reach * 2); e = a; c.translate(e.width / 2, e.height / 2); c.scale(px, px); paint(c);
    if (tint) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-atop"; c.globalAlpha = strong; c.fillStyle = tint; c.fillRect(0, 0, e.width, e.height); } art.set(key, e); return e;
  }
  const put = (c: CanvasRenderingContext2D, e: HTMLCanvasElement, x: number, y: number, R: number, a = 0, sx = 1, sy = 1) => { if (!a && sx === 1 && sy === 1) { c.drawImage(e, x - R, y - R, R * 2, R * 2); return; } c.save(); c.translate(x, y); if (a) c.rotate(a); c.scale(sx, sy); c.drawImage(e, -R, -R, R * 2, R * 2); c.restore(); };
  /** Words are slow to draw, so each is drawn once. px is screen pixels, u world units for one of them. */
  function word(c: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, u: number, fill: string, weight = 700, rim = "", align = 0) {
    px = Math.round(px); const d = dpr(), key = `${t}|${px}|${fill}|${weight}|${rim}`; let e = texts.get(key);
    if (!e) { if (texts.size > 140) texts.clear(); fit.font = `${weight} ${px}px Figtree`; const w = Math.ceil(fit.measureText(t).width) + px * 0.5, [a, g] = canvas(w * d, px * 1.5 * d); e = a; g.scale(d, d); g.font = fit.font; g.textAlign = "center"; if (rim) { g.strokeStyle = rim; g.lineWidth = px * 0.24; g.lineJoin = "round"; g.strokeText(t, w / 2, px * 1.1); } g.fillStyle = fill; g.fillText(t, w / 2, px * 1.1); texts.set(key, e); }
    const w = (e.width / d) * u, pad = px * 0.25 * u; c.drawImage(e, align < 0 ? x - pad : align > 0 ? x - w + pad : x - w / 2, y - px * 1.1 * u, w, (e.height / d) * u);
  }
  const long = (t: string, px: number, weight = 700) => { fit.font = `${weight} ${px}px Figtree`; return fit.measureText(t).width; };
  const body = (q: number) => pic(`next${q}`, 0.5, 1.5, (d) => k.drawBody(d, q)), whole = (q: number, i: number) => pic(`tower${q}${i}`, 0.6, 1.25, (d) => k.drawTower(d, q, i)), coin = () => pic("coin", 0.36, 1.15, k.drawCoin), heart = (on: boolean) => pic(`heart${on}`, 0.26, 1.15, (d) => k.drawHeart(d, on));

  // ---- the board ---------------------------------------------------------------------------------------

  const order: r.Foe[] = [];
  function draw(c: CanvasRenderingContext2D, _m: number, dt: number) {
    const S = api.look.scheme, u = 1 / st.scale, L = !!S.light, ink = L ? "#1B2430" : "#FFFFFF", rim = L ? "#F4F6F0" : "#0A1018", gold = L ? ramps[4][0] : ramps[4][2];
    clock += dt; pickT += dt; titleT = Math.max(0, titleT - dt); coinPop = Math.max(0, coinPop - dt * 5); gateHit = Math.max(0, gateHit - dt * 2.5); shownCoins += (s.coins - shownCoins) * Math.min(1, dt * 14); if (Math.abs(shownCoins - s.coins) < 0.6) shownCoins = s.coins;
    c.save(); c.translate(0, TOP); pads(c, ink, gold);
    const b = chosen(); if (b) { const [x, y] = at(b.pad), R = r.TOWERS[b.k].range[r.index(b)] * Math.min(1, 0.6 + pickT * 3); c.globalAlpha = 0.13; c.fillStyle = L ? "#fff" : ramps[k.TINT[b.k]][2]; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.globalAlpha = 0.75; c.strokeStyle = ramps[k.TINT[b.k]][L ? 1 : 2]; c.lineWidth = 0.05; c.stroke(); c.globalAlpha = 1; }
    for (const q of rings) { q.t += dt / q.life; const t = Math.min(1, q.t), R = q.r * (1 - (1 - t) ** 2.5); if (q.fill) { c.globalAlpha = (1 - t) * 0.28; c.fillStyle = ramps[q.hue][2]; c.beginPath(); c.arc(q.x, q.y, R, 0, 7); c.fill(); } c.globalAlpha = (1 - t) * 0.85; c.strokeStyle = ramps[q.hue][L ? 1 : 2]; c.lineWidth = 0.09 * (1.2 - t); c.beginPath(); c.arc(q.x, q.y, R, 0, 7); c.stroke(); } if (rings.length) rings = rings.filter((q) => q.t < 1); c.globalAlpha = 1;

    // Everything that stands, from the back to the front. Moths fly over all of it.
    order.length = 0; for (const q of s.foes) if (q.hp > 0) order.push(q); order.sort((x, y) => x.y + (x.k === r.MOTH ? 50 : 0) - y.y - (y.k === r.MOTH ? 50 : 0)); const towers = [...s.built].sort((x, y) => level.pads[x.pad][1] - level.pads[y.pad][1]); let j = 0, gated = false;
    for (const q of order) { const fly = q.k === r.MOTH; while (j < towers.length && (fly || level.pads[towers[j].pad][1] <= q.y)) tower(c, towers[j++], gold); if (!gated && (fly || q.y > 11)) { gated = true; gate(c); } foe(c, q); } while (j < towers.length) tower(c, towers[j++], gold); if (!gated) gate(c);
    fire(c, dt);
    for (const q of splints) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - dt * 2.5; q.vy += 7 * dt; q.a += q.w * dt; const R = q.s * (1 - (q.t / q.life) ** 2); if (R > 0.01) put(c, pic(`spl${q.hue}`, 0.2, 1.1, (d) => k.drawSplinter(d, q.hue)), q.x, q.y, R * 1.3, q.a); } if (splints.length) splints = splints.filter((q) => q.t < q.life);
    for (const q of notes) { q.t += dt; c.globalAlpha = Math.max(0, Math.min(1, (0.8 - q.t) * 4)); word(c, q.text, q.x, q.y - q.t * 0.7, 16, u, gold, 800, rim); } c.globalAlpha = 1; if (notes.length) notes = notes.filter((q) => q.t < 0.8);
    c.restore(); top(c, u, ink, rim, gold); panel(c, u);
    if (titleT > 0) { c.globalAlpha = Math.min(1, titleT * 3); const y = TOP + 4.6, big = Math.max(24, Math.min(36, st.scale * 0.78)); word(c, title, 4.5, y, big, u, ink, 800, rim); if (under) word(c, under, 4.5, y + big * 0.95 * u, Math.max(16, big * 0.56), u, gold, 700, rim); c.globalAlpha = 1; }
    if (ready && !over) word(c, "Tap to carry on", 4.5, TOP + 6, Math.max(20, Math.min(28, st.scale * 0.62)), u, ink, 800, rim);
  }
  function pads(c: CanvasRenderingContext2D, ink: string, gold: string) {
    const S = api.look.scheme, free = !api.look.calm && s.wave === 0 && !pick && !over;
    level.pads.forEach((_, i) => { if (s.built.some((b) => b.pad === i)) return; const [x, y] = at(i), on = pick?.pad === i, q = 1 + (free ? Math.sin(clock * 3.2 + i) * 0.05 : 0); put(c, pic("pad", 0.54, 1.2, (d) => k.drawPad(d, S)), x, y, 0.54 * 1.2 * q); c.strokeStyle = on ? gold : ink; c.globalAlpha = on ? 1 : 0.85; c.lineWidth = on ? 0.09 : 0.07; c.beginPath(); c.moveTo(x - 0.16, y); c.lineTo(x + 0.16, y); c.moveTo(x, y - 0.16); c.lineTo(x, y + 0.16); c.stroke(); if (on) { c.beginPath(); c.ellipse(x, y + 0.03, 0.6, 0.5, 0, 0, 7); c.stroke(); } c.globalAlpha = 1; });
  }
  function tower(c: CanvasRenderingContext2D, b: r.Built, gold: string) {
    const [x, y] = at(b.pad), i = r.index(b), R = 0.57, young = s.wave ? b.age : pick?.pad === b.pad && b.age < 99 ? pickT : 9, grow = young < 0.25 ? 0.6 + young * 1.6 : b.age >= 99 && b.age < 99.3 ? 1.15 - (b.age - 99) * 0.5 : 1, turn = k.turns(b.k), kick = b.k === r.LANCE ? 0 : Math.max(0, b.cool / r.TOWERS[b.k].every[i] - 0.7) * 0.35, sway = b.k === r.BLOOM && !api.look.calm ? Math.sin(clock * 1.5 + b.pad) * 0.08 : 0;
    put(c, pic(`base${b.k}${i}`, R, 1.15, (d) => k.drawBase(d, b.k, i)), x, y, R * 1.15 * grow); put(c, pic(`head${b.k}${i}`, R, 1.5, (d) => k.drawHead(d, b.k, i)), x - (turn ? Math.cos(b.a) * kick * 0.5 : 0), y - (turn ? 0.08 + Math.sin(b.a) * kick * 0.5 : 0), R * 1.5 * grow * (turn ? 1 : 1 + kick * 0.3), turn ? b.a : sway);
    if (pick?.pad === b.pad) { c.strokeStyle = gold; c.lineWidth = 0.06; c.beginPath(); c.ellipse(x, y + 0.12, 0.55, 0.44, 0, 0, 7); c.stroke(); }
  }
  const gate = (c: CanvasRenderingContext2D) => put(c, pic("gate", 0.8, 1.6, k.drawGate), 4.5, 11.35 - (gateHit > 0 && !api.look.calm ? Math.sin(gateHit * 30) * 0.06 : 0), 0.8 * 1.6);
  function foe(c: CanvasRenderingContext2D, q: r.Foe) {
    const fly = q.k === r.MOTH, R = r.KINDS[q.k].r * 1.12, t = q.t * (4 + r.KINDS[q.k].v * 5) + q.id, still = q.stun > 0, hop = fly ? 0.5 + Math.sin(q.t * 5) * 0.06 : api.look.calm || still ? 0 : Math.abs(Math.sin(t)) * 0.09, x = q.x + 0.5, y = q.y + 0.5 - R * 0.55 - hop, face = Math.cos(q.a) < -0.3 ? -1 : 1, size = Math.max(0.3, R);
    if (fly) { c.fillStyle = "rgba(6,10,20,.3)"; c.beginPath(); c.ellipse(x, q.y + 0.6, 0.24, 0.1, 0, 0, 7); c.fill(); }
    const cold = q.cold > 0 || still, tint = q.hurt > 0 ? "w" : cold ? "c" : "", e = pic(`foe${q.k}${tint}`, size, 1.5, (d) => k.drawBody(d, q.k), tint === "w" ? "#ffffff" : tint ? ramps[0][3] : "", tint === "w" ? 0.5 : 0.45), flap = fly ? 0.72 + 0.28 * Math.abs(Math.sin(q.t * 13)) : 1 + (still ? 0 : Math.sin(t * 2) * 0.05); put(c, e, x, y, R * 1.5, still ? 0 : Math.sin(t) * 0.07, face * flap, 1);
    if (q.mark > 0) { c.strokeStyle = ramps[3][2]; c.lineWidth = 0.05; c.beginPath(); c.arc(x, y, R * 1.25, clock * 5, clock * 5 + 4); c.stroke(); }
    if (q.hp < q.max) { const w = Math.max(0.46, R * 1.7), v = y - R * 1.35; c.fillStyle = "#10121E"; c.fillRect(x - w / 2 - 0.03, v - 0.03, w + 0.06, 0.14); c.fillStyle = q.hp > q.max * 0.5 ? ramps[1][2] : q.hp > q.max * 0.25 ? ramps[4][2] : ramps[2][2]; c.fillRect(x - w / 2, v, (w * q.hp) / q.max, 0.08); }
  }
  /** Beams, bolts and shells. */
  function fire(c: CanvasRenderingContext2D, dt: number) {
    const beam = (ax: number, ay: number, ex: number, ey: number, v: number) => { for (const [t, m] of [[ramps[1][1], 2.2], [ramps[1][2], 1.3], ["#FFFFFF", 0.5]] as const) { c.strokeStyle = t; c.globalAlpha = m > 2 ? 0.5 : 0.95; c.lineWidth = v * m; c.lineCap = "round"; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ex, ey); c.stroke(); } c.globalAlpha = 1; };
    for (const b of s.built) { if (b.k !== r.LANCE || !b.on) continue; const q = s.foes.find((z) => z.id === b.on); if (!q || q.hp <= 0) continue; const [x, y] = at(b.pad), w = 0.05 + b.heat * 0.045; beam(x + Math.cos(b.a) * 0.45, y - 0.08 + Math.sin(b.a) * 0.45, q.x + 0.5, q.y + 0.4, w); if (b.form === 1) { let m = 2; for (const z of s.foes) if (m && z !== q && z.hp > 0 && Math.hypot(z.x - q.x, z.y - q.y) < 1.5) { m--; beam(q.x + 0.5, q.y + 0.4, z.x + 0.5, z.y + 0.4, w * 0.6); } } if (!ready && Math.random() < 0.15) splash(q.x + 0.5, q.y + 0.4, 1, 1, 3); }
    for (const a of arcs) { a.t += dt * 5; c.globalAlpha = Math.max(0, 1 - a.t); c.lineJoin = "round"; c.beginPath(); a.p.forEach(([x, y], i) => { const px = x + 0.5, py = y + (i ? 0.4 : -0.05); if (!i) { c.moveTo(px, py); return; } const [ox, oy] = a.p[i - 1], sx = ox + 0.5, sy = oy + (i > 1 ? 0.4 : -0.05); for (let m = 1; m < 4; m++) c.lineTo(sx + ((px - sx) * m) / 4 + Math.sin(m * 9 + x * 7) * 0.14, sy + ((py - sy) * m) / 4 + Math.cos(m * 7 + y * 5) * 0.14); c.lineTo(px, py); }); c.strokeStyle = ramps[3][1]; c.lineWidth = 0.15; c.stroke(); c.strokeStyle = "#fff"; c.lineWidth = 0.055; c.stroke(); } if (arcs.length) arcs = arcs.filter((a) => a.t < 1); c.globalAlpha = 1;
    for (const q of s.flying) { const t = Math.min(1, q.t / Math.max(0.01, q.long)), x = q.x + (q.tx - q.x) * t + 0.5, y = q.y + (q.ty - q.y) * t + 0.45; if (q.k === r.DART) put(c, pic("dart", 0.2, 1.6, (d) => { k.poly(d, ramps[2][1], [[1.4, 0], [0, 0.42], [-1.4, 0], [0, -0.42]]); k.poly(d, ramps[2][3], [[1.1, 0], [0, 0.18], [-0.7, 0], [0, -0.18]]); }), x, y, 0.2 * 1.6, Math.atan2(q.ty - q.y, q.tx - q.x)); else { c.fillStyle = "rgba(6,10,20,.3)"; c.beginPath(); c.ellipse(x, y, 0.13, 0.07, 0, 0, 7); c.fill(); put(c, pic("shell", 0.2, 1.15, (d) => k.stone(d, ramps[4], k.ring(8, 1), [0, 0], 0.5, 0.1)), x, y - Math.sin(t * 3.14) * 1.1, 0.2, t * 7); } }
  }
  function top(c: CanvasRenderingContext2D, u: number, ink: string, rim: string, gold: string) {
    const y = 0.72, big = Math.max(18, Math.min(27, st.scale * 0.56)); put(c, coin(), 0.5, 0.54, 0.36 * (1 + coinPop * 0.18)); word(c, `${Math.round(shownCoins)}`, 0.98, y, big, u, gold, 800, rim, -1);
    word(c, s.wave ? `Wave ${s.wave}/${level.waves.length}` : `${level.waves.length} waves`, 4.4, y, Math.max(16, big * 0.82), u, ink, 800, rim); for (let i = 0; i < r.LIVES; i++) put(c, heart(i < s.lives), 8.65 - (r.LIVES - 1 - i) * 0.43, 0.54, 0.3 * (1 + (i === s.lives ? gateHit * 0.6 : 0)));
  }

  // ---- the panel under the thumb -------------------------------------------------------------------------

  type Panel = { c: CanvasRenderingContext2D; u: number; x: number; y: number; w: number; h: number; px: number; gold: string };
  const tap = (x: number, y: number, w: number, h: number, tag: string, act: () => void, off = false) => boxes.push({ x, y, w, h, act, off, tag });
  function card({ c, u }: Panel, x: number, y: number, w: number, h: number, edge: string, strong = false, off = false) { const S = api.look.scheme; c.globalAlpha = off ? 0.82 : 1; c.fillStyle = strong ? S.accent : mix(S.panel, S.light ? "#ffffff" : S.bottom, 0.15); c.strokeStyle = edge; c.lineWidth = 2 * u; c.beginPath(); c.roundRect(x, y, w, h, 10 * u); c.fill(); c.stroke(); c.globalAlpha = 1; }
  function price({ c, u, gold }: Panel, v: number, x: number, y: number, px: number, off: boolean) { const t = `${v}`, w = long(t, px, 800) * u, R = px * 0.42 * u; if (off) c.globalAlpha = 0.5; put(c, coin(), x - w / 2 - R * 0.35, y - px * 0.36 * u, R * 1.15); word(c, t, x + R * 1.1, y, px, u, off ? api.look.scheme.soft : gold, 800); c.globalAlpha = 1; }
  function wrap(t: string, size: number, most: number, u: number) { const out = [""]; for (const v of t.split(" ")) { const q = `${out[out.length - 1]} ${v}`.trim(); if (long(q, size, 600) * u > most && out[out.length - 1]) out.push(v); else out[out.length - 1] = q; } return out; }
  function panel(c: CanvasRenderingContext2D, u: number) {
    boxes = []; if (over) return; const S = api.look.scheme, b = chosen(), p: Panel = { c, u, x: wide ? 9.5 : (4 - st.left) * u, w: wide ? room : (api.width - 8) * u, y: wide ? TOP + 0.1 : TOP + r.H + 0.1, h: wide ? 11.8 : 2.35, px: Math.max(16, Math.min(19, st.scale * 0.42)), gold: S.light ? ramps[4][0] : ramps[4][2] };
    c.globalAlpha = 0.94; c.fillStyle = S.panel; c.beginPath(); c.roundRect(p.x, p.y, p.w, p.h, 12 * u); c.fill(); c.globalAlpha = 1; if (pick && b) raising(p, b); else if (pick) building(p); else waiting(p);
  }
  /** Six towers side by side. Those still to come show the level that brings them. */
  function building(p: Panel) {
    const { c, u, x, y, w, h } = p, S = api.look.scheme, gap = 5 * u, cols = !wide ? 6 : w * st.scale > 330 ? 3 : 2, rows = 6 / cols, cw = (w - gap * (cols + 1)) / cols, ch = (h - gap * (rows + 1)) / rows;
    for (let i = 0; i < 6; i++) {
      const cx = x + gap + (i % cols) * (cw + gap), cy = y + gap + Math.floor(i / cols) * (ch + gap), mid = cx + cw / 2, known = level.towers.includes(i), cost = r.price(i, 0), off = !known || s.coins < cost, hue = ramps[k.TINT[i]], named = long(NAMES[i], 16) * u < cw - 2 * u && ch * st.scale > 76; card(p, cx, cy, cw, ch, known ? mix(S.panel, hue[S.light ? 1 : 2], off ? 0.35 : 0.85) : S.line, false, off);
      if (!known) { word(c, "Level", mid, cy + ch * 0.46, 16, u, S.soft, 600); word(c, `${r.TOWERS[i].from}`, mid, cy + ch * 0.46 + 20 * u, 18, u, S.soft, 800); continue; }
      const R = Math.min(cw * 0.38, ch * (named ? 0.25 : 0.32)); c.globalAlpha = off ? 0.45 : 1; put(c, whole(i, 0), mid, cy + R * 1.1 + 2 * u, R * 1.25); c.globalAlpha = 1; if (named) word(c, NAMES[i], mid, cy + R * 2.1 + 18 * u, 16, u, off ? S.soft : S.text, 700); if (wide) wrap(SAYS[i], 16, cw - 8 * u, u).slice(0, ch * st.scale > 125 ? 2 : 0).forEach((t, z) => word(c, t, mid, cy + R * 2.1 + (37 + z * 17) * u, 16, u, S.soft, 600)); price(p, cost, mid, cy + ch - 7 * u, 17, off); tap(cx, cy, cw, ch, `build${i}`, () => build(i), off);
    }
  }
  /** The chosen tower: what it is, selling it, and one or two ways up. */
  function raising(p: Panel, b: r.Built) {
    const { c, u, x, y, w, h, px, gold } = p, S = api.look.scheme, L = !!S.light, line = px * 1.22 * u, left = x + 10 * u, i = r.index(b), tw = wide ? w - 20 * u : w * 0.36, small = h * st.scale < 88, ty = wide ? y + 2.9 : y + 6 * u + line; if (wide) put(c, whole(b.k, i), x + w / 2, y + 1.2, 0.95 * 1.25);
    word(c, b.form ? FORMS[b.k][b.form - 1][0] : `${NAMES[b.k]} ${b.lv}`, left, ty, px + 2, u, S.text, 800, "", -1); if (!small) word(c, wide ? (b.form ? FORMS[b.k][b.form - 1][1] : SAYS[b.k]) : b.form ? HINTS[b.k][b.form - 1] : BRIEF[b.k], left, ty + 18 * u, 16, u, S.soft, 600, "", -1);
    const sw = wide ? w - 20 * u : tw, sh = Math.min(40 * u, h * 0.42), sy = y + h - sh - 6 * u; card(p, left - 3 * u, sy, sw, sh, S.line); word(c, `${b.age < 6 ? "Undo" : "Sell"} +${r.refund(b)}`, left - 3 * u + sw / 2, sy + sh / 2 + 6 * u, 17, u, S.text, 700); tap(left - 3 * u, sy - 3 * u, sw, sh + 9 * u, "sell", sell);
    const cost = r.next(b), off = s.coins < cost, ways = b.form ? 0 : b.lv === r.TOP ? 2 : 1, gap = 6 * u, ux = wide ? x + 8 * u : x + tw + 18 * u, uw = wide ? w - 16 * u : x + w - ux - 7 * u, cw = wide ? uw : (uw - gap * (ways - 1)) / Math.max(1, ways), ch = wide ? 2.6 : h - 13 * u;
    if (!ways) { word(c, "As strong as it gets", ux + uw / 2, wide ? y + 6 : y + h / 2 + 6 * u, 17, u, gold, 700); return; }
    for (let q = 0; q < ways; q++) {
      const cx = wide ? ux : ux + q * (cw + gap), cy = wide ? y + 4.6 + q * (ch + gap) : y + 7 * u, a = ways === 2 ? FORMS[b.k][q][0] : `Level ${b.lv + 1}`, t = ways === 1 ? GAINS[b.k] : wide ? FORMS[b.k][q][1] : HINTS[b.k][q], flat = ways === 1 || wide, high = ch * st.scale, R = flat ? Math.min(ch * 0.36, 0.8) : Math.max(0, Math.min((high - 62) * 0.36 * u, cw * 0.3)), mid = flat ? (cx + R * 2.5 + cx + cw) / 2 : cx + cw / 2; card(p, cx, cy, cw, ch, ways === 2 ? gold : mix(S.panel, ramps[k.TINT[b.k]][L ? 1 : 2], 0.85), false, off);
      c.globalAlpha = off ? 0.5 : 1; if (R * st.scale > 8) put(c, whole(b.k, ways === 2 ? 3 + q : b.lv), flat ? cx + R * 1.35 : mid, flat ? cy + ch / 2 : cy + R * 1.15 + 2 * u, R * 1.25); c.globalAlpha = 1; let yy = flat ? cy + Math.max(20 * u, ch * 0.32) : cy + Math.max(5 * u, R * 2.2) + 17 * u; word(c, a, mid, yy, flat ? px : 17, u, off ? S.soft : S.text, 800); const lines = Math.floor((cy + ch - yy - 26 * u) / (17 * u)); wrap(t, 16, (flat ? cw - R * 2.6 : cw) - 6 * u, u).slice(0, Math.max(0, Math.min(2, lines))).forEach((v) => { yy += 18 * u; word(c, v, mid, yy, 16, u, S.soft, 600); }); price(p, cost, mid, cy + ch - 8 * u, flat ? 19 : 17, off); tap(cx, cy, cw, ch, `raise${q + 1}`, () => raise(ways === 2 ? q + 1 : 0), off);
    }
  }
  /** Nothing chosen: who comes next, and a button to send them. */
  function waiting(p: Panel) {
    const { c, u, x, y, w, h, px, gold } = p, S = api.look.scheme, line = px * 1.22 * u, left = x + 10 * u, first = s.wave === 0, can = !first || s.built.length > 0;
    if (s.wave >= level.waves.length) { const v = wide ? y + 2 : y + h / 2 - 4 * u; word(c, "The last wave is out", x + w / 2, v, px + 1, u, S.text, 800); word(c, "Tap a tower to strengthen it", x + w / 2, v + line, 16, u, S.soft, 600); return; }
    const bw = wide ? w - 20 * u : Math.max(104 * u, w * 0.27), bh = wide ? Math.max(1.5, 48 * u) : h - 16 * u, hx = wide ? x + 10 * u : x + w - bw - 8 * u, hy = wide ? y + h - bh - 10 * u : y + 8 * u, extra = r.bonus(s), mid = hy + bh / 2; card(p, hx, hy, bw, bh, can ? S.accent : S.line, can); word(c, first ? "Start" : "Send now", hx + bw / 2, mid + (first && can ? 6 : -3) * u, 19, u, can ? S.onAccent : S.soft, 800); if (!first) word(c, `+${extra} coins`, hx + bw / 2, mid + 14 * u, 16, u, S.onAccent, 700); else if (!can) word(c, "build first", hx + bw / 2, mid + 19 * u, 16, u, S.soft, 600); tap(hx, hy, bw, bh, "send", send, !can);
    if (!first) { c.fillStyle = S.onAccent; c.globalAlpha = 0.4; c.fillRect(hx + 10 * u, hy + bh - 6 * u, (bw - 20 * u) * Math.max(0, Math.min(1, s.wait / (n === 1 ? 12 : 17))), 3 * u); c.globalAlpha = 1; }
    const ty = wide ? y + 0.8 : y + 7 * u + line * 0.85, begin = first && !s.built.length; word(c, begin ? "Tap a pad to build" : first ? "First to come" : "Next to come", left, ty, px, u, begin ? gold : S.text, 800, "", -1); const sum = new Map<number, number>(); for (const [q, m] of level.waves[s.wave].list) sum.set(q, (sum.get(q) ?? 0) + m);
    const list = [...sum], cw = wide ? w - 20 * u : Math.min(w, (w - bw - 26 * u) / list.length), R = wide ? Math.min(0.55, (h - 4) / list.length / 3.4) : Math.min(0.36, h * 0.17), rows = wide ? (h - bh - 1.6) / Math.max(3, list.length) : 0;
    list.forEach(([q, m], i) => { const cx = (wide ? left : left + cw * i) + R * 1.15, cy = wide ? y + 1.1 + R * 1.3 + i * rows : ty + 12 * u + R * 1.05; put(c, body(q), cx, cy, R * 1.5); word(c, `×${m}`, cx + R * 1.4, cy + 6 * u, px, u, S.text, 800, "", -1); const tx = wide ? cx + R * 1.4 + 44 * u : left + cw * i, yy = wide ? cy + 6 * u : cy + R + 15 * u, room = wide ? 1 : Math.floor((y + h - yy + 8 * u) / (17 * u)); wrap(wide ? ABOUT[q] : SHORT[q], 16, wide ? cw - R * 2.6 - 44 * u : cw - 4 * u, u).slice(0, Math.max(0, wide ? Math.min(3, Math.floor(rows / (17 * u))) : room)).forEach((v, z) => word(c, v, tx, yy + z * 17 * u, 16, u, S.soft, 600, "", -1)); });
  }

  // ---- play --------------------------------------------------------------------------------------------

  function tools() {
    api.tools([{ icon: "next", label: fast ? "Speed ×2" : "Speed ×1", strong: fast, act: () => { fast = !fast; api.sound("select"); tools(); st.wake(); } }]);
    api.power({ icon: "hammer", label: "Tremor", need: 14, act: (spend) => { if (over || ready || !s.foes.length) return; spend(); for (const q of s.foes) { q.stun = Math.max(q.stun, q.k === r.GIANT ? 1.2 : 2.6); q.hp = Math.max(1, q.hp - q.max * (q.k === r.GIANT ? 0.12 : 0.3)); q.hurt = 0.15; splash(q.x + 0.5, q.y + 0.5, 4, 3, 5); } ringAt(4.5, 6, 9, 4, 0.7, true); st.shake(0.9); api.tone("boom", 0.6); api.buzz(30); st.wake(); } });
  }
  function build(i: number) { if (!pick) return; const p = pick.pad; if (!r.build(s, p, i)) { api.sound("blocked"); return; } const [x, y] = at(p); splash(x, y, k.TINT[i], 10, 4); ringAt(x, y, 1, k.TINT[i]); api.tone("land", 1.2); api.tone("power", 1.4, 0.4); api.buzz(12); pickT = 0; idle = 0; save(); }
  function raise(form: number) { const b = chosen(); if (!b) return; if (!r.raise(s, b, form)) { api.sound("blocked"); return; } const [x, y] = at(b.pad), [hx, hy] = host(x, y); splash(x, y, k.TINT[b.k], form ? 22 : 12, 5); ringAt(x, y, form ? 2.2 : 1.3, form ? 4 : k.TINT[b.k], 0.5); api.tone("power", 1 + b.lv * 0.12 + (form ? 0.3 : 0), 0.8); api.buzz(form ? 20 : 12); if (form) { api.burst(hx, hy, k.TINT[b.k], 1.1); api.say(FORMS[b.k][form - 1][0], hx, hy - 40, 4); api.reward(k.TINT[b.k], 1, hx, hy); } pickT = 0; idle = 0; save(); }
  function sell() { const b = chosen(); if (!b) return; const [x, y] = at(b.pad); r.sell(s, b); splash(x, y, 7, 8, 4); api.sound("undo"); pick = null; coinPop = 1; save(); }
  function send() { if (s.wave === 0 && !s.built.length) { api.sound("blocked"); return; } pick = null; ev.length = 0; r.call(s, level, ev); for (const e of ev) heard(e); idle = 0; api.buzz(10); }
  const finish = () => { over = true; pick = null; boxes = []; };
  function win() {
    finish(); const [x, y] = host(4.5, 10.8), clean = s.leaked === 0; api.burst(x, y, 6, 2); ringAt(4.5, 11, 6, 6, 0.9, true); api.sound("surge"); call(clean ? "Not one got through" : "The gate holds"); if (clean) api.reward(6, 3, x, y);
    timer = window.setTimeout(() => { timer = 0; api.end({ won: true, title: clean ? "Not one got through" : "The gate holds", perfect: clean, figures: [["Burst", `${s.kills}`], ["Got through", `${s.leaked}`], ["Time", `${Math.floor(s.t / 60)}:${`${Math.floor(s.t % 60)}`.padStart(2, "0")}`]] }); }, 750);
  }
  /** Says what would have helped against whoever got in. */
  function lose() {
    const q = s.foes.reduce((a, b) => (b.hp <= 0 && b.d > a.d ? b : a), s.foes[0])?.k ?? 0, help: Record<number, string> = { [r.MOTH]: "Burst cannot reach moths. Dart, Arc and Lance can.", [r.SHELL]: "Big hits get through armour: Burst, Lance or a Needle.", [r.SLICK]: "Slicks cannot be slowed. Hit them hard at a bend.", [r.GIANT]: "Lance burns hotter the longer it holds a giant." };
    finish(); api.tone("lose"); splash(4.5, 11, 6, 30, 8); st.shake(0.8);
    timer = window.setTimeout(() => { timer = 0; api.end({ won: false, title: "The gate fell", text: help[q] ?? "Towers at a bend reach them twice.", figures: [["Wave", `${s.wave} of ${level.waves.length}`], ["Burst", `${s.kills}`]], more: { label: "Mend the gate", act: () => { r.rescue(s); over = false; ready = true; save(); api.sound("surge", 0.6); st.wake(); } } }); }, 650);
  }
  const down = (e: PointerEvent) => {
    if (over || api.paused || e.button > 0) return; st.wake(); const [x, y] = st.toWorld(e); if (ready) { ready = false; api.sound("select"); return; }
    const b = boxes.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h); if (b) { if (b.off) { api.sound("blocked"); api.buzz(6); } else b.act(); return; }
    if (wide ? x > 9.3 : y > TOP + r.H + 0.1) return; let best = -1, near = 0.85; level.pads.forEach((_, i) => { const [a, c] = at(i), d = Math.hypot(a - x, c - y + TOP); if (d < near) { near = d; best = i; } }); if (best < 0 || pick?.pad === best) pick = null; else { pick = { pad: best }; api.sound("select"); api.buzz(6); } pickT = 0;
  };
  const key = (e: KeyboardEvent) => { if (over || api.paused || (e.target as Element).closest?.("button")) return; const v = +e.key, b = chosen(); if (e.key === " ") { e.preventDefault(); if (ready) ready = false; else send(); } else if (pick && v >= 1 && v <= 6) { if (!b) { if (level.towers.includes(v - 1)) build(v - 1); } else if (v < 3) raise(b.lv === r.TOP ? v : 0); } else return; st.wake(); };
  st.canvas.addEventListener("pointerdown", down); addEventListener("keydown", key);

  const mind = bot(r, level); let lifted = true, lastTap = 0;
  /** Where a good player would tap next. */
  function next(): [number, number] | null {
    if (over) return null; const spot = (tag: string): [number, number] | null => { const b = boxes.find((q) => q.tag === tag && !q.off); return b ? st.toHost(b.x + b.w / 2, b.y + b.h / 2) : null; }, pad = (i: number) => { const [x, y] = at(i); return host(x, y); }; if (ready) return host(4.5, 5.5);
    const p = mind.plan(s); if (p && s.coins >= mind.cost(s, p)) { const i = "build" in p ? p.build[0] : s.built[p.raise].pad; if (pick?.pad !== i) return pad(i); const t = spot("build" in p ? `build${p.build[1]}` : `raise${p.form || 1}`); if (t) return t; }
    if (pick) return pad(pick.pad); if (s.wave === 0 || (s.wave < level.waves.length && ((!s.foes.length && !s.queue.length) || idle > 7))) return spot("send"); if (idle < 7) return null; idle = 0; return st.toHost(4.5, 0.4);
  }
  tools(); shape();
  if (!s.built.length && !s.wave && n > 1) { const t = r.TOWERS.findIndex((q) => q.from === n), m = r.KINDS.findIndex((q, i) => q.from === n && i < r.CRUMB); if (t >= 0) call(`New: ${NAMES[t]}`, SAYS[t], 3.2); else if (m >= 0) call(`New: ${CREATURES[m]}`, ABOUT[m], 3.2); }
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", key); st.destroy(); ground.remove(); }, resize: shape, relook: shape,
    demo(): Gesture | null { const p = next(); return p && [p]; },
    /** One tap at a time, no faster than a thumb. */
    pilot() { if (!lifted) { lifted = true; return null; } const now = performance.now(); if (now - lastTap < 220) return null; const p = next(); if (p) { lifted = false; lastTap = now; } return p; },
  };
}
