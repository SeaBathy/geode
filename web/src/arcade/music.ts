// Background music: eighteen original songs, composed and recorded ahead of time by art/sound (nothing is made while a
// game draws: building every note on the spot stole time from the picture and made games stutter). Each recording holds
// three sections, A with a resting melody, A in full, and B, each ringing on under the start of the next.
// Follows the Music slider and stops when the app is hidden.
import { echo, master } from "./mixbus";
import { Howler } from "howler";
import { settings } from "../model";

/** Every song and how long one of its sections lasts, in seconds. */
export const SONGS: Record<string, number> = {
  home: 22.85714, neon: 15.48387, space: 20, sport: 17.14286, race: 13.71429, garden: 18.46154, mine: 20, clockwork: 19.2, study: 25.26316, library: 21.81818,
  lounge: 20.86957, casino: 22.85714, bastion: 16.55172, kites: 19.59184, party: 16, tide: 28.23529, royal: 19.2, market: 17.77778,
};
/** How long a section rings on past its end, and how much louder than the recording it plays. */
const TAIL = 2.6, LOUD = 1.072;
/** Which song each game plays; games not listed take their shelf's. */
const BY_GAME: Record<string, string> = { /* has recorded music of its own */ queen: "none", bastion: "bastion",
  manor: "royal", heap: "market", spot: "market", gems: "garden", bubbles: "garden", drop: "garden", blocks: "garden", trio: "market", merge: "mine", mine: "mine", hole: "mine", marbles: "garden", bounce: "garden", pixels: "garden",
  lander: "space", wing: "space", starhook: "space", firefly: "space", moth: "space", shield: "space", starfall: "space", swarm: "space", carillon: "space", echo: "space",
  bowl: "sport", darts: "sport", golf: "sport", hoops: "sport", puck: "sport", archery: "sport", volley: "party", pinball: "neon",
  rally: "race", cart: "race", ridge: "race", crossing: "race", drift: "race", trails: "race", serpent: "neon",
  chess: "library", checkers: "library", reversi: "library", mill: "library", mancala: "library", four: "library", five: "library", nine: "library", dots: "library", crowns: "library",
  sudoku: "tide", picture: "tide", untangle: "tide", flip: "tide", sums: "tide", binary: "tide", skyline: "tide", isles: "tide", glide: "tide",
  gulp: "party", clash: "party", snap: "party", crew: "party", duel: "party", crater: "party", sketch: "party", guessit: "party", outsider: "party", liars: "lounge", ladders: "market", race: "market",
};
const BY_SHELF: Record<string, string> = { arcade: "neon", match: "garden", sort: "clockwork", brain: "study", words: "kites", cards: "lounge", casino: "casino" };
export const songFor = (id: string, shelf: string) => BY_GAME[id] ?? BY_SHELF[shelf] ?? "home";

let out: GainNode | null = null, ctxOf: AudioContext | null = null;
function bus(x: AudioContext) {
  if (out && ctxOf === x) return out;
  ctxOf = x; const comp = x.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.connect(master(x));
  out = x.createGain(); out.gain.value = 0; out.connect(comp); const wet = x.createGain(); wet.gain.value = 0.2; out.connect(wet); wet.connect(echo(x)); return out;
}
interface Playing { id: string; tape: AudioBuffer | null; at: number; next: number; on: AudioBufferSourceNode[] }
let now: Playing | null = null, timer = 0, want = "";
/** 0 is A with the melody resting for its first half, 1 is A in full, 2 is B. */
const FORM = [0, 1, 2, 1, 0, 2, 0, 1];
/** The last song's recording is kept, so going back to a game doesn't load it again. */
let kept: { id: string; tape: AudioBuffer } | null = null;
function load(p: Playing, x: AudioContext) {
  if (kept?.id === p.id) { p.tape = kept.tape; return; }
  fetch(`./music/${p.id}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("no song")))).then((b) => x.decodeAudioData(b)).then((tape) => { p.tape = tape; if (now === p) kept = { id: p.id, tape }; }, () => { asked = null; });
}
let asked: Playing | null = null;
function hush(p: Playing) { for (const n of p.on) try { n.stop(); } catch { /* already over */ } p.on = []; p.next = 0; }

function tick() {
  const x = Howler.ctx as AudioContext | undefined; if (!x || x.state !== "running" || !now) return;
  const o = bus(x), level = settings().music * 0.55 * LOUD, hidden = document.hidden, p = now;
  o.gain.setTargetAtTime(hidden ? 0 : level, x.currentTime, 0.3);
  if (level <= 0 || hidden) { if (p.on.length) hush(p); return; }
  if (!p.tape) { if (asked !== p) { asked = p; load(p, x); } return; }
  if (p.next > x.currentTime + 1) return;
  if (p.next < x.currentTime) p.next = x.currentTime + 0.05;
  const long = SONGS[p.id], n = x.createBufferSource(); n.buffer = p.tape; n.connect(o); n.start(p.next, FORM[p.at % FORM.length] * (long + TAIL), long + TAIL); n.onended = () => { p.on = p.on.filter((q) => q !== n); }; p.on.push(n); p.at++; p.next += long;
}

/** Plays a song by name; the same song keeps playing. Fades between songs. */
export function playSong(id: string) {
  want = id; if (!SONGS[id]) return stopSong();
  if (now?.id === id) return;
  const x = Howler.ctx as AudioContext | undefined, old = now, start = () => { now = { id, tape: null, at: 0, next: 0, on: [] }; };
  if (old && x && out) { out.gain.setTargetAtTime(0, x.currentTime, 0.15); window.setTimeout(() => { hush(old); if (want === id && now?.id !== id) start(); }, 450); }
  else start();
  if (!timer) timer = window.setInterval(tick, 250);
}
export function stopSong() { want = ""; const old = now; now = null; const x = Howler.ctx as AudioContext | undefined; if (x && out) out.gain.setTargetAtTime(0, x.currentTime, 0.2); if (old) window.setTimeout(() => hush(old), 1200); }
export const songNow = () => now?.id ?? "";
