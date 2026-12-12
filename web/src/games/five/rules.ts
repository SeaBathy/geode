// Five in a Row rules and the computer player. No imports. Squares hold 0, 1 (first player) or 2.

export const N = 13;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const at = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x);
/** The five (or more) in a line through square i, or an empty list. */
export function line(b: number[], i: number): number[] {
  const who = b[i]; if (!who) return [];
  for (const [dx, dy] of DIRS) {
    const run = [i]; const x = i % N, y = Math.floor(i / N);
    for (const k of [1, -1]) for (let s = 1; ; s++) { const j = at(x + dx * s * k, y + dy * s * k); if (j < 0 || b[j] !== who) break; run.push(j); }
    if (run.length >= 5) return run;
  }
  return [];
}
/** How good square i is for `who`: long runs that are still open count most. */
function worth(b: number[], i: number, who: number, forks = false): number {
  const x = i % N, y = Math.floor(i / N); let v = 0, threats = 0;
  for (const [dx, dy] of DIRS) {
    let run = 1, open = 0;
    for (const k of [1, -1]) { let s = 1; for (; ; s++) { const j = at(x + dx * s * k, y + dy * s * k); if (j < 0 || b[j] !== who) { if (j >= 0 && b[j] === 0) open++; break; } run++; } }
    if ((run === 3 && open === 2) || (run === 4 && open >= 1)) threats++;
    v += run >= 5 ? 1e6 : run === 4 ? (open === 2 ? 5e4 : open ? 4000 : 0) : run === 3 ? (open === 2 ? 2500 : open ? 200 : 0) : run === 2 ? (open === 2 ? 80 : open ? 12 : 0) : open ? 2 : 0;
  }
  // Two threats at once can only be blocked one at a time.
  return forks && threats >= 2 ? v + 3e4 : v;
}
const near = (b: number[]) => { const out: number[] = []; for (let i = 0; i < N * N; i++) { if (b[i]) continue; const x = i % N, y = Math.floor(i / N); let ok = false; for (let dy = -2; dy <= 2 && !ok; dy++) for (let dx = -2; dx <= 2 && !ok; dx++) { const j = at(x + dx, y + dy); if (j >= 0 && b[j]) ok = true; } if (ok) out.push(i); } return out.length ? out : [Math.floor((N * N) / 2)]; };
export function choose(b: number[], who: number, skill: "easy" | "medium" | "hard", random: () => number): number {
  const foe = 3 - who, list = near(b);
  const rate = (i: number) => worth(b, i, who, skill === "hard") * (skill === "easy" ? 0.7 : skill === "hard" ? 1.3 : 1.1) + worth(b, i, foe, skill === "hard") * (skill === "easy" ? 0.5 : skill === "medium" ? 0.85 : 1) + random() * (skill === "easy" ? 60 : skill === "medium" ? 30 : 1);
  let top = list.map((i) => ({ i, v: rate(i) })).sort((a, c) => c.v - a.v);
  if (skill === "hard") {
    // Looks at the best few again, with the reply they would most likely get.
    top = top.slice(0, 8).map(({ i, v }) => { const t = b.slice(); t[i] = who; if (line(t, i).length) return { i, v: 1e9 }; const reply = near(t).reduce((m, j) => Math.max(m, worth(t, j, foe) * 1.1 + worth(t, j, who)), 0); return { i, v: reply >= 5e4 ? v - reply : v }; }).sort((a, c) => c.v - a.v);
  }
  return top[skill === "easy" && random() < 0.25 && top.length > 1 ? 1 : 0].i;
}
