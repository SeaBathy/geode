// Gem Scythe: drawing and touch. rules.ts moves and cuts everything, paint.ts makes the pictures.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemCanvas, ramps } from "../../art";
import { bombSprite, geodeSprite, haloSprite, type Mark, ridgeSprite, signStone } from "./paint";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2, WHOLE = -99, HUES = [3, 0, 1, 2, 6, 5, 4], HEAT = [7, 6, 0, 3, 5, 2, 4], SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const PERK: Record<r.Perk, [gem: number, name: string, ...does: string[]]> = {
  blade: [2, "Long blade", "Cuts reach", "further"], true: [1, "Steady hand", "True cuts are", "easier"], purse: [4, "Rich combos", "They pay", "half as much more"], flow: [0, "Flow", "More time to", "link a combo"],
  frost: [6, "Deep frost", "Slow time", "lasts longer"], frenzy: [4, "Wild frenzy", "Frenzies", "last longer"], pad: [3, "Shell", "The next bomb", "does no harm"], life: [5, "Heart", "One more life", ""],
};
interface Half { pic: HTMLCanvasElement; size: number; x: number; y: number; vx: number; vy: number; a: number; spin: number; /** The cut, in the stone's own frame. */ cut: number; off: number; side: number; g: number; t: number }
interface Chip { x: number; y: number; vx: number; vy: number; a: number; g: number; size: number; t: number; life: number }
interface Finger { x: number; y: number; t: number; path: { x: number; y: number; t: number }[]; down: boolean }
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function start(api: Api): Handle {
  const size = (): [number, number] => { const k = api.height / Math.max(1, api.width); return k > 1 ? [12, Math.min(23, Math.max(16, 12 * k))] : [Math.min(26, Math.max(14, 13 / k)), 13]; };
  let [W, H] = size(), s: r.State = r.ok(api.saved) ? copy(api.saved) : r.begin(Math.floor(api.random() * 2 ** 31), W, H), over = false, timer = 0, clock = 0, hurt = 0, pop = 0, gems = 0, swoosh = -9, saved = 0;
  /** Waits for a touch: at the start, after a pause and after a rescue. */
  let ready = true;
  let halves: Half[] = [], chips: Chip[] = [], rings: { x: number; y: number; t: number; size: number; g: number }[] = [], streaks: { x: number; y: number; a: number; t: number; size: number; g: number }[] = [], lost: { x: number; t: number }[] = [];
  const fingers = new Map<number, Finger>(), hue = (z = s.zone) => HUES[z % 7], keep = () => { saved = clock; api.save(copy(s)); };
  r.fit(s, W, H);

  const store = new Map<string, HTMLCanvasElement>(); let made = "";
  const pic = (key: string, make: () => HTMLCanvasElement) => { let e = store.get(key); if (!e) { if (store.size > 50) store.clear(); store.set(key, (e = make())); } return e; }, sharp = () => st.scale * Math.min(devicePixelRatio || 1, 2.5);
  const halo = (t: string) => pic(`h${t}`, () => haloSprite(t)), sign = (g: number, m: Mark) => pic(`s${g}${m}`, () => signStone(g, m, Math.ceil(2.6 * sharp())));
  /** The picture of a piece and how far it reaches from the middle, for a radius of 1. */
  function face(p: r.Piece): [HTMLCanvasElement, number] {
    if (p.kind === "gem") return [pic(`g${p.g}`, () => gemCanvas(p.g, Math.ceil(2.5 * sharp()))), 1.19];
    if (p.kind === "bomb") return [pic("bomb", () => bombSprite(Math.ceil(2.5 * sharp()))), 1.4];
    if (p.kind === "geode") return [pic(`o${hue()}`, () => geodeSprite(hue(), false, Math.ceil(4.6 * sharp()))), 1.1];
    if (p.kind === "perk") { const k = s.offer[p.g]; return [sign(PERK[k][0], k), 1.1]; }
    return [sign(p.g, p.kind), 1.1];
  }

  const world = {
    width: W, height: H,
    step(dt: number) {
      clock += dt; hurt = Math.max(0, hurt - dt * 1.6); pop = Math.max(0, pop - dt * 5);
      for (const b of halves) { b.t += dt; b.vy += 26 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; } if (halves.length) halves = halves.filter((b) => b.y < H + 2.5);
      for (const b of chips) { b.t += dt; b.vy += 22 * dt; b.vx *= 1 - dt * 1.5; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 9; } if (chips.length) chips = chips.filter((b) => b.t < b.life);
      if (!ready && !over) { for (const e of r.step(s, dt)) happen(e); if (clock - saved > 4) keep(); }
    },
    draw,
    sleep: () => (ready || over || (s.phase === "perk" && clock - zoned > 1.2)) && !halves.length && !chips.length && !rings.length && !streaks.length && !lost.length && !trailing() && hurt <= 0 && pop <= 0,
    paused() { fingers.clear(); if (!over) { ready = true; if (s.cuts || s.t) keep(); } },
  };
  // What stands still has a sheet of its own behind the moving picture, so that it need not be copied on every frame.
  const still = document.createElement("canvas"); let laid = ""; still.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"; api.host.append(still);
  const st = stage(api, Object.assign(world, { reach: false })); st.canvas.style.position = "relative"; let zoned = -9;
  const trailing = () => { for (const q of fingers.values()) if (q.down || q.path.length) return true; return false; };

  // ---- what happens ---------------------------------------------------------------------------

  function spray(x: number, y: number, g: number, n: number, force: number, a = 0, spread = TAU) { if (!api.look.calm) for (let i = 0; i < n && chips.length < 120; i++) { const b = a + (Math.random() - 0.5) * spread, v = force * (0.3 + Math.random()); chips.push({ x, y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, a: b, g, size: 0.1 + Math.random() * 0.2, t: 0, life: 0.35 + Math.random() * 0.5 }); } }
  /** Two halves that part across the cut and tumble. */
  function split(p: r.Piece, a: number, off: number, g: number, force = 1) {
    const [e, k] = face(p), n = a + Math.PI / 2, o = Math.max(-0.5, Math.min(0.5, off));
    for (const side of [-1, 1]) halves.push({ pic: e, size: p.r * k, x: p.x, y: p.y, vx: p.vx * 0.45 + Math.cos(n) * side * 4.6 * force + Math.cos(a) * 3, vy: Math.min(0, p.vy * 0.4) + Math.sin(n) * side * 4.6 * force + Math.sin(a) * 2 - 3.5, a: p.a, spin: side * (2.5 + Math.random() * 4), cut: a - p.a, off: o * p.r, side, g, t: 0 });
    streaks.push({ x: p.x - Math.cos(n) * o * p.r, y: p.y - Math.sin(n) * o * p.r, a, t: 0, size: p.r * 2.6, g }); spray(p.x, p.y, g, 7, 10, a, 1.5); spray(p.x, p.y, g, 5, 7); if (halves.length > 44) halves.splice(0, halves.length - 44);
  }
  function happen(e: r.Event) {
    if (e.k === "throw") { if (e.bomb) api.tone("boom", 2.6, 0.16); else api.tone("jump", 0.7 + Math.random() * 0.25, 0.22); return; }
    if (e.k === "zone") { zoned = clock; keep(); return; }
    if (e.k === "perks") { zoned = clock; api.sound("deal", 0.6); const [x, y] = st.toHost(W / 2, H * 0.17); api.say(`Wave ${s.zone + 1} held`, x, y, hue()); api.reward(hue(), 2, x, y); keep(); return; }
    if (e.k === "combo") {
      const [x, y] = st.toHost(e.x, e.y), g = HEAT[Math.min(6, e.n - 1)], big = e.n >= 6; api.say(`${e.same ? "Set of" : "Combo"} ${e.n}  +${e.points}`, x, Math.max(90, y - 46), g); api.chime(Math.min(12, e.n)); api.burst(x, y, g, Math.min(2.2, 0.3 + e.n * 0.2)); api.buzz(Math.min(30, 6 + e.n * 3));
      rings.push({ x: e.x, y: e.y, t: 0, size: 2 + Math.min(8, e.n), g }); if (big) { st.shake(0.4); st.slow(0.3, 160); api.sound("surge", 0.6); } if (e.n >= 4 && (gems += e.n - 2) >= 4) { gems = 0; api.reward(g, 1, x, y); } api.score(s.score); return;
    }
    const p = e.p, [x, y] = st.toHost(p.x, p.y);
    if (e.k === "cut") {
      const g = p.kind === "perk" ? PERK[s.offer[p.g]][0] : p.g; split(p, e.a, e.off, g, e.truly ? 1.25 : 1); pop = 1;
      if (p.kind === "perk") { api.burst(x, y, g, 1.4); api.sound("surge"); api.buzz(16); st.slow(0.2, 120); return; }
      api.tone("hit", 1.5 + Math.min(1, s.chain * 0.08), 0.8); api.note(SCALE[Math.min(12, s.chain - 1)] - 3, 240, 0.8); api.buzz(6);
      if (e.truly) { api.tone("coin", 1 + s.chain * 0.04, 0.6); rings.push({ x: p.x, y: p.y, t: 0, size: 1.9, g }); spray(p.x, p.y, 7, 5, 13, e.a, 0.5); }
      if (e.brave) { api.say(`Brave +${e.points}`, x, y - 30, 2); st.slow(0.25, 130); }
      if (p.kind !== "gem") { api.burst(x, y, p.g, 1.1); api.tone("power"); st.slow(0.2, 120); api.buzz(18); api.say({ frost: "Slow time", frenzy: "Frenzy!", double: "Double points", life: "One more life" }[p.kind as "frost"], x, y - 30, p.g); keep(); }
      api.score(s.score);
    } else if (e.k === "chop") {
      const n = p.cuts; pop = 1; streaks.push({ x: p.x, y: p.y, a: e.a, t: 0, size: p.r * 2.4, g: hue() }); spray(p.x, p.y, hue(), 8, 14, e.a, 1.2); spray(p.x, p.y, 7, 3, 9); api.tone("hit", 0.9 + n * 0.05); api.note(SCALE[n % 13] - 8 + (n > 12 ? 5 : 0), 200, 0.8); api.buzz(8); st.shake(Math.min(0.6, 0.2 + n * 0.02));
    } else if (e.k === "burst") {
      const open = pic(`i${hue()}`, () => geodeSprite(hue(), true, Math.ceil(4.6 * sharp()))), a = Math.random() * TAU; for (const side of [-1, 1]) halves.push({ pic: open, size: p.r * 1.1, x: p.x, y: p.y, vx: -Math.sin(a) * side * 8, vy: Math.cos(a) * side * 8 - 7, a: p.a, spin: side * 5, cut: a - p.a, off: 0, side, g: hue(), t: 0 });
      spray(p.x, p.y, hue(), 40, 22); rings.push({ x: p.x, y: p.y, t: 0, size: 12, g: hue() }, { x: p.x, y: p.y, t: -0.2, size: 8, g: 7 }); api.burst(x, y, hue(), 2.4); api.tone("boom", 0.9); api.sound("diamond"); api.buzz(40); st.shake(0.9); st.slow(0.08, 170); api.say(p.cuts ? `${p.cuts} cuts  +${e.points}` : "Too slow", x, y - 50, hue()); if (p.cuts > 5) api.reward(hue(), p.cuts > 14 ? 3 : 2, x, y); api.score(s.score); keep();
    } else if (e.k === "bomb") {
      hurt = 1; rings.push({ x: p.x, y: p.y, t: 0, size: 16, g: 2 }, { x: p.x, y: p.y, t: -0.15, size: 11, g: 4 }, { x: p.x, y: p.y, t: -0.3, size: 7, g: 2 }); spray(p.x, p.y, 2, 34, 24); spray(p.x, p.y, 4, 14, 16); api.tone("boom", 0.7); api.buzz(50); st.shake(1); st.slow(0.12, 260);
      api.say(e.padded ? "The shell held" : "Bomb!", x, y - 30, e.padded ? 3 : 2); if (s.phase === "over") lose("That was a bomb"); else keep();
    } else { lost.push({ x: Math.min(W - 1, Math.max(1, p.x)), t: 0 }); hurt = 0.6; spray(p.x, H - 0.3, p.g, 10, 12, -Math.PI / 2, 1.6); api.tone("lose", 1.5, 0.6); api.tone("land", 0.7); api.buzz(24); if (s.phase === "over") lose("One too many fell"); else keep(); }
  }
  /** A bomb throws everything else out of the field, whole. */
  function blast(b: r.Piece, l: r.Piece[]) { for (const p of l) { const [e, k] = face(p), a = Math.atan2(p.y - b.y, p.x - b.x), v = 16 + Math.random() * 8; halves.push({ pic: e, size: p.r * k, x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 8, a: p.a, spin: 8, cut: 0, off: WHOLE, side: 1, g: p.g, t: 0 }); } }
  function lose(title: string) {
    over = true; api.tone("lose", 0.9); timer = window.setTimeout(() => api.end({ won: false, title, figures: [["Gems cut", `${s.cuts}`], ["Best combo", `${s.best}`], ["True cuts", `${s.truly}`]], more: { label: "Carry on, two lives", act: () => { r.rescue(s); over = false; ready = true; hurt = 0; fingers.clear(); keep(); api.sound("surge", 0.6); st.wake(); } } }), 660);
  }

  // ---- drawing --------------------------------------------------------------------------------

  function draw(c: C, _: number, dt: number) {
    const S = api.look.scheme, key = `${sharp()} ${S.top} ${W} ${H}`; if (key !== made) { made = key; store.clear(); }
    const L = -st.left / st.scale, T = -st.top / st.scale, full = api.width / st.scale, tall = api.height / st.scale, z = hue(), vivid = S.light ? 1 : 2;
    if (key + z !== laid) { laid = key + z; const e = ridgeSprite(z, hue(s.zone + 1), S.top, S.bottom, !!S.light, full, tall, Math.min(2, devicePixelRatio || 1) * st.scale); still.width = e.width; still.height = e.height; still.getContext("2d")!.drawImage(e, 0, 0); }
    if (s.frost > 0) { c.globalAlpha = Math.min(1, s.frost) * 0.16; c.fillStyle = ramps[6][1]; c.fillRect(L, T, full, tall); c.globalAlpha = 1; }
    if (s.frenzy > 0 && !api.look.calm) { c.globalAlpha = Math.min(1, s.frenzy) * 0.2; c.fillStyle = ramps[4][vivid]; for (let i = 0; i < 12; i++) { const y = T + ((i * 0.618 + clock * (0.5 + (i % 4) * 0.2)) % 1) * tall, l = 2 + (i % 5); c.fillRect(L + ((i * 0.37) % 1) * full, tall - y, 0.08, l); } c.globalAlpha = 1; }
    if (hurt > 0) { c.globalAlpha = hurt * 0.75; c.strokeStyle = ramps[2][1]; c.lineWidth = 0.7 * hurt; c.strokeRect(L, T, full, tall); c.globalAlpha = 1; }

    for (const p of s.list) piece(c, p);
    if (s.phase === "perk") labels(c);
    for (const b of halves) {
      c.save(); c.translate(b.x, b.y); c.rotate(b.a + b.cut); const e = b.size * 1.5; if (b.off !== WHOLE) { c.beginPath(); c.rect(-e, b.side > 0 ? b.off : b.off - e * 2, e * 2, e * 2); c.clip(); } c.rotate(-b.cut); c.drawImage(b.pic, -b.size, -b.size, b.size * 2, b.size * 2); c.restore(); if (b.off === WHOLE) continue;
      // The fresh face of the cut catches the light.
      const w = Math.sqrt(Math.max(0.05, b.size * b.size * 0.62 - b.off * b.off)); c.save(); c.translate(b.x, b.y); c.rotate(b.a + b.cut); c.fillStyle = b.t < 0.12 ? "#fff" : ramps[b.g][3]; c.beginPath(); c.ellipse(0, b.off, w, 0.1 * b.size, 0, 0, TAU); c.fill(); c.restore();
    }
    for (const b of chips) { const k = b.size * (1 - b.t / b.life); c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = ramps[b.g][b.size > 0.2 ? vivid : S.light ? 1 : 3]; c.beginPath(); c.moveTo(0, -k * 1.3); c.lineTo(k * 0.6, k * 0.6); c.lineTo(-k * 0.6, k * 0.5); c.fill(); c.restore(); }
    if (streaks.length) { for (const q of streaks) { q.t += dt * 6.5; const k = Math.max(0, 1 - q.t), l = q.size * (0.7 + q.t * 0.7); c.save(); c.translate(q.x, q.y); c.rotate(q.a); for (const [w, t] of [[0.34, ramps[q.g][vivid]], [0.16, "#fff"]] as const) { c.fillStyle = t; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -w * k * 2, l, 0); c.quadraticCurveTo(0, w * k * 2, -l, 0); c.fill(); } c.restore(); } streaks = streaks.filter((q) => q.t < 1); }
    if (rings.length) { for (const q of rings) { q.t += dt * 2.3; if (q.t < 0) continue; const k = Math.max(0, 1 - q.t); c.globalAlpha = k; c.strokeStyle = ramps[q.g][vivid]; c.lineWidth = 0.34 * k + 0.02; c.beginPath(); c.arc(q.x, q.y, q.size * (1 - k ** 3), 0, TAU); c.stroke(); } rings = rings.filter((q) => q.t < 1); c.globalAlpha = 1; }
    if (lost.length) { for (const q of lost) { q.t += dt * 1.3; c.globalAlpha = Math.max(0, 1 - q.t); c.strokeStyle = ramps[2][vivid]; c.lineWidth = 0.28; c.lineCap = "round"; const k = 0.6 * Math.min(1, q.t * 8); c.beginPath(); c.moveTo(q.x - k, H - 1.3 - k); c.lineTo(q.x + k, H - 1.3 + k); c.moveTo(q.x + k, H - 1.3 - k); c.lineTo(q.x - k, H - 1.3 + k); c.stroke(); } lost = lost.filter((q) => q.t < 1); c.globalAlpha = 1; }
    blade(c); hud(c);
  }
  function piece(c: C, p: r.Piece) {
    const [e, k] = face(p), calm = api.look.calm, z = p.r * k * (p.kind === "geode" ? 1 + pop * 0.06 : 1);
    if (p.kind !== "gem" && p.kind !== "geode") { const h = p.r * (p.kind === "perk" ? 1.8 : 2) * (calm ? 1 : 1 + 0.08 * Math.sin(clock * 9)); c.globalAlpha = p.kind === "bomb" ? 0.75 : 0.65; c.drawImage(halo(ramps[p.kind === "bomb" ? 2 : p.kind === "perk" ? PERK[s.offer[p.g]][0] : p.g][1]), p.x - h, p.y - h, h * 2, h * 2); c.globalAlpha = 1; }
    c.save(); c.translate(p.x, p.y); c.rotate(p.kind === "gem" || p.kind === "bomb" || p.kind === "geode" ? p.a : Math.sin(p.a) * 0.15); c.drawImage(e, -z, -z, z * 2, z * 2);
    if (p.kind === "geode" && p.cuts) { c.strokeStyle = ramps[hue()][2]; c.lineWidth = 0.05 + Math.min(0.12, p.cuts * 0.008); c.lineCap = c.lineJoin = "round"; c.beginPath(); for (let i = 0; i < Math.min(14, p.cuts); i++) { const a = i * 2.4, b = a + 2.2 + (i % 3) * 0.4; c.moveTo(Math.cos(a) * p.r * 0.88, Math.sin(a) * p.r * 0.88); c.lineTo(Math.cos(a * 1.7) * 0.5, Math.sin(a * 1.3) * 0.5); c.lineTo(Math.cos(b) * p.r * 0.88, Math.sin(b) * p.r * 0.88); } c.stroke(); } c.restore();
    if (p.kind === "geode") {
      const S = api.look.scheme, left = Math.max(0, 1 - p.t / (r.GEODE + 1.2)); c.lineCap = "round"; c.lineWidth = 0.2; c.strokeStyle = S.line; c.beginPath(); c.arc(p.x, p.y, p.r + 0.6, 0, TAU); c.stroke(); c.strokeStyle = ramps[hue()][S.light ? 1 : 2]; c.beginPath(); c.arc(p.x, p.y, p.r + 0.6, -Math.PI / 2, -Math.PI / 2 + left * TAU); c.stroke();
      c.fillStyle = S.text; c.textAlign = "center"; c.font = `700 ${(p.cuts ? 1.5 : 0.95) + pop * 0.3}px Figtree`; c.fillText(p.cuts ? `${p.cuts}` : "Cut it to pieces!", p.x, p.y - p.r - 1.2);
    }
  }
  function labels(c: C) {
    const S = api.look.scheme; c.textAlign = "center"; c.fillStyle = S.text; c.font = "700 0.95px Figtree"; c.fillText("Cut one to keep it", W / 2, H * 0.42 - 3.1);
    s.offer.forEach((k, i) => { const [x, y] = r.perkSpot(s, i), [, name, a, b] = PERK[k]; c.fillStyle = S.text; c.font = "700 0.86px Figtree"; c.fillText(name, x, y + 2.95); c.fillStyle = S.soft; c.font = "600 0.64px Figtree"; c.fillText(a, x, y + 3.85); c.fillText(b, x, y + 4.65); });
  }
  /** The trail: a blade that is widest at the finger and thins out behind it, hotter with every cut in the chain. */
  function blade(c: C) {
    const now = performance.now(), g = HEAT[Math.min(6, s.chain)], S = api.look.scheme, long = 130 + 25 * r.has(s, "blade");
    for (const [id, q] of fingers) {
      while (q.path.length && now - q.path[0].t > long) q.path.shift(); if (!q.path.length) { if (!q.down) fingers.delete(id); continue; }
      const l = q.path, n = l.length; if (n < 2) continue;
      for (const [w, t, a] of [[0.62, ramps[g][S.light ? 1 : 2], 0.35], [0.4, ramps[g][S.light ? 0 : 2], 0.95], [0.2, "#ffffff", 1]] as const) {
        c.globalAlpha = a; c.fillStyle = t; c.beginPath(); const rim: [number, number][] = [];
        for (let i = 0; i < n; i++) { const a0 = l[Math.max(0, i - 1)], b0 = l[Math.min(n - 1, i + 1)], d = Math.hypot(b0.x - a0.x, b0.y - a0.y) || 1, k = Math.max(0, 1 - (now - l[i].t) / long) * (w + 0.1 * r.has(s, "blade")) * (i / (n - 1)), nx = (-(b0.y - a0.y) / d) * k, ny = ((b0.x - a0.x) / d) * k; c.lineTo(l[i].x + nx, l[i].y + ny); rim.push([l[i].x - nx, l[i].y - ny]); if (i === n - 1) { const tip = w * 1.6; c.lineTo(l[i].x + ((b0.x - a0.x) / d) * tip * k, l[i].y + ((b0.y - a0.y) / d) * tip * k); } }
        for (let i = n - 1; i >= 0; i--) c.lineTo(...rim[i]); c.closePath(); c.fill();
      }
      c.globalAlpha = 1;
    }
  }
  function hud(c: C) {
    const S = api.look.scheme; c.textBaseline = "alphabetic"; c.textAlign = "left"; c.fillStyle = S.text; c.font = `700 ${1.5 + pop * 0.12}px Figtree`; c.lineJoin = "round"; c.lineWidth = 0.22; c.strokeStyle = "rgba(30,10,45,.75)"; c.strokeText(`${s.score}`, 0.6, 1.75); c.fillText(`${s.score}`, 0.6, 1.75);
    const heart = pic("g5", () => gemCanvas(5, Math.ceil(2.5 * sharp()))), n = Math.max(r.LIVES, s.lives); for (let i = 0; i < n; i++) { const on = i < s.lives, z = on ? 0.62 : 0.45, x = W - 1.1 - (n - 1 - i) * 1.3; c.globalAlpha = on ? 1 : 0.22; c.drawImage(heart, x - z, 1.2 - z, z * 2, z * 2); } c.globalAlpha = 1;
    // What is running, and for how long.
    let x = W - 1.1; const run = (m: Mark, g: number, k: number) => { c.drawImage(sign(g, m), x - 0.6, 2.3, 1.2, 1.2); c.lineCap = "round"; c.lineWidth = 0.14; c.strokeStyle = ramps[g][S.light ? 1 : 2]; c.beginPath(); c.arc(x, 2.9, 0.75, -Math.PI / 2, -Math.PI / 2 + Math.max(0, Math.min(1, k)) * TAU); c.stroke(); x -= 1.8; };
    if (s.frost > 0) run("frost", 6, s.frost / (r.FROST * (1 + 0.4 * r.has(s, "frost")))); if (s.frenzy > 0) run("frenzy", 4, s.frenzy / (r.FRENZY * (1 + 0.35 * r.has(s, "frenzy")))); if (s.double > 0) run("double", 7, s.double / r.DOUBLE); if (r.has(s, "pad")) run("pad", 3, 1);
    if (s.phase === "play" && s.t > 1) { const k = Math.min(1, s.zt / r.ZONE); c.fillStyle = S.line; c.fillRect(0.65, 2.35, 3.2, 0.16); c.fillStyle = ramps[hue()][S.light ? 1 : 2]; c.fillRect(0.65, 2.35, 3.2 * k, 0.16); }
    if (s.chain > 1) { const g = HEAT[Math.min(6, s.chain - 1)], z = 1.5 + Math.min(2, s.chain * 0.18) + pop * 0.5; c.textAlign = "center"; c.font = `700 ${z}px Figtree`; c.lineJoin = "round"; c.lineWidth = 0.35; c.strokeStyle = ramps[g][0]; const y = Math.max(3.8, s.cy - 1.5), tx = Math.min(W - 1.3, Math.max(1.3, s.cx)); c.strokeText(`${s.chain}`, tx, y); c.fillStyle = ramps[g][3]; c.fillText(`${s.chain}`, tx, y); }
    if (ready && !over && s.phase !== "perk") {
      c.textAlign = "center"; c.fillStyle = S.text; c.font = `600 ${Math.max(0.85, 17 / st.scale)}px Figtree`; c.fillText(s.t ? "Touch to carry on" : "Swipe to start", W / 2, H * 0.45 + 4.2);
      if (!s.t) { const y = H * 0.45; c.strokeStyle = S.soft; c.lineWidth = 0.12; c.lineCap = "round"; c.setLineDash([0.35, 0.4]); c.beginPath(); c.moveTo(W / 2 - 3.6, y + 1.6); c.lineTo(W / 2 + 3.2, y - 1.42); c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(W / 2 + 2.5, y - 1.65); c.lineTo(W / 2 + 3.3, y - 1.47); c.lineTo(W / 2 + 2.85, y - 0.75); c.stroke(); }
    }
  }

  // ---- touch ----------------------------------------------------------------------------------

  const down = (e: PointerEvent) => {
    if (e.button || over || api.paused) return; st.wake(); try { st.canvas.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ }
    const [x, y] = st.toWorld(e); if (ready) ready = false; fingers.set(e.pointerId, { x, y, t: e.timeStamp, path: [{ x, y, t: performance.now() }], down: true });
  };
  const move = (e: PointerEvent) => {
    const q = fingers.get(e.pointerId); if (!q?.down || over || api.paused || ready) return; st.wake(); const all = e.getCoalescedEvents?.() ?? [], now = performance.now();
    // Every point the screen measured, not only the last one of this frame.
    for (const m of all.length ? all : [e]) {
      const there = s.list, [x, y] = st.toWorld(m), dt = Math.min(0.06, Math.max(0.002, (m.timeStamp - q.t) / 1000)), d = Math.hypot(x - q.x, y - q.y); if (d < 0.05) continue;
      for (const v of [...r.cut(s, q.x, q.y, x, y, dt)]) { happen(v); if (v.k === "bomb") blast(v.p, there); }
      if (d / dt > 28 && clock - swoosh > 0.2) { swoosh = clock; api.tone("whoosh", 1.2 + Math.min(1, d / dt / 120), 0.8); }
      q.x = x; q.y = y; q.t = m.timeStamp; q.path.push({ x, y, t: now }); if (q.path.length > 40) q.path.shift(); if (over) break;
    }
  };
  const up = (e: PointerEvent) => { const q = fingers.get(e.pointerId); if (!q?.down) return; q.down = false; st.wake(); r.lift(s); };
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointermove", move); st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up);
  if (s.cuts) api.score(s.score);

  /** A swipe through what falls next, keeping clear of bombs: from, to. `ahead` is how long it takes to get there. */
  function plan(ahead: number): [number, number, number, number] | null {
    const k = s.frost > 0 ? 0.45 : 1, soon = (p: r.Piece): [number, number] => [p.x + p.vx * ahead * k, p.y + p.vy * ahead * k + (p.pull * (ahead * k) ** 2) / 2], bombs = s.list.filter((p) => p.kind === "bomb").map(soon), l = s.list.filter((p) => { const [x, y] = soon(p); return p.kind !== "bomb" && x > 0.8 && x < W - 0.8 && y > 1.5 && y < H - 1.4 && (p.vy > -9 || p.kind === "perk"); }).sort((a, b) => b.vy - a.vy);
    for (const p of l) { const [px, py] = soon(p); let best: [number, number, number, number] | null = null, most = 0; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI, cx = Math.cos(a), cy = Math.sin(a), far = bombs.every(([x, y]) => Math.abs((x - px) * cy - (y - py) * cx) > 1.7 || Math.abs((x - px) * cx + (y - py) * cy) > 4.6); if (!far) continue; const n = l.filter((q) => { const [x, y] = soon(q); return Math.abs((x - px) * cy - (y - py) * cx) < 0.7; }).length; if (n > most) { most = n; const lim = (x: number, m: number) => Math.min(m - 0.3, Math.max(0.3, x)); best = [lim(px - cx * 3, W), lim(py - cy * 3, H), lim(px + cx * 3, W), lim(py + cy * 3, H)]; } } if (best) return best; }
    return null;
  }
  let stroke: { l: [number, number, number, number]; t: number } | null = null, rest = 0;
  return {
    destroy() { clearTimeout(timer); st.destroy(); still.remove(); }, relook: st.wake, resize() { [W, H] = size(); world.width = W; world.height = H; r.fit(s, W, H); fingers.clear(); halves = []; st.resize(); },
    pilot() {
      const now = performance.now(); if (over) { stroke = null; return null; }
      if (!stroke) { if (now < rest) return null; const l: [number, number, number, number] | null = ready ? [W / 2 - 3, H * 0.45 + 1.3, W / 2 + 3, H * 0.45 - 1.3] : plan(0.06); if (!l) return null; stroke = { l, t: now }; }
      const u = (now - stroke.t) / 110, [a, b, c, d] = stroke.l; if (u > 1.3) { stroke = null; rest = now + 120; return null; } const k = Math.min(1, u); return st.toHost(a + (c - a) * k, b + (d - b) * k);
    },
    demo(): Gesture | null { if (over) return null; const l = ready && !s.t ? [W / 2 - 3, H * 0.45 + 1.3, W / 2 + 3, H * 0.45 - 1.3] : ready ? [W / 2, H - 1, W / 2 + 0.1, H - 1] : plan(0.07); return l && [st.toHost(l[0], l[1]), st.toHost(l[2], l[3])]; },
  };
}
