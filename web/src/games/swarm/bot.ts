// A player for the tests and for check.mjs: it looks at what is near, tries sixteen ways to go and takes the best.
import type { State } from "./rules";

/** every: seconds between decisions. far: how far it looks. blur: error in judging places. miss: the share of creatures it overlooks. greed: pull of shards and prizes. plan: how well it picks cards, 0 to 1. */
export interface Skill { every: number; far: number; blur: number; miss: number; greed: number; plan: number }
export interface Bot { think(s: State, now: number): [number, number]; pick(s: State): number }
const span = (x: number, y: number) => Math.sqrt(x * x + y * y);

export function bot(k: Skill, rnd: () => number = Math.random): Bot {
  let next = 0, mx = 0, my = 0;
  const noise = (id: number, z: number) => ((Math.sin(id * 12.9898 + z * 78.233) * 43758.5453) % 1) * k.blur, missed = (id: number) => Math.abs((Math.sin(id * 7.77 + 1.3) * 9631.17) % 1) < k.miss;
  return {
    think(s, now) {
      if (now < next && next - now < 2) return [mx, my];
      next = now + k.every * (0.7 + rnd() * 0.6);
      const close = s.foes.filter((f) => f.hp > 0 && Math.abs(f.x - s.x) < k.far && Math.abs(f.y - s.y) < k.far && !missed(f.id)), low = s.hp < 45; let gx = 0, gy = 0, pull = 0;
      const want = (x: number, y: number, w: number) => { const d = span(x - s.x, y - s.y); if (d < 0.05) return; const q = w / (1 + d * 0.35); if (q > pull) { pull = q; gx = (x - s.x) / d; gy = (y - s.y) / d; } };
      for (const d of s.drops) want(d.x, d.y, d.k === 0 ? (low ? 6 : 1.4) : 2.2);
      if (s.pool && k.greed > 0.3) { const d = span(s.pool.x - s.x, s.pool.y - s.y); if (d > 0.9) want(s.pool.x, s.pool.y, 2.6 * k.greed); else { pull = 1; gx = gy = 0; } }
      for (const b of s.bits) if (!b.home) want(b.x, b.y, (0.9 + Math.min(1.5, b.n * 0.15)) * (0.5 + k.greed * 0.8));
      let best = Infinity, bx = 0, by = 0; const speed = 3.4;
      for (let i = -1; i < 16; i++) {
        const a = (i / 16) * 6.2832, ux = i < 0 ? 0 : Math.cos(a), uy = i < 0 ? 0 : Math.sin(a); let cost = -(ux * gx + uy * gy) * pull * 1.1 + (i < 0 && !(s.pool && pull === 1) ? 0.35 : 0) - (ux * mx + uy * my) * 0.12;
        for (const t of [0.25, 0.6, 1.1]) {
          const x = s.x + ux * speed * t, y = s.y + uy * speed * t;
          for (const f of close) { const dx = s.x - f.x, dy = s.y - f.y, l = span(dx, dy) || 1, rush = f.ax || f.ay ? (f.cool < 0 ? 5 : 0) : 0, v = f.cold > 0 ? f.v * 0.4 : f.v, fx = f.x + noise(f.id, 1) + (rush ? f.ax * rush * t : (dx / l) * Math.min(l, v * t * 0.8)), fy = f.y + noise(f.id, 2) + (rush ? f.ay * rush * t : (dy / l) * Math.min(l, v * t * 0.8)), e = span(fx - x, fy - y) - f.r - 0.25; if (e < 1.1) cost += (e < 0.05 ? 2.6 : (1.1 - e) * 0.8) * (f.d > 14 ? 1.5 : 1) * (1.25 - t * 0.5); }
          for (const q of s.spits) { if (q.t < k.every) continue; const e = span(q.x + q.vx * t + noise(q.vx * 99, 3) - x, q.y + q.vy * t - y) - 0.36; if (e < 0.5) cost += e < 0.1 ? 2.2 : 0.6; }
        }
        if (cost < best) { best = cost; bx = ux; by = uy; }
      }
      mx = bx; my = by; return [mx, my];
    },
    pick(s) {
      if (rnd() > k.plan) return Math.floor(rnd() * s.cards.length);
      let best = 0, v = -1; const held = s.weapons.filter((w) => w).length;
      s.cards.forEach((c, i) => { const n = c % 10, w = c >= 30 ? (s.hp < 50 ? 5 : 0.5) : c >= 20 ? 20 : c >= 10 ? 2.5 + (s.weapons[n] ? 1 + s.weapons[n] * 0.5 : 0) + (n === 3 || n === 0 ? 0.8 : 0) + (s.charms[n] && s.weapons[n] ? -2.2 : 0) : s.weapons[n] ? 3 + s.weapons[n] * 0.55 + (s.charms[n] ? 0.8 : 0) : held < 3 ? 4.6 : 2; if (w + rnd() * 0.3 > v) { v = w + rnd() * 0.3; best = i; } });
      return best;
    },
  };
}
