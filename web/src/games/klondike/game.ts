// Solitaire: turns the rules into places on the table, and touches into moves.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { gemOf, strip } from "./cards";
import { best, deal, DRAW, finish, HOME, legal, type Move, play, promising, rankOf, type State, STOCK, suitOf, WASTE, won } from "./rules";
import { seeds } from "./seeds";
import { column, type Drop, type Slot, type Spot, Table, Thinker } from "./table";
import type { Ask, Told } from "./worker";

/** Homes from left to right, so the colours take turns. */
const SEAT = [0, 1, 3, 2];
const pack = (moves: Move[]) => moves.map((m) => m.map((v) => v.toString(36)).join("")).join("");

/** The proven deals in order, then the harder ones again with the suits changed over. */
function choose(api: Api): State {
  const list = seeds[api.variant]?.split(" ") ?? seeds.one.split(" "), n = list.length, at = (i: number, look: number) => deal(parseInt(list[i], 36), look);
  if (api.daily) return at(15 + Math.floor(api.random() * n * 0.35), Math.floor(api.random() * 8));
  if (api.level <= n) return at(api.level - 1, 0);
  const i = api.level - n - 1, skip = Math.floor(n * 0.3), span = n - skip;
  return at(skip + (i % span), (1 + Math.floor(i / span)) % 8);
}

export function start(api: Api): Handle {
  const draw = api.variant === "three" ? 3 : 1, first = choose(api);
  let s = first, moves: Move[] = [], over = false, auto = false, lost = false, plan: Move[] | null = null, asked = false, wantHint = false, idle = false, chain = 0;
  const timers = new Set<number>(), later = (ms: number, f: () => void) => { const t = window.setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };
  const brain = new Thinker<Ask, Told>(new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }));

  // A saved game is the list of moves. Anything that does not play is thrown away.
  const kept = api.saved?.moves;
  if (typeof kept === "string" && kept.length % 3 === 0) {
    const list: Move[] = []; let t = first, ok = true;
    for (let i = 0; i < kept.length && ok; i += 3) { const m = [0, 1, 2].map((k) => parseInt(kept[i + k], 36)) as Move; ok = m.every(Number.isInteger) && m[0] <= STOCK && legal(t, m); if (ok) { t = play(t, m, draw); list.push(m); } }
    if (ok && !won(t)) { s = t; moves = list; }
  }

  // ---- where things are ---------------------------------------------------------------------

  let w = 50, h = 72, gap = 4, pileX: number[] = [], pileY = 0, homeAt: [number, number][] = [], stock: [number, number] = [0, 0], waste: [number, number] = [0, 0], fan = 20, foot = 0;
  function layout() {
    const W = api.width, H = api.height, wide = W > H * 1.2;
    if (wide) {
      w = Math.min((W - 12) / 12.3, (H * 0.4) / 1.45, 128); h = Math.min(w * 1.45, H * 0.4); gap = w * 0.08;
      const all = w * 11 + gap * 8 + w * 0.8, x0 = (W - all) / 2, y0 = Math.min(10, H * 0.02) + 1, mid = x0 + 2 * w + gap + w * 0.4;
      homeAt = [0, 1, 2, 3].map((i) => [x0 + (i % 2) * (w + gap), y0 + (i > 1 ? h + gap : 0)]);
      pileX = [0, 1, 2, 3, 4, 5, 6].map((i) => mid + i * (w + gap)); pileY = y0;
      const right = pileX[6] + w * 1.4;
      stock = [right + w, y0]; waste = [right, y0 + h + gap]; fan = w / 2;
    } else {
      gap = Math.max(3, W * 0.012); w = Math.min((W - gap * 6 - 7) / 7, H * 0.135, 120); h = Math.min(w * 1.58, Math.max(w * 1.45, H * 0.12));
      const x0 = (W - w * 7 - gap * 6) / 2, x = [0, 1, 2, 3, 4, 5, 6].map((i) => x0 + i * (w + gap)), y0 = 4 + Math.min(h * 0.4, Math.max(0, H - w * 11) * 0.15);
      homeAt = [0, 1, 2, 3].map((i) => [x[i], y0]); waste = [x[4], y0]; fan = (w + gap) / 2; stock = [x[6], y0];
      pileX = x; pileY = y0 + h + Math.max(8, h * 0.2);
    }
    foot = H - 3;
    table.size(w, h); show(true);
  }
  const homeOf = (suit: number) => homeAt[SEAT[suit]];
  const steps = (i: number) => column(s.down[i], s.piles[i].length - s.down[i], h, foot - pileY, strip(w), 0.4);

  function spots(): Spot[] {
    const out: Spot[] = [], { deck, cut } = s, shown = Math.min(3, cut);
    for (let i = 0; i < 4; i++) for (let r = 0; r < s.home[i]; r++) out[i * 13 + r] = { x: homeOf(i)[0], y: homeOf(i)[1], up: true, z: r, hide: r < s.home[i] - 2 };
    deck.forEach((c, i) => {
      if (i >= cut) out[c] = { x: stock[0], y: stock[1], up: false, z: 60 - i, hide: i > cut + 3 };
      else out[c] = { x: waste[0] + Math.max(0, i - cut + shown) * fan, y: waste[1], up: true, z: i, hide: i < cut - 4 };
    });
    s.piles.forEach((p, i) => { const y = steps(i); p.forEach((c, j) => (out[c] = { x: pileX[i], y: pileY + y[j], up: j >= s.down[i], z: 100 + j })); });
    return out;
  }
  function slots(): Slot[] {
    return [...[0, 1, 2, 3].map((i): Slot => ({ x: homeOf(i)[0], y: homeOf(i)[1], mark: i })), ...pileX.map((x): Slot => ({ x, y: pileY, mark: "king" })), { x: stock[0], y: stock[1], mark: s.deck.length ? "again" : undefined }];
  }
  function show(now = false, delay?: (id: number) => number, land?: (id: number) => void, quiet = false) { table.slots = slots(); table.show(spots(), { now, delay, land, quiet }); }

  /** The place a card lies in and how many cards move with it, or null if it is covered or face down. */
  function where(c: number): [from: number, n: number] | null {
    if (s.deck[s.cut - 1] === c && s.cut) return [WASTE, 1];
    if (s.home[suitOf(c)] === rankOf(c) + 1) return [HOME + suitOf(c), 1];
    for (let i = 0; i < 7; i++) { const j = s.piles[i].indexOf(c); if (j >= s.down[i]) return [i, s.piles[i].length - j]; }
    return null;
  }
  const inStock = (c: number) => s.deck.indexOf(c) >= s.cut;
  /** Where the first of some cards would land. */
  function goal(to: number): [number, number] { if (to >= HOME) return homeOf(to - HOME); const p = s.piles[to], y = steps(to); return [pileX[to], p.length ? pileY + y[y.length - 1] + Math.min(strip(w), h * 0.4) : pileY]; }

  const table = new Table(api, Array.from({ length: 52 }, (_, i) => i), {
    lift(c) { if (over || auto) return []; const f = where(c); return !f ? [] : f[0] < 7 ? s.piles[f[0]].slice(-f[1]) : [c]; },
    drops(ids) {
      const f = where(ids[0]), out: Drop[] = [];
      if (f) for (let to = 0; to < STOCK; to++) if (to !== WASTE && legal(s, [f[0], to, f[1]])) { const m: Move = [f[0], to, f[1]], [x, y] = to < 7 ? [pileX[to], pileY] : homeOf(to - HOME); out.push({ x, y, h: to < 7 && s.piles[to].length ? steps(to).at(-1)! + h : h, go: () => act(m) }); }
      return out;
    },
    tap(c, x, y) {
      if (over || auto) return;
      const onStock = x >= stock[0] - 4 && x <= stock[0] + w + 4 && y >= stock[1] - 4 && y <= stock[1] + h + 4;
      if (c < 0 ? onStock : inStock(c)) { if (s.deck.length) act(DRAW); return; }
      const f = c < 0 ? null : where(c);
      if (!f || f[0] >= HOME) return;
      const m = best(s, ...f);
      if (m) act(m); else { table.shake(c); api.sound("blocked", 0.6); }
    },
  });

  // ---- moves --------------------------------------------------------------------------------

  function did(m: Move) { if (plan?.length && `${plan[0]}` === `${m}`) plan = plan.slice(1); else plan = null; moves.push(m); s = play(s, m, draw); lost = idle = wantHint = asked = false; }
  function act(m: Move) {
    const was = s;
    did(m);
    if (m[0] === STOCK) {
      chain = 0; const back = was.cut >= was.deck.length;
      api.sound("deal", 0.55); api.buzz(4);
      show(false, (c) => { const i = s.deck.indexOf(c); return back ? (s.deck.length - i) * 3 : i >= was.cut ? (i - was.cut) * 55 : 0; }, undefined, true);
    } else {
      const turned = m[0] < 7 && s.down[m[0]] < was.down[m[0]] ? s.piles[m[0]].at(-1)! : -1, home = m[1] >= HOME;
      api.buzz(home ? 12 : 6);
      if (home) chain++; else if (turned < 0) chain = 0;
      const lead = home ? (m[1] - HOME) * 13 + was.home[m[1] - HOME] : -1, step = chain;
      show(false, (c) => (c === turned ? 70 : 0), (c) => { if (c === lead) arrive(c, step); });
    }
    changed();
    const rest = finish(s, draw);
    if (rest) stream(rest);
  }
  function arrive(c: number, step: number) {
    const suit = suitOf(c), [x, y] = homeOf(suit), full = rankOf(c) === 12;
    api.burst(x + w / 2, y + h / 2, gemOf[suit], full ? 1.5 : 0.5); api.reward(gemOf[suit], 1, x + w / 2, y + h / 2); api.chime(step);
    if (step > 2 && step % 4 === 0 && !auto) api.say(step > 8 ? "Brilliant" : step > 4 ? "Lovely" : "Nice", x + w / 2, y + h * 1.2, gemOf[suit]);
  }
  /** Nothing left to decide: the cards run home by themselves. */
  function stream(rest: Move[]) {
    auto = true; plan = null; api.notice(""); bar();
    let k = 0, sent = 0;
    const next = () => {
      while (k < rest.length && rest[k][0] === STOCK) did(rest[k++]);
      if (k < rest.length) {
        const m = rest[k++], suit = m[1] - HOME, c = suit * 13 + s.home[suit], step = 1 + (sent++ % 12);
        did(m); show(false, undefined, (id) => { if (id === c) arrive(c, step); }, true);
        later(api.look.calm ? 30 : Math.max(55, 120 - sent * 4), next);
      } else later(300, () => {
        over = true;
        [0, 1, 2, 3].forEach((i) => later(i * 90, () => { const [x, y] = homeOf(i); api.burst(x + w / 2, y + h / 2, gemOf[i], 2); api.chime(9 + i); }));
        api.sound("surge", 0.7); api.buzz(20);
        later(800, () => api.end({ won: true, figures: [["Moves", `${hands}`]] }));
      });
    };
    const hands = moves.length;
    later(api.look.calm ? 60 : 320, next);
  }

  function changed() {
    api.save({ moves: pack(moves) }); bar();
    if (auto) return;
    // Twice round the deck with nothing played: see whether there is still a way on, and say so.
    let turns = 0; while (turns < moves.length && moves[moves.length - 1 - turns][0] === STOCK) turns++;
    if (turns > 2 * Math.ceil(s.deck.length / draw) + 1) { idle = true; think(); } else brain.ask({ first, moves: [...moves], now: s, draw, plan: false }, told(moves.length, false));
  }
  /** Takes in an answer, unless the game has moved on since. */
  const told = (at: number, full: boolean) => (a: Told) => {
    if (at !== moves.length || auto || over) return;
    if (a.plan) plan = a.plan;
    lost = a.lost || (full && !a.plan && idea()[0] === STOCK && !promising(s, draw));
    bar();
    if (full && wantHint) { wantHint = false; point(); }
  };
  function think() { if (!asked) { asked = true; brain.ask({ first, moves: [...moves], now: s, draw, plan: true }, told(moves.length, true)); } }

  /** A fair move when no sure way to win is known: turn a card over, send one home, play from the waste, or draw. */
  function idea(): Move {
    const list: [number, Move][] = [];
    for (let i = 0; i <= WASTE; i++) {
      const up = i === WASTE ? 1 : s.piles[i].length - s.down[i], one = best(s, i, 1), all = i === WASTE ? null : best(s, i, up);
      if (one && one[1] >= HOME) list.push([3, one]); else if (one && i === WASTE) list.push([2, one]);
      if (all && all[1] < HOME && s.down[i]) list.push([4 + s.down[i], all]);
    }
    return list.sort((a, b) => b[0] - a[0])[0]?.[1] ?? DRAW;
  }
  function point() {
    if (lost) { bar(); return; }
    const m = plan?.[0] ?? idea();
    api.sound("hint"); api.hinted();
    if (m[0] === STOCK) { if (s.cut < s.deck.length) table.hint([s.deck[s.cut]], null); else if (s.deck.length) table.hint([s.deck[0]], null, stock); }
    else { const c = m[0] < 7 ? s.piles[m[0]].slice(-m[2]) : m[0] === WASTE ? [s.deck[s.cut - 1]] : [(m[0] - HOME) * 13 + s.home[m[0] - HOME] - 1]; table.hint(c, goal(m[1])); }
  }
  function undo() {
    if (over || auto || !moves.length) return;
    moves.pop(); s = moves.reduce((t, m) => play(t, m, draw), first); plan = null; asked = wantHint = lost = idle = false; chain = 0;
    api.sound("undo"); show(false, undefined, undefined, true); changed();
  }
  function bar() {
    api.status(moves.length ? `${moves.length} moves` : "");
    api.notice(lost && !auto ? "No useful moves left here. Undo a few and try another way." : idle && plan && !auto ? "Nothing new in the deck. A hint can help." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !moves.length || auto, strong: lost, act: undo },
      { icon: "hint", label: "Hint", off: auto, act: () => { if (over || auto) return; if (plan || lost) point(); else { wantHint = true; think(); } } },
    ]);
  }

  layout(); bar();
  if (!moves.length && !api.look.calm) {
    table.place(stock[0], stock[1]); api.sound("shuffle", 0.6);
    show(false, (c) => { for (let i = 0; i < 7; i++) { const j = s.piles[i].indexOf(c); if (j >= 0) return (j * 7 - (j * (j - 1)) / 2 + i - j) * 22; } return 0; }, undefined, true);
  }
  // A game saved just as it was finishing itself carries on doing so.
  const rest = finish(s, draw);
  if (rest) stream(rest);

  /** A notice can change the height at any time; never pull a card out of someone's fingers for it. */
  function refit() { if (table.holding) later(80, refit); else layout(); }
  return {
    destroy() { timers.forEach(clearTimeout); brain.destroy(); table.destroy(); },
    resize: refit, relook: refit,
    demo(): Gesture | null {
      if (over || auto || table.busy || table.holding) return null;
      const m = plan?.[0];
      if (!m) { think(); return null; }
      if (m[0] === STOCK) return [[stock[0] + w / 2, stock[1] + h / 2]];
      const c = m[0] < 7 ? s.piles[m[0]].at(-m[2])! : m[0] === WASTE ? s.deck[s.cut - 1] : (m[0] - HOME) * 13 + s.home[m[0] - HOME] - 1;
      return `${best(s, m[0], m[2])}` === `${m}` ? [table.grip(c)] : table.drag(c, m[1] < 7 && s.piles[m[1]].length ? [pileX[m[1]], pileY + steps(m[1]).at(-1)! + 2] : goal(m[1]));
    },
  };
}
