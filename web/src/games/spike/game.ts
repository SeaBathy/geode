// Shard Throw: drawing and touch. rules.ts moves everything, paint.ts makes the pictures.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemCanvas, mix, ramps } from "../../art";
import { cornerSprite, crack, haloSprite, shardSprite, wheelSprite } from "./paint";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
const W = 12, X = W / 2, R = 3.3, LOOP = r.TAU, HUES = [3, 1, 2, 0, 5, 6, 4, 7], HEAT = [7, 6, 4, 5, 2], PRIZE = { gem: 4, frost: 6, sweep: 2, ward: 7 }, SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const CHARM: Record<r.Charm, [gem: number, name: string, does: string]> = {
  ward: [7, "Ward", "Forgives one clash"], slim: [6, "Slim shards", "They need less room"], light: [1, "Brittle wheels", "One shard fewer each"], calm: [0, "Slow wheels", "All turn a tenth slower"],
  greed: [4, "Prize hunter", "Prizes pay double"], ember: [2, "Ember", "Heat lasts longer"], dare: [5, "Daredevil", "Close landings pay double"], gold: [3, "Gold fever", "More golden wheels"],
};
const TRICK: Record<r.Trick, string> = { twist: "Every hit turns it round", mirror: "Every shard gets a twin", plates: "Plates block the way", thorns: "It grows thorns", veil: "It hides its shards" };
interface Loose { x: number; y: number; vx: number; vy: number; a: number; spin: number; t: number; kind: "shard" | "gem" | "chip"; g: number; size: number }
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? copy(api.saved) : r.begin(Math.floor(api.random() * 2 ** 31)), over = false, timer = 0;
  /** Waits for a touch: at the start, after a pause and after a rescue. */
  let ready = true;
  let kick = 0, flash = 0, lit = 0, blink = 3, clock = 0, said = -9, clash: { a: number; t: number } | null = null, loose: Loose[] = [], rings: { x: number; y: number; t: number; size: number; g: number }[] = [];
  /** Wedges of a broken wheel, and its picture. */
  let parts: { a: number; b: number; x: number; y: number; vx: number; vy: number; turn: number; spin: number }[] = [], gone: { pic: HTMLCanvasElement; a: number } | null = null;
  /** Height of the world, middle of the wheel and place of the next shard. On a wide screen the score goes to the side, so the wheel can be larger. */
  let H = 19.4, Y = 8.8, HAND = 16.3, side = false;
  const dust = Array.from({ length: 22 }, () => [Math.random(), Math.random(), 0.3 + Math.random() * 0.7]), hue = () => HUES[Math.floor(s.n / 5) % 8], keep = () => api.save(copy(s));

  // Pictures are kept until the size or the colours change.
  const store = new Map<string, HTMLCanvasElement>(), cracks = new Map<number, number[][]>(); let made = "";
  const pic = (key: string, make: () => HTMLCanvasElement) => { let e = store.get(key); if (!e) { if (store.size > 60) store.clear(); store.set(key, (e = make())); } return e; }, sharp = () => st.scale * Math.min(devicePixelRatio || 1, 2.5);
  const shard = (g: number | "rock") => pic(`s${g}`, () => shardSprite(g, Math.ceil(0.8 * sharp()))), gem = (g: number) => pic(`g${g}`, () => gemCanvas(g, Math.ceil(1.6 * sharp()))), halo = (t: string) => pic(`h${t}`, () => haloSprite(t));
  const disc = () => pic(`w${s.w.look}`, () => wheelSprite(s.w, hue(), r.boss(s.n), Math.ceil(R * 2.2 * sharp()))), crackOf = (a: number) => { let l = cracks.get(a); if (!l) cracks.set(a, (l = crack(a))); return l; };

  const world = {
    width: W, height: H,
    step(dt: number) {
      clock += dt; blink -= dt; if (blink < 0) blink = 2 + Math.random() * 3;
      kick *= Math.exp(-dt * 14); flash = Math.max(0, flash - dt * 3); lit = Math.max(0, lit - dt * 5);
      for (const b of loose) { b.t += dt; b.vy += 34 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; }
      if (loose.length) loose = loose.filter((b) => b.y < H + 8 && b.t < 2.5);
      for (const p of parts) { p.vy += 30 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.spin * dt; }
      if (!ready && !over) { const w = s.w; for (const e of r.step(s, dt)) happen(e, w); }
    },
    draw,
    sleep: () => (ready || over || (s.phase === "pick" && s.t > 1.5)) && !loose.length && !rings.length && kick < 0.01 && !lit && !flash && (!clash || clash.t > 1),
    paused() { if (!over) { ready = true; if (s.hits || s.n) keep(); } },
  };
  function fit() { side = api.width > api.height * 1.5; [H, Y, HAND] = side ? [15.2, 5.75, 13.4] : [19.4, 8.8, 16.3]; world.height = H; }
  // What stands still has a sheet of its own behind the moving picture, so that it need not be copied on every frame.
  const still = document.createElement("canvas"); let laid = ""; still.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"; api.host.append(still);
  fit(); const st = stage(api, Object.assign(world, { reach: false })); st.canvas.style.position = "relative";
  const spot = (a: number, m = R): [number, number] => [X + Math.cos(a) * m, Y + Math.sin(a) * m], either = () => (Math.random() < 0.5 ? -1 : 1);

  // ---- what happens ---------------------------------------------------------------------------

  function chips(x: number, y: number, g: number, n: number, force: number) {
    if (!api.look.calm) for (let i = 0; i < n && loose.length < 130; i++) { const a = Math.random() * LOOP, v = force * (0.4 + Math.random()); loose.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.2, a, spin: (Math.random() - 0.5) * 20, t: 0, kind: "chip", g, size: 0.1 + Math.random() * 0.2 }); }
  }
  const fling = (x: number, y: number, g: number) => loose.push({ x, y, vx: either() * (3 + Math.random() * 4), vy: 4, a: 0, spin: 9 * either(), t: 0, kind: "shard", g, size: 1 });
  function happen(e: r.Event, w: r.Wheel) {
    const [x, y] = spot(r.LOW), [hx, hy] = st.toHost(x, y), hg = HEAT[r.times(s) - 1];
    if (e.k === "land") {
      // The notes climb a scale that always ends on its top note with the last shard.
      const done = w.stuck.length; kick = lit = 1; api.tone("land", 1.5, 0.8); api.note(SCALE[w.gold ? done % 11 : Math.max(0, 10 - w.need)] - 5, 260, 0.75); api.buzz(8); chips(x, y, w.gold ? 4 : hue(), e.close ? 9 : 6, 8);
      if (e.prize) {
        const g = PRIZE[e.prize]; api.burst(hx, hy, g, 0.7); api.tone("coin", 1 + s.heat / 8); chips(x, y, g, 8, 11); if (e.prize !== "gem") api.sound("surge", 0.5); else if (s.hits % 2) api.reward(4, 1, hx, hy);
        api.say({ gem: `+${e.points}`, frost: "Frozen slow", sweep: "Swept clean", ward: "A ward!" }[e.prize], hx, hy + 70, g);
      } else if (e.crushed) { api.say(`Thorn crushed +${e.points}`, hx, hy + 70, 1); api.tone("hit", 1.4); }
      else if (e.close) { rings.push({ x, y, t: 0, size: 2, g: hg }); api.tone("bounce", 1.3 + s.heat * 0.15); st.slow(0.35, 70); if (!w.gold && clock - said > 0.8) { said = clock; api.say(`Close! +${e.points}`, hx, hy + 70, hg); } }
      api.score(s.score); if (w.need && !w.gold) keep();
    } else if (e.k === "grow") { chips(...spot(e.a + s.w.a), 1, 6, 6); api.tone("hit", 0.7, 0.5); }
    else if (e.k === "clink") { fling(x, y + 1, hg); api.tone("bounce", 2, 0.6); }
    else if (e.k === "save") { fling(x, y + 1, 7); rings.push({ x, y, t: 0, size: 4, g: 7 }); api.burst(hx, hy, 7, 1); api.say("The ward held", hx, hy + 70, 7); api.tone("power", 0.8); api.buzz(20); st.slow(0.1, 220); keep(); }
    else if (e.k === "clash") lose(e);
    else if (e.k === "break") shatter(e, w);
    else if (e.k === "enter") enter();
    else { api.sound("deal", 0.6); keep(); }
  }
  function enter() {
    parts = []; gone = null; cracks.clear(); api.tone("whoosh", 0.8, 0.7); const [x, y] = st.toHost(X, Y + R + 2.9);
    if (s.w.gold) { api.say("Golden wheel: throw away!", x, y, 4); api.tone("power", 1.2); } else if (r.boss(s.n)) { api.say(TRICK[s.w.tricks[0]], x, y, hue()); api.tone("boom", 1.8, 0.5); }
    keep();
  }
  function shatter(e: r.Event & { k: "break" }, w: r.Wheel) {
    const big = e.boss || e.gold, [x, y] = st.toHost(X, Y), g = w.gold ? 4 : hue(), n = api.look.calm ? 7 : big ? 15 : 11, hg = HEAT[r.times(s) - 1]; gone = { pic: disc(), a: w.a }; parts = []; kick = 0; flash = 1;
    const cuts = Array.from({ length: n }, (_, i) => ((i + Math.random() * 0.7) / n) * LOOP);
    cuts.forEach((a, i) => { const b = i < n - 1 ? cuts[i + 1] : cuts[0] + LOOP, m = (a + b) / 2, v = (big ? 15 : 12) * (0.6 + Math.random() * 0.7); parts.push({ a, b, x: 0, y: 0, vx: Math.cos(m) * v, vy: Math.sin(m) * v - 8, turn: 0, spin: (Math.random() - 0.5) * 9 }); });
    for (const q of w.stuck) { const b = q.a + w.a, v = 13 + Math.random() * 9, [sx, sy] = spot(b, R + 0.7); loose.push({ x: sx, y: sy, vx: Math.cos(b) * v, vy: Math.sin(b) * v - 5, a: b - r.LOW, spin: (Math.random() - 0.5) * 22, t: 0, kind: "shard", g: q.set ? -1 : 7, size: 1 }); }
    if (!api.look.calm) for (let i = 0; i < (big ? 22 : 12); i++) { const b = Math.random() * LOOP, v = 5 + Math.random() * 15; loose.push({ x: X + Math.cos(b) * 0.8, y: Y + Math.sin(b) * 0.8, vx: Math.cos(b) * v, vy: Math.sin(b) * v - 9, a: b, spin: (Math.random() - 0.5) * 8, t: 0, kind: "gem", g: big ? i % 8 : g, size: 0.35 + Math.random() * 0.4 }); }
    chips(X, Y, g, big ? 40 : 26, 17); rings.push({ x: X, y: Y, t: 0, size: big ? 11 : 8, g }, { x: X, y: Y, t: -0.25, size: big ? 8 : 5, g: hg });
    api.burst(x, y, g, big ? 2.4 : 1.3); api.tone("boom", big ? 0.8 : 1.15); api.tone("hit", 0.6); api.sound("diamond", big ? 1 : 0.45); api.chime(2 + (s.broken % 11)); api.buzz(big ? 40 : 22); st.shake(big ? 0.95 : 0.6); st.slow(0.06, big ? 190 : 95);
    api.say(e.boss ? `Guardian broken! +${e.points}` : e.gold ? `${w.stuck.length} shards! +${e.points}` : `+${e.points}`, x, y - 20, g); if (big) api.reward(g, e.boss ? 3 : 2, x, y); api.score(s.score);
  }
  function lose(e: r.Event & { k: "clash" }) {
    over = true; clash = { a: e.a, t: 0 }; const [x, y] = spot(r.LOW); fling(x, y + 1.2, HEAT[r.times(s) - 1]); chips(x, y + 1, 2, 12, 9); api.tone("hit", 0.8); api.tone("lose"); api.buzz(35); st.shake(0.55); st.slow(0.25, 260);
    timer = window.setTimeout(() => api.end({ won: false, title: e.what === "plate" ? "Blocked by a plate" : "Shard on shard", figures: [["Wheels broken", `${s.broken}`], ["Close landings", `${s.close}`]], more: { label: "Carry on, cleared", act: () => { r.rescue(s); over = false; ready = true; clash = null; loose = []; keep(); api.sound("surge", 0.6); st.wake(); } } }), 640);
  }

  // ---- drawing --------------------------------------------------------------------------------

  function draw(c: C, _: number, dt: number) {
    const S = api.look.scheme, key = `${sharp()} ${S.top}`; if (key !== made) { made = key; store.clear(); }
    const L = -st.left / st.scale, T = -st.top / st.scale, wide = api.width / st.scale, tall = api.height / st.scale, g = s.w.gold ? 4 : hue(), w = s.w, boss = r.boss(s.n), hg = HEAT[r.times(s) - 1];
    const at0 = `${key} ${g} ${hue()} ${wide} ${tall}`; if (at0 !== laid) { laid = at0; cave(g, wide, tall); }
    c.fillStyle = ramps[g][S.light ? 0 : 2]; for (const d of dust) { const y = (d[1] - (api.look.calm ? 0 : clock * 0.012 * d[2]) + 400) % 1; c.globalAlpha = 0.1 + 0.3 * d[2] * Math.sin(y * Math.PI); c.fillRect(L + d[0] * wide, T + y * tall, 0.08 * d[2] + 0.04, 0.08 * d[2] + 0.04); } c.globalAlpha = 1;
    // Score, and the way to the next guardian.
    c.textAlign = "center"; c.textBaseline = "alphabetic"; const mid = side ? X - Math.min(11, wide / 2 - 4) : X; c.fillStyle = S.text; c.font = "700 1.75px Figtree"; c.fillText(`${s.score}`, mid, side ? 5.4 : 1.75);
    for (let i = 0; i < 5; i++) { const x = mid + (i - 2) * 0.95, y = side ? 6.6 : 2.7, at = s.n % 5, past = i < at || (i === at && s.phase !== "play"), z = i === 4 ? 0.36 : 0.2; c.fillStyle = past ? ramps[hue()][S.light ? 1 : 2] : S.line; c.beginPath(); c.moveTo(x, y - z); c.lineTo(x + z, y); c.lineTo(x, y + z); c.lineTo(x - z, y); c.closePath(); c.fill(); if (i === at && !past) { c.strokeStyle = S.text; c.lineWidth = 0.09; c.stroke(); } }
    if (s.wards) { const x = side ? mid - 0.7 : X + 4, y = side ? 8.6 : 2.7; c.drawImage(gem(7), x - 0.6, y - 0.6, 1.2, 1.2); if (s.wards > 1) { c.textAlign = "left"; c.font = "700 0.9px Figtree"; c.fillStyle = S.text; c.fillText(`×${s.wards}`, x + 0.65, y + 0.32); c.textAlign = "center"; } }
    if (s.phase === "pick") return choices(c);

    if (s.phase !== "break") turning(c, w, g, boss);
    else if (gone) {
      if (flash > 0 && !api.look.calm) { c.save(); c.translate(X, Y); c.globalAlpha = flash * 0.5; c.fillStyle = ramps[g][S.light ? 1 : 3]; for (let i = 0; i < 14; i++) { const a = i * 0.449 + i * i, m = (1 - flash) * 14 + 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * m, Math.sin(a) * m); c.lineTo(Math.cos(a + 0.09) * m, Math.sin(a + 0.09) * m); c.fill(); } c.restore(); }
      const z = R * 1.1; for (const p of parts) { const m = (p.a + p.b) / 2, ox = Math.cos(m) * R * 0.6, oy = Math.sin(m) * R * 0.6; c.save(); if (api.look.calm) c.globalAlpha = Math.max(0, 1 - s.t * 2.5); c.translate(X + p.x + ox, Y + p.y + oy); c.rotate(p.turn); c.translate(-ox, -oy); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, z, p.a, p.b); c.closePath(); c.clip(); c.rotate(gone.a); c.drawImage(gone.pic, -z, -z, z * 2, z * 2); c.restore(); }
    }
    const tip = Y + R - 0.5;
    for (const f of s.fly) { const y = tip + (f / r.FLIGHT) * (HAND - 1.2 - tip); c.globalAlpha = 0.4; c.fillStyle = ramps[hg][S.light ? 1 : 2]; c.beginPath(); c.moveTo(X, y); c.lineTo(X + 0.24, y + 2.2); c.lineTo(X, y + 5); c.lineTo(X - 0.24, y + 2.2); c.fill(); c.globalAlpha = 1; c.drawImage(shard(hg), X - 0.31, y, 0.62, 2.48); }
    for (const b of loose) {
      c.save(); c.translate(b.x, b.y); c.rotate(b.a);
      if (b.kind === "shard") c.drawImage(shard(b.g < 0 ? "rock" : b.g), -0.31, -1.24, 0.62, 2.48); else if (b.kind === "gem") c.drawImage(gem(b.g), -b.size, -b.size, b.size * 2, b.size * 2);
      else { const k = Math.max(0, 1 - b.t * 1.5) * b.size; c.fillStyle = ramps[b.g][b.spin > 0 ? (S.light ? 1 : 2) : S.light ? 2 : 3]; c.beginPath(); c.moveTo(0, -k); c.lineTo(k * 0.6, k * 0.8); c.lineTo(-k * 0.7, k * 0.4); c.fill(); } c.restore();
    }
    if (rings.length) { for (const q of rings) { q.t += dt * 2.4; if (q.t < 0) continue; c.globalAlpha = Math.max(0, 1 - q.t); c.strokeStyle = ramps[q.g][S.light ? 1 : 2]; c.lineWidth = 0.3 * Math.max(0, 1 - q.t) + 0.02; c.beginPath(); c.arc(q.x, q.y, q.size * (1 - Math.max(0, 1 - q.t) ** 3), 0, LOOP); c.stroke(); } rings = rings.filter((q) => q.t < 1); c.globalAlpha = 1; }
    if (clash) { clash.t += dt; c.strokeStyle = ramps[2][S.light ? 1 : 2]; c.lineWidth = 0.14; c.beginPath(); c.arc(X, Y + R + 0.9, 1.25 + 0.5 * Math.exp(-clash.t * 8), 0, LOOP); c.stroke(); }
    hand(c, hg);
  }
  /** The glow behind the wheel and crystals in both corners. */
  function cave(g: number, wide: number, tall: number) {
    const S = api.look.scheme, d = Math.min(devicePixelRatio || 1, 2), k = st.scale * d, c = still.getContext("2d")!, size = Math.min(wide * 0.42, 9), corner = cornerSprite(hue(), S.bottom, Math.ceil(size * k), !!S.light); still.width = Math.round(api.width * d); still.height = Math.round(api.height * d); c.setTransform(k, 0, 0, k, st.left * d, st.top * d); const L = -st.left / st.scale, T = -st.top / st.scale;
    c.globalAlpha = S.light ? 0.35 : 0.3; c.drawImage(halo(ramps[g][1]), X - 9, Y - 9, 18, 18); c.globalAlpha = 1; c.drawImage(corner, L, T + tall - size, size, size); c.translate(L + wide, 0); c.scale(-1, 1); c.drawImage(corner, 0, T + tall - size, size, size);
  }
  /** The wheel with everything on it. */
  function turning(c: C, w: r.Wheel, g: number, boss: boolean) {
    const S = api.look.scheme, calm = api.look.calm, d = ready && !s.hits ? 1 : Math.min(1, s.t / r.ENTER), come = 1 - (1 - d) ** 3 + Math.sin(d * Math.PI) * 0.12 * d, cy = Y - (1 - come) * (calm ? 1.5 : 9) - kick * 0.22;
    c.save(); c.translate(X, cy);
    if (w.gold && !calm) { c.globalAlpha = 0.3; c.fillStyle = ramps[4][S.light ? 1 : 2]; for (let i = 0; i < 10; i++) { const a = (i / 10) * LOOP + clock * 0.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 7, Math.sin(a) * 7); c.lineTo(Math.cos(a + 0.22) * 7, Math.sin(a + 0.22) * 7); c.fill(); } c.globalAlpha = 1; }
    // Shards first, so that their points go under the rim. The one that was hit glows red.
    for (const q of w.stuck) { c.save(); c.rotate(q.a + w.a - r.LOW); c.drawImage(shard(q.set ? "rock" : 7), -0.31, R - 0.5, 0.62, 2.48); if (clash && r.apart(q.a, clash.a) < r.gap(s) + 0.01) { c.globalAlpha = 0.75; c.drawImage(halo(ramps[2][1]), -1, R - 0.2, 2, 2.6); } c.restore(); }
    for (const p of w.prizes) {
      const a = p.a + w.a, m = R + 0.55 + (calm ? 0 : Math.sin(clock * 4 + p.a) * 0.05), z = p.kind === "gem" ? 0.62 : 0.74; c.save(); c.translate(Math.cos(a) * m, Math.sin(a) * m); c.rotate(a + r.LOW);
      if (p.kind !== "gem") { c.globalAlpha = 0.6; c.drawImage(halo(ramps[PRIZE[p.kind]][2]), -1.4, -1.4, 2.8, 2.8); c.globalAlpha = 1; } c.drawImage(gem(PRIZE[p.kind]), -z, -z, z * 2, z * 2); c.restore();
    }
    if (w.bud >= 0) { const z = w.wait <= 1 ? 0.55 + (calm ? 0 : Math.sin(clock * 12) * 0.06) : 0.34, tri = (k: number) => { c.beginPath(); c.moveTo(-k * 0.55, R - 0.1); c.lineTo(0, R - 0.1 + k * 1.6); c.lineTo(k * 0.55, R - 0.1); c.fill(); }; c.save(); c.rotate(w.bud + w.a - r.LOW); c.fillStyle = "#241E22"; tri(z + 0.1); c.fillStyle = ramps[2][2]; tri(z); c.restore(); }
    c.save(); c.rotate(w.a); const z = R * 1.1; c.drawImage(disc(), -z, -z, z * 2, z * 2);
    // Each landing cracks it further; with the last ones the cracks glow.
    const hot = w.gold ? 0.3 : w.need <= 1 ? 1 : w.need <= 2 ? 0.6 : 0.3, gold = w.gold ? ramps[4] : ramps[g]; c.lineJoin = c.lineCap = "round";
    for (const top of [false, true]) {
      c.strokeStyle = top ? mix(gold[3], "#ffffff", hot) : gold[0]; c.lineWidth = top ? 0.05 + hot * 0.08 : 0.18 + hot * 0.05; c.globalAlpha = top ? 1 : 0.6; c.beginPath();
      for (const q of w.stuck) if (!q.set) for (const l of crackOf(q.a)) for (let i = 0; i < l.length; i += 2) { const a = q.a + l[i], m = l[i + 1] * R; if (i) c.lineTo(Math.cos(a) * m, Math.sin(a) * m); else c.moveTo(Math.cos(a) * m, Math.sin(a) * m); } c.stroke();
    }
    c.globalAlpha = 1; c.restore();
    if (w.tricks.includes("veil")) veil(c, g);
    hub(c, w, g, boss);
    if (lit > 0) { c.globalAlpha = lit * 0.75; c.drawImage(halo(ramps[HEAT[r.times(s) - 1]][2]), -1.5, R - 1.6, 3, 3); c.globalAlpha = 1; }
    if (w.tricks.includes("plates")) for (const k of [0, Math.PI]) for (const [m, t, o] of [[0.66, "#1C232B", 0], [0.48, "#7D8894", 0], [0.14, "#DDE6EC", -0.12]] as const) { c.strokeStyle = t; c.lineWidth = m; c.lineCap = "butt"; c.beginPath(); c.arc(0, 0, R + 2.1 + o, w.plate + k - r.PLATE / 2, w.plate + k + r.PLATE / 2); c.stroke(); }
    c.restore();
  }
  function hub(c: C, w: r.Wheel, g: number, boss: boolean) {
    const q = ramps[g], v = r.spin(w), way = Math.sign(v) || w.dir, m = boss ? 1.4 : 0.94, f = w.gold ? 1 - w.t / r.GOLD : r.fuse(w);
    if (boss) {
      // Guardians keep an eye on the shard in your hand.
      const open = over ? 0.5 : blink < 0.13 ? 0.12 : w.need <= 2 ? 1.12 : 0.9; c.fillStyle = mix(q[0], "#000000", 0.6); c.beginPath(); c.arc(0, 0, 1.15, 0, LOOP); c.fill(); c.save(); c.scale(1, open);
      c.fillStyle = q[3]; c.beginPath(); c.moveTo(-0.98, 0); c.quadraticCurveTo(0, -1.05, 0.98, 0); c.quadraticCurveTo(0, 1.05, -0.98, 0); c.fill(); c.fillStyle = mix(q[1], q[0], 0.2); c.beginPath(); c.arc(0, 0.1, 0.42, 0, LOOP); c.fill();
      c.fillStyle = "#0B0A12"; c.beginPath(); c.moveTo(0, -0.28); c.lineTo(0.15, 0.13); c.lineTo(0, 0.5); c.lineTo(-0.15, 0.13); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(-0.16, -0.08, 0.09, 0, LOOP); c.fill(); c.restore();
      c.strokeStyle = mix(q[0], "#000000", 0.25); c.lineWidth = 0.24; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.95, -0.74); c.lineTo(-0.2, -0.42); c.moveTo(0.95, -0.74); c.lineTo(0.2, -0.42); c.stroke();
    } else { const z = 0.5 + lit * 0.12; c.drawImage(gem(w.gold ? 2 : g), -z, -z, z * 2, z * 2); }
    // Which way it turns, and a fuse that runs down to the next change.
    c.save(); c.rotate(w.a); c.strokeStyle = q[3]; c.globalAlpha = Math.min(1, 0.35 + Math.abs(v) / 4); c.lineWidth = 0.12; c.lineCap = c.lineJoin = "round"; c.beginPath();
    for (let i = 0; i < 3; i++) for (const k of [-1, 0, 1]) { const a = (i / 3) * LOOP - (k ? (way * 0.18) / m : 0), n = m + k * 0.15; if (k < 0) c.moveTo(Math.cos(a) * n, Math.sin(a) * n); else c.lineTo(Math.cos(a) * n, Math.sin(a) * n); } c.stroke(); c.restore();
    if (f > 0) { c.strokeStyle = w.gold ? ramps[2][1] : "#fff"; c.lineWidth = w.gold ? 0.24 : 0.13; c.globalAlpha = w.gold ? 1 : 0.85; c.beginPath(); c.arc(0, 0, w.gold ? R + 0.15 : m + 0.32, -r.LOW, -r.LOW + f * LOOP); c.stroke(); }
    if (s.frost > 0) { c.globalAlpha = Math.min(1, s.frost) * 0.6; c.strokeStyle = ramps[6][2]; c.lineWidth = 0.34; c.beginPath(); c.arc(0, 0, R, 0, LOOP); c.stroke(); } c.globalAlpha = 1;
  }
  /** Hides all but the lowest part. */
  function veil(c: C, g: number) {
    const back = mix(api.look.scheme.bottom, ramps[g][0], 0.45), rim = R + 2.15, from = r.LOW + 0.95, n = 18, turn = (LOOP - 1.9) / n; c.beginPath();
    for (let i = 0; i <= n; i++) { const a = from + turn * i, m = rim + (i % 2 ? 0.28 : -0.1) + (api.look.calm ? 0 : Math.sin(clock * 1.3 + i) * 0.1); c.lineTo(Math.cos(a) * m, Math.sin(a) * m); } c.arc(0, 0, 1.5, from + turn * n, from, true); c.closePath(); c.fillStyle = back; c.fill(); c.strokeStyle = mix(back, ramps[g][2], 0.4); c.lineWidth = 0.1; c.lineJoin = "round"; c.stroke();
    c.beginPath(); for (let i = 1; i < n; i += 2) { const a = from + turn * i; c.moveTo(Math.cos(a) * rim, Math.sin(a) * rim); c.lineTo(Math.cos(a + 0.12) * 1.9, Math.sin(a + 0.12) * 1.9); } c.globalAlpha = 0.35; c.stroke(); c.globalAlpha = 1;
  }
  /** The next shard, those left, and the heat. */
  function hand(c: C, g: number) {
    const S = api.look.scheme, left = s.w.need - s.fly.length, up = Math.max(0, Math.min(1, 1 - s.cool / r.COOL)), y = HAND + (1 - up) * 1.2, k = r.times(s), hx = X + 3.8, f = k > 4 ? 1 : s.heat % 1;
    if (left > 0 && s.phase === "play" && !over) { if (s.heat >= 1) { c.globalAlpha = up * 0.5; c.drawImage(halo(ramps[g][2]), X - 1.8, y - 1.8, 3.6, 3.6); } c.globalAlpha = up; c.drawImage(shard(g), X - 0.4, y - 1.6, 0.8, 3.2); c.globalAlpha = 1; }
    if (s.w.gold) { c.fillStyle = S.text; c.font = "700 1.5px Figtree"; c.fillText(`${s.w.stuck.length}`, X - 3.8, HAND + 0.5); }
    else for (let i = 0; i < s.w.all; i++) { const x = X - 5.1 + (i % 5) * 0.58, y2 = HAND - (s.w.all > 5 ? 1.35 : 0.65) + Math.floor(i / 5) * 1.4; if (i < left) c.drawImage(shard(7), x, y2, 0.33, 1.3); else { c.globalAlpha = 0.3; c.fillStyle = S.soft; c.beginPath(); c.moveTo(x + 0.165, y2); c.lineTo(x + 0.3, y2 + 0.5); c.lineTo(x + 0.165, y2 + 1.3); c.lineTo(x + 0.03, y2 + 0.5); c.fill(); c.globalAlpha = 1; } }
    c.lineCap = "round"; c.lineWidth = 0.24; c.strokeStyle = S.line; c.beginPath(); c.arc(hx, HAND, 1.15, 0, LOOP); c.stroke(); if (f > 0.02) { c.strokeStyle = ramps[HEAT[Math.min(4, k)]][S.light ? 1 : 2]; c.beginPath(); c.arc(hx, HAND, 1.15, -r.LOW, -r.LOW + f * LOOP); c.stroke(); }
    c.fillStyle = k > 1 ? ramps[g][S.light ? 0 : 2] : S.soft; c.textBaseline = "middle"; c.font = `700 ${1.1 + lit * 0.2}px Figtree`; c.fillText(`×${k}`, hx, HAND + 0.06); c.textBaseline = "alphabetic";
    if (ready && !over) { c.fillStyle = S.text; c.font = `600 ${Math.max(0.78, 16 / st.scale)}px Figtree`; c.fillText(s.hits ? "Tap to carry on" : "Tap to start", side ? X + 11 : X, side ? Y : H - 0.4); }
  }
  /** Cards to choose a charm from: one below the other, or side by side on a wide screen. */
  const cards = () => { const wide = side && api.width / st.scale > 37, w = wide ? 11.6 : 10.8, h = wide ? 9.5 : 3.7; return [0, 1, 2].map((i) => ({ wide, w, h, x: wide ? X + (i - 1) * 12.2 - w / 2 : X - w / 2, y: wide ? 4 : (side ? 1.6 : 4.2) + i * 4.3 })); };
  function choices(c: C) {
    const S = api.look.scheme, l = cards(), { wide, h } = l[0];
    l.forEach((b, i) => {
      const [g, name, does] = CHARM[s.offer[i]], q = ramps[g], e = api.look.calm ? 1 : 1 - (1 - Math.min(1, Math.max(0, s.t * 5 - i * 0.5))) ** 3, y = b.y + (1 - e) * 2, gx = wide ? b.x + b.w / 2 : b.x + 1.8, gy = wide ? y + 2.6 : y + h / 2, tx = wide ? gx : b.x + 3.4; c.globalAlpha = e;
      c.fillStyle = S.panel; c.strokeStyle = q[S.light ? 1 : 2]; c.lineWidth = 0.1; c.beginPath(); c.roundRect(b.x, y, b.w, h, 0.4); c.fill(); c.stroke(); c.drawImage(gem(g), gx - 1.1, gy - 1.1, 2.2, 2.2);
      c.textAlign = wide ? "center" : "left"; c.fillStyle = S.text; c.font = `700 ${wide ? 1.45 : 0.95}px Figtree`; c.fillText(name, tx, y + (wide ? 6 : 1.7)); c.fillStyle = S.soft; c.font = `600 ${wide ? 1.04 : 0.6}px Figtree`; c.fillText(does, tx, y + (wide ? 7.8 : 2.75));
    });
    c.globalAlpha = 1; c.textAlign = "center"; c.fillStyle = S.text; c.font = `600 ${wide ? 1.3 : 0.85}px Figtree`; c.fillText("Choose a charm", X, wide ? 2.6 : side ? 1 : 18.3);
  }

  // ---- touch ----------------------------------------------------------------------------------

  function take(i: number) { const b = cards()[i]; api.burst(...st.toHost(b.x + b.w / 2, b.y + b.h / 2), CHARM[s.offer[i]][0], 1); api.sound("surge", 0.7); api.buzz(14); r.choose(s, i); enter(); }
  function tap(x: number, y: number) {
    if (over || api.paused) return; st.wake();
    if (s.phase === "pick") { if (s.t < 0.45 && !ready) return; const i = cards().findIndex((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); ready = false; if (i >= 0) take(i); }
    else if (ready) { ready = false; api.tone("whoosh"); } else if (r.toss(s)) api.tone("shoot", 1.2 + s.heat * 0.1);
  }
  const down = (e: PointerEvent) => { if (!e.button) tap(...st.toWorld(e)); };
  const keys = (e: KeyboardEvent) => {
    if (e.repeat || (e.target as Element).closest?.("button")) return;
    if (e.key === " ") { e.preventDefault(); tap(-99, -99); } else if (s.phase === "pick" && !api.paused && !over && "123".includes(e.key)) { ready = false; take(+e.key - 1); st.wake(); }
  };
  st.canvas.addEventListener("pointerdown", down); addEventListener("keydown", keys);
  if (s.hits) api.score(s.score);

  const spotHand = (): [number, number] => [api.width / 2, st.toHost(0, HAND)[1]], safe = (from: number, to: number) => { for (let t = from; t <= to; t += 0.012) if (r.room(s, t) < 0.03) return false; return true; };
  const card = (): [number, number] => { const b = cards()[Math.max(0, s.offer.findIndex((x) => x === "ward" || x === "slim" || x === "calm"))]; return st.toHost(b.x + b.w / 2, b.y + b.h / 2); };
  const can = (from: number, to: number) => s.phase === "play" && s.cool <= 0 && !s.fly.length && (s.w.gold || safe(from, to));
  let held = false;
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", keys); st.destroy(); still.remove(); }, resize() { fit(); st.resize(); }, relook: st.wake,
    pilot() { if (held || over) { held = false; return null; } const go = s.phase === "pick" ? (ready || s.t > 0.9 ? card() : null) : ready || can(r.FLIGHT - 0.02, r.FLIGHT + 0.05) ? spotHand() : null; held = !!go; return go; },
    demo(): Gesture | null { return over ? null : s.phase === "pick" ? (ready || s.t > 0.5 ? [card()] : null) : ready || can(r.FLIGHT, r.FLIGHT + 0.13) ? [spotHand()] : null; },
  };
}
