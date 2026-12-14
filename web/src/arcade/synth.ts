// Arcade sounds made on the spot, so they need no files and can vary with what happened.
import { Howler } from "howler";
import { heard, settings } from "../model";

/** from and to are pitches in Hz, glided between; noise is the share of hiss, dark its filter in Hz. */
interface Voice { wave: OscillatorType; from: number; to: number; ms: number; gain: number; noise?: number; dark?: number }
const voices = {
  jump: { wave: "triangle", from: 300, to: 640, ms: 130, gain: 0.3 }, land: { wave: "sine", from: 170, to: 80, ms: 100, gain: 0.45, noise: 0.15, dark: 700 },
  hit: { wave: "square", from: 220, to: 90, ms: 90, gain: 0.14, noise: 0.4, dark: 2400 }, shoot: { wave: "triangle", from: 900, to: 300, ms: 70, gain: 0.12 },
  boom: { wave: "sine", from: 140, to: 36, ms: 420, gain: 0.6, noise: 0.8, dark: 900 }, whoosh: { wave: "sine", from: 200, to: 260, ms: 190, gain: 0.02, noise: 0.5, dark: 1500 },
  coin: { wave: "sine", from: 1180, to: 1560, ms: 110, gain: 0.22 }, power: { wave: "triangle", from: 330, to: 1320, ms: 380, gain: 0.28 },
  bounce: { wave: "sine", from: 420, to: 520, ms: 60, gain: 0.25 }, lose: { wave: "triangle", from: 380, to: 95, ms: 520, gain: 0.35 },
  pluck: { wave: "triangle", from: 660, to: 640, ms: 160, gain: 0.3 }, click: { wave: "square", from: 1800, to: 1200, ms: 22, gain: 0.08 },
  zap: { wave: "sawtooth", from: 1400, to: 220, ms: 140, gain: 0.1 }, sparkle: { wave: "sine", from: 1800, to: 2600, ms: 220, gain: 0.16 },
  pop: { wave: "sine", from: 900, to: 300, ms: 70, gain: 0.35 }, thud: { wave: "sine", from: 120, to: 55, ms: 200, gain: 0.6, noise: 0.25, dark: 400 },
  chirp: { wave: "sine", from: 700, to: 1500, ms: 90, gain: 0.22 }, rise: { wave: "triangle", from: 220, to: 880, ms: 600, gain: 0.22 },
} satisfies Record<string, Voice>;
export type ToneName = keyof typeof voices;

let hiss: AudioBuffer | null = null;
/** Each kind of game has its own sound character, and each game its own small pitch, so no two sound alike. */
export type Character = "wood" | "glass" | "felt" | "synth" | "crystal" | "plain";
let character: Character = "plain", pitchOf = 1;
const BY_SHELF: Record<string, Character> = { words: "wood", cards: "felt", casino: "felt", brain: "glass", arcade: "synth", match: "crystal", sort: "wood" };
export function setCharacter(id: string, shelf: string) {
  character = BY_SHELF[shelf] ?? "plain"; let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  pitchOf = 2 ** (((((h % 9) + 9) % 9) - 4) / 36);
}
/** How much faster recorded sounds play for this game: a little lift for words, a little weight for cards. */
export const sampleRate = () => pitchOf * ({ wood: 1.06, felt: 0.92, glass: 1.03, synth: 1, crystal: 1, plain: 1 } as Record<Character, number>)[character];
let roomOf: AudioContext | null = null, roomIn: GainNode | null = null;
/** A short soft room shared by all tones. */
function room(x: AudioContext) {
  if (roomIn && roomOf === x) return roomIn;
  roomOf = x; const len = Math.floor(x.sampleRate * 0.7), b = x.createBuffer(2, len, x.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  const c = x.createConvolver(); c.buffer = b; roomIn = x.createGain(); roomIn.gain.value = 0.16; roomIn.connect(c); c.connect(x.destination); return roomIn;
}
const last = new Map<string, number>();
function sing(v0: Voice, gain: number) {
  const v = { ...v0, from: v0.from * pitchOf, to: v0.to * pitchOf, wave: character === "felt" && v0.wave !== "sine" ? "triangle" as OscillatorType : character === "wood" && v0.wave === "square" ? "triangle" as OscillatorType : v0.wave };
  const x = Howler.ctx, loud = settings().sound * gain;
  if (!x || x.state !== "running" || loud <= 0) return;
  const t = x.currentTime, end = t + v.ms / 1000;
  // Each tone goes out dry and a little into a soft room, so it sits in a space instead of buzzing in the ear.
  const wet = room(x), tail = end + Math.min(0.12, v.ms / 2000);
  const out = (level: number) => { const g = x.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, tail); g.connect(x.destination); g.connect(wet); return g; };
  const o = x.createOscillator(); o.type = v.wave; o.frequency.setValueAtTime(v.from, t); o.frequency.exponentialRampToValueAtTime(v.to, end); o.connect(out(v.gain * loud)); o.start(t); o.stop(tail + 0.02);
  // A second voice a touch apart and an octave of sparkle above, for body.
  const o2 = x.createOscillator(); o2.type = v.wave === "square" || v.wave === "sawtooth" ? "triangle" : v.wave; o2.detune.value = 9; o2.frequency.setValueAtTime(v.from, t); o2.frequency.exponentialRampToValueAtTime(v.to, end); o2.connect(out(v.gain * loud * 0.45)); o2.start(t); o2.stop(tail + 0.02);
  // The game's character on top: a wooden knock, a glassy ring, a crystal shimmer, a soft felt, or a bright synth edge.
  if (character === "wood") { const n = x.createBufferSource(), f = x.createBiquadFilter(); if (!hiss) { hiss = x.createBuffer(1, x.sampleRate / 2, x.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } n.buffer = hiss; f.type = "bandpass"; f.frequency.value = Math.min(3000, v.from * 2.2); f.Q.value = 4; n.connect(f); f.connect(out(v.gain * loud * 0.9)); n.start(t); n.stop(t + 0.03); }
  if (character === "glass" || character === "crystal") { const o4 = x.createOscillator(); o4.type = "sine"; const k = character === "glass" ? 3.01 : 2.76; o4.frequency.setValueAtTime(v.from * k, t); o4.frequency.exponentialRampToValueAtTime(Math.max(30, v.to * k), end); o4.connect(out(v.gain * loud * 0.18)); o4.start(t); o4.stop(Math.min(end, t + 0.12)); }
  if (character === "synth") { const o5 = x.createOscillator(); o5.type = "sawtooth"; o5.detune.value = -12; o5.frequency.setValueAtTime(v.from, t); o5.frequency.exponentialRampToValueAtTime(v.to, end); o5.connect(out(v.gain * loud * 0.12)); o5.start(t); o5.stop(end); }
  if (v.from > 300 && character !== "felt") { const o3 = x.createOscillator(); o3.type = "sine"; o3.frequency.setValueAtTime(v.from * 2, t); o3.frequency.exponentialRampToValueAtTime(v.to * 2, end); o3.connect(out(v.gain * loud * 0.12)); o3.start(t); o3.stop(end); }
  if (v.noise) {
    if (!hiss) { hiss = x.createBuffer(1, x.sampleRate / 2, x.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = x.createBufferSource(), f = x.createBiquadFilter(); n.buffer = hiss; f.type = "lowpass"; f.frequency.value = v.dark ?? 2000; n.connect(f); f.connect(out(v.noise * 0.5 * loud)); n.start(t); n.stop(end);
  }
}
/** pitch 1 is as made; 2 is an octave up. The same sound is never stacked closer than 35 ms. */
export function tone(name: ToneName, pitch = 1, gain = 1) {
  if (settings().sound <= 0) return;
  const now = performance.now(); if (now - (last.get(name) ?? -99) < 35) return; last.set(name, now);
  heard.push(name); if (heard.length > 400) heard.shift();
  const v = voices[name]; sing({ ...v, from: v.from * pitch, to: v.to * pitch }, gain);
}
/** One musical note, in half steps from middle C. */
export function note(step: number, ms = 300, gain = 1) { if (settings().sound <= 0) return; heard.push("note"); if (heard.length > 400) heard.shift(); const f = 261.63 * 2 ** (step / 12); sing({ wave: "triangle", from: f, to: f, ms, gain: 0.35 }, gain); }
