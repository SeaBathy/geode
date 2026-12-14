// Background music made on the spot: a small sequencer with synthesised instruments playing sixteen original songs.
// Each song is chords, a bass line, drums and a melody grown from a seeded motif, in A and B sections, so it varies
// but is the same song every time. No audio files. Follows the Music slider and stops when the app is hidden.
import { Howler } from "howler";
import { settings } from "../model";

type Inst = "pad" | "keys" | "pluck" | "bell" | "marimba" | "harp" | "lead" | "strings" | "glass";
type Bass = "root" | "pulse" | "walk" | "octave" | "sub" | "none";
type Drums = "none" | "soft" | "four" | "break" | "brush" | "chip" | "march";
type Chords = "pad" | "stab" | "arp" | "keys" | "strum" | "none";
interface Song {
  bpm: number; swing: number; root: number; scale: number[];
  /** Chords as scale degrees (1-7), one a bar, eight bars each. */
  A: number[]; B: number[];
  chords: Chords; chordInst: Inst; bass: Bass; drums: Drums; lead: Inst; busy: number; octave: number; gain: number; seed: number;
}
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], MIXO = [0, 2, 4, 5, 7, 9, 10];
export const SONGS: Record<string, Song> = {
  home: { bpm: 84, swing: 0.08, root: 60, scale: MAJOR, A: [1, 5, 6, 4, 1, 5, 4, 5], B: [6, 4, 1, 5, 6, 4, 2, 5], chords: "pad", chordInst: "pad", bass: "root", drums: "soft", lead: "bell", busy: 0.45, octave: 12, gain: 1, seed: 11 },
  neon: { bpm: 124, swing: 0, root: 57, scale: MINOR, A: [1, 6, 3, 7, 1, 6, 3, 7], B: [4, 5, 1, 1, 4, 5, 6, 7], chords: "arp", chordInst: "pluck", bass: "pulse", drums: "four", lead: "lead", busy: 0.6, octave: 12, gain: 0.85, seed: 23 },
  space: { bpm: 96, swing: 0, root: 62, scale: DORIAN, A: [1, 7, 4, 1, 1, 7, 4, 5], B: [6, 7, 1, 1, 4, 5, 1, 1], chords: "arp", chordInst: "glass", bass: "sub", drums: "soft", lead: "bell", busy: 0.35, octave: 12, gain: 0.9, seed: 37 },
  sport: { bpm: 112, swing: 0.12, root: 55, scale: MIXO, A: [1, 4, 1, 7, 1, 4, 5, 4], B: [4, 4, 1, 1, 5, 4, 1, 5], chords: "stab", chordInst: "keys", bass: "octave", drums: "break", lead: "marimba", busy: 0.55, octave: 12, gain: 0.9, seed: 41 },
  race: { bpm: 140, swing: 0, root: 52, scale: MINOR, A: [1, 1, 6, 7, 1, 1, 4, 5], B: [6, 7, 1, 1, 6, 7, 5, 5], chords: "arp", chordInst: "lead", bass: "pulse", drums: "four", lead: "lead", busy: 0.65, octave: 12, gain: 0.8, seed: 53 },
  garden: { bpm: 104, swing: 0.1, root: 60, scale: MAJOR, A: [1, 4, 5, 1, 6, 4, 5, 1], B: [4, 5, 3, 6, 2, 5, 1, 1], chords: "stab", chordInst: "marimba", bass: "root", drums: "soft", lead: "marimba", busy: 0.55, octave: 12, gain: 1, seed: 61 },
  mine: { bpm: 96, swing: 0.15, root: 58, scale: MAJOR, A: [1, 6, 2, 5, 1, 6, 2, 5], B: [4, 4, 1, 6, 2, 2, 5, 5], chords: "stab", chordInst: "harp", bass: "walk", drums: "brush", lead: "pluck", busy: 0.5, octave: 12, gain: 1, seed: 71 },
  clockwork: { bpm: 100, swing: 0, root: 62, scale: MINOR, A: [1, 4, 5, 1, 1, 4, 7, 5], B: [6, 3, 4, 5, 6, 3, 4, 5], chords: "arp", chordInst: "harp", bass: "pulse", drums: "chip", lead: "pluck", busy: 0.5, octave: 12, gain: 0.95, seed: 79 },
  study: { bpm: 76, swing: 0.18, root: 57, scale: DORIAN, A: [1, 4, 1, 4, 6, 5, 1, 5], B: [4, 3, 6, 2, 4, 3, 2, 5], chords: "keys", chordInst: "keys", bass: "root", drums: "soft", lead: "keys", busy: 0.3, octave: 12, gain: 1, seed: 83 },
  library: { bpm: 88, swing: 0, root: 57, scale: MINOR, A: [1, 4, 7, 3, 6, 2, 5, 1], B: [6, 4, 5, 1, 6, 4, 5, 5], chords: "arp", chordInst: "harp", bass: "root", drums: "none", lead: "strings", busy: 0.4, octave: 12, gain: 1, seed: 97 },
  lounge: { bpm: 92, swing: 0.22, root: 53, scale: DORIAN, A: [2, 5, 1, 6, 2, 5, 1, 1], B: [4, 7, 3, 6, 2, 5, 1, 5], chords: "keys", chordInst: "keys", bass: "walk", drums: "brush", lead: "keys", busy: 0.4, octave: 12, gain: 1, seed: 101 },
  // Late-night casino jazz: a slow swung minor groove with walking bass and brushes.
  casino: { bpm: 84, swing: 0.28, root: 50, scale: DORIAN, A: [1, 4, 1, 5, 1, 4, 2, 5], B: [6, 2, 5, 1, 4, 7, 3, 6], chords: "keys", chordInst: "keys", bass: "walk", drums: "brush", lead: "keys", busy: 0.35, octave: 12, gain: 1, seed: 131 },
  // Bubble Bastion: a bright march with a bouncing bass, for building and popping.
  bastion: { bpm: 116, swing: 0.04, root: 60, scale: MAJOR, A: [1, 4, 5, 1, 6, 4, 5, 5], B: [4, 5, 3, 6, 2, 5, 1, 1], chords: "stab", chordInst: "pluck", bass: "octave", drums: "march", lead: "marimba", busy: 0.6, octave: 12, gain: 0.9, seed: 151 },
  kites: { bpm: 98, swing: 0.1, root: 62, scale: MAJOR, A: [1, 5, 6, 4, 1, 5, 4, 1], B: [4, 1, 5, 6, 4, 1, 5, 5], chords: "strum", chordInst: "harp", bass: "root", drums: "soft", lead: "pluck", busy: 0.5, octave: 12, gain: 1, seed: 107 },
  party: { bpm: 120, swing: 0.05, root: 60, scale: MIXO, A: [1, 7, 4, 1, 1, 7, 4, 5], B: [4, 5, 6, 4, 4, 5, 1, 1], chords: "stab", chordInst: "pluck", bass: "octave", drums: "four", lead: "marimba", busy: 0.6, octave: 12, gain: 0.9, seed: 113 },
  tide: { bpm: 68, swing: 0, root: 59, scale: MAJOR, A: [1, 4, 6, 5, 1, 4, 2, 5], B: [6, 4, 1, 5, 6, 4, 5, 5], chords: "pad", chordInst: "pad", bass: "sub", drums: "none", lead: "glass", busy: 0.25, octave: 12, gain: 1, seed: 127 },
  royal: { bpm: 100, swing: 0, root: 62, scale: MAJOR, A: [1, 5, 6, 3, 4, 1, 4, 5], B: [1, 4, 5, 1, 6, 2, 5, 1], chords: "arp", chordInst: "harp", bass: "walk", drums: "march", lead: "strings", busy: 0.5, octave: 12, gain: 1, seed: 131 },
  market: { bpm: 108, swing: 0.12, root: 65, scale: MAJOR, A: [1, 4, 1, 5, 1, 4, 5, 1], B: [4, 4, 1, 1, 2, 5, 1, 1], chords: "strum", chordInst: "pluck", bass: "octave", drums: "soft", lead: "marimba", busy: 0.55, octave: 12, gain: 1, seed: 137 },
};
/** Which song each game plays; games not listed take their shelf's. */
const BY_GAME: Record<string, string> = { bastion: "bastion",
  manor: "royal", heap: "market", gems: "garden", bubbles: "garden", drop: "garden", blocks: "garden", trio: "market", merge: "mine", mine: "mine", hole: "mine", marbles: "garden", bounce: "garden", pixels: "garden",
  lander: "space", wing: "space", starhook: "space", firefly: "space", moth: "space", shield: "space", starfall: "space", swarm: "space", carillon: "space", echo: "space",
  bowl: "sport", darts: "sport", golf: "sport", hoops: "sport", puck: "sport", archery: "sport", volley: "party", pinball: "neon",
  rally: "race", cart: "race", ridge: "race", crossing: "race", drift: "race", trails: "race", serpent: "neon",
  chess: "library", checkers: "library", reversi: "library", mill: "library", mancala: "library", four: "library", five: "library", nine: "library", dots: "library", crowns: "library",
  sudoku: "tide", picture: "tide", untangle: "tide", flip: "tide", sums: "tide", binary: "tide", skyline: "tide", isles: "tide", glide: "tide",
  gulp: "party", clash: "party", snap: "party", crew: "party", duel: "party", crater: "party", sketch: "party", guessit: "party", outsider: "party", liars: "lounge", ladders: "market", race: "market",
};
const BY_SHELF: Record<string, string> = { arcade: "neon", match: "garden", sort: "clockwork", brain: "study", words: "kites", cards: "lounge", casino: "casino" };
export const songFor = (id: string, shelf: string) => BY_GAME[id] ?? BY_SHELF[shelf] ?? "home";

// ---- instruments ----------------------------------------------------------------------------

let out: GainNode | null = null, room: GainNode | null = null, ctxOf: AudioContext | null = null, noiseBuf: AudioBuffer | null = null;
function bus(x: AudioContext) {
  if (out && ctxOf === x) return out;
  ctxOf = x; const comp = x.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.connect(x.destination);
  out = x.createGain(); out.gain.value = 0; out.connect(comp);
  const len = Math.floor(x.sampleRate * 2.2), b = x.createBuffer(2, len, x.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  const conv = x.createConvolver(); conv.buffer = b; room = x.createGain(); room.gain.value = 0.3; room.connect(conv); conv.connect(out);
  noiseBuf = x.createBuffer(1, x.sampleRate, x.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return out;
}
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** A note's volume shape, sent dry and to the room. */
function env(x: AudioContext, t: number, a: number, d: number, peak: number, wet = 0.3, sustain = 0, hold = 0) {
  const g = x.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  if (sustain > 0) { g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * sustain), t + a + 0.1); g.gain.setValueAtTime(Math.max(0.0002, peak * sustain), t + a + hold); }
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d); g.connect(out!); if (wet) { const w = x.createGain(); w.gain.value = wet; g.connect(w); w.connect(room!); } return g;
}
function osc(x: AudioContext, type: OscillatorType, f: number, t: number, end: number, to: AudioNode, detune = 0) { const o = x.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.connect(to); o.start(t); o.stop(end); return o; }
function play(inst: Inst, x: AudioContext, midi: number, t: number, len: number, vel: number) {
  const f = hz(midi);
  switch (inst) {
    case "pad": { const lp = x.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400; const g = env(x, t, 0.5, 1.2, 0.05 * vel, 0.5, 0.8, len); lp.connect(g); for (const d of [-8, 0, 7]) osc(x, "sawtooth", f, t, t + len + 2, lp, d); break; }
    case "strings": { const lp = x.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2200; const g = env(x, t, 0.12, 0.6, 0.06 * vel, 0.45, 0.7, len * 0.8); lp.connect(g); const v = osc(x, "sawtooth", f, t, t + len + 1, lp); osc(x, "sawtooth", f, t, t + len + 1, lp, 6); const lfo = x.createOscillator(), lg = x.createGain(); lfo.frequency.value = 5; lg.gain.value = 4; lfo.connect(lg); lg.connect(v.detune); lfo.start(t); lfo.stop(t + len + 1); break; }
    case "keys": { const g = env(x, t, 0.005, 1.4, 0.13 * vel, 0.35); const m = x.createOscillator(), mg = x.createGain(); m.frequency.value = f; mg.gain.setValueAtTime(f * 1.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.5); m.connect(mg); const c = osc(x, "sine", f, t, t + 1.6, g); mg.connect(c.frequency); m.start(t); m.stop(t + 1.6); osc(x, "triangle", f * 2, t, t + 0.4, env(x, t, 0.003, 0.3, 0.02 * vel, 0.2)); break; }
    case "pluck": { const lp = x.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(4000, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.3); lp.connect(env(x, t, 0.003, 0.45, 0.12 * vel, 0.3)); osc(x, "triangle", f, t, t + 0.6, lp); osc(x, "square", f, t, t + 0.6, lp).detune.value = 4; break; }
    case "harp": { const lp = x.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.6); lp.connect(env(x, t, 0.002, 0.9, 0.08 * vel, 0.4)); osc(x, "sawtooth", f, t, t + 1, lp); osc(x, "triangle", f * 2, t, t + 0.3, env(x, t, 0.002, 0.2, 0.03 * vel, 0.2)); break; }
    case "bell": { const g = env(x, t, 0.002, 1.8, 0.09 * vel, 0.5), m = x.createOscillator(), mg = x.createGain(); m.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 1.5, t); mg.gain.exponentialRampToValueAtTime(f * 0.02, t + 1.2); m.connect(mg); const c = osc(x, "sine", f, t, t + 2, g); mg.connect(c.frequency); m.start(t); m.stop(t + 2); break; }
    case "glass": { const g = env(x, t, 0.01, 2.2, 0.07 * vel, 0.6); osc(x, "sine", f, t, t + 2.4, g); osc(x, "sine", f * 2.01, t, t + 1.2, env(x, t, 0.005, 1, 0.025 * vel, 0.6)); break; }
    case "marimba": { osc(x, "sine", f, t, t + 0.7, env(x, t, 0.002, 0.55, 0.16 * vel, 0.25)); osc(x, "sine", f * 4, t, t + 0.15, env(x, t, 0.001, 0.08, 0.05 * vel, 0.1)); break; }
    case "lead": { const lp = x.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600; lp.connect(env(x, t, 0.01, 0.25, 0.05 * vel, 0.3, 0.7, len * 0.7)); const v = osc(x, "square", f, t, t + len + 0.4, lp); const lfo = x.createOscillator(), lg = x.createGain(); lfo.frequency.value = 6; lg.gain.value = 8; lfo.connect(lg); lg.connect(v.detune); lfo.start(t + 0.12); lfo.stop(t + len + 0.4); break; }
  }
}
function bassNote(x: AudioContext, midi: number, t: number, len: number, vel: number) {
  const lp = x.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 520; lp.connect(env(x, t, 0.006, 0.25, 0.22 * vel, 0.05, 0.6, len * 0.8));
  osc(x, "sine", hz(midi), t, t + len + 0.4, lp); osc(x, "triangle", hz(midi + 12), t, t + len + 0.4, lp).detune.value = 3;
}
function noise(x: AudioContext, t: number, kind: BiquadFilterType, f: number, d: number, peak: number, q = 1) { const n = x.createBufferSource(), fl = x.createBiquadFilter(); n.buffer = noiseBuf; fl.type = kind; fl.frequency.value = f; fl.Q.value = q; n.connect(fl); fl.connect(env(x, t, 0.002, d, peak, 0.15)); n.start(t, Math.random() * 0.5); n.stop(t + d + 0.05); }
function drum(x: AudioContext, kind: "kick" | "snare" | "hat" | "clap" | "brush" | "shaker" | "tick", t: number, vel: number) {
  if (kind === "kick") { const o = x.createOscillator(), g = env(x, t, 0.002, 0.32, 0.5 * vel, 0); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25); o.connect(g); o.start(t); o.stop(t + 0.4); }
  else if (kind === "snare") { noise(x, t, "bandpass", 1900, 0.16, 0.22 * vel, 0.8); osc(x, "triangle", 190, t, t + 0.12, env(x, t, 0.002, 0.08, 0.12 * vel, 0)); }
  else if (kind === "hat") noise(x, t, "highpass", 8000, 0.04, 0.07 * vel);
  else if (kind === "clap") for (let k = 0; k < 3; k++) noise(x, t + k * 0.011, "bandpass", 1500, 0.09, 0.14 * vel, 1.2);
  else if (kind === "brush") noise(x, t, "lowpass", 3500, 0.12, 0.06 * vel);
  else if (kind === "shaker") noise(x, t, "highpass", 6000, 0.06, 0.045 * vel);
  else noise(x, t, "bandpass", 3200, 0.02, 0.08 * vel, 6);
}

// ---- the song player ------------------------------------------------------------------------

/** Scale degree (1-7, can go past) to a MIDI note in the song's key. */
const deg = (s: Song, d: number, oct = 0) => { const i = d - 1, o = Math.floor(i / 7); return s.root + s.scale[((i % 7) + 7) % 7] + 12 * (o + oct); };
const triad = (s: Song, d: number) => [deg(s, d), deg(s, d + 2), deg(s, d + 4)];
function rng(seed: number) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A two-bar motif: which sixteenths sound, and how far each note moves. Grown from the song's seed. */
function motif(seed: number, busy: number) {
  const r = rng(seed), hits: number[] = [], steps: number[] = [];
  for (let i = 0; i < 32; i++) { const strong = i % 8 === 0 ? 0.85 : i % 4 === 0 ? 0.6 : i % 2 === 0 ? 0.32 : 0.1; if (r() < strong * (0.5 + busy)) { hits.push(i); steps.push(Math.round((r() - 0.5) * 4)); } }
  if (!hits.includes(0)) { hits.unshift(0); steps.unshift(0); }
  return { hits, steps };
}
/** The melody of one eight-bar section: the motif, the motif moved, the motif again, then a closing phrase. */
function melody(s: Song, chords: number[], seed: number): [step: number, midi: number, len: number][] {
  const m = motif(seed, s.busy), m2 = motif(seed + 7, s.busy * 0.8), out: [number, number, number][] = [];
  for (let phrase = 0; phrase < 4; phrase++) {
    const use = phrase === 3 ? m2 : m, shift = phrase === 1 ? 1 : 0; let d = 5 + shift;
    use.hits.forEach((h, k) => {
      const bar = phrase * 2 + Math.floor(h / 16), chord = chords[bar]; d += use.steps[k];
      // Strong beats land on a note of the chord.
      if (h % 8 === 0) { const tones = [chord, chord + 2, chord + 4, chord + 7]; d = tones.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a)); }
      d = Math.max(chord - 2, Math.min(chord + 9, d));
      const next = use.hits[k + 1] ?? 32, len = Math.min(8, next - h);
      if (phrase === 3 && k === use.hits.length - 1) d = chords[7] === 5 ? 5 : 1;
      out.push([phrase * 32 + h, deg(s, d, 1), len]);
    });
  }
  return out;
}

interface Playing { id: string; s: Song; step: number; next: number; melA: ReturnType<typeof melody>; melB: ReturnType<typeof melody> }
let now: Playing | null = null, timer = 0, want = "";
const FORM = ["A", "A", "B", "A"] as const;

function tick() {
  const x = Howler.ctx as AudioContext | undefined; if (!x || x.state !== "running" || !now) return;
  bus(x); const level = settings().music * 0.55 * now.s.gain, hidden = document.hidden;
  out!.gain.setTargetAtTime(hidden ? 0 : level, x.currentTime, 0.3);
  if (level <= 0 || hidden) { now.next = x.currentTime + 0.1; return; }
  const s = now.s, sixteenth = 60 / s.bpm / 4;
  if (now.next < x.currentTime) now.next = x.currentTime + 0.05;
  while (now.next < x.currentTime + 0.2) { schedule(x, now, now.next); now.step++; now.next += sixteenth * (now.step % 2 ? 1 + s.swing : 1 - s.swing); }
}
function schedule(x: AudioContext, p: Playing, t: number) {
  const s = p.s, total = 4 * 8 * 16, i = p.step % total, part = FORM[Math.floor(i / 128)], inSec = i % 128, bar = Math.floor(inSec / 16), beat = inSec % 16;
  const chords = part === "A" ? s.A : s.B, c = chords[bar], first = p.step < 64, sixteenth = 60 / s.bpm / 4;
  // Chords.
  const tri = triad(s, c);
  if (s.chords === "pad" && beat === 0) for (const n of tri) play(s.chordInst, x, n, t, sixteenth * 15, 0.8);
  if (s.chords === "keys" && (beat === 0 || beat === 6 || (beat === 10 && bar % 2))) for (const n of tri) play(s.chordInst, x, n, t, sixteenth * 4, beat ? 0.55 : 0.75);
  if (s.chords === "stab" && (beat === 4 || beat === 12 || (beat === 14 && bar % 2 === 1))) for (const n of tri) play(s.chordInst, x, n + 12, t, sixteenth * 2, 0.5);
  if (s.chords === "strum" && (beat % 4 === 0 || beat === 6 || beat === 14)) tri.forEach((n, k) => play(s.chordInst, x, n + 12, t + k * 0.018, sixteenth * 3, beat % 8 === 0 ? 0.6 : 0.4));
  if (s.chords === "arp" && beat % 2 === 0) { const pat = [0, 1, 2, 1, 0, 2, 1, 2][(beat / 2) % 8], up = beat >= 8 ? 12 : 0; play(s.chordInst, x, tri[pat] + 12 + up, t, sixteenth * 2, 0.45); }
  if (first && part === "A") return; // the first bars: chords alone, the song comes in after
  // Bass.
  const root = deg(s, c, -2);
  if (s.bass === "root" && (beat === 0 || beat === 10)) bassNote(x, root, t, sixteenth * (beat ? 5 : 9), 1);
  if (s.bass === "pulse" && beat % 2 === 0) bassNote(x, root + (beat % 8 === 6 ? 12 : 0), t, sixteenth * 1.6, 0.8);
  if (s.bass === "octave" && beat % 4 === 0) bassNote(x, root + (beat % 8 === 4 ? 12 : 0), t, sixteenth * 3, 0.9);
  if (s.bass === "sub" && beat === 0) bassNote(x, root, t, sixteenth * 15, 0.8);
  if (s.bass === "walk" && beat % 4 === 0) { const steps = [0, 2, 4, 5], n = deg(s, c + steps[beat / 4], -2); bassNote(x, beat === 12 ? n + 1 : n, t, sixteenth * 3.5, 0.9); }
  // Drums.
  const d = s.drums, fill = bar === 7 && beat >= 12;
  if (d === "four") { if (beat % 4 === 0) drum(x, "kick", t, 1); if (beat === 4 || beat === 12) drum(x, "clap", t, 0.9); if (beat % 2 === 0) drum(x, "hat", t, beat % 4 === 2 ? 1 : 0.6); if (fill) drum(x, "snare", t, 0.6); }
  if (d === "break") { if (beat === 0 || beat === 10) drum(x, "kick", t, 1); if (beat === 4 || beat === 12) drum(x, "snare", t, 0.9); if (beat % 2 === 0) drum(x, "hat", t, 0.7); if (fill && beat % 2) drum(x, "snare", t, 0.5); }
  if (d === "soft") { if (beat === 0 || (beat === 8 && bar % 2)) drum(x, "kick", t, 0.6); if (beat === 8) drum(x, "shaker", t, 0.8); if (beat % 4 === 2) drum(x, "shaker", t, 0.6); }
  if (d === "brush") { if (beat % 4 === 0) drum(x, "brush", t, beat % 8 ? 1 : 0.7); if (beat === 0) drum(x, "kick", t, 0.4); if (beat % 8 === 6) drum(x, "tick", t, 0.6); }
  if (d === "chip") { if (beat % 4 === 0) drum(x, "tick", t, 1); if (beat === 8) drum(x, "snare", t, 0.4); }
  if (d === "march") { if (beat === 0 || beat === 8) drum(x, "kick", t, 0.5); if (beat === 4 || beat === 12 || (beat === 14 && bar % 2)) drum(x, "snare", t, 0.4); }
  // Melody: in A sections and B sections, resting now and then so it doesn't tire.
  const mel = part === "A" ? p.melA : p.melB, here = inSec;
  if (Math.floor(p.step / 512) % 2 === 1 && part === "A" && bar < 4) return;
  for (const [st, n, len] of mel) if (st === here) play(s.lead, x, n, t, len * sixteenth, 0.9);
}

/** Plays a song by name; the same song keeps playing. Fades between songs. */
export function playSong(id: string) {
  want = id; const s = SONGS[id]; if (!s) return stopSong();
  if (now?.id === id) return;
  const x = Howler.ctx as AudioContext | undefined;
  const start = () => { now = { id, s, step: 0, next: 0, melA: melody(s, s.A, s.seed), melB: melody(s, s.B, s.seed + 1000) }; };
  if (now && x && out) { out.gain.setTargetAtTime(0, x.currentTime, 0.15); window.setTimeout(() => { if (want === id) start(); }, 450); }
  else start();
  if (!timer) timer = window.setInterval(tick, 40);
}
export function stopSong() { want = ""; now = null; const x = Howler.ctx as AudioContext | undefined; if (x && out) out.gain.setTargetAtTime(0, x.currentTime, 0.2); }
export const songNow = () => now?.id ?? "";
