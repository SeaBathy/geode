// Rules of Bubble Bastion. No imports, so check.mjs can play it in Node as it is.
// The world is 12 wide; the field is the top 14, rows of buttons sit below it.

export const FW = 12, FH = 14, LIVES = 100, START_MONEY = 650, ROOM = 0.42;

// ---- bubbles ----------------------------------------------------------------------------------

/** Rose, sky, leaf, sun, blush, twin, iron, prism, shell, blimp, giant. Each pop leaves what is inside. */
export const TIERS = ["Rose", "Sky", "Leaf", "Sun", "Blush", "Twin", "Iron", "Prism", "Shell", "Blimp", "Giant"];
export const IRON = 6, SHELL = 8, BLIMP = 9, GIANT = 10;
const INSIDE: [number, number][] = [[-1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 2], [5, 2], [5, 2], [7, 2], [SHELL, 4], [BLIMP, 4]];
const HP = [1, 1, 1, 1, 1, 1, 1, 1, 10, 200, 700];
export const SPEED = [0.85, 1.15, 1.45, 2.3, 2.55, 1.45, 0.85, 1.8, 1.9, 0.8, 0.5];
export const RADIUS = [0.24, 0.25, 0.26, 0.26, 0.27, 0.28, 0.29, 0.3, 0.32, 0.75, 1.05];
/** Every pop it takes to clear one, which is also the lives it costs if it gets through. */
export const RBE = HP.map(() => 0);
for (let t = 0; t < HP.length; t++) RBE[t] = HP[t] + (INSIDE[t][0] < 0 ? 0 : INSIDE[t][1] * RBE[INSIDE[t][0]]);

export interface Bubble { id: number; t: number; d: number; x: number; y: number; hp: number; camo: boolean; grow: boolean; top: number; regrow: number; slow: number; slowK: number; frozen: number; melt: number; meltT: number; stun: number }

// ---- maps -------------------------------------------------------------------------------------

export interface Course { name: string; pts: [number, number][]; len: number; cum: number[] }
const course = (name: string, pts: [number, number][]): Course => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { name, pts, len: cum[cum.length - 1], cum }; };
export const COURSES: Course[] = [
  course("Meadow", [[-0.6, 2], [4, 2], [4, 6], [1.5, 6], [1.5, 10.5], [6, 10.5], [6, 4], [10, 4], [10, 8], [8.2, 8], [8.2, 12], [12.6, 12]]),
  course("Lagoon", [[6, -0.6], [6, 2.8], [1.8, 2.8], [1.8, 7], [10.2, 7], [10.2, 11], [3, 11], [3, 14.6]]),
  course("Twin ridge", [[-0.6, 11], [3, 11], [3, 3], [6, 3], [6, 11], [9, 11], [9, 3], [12.6, 3]]),
  course("Spiral", [[12.6, 1.4], [1.4, 1.4], [1.4, 12.6], [10.6, 12.6], [10.6, 4.4], [4.4, 4.4], [4.4, 9.6], [7.6, 9.6], [7.6, 7]]),
];
export function at(c: Course, d: number): [number, number] {
  const n = c.pts.length; let i = 1;
  while (i < n - 1 && c.cum[i] < d) i++;
  const a = c.pts[i - 1], b = c.pts[i], k = Math.min(1, Math.max(0, (d - c.cum[i - 1]) / Math.max(1e-6, c.cum[i] - c.cum[i - 1])));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
export function nearPath(c: Course, x: number, y: number) {
  let m = 1e9;
  for (let i = 1; i < c.pts.length; i++) {
    const [ax, ay] = c.pts[i - 1], [bx, by] = c.pts[i], dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    m = Math.min(m, Math.hypot(ax + dx * k - x, ay + dy * k - y));
  }
  return m;
}

// ---- towers -----------------------------------------------------------------------------------

/** sharp can't hurt iron; frost can't hold it. */
export type Kind = "sharp" | "blast" | "frost" | "honey" | "shock" | "lance" | "mine" | "glaive" | "beacon";
export interface Stats {
  range: number; rate: number; dmg: number; pierce: number; count: number; speed: number; life: number;
  /** Splash radius, freeze time, slow share and time, melt per second, chain length, gems at the end of a round. */
  splash: number; freeze: number; slow: number; slowT: number; melt: number; chain: number; income: number; interest: number;
  camo: boolean; iron: boolean; stun: number; ring: boolean; all: boolean; brittle: boolean;
  /** Glaives curve back (turn per second); seeker stars steer to their target. */
  spin: number; home: boolean;
  /** A beacon's help to every tower in its glow: reach, speed, sight, iron, damage and pierce. */
  aRange: number; aRate: number; aCamo: boolean; aIron: boolean; aDmg: number; aPierce: number;
}
export interface Step { name: string; cost: number; text: string; f(s: Stats): void }
export interface Design { id: string; name: string; short: string; cost: number; kind: Kind; base: Partial<Stats>; paths: [Step[], Step[]]; gem: number; text: string }
const up = (name: string, cost: number, text: string, f: (s: Stats) => void): Step => ({ name, cost, text, f });
export const DESIGNS: Design[] = [
  { id: "dart", short: "Shard", name: "Shardling", cost: 200, kind: "sharp", gem: 1, text: "Throws one shard", base: { range: 2.6, rate: 0.9, dmg: 1, pierce: 2, count: 1, speed: 13, life: 0.5 },
    paths: [[up("Keen shards", 140, "Each goes through 2 more", (s) => (s.pierce += 2)), up("Long arm", 200, "Throws further", (s) => (s.range += 0.8)), up("Triple throw", 560, "Three shards at once", (s) => { s.count = 3; s.pierce += 1; }), up("Shard storm", 3200, "Five shards, much faster", (s) => { s.count = 5; s.pierce += 4; s.rate *= 0.55; })],
      [up("Quick hands", 120, "Throws faster", (s) => (s.rate *= 0.75)), up("Hawk eye", 180, "Sees hidden bubbles", (s) => { s.camo = true; s.range += 0.4; }), up("Crystal spear", 820, "Hits twice as hard, even iron", (s) => { s.dmg = 2; s.pierce += 3; s.iron = true; s.rate *= 0.8; }), up("Diamond javelin", 4200, "Five damage, sees everything", (s) => { s.dmg = 5; s.pierce += 8; s.camo = true; })]] },
  { id: "spire", short: "Spire", name: "Burst Spire", cost: 300, kind: "sharp", gem: 4, text: "Shards in every direction", base: { range: 1.55, rate: 1.2, dmg: 1, pierce: 1, count: 8, speed: 9, life: 0.2 },
    paths: [[up("Ten points", 200, "Ten shards", (s) => (s.count = 10)), up("Blades", 320, "Each goes through 3", (s) => (s.pierce = 3)), up("Ring of fire", 1500, "Burns everything near it, even iron", (s) => { s.ring = true; s.iron = true; s.rate = 0.55; s.range += 0.4; }), up("Sun crown", 5200, "A blazing ring, three damage", (s) => { s.ring = true; s.iron = true; s.dmg = 3; s.rate = 0.35; s.range += 0.5; })],
      [up("Wound up", 150, "Faster", (s) => (s.rate *= 0.75)), up("Wound tight", 320, "Faster still", (s) => (s.rate *= 0.7)), up("Hurricane", 1300, "A storm of shards", (s) => { s.rate *= 0.4; s.range += 0.3; }), up("Maelstrom", 3800, "Sixteen shards, twice as often", (s) => { s.count = 16; s.rate *= 0.5; s.pierce += 2; })]] },
  { id: "mortar", short: "Mortar", name: "Geode Mortar", cost: 520, kind: "blast", gem: 6, text: "Blasts groups, cracks iron", base: { range: 2.8, rate: 1.45, dmg: 1, pierce: 14, count: 1, speed: 8, life: 1, splash: 0.8, iron: true },
    paths: [[up("Bigger bang", 300, "Wider blast", (s) => (s.splash = 1.1)), up("Heavy charge", 520, "Hits twice as hard", (s) => { s.dmg = 2; s.pierce += 8; }), up("Cluster", 1500, "Every blast scatters six more", (s) => { s.count = 7; s.pierce += 10; }), up("Earthshaker", 5500, "Huge blasts, five damage", (s) => { s.splash = 1.6; s.dmg = 5; s.pierce += 25; })],
      [up("Long tube", 220, "Fires further", (s) => (s.range += 0.8)), up("Fast loader", 380, "Fires faster", (s) => (s.rate *= 0.72)), up("Stunner", 900, "Stuns what it hits", (s) => { s.stun = 0.9; s.rate *= 0.85; }), up("Shockwave", 3600, "Long stuns, fires fast", (s) => { s.stun = 2; s.rate *= 0.65; s.range += 0.6; })]] },
  { id: "frost", short: "Frost", name: "Frost Prism", cost: 320, kind: "frost", gem: 7, text: "Freezes everything near it", base: { range: 1.45, rate: 2.2, freeze: 1, pierce: 40 },
    paths: [[up("Deep cold", 200, "Freezes for longer", (s) => (s.freeze = 1.6)), up("Shatter", 360, "Frozen bubbles crack", (s) => (s.dmg = 1)), up("Glacier", 1100, "Huge reach, long freeze", (s) => { s.range += 0.9; s.freeze = 2.2; s.pierce = 100; }), up("Ice age", 4200, "Freezes the whole field and cracks two layers", (s) => { s.range += 1.6; s.freeze = 3; s.dmg = 2; s.pierce = 200; })],
      [up("Chill", 150, "Slows them after the thaw", (s) => { s.slow = 0.45; s.slowT = 2; }), up("Brittle", 420, "Frozen bubbles take one more", (s) => (s.brittle = true)), up("Absolute zero", 1300, "Freezes iron and hidden ones too", (s) => { s.iron = true; s.camo = true; s.rate *= 0.7; }), up("Permafrost", 3300, "Pulses fast and cracks a layer", (s) => { s.dmg = Math.max(s.dmg, 1); s.rate *= 0.5; s.slow = 0.6; s.slowT = 4; })]] },
  { id: "lance", short: "Lance", name: "Star Lance", cost: 360, kind: "lance", gem: 2, text: "Hits anything, anywhere", base: { range: 30, rate: 1.6, dmg: 2, pierce: 1, iron: true },
    paths: [[up("Full weight", 350, "4 damage", (s) => (s.dmg = 4)), up("Deadly aim", 950, "7 damage", (s) => (s.dmg = 7)), up("Shell breaker", 2600, "18 damage", (s) => (s.dmg = 18)), up("Blimp breaker", 6000, "45 damage", (s) => (s.dmg = 45))],
      [up("Night sight", 260, "Sees hidden bubbles", (s) => (s.camo = true)), up("Fast bolt", 480, "Fires faster", (s) => (s.rate *= 0.6)), up("Repeater", 2300, "Fires very fast", (s) => (s.rate *= 0.4)), up("Gatling lance", 5200, "A stream of bolts", (s) => { s.rate *= 0.35; s.dmg += 2; })]] },
  { id: "honey", short: "Honey", name: "Honey Gem", cost: 260, kind: "honey", gem: 3, text: "Slows them down", base: { range: 2.3, rate: 1.05, pierce: 1, count: 1, speed: 10, life: 0.6, slow: 0.5, slowT: 6 },
    paths: [[up("Sour honey", 260, "Melts a layer every second", (s) => (s.melt = 1)), up("Acid honey", 620, "Melts three a second", (s) => (s.melt = 3)), up("Dissolve", 2000, "Melts even blimps fast", (s) => (s.melt = 9)), up("Meltdown", 4800, "Melts twenty layers a second", (s) => (s.melt = 20))],
      [up("Splatter", 220, "Hits three at once", (s) => (s.pierce = 3)), up("Thick honey", 360, "Slows them more", (s) => (s.slow = 0.7)), up("Flood", 1100, "Covers everything in reach", (s) => { s.all = true; s.rate *= 0.8; }), up("Tar sea", 3500, "Nearly stops them, much wider", (s) => { s.all = true; s.slow = 0.85; s.range += 1.2; })]] },
  { id: "storm", short: "Storm", name: "Storm Crystal", cost: 650, kind: "shock", gem: 0, text: "Lightning jumps between bubbles, even iron", base: { range: 2.3, rate: 1.3, dmg: 1, chain: 4, iron: true },
    paths: [[up("Longer arcs", 600, "Jumps to 7", (s) => (s.chain = 7)), up("Hard strike", 1100, "2 damage", (s) => (s.dmg = 2)), up("Tempest", 3000, "Jumps to 14, 3 damage", (s) => { s.chain = 14; s.dmg = 3; }), up("Sky fury", 7000, "Jumps to 24, 6 damage", (s) => { s.chain = 24; s.dmg = 6; })],
      [up("Charged", 450, "Strikes faster", (s) => (s.rate *= 0.65)), up("Static sense", 300, "Sees hidden bubbles", (s) => (s.camo = true)), up("Thunderhead", 2600, "Strikes very fast", (s) => (s.rate *= 0.4)), up("Supercell", 5800, "Even faster, longer reach", (s) => { s.rate *= 0.45; s.range += 0.8; })]] },
  { id: "mine", short: "Mine", name: "Gem Mine", cost: 900, kind: "mine", gem: 5, text: "Gold at the end of every round", base: { income: 90 },
    paths: [[up("Deeper seam", 500, "140 a round", (s) => (s.income = 140)), up("Rich vein", 950, "220 a round", (s) => (s.income = 220)), up("Mother lode", 2300, "380 a round", (s) => (s.income = 380)), up("Crystal empire", 5500, "700 a round", (s) => (s.income = 700))],
      [up("Savings", 400, "Plus 2% of your gold", (s) => (s.interest = 0.02)), up("Bank", 900, "Plus 4% of your gold", (s) => (s.interest = 0.04)), up("Vault", 2400, "Plus 6%, and a life a round", (s) => (s.interest = 0.06)), up("Treasury", 5000, "Plus 10%, and a life a round", (s) => (s.interest = 0.1))]] },
  { id: "glaive", short: "Glaive", name: "Glaive Thrower", cost: 380, kind: "glaive", gem: 5, text: "Curving blades that come back", base: { range: 2.7, rate: 1.05, dmg: 1, pierce: 6, count: 1, speed: 7, life: 1.15, spin: 3.4 },
    paths: [[up("Sharp edges", 180, "Each cuts 4 more", (s) => (s.pierce += 4)), up("Twin glaives", 420, "Two at once", (s) => (s.count = 2)), up("Red-hot", 950, "Two damage, cuts iron", (s) => { s.dmg = 2; s.iron = true; }), up("Glaive lord", 4800, "Four burning glaives, faster", (s) => { s.count = 4; s.pierce += 10; s.rate *= 0.6; })],
      [up("Long throw", 160, "Flies further", (s) => { s.range += 0.6; s.life += 0.3; }), up("Swift return", 300, "Throws faster", (s) => (s.rate *= 0.75)), up("Ricochet", 750, "Cuts eight more, sees hidden", (s) => { s.pierce += 8; s.camo = true; }), up("Moon blades", 3600, "Three damage, very fast", (s) => { s.dmg = 3; s.rate *= 0.55; })]] },
  { id: "seeker", short: "Seeker", name: "Shadow Seeker", cost: 450, kind: "sharp", gem: 3, text: "Stars that hunt, and it sees hidden bubbles", base: { range: 2.5, rate: 0.6, dmg: 1, pierce: 2, count: 1, speed: 11, life: 0.9, camo: true, home: true },
    paths: [[up("Twin stars", 300, "Two at a time", (s) => (s.count = 2)), up("Sharp stars", 500, "Each goes through 3 more", (s) => (s.pierce += 3)), up("Flash powder", 1500, "Stars stun what they hit", (s) => (s.stun = 0.5)), up("Grandmaster", 5000, "Six stars, faster, 2 damage", (s) => { s.count = 6; s.rate *= 0.5; s.dmg = 2; })],
      [up("Quick throw", 250, "Throws faster", (s) => (s.rate *= 0.7)), up("Deadly", 600, "Two damage, even iron", (s) => { s.dmg = 2; s.iron = true; }), up("Fourfold", 1400, "Four stars", (s) => (s.count = 4)), up("Shadow lord", 4500, "Four damage, very fast", (s) => { s.dmg = 4; s.rate *= 0.4; })]] },
  { id: "beacon", short: "Beacon", name: "Crystal Beacon", cost: 900, kind: "beacon", gem: 7, text: "Helps every tower in its glow reach further", base: { range: 2.2, aRange: 0.1 },
    paths: [[up("Wide glow", 400, "A bigger glow", (s) => (s.range += 0.8)), up("Swift light", 1200, "Towers in the glow fire faster", (s) => (s.aRate = 0.85)), up("True sight", 1500, "Towers in the glow see hidden bubbles", (s) => (s.aCamo = true)), up("Radiant", 5000, "Towers in the glow hit harder", (s) => { s.aDmg = 1; s.aRate = 0.75; })],
      [up("Gold glow", 600, "40 gold a round", (s) => (s.income = 40)), up("Iron light", 1200, "Towers in the glow cut iron", (s) => (s.aIron = true)), up("Brilliance", 1600, "Everything pierces one more", (s) => (s.aPierce = 1)), up("Sanctum", 4000, "Much faster, further", (s) => { s.aRate = 0.7; s.aRange = 0.25; })]] },
  { id: "nova", short: "Nova", name: "Nova Sentinel", cost: 2600, kind: "sharp", gem: 4, text: "A storm of light, very fast", base: { range: 3.4, rate: 0.09, dmg: 1, pierce: 1, count: 1, speed: 18, life: 0.35 },
    paths: [[up("Laser", 2500, "Two damage, goes through 2", (s) => { s.dmg = 2; s.pierce = 2; }), up("Plasma", 4500, "Three damage, cuts iron", (s) => { s.dmg = 3; s.pierce = 3; s.iron = true; }), up("Sun beam", 9000, "Five damage through eight", (s) => { s.dmg = 5; s.pierce = 8; }), up("Star god", 40000, "Twelve damage, three beams", (s) => { s.dmg = 12; s.pierce = 20; s.count = 3; })],
      [up("Night vision", 1200, "Sees hidden bubbles", (s) => (s.camo = true)), up("Long reach", 1500, "Reaches further", (s) => (s.range += 1)), up("Overdrive", 6000, "Fires faster", (s) => (s.rate *= 0.6)), up("Twin core", 20000, "Two at once, faster", (s) => { s.count = 2; s.rate *= 0.7; })]] },
];
const BLANK: Stats = { range: 0, rate: 1, dmg: 0, pierce: 1, count: 1, speed: 10, life: 1, splash: 0, freeze: 0, slow: 0, slowT: 0, melt: 0, chain: 0, income: 0, interest: 0, camo: false, iron: false, stun: 0, ring: false, all: false, brittle: false, spin: 0, home: false, aRange: 0, aRate: 1, aCamo: false, aIron: false, aDmg: 0, aPierce: 0 };
export const TOP = 4;
/** One path may go all the way to the fourth step, the other only to the second. */
export const canUp = (lv: [number, number], p: number) => { const n = lv[p] + 1, o = lv[1 - p]; return n <= TOP && Math.min(n, o) <= 2 && !(n >= 3 && o >= 3); };
/** A tower's numbers with the help of any beacon whose glow reaches it. */
export function boosted(s: State, ti: number): Stats {
  const t = s.towers[ti], st = statsOf(t.design, t.lv); if (DESIGNS[t.design].kind === "beacon") return st;
  let rangeK = 0, rateK = 1;
  for (const b of s.towers) { if (b === t || DESIGNS[b.design].kind !== "beacon") continue; const a = statsOf(b.design, b.lv); if (Math.hypot(b.x - t.x, b.y - t.y) > a.range) continue;
    rangeK = Math.max(rangeK, a.aRange); rateK = Math.min(rateK, a.aRate); if (a.aCamo) st.camo = true; if (a.aIron) st.iron = true; st.dmg += a.aDmg && st.dmg ? a.aDmg : 0; st.pierce += a.aPierce; }
  if (st.range < 20) st.range *= 1 + rangeK; st.rate *= rateK; return st;
}
export function statsOf(design: number, lv: [number, number]): Stats {
  const d = DESIGNS[design], s: Stats = { ...BLANK, ...d.base };
  for (let p = 0; p < 2; p++) for (let i = 0; i < lv[p]; i++) d.paths[p][i].f(s);
  return s;
}
export const worth = (t: Tower) => { const d = DESIGNS[t.design]; let n = d.cost; for (let p = 0; p < 2; p++) for (let i = 0; i < t.lv[p]; i++) n += d.paths[p][i].cost; return n; };
export const sellFor = (t: Tower) => Math.floor(worth(t) * 0.7);
export const TARGETS = ["First", "Strong", "Close", "Last"];
export interface Tower { design: number; x: number; y: number; lv: [number, number]; target: number; cool: number; aim: number; pops: number }

// ---- rounds -----------------------------------------------------------------------------------

export interface Group { t: number; n: number; gap: number; at: number; camo: boolean; grow: boolean }
function rng(seed: number) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const budget = (n: number) => Math.round(8 + 6 * n + 0.7 * n * n + 0.012 * n * n * n);
export const topTier = (n: number) => (n < 3 ? 0 : n < 5 ? 1 : n < 8 ? 2 : n < 11 ? 3 : n < 14 ? 4 : n < 18 ? 5 : n < 22 ? 6 : n < 26 ? 7 : 8);
/** What round n sends, always the same for the same run. Every fifth round is lighter, and blimps come on round 30 and every tenth after. */
export function round(n: number, seed: number): Group[] {
  const r = rng(seed * 7919 + n * 104729), out: Group[] = [], top = topTier(n);
  let left = budget(n) * (n > 6 && n % 5 === 4 ? 0.75 : 1), at = 0;
  const big = n >= 60 && n % 10 === 0 ? GIANT : n >= 30 && (n % 10 === 0 || (n > 40 && n % 4 === 0)) ? BLIMP : -1;
  if (big >= 0) { const k = Math.max(1, Math.floor((left * 0.45) / RBE[big])); out.push({ t: big, n: k, gap: 2.2, at: 2, camo: false, grow: false }); left -= k * RBE[big]; }
  while (left > 0 && out.length < 14) {
    const q = r(), t = Math.max(0, q < 0.55 ? top : q < 0.8 ? top - 1 : Math.floor(r() * (top + 1)));
    let n2 = Math.max(1, Math.min(t >= SHELL ? 6 : 18, Math.floor(left / RBE[t]))); if (n2 * RBE[t] > left * 1.3 && t > 0) continue;
    if (t === IRON && n < 22) n2 = Math.min(n2, 4);
    const camo = n >= 17 && t < SHELL && r() < Math.min(0.35, 0.12 + n * 0.004), grow = n >= 20 && t < IRON && r() < 0.25;
    const gap = Math.max(0.12, (0.62 - Math.min(0.42, n * 0.009)) * (t >= SHELL ? 2.5 : 1));
    out.push({ t, n: n2, gap, at, camo, grow }); left -= n2 * RBE[t]; at += n2 * gap * (0.45 + r() * 0.4);
  }
  return out;
}

// ---- play -------------------------------------------------------------------------------------

export interface Shot { kind: Kind; x: number; y: number; vx: number; vy: number; life: number; dmg: number; pierce: number; hit: number[]; iron: boolean; camo: boolean; splash: number; stun: number; slow: number; slowT: number; melt: number; tower: number; count: number; spin?: number; home?: boolean; age?: number; ox?: number; oy?: number }
export interface Bang { x: number; y: number; r: number; t: number; kind: Kind; from?: [number, number][] }
export interface State {
  course: number; seed: number; round: number; lives: number; money: number; towers: Tower[];
  /** Only while a round is on: what is still to come and what is out. Saved games are always between rounds. */
  live: boolean; clock: number; queue: [number, number, boolean, boolean][]; bubbles: Bubble[]; shots: Shot[]; next: number; popped: number; leaked: number;
}
export function begin(course: number, seed: number): State {
  return { course, seed, round: 0, lives: LIVES, money: START_MONEY, towers: [], live: false, clock: 0, queue: [], bubbles: [], shots: [], next: 1, popped: 0, leaked: 0 };
}
export function canPlace(s: State, x: number, y: number, r = ROOM) {
  if (x < r || y < r || x > FW - r || y > FH - r) return false;
  if (nearPath(COURSES[s.course], x, y) < 0.42 + r * 0.9) return false;
  return s.towers.every((t) => Math.hypot(t.x - x, t.y - y) > r * 1.95);
}
export function build(s: State, design: number, x: number, y: number): boolean {
  const d = DESIGNS[design]; if (s.money < d.cost || !canPlace(s, x, y)) return false;
  s.money -= d.cost; s.towers.push({ design, x, y, lv: [0, 0], target: 0, cool: 0.2, aim: -Math.PI / 2, pops: 0 }); return true;
}
export function upgrade(s: State, i: number, p: number): boolean {
  const t = s.towers[i]; if (!t || !canUp(t.lv, p)) return false;
  const c = DESIGNS[t.design].paths[p][t.lv[p]].cost; if (s.money < c) return false;
  s.money -= c; t.lv[p]++; return true;
}
export function sell(s: State, i: number) { const t = s.towers[i]; if (!t) return; s.money += sellFor(t); s.towers.splice(i, 1); }
export function startRound(s: State) {
  if (s.live) return; s.round++; s.live = true; s.clock = 0; s.popped = 0; s.leaked = 0;
  s.queue = round(s.round, s.seed).flatMap((g) => Array.from({ length: g.n }, (_, k): [number, number, boolean, boolean] => [g.at + k * g.gap, g.t, g.camo, g.grow])).sort((a, b) => a[0] - b[0]);
}
export const income = (s: State) => s.towers.reduce((n, t) => n + statsOf(t.design, t.lv).income, 0);

export type Event = { type: "pop"; x: number; y: number; t: number } | { type: "shot"; kind: Kind; x: number; y: number } | { type: "bang"; b: Bang } | { type: "leak"; lives: number } | { type: "done"; bonus: number } | { type: "lost" };

const spawn = (s: State, t: number, d: number, camo: boolean, grow: boolean, top = t): Bubble => ({ id: s.next++, t, d, x: 0, y: 0, hp: HP[t], camo, grow, top, regrow: 0, slow: 0, slowK: 0, frozen: 0, melt: 0, meltT: 0, stun: 0 });
/** Takes off up to n layers. Whatever is left over goes on into what was inside. */
function hurt(s: State, b: Bubble, n: number, out: Bubble[], ev: Event[], tower: number): number {
  let pops = 0;
  while (n > 0 && b.hp > 0) {
    const take = Math.min(n, b.hp); b.hp -= take; n -= take;
    if (b.hp > 0) break;
    pops++; ev.push({ type: "pop", x: b.x, y: b.y, t: b.t });
    const [inner, k] = INSIDE[b.t];
    if (inner < 0) break;
    // The first child takes what is left of the hit, the others spread a little along the path.
    for (let i = k - 1; i >= 0; i--) { const c = spawn(s, inner, Math.max(0, b.d - i * 0.18), b.camo, b.grow, b.top); c.slow = b.slow; c.slowK = b.slowK; c.melt = b.melt; if (i) out.push(c); else { Object.assign(b, c, { id: b.id, x: b.x, y: b.y }); } }
  }
  if (pops) { s.money += pops; s.popped += pops; if (s.towers[tower]) s.towers[tower].pops += pops; }
  return pops;
}
const target = (b: Bubble, st: Stats) => (!b.camo || st.camo);

export function step(s: State, dt: number, ev: Event[]) {
  if (!s.live) return;
  const c = COURSES[s.course];
  s.clock += dt;
  while (s.queue.length && s.queue[0][0] <= s.clock) { const [, t, camo, grow] = s.queue.shift()!, b = spawn(s, t, 0, camo, grow); [b.x, b.y] = at(c, 0); s.bubbles.push(b); }
  const born: Bubble[] = [];
  for (const b of s.bubbles) {
    if (b.hp <= 0) continue;
    if (b.frozen > 0) b.frozen -= dt; else if (b.stun > 0) b.stun -= dt;
    else b.d += SPEED[b.t] * (b.slow > 0 ? 1 - b.slowK : 1) * dt;
    if (b.slow > 0) b.slow -= dt;
    if (b.melt > 0 && (b.meltT += dt) >= 1 / b.melt) { b.meltT = 0; hurt(s, b, 1, born, ev, -1); }
    if (b.grow && b.t < b.top && b.hp > 0 && (b.regrow += dt) > 3) { b.regrow = 0; b.t++; b.hp = HP[b.t]; }
    [b.x, b.y] = at(c, b.d);
    if (b.hp > 0 && b.d >= c.len) { const lost = RBE[b.t] - (HP[b.t] - b.hp); s.lives -= lost; s.leaked += lost; b.hp = 0; ev.push({ type: "leak", lives: lost }); }
  }
  const live = s.bubbles.filter((b) => b.hp > 0);
  // Towers.
  s.towers.forEach((tw, ti) => {
    const st = boosted(s, ti), d = DESIGNS[tw.design];
    if (d.kind === "mine" || d.kind === "beacon") return;
    tw.cool -= dt; if (tw.cool > 0) return;
    const near = live.filter((b) => b.hp > 0 && target(b, st) && Math.hypot(b.x - tw.x, b.y - tw.y) <= st.range + RADIUS[b.t]);
    if (!near.length) return;
    tw.cool = st.rate;
    const pick = [(a: Bubble, b: Bubble) => b.d - a.d, (a: Bubble, b: Bubble) => b.t - a.t || b.d - a.d, (a: Bubble, b: Bubble) => Math.hypot(a.x - tw.x, a.y - tw.y) - Math.hypot(b.x - tw.x, b.y - tw.y), (a: Bubble, b: Bubble) => a.d - b.d][tw.target];
    const first = near.slice().sort(pick)[0], [fx, fy] = at(c, first.d + SPEED[first.t] * 0.12);
    tw.aim = Math.atan2(fy - tw.y, fx - tw.x);
    if (d.kind === "frost") {
      for (const b of near.slice(0, st.pierce)) { if (b.t === IRON && !st.iron) continue; if (b.t >= BLIMP) { b.slow = 1; b.slowK = 0.4; continue; } b.frozen = st.freeze; if (st.slow) { b.slow = st.freeze + st.slowT; b.slowK = st.slow; } if (st.dmg || st.brittle) hurt(s, b, (st.dmg || 0) + (st.brittle ? 1 : 0), born, ev, ti); }
      ev.push({ type: "bang", b: { x: tw.x, y: tw.y, r: st.range, t: 0, kind: "frost" } }); return;
    }
    if (d.kind === "lance") { if (first.t !== IRON || st.iron) hurt(s, first, st.dmg, born, ev, ti); ev.push({ type: "bang", b: { x: fx, y: fy, r: 0.35, t: 0, kind: "lance", from: [[tw.x, tw.y], [fx, fy]] } }); return; }
    if (d.kind === "shock") {
      const hit: Bubble[] = [first]; let last = first;
      while (hit.length < st.chain) { const l = last, nx = live.filter((b) => b.hp > 0 && !hit.includes(b) && target(b, st) && Math.hypot(b.x - l.x, b.y - l.y) < 1.6).sort((a, b) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y))[0]; if (!nx) break; hit.push(nx); last = nx; }
      const from: [number, number][] = [[tw.x, tw.y], ...hit.map((b): [number, number] => [b.x, b.y])];
      for (const b of hit) hurt(s, b, st.dmg, born, ev, ti);
      ev.push({ type: "bang", b: { x: fx, y: fy, r: 0.3, t: 0, kind: "shock", from } }); return;
    }
    if (st.ring || (d.kind === "honey" && st.all)) {
      for (const b of near) { if (d.kind === "honey") { if (b.t < BLIMP || st.melt >= 9) { b.slow = st.slowT; b.slowK = st.slow; b.melt = Math.max(b.melt, st.melt); } } else hurt(s, b, st.dmg, born, ev, ti); }
      ev.push({ type: "bang", b: { x: tw.x, y: tw.y, r: st.range, t: 0, kind: d.kind } }); return;
    }
    const n = st.count, spread = d.id === "spire" ? (Math.PI * 2) / n : d.kind === "glaive" ? 0.5 : 0.17;
    // A glaive flies a loop through its target and back: the turn is set so the loop passes the bubble it aims at.
    const reach = Math.hypot(fx - tw.x, fy - tw.y), loop = Math.max(0.9, reach * 0.6), turn = st.speed / loop, lean = Math.asin(Math.min(1, reach / (2 * loop)));
    for (let k = 0; k < (d.kind === "blast" ? 1 : n); k++) {
      const side = k % 2 ? -1 : 1, a = d.id === "spire" ? tw.aim + k * spread : d.kind === "glaive" ? tw.aim - side * lean + (Math.floor(k / 2)) * 0.25 * side : tw.aim + (k - (n - 1) / 2) * spread;
      s.shots.push({ kind: d.kind, x: tw.x, y: tw.y, vx: Math.cos(a) * st.speed, vy: Math.sin(a) * st.speed, life: d.kind === "blast" ? Math.hypot(fx - tw.x, fy - tw.y) / st.speed : d.kind === "glaive" ? (Math.PI * 2 * loop) / st.speed * 0.95 : st.life, dmg: st.dmg, pierce: st.pierce, hit: [], iron: st.iron, camo: st.camo, splash: st.splash, stun: st.stun, slow: st.slow, slowT: st.slowT, melt: st.melt, tower: ti, count: d.kind === "blast" ? n : 1, spin: st.spin ? turn * side : 0, home: st.home, age: 0, ox: tw.x, oy: tw.y });
    }
    ev.push({ type: "shot", kind: d.kind, x: tw.x, y: tw.y });
  });
  // Shots, checked against bubbles by grid square.
  const grid = new Map<number, Bubble[]>();
  for (const b of live) if (b.hp > 0) { const x = b.x, y = b.y, k = Math.floor(x + 1) * 64 + Math.floor(y + 1); let g = grid.get(k); if (!g) grid.set(k, (g = [])); g.push(b); }
  const boom = (sh: Shot, x: number, y: number, r: number) => {
    let left = sh.pierce;
    for (const b of live) { if (left <= 0) break; if (b.hp <= 0 || (b.camo && !sh.camo)) continue; if (Math.hypot(b.x - x, b.y - y) > r + RADIUS[b.t]) continue; hurt(s, b, sh.dmg, born, ev, sh.tower); if (sh.stun && b.t < BLIMP) b.stun = sh.stun; left--; }
    ev.push({ type: "bang", b: { x, y, r, t: 0, kind: "blast" } });
  };
  for (const sh of s.shots) {
    if (sh.spin) { const a = sh.spin * dt, cs = Math.cos(a), sn = Math.sin(a); [sh.vx, sh.vy] = [sh.vx * cs - sh.vy * sn, sh.vx * sn + sh.vy * cs]; }
    if (sh.home) { let best: Bubble | null = null, bd = 3; for (const b of live) { if (b.hp <= 0 || sh.hit.includes(b.id) || (b.camo && !sh.camo)) continue; const dd = Math.hypot(b.x - sh.x, b.y - sh.y); if (dd < bd) { bd = dd; best = b; } }
      if (best) { const sp = Math.hypot(sh.vx, sh.vy), want = Math.atan2(best.y - sh.y, best.x - sh.x), now = Math.atan2(sh.vy, sh.vx); let da = want - now; da = Math.atan2(Math.sin(da), Math.cos(da)); const na = now + Math.max(-8 * dt, Math.min(8 * dt, da)); sh.vx = Math.cos(na) * sp; sh.vy = Math.sin(na) * sp; } }
    sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt; sh.age = (sh.age ?? 0) + dt;
    if (sh.kind === "blast") {
      if (sh.life <= 0) { boom(sh, sh.x, sh.y, sh.splash); for (let k = 1; k < sh.count; k++) { const a = (k / (sh.count - 1)) * Math.PI * 2; boom({ ...sh, pierce: 6 }, sh.x + Math.cos(a) * 0.9, sh.y + Math.sin(a) * 0.9, sh.splash * 0.6); } sh.pierce = 0; }
      continue;
    }
    for (let gx = Math.floor(sh.x); gx <= Math.floor(sh.x) + 2 && sh.pierce > 0; gx++) for (let gy = Math.floor(sh.y); gy <= Math.floor(sh.y) + 2 && sh.pierce > 0; gy++) for (const b of grid.get(gx * 64 + gy) ?? []) {
      if (sh.pierce <= 0) break;
      if (b.hp <= 0 || sh.hit.includes(b.id) || (b.camo && !sh.camo)) continue;
      if (Math.hypot(b.x - sh.x, b.y - sh.y) > RADIUS[b.t] + 0.1) continue;
      sh.hit.push(b.id); sh.pierce--;
      if (sh.kind === "honey") { if (b.t < BLIMP || sh.melt >= 9) { b.slow = sh.slowT; b.slowK = sh.slow; b.melt = Math.max(b.melt, sh.melt); } continue; }
      if (b.t === IRON && !sh.iron) { sh.pierce = 0; break; }
      hurt(s, b, sh.dmg, born, ev, sh.tower);
    }
  }
  s.shots = s.shots.filter((sh) => sh.pierce > 0 && sh.life > 0 && sh.x > -1 && sh.y > -1 && sh.x < FW + 1 && sh.y < FH + 1);
  for (const b of born) [b.x, b.y] = at(c, b.d);
  s.bubbles = [...s.bubbles.filter((b) => b.hp > 0), ...born];
  if (s.lives <= 0) { s.lives = 0; s.live = false; s.bubbles = []; s.shots = []; ev.push({ type: "lost" }); return; }
  if (!s.queue.length && !s.bubbles.length) {
    s.live = false; s.shots = [];
    const interest = Math.min(400, Math.floor(s.money * Math.max(0, ...s.towers.map((t) => statsOf(t.design, t.lv).interest))));
    const bonus = 100 + s.round + income(s) + interest; s.money += bonus;
    if (s.towers.some((t) => DESIGNS[t.design].id === "mine" && t.lv[1] >= 3)) s.lives = Math.min(LIVES * 2, s.lives + 1);
    ev.push({ type: "done", bonus });
  }
}
/** Between rounds only: what is worth keeping. */
export const snapshot = (s: State): State => ({ ...s, towers: s.towers.map((t) => ({ ...t, lv: [...t.lv] as [number, number] })), live: false, clock: 0, queue: [], bubbles: [], shots: [] });
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && Number.isInteger(s.course) && s.course >= 0 && s.course < COURSES.length && [s.seed, s.round, s.lives, s.money].every(num) && s.round >= 0 && s.lives > 0 && Array.isArray(s.towers) && s.towers.length < 120
  && s.towers.every((t: any) => t && Number.isInteger(t.design) && t.design >= 0 && t.design < DESIGNS.length && num(t.x) && num(t.y) && Array.isArray(t.lv) && t.lv.length === 2 && t.lv.every((v: any) => Number.isInteger(v) && v >= 0 && v <= TOP) && Number.isInteger(t.target) && t.target >= 0 && t.target < 4);
