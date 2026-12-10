// A player for the tests and for check.mjs. It looks a short way ahead, tries some places to go and takes the safest useful one.
import type { Foe, State } from "./rules";

/** late: seconds before something new is noticed. every: seconds between decisions. blur: how far off things are judged. look: seconds ahead. many: shots it can keep in mind. miss: the share it never sees coming. speed: units a second. greed: how much it goes after shards, grazes and targets. */
export interface Skill { late: number; every: number; blur: number; look: number; many: number; miss: number; speed: number; greed: number }
export interface Bot { think(s: State, now: number): [number, number] }
type Where = (f: Foe, t: number, o: [number, number]) => void;
const W = 10, H = 18, BOSS = 11, span = (x: number, y: number) => Math.sqrt(x * x + y * y);

export function bot(k: Skill, where: Where, rnd: () => number = Math.random): Bot {
  let next = 0, tx = W / 2, ty = 14.6, from = -1; const p: [number, number] = [0, 0], threat: [x: number, y: number, vx: number, vy: number, r: number, d: number][] = [];
  const off = (id: number, z: number) => ((Math.sin(id * 12.9898 + z * 78.233) * 43758.5453) % 1) * k.blur;
  /** Not seen at all, and how wrong its speed is judged: always the same for one shot. */
  const missed = (id: number) => Math.abs((Math.sin(id * 7.77 + 1.3) * 9631.17) % 1) < k.miss, sway = (id: number) => 1 + (((Math.sin(id * 3.31) * 5417.3) % 1)) * k.blur * 0.9;
  function want(s: State): [number, number, number] {
    const o = s.offers.filter((q) => q.k >= 0 && q.y > -0.5);
    if (o.length) { let best = o[0], v = -9; for (const q of o) { const own = s.slots.find((z) => z.g === q.k), w = (q.k === 7 ? (s.hull === 1 ? 5 : 2) : own ? 3 + own.lv * 0.2 : s.slots.length < 2 && q.k < 6 ? 3.2 : q.k === 6 ? 1.5 : 1) - Math.abs(q.x - s.x) * 0.05; if (w > v) { v = w; best = q; } } return [best.x, Math.max(6, Math.min(15, best.y + (best.y < 11 ? 1.5 : 0))), 2.4]; }
    let x = W / 2, y = 14.6, best = 99, w = 0.25;
    for (const f of s.foes) { if (f.t < k.late || f.y > s.y - 2 || f.y < -0.5) continue; const c = Math.abs(f.x - s.x) * 1.2 - f.y * 0.22 - (f.k === BOSS ? 2 : 0); if (c < best) { best = c; x = f.x; w = 0.5 + k.greed * 0.5; } }
    if (k.greed > 0.3) { let near = 4 * k.greed; for (const b of s.bits) { const e = span(b.x - s.x, (b.y - s.y) * 1.3); if (e < near && b.y > 7 && !b.home) { near = e; x = b.x; y = Math.min(16, b.y); w = 0.4 + k.greed * 0.5; } } }
    return [x, y, w];
  }
  return {
    think(s, now) {
      if (from < 0) from = now;
      if (now < next && Math.abs(now - next) < 2) return [tx, ty];
      next = now + k.every;
      threat.length = 0;
      for (const b of s.bullets) if (b.t >= k.late && !missed(b.id)) { const e = span(b.x - s.x, b.y - s.y); if (e < 9) threat.push([b.x + off(b.id, 1), b.y + off(b.id, 2), b.vx * sway(b.id), b.vy * sway(b.id + 0.5), b.r + 0.15, e]); }
      for (const f of s.foes) if (missed(f.id) && f.k !== BOSS) continue; else if (f.t > k.late * 0.5 || (f.t > 0 && f.y > 2)) { const e = span(f.x - s.x, f.y - s.y); if (e > 8) continue; if (f.p === 4) { p[0] = f.x + f.vx * 0.3; p[1] = f.y + f.vy * 0.3; } else where(f, f.t + 0.3, p); threat.push([f.x + off(f.id, 3), f.y + off(f.id, 4), (p[0] - f.x) / 0.3, (p[1] - f.y) / 0.3, f.r + 0.2, e - 1]); if (f.k === 2 && f.n === 1) { const d = span(f.vx - f.x, f.vy - f.y) || 1; threat.push([f.x, f.y, ((f.vx - f.x) / d) * 9, ((f.vy - f.y) / d) * 9, 0.75, 0]); } }
      if (threat.length > k.many) { threat.sort((a, b) => a[5] - b[5]); threat.length = k.many; }
      const [wx, wy, pull] = want(s); let best = Infinity, bx = s.x, by = s.y;
      const test = (cx: number, cy: number) => {
        cx = Math.min(W - 0.5, Math.max(0.5, cx)); cy = Math.min(H - 1.2, Math.max(5, cy));
        const dx = cx - s.x, dy = cy - s.y, far = span(dx, dy) || 0.001; let cost = (Math.abs(cx - wx) + Math.abs(cy - wy) * 0.6) * pull * 0.12 + Math.max(0, 10 - cy) * 0.05 + (cx < 1.2 || cx > W - 1.2 ? 0.25 : 0);
        for (let i = 1; i <= 7; i++) {
          const t = (i / 7) ** 1.3 * k.look, go = Math.min(1, (k.speed * t) / far), x = s.x + dx * go, y = s.y + dy * go, soft = 1 - (t / k.look) * 0.6;
          for (const b of threat) { const e = span(b[0] + b[2] * t - x, b[1] + b[3] * t - y) - b[4]; if (e < 0.7) cost += (e < 0.06 ? 14 : e < 0.22 ? 3 : (0.7 - e) * 0.5) * soft; }
          for (const b of s.beams) if (b.t >= k.late * 1.2 && b.t + t > 0.95 && b.t + t < 1.45 && y > b.from) { const e = Math.abs(x - b.x - off(b.x * 10, 5) * 0.6) - b.w - 0.15; if (e < 0.25) cost += e < 0.08 ? 12 : 2; }
        }
        if (cost < best) { best = cost; bx = cx; by = cy; }
      };
      test(s.x, s.y); test(wx, wy); test(tx, ty);
      const turn = rnd() * 6.28; for (let i = 0; i < 10; i++) for (const d of [0.45, 1.1, 2.4]) { const a = turn + (i / 10) * 6.283; test(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d); }
      // The hand is no steadier than the eye.
      const slip = () => (rnd() + rnd() + rnd() - 1.5) * 2 * k.blur; tx = bx + slip(); ty = by + slip(); return [tx, ty];
    },
  };
}
