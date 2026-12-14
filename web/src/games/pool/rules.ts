// Eight-ball: ball physics on a table seen from above, the rules of the game, and a computer player that aims like a
// person, with ghost-ball sighting and a little wobble. Units are table units: the bed is 50 across and 100 long.
export const TW = 50, TL = 100, BR = 1.15, POCKET = 2.35, SIDE_POCKET = 2.15;
export const POCKETS: [number, number, number][] = [[0, 0, POCKET], [TW, 0, POCKET], [0, TL / 2, SIDE_POCKET], [TW, TL / 2, SIDE_POCKET], [0, TL, POCKET], [TW, TL, POCKET]];
/** Where the cushions run: segments between the pocket mouths, plus the jaws' rounded points. */
const M = 3.1, SM = 2.5;
export const RAILS: [number, number, number, number][] = [
  [M, 0, TW - M, 0], [M, TL, TW - M, TL],
  [0, M, 0, TL / 2 - SM], [0, TL / 2 + SM, 0, TL - M], [TW, M, TW, TL / 2 - SM], [TW, TL / 2 + SM, TW, TL - M],
];
export const HEAD = TL * 0.75, FOOT: [number, number] = [TW / 2, TL * 0.25];

export interface Ball { n: number; x: number; y: number; vx: number; vy: number; in: boolean }
export type Group = "solids" | "stripes" | null;
export interface State {
  balls: Ball[]; turn: 0 | 1; groups: [Group, Group]; inHand: boolean; behindLine: boolean; winner: -1 | 0 | 1; open: boolean; shots: number; note: string;
}
export const kind = (n: number): Group => (n >= 1 && n <= 7 ? "solids" : n >= 9 ? "stripes" : null);

export function rack(random: () => number): State {
  const balls: Ball[] = [{ n: 0, x: TW / 2, y: HEAD + 8, vx: 0, vy: 0, in: false }];
  // A proper rack: the 8 in the middle, a solid and a stripe in the back corners, the rest mixed.
  const sh = <T,>(x: T[]) => { for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const solids = sh([1, 2, 3, 4, 5, 6, 7]), stripes = sh([9, 10, 11, 12, 13, 14, 15]), corners = random() < 0.5 ? [solids.pop()!, stripes.pop()!] : [stripes.pop()!, solids.pop()!], rest = sh([...solids, ...stripes]);
  const d = BR * 2 + 0.02, rowH = d * Math.sqrt(3) / 2;
  for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) {
    const pos = (row * (row + 1)) / 2 + k, n = pos === 4 ? 8 : pos === 10 ? corners[0] : pos === 14 ? corners[1] : rest.pop()!;
    balls.push({ n, x: FOOT[0] + (k - row / 2) * d, y: FOOT[1] - row * rowH, vx: 0, vy: 0, in: false });
  }
  return { balls, turn: 0, groups: [null, null], inHand: true, behindLine: true, winner: -1, open: true, shots: 0, note: "Break: place the cue ball behind the line" };
}

export interface Shot { a: number; power: number }
export interface Event { t: "hit" | "rail" | "pot" | "stop"; n?: number; v?: number }
const FRICTION = 9, STOP = 0.06, MAXV = 140;
/** Runs the table for dt seconds. Returns what happened, for sounds. */
export function step(s: State, dt: number, ev: Event[], first: { n: number } , potted: number[]) {
  const steps = Math.ceil(dt / 0.004), h = dt / steps;
  for (let k = 0; k < steps; k++) {
    for (const b of s.balls) {
      if (b.in) continue; b.x += b.vx * h; b.y += b.vy * h;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 0) { const ns = Math.max(0, sp - FRICTION * h); b.vx *= ns / sp; b.vy *= ns / sp; if (ns < STOP) b.vx = b.vy = 0; }
    }
    // Balls against balls.
    for (let i = 0; i < s.balls.length; i++) for (let j = i + 1; j < s.balls.length; j++) {
      const a = s.balls[i], b = s.balls[j]; if (a.in || b.in) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * BR * BR || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = 2 * BR - d; a.x -= nx * over / 2; a.y -= ny * over / 2; b.x += nx * over / 2; b.y += ny * over / 2;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) continue;
      const imp = rel * 0.97; a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
      if (first.n < 0 && (a.n === 0 || b.n === 0)) first.n = a.n === 0 ? b.n : a.n;
      ev.push({ t: "hit", v: rel });
    }
    // Pockets, then cushions and jaws.
    for (const b of s.balls) {
      if (b.in) continue;
      for (const [px, py, pr] of POCKETS) if (Math.hypot(b.x - px, b.y - py) < pr) { b.in = true; b.vx = b.vy = 0; potted.push(b.n); ev.push({ t: "pot", n: b.n }); break; }
      if (b.in) continue;
      for (const [ax, ay, bx, by] of RAILS) bounce(b, ax, ay, bx, by, ev);
      // A ball that slips past everything outside the bed falls in the nearest pocket.
      if (b.x < -2 || b.x > TW + 2 || b.y < -2 || b.y > TL + 2) { b.in = true; b.vx = b.vy = 0; potted.push(b.n); }
    }
  }
}
function bounce(b: Ball, ax: number, ay: number, bx: number, by: number, ev: Event[]) {
  const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey, t = Math.max(0, Math.min(1, ((b.x - ax) * ex + (b.y - ay) * ey) / L2)), cx = ax + ex * t, cy = ay + ey * t;
  const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy); if (d >= BR || d === 0) return;
  // On the bed side of a long rail the normal points inward; at the ends it points away from the jaw.
  let nx = dx / d, ny = dy / d; if (t > 0 && t < 1) { const l = Math.sqrt(L2); nx = -ey / l; ny = ex / l; if (nx * (TW / 2 - cx) + ny * (TL / 2 - cy) < 0) { nx = -nx; ny = -ny; } }
  const vn = b.vx * nx + b.vy * ny; b.x = cx + nx * BR; b.y = cy + ny * BR; if (vn < 0) { b.vx -= 1.78 * vn * nx; b.vy -= 1.78 * vn * ny; ev.push({ t: "rail", v: -vn }); }
}
export const moving = (s: State) => s.balls.some((b) => !b.in && (b.vx || b.vy));
export function strike(s: State, shot: Shot) { const c = s.balls[0], v = MAXV * Math.max(0.04, Math.min(1, shot.power)); c.vx = Math.cos(shot.a) * v; c.vy = Math.sin(shot.a) * v; s.inHand = false; s.shots++; }

/** The rules after the balls stop: who plays next, fouls, groups and the end. */
export function judge(s: State, first: number, potted: number[], broke: boolean) {
  const me = s.turn, cue = s.balls[0], mine = s.groups[me], left = (g: Group) => s.balls.some((b) => !b.in && kind(b.n) === g), eight = potted.includes(8);
  let foul = "";
  if (potted.includes(0)) foul = "Scratch";
  else if (first < 0) foul = "No ball was hit";
  else if (mine && first === 8 ? left(mine) : mine ? kind(first) !== mine : first === 8 && !broke) foul = "Hit the wrong ball first";
  if (eight) {
    if (broke && !foul) { const b8 = s.balls.find((b) => b.n === 8)!; b8.in = false; spot(s, b8); s.note = "The 8 went down on the break: it comes back to the spot"; }
    else { const cleared = !!mine && !left(mine); s.winner = !foul && cleared ? me : ((1 - me) as 0 | 1); s.note = s.winner === me ? "The 8 is down!" : foul ? `${foul} on the 8` : "The 8 went down too early"; return; }
  }
  if (cue.in) { cue.in = false; cue.x = TW / 2; cue.y = HEAD + 8; }
  // Groups are taken by the first legal pot after the break.
  const own = potted.filter((n) => n !== 0 && n !== 8);
  if (!foul && s.open && !broke && own.length) { const g = kind(own[0])!; s.groups[me] = g; s.groups[1 - me] = g === "solids" ? "stripes" : "solids"; s.open = false; }
  const scored = !foul && own.some((n) => (s.groups[me] ? kind(n) === s.groups[me] : true));
  if (foul) { s.turn = (1 - me) as 0 | 1; s.inHand = true; s.behindLine = false; s.note = `${foul}: ball in hand`; }
  else if (scored) { s.note = ""; }
  else { s.turn = (1 - me) as 0 | 1; s.note = ""; }
}
function spot(s: State, b: Ball) { b.x = FOOT[0]; b.y = FOOT[1]; for (let k = 0; k < 40 && s.balls.some((o) => o !== b && !o.in && Math.hypot(o.x - b.x, o.y - b.y) < BR * 2); k++) b.y -= 0.6; }
export const targets = (s: State, p: 0 | 1) => { const g = s.groups[p]; const list = s.balls.filter((b) => !b.in && b.n !== 0 && (g ? kind(b.n) === g : b.n !== 8)); return list.length ? list : s.balls.filter((b) => !b.in && b.n === 8); };
export function freeSpot(s: State, x: number, y: number, behind: boolean): [number, number] {
  x = Math.max(BR + 0.3, Math.min(TW - BR - 0.3, x)); y = Math.max((behind ? HEAD : 0) + BR + 0.3, Math.min(TL - BR - 0.3, y));
  for (let k = 0; k < 30 && s.balls.some((o) => o.n !== 0 && !o.in && Math.hypot(o.x - x, o.y - y) < BR * 2.05); k++) y += behind ? 0.8 : -0.8;
  return [x, y];
}

/** Whether a straight path for a ball from a to b is clear of every ball but the ones skipped. */
function clear(s: State, ax: number, ay: number, bx: number, by: number, skip: number[]) {
  const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey;
  return s.balls.every((o) => { if (o.in || skip.includes(o.n)) return true; const t = Math.max(0, Math.min(1, ((o.x - ax) * ex + (o.y - ay) * ey) / L2)); return Math.hypot(o.x - ax - ex * t, o.y - ay - ey * t) > BR * 2.02; });
}
export interface Plan { shot: Shot; place?: [number, number]; ball: number; pocket: number; score: number }
/** The computer's choice: the easiest pot it can see, aimed through the ghost ball. */
export function plan(s: State, skill: number, random: () => number): Plan {
  const me = s.turn, list = targets(s, me);
  const tryFrom = (cx: number, cy: number): Plan | null => {
    let best: Plan | null = null;
    for (const b of list) for (let p = 0; p < POCKETS.length; p++) {
      const [px, py] = POCKETS[p], tx = px - b.x, ty = py - b.y, tl = Math.hypot(tx, ty), gx = b.x - (tx / tl) * BR * 2, gy = b.y - (ty / tl) * BR * 2;
      const ax = gx - cx, ay = gy - cy, al = Math.hypot(ax, ay), cut = Math.acos(Math.max(-1, Math.min(1, (ax * tx + ay * ty) / (al * tl))));
      if (cut > 1.3 || !clear(s, cx, cy, gx, gy, [0, b.n]) || !clear(s, b.x, b.y, px, py, [b.n])) continue;
      // Side pockets take straighter balls.
      const sideAngle = p === 2 || p === 3 ? Math.abs(tx) / tl : 1; if (sideAngle < 0.35) continue;
      const score = Math.cos(cut) * 2 - (al + tl) / 120 + (b.n === 8 ? 0.5 : 0);
      if (!best || score > best.score) best = { shot: { a: Math.atan2(ay, ax), power: Math.min(1, 0.18 + (al + tl * 1.4) / (130 * Math.max(0.35, Math.cos(cut)))) }, ball: b.n, pocket: p, score };
    }
    return best;
  };
  let best: Plan | null = null;
  if (s.inHand) {
    for (let k = 0; k < 40; k++) { const [x, y] = freeSpot(s, BR + random() * (TW - 2 * BR), (s.behindLine ? HEAD : BR) + random() * ((s.behindLine ? TL - HEAD : TL) - 2 * BR), s.behindLine); const p = tryFrom(x, y); if (p && (!best || p.score > best.score)) best = { ...p, place: [x, y] }; }
    if (s.shots === 0) { const [x, y] = freeSpot(s, TW / 2 + (random() - 0.5) * 6, HEAD + 6, true); return { shot: { a: Math.atan2(FOOT[1] - y, FOOT[0] - x) + (random() - 0.5) * 0.01, power: 1 }, place: [x, y], ball: -1, pocket: -1, score: 0 }; }
  } else best = tryFrom(s.balls[0].x, s.balls[0].y);
  if (!best) {
    // Nothing clean: roll softly onto the nearest legal ball.
    const c = s.inHand ? freeSpot(s, TW / 2, s.behindLine ? HEAD + 6 : TL / 2, s.behindLine) : [s.balls[0].x, s.balls[0].y], t = list.slice().sort((a, b) => Math.hypot(a.x - c[0], a.y - c[1]) - Math.hypot(b.x - c[0], b.y - c[1]))[0];
    return { shot: { a: Math.atan2(t.y - c[1], t.x - c[0]), power: 0.45 }, place: s.inHand ? (c as [number, number]) : undefined, ball: t.n, pocket: -1, score: -9 };
  }
  best.shot.a += (random() - 0.5) * 0.03 * (1 - skill);
  return best;
}
