// The app's state and everything a player can do. Rules live in geode-core; pictures in scene.ts.
import { signal } from "@preact/signals";
import { Howl, Howler } from "howler";
import { attachHowler } from "./arcade/mixbus";
import { arcade, markDone, metaOf, replace, touch, update } from "./arcade/arcade";
import { Core, type WebFinish, type WebGame } from "./core";
import { Scene } from "./scene";
import type { Answer, Ask } from "./think.worker";
import type { Scheme } from "./art";

export interface Settings {
  sound: number; music: number; haptics: string; effects: string; speed: number; chain: string; faces: string; material: string; backdrop: string;
  strongColours: boolean; cornerLabels: boolean; dimBlocked: boolean; showPartners: boolean; showTimer: boolean; showScore: boolean; showMoves: boolean; autoShuffle: boolean; warnDeadEnd: boolean; keepAwake: boolean;
}
export interface Profile {
  level: number; gems: Record<string, number>; days: number[]; daily: Record<string, { timeMs: number; score: number; flawless: boolean }>; best: Record<string, { timeMs: number; score: number; combo: number; wins: number }>;
  boardsCleared: number; flawless: number; pairs: number; playMs: number; bestCombo: number; bestScore: number; tutorialDone: boolean; settings: Settings;
}
export type ScreenName = "home" | "mahjong" | "play" | "game" | "daily" | "boards" | "gems" | "shop" | "cave" | "records" | "settings" | "help";
const screens: ScreenName[] = ["home", "mahjong", "play", "game", "daily", "boards", "gems", "shop", "cave", "records", "settings", "help"];
export type Press = "nothing" | "picked" | "already" | "matched" | "blocked";
export const CHAIN: Record<string, number> = { BRISK: 6000, RELAXED: 12000, ENDLESS: 0 };

// ---- storage --------------------------------------------------------------------------------

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window or full: the game still plays */ } };
function loadProfile(): Profile {
  const raw = read("geode.profile"), ok = raw ? Core.readProfile(raw) : null;
  if (raw && !ok) write("geode.profile.unreadable", raw); // keep it rather than writing over someone's history
  return JSON.parse(ok ?? Core.readProfile("{}")!);
}
function loadGames(): Record<string, WebGame> {
  const out: Record<string, WebGame> = {};
  try { for (const [k, v] of Object.entries(JSON.parse(read("geode.games") ?? "{}"))) { const g = Core.gameFromJson(JSON.stringify(v)); if (g) out[k] = g; } } catch { /* start fresh */ }
  return out;
}
const gamesJson = () => `{${Object.entries(games.value).map(([k, g]) => `${JSON.stringify(k)}:${g.toJson()}`).join(",")}}`;

export const profile = signal(loadProfile());
// Since 1.0.3 locked tiles look like the rest, which makes boards harder to read at a glance. Once, for everyone; it can be turned back on.
if (!read("geode.evenTiles")) { profile.value = { ...profile.value, settings: { ...profile.value.settings, dimBlocked: false } }; write("geode.evenTiles", "1"); write("geode.profile", JSON.stringify(profile.value)); }
export const games = signal(loadGames());
export const screen = signal<ScreenName>("home");
/** Which arcade game the play screen shows. */
export const gameId = signal("");
export const game = signal<WebGame | null>(null);
export const selected = signal(-1);
export const notice = signal("");
export const stuck = signal(false);
export const paused = signal(false);
export const result = signal<WebFinish | null>(null);
/** Gems that have reached the counter; the ones in the air are not counted yet. */
export const shownGems = signal(0);
/** Changes when tiles have moved on screen, so the keyboard buttons can follow them. */
export const layoutTick = signal(0);
export const scene = new Scene();
scene.onSettled = () => { layoutTick.value++; };

export const settings = () => profile.value.settings;
const pj = () => JSON.stringify(profile.value);
const saveProfile = (json?: string) => { if (json) profile.value = JSON.parse(json); write("geode.profile", pj()); };
export const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
export const streak = () => Core.streak(pj(), today());
export const milestones = () => Core.milestones(pj(), today());

// Progress made in another tab shows up here, unless a board is open in this one.
addEventListener("storage", (e) => { if (e.key?.startsWith("geode.") && !game.value) { profile.value = loadProfile(); games.value = loadGames(); } });

// ---- sound and touch ------------------------------------------------------------------------

// Keeping the sound on. Howler shuts the audio down after 30 seconds without one of its own sounds, but most of
// Geode's sounds and all its music are made straight in Web Audio, so that left games silent. Phones also pause audio
// for calls, other apps and a locked screen. So: never suspend, and wake the audio on every touch, key and return.
Howler.autoSuspend = false;
function wakeAudio() {
  const x = Howler.ctx as AudioContext | undefined; if (!x || document.hidden) return;
  if (x.state !== "running") void x.resume().catch(() => { /* needs a touch first; the next one will do it */ });
  attachHowler();
}
for (const ev of ["pointerdown", "touchend", "keydown", "click"]) addEventListener(ev, wakeAudio, { capture: true, passive: true });
for (const ev of ["focus", "pageshow"]) addEventListener(ev, wakeAudio);
document.addEventListener("visibilitychange", () => { if (!document.hidden) wakeAudio(); });
let watched: AudioContext | null = null;
/** Tries again as soon as the audio stops by itself while the app is on screen. */
window.setInterval(() => { const x = Howler.ctx as AudioContext | undefined; if (x && x !== watched) { watched = x; x.addEventListener("statechange", () => { if (x.state !== "running" && !document.hidden) wakeAudio(); }); } }, 2000);
const names = ["select", "deselect", "blocked", "gem", "diamond", "surge", "deal", "shuffle", "undo", "hint", "win", ...Array.from({ length: 12 }, (_, i) => `match_${`${i + 1}`.padStart(2, "0")}`)];
let sounds: Record<string, Howl> = {};
// Fetched once the page is ready, so sounds never hold up the first picture.
const loadSounds = () => { sounds = Object.fromEntries(names.map((n) => [n, new Howl({ src: [`./sounds/${n}.mp3`], pool: 6 })])); refreshSound(); attachHowler(); };
if (document.readyState === "complete") setTimeout(loadSounds); else addEventListener("load", () => setTimeout(loadSounds));
let music: Howl | null = null;
/** Every sound asked for, for the tests. */
export const heard: string[] = [];
export function play(name: string, gain = 1, rate = 1) { if (settings().sound <= 0) return; heard.push(name); if (heard.length > 400) heard.shift(); const s = sounds[name]; if (s) { const id = s.play(); s.volume(gain * settings().sound, id); if (rate !== 1) s.rate(rate, id); } }
/** Mahjong keeps its own recorded music; every other screen has a song from src/arcade/music.ts. */
const mahjongNow = () => screen.value === "mahjong" || screen.value === "game";
export function refreshSound() {
  Howler.volume(1);
  for (const s of Object.values(sounds)) s.volume(settings().sound);
  const v = settings().music * 0.6;
  if (v > 0 && mahjongNow()) { music ??= new Howl({ src: ["./sounds/music.mp3"], loop: true }); music.volume(v); if (!music.playing() && !document.hidden) music.play(); } else music?.pause();
}
export const canBuzz = "vibrate" in navigator && matchMedia("(pointer: coarse)").matches;
export function buzz(ms: number) { const h = settings().haptics; if (canBuzz && h !== "OFF" && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(h === "STRONG" ? ms * 2 : ms); }

scene.listener = {
  contact(combo, diamonds) {
    play(`match_${`${combo <= 12 ? combo : 10 + ((combo - 1) % 3)}`.padStart(2, "0")}`);
    if (diamonds) { play("diamond", 0.8); buzz(22); } else buzz(12);
    if (combo >= 5 && combo % 5 === 0) play("surge", 0.7);
  },
  landed() { shownGems.value = Math.min(shownGems.value + 1, game.value?.gemCount ?? 0); play("gem", 0.5); },
};

// ---- settings -------------------------------------------------------------------------------

const still = matchMedia("(prefers-reduced-motion: reduce)");
export function applySettings() {
  const s = settings();
  scene.setLook({ faces: s.faces, material: s.material, strong: s.strongColours, labels: s.cornerLabels });
  scene.effects = still.matches && s.effects === "FULL" ? "GENTLE" : s.effects;
  scene.speed = s.speed; scene.dimLocked = s.dimBlocked;
  scene.wake(); refreshSound(); lookers.forEach((f) => f());
}
/** Told about every mahjong board cleared, for quests and geodes. */
export const won = new Set<(g: WebGame) => void>();
/** Something worn has changed. */
export const relook = () => lookers.forEach((f) => f());
const lookers = new Set<() => void>();
/** Runs f whenever colours or effects change. Returns a way to stop. */
export function onLook(f: () => void) { lookers.add(f); return () => { lookers.delete(f); }; }

// Arcade games share the gem cabinet and the day streak with mahjong.
export function addGems(gem: number, n: number) { const k = Core.gemNames[gem]; profile.value = { ...profile.value, gems: { ...profile.value.gems, [k]: (profile.value.gems[k] ?? 0) + n } }; saveProfile(); }
/** Gems to spend: all ever found, less those spent. */
export const wallet = () => Math.max(0, Object.values(profile.value.gems).reduce((a, b) => a + b, 0) - (arcade.value.spent ?? 0));
export function pay(n: number) { if (wallet() < n) return false; update({ spent: (arcade.value.spent ?? 0) + n }, true); play("diamond", 0.7); return true; }
export function playedToday() { const t = today(); if (!profile.value.days.includes(t)) { profile.value = { ...profile.value, days: [...profile.value.days, t] }; saveProfile(); } }
still.addEventListener("change", applySettings);
export function change(edit: Partial<Settings>) { profile.value = { ...profile.value, settings: { ...settings(), ...edit } }; saveProfile(); applySettings(); }
export function applyScheme(c: Scheme) { scene.accent = c.light ? "#C98A1B" : c.accent; scene.shade = c.shade; scene.light = !!c.light; scene.wake(); }

// The Android mahjong app ignores the arcade part and reads the rest.
export const exportText = () => { keepTime(); return JSON.stringify({ ...JSON.parse(Core.exportSave(pj(), gamesJson())), arcade: arcade.value }); };
export function importText(text: string) {
  const b = Core.importSave(text);
  if (!b) return false;
  replace(JSON.parse(text).arcade);
  leaveGame(); saveProfile(b.profile); write("geode.games", b.games); games.value = loadGames(); applySettings();
  return true;
}
export function erase() { const s = settings(); leaveGame(); replace(null); saveProfile(Core.readProfile(JSON.stringify({ settings: s, tutorialDone: true }))!); games.value = {}; write("geode.games", "{}"); }

// ---- getting around: each page is a #hash, so the browser's own back button works -------------

let depth = 0, leaving = false;
let queued: (() => void) | null = null;
/** The browser goes back a moment after it is asked. Anything pressed in that moment waits for it. */
function arrived() { leaving = false; const q = queued; queued = null; q?.(); }
export function open(s: ScreenName) { if (leaving) { queued = () => open(s); return; } if (screen.value !== s) { depth++; history.pushState(null, "", s === "home" ? location.pathname + location.search : `#${s}`); route(); } }
export function back() { if (leaving) return; if (depth > 0) { leaving = true; history.back(); setTimeout(() => leaving && arrived(), 500); } else { history.replaceState(null, "", location.pathname + location.search); route(); } }
export function home() { open("home"); }
export function openGame(id: string) { if (leaving) { queued = () => openGame(id); return; } depth++; history.pushState(null, "", `#play-${id}`); route(); }
function route() {
  const raw = location.hash.slice(1) || "home";
  if (raw.startsWith("play-")) { leaveGame(); gameId.value = raw.slice(5); screen.value = metaOf(gameId.value) ? "play" : "home"; return; }
  const s = raw as ScreenName, to = screens.includes(s) ? s : "home";
  if (to === "game" && !game.value && !dealing) { history.replaceState(null, "", location.pathname + location.search); screen.value = "home"; return; }
  // Settings and help can be opened over a paused board; anywhere else puts the board away.
  if (to !== "game" && to !== "settings" && to !== "help") leaveGame();
  screen.value = to;
}
addEventListener("popstate", () => { depth = Math.max(0, depth - 1); route(); arrived(); });

// ---- starting boards ------------------------------------------------------------------------

export let elapsed = 0;
let dealing = false, finishing = 0, thinking = 0;
const keep = () => { const g = game.value; if (!g) return; const n = { ...games.value }; if (g.won) delete n[g.mode]; else n[g.mode] = g; games.value = n; write("geode.games", gamesJson()); };
export function keepTime() { const g = game.value; if (g && !g.won) { game.value = g.at(elapsed); keep(); } }
function leaveGame() { keepTime(); clearTimeout(finishing); clearTimeout(thinking); game.value = null; result.value = null; paused.value = false; notice.value = ""; stuck.value = false; selected.value = -1; }

export const journeyOpen = () => { const g = games.value.JOURNEY; return g && g.number === profile.value.level ? g : undefined; };
export const dailyOpen = (day: number) => { const g = games.value.DAILY; return g && g.number === day ? g : undefined; };
export const playJourney = () => begin(journeyOpen(), () => Core.journey(profile.value.level));
export const playDaily = (day: number) => begin(dailyOpen(day), () => Core.daily(day));
export const playFree = (id: string, d: string) => begin(undefined, () => Core.free(id, d, Math.floor(Math.random() * 2 ** 48)));
export const resumeFree = () => { const g = games.value.FREE; if (g) begin(g, () => g); };
/** The same deal from the top. Its gems count once it is cleared, so they can't be collected over and over. */
export const restart = () => { const g = game.value; if (g) { keepTime(); begin(undefined, () => Core.again(g), true); } };
export function next() { const g = game.value; if (!g) return; if (g.mode === "JOURNEY") playJourney(); else if (g.mode === "DAILY") back(); else playFree(g.layoutId, g.difficulty.toUpperCase()); }

function begin(resume: WebGame | undefined, make: () => WebGame, same = false) {
  if (leaving) { queued = () => begin(resume, make, same); return; }
  clearTimeout(finishing); clearTimeout(thinking);
  result.value = null; paused.value = false; selected.value = -1; notice.value = ""; stuck.value = false;
  dealing = true; touch("mahjong");
  const old = !!resume && !resume.won, g = old ? resume : make();
  // A board of the same kind left unfinished is put away first, and its gems are kept.
  const left = games.value[g.mode];
  if (!old && !same && arcade.value.boards?.[g.mode]) update({ boards: { ...arcade.value.boards, [g.mode]: { day: 0, n: 0 } } });
  if (!old && !same && left && !left.won && !paid(left)) { saveProfile(Core.bank(pj(), left)); purse(left); }
  game.value = g; elapsed = g.elapsedMs; shownGems.value = g.gemCount;
  open("game");
  dealing = false;
  scene.show(g, !old);
  if (!old) { play("deal"); keep(); }
  look(); teach();
}

setInterval(() => { const g = game.value; if (g && !g.won && !paused.value && screen.value === "game" && !document.hidden) elapsed += 100; }, 100);
/** Share of the chain time left, 0 when there is no chain. */
export function chainLeft() { const g = game.value; if (!g || !g.combo) return 0; const w = CHAIN[settings().chain]; return w ? Math.max(0, 1 - (elapsed - g.lastMatchMs) / w) : 1; }

// ---- playing --------------------------------------------------------------------------------

const pick = (i: number) => { const g = game.value!; selected.value = i; scene.select(i, i >= 0 && settings().showPartners ? g.faces.map((_, k) => k).filter((k) => g.free[k] && g.canMatch(i, k)) : []); };
export function press(i: number): Press {
  const g = game.value, s = selected.value;
  if (!g || g.won || paused.value) return "nothing";
  if (i < 0) { if (s >= 0) pick(-1); return "nothing"; }
  if (!g.free[i]) return "blocked";
  if (s === i) return "already";
  if (s >= 0 && g.canMatch(s, i)) { matchPair(s, i); return "matched"; }
  pick(i); play("select"); buzz(6);
  return "picked";
}
export function refuse(i: number) { const g = game.value; if (g && !g.won && i >= 0) { scene.blocked(i, g.blockers(i)); play("blocked"); buzz(6); } }
export function unpick() { pick(-1); play("deselect"); }
export function drop(i: number, target: number) { scene.drag(i, 0, 0); if (target >= 0 && game.value?.canMatch(i, target)) matchPair(i, target); }

function matchPair(a: number, b: number) {
  const g = game.value!.at(elapsed), n = g.match(a, b, CHAIN[settings().chain]);
  selected.value = -1; game.value = n;
  scene.match(g, n, a, b);
  if (n.won) finish(n); else { keep(); look(); teach(); }
}
export function undo() {
  const g = game.value;
  if (!g || g.won || !g.canUndo) return;
  const last = g.lastPair, n = g.at(elapsed).undo();
  selected.value = -1; game.value = n;
  if (last) scene.undoMatch(n, last.a, last.b); else scene.shuffle(n);
  shownGems.value = n.gemCount; play("undo"); keep(); look();
}
/** Shuffles in one board. Undo is free, so nobody is ever stuck for good. */
export const SHUFFLES = 2;
export const shufflesLeft = () => Math.max(0, SHUFFLES - (game.value?.shuffles ?? 0));
export function shuffle() { const g = game.value; if (!g || g.won || !shufflesLeft()) return; const n = g.at(elapsed).shuffle(); selected.value = -1; game.value = n; scene.shuffle(n); play("shuffle"); buzz(22); keep(); look(); }
/** Hints on one board: three free, then for gems, eight a day at most. Starting the board again does not bring them back. */
const FREE = 3, MOST = 8;
const asked = (mode: string) => { const h = arcade.value.boards?.[mode]; return h?.day === today() ? h.n : 0; };
export const hintState = () => { const n = asked(game.value?.mode ?? ""); return { free: Math.max(0, FREE - n), cost: n < FREE || n >= MOST ? 0 : 20 * 2 ** (n - FREE), out: n >= MOST }; };
let shownFor = "";
export function hint() {
  const g = game.value, h0 = hintState();
  if (!g || g.won || h0.out || wallet() < h0.cost) return;
  ask("hint", g, (h) => {
    if (h.a < 0) return;
    // The same board again shows the same pair, free.
    const mark = `${g.mode} ${g.number} ${g.remaining} ${g.faces}`;
    if (mark !== shownFor) { shownFor = mark; if (h0.cost) pay(h0.cost); update({ boards: { ...arcade.value.boards, [g.mode]: { day: today(), n: asked(g.mode) + 1 } } }); }
    game.value = game.value!.at(elapsed).hinted(); pick(-1); scene.hint(h.a, h.b); play("hint");
    notice.value = h.hopeless ? deadEnd : ""; keep();
  });
}

let thinker: Worker | null = null, question = 0;
/** Asks the background thread. The answer is dropped if the board has changed or something newer was asked. */
function ask(kind: Ask["kind"], g: WebGame, done: (a: Answer) => void) {
  thinker ??= new Worker(new URL("./think.worker.ts", import.meta.url), { type: "module" });
  const id = ++question, mark = `${g.remaining} ${g.faces}`;
  thinker.onmessage = (e: MessageEvent<Answer>) => { const now = game.value; if (e.data.id === id && now && !now.won && `${now.remaining} ${now.faces}` === mark) done(e.data); };
  thinker.postMessage({ id, kind, game: g.toJson() } satisfies Ask);
}

const deadEnd = "This board can't be cleared from here. Undo a few moves or shuffle.";
/** Works out whether the player needs telling anything. */
function look() {
  const g = game.value!;
  clearTimeout(thinking);
  stuck.value = g.moves === 0 && !g.won;
  notice.value = !stuck.value ? "" : !shufflesLeft() ? "No matches left. Undo a few moves and try another way." : settings().autoShuffle ? "No matches left. Shuffling…" : "No matches left. Shuffle, or undo a few moves.";
  if (stuck.value && settings().autoShuffle) thinking = window.setTimeout(shuffle, 1300);
  // After the crystals have settled, so thinking never interrupts them.
  else if (settings().warnDeadEnd) thinking = window.setTimeout(() => { if (game.value === g) ask("deadEnd", g, (a) => { if (a.hopeless) notice.value = deadEnd; }); }, 1200);
}
function teach() {
  const g = game.value!;
  if (profile.value.tutorialDone || notice.value || g.mode !== "JOURNEY" || g.number !== 1) return;
  const done = (g.size - g.remaining) / 2;
  if (done === 0) { notice.value = "Pick two tiles that match. The glowing pair is a good start."; const h = g.hint(); if (h) scene.hint(h.a, h.b, true); }
  else if (done < 3) notice.value = "A tile is locked if something is on top, or both its sides are taken. Tap one and see what holds it.";
  else if (done < 5) notice.value = "Keep matching to build a chain. Longer chains release more gems.";
}
/** A large board frees far more gems than a round of anything else. All count for the collection, up to this many can be spent. */
const PURSE = 60, purse = (g: WebGame) => { if (g.gemCount > PURSE) update({ spent: (arcade.value.spent ?? 0) + g.gemCount - PURSE }, true); };
/** A daily board that was cleared before: playing it again is for the score only. */
const paid = (g: WebGame) => g.mode === "DAILY" && !!profile.value.daily[g.number];
function finish(g: WebGame) {
  clearTimeout(thinking); notice.value = ""; stuck.value = false;
  // Banked straight away: closing the page during the fireworks loses nothing.
  const before = paid(g) ? profile.value.gems : null, r = Core.finish(pj(), g, today());
  saveProfile(before ? JSON.stringify({ ...JSON.parse(r.profile), gems: before }) : r.profile); keep();
  if (!before) { purse(g); won.forEach((f) => f(g)); }
  if (g.mode === "DAILY" && g.number === today()) markDone(today(), "mahjong");
  void navigator.storage?.persist?.();
  finishing = window.setTimeout(() => {
    play("win"); buzz(30); scene.celebrate(g.gems);
    finishing = window.setTimeout(() => { shownGems.value = g.gemCount; result.value = r; }, scene.effects === "FULL" ? 900 : 200);
  }, 900 / settings().speed);
}

// ---- the page coming and going --------------------------------------------------------------

/** Set only inside the Android app. */
export const native = (window as any).GeodeApp as { save(t: string): void; keepOn(on: boolean): void; bars(colour: string, light: boolean): void; edges?(on: boolean): void } | undefined;
/** Keeps swipes from the edge of the screen for the game, in the Android app. */
export const edges = (on: boolean) => { try { native?.edges?.(on); } catch { /* an older app */ } };
let lock: WakeLockSentinel | null = null;
export async function refreshWakeLock() {
  const want = (screen.value === "game" || screen.value === "play") && settings().keepAwake && !document.hidden;
  if (native) { native.keepOn(want); return; }
  try { if (want && (!lock || lock.released)) lock = await navigator.wakeLock?.request("screen"); else if (!want && lock) { await lock.release(); lock = null; } } catch { /* not allowed right now */ }
}
document.addEventListener("visibilitychange", () => { if (document.hidden) { keepTime(); music?.pause(); } else refreshSound(); void refreshWakeLock(); });
addEventListener("pagehide", keepTime);
applySettings(); route();
