// Echo: watch the gems light up, then play the same order back. One more each round. No imports.
// From five long it adds a fifth gem, from ten a sixth; every fifth round is played back backwards.

export interface State { seed: number; seq: number[]; best: number }
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const padsFor = (len: number) => (len < 6 ? 4 : len < 11 ? 5 : 6);
export const backwards = (len: number) => len >= 5 && len % 5 === 0;
/** How long each gem stays lit while showing, in seconds: quicker as it grows. */
export const beat = (len: number) => Math.max(0.24, 0.62 - len * 0.022);
export function grow(s: State) {
  const n = padsFor(s.seq.length + 1); let v = Math.floor(rnd(s) * n);
  // Never three of the same in a row: it reads as one long flash.
  if (s.seq.length >= 2 && s.seq[s.seq.length - 1] === v && s.seq[s.seq.length - 2] === v) v = (v + 1) % n;
  s.seq.push(v);
}
export function begin(seed: number): State { const s: State = { seed: seed | 0, seq: [], best: 0 }; grow(s); return s; }
/** The order to tap back this round. */
export const expected = (s: State) => (backwards(s.seq.length) ? s.seq.slice().reverse() : s.seq);
export const ok = (s: any): s is State => !!s && Number.isFinite(s.seed) && Number.isFinite(s.best) && Array.isArray(s.seq) && s.seq.length > 0 && s.seq.every((v: any) => Number.isInteger(v) && v >= 0 && v < 6);
