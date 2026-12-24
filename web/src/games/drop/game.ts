// Gem Drop. Physics at the top (world units, y down), drawing and touch below.
import { evenly, frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import { type Body, Circle, Edge, Vec2, World } from "planck";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawCut, drawLight, GEM, KINDS, NAMES } from "./gems";

// ---- the jar --------------------------------------------------------------------------------

const W = 5.6, FLOOR = 8.7, LINE = 1.75, HOLD = 0.82, STEP = 1 / 120, PATIENCE = 2.6;
const R = [0.27, 0.36, 0.47, 0.6, 0.73, 0.88, 1.04, 1.21, 1.4, 1.62];
const GROW = 0.1;
/** Finishing the largest gem empties the jar. The one before it pops every little gem, and the two before that the little ones nearby. */
const STAR = KINDS - 1, WAVE = 6, BANG = 0.9;

interface Gem { kind: number; body: Body; age: number; grow: number; size: number; pop: number; hit: boolean; fuse: number; px: number; py: number; pa: number }
type Row = [kind: number, x: number, y: number, a: number, vx: number, vy: number, w: number];
interface Snap { gems: Row[]; hand: number; next: number; dealt: number; score: number; drops: number; top: number; bangs?: number }
interface Saved extends Snap { history: Snap[] }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const okSnap = (s: any): s is Snap => !!s && Array.isArray(s.gems) && s.gems.length < 400 && s.gems.every((g: any) => Array.isArray(g) && g.length === 7 && g.every(num) && Number.isInteger(g[0]) && g[0] >= 0 && g[0] < KINDS)
  && [s.hand, s.next].every((k) => Number.isInteger(k) && k >= 0 && k < 5) && [s.dealt, s.score, s.drops, s.top, s.bangs ?? 0].every((n) => Number.isInteger(n) && n >= 0) && s.dealt < 1e5;
const okSaved = (s: any): s is Saved => okSnap(s) && Array.isArray((s as any).history) && (s as any).history.every(okSnap);

export function start(api: Api): Handle {
  const world = new World({ gravity: new Vec2(0, 24), allowSleep: true });
  const walls = world.createBody();
  for (const [a, b, c, d] of [[0, -60, 0, FLOOR], [W, -60, W, FLOOR], [0, FLOOR, W, FLOOR]]) walls.createFixture({ shape: new Edge(new Vec2(a, b), new Vec2(c, d)), friction: 0.4, restitution: 0.05 });

  let gems: Gem[] = [];
  function add(kind: number, x: number, y: number, size = R[kind]): Gem {
    const body = world.createBody({ type: "dynamic", position: new Vec2(x, y), angularDamping: 2.5, linearDamping: 0.15 });
    const g: Gem = { kind, body, age: 0, grow: 1, size, pop: 0, hit: false, fuse: -1, px: x, py: y, pa: 0 };
    body.setUserData(g); fit(g, size); gems.push(g);
    return g;
  }
  function fit(g: Gem, size: number) {
    const f = g.body.getFixtureList();
    if (f) g.body.destroyFixture(f);
    g.size = size; g.body.createFixture({ shape: new Circle(size), density: 1, friction: 0.35, restitution: 0.12 }); g.body.setAwake(true);
  }
  const remove = (g: Gem) => { world.destroyBody(g.body); gems = gems.filter((x) => x !== g); };
  /** How far a gem falls straight down at x before it touches something. */
  function rest(x: number, r: number): [number, Gem | null] {
    let y = FLOOR - r, on: Gem | null = null;
    for (const g of gems) { const p = g.body.getPosition(), dx = p.x - x, s = r + g.size; if (Math.abs(dx) < s && p.y > HOLD) { const t = p.y - Math.sqrt(s * s - dx * dx); if (t < y) { y = t; on = g; } } }
    return [y, on];
  }

  // ---- state --------------------------------------------------------------------------------

  // Only small kinds are dealt, the first few smaller still. The same round always deals the same gems.
  const deals: number[] = [];
  const deal = (i: number) => { while (deals.length <= i) deals.push([0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4][Math.floor(api.random() * (deals.length < 4 ? 8 : 12))]); return deals[i]; };
  const q = (v: number) => Math.round(v * 1e4) / 1e4;
  let hand = deal(0), next = deal(1), dealt = 2, score = 0, drops = 0, top = 0, bangs = 0, history: Snap[] = [];
  let aim = W / 2, shown = W / 2, held = true, wait = 0, dropping = false, aiming = false, over = false, frame = 0, left = 0;
  let chain = 0, quiet = 9, late = 0, armed = true, still = 0, unsaved = false, shake = 0, dim = 0, fresh = 1, timer = 0, bang = 0;

  const snap = (): Snap => ({ gems: gems.map((g) => { const p = g.body.getPosition(), v = g.body.getLinearVelocity(); return [g.kind, q(p.x), q(p.y), q(g.body.getAngle() % (2 * Math.PI)), q(v.x), q(v.y), q(g.body.getAngularVelocity())]; }), hand, next, dealt, score, drops, top, bangs });
  function restore(s: Snap) {
    gems.slice().forEach(remove);
    for (const [k, x, y, a, vx, vy, w] of s.gems) {
      const g = add(k, Math.min(W - R[k], Math.max(R[k], x)), Math.min(FLOOR - R[k], y)); g.body.setAngle(a); g.pa = a; g.hit = true;
      if (vx || vy || w) { g.body.setLinearVelocity(new Vec2(vx, vy)); g.body.setAngularVelocity(w); } else g.body.setAwake(false);
    }
    ({ hand, next, dealt, score, drops, top } = s); bangs = s.bangs ?? 0; deal(dealt);
    // Closed while a star stone was about to burst.
    bang = gems.some((g) => g.kind === STAR) ? BANG : 0;
    chain = late = still = 0; quiet = 9; left = 0; dropping = aiming = false; held = true; wait = 0; fresh = 0;
  }
  const save = () => api.save({ ...snap(), history } satisfies Saved);
  function bar() {
    api.score(score);
    api.tools([
      { icon: "undo", label: "Undo", off: !history.length || over, act: undo },
      { icon: "swap", label: "Swap", off: over, act: () => { if (over || !held || dropping) return; [hand, next] = [next, hand]; fresh = 0; clampAim(); api.sound("select"); save(); wake(); } },
    ]);
  }
  /** Pop: every gem of the smallest kind in the jar bursts. */
  const power = () => api.power({ icon: "bolt", label: "Pop small", need: 12, act: (spend) => {
    if (over || !gems.length || busy()) return;
    const k = Math.min(...gems.map((g) => g.kind)), hit = gems.filter((g) => g.kind === k);
    history = [...history, snap()].slice(-10);
    for (const g of hit) { const p = g.body.getPosition(); api.burst(...toScreen(p.x, p.y), GEM[k], 0.9); remove(g); }
    // What rested on them has to notice.
    gems.forEach((g) => g.body.setAwake(true)); still = 0; score += hit.length * (k + 1);
    spend(); save(); unsaved = true; bar(); wake();
  } });
  function undo() {
    const s = history.at(-1);
    if (!s || timer || busy()) return;
    history = history.slice(0, -1); over = false; dim = 0; restore(s);
    // The clock stays off until the next drop, so a crowded jar gives time to think.
    armed = false; api.sound("undo"); save(); bar(); wake();
  }

  const clampAim = () => { const r = R[hand] + 0.01; aim = Math.min(W - r, Math.max(r, aim)); };
  function drop() {
    history = [...history, snap()].slice(-10);
    const g = add(hand, aim, HOLD); g.body.setLinearVelocity(new Vec2(0, 2));
    // A hair of spin keeps equal gems from balancing on top of one another.
    g.body.setAngularVelocity(drops % 2 ? 0.4 : -0.4);
    hand = next; next = deal(dealt++); drops++;
    held = dropping = false; wait = 0.34; fresh = 0; chain = 0; armed = true; still = 0;
    sfx.pick(hand); api.buzz(6); save(); unsaved = true; bar();
  }

  const busy = () => bang > 0 || gems.some((g) => g.fuse >= 0);
  /** Lights every gem that passes, the nearest first. */
  function light(x: number, y: number, which: (g: Gem, d: number) => boolean) {
    let n = 0;
    for (const g of gems) { const p = g.body.getPosition(), d = Math.hypot(p.x - x, p.y - y); if (g.fuse < 0 && which(g, d)) { g.fuse = d * 0.07; n++; } }
    return n;
  }
  function join(a: Gem, b: Gem) {
    const p = a.body.getPosition(), o = b.body.getPosition(), x = (p.x + o.x) / 2, y = (p.y + o.y) / 2, v = a.body.getLinearVelocity(), u = b.body.getLinearVelocity();
    const vx = (v.x + u.x) / 2, vy = (v.y + u.y) / 2, k = Math.min(STAR, a.kind + 1), [sx, sy] = toScreen(x, y), gem = GEM[k];
    remove(a); remove(b);
    chain = quiet < 1.1 ? chain + 1 : 1; quiet = 0; still = 0;
    const g = add(k, Math.min(W - R[k], Math.max(R[k], x)), Math.min(FLOOR - R[k], y), R[k - 1]);
    g.grow = 0; g.hit = true; g.pop = 1; g.body.setLinearVelocity(new Vec2(vx * 0.5, Math.min(vy * 0.5, 0) - 0.6)); g.body.setAngularVelocity((u.x - v.x) * 0.2);
    score += (k * (k + 1)) / 2;
    api.burst(sx, sy, gem, 0.35 + k * 0.19); j.gem(sx, sy, gem, 20 + k * 6, 1 + k * 0.15); j.ring(sx, sy, 16 + k * 6); sfx.burst(Math.min(9, k + chain - 1)); if (k >= 5) j.shake(2 + k); api.chime(Math.min(12, k + chain - 1)); api.buzz(Math.min(20, 6 + k * 1.5));
    if (k >= 2) api.reward(gem, k >= 8 ? 3 : k >= 5 ? 2 : 1, sx, sy);
    if (k > 5 && !api.look.calm) shake = (k - 5) * 0.2;
    const hit = k >= WAVE && k < STAR ? light(x, y, (e, d) => e !== g && e.kind <= k - 4 && (k === STAR - 1 || d < R[k] + e.size + 0.35 * (k - 4))) : 0;
    if (k === STAR) { bang = BANG; api.say(`${NAMES[k]}!`, sx, sy, 4); api.sound("surge"); sfx.orb(); j.flash(sx, sy, 160); j.stars(sx, sy, 60, 10); }
    else if (k > top && k >= 4) { api.say(`${NAMES[k]}!`, sx, sy, gem); if (k >= 6) api.sound("surge", 0.7); }
    else if (hit > 2) api.say("Shockwave!", sx, sy, gem);
    else if (chain >= 3) api.say(`×${chain}`, sx, sy, gem);
    top = Math.max(top, k); bar();
  }
  /** The star stone goes off and takes the whole jar with it. */
  function explode() {
    const star = gems.find((g) => g.kind === STAR);
    if (!star) return;
    const p = star.body.getPosition(), [x, y] = toScreen(p.x, p.y);
    light(p.x, p.y, () => true); bangs++; score += 500;
    api.burst(x, y, 4, 2.5); api.burst(x, y, GEM[STAR], 2.5); api.sound("diamond"); sfx.combo(); j.confetti(x, y - 40, api.width); j.shake(10); api.buzz(40); api.reward(4, 8, x, y); api.say("Jar cleared! +500", x, y, 4);
    if (!api.look.calm) shake = 1.1;
    bar();
  }

  function tick() {
    for (const g of gems) { const p = g.body.getPosition(); g.px = p.x; g.py = p.y; g.pa = g.body.getAngle(); g.age += STEP; if (g.grow < 1) { g.grow = Math.min(1, g.grow + STEP / GROW); fit(g, R[g.kind - 1] + (R[g.kind] - R[g.kind - 1]) * g.grow); } }
    if (bang > 0 && (bang -= STEP) <= 0) { bang = 0; explode(); }
    for (const g of gems.filter((e) => e.fuse >= 0)) if ((g.fuse -= STEP) < 0) {
      const p = g.body.getPosition(); score += g.kind + 1; api.burst(...toScreen(p.x, p.y), GEM[g.kind], 0.5 + g.kind * 0.1); remove(g);
      gems.forEach((e) => e.body.setAwake(true)); still = 0; unsaved = true; bar();
    }
    world.step(STEP, 10, 6);
    quiet += STEP;
    const pairs: [Gem, Gem][] = [], used = new Set<Gem>();
    for (let c = world.getContactList(); c; c = c.getNext()) {
      if (!c.isTouching()) continue;
      const a = c.getFixtureA().getBody().getUserData() as Gem | null, b = c.getFixtureB().getBody().getUserData() as Gem | null;
      for (const g of [a, b]) if (g && !g.hit) { g.hit = true; api.sound("select", 0.25 + g.kind * 0.08); }
      if (a && b && a.kind === b.kind && a.kind < STAR && a.fuse < 0 && b.fuse < 0 && a.grow >= 1 && b.grow >= 1 && !used.has(a) && !used.has(b)) { used.add(a); used.add(b); pairs.push([a, b]); }
    }
    for (const [a, b] of pairs) join(a, b);
    const crowd = armed && !over && !busy() && !api.host.closest("[inert]") && gems.some((g) => g.hit && g.age > 0.7 && g.body.getPosition().y - g.size < LINE);
    late = crowd ? late + STEP : Math.max(0, late - STEP * 4);
    if (late > PATIENCE) lose();
    // Creep too slow to see would otherwise keep the jar awake.
    still = gems.every((g) => g.grow >= 1 && g.body.getLinearVelocity().length() < 0.06 && Math.abs(g.body.getAngularVelocity()) < 0.12) ? still + STEP : 0;
    if (still > 0.45) gems.forEach((g) => { if (g.body.isAwake()) { g.body.setLinearVelocity(new Vec2(0, 0)); g.body.setAngularVelocity(0); g.body.setAwake(false); } });
  }
  function lose() {
    over = true; bar(); api.buzz(20);
    sfx.lose(); timer = window.setTimeout(() => { timer = 0; api.end({ won: false, title: "The jar is full", figures: [["Drops", `${drops}`], ["Largest", NAMES[top]], ...(bangs ? [["Jars cleared", `${bangs}`] as [string, string]] : [])], undo }); }, 700);
  }
  const asleep = () => !busy() && gems.every((g) => !g.body.isAwake() && g.grow >= 1);

  // ---- drawing ------------------------------------------------------------------------------

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; canvas.setAttribute("aria-label", "Jar of gems"); api.host.append(canvas);
  const j = new Juice(api.host, () => api.look.calm, canvas);
  let s = 60, ox = 0, oy = 0, side = false, dpr = 1;
  let cuts = new Map<string, HTMLCanvasElement>();
  const toScreen = (x: number, y: number): [number, number] => [ox + x * s, oy + y * s];
  function layout() {
    const w = api.width, h = api.height;
    dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = w * dpr; canvas.height = h * dpr;
    side = w > h * 0.95;
    const head = side ? 0 : 46;
    s = Math.min((w - (side ? 220 : 14)) / W, (h - head - 10) / FLOOR);
    ox = (w - W * s) / 2; oy = head + (h - head - 8 - FLOOR * s) / 2; cuts = new Map();
    wake();
  }
  function sprite(k: number, r: number, light: boolean) {
    const px = Math.ceil(r * dpr) + 1, id = `${k} ${px} ${light}`;
    let e = cuts.get(id);
    if (!e) { e = document.createElement("canvas"); e.width = e.height = px * 2; const x = e.getContext("2d")!; x.translate(px, px); if (light) drawLight(x, k, r * dpr); else drawCut(x, k, r * dpr, api.look.colourblind); cuts.set(id, e); }
    return e;
  }
  function gem(k: number, x: number, y: number, r: number, a = 0, scale = 1) {
    const u = sprite(k, r, false), v = (u.width / dpr) * scale;
    c.save(); c.translate(x, y); c.save(); c.rotate(a); c.drawImage(u, -v / 2, -v / 2, v, v); c.restore();
    c.drawImage(sprite(k, r, true), -v / 2, -v / 2, v, v); c.restore();
  }
  /** The jar's far wall: deep blue glass, lighter at the bottom where the light pools. */
  let back: HTMLCanvasElement | null = null;
  function inside(w: number, h: number, rr: number) {
    const e = document.createElement("canvas"); e.width = Math.ceil(w * dpr); e.height = Math.ceil(h * dpr); const g = e.getContext("2d")!; g.scale(dpr, dpr); g.beginPath(); g.roundRect(0, 0, w, h, [0, 0, rr, rr]); g.clip();
    const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, "rgba(40,70,140,.10)"); a.addColorStop(1, "rgba(60,130,210,.34)"); g.fillStyle = a; g.fillRect(0, 0, w, h);
    const b = g.createRadialGradient(w / 2, h * 1.05, 0, w / 2, h * 1.05, w * 0.8); b.addColorStop(0, "rgba(130,220,255,.36)"); b.addColorStop(1, "rgba(130,220,255,0)"); g.fillStyle = b; g.fillRect(0, 0, w, h);
    const d = g.createLinearGradient(0, 0, w, 0); d.addColorStop(0, "rgba(5,10,40,.5)"); d.addColorStop(0.1, "rgba(5,10,40,0)"); d.addColorStop(0.9, "rgba(5,10,40,0)"); d.addColorStop(1, "rgba(5,10,40,.5)"); g.fillStyle = d; g.fillRect(0, 0, w, h); return e;
  }
  function draw(dt: number) {
    const S = api.look.scheme, w = api.width, ink = S.light ? "0,0,0" : "255,255,255", mix = left / STEP;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, api.height);
    c.fillStyle = S.soft; c.font = "600 16px Figtree"; c.textBaseline = "middle"; c.textAlign = "center";
    if (side) {
      const rx = (ox + W * s + w) / 2, lx = ox / 2, u = Math.min(22, api.height / 12.5);
      c.fillText("Next", rx, api.height * 0.2); gem(next, rx, api.height * 0.2 + 46, Math.min(30, R[next] * 46));
      for (let k = 0; k < KINDS; k++) { c.globalAlpha = k <= Math.max(top, 4) ? 1 : 0.35; gem(k, lx + (k % 2 ? 1 : -1) * u * 1.15, api.height / 2 + (Math.floor(k / 2) - 2) * u * 2.3, u); }
    } else {
      const L = Math.max(8, ox), right = Math.min(w - 8, ox + W * s), u = Math.min(12, (right - L - 104) / 21.5);
      for (let k = 0; k < KINDS; k++) { c.globalAlpha = k <= Math.max(top, 4) ? 1 : 0.35; gem(k, L + u + k * u * 2.15, 22, u); }
      c.globalAlpha = 1; c.textAlign = "right"; c.fillText("Next", right - 44, 23); gem(next, right - 19, 22, 12 + next * 1.6);
    }
    c.globalAlpha = 1;
    if (shake > 0) { shake = Math.max(0, shake - dt * 2.4); c.translate(Math.sin(shake * 60) * shake * 5, Math.cos(shake * 47) * shake * 4); }

    // The glass.
    const x0 = ox, x1 = ox + W * s, y0 = oy + LINE * s, y1 = oy + FLOOR * s, rr = 0.24 * s;
    c.beginPath(); c.roundRect(x0, y0 - 0.3 * s, x1 - x0, y1 - y0 + 0.3 * s, [0, 0, rr, rr]); c.fillStyle = `rgba(${ink},.07)`; c.fill();
    if (!S.light) { if (!back || back.width !== Math.ceil((x1 - x0) * dpr)) back = inside(x1 - x0, y1 - y0 + 0.3 * s, rr); c.drawImage(back, x0, y0 - 0.3 * s, x1 - x0, y1 - y0 + 0.3 * s); }

    if (!over) {
      const r = R[hand], [gx] = toScreen(shown, 0), gy = oy + HOLD * s;
      if (held) {
        const [end, on] = rest(shown, r), match = on?.kind === hand;
        c.strokeStyle = match ? S.accent : `rgba(${ink},.${aiming ? 5 : 25})`; c.lineWidth = match && aiming ? 3 : 2; c.setLineDash([3, 8]); c.lineCap = "round";
        if (end - r > HOLD + r) { c.beginPath(); c.moveTo(gx, gy + r * s + 6); c.lineTo(gx, oy + end * s); c.stroke(); }
        if (aiming) { c.setLineDash([]); c.globalAlpha = 0.6; c.beginPath(); c.arc(gx, oy + end * s, r * s, 0, 7); c.stroke(); c.globalAlpha = 1; }
        c.setLineDash([]);
      }
      if (held || wait < 0.16) { fresh = Math.min(1, fresh + dt * (api.look.calm ? 20 : 7)); gem(hand, gx, gy, r * s, 0, 0.4 + 0.6 * (1 - (1 - fresh) ** 3)); }
    }
    for (const g of gems) {
      const p = g.body.getPosition(), x = g.px + (p.x - g.px) * mix, y = g.py + (p.y - g.py) * mix, a = g.pa + (g.body.getAngle() - g.pa) * mix;
      g.pop = Math.max(0, g.pop - dt * 4);
      // A star stone about to go off swells and brightens.
      const hot = g.kind === STAR && bang > 0 ? 1 - bang / BANG : 0, puff = api.look.calm ? 1 : 1 + Math.sin(g.pop * Math.PI) * 0.1 + hot * (0.05 + 0.04 * Math.sin(hot * 40));
      gem(g.kind, ox + x * s, oy + y * s, R[g.kind] * s, a, (g.size / R[g.kind]) * puff);
      if (g.pop > 0) { c.globalAlpha = g.pop * 0.5; c.fillStyle = "#fff"; c.beginPath(); c.arc(ox + x * s, oy + y * s, g.size * s * puff, 0, 7); c.fill(); c.globalAlpha = 1; }
      if (hot) { c.globalAlpha = hot * 0.75; c.fillStyle = "#fff"; c.beginPath(); c.arc(ox + x * s, oy + y * s, g.size * s * puff, 0, 7); c.fill(); c.globalAlpha = 1; }
    }
    if (over && dim < 1) dim = Math.min(1, dim + dt * 2);
    if (dim) { c.globalAlpha = dim * 0.45; c.fillStyle = S.bottom; c.fillRect(x0, oy, x1 - x0, y1 - oy); c.globalAlpha = 1; }

    // The line fills up as a warning while gems rest above it.
    const near = gems.some((g) => g.hit && g.age > 0.7 && g.body.getPosition().y - g.size < LINE + 0.7), red = S.light ? "#B3203C" : "#FF8296";
    c.lineCap = "round"; c.setLineDash([9, 9]); c.lineWidth = near ? 3 : 2; c.strokeStyle = near ? red : `rgba(${ink},.4)`; c.beginPath(); c.moveTo(x0 + 6, y0); c.lineTo(x1 - 6, y0); c.stroke(); c.setLineDash([]);
    if (late > 0.3) {
      const t = Math.min(1, (late - 0.3) / (PATIENCE - 0.3)), m = (x0 + x1) / 2, half = (x1 - x0) / 2 - 6;
      c.strokeStyle = red; c.lineWidth = 7; c.beginPath(); c.moveTo(m - half * t, y0); c.lineTo(m + half * t, y0); c.stroke();
      c.font = "700 20px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = 6; c.strokeStyle = S.bottom; c.strokeText("Too full", m, y0 - 18); c.fillStyle = red; c.fillText("Too full", m, y0 - 18);
    }
    const jar = () => { c.beginPath(); c.moveTo(x0 - 2, y0 - 0.3 * s); c.lineTo(x0 - 2, y1 - rr); c.arcTo(x0 - 2, y1 + 2, x0 + rr, y1 + 2, rr); c.lineTo(x1 - rr, y1 + 2); c.arcTo(x1 + 2, y1 + 2, x1 + 2, y1 - rr, rr); c.lineTo(x1 + 2, y0 - 0.3 * s); c.stroke(); };
    // Thick glass: a pale wall, a bright edge on it, and long streaks of light in front of the gems.
    c.lineJoin = "round"; c.lineCap = "round"; c.strokeStyle = S.light ? "rgba(60,110,140,.35)" : "rgba(150,205,255,.34)"; c.lineWidth = 9; jar();
    c.fillStyle = "rgba(255,255,255,.13)"; c.beginPath(); c.roundRect(x0 + 0.14 * s, y0 + 0.25 * s, 0.13 * s, (y1 - y0) * 0.62, 0.065 * s); c.fill(); c.beginPath(); c.roundRect(x0 + 0.34 * s, y0 + 0.25 * s, 0.045 * s, (y1 - y0) * 0.4, 0.02 * s); c.fill(); c.beginPath(); c.roundRect(x1 - 0.2 * s, y0 + 0.5 * s, 0.06 * s, (y1 - y0) * 0.5, 0.03 * s); c.fill();
    for (const lx of [x0 - 9, x1 - 9]) { c.fillStyle = S.light ? "#8FB4C8" : "#A8CDEA"; c.beginPath(); c.roundRect(lx, y0 - 0.3 * s - 6, 18, 10, 5); c.fill(); c.fillStyle = "rgba(255,255,255,.8)"; c.beginPath(); c.roundRect(lx + 3, y0 - 0.3 * s - 4.5, 10, 3, 1.5); c.fill(); }
    c.strokeStyle = S.light ? "rgba(40,60,55,.65)" : "rgba(235,248,255,.85)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x0 - 2, y0 - 0.3 * s); c.lineTo(x0 - 2, y1 - rr); c.arcTo(x0 - 2, y1 + 2, x0 + rr, y1 + 2, rr); c.lineTo(x1 - rr, y1 + 2); c.arcTo(x1 + 2, y1 + 2, x1 + 2, y1 - rr, rr); c.lineTo(x1 + 2, y0 - 0.3 * s); c.stroke();
  }

  let last = 0;
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(run); } }
  function run(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0;
    if (!over) {
      shown += (aim - shown) * Math.min(1, dt * 40); if (Math.abs(aim - shown) < 0.01) shown = aim;
      if (!held && (wait -= dt) <= 0) { held = true; clampAim(); }
      if (dropping && held && shown === aim) drop();
      if (!asleep() || late > 0 || crowded()) { left += evenly(dt, STEP); while (left > STEP - 1e-6 && !over) { left -= STEP; tick(); } } else left = 0;
    }
    const rest = asleep();
    if (rest && unsaved && !over && late === 0) { unsaved = false; save(); }
    draw(dt);
    if (((!over && (!rest || late > 0 || crowded() || !held || dropping || shown !== aim || fresh < 1)) || (over && dim < 1) || shake > 0 || gems.some((g) => g.pop > 0)) && !frame) frame = requestAnimationFrame(run);
  }
  const crowded = () => armed && !over && gems.some((g) => g.body.getPosition().y - g.size < LINE);

  // ---- touch and keys -----------------------------------------------------------------------

  const point = (e: PointerEvent) => { aim = (e.clientX - canvas.getBoundingClientRect().x - ox) / s; clampAim(); wake(); };
  const down = (e: PointerEvent) => { if (over || dropping || (e.pointerType === "mouse" && e.button)) return; aiming = true; canvas.setPointerCapture(e.pointerId); point(e); };
  const move = (e: PointerEvent) => { if (aiming && !dropping) point(e); };
  const up = (e: PointerEvent) => { if (!aiming) return; point(e); aiming = false; dropping = true; };
  const cancel = () => { aiming = false; wake(); };
  const key = (e: KeyboardEvent) => {
    if (over || api.host.closest("[inert]") || dropping) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { aim += e.key === "ArrowLeft" ? -0.25 : 0.25; clampAim(); }
    else if (e.key === "ArrowDown" || (e.key === " " && !(e.target as Element).closest?.("button"))) dropping = true;
    else return;
    e.preventDefault(); wake();
  };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", cancel); addEventListener("keydown", key);

  if (okSaved(api.saved)) { restore(api.saved); history = api.saved.history; }
  layout(); bar(); power();

  /** Join if possible, otherwise lie low and next to a gem of about the same size. */
  function best() {
    const r = R[hand]; let at = W / 2, top = -1e9;
    for (let i = 0; i <= 40; i++) {
      const x = r + 0.02 + ((W - 2 * r - 0.04) * i) / 40, [y, on] = rest(x, r);
      let v = y * 1.2;
      if (on) v += on.kind === hand ? 14 : on.kind === hand + 1 ? 2 : on.kind < hand ? -3 : 0;
      for (const g of gems) { const p = g.body.getPosition(), d = Math.hypot(p.x - x, p.y - y) - r - g.size; if (d < 0.5) v += g.kind === hand ? 6 : g.kind === hand + 1 ? 1 : 0; }
      if (v > top) { top = v; at = x; }
    }
    return at;
  }
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("keydown", key); j.destroy(); canvas.remove(); },
    resize: layout, relook() { cuts = new Map(); wake(); },
    demo(): Gesture | null {
      if (over || !held || dropping || !asleep()) return null;
      return [[ox + best() * s, oy + HOLD * s]];
    },
  };
}
