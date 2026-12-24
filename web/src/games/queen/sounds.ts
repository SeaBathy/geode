// The sounds of Sunwater Palace. The main ones are recordings (music.ts); the rest are made on the spot: wooden bars, glass, harp strings, brass and sea foam. They go
// through Geode's one mixer, follow the Sounds slider, and are thinned out when many happen at once.
import { Howler } from "howler";
import { echo, master, voice } from "../../arcade/mixbus";
import { heard, settings } from "../../model";
import { clip } from "./music";

interface Bus { x: AudioContext; out: GainNode; t: number; g: number }
let hissBuf: AudioBuffer | null = null, wet: GainNode | null = null, of: AudioContext | null = null;
const last = new Map<string, number>();
/** Opens a sound, or null when muted, too soon after the same one, or too much is ringing. */
function on(name: string, gain: number, gap = 28, secs = 0.7): Bus | null {
  const g = settings().sound * gain; if (g <= 0) return null;
  const now = performance.now(); if (now - (last.get(name) ?? -999) < gap) return null; last.set(name, now);
  heard.push(name); if (heard.length > 400) heard.shift();
  const x = Howler.ctx as AudioContext | undefined; if (!x || x.state !== "running" || !voice(x, secs)) return null;
  if (of !== x || !wet) { of = x; wet = x.createGain(); wet.gain.value = 0.2; wet.connect(echo(x)); hissBuf = x.createBuffer(1, x.sampleRate, x.sampleRate); const d = hissBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const out = x.createGain(); out.connect(master(x)); out.connect(wet); return { x, out, t: x.currentTime + 0.004, g };
}
function env(b: Bus, level: number, at: number, len: number, rise = 0.003) { const e = b.x.createGain(), t = b.t + at; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(Math.max(0.0002, level * b.g), t + rise); e.gain.exponentialRampToValueAtTime(0.0001, t + rise + len); e.connect(b.out); return e; }
function osc(b: Bus, wave: OscillatorType, f0: number, f1: number, level: number, at: number, len: number, rise?: number) { const o = b.x.createOscillator(), t = b.t + at; o.type = wave; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); o.connect(env(b, level, at, len, rise)); o.start(t); o.stop(t + len + 0.06); }
/** A struck wooden bar: a round note, its fourth partial, and the knock of the mallet. */
function bar(b: Bus, f: number, level: number, at = 0, len = 0.32) { osc(b, "sine", f, f, level, at, len); osc(b, "sine", f * 3.93, f * 3.93, level * 0.28, at, len * 0.25); osc(b, "triangle", f * 0.5, f * 0.5, level * 0.2, at, len * 0.5); }
/** Thin glass or a small bell. */
function glass(b: Bus, f: number, level: number, at = 0, len = 0.6) { osc(b, "sine", f, f, level, at, len); osc(b, "sine", f * 2.756, f * 2.756, level * 0.35, at, len * 0.5); osc(b, "sine", f * 5.4, f * 5.4, level * 0.14, at, len * 0.22); }
/** A plucked harp string. */
function harp(b: Bus, f: number, level: number, at = 0, len = 0.7) { osc(b, "triangle", f, f, level, at, len, 0.002); osc(b, "sine", f * 2, f * 2, level * 0.3, at, len * 0.4); }
function brass(b: Bus, f: number, level: number, at: number, len: number) { const o = b.x.createOscillator(), q = b.x.createBiquadFilter(), t = b.t + at; o.type = "sawtooth"; o.frequency.value = f; q.type = "lowpass"; q.frequency.setValueAtTime(f * 1.5, t); q.frequency.linearRampToValueAtTime(f * 5, t + 0.07); q.frequency.linearRampToValueAtTime(f * 2, t + len); o.connect(q); q.connect(env(b, level, at, len, 0.03)); o.start(t); o.stop(t + len + 0.1); }
function hiss(b: Bus, kind: BiquadFilterType, c0: number, c1: number, level: number, at: number, len: number, q = 1, rise = 0.003) { const n = b.x.createBufferSource(), f = b.x.createBiquadFilter(), t = b.t + at; n.buffer = hissBuf; n.loop = true; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(c0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, c1), t + len); n.connect(f); f.connect(env(b, level, at, len, rise)); n.start(t, Math.random() * 0.5); n.stop(t + len + rise + 0.05); }
// A bright major scale without its fourth, so any step sounds well over any other.
const SCALE = [0, 2, 4, 7, 9, 11, 12, 14, 16, 19, 21, 23, 24, 26, 28, 31, 33], hz = (s: number, base = 392) => base * 2 ** (s / 12), step = (n: number) => SCALE[Math.max(0, Math.min(SCALE.length - 1, n))];

export const snd = {
  lift() { const b = on("select", 0.35, 40, 0.1); if (b) osc(b, "sine", 480, 620, 0.25, 0, 0.05); },
  swap() { if (clip("swap", "swap", 0.7, 30)) return; const b = on("swap", 0.6, 30, 0.15); if (!b) return; hiss(b, "bandpass", 1200, 3000, 0.22, 0, 0.09, 1); bar(b, 330, 0.12, 0.02, 0.08); },
  nope() { if (clip("nope", "nope", 0.7, 80)) return; const b = on("nope", 0.6, 80, 0.25); if (!b) return; bar(b, 196, 0.35, 0, 0.09); bar(b, 175, 0.32, 0.09, 0.12); },
  /** A match goes: two bars a third apart that climb with the cascade. */
  match(chain: number) { if (clip(`match${Math.min(9, chain)}`, "match", 0.9)) return; const b = on("match", 0.85, 45, 0.6); if (!b) return; const s = Math.min(12, chain * 2); bar(b, hz(step(s)), 0.34); bar(b, hz(step(s + 2)), 0.26, 0.035); bar(b, hz(step(s + 4)), 0.2, 0.07, 0.4); hiss(b, "highpass", 5000, 8000, 0.07, 0, 0.05); if (chain >= 2) glass(b, hz(step(s + 4), 784), 0.08, 0.09, 0.5); },
  /** One piece bursting: a soft tick, pitched by where it comes in the row. */
  pop(k: number) { const b = on("pop", 0.4, 26, 0.15); if (!b) return; const f = hz(step(k % 14), 523); osc(b, "sine", f, f * 1.25, 0.24, 0, 0.06); hiss(b, "bandpass", 3000, 1800, 0.1, 0, 0.03, 2); },
  land(v: number) { const b = on("land", 0.18 + 0.22 * v, 55, 0.1); if (!b) return; osc(b, "sine", 210, 120, 0.4, 0, 0.055); hiss(b, "bandpass", 1300, 900, 0.12, 0, 0.025, 3); },
  /** A special piece is made. */
  made(kind: number) { if (clip(`made${Math.min(4, kind)}`, "made", 0.8, 50)) return; const b = on("made", 0.8, 50, 0.9); if (!b) return; [0, 2, 4, 6].forEach((s, k) => harp(b, hz(step(s + kind)), 0.24, k * 0.04, 0.6)); glass(b, hz(24 + kind, 392), 0.12, 0.17, 0.7); },
  /** A lance: a brass call cut short, and wind along the row. */
  lance() { if (clip("lance", "lance", 0.85, 60)) return; const b = on("lance", 0.75, 60, 0.6); if (!b) return; brass(b, 392, 0.12, 0, 0.1); brass(b, 587, 0.12, 0.05, 0.14); hiss(b, "bandpass", 700, 5200, 0.5, 0.02, 0.36, 1.6, 0.02); osc(b, "sine", 190, 60, 0.5, 0, 0.16); },
  /** The firework box: a fuse, a thump, a crackle of sparks. */
  box(big = 0) { if (clip("box", "bomb", big ? 1 : 0.85, 70)) return; const b = on("bomb", 0.9, 70, 1); if (!b) return; osc(b, "sine", 130 - big * 12, 30, 0.95, 0, 0.45 + big * 0.12); hiss(b, "lowpass", 3200, 140, 0.7, 0, 0.45 + big * 0.1); for (let k = 0; k < 6 + big * 2; k++) hiss(b, "highpass", 4200 + (k % 3) * 1200, 6000, 0.13, 0.12 + k * 0.05 + (k % 2) * 0.02, 0.025, 2); glass(b, 1568, 0.07, 0.1, 0.7); },
  /** The dove takes off. */
  dove() { if (clip("dove", "dove", 0.8, 70)) return; const b = on("dove", 0.7, 70, 0.6); if (!b) return; for (let k = 0; k < 6; k++) hiss(b, "lowpass", 1500, 500, 0.35, k * 0.06, 0.035, 1, 0.012); osc(b, "sine", 740, 980, 0.12, 0.02, 0.12, 0.02); osc(b, "sine", 880, 660, 0.12, 0.17, 0.16, 0.02); },
  /** The mirror orb: a harp swept from low to high, and light. */
  orb() { if (clip("orb", "orb", 0.95, 90)) return; const b = on("orb", 0.85, 90, 1.4); if (!b) return; for (let k = 0; k < 13; k++) harp(b, hz(step(k), 330), 0.13, k * 0.03, 0.8); hiss(b, "highpass", 4000, 10000, 0.12, 0, 0.7, 0.7, 0.25); osc(b, "sine", 82, 164, 0.4, 0, 0.6, 0.1); },
  /** Two specials become one: a breath in before the blow. */
  gather() { const b = on("gather", 0.8, 90, 0.4); if (!b) return; hiss(b, "bandpass", 300, 3800, 0.5, 0, 0.2, 1.2, 0.16); osc(b, "triangle", 196, 784, 0.16, 0, 0.2, 0.12); },
  combo() { if (clip("combo", "combo", 1, 100)) return; const b = on("combo", 1, 100, 1.6); if (!b) return; osc(b, "sine", 98, 26, 1, 0, 0.9); hiss(b, "lowpass", 5200, 90, 0.75, 0, 0.9); [0, 4, 7, 12, 16].forEach((s, k) => { brass(b, hz(s, 196), 0.07, 0.03, 0.4); glass(b, hz(s, 784), 0.08, 0.08 + k * 0.05, 0.9); }); },
  /** Pasteboard: a hat box dented, or burst open. */
  hat(open: boolean) { const b = on("crate", 0.75, 40, 0.3); if (!b) return; osc(b, "triangle", 170, 95, 0.55, 0, 0.09); hiss(b, "lowpass", 1500, 500, 0.6, 0, 0.06); if (open) { hiss(b, "bandpass", 2400, 900, 0.3, 0.03, 0.18, 1.2); bar(b, 523, 0.18, 0.05); bar(b, 659, 0.16, 0.1); } },
  vase(broken: boolean) { const b = on("vase", 0.7, 40, 0.5); if (!b) return; glass(b, broken ? 1180 : 1560, 0.24, 0, broken ? 0.3 : 0.5); if (broken) for (let k = 0; k < 6; k++) glass(b, 1700 + ((k * 733) % 1500), 0.08, 0.02 + k * 0.035, 0.12); },
  clam(open: boolean) { const b = on("clam", 0.45, 60, 0.25); if (!b) return; osc(b, "square", open ? 180 : 260, open ? 260 : 150, 0.1, 0, 0.05); hiss(b, "bandpass", open ? 700 : 1500, open ? 1600 : 700, 0.3, 0, 0.07, 3); },
  pearl() { if (clip("pearl", "pearl", 0.8, 60)) return; const b = on("pearl", 0.75, 60, 0.9); if (!b) return; glass(b, 988, 0.2); glass(b, 1319, 0.2, 0.08); glass(b, 1976, 0.14, 0.16, 0.9); },
  vine(cut: boolean) { const b = on("vine", 0.6, 60, 0.4); if (!b) return; if (cut) { hiss(b, "highpass", 2500, 5500, 0.35, 0, 0.05); hiss(b, "bandpass", 1500, 700, 0.3, 0.05, 0.12, 1.5); } else { for (let k = 0; k < 4; k++) osc(b, "triangle", 130 + k * 22, 150 + k * 25, 0.14, k * 0.06, 0.07, 0.02); } },
  ribbon() { const b = on("chain", 0.65, 50, 0.3); if (!b) return; hiss(b, "bandpass", 900, 4500, 0.4, 0, 0.11, 2, 0.01); harp(b, 880, 0.14, 0.06, 0.25); },
  ink() { const b = on("ink", 0.5, 50, 0.25); if (!b) return; osc(b, "sine", 260, 720, 0.28, 0, 0.09); osc(b, "sine", 380, 900, 0.14, 0.05, 0.08); },
  carpet() { const b = on("grass", 0.5, 70, 0.4); if (!b) return; hiss(b, "highpass", 2500, 5000, 0.14, 0, 0.14, 0.7, 0.04); harp(b, 784, 0.12, 0.02, 0.3); harp(b, 988, 0.1, 0.07, 0.3); },
  trolley(out: boolean) { const b = on("trolley", 0.6, 80, 0.7); if (!b) return; for (let k = 0; k < 4; k++) glass(b, 2093 + (k % 2) * 260, 0.07, k * 0.05, 0.12); if (out) [0, 4, 7, 12].forEach((s, k) => bar(b, hz(s, 523), 0.24, 0.1 + k * 0.07, 0.4)); },
  /** A wanted thing reaches the goal cloth; k climbs through a run of them. */
  goal(k: number) { if (clip(`goal${k % 8}`, "gem", 0.55, 34)) return; const b = on("gem", 0.4, 34, 0.3); if (b) glass(b, hz(step(k % 15), 784), 0.16, 0, 0.28); },
  goalDone() { if (clip("goalDone", "goal", 0.9, 100)) return; const b = on("goal", 0.8, 100, 1); if (!b) return; [0, 4, 7, 12].forEach((s, k) => harp(b, hz(s, 587), 0.26, k * 0.055, 0.7)); },
  shuffle() { const b = on("stir", 0.7, 100, 0.9); if (!b) return; hiss(b, "bandpass", 500, 2600, 0.4, 0, 0.3, 1.3, 0.08); hiss(b, "bandpass", 2600, 500, 0.35, 0.3, 0.3, 1.3, 0.02); for (let k = 0; k < 7; k++) bar(b, hz(step((k * 5) % 12)), 0.1, 0.05 + k * 0.07, 0.12); },
  hammer() { const b = on("hammer", 0.9, 80, 0.5); if (!b) return; osc(b, "triangle", 220, 60, 0.7, 0, 0.14); hiss(b, "lowpass", 3500, 600, 0.6, 0, 0.09); glass(b, 1245, 0.12, 0.01, 0.4); },
  /** Water: the tide comes in or is pushed back. */
  wave(up: boolean) { const b = on("wave", 0.6, 200, 1.1); if (!b) return; hiss(b, "lowpass", up ? 300 : 1800, up ? 1500 : 260, 0.6, 0, 0.8, 0.8, up ? 0.35 : 0.05); },
  start() { if (clip("start", "start", 0.8, 100)) return; const b = on("start", 0.8, 100, 1); if (!b) return; [0, 7, 12, 16].forEach((s, k) => harp(b, hz(s, 294), 0.28, k * 0.07, 0.8)); },
  star() { if (clip("star", "star", 0.85, 80)) return; const b = on("star", 0.8, 80, 1); if (!b) return; [12, 16, 19, 24].forEach((s, k) => glass(b, hz(s, 523), 0.16, k * 0.06, 0.8)); },
  gift() { const b = on("magic", 0.8, 100, 1.2); if (!b) return; [0, 4, 7, 11, 12, 16].forEach((s, k) => harp(b, hz(s, 440), 0.2, k * 0.05, 0.7)); hiss(b, "highpass", 6000, 9500, 0.08, 0.1, 0.6, 0.7, 0.1); },
  /** Brushes and hammers, then light: part of a room made new. */
  restore() { if (clip("restore", "build", 1, 200)) return; const b = on("build", 0.85, 200, 2.2); if (!b) return; for (let k = 0; k < 4; k++) { bar(b, 180 + (k % 2) * 30, 0.4, k * 0.11, 0.07); hiss(b, "bandpass", 1100, 800, 0.35, k * 0.11, 0.05, 4); } hiss(b, "bandpass", 800, 6000, 0.25, 0.4, 0.9, 1, 0.5); for (let k = 0; k < 11; k++) harp(b, hz(step(k + 1), 349), 0.16, 0.45 + k * 0.055, 0.9); [0, 4, 7, 12].forEach((s) => glass(b, hz(s, 698), 0.09, 1.15, 1.1)); },
  room() { const b = on("room", 1, 300, 3); if (!b) return; ([[0, 0], [4, 0.14], [7, 0.28], [12, 0.42], [11, 0.7], [12, 0.84], [16, 1], [19, 1.16]] as const).forEach(([s, at]) => { brass(b, hz(s, 262), 0.12, at, 0.28); glass(b, hz(s, 1047), 0.09, at, 0.7); }); },
  /** A spare move shot into the air. */
  whistle(k: number) { const b = on("whistle", 0.45, 50, 0.4); if (b) osc(b, "sine", 700 + k * 60, 1900 + k * 60, 0.16, 0, 0.26, 0.02); },
  win() { if (clip("win", "win", 1, 300)) return;
    const b = on("win", 1, 300, 3); if (!b) return;
    const tune: [number, number, number][] = [[7, 0, 0.12], [7, 0.13, 0.12], [12, 0.26, 0.3], [11, 0.56, 0.12], [12, 0.69, 0.12], [14, 0.82, 0.26], [16, 1.08, 0.9]];
    for (const [s, at, len] of tune) { brass(b, hz(s, 262), 0.13, at, len + 0.08); brass(b, hz(s - 5, 262), 0.07, at, len + 0.08); bar(b, hz(s, 523), 0.18, at, len + 0.3); }
    [0, 4, 7, 12, 16, 19, 24].forEach((s, k) => harp(b, hz(s, 523), 0.12, 1.1 + k * 0.05, 1)); hiss(b, "highpass", 6500, 10000, 0.09, 1.08, 0.9, 0.7, 0.05); osc(b, "sine", 65, 65, 0.4, 1.08, 0.7);
  },
  lose() { if (clip("lose", "lose", 0.8, 300)) return; const b = on("lose", 0.7, 300, 1.4); if (!b) return; [9, 7, 4, 2].forEach((s, k) => { bar(b, hz(s, 294), 0.26, k * 0.19, 0.4); harp(b, hz(s - 12, 294), 0.12, k * 0.19, 0.4); }); },
};
