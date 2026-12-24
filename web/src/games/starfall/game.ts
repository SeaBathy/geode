// Prism Wing: drawing, touch and sound. What happens is decided in rules.ts.
import { STEP, stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, mix, ramps } from "../../art";
import { bot } from "./bot";
import * as k from "./look";
import * as r from "./rules";

/** The ship moves a little further than the finger, so a thumb reaches everywhere. */
const GAIN = 1.3, NAMES = ["Blast", "Fan", "Seek", "Pierce", "Arc", "Blades", "Wings", "Mend", "Flare"], TUNE = [0, 2, 4, 7, 9];
const PAIRS: Record<string, string> = { "01": "Fire Fan", "02": "Ember Hawks", "03": "Drill Flame", "04": "Thunder Coal", "05": "Blazing Ring", "12": "Swallow Flock", "13": "Mirror Rain", "14": "Storm Fan", "15": "Sunflower", "23": "Needle Flock", "24": "Spark Hounds", "25": "Moon Guard", "34": "Lightning Rail", "35": "Jade Saw", "45": "Halo Storm" };
const BOSSES = ["Urchin", "Dust Moth", "Long Serpent", "Old Crown", "Twin Stars"];
interface Splint { x: number; y: number; vx: number; vy: number; s: number; a: number; w: number; t: number; life: number; hue: number }
interface Ring { x: number; y: number; r: number; t: number; life: number; hue: number; wide: number }

export function start(api: Api): Handle {
  const kept = r.ok(api.saved); let s: r.State = kept ? api.saved : r.begin(api.random()), ready = true, over = false, timer = 0, saved = 0, shown = -1;
  let tx = s.x, ty = s.y, lean = 0, scroll = 0, rush = 0, clock = 0, pop = 0, flash = 0, warn = 0, title = "", titleT = 0, under = "";
  let splints: Splint[] = [], rings: Ring[] = [], arcs: { x: number; y: number; x2: number; y2: number; t: number }[] = []; const ev: r.Event[] = [];
  let finger: { id: number; x: number; y: number } | null = null; const keys = new Set<string>();
  // The first creatures are already on their way while the ship waits.
  if (!kept) { for (let i = 0; i < 1.9 / STEP; i++) { s.cool = 1; r.step(s, STEP, s.x, s.y, ev); } ev.length = 0; }

  const f = (a: number, b: number) => a + (b - a) * Math.random(), zone = (n = s.sector) => k.ZONE[(n - 1) % k.ZONE.length];
  const part = () => { const m = r.mult(s), a = r.shardsFor(m); return m >= r.MOST_MULT ? 1 : (s.chain - a) / (r.shardsFor(m + 1) - a); };
  const splash = (x: number, y: number, hue: number, n: number, v: number) => { if (api.look.calm) n = Math.ceil(n / 3); for (let i = 0; i < n && splints.length < 150; i++) { const a = f(0, 6.28), q = v * f(0.35, 1); splints.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, s: f(0.08, 0.2), a: f(0, 6), w: f(-9, 9), t: 0, life: f(0.3, 0.65), hue }); } };
  const ringAt = (x: number, y: number, size: number, hue: number, life = 0.4, wide = 0.1) => { if (rings.length < 24) rings.push({ x, y, r: size, t: 0, life, hue, wide }); };
  const call = (a: string, b = "") => { title = a; under = b; titleT = 2.2; };
  const save = () => { if (!s.dead && s.t > 2) { saved = s.t; api.save(s); } };

  function heard(e: r.Event) {
    if (e.type === "shot") { if (s.volley % 4 === 0) api.tone("shoot", 0.75 + (s.burst > 0 ? 0.3 : 0), 0.16); }
    else if (e.type === "hurt") { if (Math.random() < 0.3) splash(e.x, e.y, 7, 1, 4); }
    else if (e.type === "kill") {
      const q = e.f, hue = q.k === r.BOSS ? k.BOSS_HUE[q.a] : k.HUE[q.k], big = q.k >= r.SPLIT && q.k <= r.WEAVER;
      splash(q.x, q.y, hue, q.k === r.BOSS ? 40 : big ? 14 : 7, big ? 9 : 6); ringAt(q.x, q.y, q.r * 1.9, hue, 0.3);
      if (q.k === r.BOSS) {
        const p: number[] = []; r.parts(q, p); for (let i = 0; i < p.length; i += 3) { const [x, y] = st.toHost(p[i], Math.max(0.5, p[i + 1])); api.burst(x, y, hue, i ? 1 : 2.2); ringAt(p[i], p[i + 1], 3, hue, 0.6, 0.2); }
        const [x, y] = st.toHost(q.x, Math.max(2, q.y)); api.tone("boom", 0.8); api.sound("surge", 0.8); api.buzz(30); st.shake(0.7); st.slow(0.25, 450); api.say(`+${(1500 * r.mult(s)).toLocaleString("en")}`, x, y + 40, 4); api.reward(hue, Math.min(7, 3 + s.bosses), x, y); rush = 1.6; call(`Sector ${s.sector}`, s.sector === 6 ? "It never ends" : ""); save();
      } else if (q.k === r.COMET) { const [x, y] = st.toHost(q.x, q.y); api.burst(x, y, 4, 1.4); api.reward(4, 3, x, y); api.say("Comet!", x, y, 4); api.tone("power", 1.3); api.buzz(16); } else if (big) { api.tone("boom", 1.7 + Math.random() * 0.2, 0.5); st.shake(0.12); api.buzz(8); } else api.tone("hit", 1.2 + Math.min(1, r.mult(s) * 0.08) + Math.random() * 0.1, 0.6);
    } else if (e.type === "graze") { const n = Math.floor(s.meter * r.FULL_GRAZE); api.note(5 + TUNE[n % 5] + 12 * Math.floor(n / 13), 90, 0.35); api.buzz(5); splash(e.x, e.y, 7, 2, 5); flash = 1; }
    else if (e.type === "burst") { const [x, y] = st.toHost(s.x, s.y); ringAt(s.x, s.y, 13, 7, 0.7, 0.5); ringAt(s.x, s.y, 8, 4, 0.6, 0.3); api.burst(x, y, 7, 1.6); api.chime(Math.min(12, 5 + e.n / 8)); api.tone("power"); api.say("Flare!", x, y - 70, 4); api.reward(4, 1, x, y); api.buzz(20); st.slow(0.35, 260); rush = 1; }
    else if (e.type === "hit") { splash(s.x, s.y, 7, 22, 10); ringAt(s.x, s.y, 4.5, 2, 0.5, 0.2); api.tone("boom", 1.3); api.buzz(30); st.shake(0.6); st.slow(0.2, s.hull ? 260 : 420); }
    else if (e.type === "dead") { const [x, y] = st.toHost(s.x, s.y); api.burst(x, y, 7, 2); lose(); }
    else if (e.type === "shard") api.tone("coin", 0.9 + Math.min(1, part()) * 0.6, 0.22);
    else if (e.type === "mult") { pop = 1; api.chime(e.n); }
    else if (e.type === "take") {
      const [x, y] = st.toHost(s.x, s.y), o = e.o, hue = k.GEM[o.k]; api.burst(x, y, hue, 0.9); ringAt(s.x, s.y, 3, hue, 0.5, 0.2); api.tone("power", 1.2, 0.8); api.buzz(14);
      const pair = s.slots.length === 2 ? PAIRS[s.slots.map((q) => q.g).sort().join("")] : "", fused = r.arms(s).fused;
      if (o.k < 6) { const lv = r.level(s, o.k); call(pair && (lv === 1 || e.swapped >= 0) ? pair : `${NAMES[o.k]} ${lv}`, fused && lv === 4 ? "Fused: light lances" : pair && (lv === 1 || e.swapped >= 0) ? s.slots.map((q) => NAMES[q.g]).join(" and ") : ""); } else call(NAMES[o.k]);
      ships.clear(); save();
    } else if (e.type === "lance") { api.tone("whoosh", 1.6, 1); ringAt(s.x, s.y - 1, 1.6, 7, 0.25, 0.2); }
    else if (e.type === "sweep") { const [x, y] = st.toHost(r.W / 2, 5); api.say("Clean sweep", x, y, 6); api.sound("gem", 0.5); if (s.waveNo % 3 === 0) api.reward(zone(), 1, x, y); }
    else if (e.type === "boss") { call(BOSSES[e.k], "Get ready"); warn = 1; api.tone("lose", 0.6, 0.8); api.buzz(20); save(); }
    else if (e.type === "bossGone") call(`Sector ${s.sector}`, "It got away");
    else if (e.type === "arc") { if (arcs.length < 20) arcs.push({ x: e.x, y: e.y, x2: e.x2, y2: e.y2, t: 0 }); }
    else if (e.type === "blast") { if (Math.random() < 0.4) ringAt(e.x, e.y, e.r, 2, 0.2, 0.12); }
    else if (e.type === "block") { splash(e.x, e.y, 6, 4, 5); ringAt(e.x, e.y, 0.8, 6, 0.25); api.tone("bounce", 1.6, 0.6); }
    else if (e.type === "lock") api.tone("bounce", 2, 0.5);
  }

  const st = stage(api, {
    reach: false,
    width: r.W, height: r.H,
    step(dt) {
      if (ready || over) return;
      const kx = +(keys.has("ArrowRight") || keys.has("d")) - +(keys.has("ArrowLeft") || keys.has("a")), ky = +(keys.has("ArrowDown") || keys.has("s")) - +(keys.has("ArrowUp") || keys.has("w"));
      if (kx || ky) { tx += kx * 10 * dt; ty += ky * 10 * dt; }
      tx = Math.min(r.W - 0.4, Math.max(0.4, tx)); ty = Math.min(r.H - 0.9, Math.max(2.5, ty));
      const was = s.x; ev.length = 0; r.step(s, dt, tx, ty, ev); lean += (Math.max(-1, Math.min(1, (s.x - was) / dt / 9)) - lean) * Math.min(1, dt * 12);
      for (const e of ev) heard(e);
      if (s.t - saved > 5) save();
    },
    draw,
    sleep: () => (ready || over) && !splints.length && !rings.length && !arcs.length && (api.look.calm || (over && timer === 0)),
    paused() { if (!over) { ready = true; finger = null; keys.clear(); save(); } },
  });

  // ---- pictures drawn once ---------------------------------------------------------------------------

  const art = new Map<string, HTMLCanvasElement>(), ships = new Map<string, HTMLCanvasElement>(); let near: HTMLCanvasElement | null = null, wallKey = "";
  /** A picture of something of radius 1 that reaches `reach` from its middle, sharp at `size` world units. */
  function pic(key: string, size: number, reach: number, paint: (c: CanvasRenderingContext2D) => void, white = 0) {
    let e = art.get(key); if (e) return e;
    const px = Math.max(8, size * st.scale * Math.min(devicePixelRatio || 1, 2.5)), [a, c] = canvas(px * reach * 2, px * reach * 2); e = a; c.translate(e.width / 2, e.height / 2); c.scale(px, px); paint(c);
    if (white) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-atop"; c.globalAlpha = white; c.fillStyle = "#fff"; c.fillRect(0, 0, e.width, e.height); }
    art.set(key, e); return e;
  }
  const put = (c: CanvasRenderingContext2D, e: HTMLCanvasElement, x: number, y: number, R: number, a = 0, sx = 1) => { if (!a && sx === 1) { c.drawImage(e, x - R, y - R, R * 2, R * 2); return; } c.save(); c.translate(x, y); c.rotate(a); c.scale(sx, 1); c.drawImage(e, -R, -R, R * 2, R * 2); c.restore(); };
  const glow = () => pic("glow", 1, 1, (c) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${((1 - i / 8) ** 2.2).toFixed(3)})`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); });

  // The far canyon stands still and is painted once, under the canvas: filling the whole screen on every frame is what makes cheap phones hot.
  const far = [0, 1].map(() => { const d = document.createElement("div"); d.style.cssText = "position:absolute;inset:0;pointer-events:none;background-size:100% 100%;transition:opacity .9s"; api.host.prepend(d); return d; }); let front = 0; st.canvas.style.position = "relative";
  function paintFar(z: number) {
    const S = api.look.scheme, q = ramps[z], u = 1 / st.scale, d = Math.min(devicePixelRatio || 1, 1.5), [e, c] = canvas(api.width * d, api.height * d), x0 = -st.left * u, y0 = -st.top * u, wide = r.W - 2 * x0, high = r.H - 2 * y0; c.scale(d * st.scale, d * st.scale); c.translate(-x0, -y0);
    const g = c.createLinearGradient(0, y0, 0, y0 + high); g.addColorStop(0, S.light ? mix(S.top, q[2], 0.34) : mix(S.bottom, q[0], 0.62)); g.addColorStop(0.55, S.light ? mix(S.top, q[3], 0.3) : mix(S.bottom, q[0], 0.28)); g.addColorStop(1, S.light ? S.top : mix(S.bottom, "#000000", 0.25)); c.fillStyle = g; c.fillRect(x0, y0, wide, high);
    // A cut moon of its own for every sector.
    c.save(); c.translate(r.W * (z % 2 ? 0.7 : 0.3), 4.6 + (z % 3)); c.scale(1.9, 1.9); c.globalAlpha = S.light ? 0.16 : 0.13; k.stone(c, q, Array.from({ length: 8 + (z % 4) * 2 }, (_, i, n = 8 + (z % 4) * 2) => [Math.cos((i / n) * 6.2832 + 0.3), Math.sin((i / n) * 6.2832 + 0.3)] as [number, number]), [0, 0], 0.62); c.restore();
    const w = k.wall(z, S, 2.6, 22, d * st.scale, false, 77 + z); c.drawImage(w, -0.05, y0, 2.6, 22); c.translate(r.W + 0.05, 0); c.scale(-1, 1); c.drawImage(w, 0, y0 - 9, 2.6, 22); c.drawImage(w, 0, y0 + 13, 2.6, 22); c.scale(-1, 1); c.translate(-r.W - 0.05, 0);
    if (x0 < -0.05) { c.fillStyle = S.light ? mix(S.bottom, q[1], 0.34) : mix(mix(S.bottom, "#000000", 0.25), q[0], 0.5); c.fillRect(x0, y0, -x0, high); c.fillRect(r.W, y0, -x0, high); if (-x0 > 3) { const w = -x0 * 0.62, e = k.wall(z, S, w, 22, d * st.scale, false, 31 + z); c.drawImage(e, x0, y0, w, 22); c.translate(r.W - x0, 0); c.scale(-1, 1); c.drawImage(e, 0, y0 - 2, w, 22); } }
    front = 1 - front; far[front].style.backgroundImage = `url(${e.toDataURL()})`; far[front].style.opacity = "1"; far[1 - front].style.opacity = "0";
  }
  function backdrop(c: CanvasRenderingContext2D, y0: number, y1: number) {
    const S = api.look.scheme, z = zone(), q = ramps[z], key = `${z} ${S.top} ${st.scale} ${api.width}`, high = y1 - y0;
    if (key !== wallKey) { wallKey = key; near = k.wall(z, S, 1.15, 16, Math.min(devicePixelRatio || 1, 2) * st.scale, true, 500 + z * 9); paintFar(z); }
    c.fillStyle = S.light ? q[1] : q[3];
    for (let i = 0; i < 46; i++) { const v = 0.4 + (i % 5) * 0.28, y = y0 + ((i * 7.13 + scroll * v) % high), x = (i * 3.917 + i * i * 0.31) % r.W, h = 0.05 + rush * 0.5 * v; c.globalAlpha = (S.light ? 0.16 : 0.22) + (i % 5) * 0.07; c.fillRect(x, y - h, 0.05, h * 2); } c.globalAlpha = 1;
    const off = (scroll * 1.5) % 16, strip = () => { for (let y = y0 - 16 + off; y < y1; y += 16) if (y + 16 > y0) c.drawImage(near!, 0, y, 1.15, 16); }; c.save(); c.translate(-0.05, 0); strip(); c.restore(); c.save(); c.translate(r.W + 0.05, 0); c.scale(-1, 1); strip(); c.restore();
  }

  function foe(c: CanvasRenderingContext2D, q: r.Foe) {
    const t = q.t; if (t < 0 || q.y < -2.4) return;
    const hit = q.hurt > 0, w = hit ? "w" : "";
    if (q.k === r.BOSS) {
      const p: number[] = []; r.parts(q, p); const a = q.a, look = Math.max(-1, Math.min(1, (s.x - q.x) / 4)), eyes = (x: number, y: number, R: number) => { const [ex, ey, er] = k.FACE[a], m = r.mood(q); k.eye(c, x - ex * R, y + ey * R, er * R, look, m * 0.2); k.eye(c, x + ex * R, y + ey * R, er * R, look, -m * 0.2); };
      if (a === 2) { const b = pic(`link${w}`, 0.7, 1.3, (d) => k.drawBoss(d, 5), hit ? 0.3 : 0), h = pic(`boss2${w}`, 1, 1.35, (d) => k.drawBoss(d, 2), hit ? 0.3 : 0); for (let i = p.length - 3; i >= 3; i -= 3) put(c, b, p[i], p[i + 1], p[i + 2] * 1.35, Math.sin(t * 3 - i) * 0.25); put(c, h, p[0], p[1], 1.35); eyes(p[0], p[1], 1); }
      else if (a === 4) for (let i = 0; i < 2; i++) { put(c, pic(`twin${i}${w}`, 1, 1.25, (d) => k.drawBoss(d, 4, i ? 5 : 6), hit ? 0.3 : 0), p[i * 3], p[i * 3 + 1], 1.25, t * (i ? -0.8 : 0.8)); eyes(p[i * 3], p[i * 3 + 1], 0.95); }
      else { const R = a === 1 ? 1.35 : q.r, e = pic(`boss${a}${w}`, R, 2, (d) => k.drawBoss(d, a), hit ? 0.3 : 0); put(c, e, q.x, q.y, R * 2, a === 0 ? t * 0.5 : 0, a === 1 ? 0.86 + 0.14 * Math.sin(t * 7) : 1); eyes(q.x, q.y, R); }
      return;
    }
    const e = pic(`foe${q.k}${w}`, q.k === r.ROCK ? 0.8 : q.r, 1.5, (d) => k.drawBody(d, q.k), hit ? 0.42 : 0), turn = q.k === r.BLOOM ? t * 0.8 : q.k === r.SPINNER ? t * 3 : q.k === r.ROCK ? t * ((q.id % 5) - 2) * 0.5 : q.k === r.COMET ? t * 4 : q.k === r.CHIP ? t * 5 : q.k === r.DART ? (q.p === 4 ? Math.atan2(q.vy, q.vx) - Math.PI / 2 : q.n ? Math.atan2(q.vy - q.y, q.vx - q.x) - Math.PI / 2 : 0) : Math.sin(t * 4 + q.id) * 0.13;
    if (q.k === r.COMET) { const g = glow(); c.globalAlpha = 0.35; for (let i = 1; i < 5; i++) put(c, g, q.x - q.a * i * 0.45, q.y, 0.8 - i * 0.1); c.globalAlpha = 1; }
    // A dart shows where it will dive.
    if (q.k === r.DART && q.n === 1 && q.p === 2) { const d = Math.hypot(q.vx - q.x, q.vy - q.y) || 1; c.strokeStyle = ramps[2][api.look.scheme.light ? 1 : 2]; c.globalAlpha = 0.6; c.lineWidth = 0.07; c.setLineDash([0.3, 0.25]); c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + ((q.vx - q.x) / d) * 22, q.y + ((q.vy - q.y) / d) * 22); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
    put(c, e, q.x, q.y, q.r * 1.5, turn, q.k === r.WEAVER ? 0.82 + 0.18 * Math.sin(t * 12) : 1);
  }

  function draw(c: CanvasRenderingContext2D, _m: number, dt: number) {
    const S = api.look.scheme, u = 1 / st.scale, x0 = -st.left * u, x1 = r.W - x0, y0 = -st.top * u, y1 = r.H - y0, move = ready || over ? 0 : dt;
    clock += dt; if (!api.look.calm || move) scroll += (api.look.calm ? 0.5 : 2.2 + rush * 14 + (s.burst > 0 ? 3 : 0)) * (ready || over ? dt * 0.35 : dt); rush = Math.max(0, rush - dt * 1.2); pop = Math.max(0, pop - dt * 3); flash = Math.max(0, flash - dt * 6); warn = Math.max(0, warn - dt * 0.6); titleT = Math.max(0, titleT - dt);
    backdrop(c, y0, y1);
    c.save(); c.beginPath(); c.rect(x0 < -0.5 ? 0 : x0, y0, x0 < -0.5 ? r.W : x1 - x0, y1 - y0); c.clip();

    // Columns of light: a thin line first, then the beam.
    for (const b of s.beams) {
      if (b.t < 1) { c.globalAlpha = 0.25 + b.t * 0.45; c.fillStyle = ramps[0][S.light ? 1 : 2]; const w = b.w * b.t; c.fillRect(b.x - b.w, b.from, 0.05, y1 - b.from); c.fillRect(b.x + b.w - 0.05, b.from, 0.05, y1 - b.from); c.globalAlpha *= 0.4; c.fillRect(b.x - w, b.from, w * 2, y1 - b.from); }
      else { const q = b.t < 1.4 ? 1 : Math.max(0, 1 - (b.t - 1.4) / 0.15); c.globalAlpha = q; for (const [w, t] of [[1.1, ramps[0][1]], [0.75, ramps[0][2]], [0.22, "#ffffff"]] as const) { c.fillStyle = t; c.fillRect(b.x - b.w * w * q, b.from, b.w * 2 * w * q, y1 - b.from); } }
      c.globalAlpha = 1;
    }
    for (const b of s.bits) { const e = pic("shard", 0.2, 1.1, (d) => k.drawSplinter(d, S.light ? 0 : 6)); put(c, e, b.x, b.y, 0.22, b.t * 4 + b.x); }
    for (const q of s.shots) {
      if (q.g === 9) { put(c, pic("lance", 0.5, 2.8, (d) => { k.drawShot(d, 7); }), q.x, q.y, 1.15, Math.atan2(q.vx, -q.vy)); continue; }
      const hue = q.g < 0 ? (S.light ? 0 : 7) : k.GEM[q.g], e = pic(`shot${hue}`, 0.25, 2.8, (d) => k.drawShot(d, hue)); put(c, e, q.x, q.y, q.r * 0.82 * 2.8, Math.atan2(q.vx, -q.vy));
    }
    for (const q of s.foes) foe(c, q);
    for (const a of arcs) { a.t += dt * 7; c.strokeStyle = ramps[3][S.light ? 1 : 3]; c.globalAlpha = Math.max(0, 1 - a.t); c.lineWidth = 0.09; c.beginPath(); c.moveTo(a.x, a.y); for (let i = 1; i < 4; i++) c.lineTo(a.x + ((a.x2 - a.x) * i) / 4 + Math.sin(i * 9 + a.x * 7) * 0.3, a.y + ((a.y2 - a.y) * i) / 4 + Math.cos(i * 7 + a.y * 5) * 0.3); c.lineTo(a.x2, a.y2); c.stroke(); } c.globalAlpha = 1; if (arcs.length) arcs = arcs.filter((a) => a.t < 1);
    for (const q of rings) { q.t += dt / q.life; c.globalAlpha = Math.max(0, 1 - q.t) * 0.85; c.strokeStyle = ramps[q.hue][S.light ? 1 : 2]; c.lineWidth = q.wide * (1 - q.t * 0.7); c.beginPath(); c.arc(q.x, q.y, q.r * (1 - (1 - Math.min(1, q.t)) ** 2.5), 0, 7); c.stroke(); } if (rings.length) rings = rings.filter((q) => q.t < 1); c.globalAlpha = 1;
    for (const q of splints) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - dt * 2.5; q.vy += 7 * dt; q.a += q.w * dt; const R = q.s * (1 - (q.t / q.life) ** 2); if (R > 0.01) put(c, pic(`spl${q.hue}`, 0.25, 1.1, (d) => k.drawSplinter(d, q.hue)), q.x, q.y, R * 1.3, q.a); } if (splints.length) splints = splints.filter((q) => q.t < q.life);

    if (!over) ship(c, dt);
    // Enemy shots go over everything else: they are what must be seen.
    for (const b of s.bullets) { const e = pic(`bul${b.k}`, 0.24, 1.9, (d) => k.drawBullet(d, b.k)); put(c, e, b.x, b.y, b.r * 1.12 * 1.9, b.k === 0 ? Math.atan2(b.vy, b.vx) + Math.PI / 2 : b.k === 2 ? b.t * 5 : 0); }
    c.restore(); prizes(c, u); hud(c, u, x0, x1, y0, y1);
  }

  function ship(c: CanvasRenderingContext2D, dt: number) {
    const S = api.look.scheme, [a, b] = [s.slots[0], s.slots[1]].map((q) => (q ? k.GEM[q.g] : -1)), key = `ship ${a} ${b}`; let e = ships.get(key);
    if (!e) { ships.clear(); art.delete("ship"); e = pic("ship", 0.85, 1.2, (d) => k.drawShip(d, a, b)); ships.set(key, e); }
    const bob = ready && !api.look.calm ? Math.sin(clock * 2.4) * 0.12 : 0, y = s.y + bob, blink = s.safe > 0 && !ready && s.safe < 2.6 && Math.floor(s.safe * 9) % 2 === 0;
    // Its wake, longer while a flare burns.
    const g = glow(); c.globalAlpha = S.light ? 0.5 : 0.6; for (let i = 0; i < 4; i++) { const n = (clock * 5 + i) % 4; put(c, pic(`wake${s.burst > 0}`, 0.3, 1, (d) => { d.fillStyle = ramps[s.burst > 0 ? 4 : 6][2]; d.beginPath(); d.moveTo(0, -1); d.lineTo(0.4, 0); d.lineTo(0, 1); d.lineTo(-0.4, 0); d.fill(); }), s.x - lean * 0.12 * n, y + 0.75 + n * (s.burst > 0 ? 0.34 : 0.2), 0.3 * (1 - n / 4)); } c.globalAlpha = 1;
    if (s.burst > 0 && !S.light) { c.globalAlpha = 0.4; put(c, g, s.x, y, 1.5); c.globalAlpha = 1; }
    if (s.wings) for (const q of [-1, 1]) put(c, pic(`pod${s.wings}`, 0.35, 1.15, (d) => k.stone(d, ramps[[6, 6, 4, 2][s.wings]], [[0, -1], [0.55, 0.1], [0, 0.95], [-0.55, 0.1]], [0, 0], 0.45)), s.x + q * 1.02, y + 0.25 + Math.sin(clock * 4 + q) * 0.06, 0.4);
    s.blades.forEach((v, i) => { const t = s.spin + (i / s.blades.length) * 6.2832; if (v > 0.2) c.globalAlpha = 0.22; put(c, pic("blade", 0.32, 1.15, (d) => k.stone(d, ramps[6], [[0, -1], [0.5, 0.15], [0, 0.85], [-0.5, 0.15]], [0, 0], 0.45, 0.1)), s.x + Math.cos(t) * 1.25, y + Math.sin(t) * 1.25, 0.4, t + Math.PI); c.globalAlpha = 1; });
    if (!blink) put(c, e, s.x, y, 0.85 * 1.2, lean * 0.22, 1 - Math.abs(lean) * 0.22); else { c.globalAlpha = 0.35; put(c, e, s.x, y, 0.85 * 1.2); c.globalAlpha = 1; }
    // The heart is all that can be hit. The ring round it fills with grazes.
    c.fillStyle = "#14182B"; c.beginPath(); c.arc(s.x, y, 0.2, 0, 7); c.fill(); c.fillStyle = flash > 0 ? "#fff" : ramps[4][2]; c.beginPath(); c.arc(s.x, y, 0.13, 0, 7); c.fill();
    const full = s.burst > 0 ? s.burst / 5 : s.meter; c.lineWidth = 0.1; c.lineCap = "round"; c.globalAlpha = 0.28 + flash * 0.4; c.strokeStyle = S.text; c.beginPath(); c.arc(s.x, y, 1, 0, 7); c.stroke(); c.globalAlpha = 1; if (full > 0.01) { c.strokeStyle = ramps[4][S.light ? 1 : 2]; c.lineWidth = 0.13 + flash * 0.08; c.beginPath(); c.arc(s.x, y, 1, -Math.PI / 2, -Math.PI / 2 + full * 6.2832); c.stroke(); } c.lineCap = "butt"; void dt;
  }

  // Words with a rim are slow to draw, so each is drawn once. Numbers are put together from single digits.
  const texts = new Map<string, HTMLCanvasElement>(), fit = canvas(1, 1)[1];
  function word(c: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, u: number, fill: string, weight: number, rim: string, seen = 1) {
    const d = Math.min(devicePixelRatio || 1, 2.5), big = Math.ceil(px), key = `${t}|${big}|${fill}|${weight}|${rim}`; let e = texts.get(key);
    if (!e) { if (texts.size > 90) texts.clear(); fit.font = `${weight} ${big}px Figtree`; const w = Math.ceil(fit.measureText(t).width) + big * 0.5, [a, g] = canvas(w * d, big * 1.5 * d); e = a; g.scale(d, d); g.font = fit.font; g.textAlign = "center"; if (rim) { g.strokeStyle = rim; g.lineWidth = big * 0.24; g.lineJoin = "round"; g.strokeText(t, w / 2, big * 1.1); } g.fillStyle = fill; g.fillText(t, w / 2, big * 1.1); texts.set(key, e); }
    const k = (u / d) * seen, w = e.width * k, h = e.height * k; c.drawImage(e, x - w / 2, y - (big * 1.1 * u) * seen, w, h); return (e.width / d - big * 0.5) * u;
  }
  const words = (c: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, u: number, fill: string, weight = 700, rim = "", seen = 1) => {
    if (!/^[\d,]{2,}$/.test(t)) { word(c, t, x, y, px, u, fill, weight, rim, seen); return; }
    fit.font = `${weight} ${Math.ceil(px)}px Figtree`; const w = [...t].map((q) => fit.measureText(q).width * u); let at = x - w.reduce((a, b) => a + b, 0) / 2; [...t].forEach((q, i) => { word(c, q, at + w[i] / 2, y, px, u, fill, weight, rim); at += w[i]; });
  };
  function prizes(c: CanvasRenderingContext2D, u: number) {
    const S = api.look.scheme, rim = S.light ? "#FFFFFF" : "#0B0F1C", room = (s.offers.length > 2 ? 2.9 : 3.8) * st.scale, big = Math.max(13, Math.min(24, st.scale * 0.5, room / 4.4));
    for (const o of s.offers) {
      if (o.k < 0 || o.y < -2) continue; const q = 1 + 0.06 * Math.sin(clock * 5 + o.x), hue = k.GEM[o.k];
      c.globalAlpha = S.light ? 0.5 : 0.35; c.strokeStyle = ramps[hue][S.light ? 1 : 2]; c.lineWidth = 0.08; c.beginPath(); c.arc(o.x, o.y, 1.12 * q, 0, 7); c.stroke(); c.globalAlpha = 1;
      put(c, pic(`prize${o.k}`, 0.75, 1.2, (d) => { if (o.k < 6) k.stone(d, ramps[hue], Array.from({ length: [8, 5, 10, 6, 7, 4][o.k] }, (_, i, n = [8, 5, 10, 6, 7, 4][o.k]) => [Math.cos((i / n) * 6.2832 - 1.5708), Math.sin((i / n) * 6.2832 - 1.5708)] as [number, number]), [0, 0], 0.55, 0.05); else k.drawPrize(d, o.k); }), o.x, o.y, 0.75 * 1.2 * q);
      c.textAlign = "center"; const fresh = o.k < 6 ? r.swap(s, o.k) : null; words(c, NAMES[o.k], o.x, o.y + 1.25 + big * 0.75 * u, big, u, S.light ? "#1B2430" : "#fff", 800, rim);
      if (big < 15) continue;
      const tell = !fresh ? (o.k === 7 ? "one facet" : o.k === 6 ? "side fire" : "at once") : fresh.out >= 0 ? `for ${NAMES[s.slots[fresh.out].g]}` : fresh.lv > 1 ? `level ${fresh.lv}` : "new"; words(c, tell, o.x, o.y + 1.25 + big * 1.65 * u, big * 0.8, u, S.light ? ramps[hue][0] : ramps[hue][2], 700, rim);
    }
  }

  function hud(c: CanvasRenderingContext2D, u: number, x0: number, x1: number, y0: number, y1: number) {
    const S = api.look.scheme, side = st.left > 130, m = r.mult(s), rim = S.light ? "#F4F6F0" : "#0B0F1C", ink = S.light ? "#1B2430" : "#FFFFFF", mid = r.W / 2;
    // Beside the field when there is room, over its edges when not.
    c.textAlign = "center"; const sx = side ? x0 / 2 : mid, sy = side ? y0 + 70 * u : y0 + 32 * u; words(c, s.score.toLocaleString("en"), sx, sy, 28, u, ink, 800, rim);
    const boss = s.foes.find((q) => q.k === r.BOSS), gold = S.light ? ramps[4][0] : ramps[4][2]; words(c, `×${m}`, sx, sy + 30 * u, 22, u, gold, 800, rim, 1 + pop * 0.5);
    c.globalAlpha = 0.25; c.fillStyle = ink; c.fillRect(sx - 36 * u, sy + 38 * u, 72 * u, 4 * u); c.globalAlpha = 1; c.fillStyle = gold; c.fillRect(sx - 36 * u, sy + 38 * u, 72 * u * part(), 4 * u);
    if (boss && boss.t > 0.5) { const w = Math.min(r.W - 1.4, 7.5), y = side ? 0.5 : sy + 54 * u, q = Math.max(0, boss.hp / boss.max), hue = ramps[k.BOSS_HUE[boss.a]]; c.fillStyle = "#12131F"; c.globalAlpha = 0.75; c.beginPath(); c.roundRect(mid - w / 2 - 2 * u, y - 2 * u, w + 4 * u, 14 * u, 7 * u); c.fill(); c.globalAlpha = 1; if (q > 0.01) { c.fillStyle = hue[1]; c.beginPath(); c.roundRect(mid - w / 2, y, w * q, 10 * u, 5 * u); c.fill(); c.fillStyle = hue[2]; c.fillRect(mid - w / 2 + 4 * u, y + 2 * u, Math.max(0, w * q - 8 * u), 3 * u); } c.fillStyle = "#12131F"; for (const t of [0.33, 0.66]) c.fillRect(mid - w / 2 + w * t, y, 2 * u, 10 * u); }
    const hx = side ? x0 / 2 - 34 * u : 24 * u, hy = side ? sy + 92 * u : y1 - 24 * u;
    for (let i = 0; i < r.HULL; i++) { const on = i < s.hull; if (!on) c.globalAlpha = 0.3; put(c, pic(`hull${on}`, 0.4, 1.15, (d) => k.stone(d, on ? ramps[7] : (["#2A3040", "#4A5266", "#59627A", "#727C96"] as k.Ramp), [[0, -1], [0.72, 0], [0, 1], [-0.72, 0]], [0, 0], 0.5)), hx + i * 30 * u, hy, 17 * u); c.globalAlpha = 1; }
    const gx = side ? x1 - (x1 - r.W) / 2 : x1 - 92 * u, gy = side ? y0 + 66 * u : y1 - 24 * u;
    [0, 1].forEach((i) => { const q = s.slots[i], x = side ? gx : gx + i * 54 * u, y = side ? gy + i * 74 * u : gy; if (!q) { c.globalAlpha = 0.35; c.strokeStyle = ink; c.lineWidth = 2 * u; c.setLineDash([4 * u, 4 * u]); c.beginPath(); c.arc(x, y - 4 * u, 14 * u, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; return; } put(c, pic(`set${q.g}`, 0.5, 1.1, (d) => k.stone(d, ramps[k.GEM[q.g]], Array.from({ length: 8 }, (_, j) => [Math.cos(j * 0.7854 + 0.39), Math.sin(j * 0.7854 + 0.39)] as [number, number]), [0, 0], 0.55)), x, y - 5 * u, 16 * u); for (let j = 0; j < r.TOP; j++) { c.globalAlpha = j < q.lv ? 1 : 0.25; c.fillStyle = j < q.lv ? gold : ink; c.beginPath(); c.arc(x + (j - 2) * 8 * u, y + 17 * u, 2.6 * u, 0, 7); c.fill(); } c.globalAlpha = 1; if (side) words(c, NAMES[q.g], x, y + 38 * u, 16, u, ink, 600); });
    if (titleT > 0 && !over && !ready) { const q = Math.min(1, titleT * 2, (2.2 - titleT) * 6); c.globalAlpha = Math.max(0, q); const big = Math.max(26, Math.min(46, st.scale * 1.05)), y = r.H * 0.4; words(c, title, mid, y, big, u, ink, 800, rim); if (under) words(c, under, mid, y + big * 0.95 * u, big * 0.55, u, gold, 700, rim); c.globalAlpha = 1; }
    if (warn > 0 && !api.look.calm) { c.globalAlpha = Math.abs(Math.sin(warn * 9)) * 0.5 * Math.min(1, warn * 2); c.fillStyle = ramps[2][1]; c.fillRect(0, 0, r.W, 6 * u); c.fillRect(0, 0, 4 * u, r.H); c.fillRect(r.W - 4 * u, 0, 4 * u, r.H); c.globalAlpha = 1; }
    if (ready && !over) {
      const y = Math.max(6, Math.min(r.H - 5.4, s.y - 4.4)), big = Math.max(20, Math.min(28, st.scale * 0.66)); words(c, s.t > 2.5 ? "Drag to carry on" : "Drag anywhere to fly", mid, y, big, u, ink, 800, rim);
      if (s.t < 2.5) words(c, "It fires by itself", mid, y + big * 1.3 * u, big * 0.75, u, gold, 700, rim);
      // A thumb that shows the way.
      const q = api.look.calm ? 0.6 : Math.sin(clock * 2), tx = mid + q * 1.7, ty = Math.min(y1 - 34 * u, s.y + 1.9); c.strokeStyle = ink; c.globalAlpha = 0.45; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(mid - 2.3, ty); c.lineTo(mid + 2.3, ty); for (const e of [-1, 1]) { c.moveTo(mid + e * 2, ty - 0.3); c.lineTo(mid + e * 2.35, ty); c.lineTo(mid + e * 2, ty + 0.3); } c.stroke(); c.globalAlpha = 0.9; c.fillStyle = gold; c.beginPath(); c.arc(tx, ty, 0.42, 0, 7); c.fill(); c.globalAlpha = 1;
    }
    const n = s.score; if (n !== shown && (n > 0 || shown > 0)) { shown = n; api.score(n); }
  }

  // ---- play ------------------------------------------------------------------------------------------

  function lose() {
    over = true; finger = null; api.tone("lose");
    timer = window.setTimeout(() => { timer = 0; api.end({ won: false, title: "Wing broken", text: r.mult(s) < s.bestMult ? `Your best was ×${s.bestMult}. Being hit halves it.` : undefined, figures: [["Sector", `${s.sector}`], ["Grazes", `${s.grazes}`]], more: { label: "Carry on, mended", act: () => { r.rescue(s); over = false; ready = true; tx = s.x; ty = s.y; s.y = ty = Math.max(13, s.y); save(); api.sound("surge", 0.6); st.wake(); } } }); }, 600);
  }
  function begin() { if (!ready) return; ready = false; tx = s.x; ty = s.y; api.tone("whoosh", 1.2); if (s.t < 2.5) call("Sector 1"); }
  const down = (e: PointerEvent) => { if (over || api.paused || e.button > 0 || finger) return; finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { st.canvas.setPointerCapture(e.pointerId); } catch { /* A made-up pointer cannot be held. */ } begin(); st.wake(); };
  const drag = (e: PointerEvent) => { if (!finger || e.pointerId !== finger.id || over) return; tx = Math.min(r.W - 0.4, Math.max(0.4, tx + ((e.clientX - finger.x) / st.scale) * GAIN)); ty = Math.min(r.H - 0.9, Math.max(2.5, ty + ((e.clientY - finger.y) / st.scale) * GAIN)); finger.x = e.clientX; finger.y = e.clientY; };
  const up = (e: PointerEvent) => { if (finger?.id === e.pointerId) finger = null; };
  const steer = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "d", "w", "s"], key = (e: KeyboardEvent) => { if (api.paused || over) return; if (steer.includes(e.key)) { e.preventDefault(); keys.add(e.key); begin(); st.wake(); } }, let_ = (e: KeyboardEvent) => keys.delete(e.key);
  const el = st.canvas; el.addEventListener("pointerdown", down); el.addEventListener("pointermove", drag); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); addEventListener("keydown", key); addEventListener("keyup", let_);

  const pilotBot = bot({ late: 0.04, every: 0.05, blur: 0.02, look: 1, many: 60, miss: 0, speed: 12, greed: 0.7 }, r.where);
  const clean = () => { art.clear(); ships.clear(); texts.clear(); wallKey = ""; st.resize(); };
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", key); removeEventListener("keyup", let_); st.destroy(); far.forEach((d) => d.remove()); }, resize: clean, relook: clean,
    pilot() {
      if (over) return null; const home: [number, number] = [api.width / 2, api.height * 0.72]; if (!finger) return home;
      const [gx, gy] = pilotBot.think(s, s.t), b = el.getBoundingClientRect(), x = finger.x - b.x + ((gx - tx) * st.scale) / GAIN, y = finger.y - b.y + ((gy - ty) * st.scale) / GAIN;
      return x < 4 || y < 4 || x > api.width - 4 || y > api.height - 4 ? null : [x, y];
    },
    demo(): Gesture | null {
      if (over) return null; const a: [number, number] = [api.width / 2, api.height * 0.7]; if (ready) return [a, [a[0] + 12, a[1]]];
      const [gx, gy] = pilotBot.think(s, s.t), put = (v: number, most: number) => Math.min(most - 6, Math.max(6, v)); return [a, [put(a[0] + ((gx - s.x) * st.scale) / GAIN, api.width), put(a[1] + ((gy - s.y) * st.scale) / GAIN, api.height)]];
    },
  };
}
