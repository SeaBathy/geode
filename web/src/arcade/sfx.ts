// Richer sounds made on the spot for games that want more than the plain arcade tones: layered tones, bells,
// filtered noise and a little room echo. They follow the Sounds slider and stay silent when it is off.
import { Howler } from "howler";
import { heard, settings } from "../model";

type Ctx = AudioContext;
let room: ConvolverNode | null = null, wet: GainNode | null = null, noiseBuf: AudioBuffer | null = null, ctxOf: Ctx | null = null;
const last = new Map<string, number>();

function ctx(): Ctx | null { const x = Howler.ctx; return x && x.state === "running" ? x : null; }
/** A short soft room: a made-up echo tail that rounds sounds off. */
function reverb(x: Ctx) {
  if (room && ctxOf === x) return wet!;
  ctxOf = x; const len = Math.floor(x.sampleRate * 1.1), b = x.createBuffer(2, len, x.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
  room = x.createConvolver(); room.buffer = b; wet = x.createGain(); wet.gain.value = 0.22; room.connect(wet); wet.connect(x.destination);
  return wet;
}
function noise(x: Ctx) { if (!noiseBuf || ctxOf !== x) { noiseBuf = x.createBuffer(1, x.sampleRate, x.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; }

interface Out { node: GainNode; t: number; x: Ctx; loud: number }
/** Opens a sound: a gain that goes to the speakers and a little to the room. */
function open(name: string, gain: number, spacing = 30): Out | null {
  const loud = settings().sound * gain; if (loud <= 0) return null;
  const now = performance.now(); if (now - (last.get(name) ?? -99) < spacing) return null; last.set(name, now);
  heard.push(name); if (heard.length > 400) heard.shift();
  const x = ctx(); if (!x) return null;
  reverb(x); const node = x.createGain(); node.gain.value = 1; node.connect(x.destination); node.connect(room!);
  return { node, t: x.currentTime + 0.005, x, loud };
}
/** An envelope: quick rise, then a fall over `len` seconds. */
function env(o: Out, level: number, at: number, len: number, attack = 0.004) {
  const g = o.x.createGain(), t = o.t + at; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level * o.loud), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + len); g.connect(o.node); return g;
}
/** A plain tone gliding from f0 to f1. */
function osc(o: Out, wave: OscillatorType, f0: number, f1: number, level: number, at: number, len: number, attack?: number) {
  const n = o.x.createOscillator(), t = o.t + at; n.type = wave; n.frequency.setValueAtTime(f0, t); n.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); n.connect(env(o, level, at, len, attack)); n.start(t); n.stop(t + len + 0.05);
}
/** A bell: a carrier with a bright metallic partner that fades faster. ratio 3.5 rings like metal, 2 like glass. */
function bell(o: Out, f: number, level: number, at: number, len: number, ratio = 2.76) {
  const t = o.t + at, car = o.x.createOscillator(), mod = o.x.createOscillator(), depth = o.x.createGain();
  car.frequency.value = f; mod.frequency.value = f * ratio; depth.gain.setValueAtTime(f * 2.2, t); depth.gain.exponentialRampToValueAtTime(f * 0.05, t + len * 0.6);
  mod.connect(depth); depth.connect(car.frequency); car.connect(env(o, level, at, len, 0.002)); car.start(t); mod.start(t); car.stop(t + len + 0.05); mod.stop(t + len + 0.05);
}
/** Filtered hiss: kind lowpass, highpass or bandpass, its filter gliding from c0 to c1 Hz. */
function hiss(o: Out, kind: BiquadFilterType, c0: number, c1: number, level: number, at: number, len: number, q = 1, attack = 0.004) {
  const t = o.t + at, n = o.x.createBufferSource(), f = o.x.createBiquadFilter(); n.buffer = noise(o.x); n.loop = true; f.type = kind; f.Q.value = q;
  f.frequency.setValueAtTime(c0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, c1), t + len); n.connect(f); f.connect(env(o, level, at, len, attack)); n.start(t, Math.random() * 0.5); n.stop(t + len + attack + 0.05);
}
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
const hz = (semi: number, base = 523.25) => base * 2 ** (semi / 12);

/** Every sound by name. `n` is a step such as the length of a chain, `v` a variation such as which thing. */
export const sfx = {
  /** Two gems trade places. */
  swap() { const o = open("swap", 0.7); if (!o) return; hiss(o, "bandpass", 900, 2600, 0.25, 0, 0.09, 1.2); osc(o, "sine", 520, 780, 0.12, 0, 0.08); },
  /** A swap that makes nothing. */
  nope() { const o = open("nope", 0.7); if (!o) return; osc(o, "triangle", 220, 180, 0.3, 0, 0.08); osc(o, "triangle", 200, 160, 0.28, 0.1, 0.1); },
  /** Gems burst: glassy, climbing with the chain. */
  burst(n = 0) { const o = open("burst", 0.8, 25); if (!o) return; const s = PENTA[Math.min(PENTA.length - 1, n)]; bell(o, hz(s), 0.32, 0, 0.35, 2); bell(o, hz(s + 12), 0.12, 0.01, 0.25, 2); hiss(o, "highpass", 6000, 9000, 0.08, 0, 0.06); },
  /** A special piece appears. */
  made() { const o = open("made", 0.8); if (!o) return; [0, 4, 7, 12].forEach((s, k) => bell(o, hz(s + 7), 0.18, k * 0.045, 0.4, 2)); hiss(o, "bandpass", 2000, 6000, 0.1, 0, 0.25, 0.8); },
  /** A rocket goes off: ignition, a rising whistle and a hissing trail. */
  rocket() { const o = open("rocket", 0.8, 60); if (!o) return; hiss(o, "lowpass", 600, 200, 0.5, 0, 0.12); osc(o, "sawtooth", 300, 1400, 0.05, 0.01, 0.28); hiss(o, "bandpass", 900, 4200, 0.35, 0.02, 0.45, 2.5, 0.03); },
  /** A bomb: a deep thump, a crack and falling bits. */
  bomb() { const o = open("bomb", 0.9, 80); if (!o) return; osc(o, "sine", 120, 32, 0.9, 0, 0.6); hiss(o, "lowpass", 2400, 120, 0.8, 0, 0.7); hiss(o, "highpass", 3000, 1500, 0.25, 0.04, 0.15); for (let k = 0; k < 5; k++) hiss(o, "bandpass", 2500 + k * 400, 1800, 0.08, 0.15 + k * 0.06, 0.04, 6); },
  /** A pinwheel spins up and flies off. */
  pinwheel() { const o = open("pinwheel", 0.8, 60); if (!o) return; for (let k = 0; k < 7; k++) hiss(o, "bandpass", 1400 + k * 180, 1600 + k * 200, 0.18, k * 0.04, 0.035, 4); hiss(o, "bandpass", 600, 2400, 0.25, 0.25, 0.3, 1.5, 0.05); },
  /** A rainbow orb: a sweep of bells and a shimmer. */
  orb() { const o = open("orb", 0.9, 80); if (!o) return; for (let k = 0; k < 10; k++) bell(o, hz(PENTA[k], 392), 0.14, k * 0.04, 0.6, 2.01); hiss(o, "highpass", 5000, 10000, 0.12, 0, 0.8, 0.7, 0.2); osc(o, "sine", 110, 55, 0.35, 0, 0.7); },
  /** Two specials swapped together: everything at once. */
  combo() { const o = open("combo", 1, 100); if (!o) return; osc(o, "sine", 90, 28, 0.9, 0, 0.9); hiss(o, "lowpass", 4000, 100, 0.7, 0, 1); [0, 7, 12, 19].forEach((s, k) => bell(o, hz(s, 392), 0.16, 0.05 + k * 0.05, 0.7)); },
  /** A crate takes a hit, or breaks. */
  crate(broken = false) { const o = open("crate", 0.8, 40); if (!o) return; hiss(o, "bandpass", 1100, 700, 0.5, 0, 0.07, 5); osc(o, "triangle", 200, 120, 0.4, 0, 0.09); if (broken) for (let k = 0; k < 6; k++) hiss(o, "bandpass", 1800 + k * 300, 1200, 0.18, 0.04 + k * 0.03, 0.05, 7); },
  /** A chain snaps. */
  chain() { const o = open("chain", 0.8, 40); if (!o) return; bell(o, 1320, 0.25, 0, 0.3, 3.51); bell(o, 1870, 0.18, 0.03, 0.25, 3.51); hiss(o, "highpass", 4000, 3000, 0.15, 0, 0.05); },
  /** Grass spreads. */
  grass() { const o = open("grass", 0.6, 70); if (!o) return; hiss(o, "highpass", 3000, 6000, 0.18, 0, 0.18, 0.7, 0.03); bell(o, hz(19), 0.06, 0.02, 0.2, 2); },
  /** A rug is lifted. */
  rug() { const o = open("rug", 0.6, 60); if (!o) return; hiss(o, "lowpass", 1800, 500, 0.3, 0, 0.16, 0.8, 0.02); },
  /** Gems land after falling. */
  land() { const o = open("land", 0.35, 90); if (!o) return; osc(o, "sine", 260, 180, 0.25, 0, 0.05); hiss(o, "bandpass", 1600, 1200, 0.08, 0, 0.03, 3); },
  /** The hammer comes down. */
  hammer() { const o = open("hammer", 0.9); if (!o) return; osc(o, "square", 180, 60, 0.25, 0, 0.12); hiss(o, "bandpass", 2600, 900, 0.5, 0, 0.14, 2); bell(o, 880, 0.15, 0.01, 0.3, 3.51); },
  /** Something magical: a booster or a restored piece. */
  magic(n = 0) { const o = open("magic", 0.8); if (!o) return; [0, 4, 7, 11, 14].forEach((s, k) => bell(o, hz(s + n, 440), 0.13, k * 0.06, 0.7, 2)); hiss(o, "highpass", 6000, 10000, 0.08, 0, 0.6, 0.7, 0.1); },
  /** A level begins. */
  start() { const o = open("start", 0.8); if (!o) return; [0, 7, 12].forEach((s, k) => bell(o, hz(s, 392), 0.2, k * 0.09, 0.5, 2)); },
  /** A level won: a bright fanfare. */
  win() {
    const o = open("win", 1); if (!o) return;
    const tune: [number, number, number][] = [[0, 0, 0.16], [4, 0.12, 0.16], [7, 0.24, 0.16], [12, 0.36, 0.5], [7, 0.62, 0.14], [12, 0.74, 0.14], [16, 0.86, 0.8]];
    for (const [s, at, len] of tune) { bell(o, hz(s, 523.25), 0.24, at, len + 0.4, 2); osc(o, "triangle", hz(s, 261.6), hz(s, 261.6), 0.12, at, len + 0.1, 0.01); }
    [0, 4, 7].forEach((s) => osc(o, "sine", hz(s, 130.8), hz(s, 130.8), 0.12, 0.86, 1.1, 0.05)); hiss(o, "highpass", 7000, 11000, 0.1, 0.86, 1, 0.7, 0.1);
  },
  /** A level lost. */
  lose() { const o = open("lose", 0.8); if (!o) return; [7, 5, 3, 0].forEach((s, k) => osc(o, "triangle", hz(s, 261.6), hz(s - 0.4, 261.6), 0.18, k * 0.18, 0.3, 0.02)); },
  /** A thing picked from the heap: a soft lift, pitched a little by what it is. */
  pick(v = 0) { const o = open("pick", 0.8, 20); if (!o) return; const f = 520 * 2 ** ((v % 7) / 24); osc(o, "sine", f, f * 1.6, 0.3, 0, 0.09); hiss(o, "bandpass", 2400, 3600, 0.06, 0, 0.05, 2); },
  /** A thing lands in the tray. */
  tray(pair = false) { const o = open("tray", 0.6, 20); if (!o) return; osc(o, "triangle", pair ? 660 : 440, pair ? 640 : 420, 0.22, 0, 0.08); hiss(o, "bandpass", 1500, 1100, 0.12, 0, 0.04, 4); },
  /** Three alike go: a chime that climbs with quick sets in a row. */
  trio(n = 0) { const o = open("trio", 0.9); if (!o) return; const s = PENTA[Math.min(PENTA.length - 3, n * 2)]; [0, 4, 7].forEach((d, k) => bell(o, hz(s + d), 0.2, k * 0.045, 0.45, 2)); hiss(o, "highpass", 6000, 9000, 0.1, 0.1, 0.2); osc(o, "sine", 180, 90, 0.2, 0.1, 0.12); },
  /** The clock in its last seconds. */
  tick(hi = false) { const o = open("tick", 0.6); if (!o) return; hiss(o, "bandpass", hi ? 3200 : 2400, hi ? 3000 : 2200, 0.4, 0, 0.03, 8); },
  /** The tray is nearly full. */
  warn() { const o = open("warn", 0.6, 600); if (!o) return; osc(o, "sine", 90, 70, 0.4, 0, 0.12); osc(o, "sine", 90, 70, 0.3, 0.18, 0.14); },
  /** The clock freezes. */
  freeze() { const o = open("freeze", 0.9); if (!o) return; for (let k = 0; k < 8; k++) bell(o, hz(PENTA[13 - k], 784), 0.1, k * 0.035, 0.5, 3.1); hiss(o, "highpass", 7000, 4000, 0.2, 0, 0.6, 0.7, 0.05); },
  /** The heap is stirred. */
  stir() { const o = open("stir", 0.8); if (!o) return; hiss(o, "bandpass", 400, 2400, 0.4, 0, 0.35, 1.4, 0.06); hiss(o, "bandpass", 2400, 500, 0.3, 0.3, 0.3, 1.4, 0.02); },
  /** The magnet pulls. */
  magnet() { const o = open("magnet", 0.8); if (!o) return; osc(o, "sawtooth", 110, 440, 0.06, 0, 0.45, 0.05); osc(o, "sine", 220, 880, 0.2, 0, 0.45, 0.05); },
  /** A place built in the town. */
  build() { const o = open("build", 0.9); if (!o) return; for (let k = 0; k < 3; k++) { hiss(o, "bandpass", 900, 700, 0.4, k * 0.12, 0.06, 5); osc(o, "triangle", 210, 140, 0.3, k * 0.12, 0.08); } [0, 4, 7, 12].forEach((s, k) => bell(o, hz(s, 523.25), 0.16, 0.42 + k * 0.07, 0.5, 2)); },
};
