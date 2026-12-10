// Rules of Crystal Tower. No imports, so check.mjs can play it in Node as it is.

/** Middle and size along both ground directions. */
export interface Slab { x: number; z: number; w: number; d: number }
export interface State { /** The top few, lowest first. */ slabs: Slab[]; score: number; streak: number; best: number; /** How far the moving slab has come. */ t: number }

export const BASE = 5, SWING = 6, KEEP = 16, NEAR = 0.17, GROW_AT = 4;
export const begin = (): State => ({ slabs: [{ x: 0, z: 0, w: BASE, d: BASE }], score: 0, streak: 0, best: 0, t: 0 });
export const top = (s: State) => s.slabs[s.slabs.length - 1];
/** Along x on even floors, along z on odd ones. */
export const alongX = (s: State) => s.score % 2 === 0;
/** Faster with height, with a calmer floor now and then. */
export const speed = (s: State) => Math.min(13.5, 5.6 + Math.sqrt(s.score) * 0.62) * (s.score > 12 && s.score % 10 < 2 ? 0.8 : 1);
/** Where the moving slab is after `more` seconds, measured from the one below. */
export function offset(s: State, more = 0) {
  const p = (((s.t + more) * speed(s)) / (SWING * 4)) % 1;
  return SWING * (p < 0.5 ? 1 - p * 4 : p * 4 - 3) * (s.score % 4 < 2 ? 1 : -1);
}
export interface Drop { s: State; /** The part that fell off. */ cut: Slab | null; perfect: boolean; missed: boolean; grew: boolean }
export function drop(s: State): Drop {
  const a = top(s), off = offset(s), x = alongX(s), size = x ? a.w : a.d;
  if (Math.abs(off) >= size) return { s, cut: { ...a, x: a.x + (x ? off : 0), z: a.z + (x ? 0 : off) }, perfect: false, missed: true, grew: false };
  const perfect = Math.abs(off) < NEAR, streak = perfect ? s.streak + 1 : 0, next = { ...a };
  let cut: Slab | null = null, grew = false;
  if (!perfect) {
    const left = size - Math.abs(off), gone = Math.abs(off), way = Math.sign(off);
    if (x) { next.w = left; next.x = a.x + off / 2; cut = { ...a, w: gone, x: a.x + way * (size / 2 + gone / 2) }; } else { next.d = left; next.z = a.z + off / 2; cut = { ...a, d: gone, z: a.z + way * (size / 2 + gone / 2) }; }
  } else if (streak >= GROW_AT && Math.min(next.w, next.d) < BASE) { grew = true; next.w = Math.min(BASE, next.w + 0.45); next.d = Math.min(BASE, next.d + 0.45); }
  return { s: { slabs: [...s.slabs, next].slice(-KEEP), score: s.score + 1, streak, best: Math.max(s.best, streak), t: 0 }, cut, perfect, missed: false, grew };
}
/** A wider top to carry on from. */
export const rescue = (s: State): State => ({ ...s, slabs: s.slabs.map((a, i) => (i === s.slabs.length - 1 ? { ...a, w: Math.max(3, a.w), d: Math.max(3, a.d) } : a)), streak: 0, t: 0 });
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && Array.isArray(s.slabs) && s.slabs.length > 0 && s.slabs.length <= KEEP && s.slabs.every((a: any) => a && [a.x, a.z, a.w, a.d].every(num) && a.w > 0 && a.d > 0) && [s.score, s.streak, s.best].every((n) => Number.isInteger(n) && n >= 0) && num(s.t) && s.t >= 0;
