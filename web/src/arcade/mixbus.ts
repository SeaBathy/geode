// One mixer for every sound in Geode: recorded sounds, made-up tones, game effects and music all meet here, pass
// through one soft limiter (so many sounds at once never clip and crackle), and share one room echo (one, because
// each echo costs the phone real work, and three at once made the sound stutter while a 3D game was drawing).
// It also keeps count of how many sounds are ringing, so a busy moment drops the newest instead of choking.
import { Howler } from "howler";

let of: AudioContext | null = null, input: GainNode | null = null, send: GainNode | null = null;
const ends: number[] = [];
export const VOICES = 32;

function build(x: AudioContext) {
  of = x;
  const limiter = x.createDynamicsCompressor(); limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.002; limiter.release.value = 0.12; limiter.connect(x.destination);
  input = x.createGain(); input.gain.value = 0.85; input.connect(limiter);
  const len = Math.floor(x.sampleRate * 1.2), b = x.createBuffer(2, len, x.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.8; }
  const room = x.createConvolver(); room.buffer = b; send = x.createGain(); send.gain.value = 1; send.connect(room); room.connect(input);
  // Recorded sounds too: Howler's own output goes through the same limiter.
  try { const mg = (Howler as unknown as { masterGain?: GainNode }).masterGain; if (mg && mg.context === x) { mg.disconnect(); mg.connect(input); } } catch { /* not ready yet */ }
}
/** Where a sound goes to be heard. */
export function master(x: AudioContext) { if (of !== x || !input) build(x); return input!; }
/** Where a sound goes to be heard in the room; set the level on your own gain before it. */
export function echo(x: AudioContext) { if (of !== x || !send) build(x); return send!; }
/** Room for one more sound lasting `secs`? Busy moments drop the newest sounds instead of overloading. */
export function voice(x: AudioContext, secs: number) {
  const t = x.currentTime; while (ends.length && ends[0] <= t) ends.shift();
  if (ends.length >= VOICES) return false;
  const end = t + Math.min(3, Math.max(0.05, secs)); let i = ends.length; while (i > 0 && ends[i - 1] > end) i--; ends.splice(i, 0, end); return true;
}
/** Hooks Howler's output into the mixer once its audio exists. */
export function attachHowler() { const x = Howler.ctx as AudioContext | undefined; if (x) master(x); }
