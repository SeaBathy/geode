// Crystal Pinball: lights, sound and touch. The rules and the table's shape are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, mix, ramps } from "../../art";
import { apron, arrow, ARROWS, FH, FW, GEMS, pictures, SEATS, type Set as Pictures, table } from "./art";
import * as r from "./rules";
import { PinScene } from "./scene";

const { abs, cos, floor, hypot, max, min, PI, sin } = Math;
type C = CanvasRenderingContext2D;
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; g: number }
interface Ring { x: number; y: number; t: number; size: number; g: number }
const num = (n: number) => n.toLocaleString("en-GB");
/** A quick tap still counts as a press this long. */
const LEAST = 0.07;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? structuredClone(api.saved) : r.begin(floor(api.random() * 2 ** 31));
  /** Nothing moves until a touch: after a pause and after a rescue. */
  let wait = s.t > 0, over = false, timer = 0, saveIn = 4, clock = 0, warm = 1, show = 0, showGem = 4, message = "", messageTime = 0, shown = "", mile = floor(s.score / 100000);
  let art: Pictures | null = null, lid: HTMLCanvasElement | null = null, backKey = "", bits: Bit[] = [], rings: Ring[] = [], plunger = 0;
  const bump = [0, 0, 0], sling = [0, 0], trails = new WeakMap<r.Ball, number[]>(), [under, uc] = canvas(1, 1), touches = new Map<number, number>(), keys = new Set<string>(), since = [-9, -9, -9];
  const at = (x: number, y: number) => st.toHost(x + 0.1, y);

  const burst = (x: number, y: number, g: number, n: number, v = 5) => { for (let i = 0; i < (api.look.calm ? n / 3 : n) && bits.length < 120; i++) { const a = Math.random() * 2 * PI, q = v * (0.3 + Math.random()); bits.push({ x, y, vx: cos(a) * q, vy: sin(a) * q - 1, t: 0, life: 0.35 + Math.random() * 0.35, size: 0.06 + Math.random() * 0.1, g }); } };
  const ring = (x: number, y: number, g: number, size: number) => { rings.push({ x, y, t: 0, size, g }); };
  const tell = (text: string, time = 2.2) => { message = text; messageTime = time; };
  const party = (g: number, time = 1) => { show = time; showGem = g; };

  const emit: r.Emit = (what, x, y, n) => {
    const say = (text: string, g: number, up = 0.6) => api.say(text, ...at(x, y - up), g);
    switch (what) {
      case "wall": api.tone("bounce", 0.55, min(0.35, n / 60)); break;
      case "post": api.tone("hit", 1.4, 0.4); break;
      case "bumper": { const i = s.lit[0]; bump[i] = 1; api.tone("bounce", 1.1 + i * 0.22); api.note([0, 4, 7][i] + min(12, s.bumps % 12), 160, 0.35); api.buzz(6); ring(x, y, i === 2 ? 4 : 2, 1.2); burst(x, y, i === 2 ? 4 : 2, 4, 6); break; }
      case "sling": sling[x > r.MID ? 1 : 0] = 1; api.tone("hit", 1.5, 0.7); api.buzz(6); break;
      case "flip": api.tone("land", 1.8, 0.55); api.buzz(5); break;
      case "drop": api.tone("hit", 1.1, 0.9); api.note(7 + 2 * (3 - s.drops.filter(Boolean).length), 200, 0.5); burst(x, y, 4, 10); api.buzz(8); break;
      case "open": api.tone("power", 0.8); ring(r.MID, 7.6, 5, 2.2); tell(n ? "Geode open: super jackpot!" : "The geode is open. Shoot it!"); break;
      case "spot": api.tone("coin", 0.8); ring(x, y, 6, 1); burst(x, y, 6, 8); break;
      case "lane": api.tone("coin", 1); ring(x, y, 6, 0.8); break;
      case "skill": api.tone("power", 1.2); say(`Skill shot ${num(n)}`, 4, -0.6); burst(x, y, 4, 16); party(4, 0.8); api.reward(4, 1, ...at(x, y)); break;
      case "mult": if (n < 0) { tell(`Round ${-n}: everything counts ${-n} times`, 4); api.sound("surge"); } else { say(`Bonus ×${n}`, 6, -0.8); api.sound("surge", 0.4); } party(6, 0.7); break;
      case "ramp": api.tone("whoosh", 1.3); break;
      case "ramped": case "loop": api.chime(min(12, 2 + s.combo * 2)); burst(x, y, 6, 10); if (s.combo < 2) say(num(n), 6); api.buzz(10); break;
      case "combo": say(`Combo ×${n}`, n > 3 ? 4 : 1); if (n === 3 || (n > 3 && n % 2 === 1)) api.reward(1, 1, ...at(x, y)); if (n > 2) party(1, 0.6); break;
      case "spin": if (n) api.tone("coin", 0.55 + (s.t % 1) * 0.1, 0.16); break;
      case "enter": api.tone("land", 0.8); api.tone("boom", 1.4, 0.5); st.shake(0.25); burst(x, y, 5, 18, 7); party(5, 1); api.buzz(16); break;
      case "goal": if (n < 0) { const g = r.GOALS[s.goal]; tell(`${g.name}!`, 2); say(g.name, GEMS[s.goal], -2); api.sound("surge", 0.6); } else { api.tone("power", 1 + 0.2 * (r.GOALS[s.goal].need - n), 0.6); ring(x, y, GEMS[s.goal], 1.5); } break;
      case "done": say(`Mission done ${num(n)}`, 4, 0.2); api.tone("power"); api.chime(12); burst(x, y, 4, 26, 8); party(4, 1.6); api.reward(4, 3, ...at(x, y)); st.slow(0.4, 260); tell(s.done === 15 ? "All four! Open the geode" : "Mission done!", 3); api.buzz(24); break;
      case "fail": tell("Time is up. Open the geode again", 2.5); api.tone("lose", 1.5, 0.4); break;
      case "multi": tell("Three balls! Ramps pay jackpots", 4); say("Multiball", 2, -2); api.sound("surge"); party(2, 2.2); st.shake(0.5); api.burst(...at(x, y), 2, 2); break;
      case "heart": tell("Heart of the cave: every shot pays!", 5); say("Heart of the cave", 5, -2); api.sound("surge"); party(5, 3); st.shake(0.7); api.burst(...at(x, y), 5, 2.4); api.reward(5, 5, ...at(x, y)); break;
      case "jackpot": say(`Jackpot ${num(n)}`, 4, 0.2); api.sound("diamond", 0.8); api.burst(...at(x, y), 4, 1.2); party(4, 1); api.reward(4, 1, ...at(x, y)); st.slow(0.4, 180); api.buzz(20); break;
      case "super": say(n > 20000 ? `Super jackpot ${num(n)}` : num(n), 4, -1.6); api.sound("diamond"); party(4, 1.6); if (n > 20000) { api.burst(...at(x, y), 4, 2); api.reward(4, 2, ...at(x, y)); st.shake(0.5); } break;
      case "launch": api.tone("shoot", 0.5, 2); api.tone("whoosh", 0.8 + n * 0.6); api.buzz(12); plunger = -0.35; break;
      case "serve": api.tone("shoot", 0.6); plunger = -0.35; break;
      case "door": if (n < 2) { api.tone("jump", 1.1); api.buzz(14); burst(x, y, 1, 14, 7); say("Kicked back", 1); } else { api.tone("power", 1.4, 0.5); say("Side gate shut", 1); ring(x, y, 1, 1); } break;
      case "saved": say("Ball saved", 6, 1.2); api.tone("power", 1.3, 0.6); break;
      case "lost": api.tone("lose", s.balls.length > 1 ? 1.6 : 1.1, s.balls.length > 1 ? 0.4 : 0.9); api.buzz(20); break;
      case "out": say(`Bonus ${num(n)}`, 7, 2.5); tell(s.lives === 1 ? "Last ball" : `${s.lives} balls left`, 3); show = 0; save(); break;
      case "extra": tell("Extra ball!", 3); api.sound("diamond"); api.reward(1, 2, ...at(x, y)); break;
      case "over": lose(n); break;
    }
  };
  const save = () => { if (s.t > 0 && !s.over) api.save(structuredClone(s)); };

  // ---- time -----------------------------------------------------------------------------------

  /** 0 left, 1 right, 2 the spring. */
  const held = (i: number) => clock - since[i] < LEAST || [...touches.values()].includes(i) || (i === 0 ? keys.has("ArrowLeft") : i === 1 ? keys.has("ArrowRight") : keys.has(" ") || keys.has("ArrowDown"));
  const hands = (): r.Hands => ({ left: held(0), right: held(1), pull: held(2) });
  const busy = () => bits.length + rings.length > 0 || show > 0 || messageTime > 0 || bump.some((v) => v > 0) || sling.some((v) => v > 0) || abs(plunger - s.pull) > 0.01;
  const st = stage(api, {
    reach: false,
    width: 10.2, height: r.H + 0.6,
    step(dt) {
      clock += dt; show = max(0, show - dt); messageTime = max(0, messageTime - dt); plunger += (s.pull - plunger) * min(1, dt * 30);
      for (let i = 0; i < 3; i++) bump[i] = max(0, bump[i] - dt * 6); for (let i = 0; i < 2; i++) sling[i] = max(0, sling[i] - dt * 8);
      if (bits.length) { for (const b of bits) { b.t += dt; b.vy += 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } bits = bits.filter((b) => b.t < b.life); }
      if (over || wait) return;
      warm = min(1, warm + dt * 1.5); r.step(s, dt * warm, hands(), emit);
      for (const b of s.balls) { let t = trails.get(b); if (!t) trails.set(b, (t = [])); if (hypot(b.vx, b.vy) > 9) { t.push(b.x, b.y); if (t.length > 28) t.splice(0, 2); } else if (t.length) t.splice(0, 2); }
      if ((saveIn -= dt) < 0) { saveIn = 4; if (!r.waiting(s)) save(); }
      api.score(s.score); const m = floor(s.score / 100000); if (m > mile) { mile = m; api.reward(m % 7, 2, ...at(r.MID, 13)); }
      const text = `Ball ${s.ball}${s.rank > 1 ? `  ·  round ${s.rank}` : ""}`; if (text !== shown) { shown = text; api.status(text); }
    },
    draw,
    sleep: () => !busy() && (over || wait || (r.waiting(s) && !s.pulling && !held(2) && s.flipA[0] + s.flipA[1] === 0)),
    paused() { touches.clear(); keys.clear(); if (over) return; save(); if (!r.waiting(s)) { wait = true; warm = 0.3; } else s.pull = 0; },
  });

  // ---- drawing --------------------------------------------------------------------------------

  function sizeUp() {
    const d = min(devicePixelRatio || 1, 2.5), px = st.scale * d, up = min(st.top / st.scale, 1.2), light = !!api.look.scheme.light, key = `${px} ${up} ${st.left} ${api.width} ${light}`; if (key === backKey) return up;
    if (art?.px !== px) art = pictures(px); backKey = key; const place = (c: C) => c.setTransform(px, 0, 0, px, (st.left + 0.1 * st.scale) * d, st.top * d);
    under.width = api.width * d; under.height = api.height * d; place(uc); table(uc, up, light); apron(uc, up);
    const tall = 2.6 + up, [e, c] = canvas(9.3 * px, tall * px); c.scale(px, px); c.translate(0, -16.2); apron(c, up); lid = e; return up;
  }
  const glow = (c: C, g: number, x: number, y: number, size: number, a: number) => { c.globalAlpha = min(1, a); c.drawImage(art!.glows[g], x - size, y - size, size * 2, size * 2); c.globalAlpha = 1; };

  let sc: PinScene | null = null;
  function draw(c: C, _: number, dt: number) {
    sc?.draw(st, api.width, api.height, s.flipA, bump, s.balls);
    const calm = api.look.calm, up = sizeUp(), A = art!, beat = calm ? 0.75 : 0.55 + 0.45 * sin(clock * 7), party = show > 0 && !calm; c.translate(0.1, 0);
    // Lights in the floor: what to shoot now.
    const multi = s.multi || s.heart > 0, want = [0, 0, 0, 0, 0], tint = [6, 1, 5, 1, 6], open = !s.drops.some(Boolean);
    if (s.goal === r.COMETS || s.heart > 0) want[0] = want[4] = beat; if (s.goal === r.RAMPS || (multi && !s.big)) want[1] = want[3] = beat; if (open) want[2] = beat; else if (s.goal < 0 && !multi) want[2] = 0.5;
    if (s.comboTime > 0 && s.combo > 0 && s.goal < 0 && !multi) for (const [w, i] of [[0, 1], [1, 3], [2, 0], [3, 4]]) if (w !== s.comboWay) want[i] = max(want[i], s.comboTime / 8);
    if (multi) tint[1] = tint[3] = 4; ARROWS.forEach((p, i) => { const flash = party ? max(0, sin(clock * 22 - i * 1.2)) : 0, v = max(want[i], flash), g = flash > want[i] ? showGem : tint[i]; if (v > 0.02) { glow(c, g, p[0], p[1], 0.95, v * 0.8); c.globalAlpha = min(1, v + 0.15); arrow(c, ...p, mix(ramps[g][2], "#ffffff", v * 0.4)); c.globalAlpha = 1; } });
    SEATS.forEach(([x, y], i) => {
      const done = !!(s.done & (1 << i)), now = s.goal === i, next = s.goal < 0 && s.next === i && !done, flash = party ? max(0, sin(clock * 18 + i * 1.5)) : 0;
      if (done || now || flash) glow(c, GEMS[i], x, y, 0.95, done ? 0.6 : max(flash, beat) * 0.8); c.globalAlpha = done ? 1 : now ? 0.55 + beat * 0.45 : next ? 0.75 : 0.45; c.drawImage(A.gems[GEMS[i]], x - 0.43, y - 0.43, 0.86, 0.86); c.globalAlpha = 1;
      if (now) { c.strokeStyle = "#fff"; c.lineWidth = 0.08; c.lineCap = "round"; c.beginPath(); c.arc(x, y, 0.53, -PI / 2, -PI / 2 + 2 * PI * min(1, s.goalTime / r.GOALS[i].time)); c.stroke(); } else if (next) { c.strokeStyle = ramps[GEMS[i]][2]; c.lineWidth = 0.05; c.beginPath(); c.arc(x, y, 0.52, 0, 7); c.stroke(); }
    });
    if (s.mult > 1) { c.fillStyle = ramps[6][2]; c.font = "700 0.62px Figtree"; c.textAlign = "center"; c.fillText(`×${s.mult}`, r.MID, 12.72); }
    // Lanes at the top.
    for (let i = 0; i < 3; i++) { const x = (r.LANES[i] + r.LANES[i + 1]) / 2, skill = s.balls.some((b) => b.fresh) && i === s.aim, v = skill ? beat : s.lanes[i] ? 0.85 : 0; if (v) glow(c, skill ? 4 : 6, x, 2.15, 0.8, v * 0.9); c.fillStyle = skill ? ramps[4][2] : s.lanes[i] ? ramps[6][2] : "rgba(0,0,0,.4)"; c.beginPath(); c.arc(x, 2.15, 0.2, 0, 7); c.fill(); }
    for (const i of [0, 1]) { // side gates and side targets
      const m = (x: number) => (i ? r.flip(x) : x); if (s.doors[i]) { glow(c, 1, m(0.52), 15.05, 0.7, 0.5); c.strokeStyle = ramps[1][2]; c.lineWidth = 0.13; c.lineCap = "round"; c.beginPath(); c.moveTo(m(0.1), 15.3); c.lineTo(m(0.94), 14.9); c.stroke(); }
      const hot = s.goal === r.SPARKS, lit = s.spots[i] || hot; if (lit) glow(c, hot ? GEMS[3] : 6, m(0.72), 10.3, 0.9, hot ? beat : 0.5); c.strokeStyle = lit ? ramps[hot ? 4 : 6][3] : ramps[6][1]; c.lineWidth = 0.24; c.lineCap = "round"; c.beginPath(); c.moveTo(m(0.44), 9.95); c.lineTo(m(0.8), 10.73); c.stroke();
      const a = cos(s.spin[i]), y = 6.6, h = max(0.04, abs(a) * 0.3); c.fillStyle = s.spinV[i] ? ramps[4][a > 0 ? 2 : 1] : ramps[4][1]; c.fillRect(m(0.5) - 0.34, y - h, 0.68, h * 2); c.strokeStyle = ramps[7][1]; c.lineWidth = 0.04; c.beginPath(); c.moveTo(m(0.06), y); c.lineTo(m(0.96), y); c.stroke();
      if (sling[i]) { glow(c, 5, m(2.4), 13.8, 1.3, sling[i]); c.strokeStyle = ramps[2][3]; c.lineWidth = 0.16; c.beginPath(); c.moveTo(m(1.82), 12.85); c.quadraticCurveTo(m(2.34 + sling[i] * 0.3), 13.87 - sling[i] * 0.14, m(2.86), 14.9); c.stroke(); }
    }
    // The geode and its door.
    if (open || s.balls.some((b) => b.held > 0)) glow(c, 5, r.MID, 7.5, 1.5, 0.55 + beat * 0.4); c.globalAlpha = open ? 1 : 0.6; c.drawImage(A.heart, r.MID - 1.02, 6.4, 2.04, 2.04); c.globalAlpha = 1;
    for (let i = 0; i < 3; i++) if (s.drops[i]) { const x = r.MID - 0.9 + i * 0.63; c.fillStyle = ramps[4][0]; c.beginPath(); c.roundRect(x - 0.02, 8.27, 0.58, 0.24, 0.07); c.fill(); c.fillStyle = ramps[4][2]; c.beginPath(); c.roundRect(x - 0.02, 8.22, 0.58, 0.15, 0.06); c.fill(); }
    s.drops.forEach((v, i) => { if (!v) { c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(r.MID - 0.9 + i * 0.63, 8.3, 0.54, 0.08); } });

    for (const d of r.discs) if (d.k === r.BUMPER) { const v = bump[d.id], k = 1 + v * 0.12, hot = s.goal === r.STORM; if (v || hot || party) glow(c, d.id === 2 ? 4 : 2, d.x, d.y, 1.35, max(v, hot ? beat * 0.8 : 0, party ? 0.4 : 0)); if (!sc) c.drawImage(A.bumpers[d.id], d.x - 0.75 * k, d.y - 0.75 * k, 1.5 * k, 1.5 * k); if (v > 0.3) { c.globalAlpha = v * 0.6; c.fillStyle = "#fff"; c.beginPath(); c.arc(d.x, d.y, 0.42, 0, 7); c.fill(); c.globalAlpha = 1; } }
    if (s.balls.some((b) => b.fresh)) { const p = r.discs.find((d) => d.k === r.STOP)!; c.fillStyle = ramps[6][2]; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(p.x - 0.05, p.y - 0.06, 0.07, 0, 7); c.fill(); }
    // The flap over the launch lane, and the spring in it.
    c.strokeStyle = ramps[7][1]; c.lineWidth = 0.07; c.lineCap = "round"; c.beginPath(); c.moveTo(r.RIGHT, 5.05); c.lineTo(9.7, 3.78); c.stroke();
    const py = 17.06 + plunger * 0.75; c.strokeStyle = ramps[7][0]; c.lineWidth = 0.06; c.beginPath(); for (let i = 0; i <= 10; i++) c.lineTo(9.61 + (i % 2 ? 0.2 : -0.2), py + 0.14 + ((18.4 - py) * i) / 10); c.stroke(); c.fillStyle = ramps[2][1]; c.beginPath(); c.roundRect(9.34, py, 0.54, 0.2, 0.08); c.fill(); c.fillStyle = ramps[2][2]; c.fillRect(9.38, py + 0.02, 0.46, 0.06);
    if (!sc) for (const i of [0, 1]) { c.save(); c.translate(i ? r.flip(r.FLIP.x) : r.FLIP.x, r.FLIP.y); if (i) c.scale(-1, 1); c.save(); c.translate(0.08, 0.14); c.rotate(r.angle(s.flipA[i])); c.globalAlpha = 0.4; c.fillStyle = "#03010F"; c.beginPath(); c.roundRect(-0.22, -0.2, r.FLIP.len + 0.36, 0.4, 0.2); c.fill(); c.globalAlpha = 1; c.restore(); c.rotate(r.angle(s.flipA[i])); c.drawImage(A.flipper, -0.4, -0.4, FW, FH); c.restore(); }
    if (s.saver > 0 && (s.saver > 3 || beat > 0.6 || calm)) { glow(c, 6, r.MID, 16.95, 0.8, 0.7); c.strokeStyle = ramps[6][2]; c.lineWidth = 0.1; c.beginPath(); c.arc(r.MID, 16.55, 0.62, 0.5, PI - 0.5); c.stroke(); }

    const ball = (b: r.Ball, size = 1) => {
      const t = trails.get(b); if (t && t.length > 6 && !calm) { c.lineCap = "round"; c.strokeStyle = multi ? ramps[4][2] : ramps[6][2]; for (const [from, a, w] of [[0, 0.14, 0.2], [0.5, 0.2, 0.34]]) { c.globalAlpha = a; c.lineWidth = w; c.beginPath(); for (let i = floor((t.length * from) / 2) * 2; i < t.length; i += 2) c.lineTo(t[i], t[i + 1]); c.stroke(); } c.globalAlpha = 1; }
      if (sc) return; if (b.rail < 0) c.drawImage(A.shadow, b.x - 0.27, b.y - 0.2, 0.7, 0.7); c.drawImage(A.ball, b.x - 0.3 * size, b.y - 0.3 * size, 0.6 * size, 0.6 * size);
    };
    for (const b of s.balls) if (b.rail < 0) ball(b);
    // Only where there is glass: a whole sheet would be slow.
    for (const [x, y, w, h] of [[0, 4.3, 2.6, 4.2], [0, 8.5, 1.9, 4.4], [6.7, 4.3, 2.6, 4.2], [7.4, 8.5, 1.9, 4.4]]) c.drawImage(A.glass, x * A.px, y * A.px, w * A.px, h * A.px, x, y, w, h);
    for (const b of s.balls) if (b.rail >= 0) ball(b, 1.12);
    if (s.balls.some((b) => b.y > 15.8 && !b.lane)) c.drawImage(lid!, 0, 16.2, 9.3, 2.6 + up);

    for (const o of rings) { o.t += dt * 3; c.globalAlpha = max(0, 1 - o.t); c.strokeStyle = ramps[o.g][2]; c.lineWidth = 0.16 * (1 - o.t * 0.7); c.beginPath(); c.arc(o.x, o.y, o.size * (0.4 + 0.6 * (1 - (1 - min(1, o.t)) ** 3)), 0, 7); c.stroke(); } rings = rings.filter((o) => o.t < 1);
    for (const b of bits) { c.globalAlpha = min(1, (1 - b.t / b.life) * 2); c.fillStyle = ramps[b.g][2]; const a = b.t * 9 + b.size * 50, u = cos(a) * b.size, v = sin(a) * b.size; c.beginPath(); c.moveTo(b.x + u * 1.6, b.y + v * 1.6); c.lineTo(b.x - v * 0.6, b.y + u * 0.6); c.lineTo(b.x - u, b.y - v); c.fill(); } c.globalAlpha = 1;

    // The display.
    const idle = r.waiting(s), text = wait && !over ? "Touch to carry on" : messageTime > 0 ? message : idle ? (s.pulling ? "Let go!" : "Hold, then let go to launch") : s.heart > 0 ? `Every shot pays: ${Math.ceil(s.heart)}` : s.multi ? (s.big ? "Super jackpot in the geode" : `Ramps pay ${num(s.jackpot * s.rank)}`) : s.goal >= 0 ? `${r.GOALS[s.goal].text}: ${s.goalLeft} more` : open ? "Shoot the open geode" : "Hit the three gold targets";
    c.font = "700 0.56px Figtree"; c.textAlign = "center"; c.fillStyle = messageTime > 0 ? ramps[4][2] : "#F1ECFF"; c.fillText(text, r.MID, 18.25 + min(up, 0.5) * 0.5);
    for (let i = 0; i < s.lives - 1; i++) c.drawImage(A.ball, 0.2 + i * 0.5, 16.75, 0.44, 0.44);
  }

  // ---- touch ----------------------------------------------------------------------------------

  function press(i: number) { if (over || api.paused) return false; st.wake(); if (r.waiting(s)) i = 2; if (wait) { wait = false; api.tone("whoosh"); } since[i] = clock; return true; }
  const down = (e: PointerEvent) => { if (e.button > 0) return; const b = st.canvas.getBoundingClientRect(), i = e.clientX < b.x + b.width / 2 ? 0 : 1, spring = r.waiting(s); if (press(i)) { touches.set(e.pointerId, spring ? 2 : i); st.canvas.setPointerCapture(e.pointerId); } };
  const lift = (e: PointerEvent) => { touches.delete(e.pointerId); st.wake(); };
  const key = (e: KeyboardEvent) => {
    if (e.type === "keyup") { keys.delete(e.key); st.wake(); return; }
    if (!["ArrowLeft", "ArrowRight", "ArrowDown", " "].includes(e.key) || (e.target as Element).closest?.("button")) return; e.preventDefault(); if (e.repeat) return;
    if (press(e.key === "ArrowLeft" ? 0 : e.key === "ArrowRight" ? 1 : 2)) keys.add(r.waiting(s) ? " " : e.key);
  };
  under.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"; st.canvas.style.position = "relative"; api.host.prepend(under);
  // Rails, posts, bumpers, flippers and the ball in real 3D where the phone can draw them.
  sc = PinScene.make(api.host, st.canvas, 10.2, 19);
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift); addEventListener("keydown", key); addEventListener("keyup", key);

  function lose(bonus: number) {
    over = true; st.shake(0.4); touches.clear();
    timer = window.setTimeout(() => api.end({ won: false, title: "Last ball gone", figures: [["Last bonus", num(bonus)], ["Best combo", `×${s.bestCombo}`], ["Missions", `${GEMS.filter((_, i) => s.done & (1 << i)).length + (s.rank - 1) * 4}`]], more: { label: "One more ball", act: () => { r.rescue(s); over = false; wait = false; save(); api.sound("surge", 0.6); st.wake(); } } }), 650);
  }
  if (s.score) api.score(s.score);

  let side = -1, till = 0, told = 0;
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", key); removeEventListener("keyup", key); under.remove(); sc?.destroy(); st.destroy(); }, resize: st.resize, relook: st.wake,
    pilot() {
      const spot = (i: number): [number, number] => [api.width * (i ? 0.75 : 0.25), api.height * 0.8];
      if (over) return null; if (r.waiting(s)) { side = -1; return s.pull < 0.5 ? spot(1) : null; } if (wait) return spot(1);
      if (clock < till && side >= 0) return spot(side); if (side >= 0) { side = -1; return null; }
      for (const i of [0, 1]) if (r.wanted(s, i, 0.035, 1.05)) { side = i; till = clock + 0.15; return spot(i); } return null;
    },
    demo(): Gesture | null {
      if (over || api.paused) return null; const tap = (i: number): Gesture => { told = clock; return [[api.width * (i ? 0.75 : 0.25), api.height * 0.8]]; };
      if (wait || r.waiting(s)) return tap(1); for (const i of [0, 1]) if (r.wanted(s, i, 0.07, 0.8)) return tap(i);
      // While the ball is up there, a flipper moves the lights of the top lanes along.
      return clock - told > 3 ? tap(s.lanes[2] ? 1 : 0) : null;
    },
  };
}
