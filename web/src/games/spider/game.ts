// Spider on the shared card table.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemOf, strip } from "../klondike/cards";
import { column, type Drop, type Slot, type Spot, Table, Thinker } from "../klondike/table";
import { best, DEAL, deal, type Deal, legal, type Move, play, read, sizeOf, type State, STOCK, tail, won } from "./rules";
import { solve } from "./solve";
import type { Ask, Told } from "./worker";

const pack = (moves: Move[]) => moves.map((m) => m.map((v) => v.toString(36)).join("")).join("");
const same = (a: Move, b: Move) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/** The proven deals in order, then the harder half again in other suits and mirrored. Each comes with a winning line. */
async function choose(api: Api): Promise<[Deal, Move[] | null]> {
  const list = (await (api.variant === "four" ? import("./four") : api.variant === "two" ? import("./two") : import("./one"))).deals, full = 10, n = list.length;
  let i = Math.min(api.level, n) - 1, look = 0;
  if (api.daily) { i = full + Math.floor(api.random() * (n - full) * 0.5); look = Math.floor(api.random() * 8); }
  else if (api.level > n) { const k = api.level - n - 1, half = full + ((n - full) >> 1), span = n - half; i = half + (k % span); look = 1 + (Math.floor(k / span) % 7); }
  const turn = look >> 1, mirror = look % 2 === 1, names = (api.variant === "four" ? [0, 1, 2, 3] : api.variant === "two" ? [0, 1] : [0]).map((s) => (s + turn) % 4), [seed, line] = list[i].split(" ");
  const d = deal(sizeOf(i + 1), names, parseInt(seed, 36), mirror);
  return [d, read(d, line, mirror)];
}

export async function start(api: Api): Promise<Handle> {
  const [{ faces, first, size }, known] = await choose(api), cols = size.cols;
  let s = first, moves: Move[] = [], over = false, auto = false, lost = false, plan: Move[] | null = null, asked = false, wantHint = false, chain = 0, sent = 0;
  const timers = new Set<number>(), later = (ms: number, f: () => void) => { const t = window.setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); return t; };
  const brain = new Thinker<Ask, Told>(new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }));

  const kept = api.saved?.moves;
  if (typeof kept === "string" && kept.length % 3 === 0) {
    const list: Move[] = []; let t = first, ok = true;
    for (let i = 0; i < kept.length && ok; i += 3) { const m = [0, 1, 2].map((k) => parseInt(kept[i + k], 36)) as Move; ok = m.every(Number.isInteger) && legal(faces, t, m); if (ok) { t = play(faces, t, m); list.push(m); } }
    if (ok && !won(t)) { s = t; moves = list; sent = s.done.length; }
  }
  /** The shipped winning line still holds as long as it has been followed. */
  const follow = () => { plan = known && known.length > moves.length && moves.every((m, i) => same(m, known[i])) ? known.slice(moves.length) : null; };
  follow();

  // ---- where things are ---------------------------------------------------------------------

  let w = 40, h = 60, pileX: number[] = [], pileY = 3, foot = 0, stock: [number, number] = [0, 0], home: [number, number] = [0, 0], stockStep: [number, number] = [0, 0], homeStep: [number, number] = [0, 0];
  function layout() {
    const W = api.width, H = api.height, wide = W > H * 1.15;
    if (wide) {
      w = Math.min((W - 10) / (cols * 1.07 + 1.5), (H * 0.42) / 1.45, 122); h = w * 1.45;
      const gap = Math.min(w * 0.22, (W - 10 - w * (cols + 1.4)) / (cols - 1)), all = cols * w + (cols - 1) * gap + w * 1.4, x0 = (W - all) / 2;
      pileX = Array.from({ length: cols }, (_, i) => x0 + i * (w + gap)); foot = H - 3;
      const x = x0 + all - w; stock = [x, H - h - 4]; stockStep = [0, -Math.min(h * 0.13, 12)];
      home = [x, pileY]; homeStep = [0, Math.max(6, Math.min(h * 0.22, (H - h * 2 - size.deals * -stockStep[1] - 14) / size.runs))];
    } else {
      const gap = Math.max(2, W * 0.007); w = Math.min((W - gap * (cols - 1) - 7) / cols, H * 0.12, 112); h = Math.min(w * 1.8, Math.max(w * (w < 45 ? 1.56 : 1.48), H * 0.1));
      const all = w * cols + gap * (cols - 1), x0 = (W - all) / 2;
      pileX = Array.from({ length: cols }, (_, i) => x0 + i * (w + gap));
      const y = H - h - 4; foot = y - 10;
      stock = [x0 + all - w, y]; stockStep = [-w * 0.26, 0]; home = [x0, y]; homeStep = [Math.min(w * 1.05, (all - w * (2.6 + size.deals * 0.26)) / Math.max(1, size.runs - 1)), 0];
    }
    table.size(w, h); show({ now: true });
  }
  const steps = (i: number, t = s) => column(t.down[i], t.piles[i].length - t.down[i], h, foot - pileY, strip(w), 0.4);
  const homeOf = (k: number): [number, number] => [home[0] + homeStep[0] * k, home[1] + homeStep[1] * k];

  function spots(t: State): Spot[] {
    const out: Spot[] = [];
    t.done.forEach((run, k) => { const [x, y] = homeOf(k); run.forEach((c, j) => (out[c] = { x, y, up: true, z: k * 14 + 13 - j, hide: j > 0 })); });
    const left = t.stock.length / cols;
    t.stock.forEach((c, i) => { const g = left - 1 - Math.floor(i / cols); out[c] = { x: stock[0] + stockStep[0] * g, y: stock[1] + stockStep[1] * g, up: false, z: 200 + g * 12 + cols - (i % cols), hide: i % cols > 0 }; });
    t.piles.forEach((p, i) => { const y = steps(i, t); p.forEach((c, j) => (out[c] = { x: pileX[i], y: pileY + y[j], up: j >= t.down[i], z: 300 + j })); });
    return out;
  }
  function show(o: { now?: boolean; quiet?: boolean; delay?(id: number): number; land?(id: number): void } = {}, t = s) {
    table.slots = [...pileX.map((x): Slot => ({ x, y: pileY })), ...(s.done.length ? [] : [{ x: home[0], y: home[1] }]), ...(s.stock.length ? [] : [{ x: stock[0], y: stock[1] }])];
    // Runs not shown leaving yet go now: ace first, one after another.
    const going = new Map<number, number>();
    if (!o.now) t.done.slice(sent).forEach((run, r) => run.forEach((c, j) => going.set(c, r * 200 + (12 - j) * 38)));
    const runOf = (c: number) => t.done.findIndex((r) => r.includes(c));
    sent = o.now ? t.done.length : Math.max(sent, t.done.length);
    table.show(spots(t), { now: o.now, quiet: o.quiet || going.size > 0, delay: (c) => going.get(c) ?? o.delay?.(c) ?? 0, land: (c) => { if (going.has(c)) ashore(c, runOf(c)); else o.land?.(c); } });
  }
  function where(c: number): [from: number, n: number] | null {
    for (let i = 0; i < cols; i++) { const j = s.piles[i].indexOf(c); if (j >= 0) return s.piles[i].length - j <= tail(faces, s, i) ? [i, s.piles[i].length - j] : null; }
    return null;
  }

  const table = new Table(api, faces, {
    lift(c) { const f = over || auto ? null : where(c); return f ? s.piles[f[0]].slice(-f[1]) : []; },
    drops(ids) {
      const f = where(ids[0]), out: Drop[] = [];
      if (f) for (let to = 0; to < cols; to++) { const m: Move = [f[0], to, f[1]]; if (legal(faces, s, m)) out.push({ x: pileX[to], y: pileY, h: s.piles[to].length ? steps(to).at(-1)! + h : h, go: () => act(m) }); }
      return out;
    },
    tap(c) {
      if (over || auto || c < 0) return;
      if (s.stock.includes(c)) { act(DEAL); return; }
      if (s.done.some((r) => r.includes(c))) return;
      const f = where(c), m = f && best(faces, s, ...f);
      if (m) act(m); else { table.shake(c); api.sound("blocked", 0.6); }
    },
  });

  // ---- moves --------------------------------------------------------------------------------

  function act(m: Move) {
    const was = s, runsBefore = s.done.length;
    if (plan?.length && same(plan[0], m)) plan = plan.slice(1); else plan = null;
    moves.push(m); s = play(faces, s, m); lost = asked = wantHint = false;
    const full = s.done.length > runsBefore;
    if (m[0] === STOCK) {
      chain = 0; api.sound("deal", 0.7); api.buzz(8);
      // Let the cards land before a run that the deal finished leaves.
      const laid: State = full ? { ...s, done: was.done, piles: was.piles.map((p, i) => [...p, was.stock[i]]), down: was.down } : s;
      show({ delay: (c) => { const i = was.stock.indexOf(c); return i >= 0 && i < cols ? i * 42 : 0; } }, laid);
      if (full) later(420, () => show());
    } else {
      const onto = was.piles[m[1]].at(-1), moved = was.piles[m[0]].slice(-m[2]), joined = onto !== undefined && faces[onto] === faces[moved[0]] + 1, turned = s.down[m[0]] < was.down[m[0]] ? s.piles[m[0]].at(-1) : -1;
      const step = joined ? ++chain : (chain = 0);
      api.buzz(joined ? 10 : 5);
      const laid: State = full ? { ...was, piles: was.piles.map((p, i) => (i === m[1] ? [...p, ...moved] : i === m[0] ? p.slice(0, -m[2]) : p)) } : s;
      show({ delay: (c) => (c === turned ? 70 : 0), land: (c) => { if (joined && c === moved[0] && !full) { const at = table.spot(c), g = gemOf[(faces[c] / 13) | 0]; api.burst(at.x + w / 2, at.y + strip(w) / 2, g, 0.3); api.chime(step); if (!auto && (size.runs < 5 || step % 3 === 1)) api.reward(g, 1, at.x + w / 2, at.y); if (step === 5 || step === 9) api.say(step > 5 ? "Brilliant" : "Lovely", at.x + w / 2, at.y, g); } } }, laid);
      if (full) later(api.look.calm ? 60 : 230, () => show());
    }
    changed();
    if (won(s)) finish(); else if (!auto) trivial();
  }
  /** One card of a finished run has reached the row of finished runs. */
  function ashore(c: number, k: number) {
    if (k < 0) return;
    const [x, y] = homeOf(k), g = gemOf[(faces[c] / 13) | 0], r = faces[c] % 13;
    if (r % 2 === 0) api.chime(Math.min(12, 1 + r));
    if (r === 12) { api.burst(x + w / 2, y + h / 2, g, 2); api.reward(g, 4, x + w / 2, y + h / 2); api.buzz(20); api.say(s.done.length === size.runs ? "All done!" : "Full run!", api.width / 2, api.height * 0.4, g); }
    else if (r % 3 === 0) api.burst(x + w / 2, y + h / 2, g, 0.4);
  }
  function finish() {
    over = true; bar();
    later(api.look.calm ? 400 : 1150, () => { s.done.forEach((r, k) => later(k * 60, () => { const [x, y] = homeOf(k); api.burst(x + w / 2, y + h / 2, gemOf[(faces[r[0]] / 13) | 0], 1.3); })); api.sound("surge", 0.7); later(750, () => api.end({ won: true, figures: [["Moves", `${moves.length}`]] })); });
  }
  /** Every pile is a tidy run and nothing is hidden, so the rest plays itself. */
  function trivial() {
    if (s.stock.length || s.down.some((d) => d) || !s.piles.every((p, i) => tail(faces, s, i) === p.length)) return;
    const rest = solve(faces, s, 12, 200);
    if (!rest) return;
    auto = true; bar();
    const next = () => { const m = rest.shift(); if (!m) return; const runs = s.done.length; act(m); later(s.done.length > runs ? 420 : 190, next); };
    later(350, next);
  }

  function changed() {
    api.save({ moves: pack(moves) }); bar();
    if (auto || over || plan) return;
    if (!s.stock.length && !idea()) think(); else brain.ask({ faces, now: s, plan: false }, told(moves.length, false));
  }
  const told = (at: number, full: boolean) => (a: Told) => {
    if (at !== moves.length || auto || over) return;
    if (a.plan) plan = a.plan;
    lost = a.lost || (full && !a.plan && !s.stock.length && !idea()); bar();
    if (full && wantHint) { wantHint = false; point(); }
  };
  function think() { if (!asked) { asked = true; brain.ask({ faces, now: s, plan: true }, told(moves.length, true)); } }

  /** A sensible move when no sure way to win is known, or null. */
  function idea(): Move | null {
    let move: Move | null = null, most = 0;
    for (let i = 0; i < cols; i++) {
      const p = s.piles[i], k = tail(faces, s, i), under = p[p.length - k - 1];
      for (let n = k; n; n--) for (let j = 0; j < cols; j++) {
        if (!legal(faces, s, [i, j, n])) continue;
        const t = s.piles[j].at(-1), lead = faces[p.at(-n)!], joins = t !== undefined && faces[t] === lead + 1, turns = n === k && p.length - k === s.down[i] && s.down[i] > 0, messy = under !== undefined && faces[under] % 13 !== (lead % 13) + 1;
        const v = joins && (n === k || tail(faces, s, j) + n > k) ? 12 + n : n < k ? 0 : t === undefined ? (turns ? 3 : messy ? 2 : 0) : turns ? 9 : n === p.length ? 7 : messy ? 5 : 0;
        if (v > most) { most = v; move = [i, j, n]; }
      }
    }
    return move;
  }
  function point() {
    bar();
    if (lost) return;
    const m = plan?.[0] ?? idea() ?? DEAL;
    api.sound("hint"); api.hinted();
    if (m[0] === STOCK) { if (s.stock.length) table.hint([s.stock[0]], null); return; }
    const p = s.piles[m[1]];
    table.hint(s.piles[m[0]].slice(-m[2]), [pileX[m[1]], pileY + (p.length ? steps(m[1]).at(-1)! + Math.min(strip(w), h * 0.4) : 0)]);
  }
  function undo() {
    if (over || auto || !moves.length) return;
    moves.pop(); s = moves.reduce((t, m) => play(faces, t, m), first); sent = s.done.length; asked = wantHint = lost = false; chain = 0; follow();
    timers.forEach(clearTimeout); timers.clear();
    api.sound("undo"); show({ quiet: true }); changed();
  }
  function bar() {
    const left = size.runs - s.done.length;
    api.status(wantHint ? "Looking for a move" : `${left} ${left === 1 ? "run" : "runs"} to go`);
    api.notice(lost && !auto && !over ? "No useful moves left here. Undo a few and try another way." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !moves.length || auto || over, strong: lost, act: undo },
      { icon: "hint", label: "Hint", off: auto || over, act: () => { if (over || auto) return; if (plan || lost) point(); else { wantHint = true; bar(); think(); } } },
      { icon: "deal", label: "Deal", off: !s.stock.length || auto || over, act: () => { if (!over && !auto && s.stock.length) act(DEAL); } },
    ]);
  }

  layout(); bar();
  if (!moves.length && !api.look.calm) { table.place(stock[0], stock[1]); api.sound("shuffle", 0.6); show({ quiet: true, delay: (c) => { for (let i = 0; i < cols; i++) { const j = s.piles[i].indexOf(c); if (j >= 0) return (j * cols + i) * 13; } return 0; } }); }
  else trivial();

  /** A notice can change the height at any time; never pull a card out of someone's fingers for it. */
  function refit() { if (table.holding) later(80, refit); else layout(); }
  return {
    destroy() { timers.forEach(clearTimeout); brain.destroy(); table.destroy(); },
    resize: refit, relook: refit,
    demo(): Gesture | null {
      if (over || auto || table.busy || table.holding || sent < s.done.length) return null;
      const m = plan?.[0];
      if (!m) { think(); return null; }
      if (m[0] === STOCK) return [table.grip(s.stock[0])];
      const c = s.piles[m[0]].at(-m[2])!, b = best(faces, s, m[0], m[2]), p = s.piles[m[1]];
      return b && same(b, m) ? [table.grip(c)] : table.drag(c, [pileX[m[1]], pileY + (p.length ? steps(m[1]).at(-1)! + 2 : 0)]);
    },
  };
}
