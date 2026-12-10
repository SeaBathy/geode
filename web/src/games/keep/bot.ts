// A player for the tests, for make.mjs and for check.mjs. It weighs up every purchase by what it adds for its price against what is still to come.
import type { Built, Level, State } from "./rules";

type Rules = typeof import("./rules");
export type Plan = { build: [pad: number, k: number] } | { raise: number; form: number };
type Piece = Pick<Built, "pad" | "k" | "lv" | "form">;

export function bot(R: Rules, l: Level, /** 0 judges well, 1 buys almost at random. */ blur = 0, rnd: () => number = Math.random, /** How much it likes each kind of tower. */ taste: number[] = [1, 1, 1, 1, 1, 1]) {
  const o: [number, number, number] = [0, 0, 0], track = (k: number) => l.ways.map((_, w) => { const out: [number, number][] = [], L = R.long(l, w, k); for (let d = 0.8; d < L; d += 0.3) { R.spot(l, w, k, d, o); out.push([o[0], o[1]]); } return out; }), ground = track(0), air = track(R.MOTH), total = ground.reduce((n, p) => n + p.length * 0.3, 0);
  const seen = (pad: number, r: number, ways: [number, number][][]) => { const [x, y] = l.pads[pad]; let n = 0; for (const p of ways) for (const q of p) if ((q[0] - x) ** 2 + (q[1] - y) ** 2 < r * r) n++; return (n * 0.3) / ways.length; };
  const memo = new Map<string, number[]>(), arm = (k: number) => R.KINDS[k].armour * (0.6 + l.strength * 0.4);
  /** What a tower does to soft ones, armoured ones, flying ones and giants, over the stretch it covers; then how much longer it keeps them. */
  function rate(pad: number, k: number, i: number) {
    const key = `${pad} ${k} ${i}`, had = memo.get(key); if (had) return had;
    const T = R.TOWERS[k], r = T.range[i], d = T.damage[i], dps = d / T.every[i], g = seen(pad, r, ground), a = seen(pad, r, air), left = (f: number) => Math.max(0.25, 1 - arm(f) / Math.max(1, d)); let v = [0, 0, 0, 0, 0];
    if (k === R.DART) v = [dps * g, dps * g * (i === 4 ? 1 : left(R.SHELL)), dps * a, dps * g * (i === 4 ? 1 : left(R.GIANT)), 0];
    else if (k === R.BURST) { const m = [2, 2.1, 2.2, 3.6, 2.5][i]; v = [dps * m * g, dps * m * g * left(R.SHELL), 0, dps * g * left(R.GIANT) * (i === 3 ? 1.6 : 1), i === 4 ? (g / total) * 0.3 : 0]; }
    else if (k === R.FROST) { const slow = [0.68, 0.6, 0.52, 0.42, 0.52][i]; v = [dps * 2 * g, dps * 2 * g * left(R.SHELL), dps * 1.6 * a, dps * g * left(R.GIANT), (g / total) * (1 / slow - 1 + (i === 4 ? 0.5 : 0)) * 1.15]; }
    else if (k === R.ARC) { const m = [2, 2.4, 2.8, 3.7, 3.4][i]; v = [dps * m * g, dps * m * g * left(R.SHELL), dps * m * 0.8 * a, dps * g * left(R.GIANT) * (i === 4 ? 1.25 : 1), 0]; }
    else if (k === R.LANCE) { const m = [1.1, 1.1, 1.1, 1.9, 1.35][i]; v = [dps * m * 0.8 * g, dps * m * g, dps * m * a, dps * g * (i === 4 ? 2.5 : 1.8), 0]; }
    v = v.map((q) => q * taste[k]); memo.set(key, v); return v;
  }
  function ahead(s: State) { const h = [0, 0, 0, 0]; for (let w = Math.max(0, s.wave - 1); w < l.waves.length; w++) for (const [k, m] of l.waves[w].list) h[k === R.SHELL ? 1 : k === R.MOTH ? 2 : k === R.GIANT ? 3 : 0] += R.KINDS[k].hp * m * (1 + w * 0.1); const t = Math.max(1, ...h); return h.map((q) => (q ? 0.25 + q / t : 0)); }
  /** How good a whole field of towers is. Doing a little against everything beats doing much against one thing. */
  function worth(list: Piece[], need: number[]) {
    const sum = [0, 0, 0, 0]; let slow = 0; const blooms = list.filter((b) => b.k === R.BLOOM);
    for (const b of list) { if (b.k === R.BLOOM) continue; const [x, y] = l.pads[b.pad]; let p = 0, q = 0; for (const c of blooms) { const [u, v] = l.pads[c.pad], i = R.index(c), r = R.TOWERS[R.BLOOM].range[i]; if ((u - x) ** 2 + (v - y) ** 2 > r * r) continue; const d = R.TOWERS[R.BLOOM].damage[i] * taste[5]; if (d > p) { q = p; p = d; } else if (d > q) q = d; } const v = rate(b.pad, b.k, R.index(b)); for (let j = 0; j < 4; j++) sum[j] += v[j] * (1 + p + q / 2); slow += v[4]; }
    return sum.reduce((n, v, j) => n + need[j] * Math.log(12 + v * (1 + Math.min(1.2, slow))), 0);
  }
  let want: Plan | null = null, at = "";
  function choose(s: State): Plan | null {
    const need = ahead(s), now = worth(s.built, need); let best: Plan | null = null, top = 0; const rest = l.waves.length - s.wave, weigh = (list: Piece[], cost: number, p: Plan) => { const b = list["build" in p ? list.length - 1 : p.raise], back = b.k === R.BLOOM ? R.HARVEST[R.index(b)] - ("build" in p ? 0 : R.HARVEST[R.index(s.built[p.raise])]) : 0, q = ((worth(list, need) - now + back * Math.max(0, rest - 0.5) * 0.006) / (cost + (rest > 1 ? 15 : 60))) * Math.exp((rnd() + rnd() - 1) * blur * 2.4); if (q > top) { top = q; best = p; } };
    for (let pad = 0; pad < l.pads.length; pad++) if (!s.built.some((b) => b.pad === pad)) for (const k of l.towers) weigh([...s.built, { pad, k, lv: 1, form: 0 }], R.price(k, 0), { build: [pad, k] });
    s.built.forEach((b, j) => { if (!b.form) for (const form of b.lv === R.TOP ? [1, 2] : [0]) weigh(s.built.map((q) => (q === b ? { pad: b.pad, k: b.k, lv: form ? b.lv : b.lv + 1, form } : q)), R.next(b), { raise: j, form }); });
    return best;
  }
  return {
    /** What to buy next, kept in mind until something changes. */
    plan(s: State) { const key = `${s.built.map((b) => `${b.pad}${b.k}${b.lv}${b.form}`).join()} ${s.wave}`; if (key !== at || !want) { at = key; want = choose(s); } return want; },
    cost(s: State, p: Plan) { return "build" in p ? R.price(p.build[1], 0) : R.next(s.built[p.raise]); },
    /** Buys it if there is money. */
    act(s: State) { const p = this.plan(s); if (!p || s.coins < this.cost(s, p)) return false; want = null; return "build" in p ? R.build(s, ...p.build) : R.raise(s, s.built[p.raise], p.form); },
  };
}
