// Rules of Gem Carillon. No imports, so check.mjs can play it in Node as it is: the tunes in tunes.ts are handed in.
// A song is made from a tune, the stage and a seed, always the same way, so only those and the player's results are saved.

export interface TuneLike { id: string; pace: number; unit: number; bar: number; key: number; shift: number; chords: string; notes: string; beat: string; rise: number; parts?: [number, number][] }
export type Mod = "plain" | "calm" | "quick" | "twin" | "fog" | "rich" | "glass";
/** Something to tap: when, in which lane, for how long it is held (0 for a tap), and how it sounds in half steps from middle C. */
export interface Note { t: number; lane: number; hold: number; step: number; ms: number; kind: "gem" | "gold" | "star" }
/** Something that plays by itself. drum 1 is low, 2 high. */
export interface Back { t: number; step: number; ms: number; gain: number; drum: number; own: boolean }
export interface Song { notes: Note[]; back: Back[]; beats: number[]; end: number; /** Seconds a note is in sight. */ ahead: number }
export interface State {
  seed: number; n: number; tune: string; mod: Mod; phase: "play" | "pick" | "over"; t: number; /** Seconds in this phase, for choosing. */ p: number;
  /** One for each note: -1 to come, 0 perfect, 1 good, 2 fair, 3 missed. */ got: number[]; /** Where each lane's held note is in the list, or -1. */ held: number[];
  score: number; combo: number; best: number; energy: number; hits: number; perfect: number; missed: number; songs: number; full: number;
  /** Seconds of radiance left. */ shine: number; /** How far off this player's taps are on average: the judge moves with them. */ lean: number; time: number; next: { tune: string; mod: Mod }[]; last: string[];
}
export type Event = { k: "back"; b: Back } | { k: "miss"; i: number } | { k: "hit"; i: number; grade: number; early: number; points: number } | { k: "held"; i: number } | { k: "slip"; i: number } | { k: "shine" } | { k: "end"; full: boolean; points: number } | { k: "stray"; lane: number } | { k: "over" };

/** Perfect, good and fair, in seconds either side. */
export const WINDOW = [0.05, 0.1, 0.155], LEAD = 2.2, SHINE = 9, STEPS = [10, 25, 45, 70, 100], POINTS = [10, 7, 4];
export const PAY: Record<Mod, number> = { plain: 1, calm: 0.8, quick: 1.5, twin: 1.4, fog: 1.5, rich: 1, glass: 2 };
export const times = (s: State) => 1 + STEPS.filter((x) => s.combo >= x).length;
export const speed = (n: number, mod: Mod) => Math.min(2.2, 0.92 + n * 0.085) * (mod === "quick" ? 1.18 : mod === "calm" ? 0.86 : 1);
const dice = (seed: number) => { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- reading a tune ---------------------------------------------------------------------------

const SCALE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, SHARPS = "FCGDAEB";
const length = (n: string | undefined, d: string | undefined) => (n ? +n : 1) / (d ? +d.slice(1) || 2 : 1);
/** Start, length and pitch of every note, in letters, and the length of every bar. Accidentals last to the end of their bar. */
export function read(t: TuneLike) {
  const notes: { b: number; d: number; step: number }[] = [], bars: number[] = []; let at = 0;
  for (const bar of t.notes.split("|")) {
    const from = at, bent: Record<string, number> = {};
    for (const [, acc, name, oct, n, d] of bar.matchAll(/([\^_=]?)([A-Ga-gz])([,']*)(\d*)(\/\d*)?/g)) {
      const l = length(n, d); if (name !== "z") { const up = name.toUpperCase(), key = name + oct; if (acc) bent[key] = acc === "^" ? 1 : acc === "_" ? -1 : 0; const sharp = bent[key] ?? (SHARPS.indexOf(up) < t.key ? 1 : 0); notes.push({ b: at, d: l, step: SCALE[up] + sharp + (name === up ? 0 : 12) + [...oct].reduce((k, o) => k + (o === "'" ? 12 : -12), 0) + t.shift }); } at += l;
    }
    bars.push(at - from);
  }
  return { notes, bars, end: at };
}
/** Root and third of a chord such as F#m, in half steps from C. */
export function chord(name: string): [root: number, third: number] | null { const m = /^([A-G])(#?)(m?)$/.exec(name); return m ? [SCALE[m[1]] + (m[2] ? 1 : 0), m[3] ? 3 : 4] : null; }

/** Notes closer together than this many seconds are too much for this stage; those left out play by themselves. */
export const room = (n: number) => Math.max(0.15, 0.42 - n * 0.045);
export function compose(whole: TuneLike, n: number, mod: Mod, seed: number): Song {
  const r = dice(seed + n * 7919), part = whole.parts?.[Math.floor(r() * whole.parts.length)], some = (t: string) => (part ? t.split("|").slice(...part).join("|") : t), tune = { ...whole, notes: some(whole.notes), chords: some(whole.chords) }, { notes: raw, end } = read(tune), bps = (tune.pace / 60) * speed(n, mod), all = end * tune.unit, k = tune.rise;
  // It speeds up from the first beat to the last, so times come from a logarithm.
  const when = (letters: number) => { const b = letters * tune.unit; return k ? (all / (k * bps)) * Math.log(1 + (k * b) / all) : b / bps; }, gap = room(n), bar = tune.bar, half = bar / (bar === 6 && tune.unit === 0.5 && tune.beat === "waltz" ? 3 : 2);
  const list = raw.map((q) => ({ ...q, t: when(q.b), end: when(q.b + q.d), keep: false, weight: (Math.abs(q.b % bar) < 0.01 ? 4 : Math.abs(q.b % half) < 0.01 ? 2.5 : Math.abs((q.b * tune.unit) % 1) < 0.01 ? 1.5 : Math.abs((q.b * tune.unit * 2) % 1) < 0.01 ? 0.7 : 0) + Math.min(1.5, q.d * tune.unit) + r() * 0.3 }));
  for (const q of [...list].sort((a, b) => b.weight - a.weight)) q.keep = list.every((o) => !o.keep || Math.abs(o.t - q.t) >= gap - 0.004);
  const notes: Note[] = [], back: Back[] = [], groups = tune.chords.split("|").map((x) => x.split(" ")), pitchAt = (letters: number) => { const g = groups[Math.min(groups.length - 1, Math.floor(letters / bar + 1e-6))], c = g[Math.min(g.length - 1, Math.floor(((letters % bar) / bar) * g.length + 1e-6))]; return chord(c); };
  let lane = 1 + Math.floor(r() * 2), was: { t: number; step: number } | null = null; const free = [-9, -9, -9, -9], drone = { lane: -1, until: -9, bar: -1 };
  for (const q of list) {
    if (!q.keep) { back.push({ t: q.t, step: q.step, ms: Math.max(120, (q.end - q.t) * 900), gain: 0.5, drum: 0, own: true }); continue; }
    // A long low note now and then, held at the side while the tune goes on in the other lanes.
    const bn = Math.floor(q.b / bar + 1e-6); if (n >= 4 && Math.abs(q.b % bar) < 0.01 && bn !== drone.bar && q.t > drone.until + 1.2 && q.b + bar < end && r() < 0.16 + Math.min(0.14, n * 0.01)) { const c = pitchAt(q.b), to = when(q.b + bar) - 0.2; if (c && to - q.t > 0.7) { const at = lane <= 1 ? 3 : 0; if (free[at] < q.t - 0.15) { notes.push({ t: q.t, lane: at, hold: to - q.t, step: c[0] - 12 + tune.shift, ms: (to - q.t) * 1000, kind: "gem" }); free[at] = to + 0.12; drone.lane = at; drone.until = to + 0.12; drone.bar = bn; } } }
    const pressed = q.t < drone.until, can = [0, 1, 2, 3].filter((l) => !(pressed && l === drone.lane) && free[l] < q.t - 0.005), since = was ? q.t - was.t : 9, d = was ? q.step - was.step : 0;
    // The lane follows the tune: up to the right, down to the left.
    let to = lane; if (d || since < 0.21) to += (Math.sign(d) || (lane < 2 ? 1 : -1)) * (Math.abs(d) >= 5 ? 2 : 1); if (to > 3) to = r() < 0.5 ? 1 : 0; else if (to < 0) to = r() < 0.5 ? 2 : 3;
    const pick = can.sort((a, b) => Math.abs(a - to) - Math.abs(b - to) || a - b)[0] ?? to, long = q.end - q.t, hold = long > 0.62 ? long - 0.22 : 0; lane = pick; was = q;
    notes.push({ t: q.t, lane, hold, step: q.step, ms: Math.max(220, long * 1000), kind: r() < (mod === "rich" ? 0.16 : 0.045) && !hold ? "gold" : "gem" }); free[lane] = q.t + hold + (hold ? 0.14 : 0.1);
    if (!pressed && n > 0 && q.weight > 2.4 && r() < Math.min(0.32, n * 0.045) + (mod === "twin" ? 0.35 : 0)) { const c = pitchAt(q.b), at = [0, 1, 2, 3].filter((l) => l !== lane && free[l] < q.t - 0.005).sort((a, b) => Math.abs(b - lane) - Math.abs(a - lane))[Math.floor(r() * 2)]; if (c && at !== undefined) { let low = c[0] + c[1] + tune.shift; while (low < q.step - 12) low += 12; while (low >= q.step - 2) low -= 12; notes.push({ t: q.t, lane: at, hold, step: low, ms: Math.max(220, long * 1000), kind: "gem" }); free[at] = q.t + hold + 0.14; } }
  }
  notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
  // Eight diamonds in a row somewhere after the first third.
  const at = Math.floor(notes.length * (0.3 + r() * 0.35)); for (let i = at; i < Math.min(notes.length, at + 8); i++) notes[i].kind = "star";
  accompany(tune, n, back, when, end, pitchAt, bps); back.sort((a, b) => a.t - b.t);
  const beats: number[] = []; for (let b = 0; b <= all + 0.01; b++) beats.push(when(b / tune.unit));
  return { notes, back, beats, end: when(end) + 0.5, ahead: Math.max(0.85, 1.9 - n * 0.09) * (mod === "quick" ? 0.92 : 1) };
}
/** Bass, chords and drums. They grow richer with the stages. */
function accompany(tune: TuneLike, n: number, back: Back[], when: (l: number) => number, end: number, pitchAt: (l: number) => [number, number] | null, bps: number) {
  const put = (l: number, step: number, beats: number, gain: number) => back.push({ t: when(l), step: step + tune.shift, ms: (beats / bps) * 900, gain, drum: 0, own: false }), hit = (l: number, drum: number, gain: number) => back.push({ t: when(l), step: 0, ms: 0, gain, drum, own: false }), q = 1 / tune.unit, bar = tune.bar, three = tune.beat === "waltz";
  for (let b = 0; b < end - 0.01; b += bar) {
    const c = pitchAt(b); if (!c) continue;
    if (three) { put(b, c[0] - 24, 1, 0.75); for (const x of [1, 2]) { const l = b + x * (bar / 3), d = pitchAt(l) ?? c; put(l, d[0] - 12 + d[1], 0.6, 0.28); put(l, d[0] - 12 + 7, 0.6, 0.28); if (n > 1) hit(l, 2, 0.3); } if (n > 0) hit(b, 1, 0.5); continue; }
    if (tune.beat === "flow" || tune.beat === "harp") { const parts = tune.beat === "flow" ? 3 : 8, w = bar / parts; for (let x = 0; x < parts; x++) { const l = b + x * w, d = pitchAt(l) ?? c, seat = parts === 8 ? x % 4 : x; put(l, d[0] - 24 + [0, 7, 12, 12 + d[1]][seat], 0.8, seat ? 0.34 : 0.62); } if (n > 1 && parts === 8) { hit(b, 1, 0.45); hit(b + bar / 2, 1, 0.4); if (n > 3) for (let x = 1; x < 4; x += 2) hit(b + x * q, 2, 0.3); } continue; }
    const beats = Math.round(bar / q); for (let x = 0; x < beats; x++) {
      const l = b + x * q, d = pitchAt(l) ?? c, odd = x % 2 === 1;
      if (tune.beat === "march") { if (!odd) put(l, d[0] - 24 + (x % 4 === 2 ? 7 - (d[0] > 4 ? 12 : 0) : 0), 0.7, 0.72); else { put(l, d[0] - 12 + d[1], 0.4, 0.28); put(l, d[0] - 5, 0.4, 0.28); } }
      else { put(l, d[0] - 24, 0.45, 0.7); put(l + q / 2, d[0] - 12, 0.35, 0.36); if (odd) put(l, d[0] - 12 + d[1], 0.5, 0.26); }
      if (n > 0 || tune.beat === "dance") hit(l, odd ? 2 : 1, odd ? 0.36 : 0.55); if (n > 3) hit(l + q / 2, 2, 0.2);
    }
  }
}

// ---- playing ----------------------------------------------------------------------------------

const EASY = ["joy", "water", "lantern", "minuet", "canon"];
export function begin(seed: number, ids: string[]): State { const r = dice(seed), easy = EASY.filter((x) => ids.includes(x)), tune = easy[Math.floor(r() * easy.length)]; return { seed: seed | 0, n: 0, tune, mod: "plain", phase: "play", t: -LEAD, p: 0, got: [], held: [-1, -1, -1, -1], score: 0, combo: 0, best: 0, energy: 100, hits: 0, perfect: 0, missed: 0, songs: 0, full: 0, shine: 0, lean: 0, time: 0, next: [], last: [tune] }; }
/** Three songs to choose from: a gentle one, a bold one and either. */
function offers(s: State, ids: string[]) {
  const r = dice(s.seed + s.n * 31 + 5), fresh = ids.filter((x) => !s.last.includes(x)), take = () => fresh.splice(Math.floor(r() * fresh.length), 1)[0], one = <T>(l: T[]) => l[Math.floor(r() * l.length)];
  const bold = one<Mod>(["quick", "twin", "fog", "glass"]); return [{ tune: take(), mod: s.energy < 55 ? "calm" as Mod : one<Mod>(["plain", "calm", "rich"]) }, { tune: take(), mod: bold }, { tune: take(), mod: one<Mod>((["plain", "quick", "twin", "fog", "rich", "glass"] as Mod[]).filter((m) => m !== bold)) }];
}
export function choose(s: State, i: number) { const o = s.next[i]; if (s.phase !== "pick" || !o) return; s.tune = o.tune; s.mod = o.mod; s.n++; s.phase = "play"; s.t = -LEAD; s.got = []; s.held = [-1, -1, -1, -1]; s.next = []; s.last = [...s.last, o.tune].slice(-6); if (o.mod === "calm") s.energy = Math.min(100, s.energy + 30); }

const out: Event[] = [];
/** Energy a miss costs. The first seconds can hardly be lost. */
const cost = (s: State) => (s.time < 12 ? 4 : 10 + Math.min(10, s.n * 1.2)) * (s.mod === "glass" ? 2 : 1) * (s.shine > 0 ? 0 : 1);
function lose(s: State, n: number) { s.energy = Math.max(0, s.energy - n); if (s.energy <= 0 && s.phase === "play") { s.phase = "over"; out.push({ k: "over" }); } }
/** Moves on by dt. The list is used again on the next call. */
export function step(s: State, song: Song, ids: string[], dt: number): Event[] {
  out.length = 0; s.p += dt; if (s.phase !== "play") return out;
  while (s.got.length < song.notes.length) s.got.push(-1);
  const from = s.t; s.t += dt; s.time += dt; s.shine = Math.max(0, s.shine - dt);
  // Both lists are in order of time, so a search finds the place at once.
  for (let i = first(song.back, from); i < song.back.length && song.back[i].t < s.t; i++) if (song.back[i].t >= from) out.push({ k: "back", b: song.back[i] });
  for (let i = first(song.notes, s.t - 1); i < song.notes.length; i++) { const q = song.notes[i]; if (q.t - s.t > -WINDOW[2]) break; if (s.got[i] === -1 && s.t - q.t - s.lean > WINDOW[2]) { s.got[i] = 3; s.combo = 0; s.missed++; out.push({ k: "miss", i }); lose(s, cost(s)); if (s.phase !== "play") return out; } }
  for (let l = 0; l < 4; l++) { const i = s.held[l]; if (i < 0) continue; const q = song.notes[i]; if (s.t >= q.t + q.hold) { s.held[l] = -1; s.score += Math.round(5 * times(s) * PAY[s.mod] * Math.min(3, 1 + q.hold)); s.energy = Math.min(100, s.energy + 1); out.push({ k: "held", i }); } }
  if (s.t >= song.end + 0.4) {
    const full = s.got.every((g) => g !== 3), points = Math.round((full ? 300 : 100) * (1 + s.n * 0.2) * PAY[s.mod]); s.score += points; s.songs++; if (full) s.full++; s.energy = Math.min(100, s.energy + (full ? 25 : 12)); s.phase = "pick"; s.p = 0; s.next = offers(s, ids); out.push({ k: "end", full, points });
  }
  return out;
}
function first(l: { t: number }[], t: number) { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m].t < t) a = m + 1; else b = m; } return a; }
/** A tap in a lane at a moment of the song, which can lie between two steps. */
export function press(s: State, song: Song, lane: number, at: number): Event[] {
  out.length = 0; if (s.phase !== "play") return out; let best = -1, off = 9;
  for (let i = first(song.notes, at - 0.4); i < song.notes.length && song.notes[i].t < at + 0.4; i++) { const q = song.notes[i], d = at - q.t - s.lean; if (q.lane === lane && s.got[i] === -1 && Math.abs(d) <= WINDOW[2] && (best < 0 || Math.abs(d) < Math.abs(off) - 0.06)) { best = i; off = d; } }
  if (best < 0) { if (s.t > 0 && s.shine <= 0) { const near = song.notes.some((q, i) => s.got[i] === -1 && q.lane === lane && Math.abs(at - q.t) < 0.26); if (!near) lose(s, 1.5); } out.push({ k: "stray", lane }); return out; }
  const q = song.notes[best], grade = Math.abs(off) <= WINDOW[0] ? 0 : Math.abs(off) <= WINDOW[1] ? 1 : 2; s.got[best] = grade; s.combo++; s.best = Math.max(s.best, s.combo); s.hits++; if (!grade) s.perfect++;
  const points = Math.round(POINTS[grade] * (q.kind === "gold" ? 5 : q.kind === "star" ? 2 : 1) * times(s) * PAY[s.mod] * (s.shine > 0 ? 2 : 1)); s.score += points; s.energy = Math.min(100, s.energy + [1.3, 0.7, 0.2][grade]); if (q.hold) s.held[lane] = best;
  // Screens and loudspeakers are late by some amount nobody knows, so the judge slowly follows the player's own average.
  s.lean = Math.max(-0.07, Math.min(0.07, s.lean + off * (s.hits < 16 ? 0.12 : 0.04)));
  out.push({ k: "hit", i: best, grade, early: off, points });
  if (q.kind === "star" && song.notes.every((x, i) => x.kind !== "star" || (s.got[i] >= 0 && s.got[i] < 3))) { s.shine = SHINE; out.push({ k: "shine" }); }
  return out;
}
export function release(s: State, song: Song, lane: number, at: number): Event[] { out.length = 0; const i = s.held[lane]; if (i < 0 || s.phase !== "play") return out; const q = song.notes[i]; s.held[lane] = -1; if (at >= q.t + q.hold - 0.2) { s.score += Math.round(5 * times(s) * PAY[s.mod]); out.push({ k: "held", i }); } else out.push({ k: "slip", i }); return out; }
/** After a pause it goes back a little, so that hands and ears can find the beat again. */
export function rewind(s: State, by = 1.4) { if (s.phase === "play") s.t = Math.max(-LEAD, s.t - by); s.held = [-1, -1, -1, -1]; }
/** Carries on with two thirds of the energy, a little further back. Notes in the first second and a half count as played. */
export function rescue(s: State, song: Song) { s.phase = "play"; s.energy = 66; s.combo = 0; rewind(s); song.notes.forEach((q, i) => { if (q.t < s.t + 1.4 && s.got[i] === -1) s.got[i] = 2; }); s.shine = 4; }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), whole = (v: unknown) => Number.isInteger(v) && (v as number) >= 0, MODS = Object.keys(PAY);
export const ok = (s: any, ids: string[]): s is State => !!s && Number.isInteger(s.seed) && [s.n, s.score, s.combo, s.best, s.hits, s.perfect, s.missed, s.songs, s.full].every(whole) && [s.t, s.p, s.energy, s.shine, s.lean, s.time].every(num) && s.energy > 0 && s.energy <= 100 && ids.includes(s.tune) && MODS.includes(s.mod) && ["play", "pick"].includes(s.phase) && Array.isArray(s.got) && s.got.length < 2000 && s.got.every((g: any) => [-1, 0, 1, 2, 3].includes(g)) && Array.isArray(s.held) && s.held.length === 4 && s.held.every((h: any) => h === -1 || (whole(h) && h < s.got.length)) && Array.isArray(s.last) && s.last.every((x: any) => ids.includes(x)) && Array.isArray(s.next) && s.next.every((o: any) => ids.includes(o?.tune) && MODS.includes(o.mod)) && (s.phase !== "pick" || s.next.length === 3);
