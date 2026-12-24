// Queen Match: touch, the moving board and the course of a level. rules.ts decides what happens, show.ts when each part
// of it is seen, view.ts how it looks, cards.ts and palace.ts what stands over the board.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { loadClips, Music, type Tune } from "./music";
import { pay, wallet } from "../../arcade/lives";
import { Cards, type Tile } from "./cards";
import { MOVES } from "./data";
import { Palace } from "./palace";
import { BOARD, load as fetchAll, type Mood, onPicture, pic, type Picture } from "./pictures";
import * as r from "./rules";
import { type Actor, BACK, FALL, fallen, JOIN, MIX, Show, THING_OF_BOX } from "./show";
import { snd } from "./sounds";
import { freshen, GLOW, Sparkle } from "./sparkle";
import { BEFORE, type Before, CHEST, chest, IN_LEVEL, type InLevel, type Kit, load, NAMES, palaceNow, PRICE, save, stars, streakGift } from "./store";
import { FACE, GOAL_ART, GOAL_WORD, inside, type Thing, View } from "./view";

interface Past { s: r.State; used: InLevel | null }
interface Saved { v: 1; s: r.State; log: Past[]; undone: boolean; paid: boolean }
/** Shapes that live a moment: a lance in flight, a beam, a dove, a word. */
interface Shape { k: "lance" | "beam" | "dove" | "word" | "comet" | "ghost" | "streak"; t0: number; t1: number; x0: number; y0: number; x1: number; y1: number; p: number; art: HTMLCanvasElement | null; done: (() => void) | null; seen: number }
interface Flier { art: HTMLCanvasElement; x0: number; y0: number; x1: number; y1: number; t: number; goal: number; k: number; size: number }

/** Seconds a wanted piece takes to reach the goal bar. */
const FLY = 0.4;
const { min, max, floor, sin, cos, PI, hypot, abs, round, exp } = Math;
const out3 = (t: number) => 1 - (1 - t) ** 3, inOut = (t: number) => t * t * (3 - 2 * t), clamp = (v: number, a = 0, b = 1) => min(b, max(a, v)), back = (t: number) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;

function usable(v: any, L: r.Level): v is Saved {
  const n = L.w * L.h, row = (a: any) => Array.isArray(a) && a.length === n && a.every(Number.isInteger), ok = (s: any) => s && [s.p, s.box, s.lawn, s.chain, s.grass, s.vase, s.clam, s.vine, s.drop].every(row) && Array.isArray(s.need) && s.need.length === r.GOALS && s.need.every(Number.isInteger) && Number.isInteger(s.moves) && Number.isInteger(s.seed) && (!L.tide || Number.isFinite(s.tide));
  return !!v && v.v === 1 && ok(v.s) && Array.isArray(v.log) && v.log.every((q: any) => q && ok(q.s));
}

export function start(api: Api): Handle {
  const L = r.level(api.level, api.random, MOVES), isNew = !usable(api.saved, L), daily = api.daily, home = load();
  let { s, log, undone, paid }: Saved = isNew ? { v: 1, s: r.deal(L, api.random), log: [], undone: false, paid: false } : structuredClone(api.saved);
  if (!daily && api.level - 1 > home.best) { home.best = api.level - 1; save(home); }
  const calm = () => api.look.calm, V = new View(api, L, palaceNow(home).room), fx = new Sparkle(calm), cards = new Cards(api.host), c = V.c, N = L.w * L.h;

  let frame = 0, waiting = 0, last = 0, dead = false, over = false, speed = 1, barsDirty = true, rested = false, idleTimer = 0, nudges = 0, moodTimer = 0;
  // What the board shows for now; the rules are already ahead.
  let box = [...s.box], vase = [...s.vase!], clam = [...s.clam!], vine = [...s.vine!], ink = [...s.lawn], ribbon = [...s.chain], carpet = [...s.grass], need = [...s.need], moves = s.moves, water = s.tide ?? 0, waterTo = water;
  const hitT = new Float64Array(N).fill(-9), grow = new Float64Array(N).fill(-9), bump = L.goals.map(() => 0), onWay = Array(r.GOALS).fill(0) as number[];
  let shapes: Shape[] = [], fliers: Flier[] = [], mood: Mood = "happy", hop = 0, tick = 0, dim = 0, dimTo = 0, goalRun = 0, goalRunT = -9, armed: InLevel | null = null, picked = new Set<Before>();
  /** Blows that push the pieces round them: where, when, how hard. */
  const blows = Array.from({ length: 8 }, () => ({ x: 0, y: 0, t: -9, r: 0, f: 0 })); let blowAt = 0;
  const grab = { i: -1, id: -1, x: 0, y: 0, dx: 0, dy: 0, far: false }; let chosen = -1, hint: [number, number] | null = null, hintT = 0, later: { a: number; b: number; t: number } | null = null;
  const banner = { on: false, t: 0, text: "" };

  // ---- what the timetable shows ---------------------------------------------------------------

  const goalOf = (k: number) => L.goals.findIndex((g) => g[0] === k), X = (i: number) => V.x(i), Y = (i: number) => V.y(i);
  /** Something a goal wants flies up to it. */
  function fly(k: number, i: number, art: HTMLCanvasElement, size = V.cell) {
    const j = goalOf(k); if (j < 0 || need[k] - onWay[k] <= 0) return; onWay[k]++; const [x1, y1] = V.goalAt(j, L.goals.length);
    if (fliers.length > 26) { arrive({ goal: j, k } as Flier, true); return; } fliers.push({ art, x0: X(i), y0: Y(i), x1, y1, t: -0.02 * (fliers.length % 6), goal: j, k, size });
  }
  function arrive(f: Flier, quiet = false) {
    onWay[f.k] = max(0, onWay[f.k] - 1); need[f.k] = max(0, need[f.k] - 1); bump[f.goal] = max(bump[f.goal], 0.001); barsDirty = true; if (quiet) return;
    if (T() - goalRunT > 0.5) goalRun = 0; goalRunT = T(); snd.goal(goalRun++); const [x, y] = V.goalAt(f.goal, L.goals.length); fx.put("flash", "#FFF1B8", x, y, 0, 0, 34, 0.18, 0, 0, 60);
    if (!need[f.k]) { fx.stars(x, y, 26, 8); snd.goalDone(); if (!over) feel("cheer", 1500); }
  }
  /** Knocks a goal down where nothing flies. */
  function count(k: number) { const j = goalOf(k); if (j < 0 || need[k] <= 0) return; need[k]--; bump[j] = max(bump[j], 0.001); barsDirty = true; if (!need[k]) snd.goalDone(); }
  const blow = (x: number, y: number, radius: number, f: number) => { const b = blows[blowAt = (blowAt + 1) % blows.length]; b.x = x; b.y = y; b.t = T(); b.r = radius; b.f = f; };
  const shape = (k: Shape["k"], t0: number, len: number, x0: number, y0: number, x1: number, y1: number, p = 0, art: HTMLCanvasElement | null = null, done: (() => void) | null = null) => { shapes.push({ k, t0, t1: t0 + len, x0, y0, x1, y1, p, art, done, seen: 0 }); };
  const show = new Show(L, {
    burst(i, was, k) {
      const g = r.colour(was), x = X(i), y = Y(i), big = r.kind(was) > 0; fx.piece(x, y, g < 0 ? 7 : g, V.cell, big ? 1.35 : api.look.calm ? 0.5 : show.now - loadT < 0.3 ? 0.7 : 1); snd.pop(k); if (g >= 0) fly(g, i, V.piece(g));
    },
    swallow(i, was) { const g = r.colour(was); if (g >= 0) fly(g, i, V.piece(g)); },
    made(i, p) {
      const x = X(i), y = Y(i), g = r.colour(p), col = g < 0 ? "#D8F6FF" : GLOW[g]; fx.flash(x, y, V.cell * 0.9, col); fx.ring(x, y, V.cell, col); fx.stars(x, y, V.cell, 9, "#FFE79A"); snd.made(r.kind(p)); api.reward(g < 0 ? 7 : g, 1, x, y); api.buzz(12); feel("happy", 900); blow(x, y, 1.6, 0.05);
      const was = r.colour(p); if (was >= 0) { /* the piece it was made from counts too */ if (need[was] > onWay[was] && s.need[was] < need[was] - onWay[was]) fly(was, i, V.piece(was)); }
    },
    turned(i, p) { const x = X(i), y = Y(i); if (comets) { moves = max(0, moves - 1); barsDirty = true; tick = 0.001; } fx.flash(x, y, V.cell * 0.8, "#FFF3C0"); fx.stars(x, y, V.cell, 5); grow[i] = T(); snd.made(r.kind(p) % 3); },
    beam(from, to, t, len) { shape("beam", t, len, X(from), Y(from), X(to), Y(to), 0); fx.put("spark", "#FFFFFF", X(to), Y(to), 0, 0, V.cell * 0.7, 0.3, 0, 0, V.cell); },
    fx(f, _at, flown) {
      const x = X(f.i), y = Y(f.i), C = V.cell, t = T();
      if (f.k === "row" || f.k === "col") {
        snd.lance(); api.buzz(f.r ? 28 : 14); fx.flash(x, y, C * (1 + f.r)); jolt(f.r ? 8 : 3.5); const row = f.k === "row", pace = 0.03 * 1.3;
        for (let q = -f.r; q <= f.r; q++) { const px = row ? x : x + q * C, py = row ? y + q * C : y; if (row ? py < V.oy || py > V.oy + L.h * C : px < V.ox || px > V.ox + L.w * C) continue;
          const lo = row ? V.ox - C * 0.6 : V.oy - C * 0.6, hi = row ? V.ox + (L.w + 0.6) * C : V.oy + (L.h + 0.6) * C;
          for (const to of [lo, hi]) shape("lance", t, (abs(to - (row ? px : py)) / C) * pace + 0.02, px, py, row ? to : px, row ? py : to, 0);
          shape("streak", t, 0.36, px, py, row ? 1 : 0, 0, 0); }
        if (f.r) { blow(x, y, 4, 0.16); dimFor(0.28, 0.5); snd.box(1); fx.ring(x, y, C * 2.2); }
      } else if (f.k === "bomb") {
        if (!f.r) { if (armedNow === "hammer") { snd.hammer(); fx.stars(x, y, C, 8); jolt(5); blow(x, y, 1.8, 0.12); api.buzz(22); } return; }
        const big = f.r > 2; snd.box(big ? 3 : 0); if (big) snd.combo(); api.buzz(big ? 45 : 26); jolt(big ? 13 : 7); blow(x, y, f.r + 1.6, big ? 0.34 : 0.2);
        fx.flash(x, y, C * (f.r + 0.6), "#FFE9B8", 0.3); fx.ring(x, y, C * (f.r + 0.7), "#FFD98A", big ? 0.55 : 0.4); fx.ring(x, y, C * (f.r + 0.2), "#FF9C7A", big ? 0.7 : 0.5); fx.smoke(x, y, C, big ? 12 : 7); fx.bits("star", ["#FFD54A", "#FF8A7A", "#7FE0DA"], x, y, C, big ? 26 : 14, big ? 1.6 : 1.15, 9); fx.bits("paper", ["#EF5A5A", "#F6C042", "#FFF3D8", "#2FB5AE"], x, y, C, big ? 18 : 9, 1.2, 14);
      } else if (f.k === "dart") {
        if (!f.r) { snd.dove(); fx.bits("petal", ["#FFFFFF", "#EAF4FF"], x, y, C, 6, 0.8, 6); blow(x, y, 1.4, 0.08); return; }
        shape("dove", t, flown, x, y, X(f.to), Y(f.to), 0, null, () => { fx.flash(X(f.to), Y(f.to), C, "#FFFFFF"); fx.ring(X(f.to), Y(f.to), C * 0.9, "#FFFFFF"); blow(X(f.to), Y(f.to), 1.5, 0.1); api.buzz(10); });
      } else {
        snd.orb(); api.buzz(35); const all = f.r < 0; dimFor(all ? 0.5 : 0.42, all ? 1 : 0.95); fx.flash(x, y, C * (all ? 5 : 2), "#EAFBFF", 0.45); fx.ring(x, y, C * (all ? 7 : 2.4), "#D9F7FF", all ? 0.8 : 0.5); if (all) { fx.ring(x, y, C * 5, "#FFD9F0", 1); snd.combo(); jolt(13); blow(x, y, 9, 0.35); } fx.stars(x, y, C, 12, "#E6FBFF");
      }
    },
    box(i, left) { box[i] = left; hitT[i] = T(); const x = X(i), y = Y(i), cols = [["#F2A0AE", "#E8788A", "#FFF1DC"], ["#5EC4BF", "#2FA39E", "#FFF1DC"], ["#FFD27A", "#E9A53A", "#FFF1DC"]][min(2, left)]; snd.hat(!left); fx.bits("paper", cols, x, y, V.cell, left ? 6 : 12, left ? 0.8 : 1.15); fx.smoke(x, y, V.cell * 0.8, left ? 2 : 4, "#FFF3E0"); if (!left) { fly(r.BOXES, i, V.thing("hat1")); fx.bits("petal", ["#FFD54A", "#FF8A7A"], x, y, V.cell, 5, 1, 9); blow(x, y, 1.4, 0.06); } },
    vase(i, left) { vase[i] = left; hitT[i] = T(); const x = X(i), y = Y(i); snd.vase(!left); fx.bits("chip", ["#FFFFFF", "#8FB9E8", "#3F78C8"], x, y, V.cell, left ? 5 : 14, left ? 0.7 : 1.1); if (!left) { fx.smoke(x, y, V.cell * 0.8, 3, "#FFFFFF"); fly(r.VASES, i, V.thing("vase2")); } },
    clam(i, how) { hitT[i] = T(); snd.clam(how > 0); if (how >= 0) { clam[i] = how ? r.OPEN : r.SHUT; return; } clam[i] = 0; const x = X(i), y = Y(i); snd.pearl(); fx.bits("drop", ["#BFF1F5", "#FFFFFF"], x, y, V.cell, 9); fx.flash(x, y, V.cell, "#FFFFFF"); fx.stars(x, y, V.cell, 7, "#FFFFFF"); fly(r.PEARLS, i, V.thing("pearl"), V.cell * 1.2); },
    vine(i, grown) { snd.vine(!grown); hitT[i] = T(); const x = X(i), y = Y(i); if (grown) { vine[i] = 1; grow[i] = T(); fx.bits("petal", ["#5FB64E", "#2F8A3D"], x, y, V.cell, 5, 0.6, 6); feel("worried", 1200); } else { vine[i] = 0; fx.bits("petal", ["#5FB64E", "#2F8A3D", "#A5DC6A"], x, y, V.cell, 11, 1, 9); fly(r.VINES, i, V.thing("vine")); } },
    chain(i) { ribbon[i] = 0; const x = X(i), y = Y(i); snd.ribbon(); fx.bits("paper", ["#E5486A", "#FF8CA5", "#B3214A"], x, y, V.cell, 10, 0.95, 11); fly(r.CHAINS, i, V.thing("ribbon")); },
    ink(i) { if (!ink[i]) return; ink[i] = 0; snd.ink(); const x = X(i), y = Y(i); fx.bits("drop", ["#5A3FA0", "#2C1A5C", "#9C86E0"], x, y, V.cell, 7, 0.8, 16); fx.put("flash", "#E8FBFF", x, y, 0, 0, V.cell * 0.8, 0.25); count(r.LAWN); },
    carpet(i, k) { if (carpet[i]) return; carpet[i] = 1; grow[i] = T() + min(0.2, k * 0.02); snd.carpet(); fx.bits("petal", ["#F9AE25", "#F2831C", "#5BA044"], X(i), Y(i), V.cell, 4, 0.7, 7); count(r.GRASS); },
    out(i, a) { snd.trolley(true); const x = X(i), y = Y(i); shape("ghost", T(), 0.3, x, y, x, y + V.cell * 0.9, a.p, V.piece2(a.p)); fx.stars(x, y, V.cell, 9); fly(r.DROPS, i, V.thing("trolley"), V.cell * 1.2); api.buzz(18); },
    chain0(n, cells, big) {
      loadT = T(); snd.match(n); if (n) api.buzz(8); if (n >= 1) api.chime(min(12, 2 + n * 2)); let x = 0, y = 0; for (const i of cells) { x += X(i); y += Y(i); } x /= max(1, cells.length); y /= max(1, cells.length);
      if (!big) blow(x, y, 1.8, 0.035); if (n === 2 || n === 4 || n === 6 || n === 9) { word(["Lovely", "Splendid", "Oh, marvellous", "What a wave!"][n === 2 ? 0 : n === 4 ? 1 : n === 6 ? 2 : 3], x, y); feel("cheer", 1600); }
    },
    mix() { snd.shuffle(); if (armedNow !== "shuffle") word("New places, everyone", V.W / 2, V.oy + V.cell * L.h * 0.5); },
    tide(to) { if (abs(to - waterTo) > 0.02) snd.wave(to > waterTo); if (to > waterTo && to > 0.7 && !over) feel("worried", 2200); waterTo = to; barsDirty = true; },
  });
  let skip = () => {}; let loadT = -9, comets = false, armedNow: InLevel | null = null; const T = () => show.now;
  const jolt = (n: number) => { if (!calm()) fx.shake = max(fx.shake, n * min(1, V.cell / 40)); };
  const dimFor = (a: number, secs: number) => { dimTo = calm() ? a * 0.5 : a; const t = T() + secs; show.cue(t, () => { dimTo = 0; }); };
  /** A short word over the board, drawn once and then only moved. */
  function word(text: string, x: number, y: number) {
    const px = clamp(V.cell * 0.78, 24, 46), e = document.createElement("canvas"), g = e.getContext("2d")!, d = V.d; g.font = `400 ${px * d}px ${FACE}`; const w = min(V.W * d - 8, g.measureText(text).width + px * d); e.width = Math.ceil(w); e.height = Math.ceil(px * d * 1.7); g.lineJoin = "round";
    V.words(g, text, e.width / 2, e.height / 2 + px * d * 0.06, px * d, "#7A2A10", "#7A2A10", 6); V.words(g, text, e.width / 2, e.height / 2, px * d, "#FFF6DC", "#E0692F", 3.4); const hw = e.width / d / 2; shape("word", T(), 1.05, clamp(x, hw + 4, max(hw + 4, V.W - hw - 4)), clamp(y, V.oy + px, V.oy + V.cell * L.h - px * 0.6), 0, 0, 0, e);
  }
  function feel(m: Mood, ms = 1800) { if (mood !== m) { mood = m; hop = 0.001; barsDirty = true; } clearTimeout(moodTimer); moodTimer = window.setTimeout(() => { if (dead) return; const calmly: Mood = !over && !L.tide && s.moves <= 3 && !r.won(s) || (L.tide && waterTo > 0.75) ? "worried" : "happy"; if (mood !== calmly) { mood = calmly; barsDirty = true; wake(); } }, ms); }

  // ---- drawing --------------------------------------------------------------------------------

  const at = { x: 0, y: 0, sx: 1, sy: 1, r: 0, a: 1 };
  /** Where a piece is now, in cells, and how it is squashed, turned and faded. */
  function pose(a: Actor) {
    const t = T(); while (a.legs.length && a.legs[0].t1 <= t) { const l = a.legs.shift()!; if (l.k === FALL) { a.landed = l.t1; a.hard = min(1, l.len / 5); if (t - l.t1 < 0.05) snd.land(a.hard); } }
    at.x = a.x; at.y = a.y; at.sx = at.sy = 1; at.r = 0; at.a = 1; const l = a.legs[0];
    if (l) {
      if (t < l.t0) { at.x = l.x0; at.y = l.y0; }
      else {
        const q = (t - l.t0) / (l.t1 - l.t0);
        if (l.k === FALL) { let left = min(l.len, fallen(t - l.t0)), x = l.x0, y = l.y0; const way = l.way!; for (let k = 0; k < way.length; k += 2) { const d = hypot(way[k] - x, way[k + 1] - y); if (left <= d && d > 0) { at.x = x + ((way[k] - x) * left) / d; at.y = y + ((way[k + 1] - y) * left) / d; break; } left -= d; at.x = x = way[k]; at.y = y = way[k + 1]; } if (!calm()) { const v = min(0.09, (t - l.t0) * 0.35); at.sy = 1 + v; at.sx = 1 - v * 0.7; } }
        else if (l.k === BACK) { const e = q < 0.4 ? out3(q / 0.4) * 0.42 : 0.42 * (1 - inOut((q - 0.4) / 0.6)); at.x = l.x0 + (l.x1 - l.x0) * e; at.y = l.y0 + (l.y1 - l.y0) * e; at.r = sin(q * PI * 3) * 0.08 * (1 - q); }
        else if (l.k === MIX) { const e = inOut(q), cx = (L.w - 1) / 2, cy = (L.h - 1) / 2, pull = sin(q * PI) * (calm() ? 0 : 0.75); at.x = l.x0 + (l.x1 - l.x0) * e; at.y = l.y0 + (l.y1 - l.y0) * e; const dx = at.x - cx, dy = at.y - cy, co = cos(q * PI * 2), si = sin(q * PI * 2); if (pull) { at.x = cx + (dx * co - dy * si) * (1 - pull) + (0) ; at.y = cy + (dx * si + dy * co) * (1 - pull); at.sx = at.sy = 1 - pull * 0.35; } }
        else if (l.k === JOIN) { const e = q * q; at.x = l.x0 + (l.x1 - l.x0) * e; at.y = l.y0 + (l.y1 - l.y0) * e; at.sx = at.sy = 1 + 0.14 * sin(q * PI) - 0.35 * e; }
        else { const e = out3(q); at.x = l.x0 + (l.x1 - l.x0) * e; at.y = l.y0 + (l.y1 - l.y0) * e; }
      }
    } else if (!calm()) { const u = t - a.landed; if (u < 0.42) { const k = (0.1 + 0.14 * a.hard) * exp(-9 * u) * cos(u * 24) * (u < 0.02 ? u / 0.02 : 1); at.sy = 1 - k; at.sx = 1 + k * 0.75; at.y += k * 0.42; if (u > 0.07) at.y -= max(0, sin((u - 0.07) * 14)) * 0.05 * a.hard * exp(-5 * u); } }
    // Blows push whatever stands near.
    if (!calm()) for (const b of blows) { const u = t - b.t; if (u > 0.4) continue; const px = V.ox + (at.x + 0.5) * V.cell, py = V.oy + (at.y + 0.5) * V.cell, dx = px - b.x, dy = py - b.y, d = hypot(dx, dy) / V.cell; if (d > b.r + 0.5 || d < 0.2) continue; const v = u - d * 0.025; if (v <= 0) continue; const k = b.f * (1 - d / (b.r + 1)) * exp(-7 * v) * sin(v * 22); at.x += (dx / d / V.cell) * k; at.y += (dy / d / V.cell) * k; }
    if (a.pop) { const u = (t - a.born) / 0.24; if (u < 1) { const e = calm() ? out3(clamp(u)) : max(0, back(clamp(u))); at.sx *= e; at.sy *= e; } }
    if (a.marked <= t) { const u = min(1, (t - a.marked) / 0.12); at.sx *= 1 + 0.1 * u; at.sy *= 1 + 0.1 * u; if (!calm()) at.r = sin(t * 70 + a.x * 3) * 0.09 * u; }
    else if (r.kind(a.p) > 0 && a.die - t < 0.12 && a.die > t && !a.join) { const u = 1 - (a.die - t) / 0.12; at.sx *= 1 + 0.24 * u; at.sy *= 1 + 0.24 * u; }
    if (a.die <= t) { const u = min(1, (t - a.die) / 0.13); if (a.join) { at.a = 0; } else { at.sx *= 1 + 0.32 * u; at.sy *= 1 + 0.32 * u; at.a = 1 - u; } }
  }
  /** Draws a sprite `size` cells wide about a point, squashed towards its foot. */
  function blit(e: HTMLCanvasElement, x: number, y: number, side: number, sx: number, sy: number, rot: number) {
    const d = V.d, k = (side * d) / e.width; if (!rot && sx === 1 && sy === 1) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(e, round((x + shX) * d - (side * d) / 2), round((y + shY) * d - (side * d) / 2)); return; }
    const co = cos(rot), si = sin(rot); c.setTransform(co * sx * k, si * sx * k, -si * sy * k, co * sy * k, (x + shX) * d, (y + shY) * d); c.drawImage(e, -e.width / 2, -e.height / 2);
  }
  let shX = 0, shY = 0;
  function draw() {
    const { W, H, d, cell: C, ox, oy } = V, t = T(); shX = shY = 0; if (fx.shake > 0) { shX = sin(t * 83) * fx.shake * 0.5; shY = cos(t * 71) * fx.shake * 0.5; } V.back.style.transform = shX || shY ? `translate(${(shX * 0.5).toFixed(1)}px,${(shY * 0.5).toFixed(1)}px)` : "";
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W * d, H * d);
    // What lies on the floor.
    for (let i = 0; i < N; i++) {
      if (!L.cells[i]) continue; const x = X(i), y = Y(i);
      if (carpet[i]) { const u = clamp((t - grow[i]) / 0.32), e = u < 1 ? (calm() ? u : max(0, back(u))) : 1; blit(V.thing(`carpet${(i * 7 + floor(i / L.w)) % 3}` as Thing), x, y, C, e, e, 0); }
      if (ink[i]) blit(V.thing("ink"), x, y, C, 1, 1, 0);
      if (i === chosen || i === grab.i) { c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = "rgba(255,240,190,.38)"; c.fillRect(x - C / 2 + 1, y - C / 2 + 1, C - 2, C - 2); }
      if (armed && armed !== "shuffle" && lit(i)) { c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = "rgba(255,236,160,.2)"; c.fillRect(x - C / 2, y - C / 2, C, C); }
    }
    // What stands in the way.
    for (let i = 0; i < N; i++) {
      const what: Thing | null = box[i] ? THING_OF_BOX[min(3, box[i])] : vase[i] ? (vase[i] > 1 ? "vase2" : "vase1") : clam[i] ? (clam[i] === r.OPEN ? "clam_open" : "clam_shut") : vine[i] ? "vine" : null; if (!what) continue;
      const u = t - hitT[i], k = u < 0.4 && !calm() ? exp(-8 * u) * sin(u * 34) : 0, g = vine[i] ? clamp((t - grow[i]) / 0.35) : 1, e = g < 1 ? max(0, back(g)) : 1; blit(V.thing(what), X(i), Y(i) - (k > 0 ? k * C * 0.05 : 0), C, e * (1 + k * 0.1), e * (1 - k * 0.12), k * 0.12);
      if (what === "clam_open") blit(V.thing("pearl"), X(i), Y(i) + C * 0.05, C, 1, 1, 0);
    }
    // The pieces.
    const nudging = nudge && t - nudge.t < 1.5 ? nudge : null;
    for (const a of show.actors) {
      if (a.born > t) continue; pose(a); if (at.a <= 0 || at.sx <= 0) continue;
      if (a === held()) { at.x += grab.dx; at.y += grab.dy; at.sx *= 1.1; at.sy *= 1.1; }
      else if (chosen >= 0 && a === show.slot[chosen] && !calm()) { const k = 1.05 + 0.03 * sin(t * 9); at.sx *= k; at.sy *= k; }
      if (nudging) { const q = a === show.slot[nudging.a] ? 1 : a === show.slot[nudging.b] ? -1 : 0; if (q) { const k = sin(clamp((t - nudging.t) / 1.5) * PI * 4) * 0.09 * q, w = L.w; at.x += ((nudging.b % w) - (nudging.a % w)) * max(0, k * q) * q; at.y += (floor(nudging.b / w) - floor(nudging.a / w)) * max(0, k * q) * q; } }
      const top = show.topOf(clamp(round(at.x), 0, L.w - 1)), x = ox + (at.x + 0.5) * C, y = oy + (at.y + 0.5) * C, e = V.piece2(a.p), side = C * 1.08;
      if (at.y < top - 0.04) { // Still coming in past the frame: show only what is below its edge.
        const cut = top - 0.04 - at.y; if (cut >= 1) continue; const px = (cut * C * d) | 0, w = e.width; c.setTransform(1, 0, 0, 1, 0, 0); if (px < w) c.drawImage(e, 0, px, w, w - px, round(x * d - w / 2), round(y * d - w / 2) + px, w, w - px); continue;
      }
      c.globalAlpha = at.a; blit(e, x, y, side, at.sx, at.sy, at.r);
      const dying = a.die - t, glow = a.die <= t ? 0.9 * at.a : r.kind(a.p) > 0 && dying < 0.12 && !a.join ? 1 - dying / 0.12 : 0; if (glow > 0 && r.movable(a.p) && a.p !== r.DROP) { c.globalAlpha = glow * 0.85; blit(V.pale(a.p), x, y, side, at.sx, at.sy, at.r); }
      c.globalAlpha = 1;
    }
    for (let i = 0; i < N; i++) if (ribbon[i]) blit(V.thing("ribbon"), X(i), Y(i), C, 1, 1, 0);
    if (L.tide) drawWater();
    if (dim > 0.01) { c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = `rgba(6,10,34,${dim.toFixed(3)})`; c.fillRect(ox, oy, L.w * C, L.h * C); for (const a of show.actors) if (a.marked <= t && a.die > t) { pose(a); blit(V.piece2(a.p), ox + (at.x + 0.5) * C, oy + (at.y + 0.5) * C, C * 1.08, at.sx, at.sy, at.r); } }
    if (hint) drawHint(hint, t - hintT);
    for (const q of shapes) if (q.t0 <= t) drawShape(q, clamp((t - q.t0) / (q.t1 - q.t0)));
    fx.draw(c, d, shX * d, shY * d);
    for (const f of fliers) { if (f.t < 0) continue; const q = f.t / FLY, e = q * q * (2.2 - 1.2 * q), mx = (f.x0 + f.x1) / 2 + (f.x0 > f.x1 ? 1 : -1) * 34, my = max(f.y0, f.y1) * 0.55 + min(f.y0, f.y1) * 0.45, x = (1 - e) ** 2 * f.x0 + 2 * (1 - e) * e * mx + e * e * f.x1, y = (1 - e) ** 2 * f.y0 + 2 * (1 - e) * e * my + e * e * f.y1, k = q < 0.2 ? 0.7 + q * 1.4 : 0.98 - (q - 0.2) * 0.55; shX = shY = 0; blit(f.art, x, y, f.size, k, k, sin(q * PI) * 0.35); }
    if (nudging && guide) drawHand(nudging, clamp((t - nudging.t) / 1.5));
    if (banner.on) drawBanner();
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  }
  const lit = (i: number) => { const h = aim; if (armed === "hammer") return r.canHit(s, i) && (h < 0 || h === i); if (h < 0) return true; return armed === "arrow" ? floor(h / L.w) === floor(i / L.w) : h % L.w === i % L.w; };
  let aim = -1; const held = () => (grab.i >= 0 && !grab.far ? show.slot[grab.i] : null);
  function drawShape(q: Shape, u: number) {
    const C = V.cell, d = V.d;
    if (q.k === "lance") {
      const x = q.x0 + (q.x1 - q.x0) * u, y = q.y0 + (q.y1 - q.y0) * u, a = Math.atan2(q.y1 - q.y0, q.x1 - q.x0); blit(V.lance(), x, y, C * 1.15, 1.12, 1, a);
      const far = hypot(x - q.x0, y - q.y0); while (q.seen < far) { const k = far ? q.seen / far : 0; fx.trail(q.x0 + (x - q.x0) * k, q.y0 + (y - q.y0) * k, C * 0.42, "#FFD36A"); if (((q.seen / C) * 3) % 2 < 1) fx.trail(q.x0 + (x - q.x0) * k, q.y0 + (y - q.y0) * k, C * 0.22, "#FFF6D8", "star"); q.seen += C * 0.33; }
    } else if (q.k === "streak") { const im = V.beam("#FFE3A0"), w = q.x1 ? L.w * C : L.h * C, h = C * 0.85 * (1 - u * 0.7); c.globalCompositeOperation = "lighter"; c.globalAlpha = (1 - u) * 0.8; const mx = q.x1 ? V.ox + w / 2 : q.x0, my = q.x1 ? q.y0 : V.oy + w / 2; c.setTransform(d, 0, 0, d, (mx + shX) * d, (my + shY) * d); if (!q.x1) c.rotate(PI / 2); c.drawImage(im, -w / 2, -h / 2, w, h); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; }
    else if (q.k === "beam") { const e = min(1, u * 3), x = q.x0 + (q.x1 - q.x0) * e, y = q.y0 + (q.y1 - q.y0) * e, len = hypot(x - q.x0, y - q.y0), im = V.beam("#C9F6FF"), h = C * 0.34 * (1 + 0.25 * sin(T() * 60 + q.x1)); c.globalCompositeOperation = "lighter"; c.globalAlpha = u < 0.7 ? 0.9 : (1 - u) * 3; c.setTransform(d, 0, 0, d, (q.x0 + shX) * d, (q.y0 + shY) * d); c.rotate(Math.atan2(y - q.y0, x - q.x0)); c.drawImage(im, 0, -h / 2, len, h); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; }
    else if (q.k === "dove") {
      // Up and round first, then straight for its mark.
      const e = inOut(u) * 0.5 + u * u * 0.5, side = q.x1 >= q.x0 ? 1 : -1, bx = q.x0 - side * C * 1.6, by = min(q.y0, q.y1) - C * 1.7, x = (1 - e) ** 2 * q.x0 + 2 * (1 - e) * e * bx + e * e * q.x1, y = (1 - e) ** 2 * q.y0 + 2 * (1 - e) * e * by + e * e * q.y1, flap = calm() ? 1 : 0.86 + 0.16 * sin(T() * 38), dx = 2 * (1 - e) * (bx - q.x0) + 2 * e * (q.x1 - bx);
      blit(V.dove(), x, y, C * 1.5, dx < 0 ? -1 : 1, flap, 0); if (T() * 30 > q.seen) { q.seen = T() * 30 + 1; fx.trail(x, y, C * 0.3, "#FFFFFF"); if (!calm()) fx.put("petal", "#FFFFFF", x, y, 0, 20, C * 0.2, 0.6, 60, 1, 0, 3, 5); }
    } else if (q.k === "word") { const e = u < 0.16 ? (calm() ? 1 : back(u / 0.16)) : 1; c.globalAlpha = u > 0.75 ? (1 - u) * 4 : 1; blit(q.art!, q.x0, q.y0 - out3(u) * C * 0.7, q.art!.width / d, e, e, calm() ? 0 : sin(u * PI) * -0.03); c.globalAlpha = 1; }
    else if (q.k === "comet") { const e = inOut(u), x = q.x0 + (q.x1 - q.x0) * e, y = q.y0 + (q.y1 - q.y0) * e - sin(u * PI) * C * 1.1; fx.trail(x, y, C * 0.5, "#FFD36A"); fx.trail(x, y, C * 0.26, "#FFFFFF", "star"); c.globalCompositeOperation = "lighter"; blit(V.glow(), x, y, C * 1.1, 1, 1, 0); c.globalCompositeOperation = "source-over"; }
    else if (q.k === "ghost") { c.globalAlpha = 1 - u; blit(q.art!, q.x0, q.y0 + (q.y1 - q.y0) * u * u, C * 1.08, 1, 1, 0); c.globalAlpha = 1; }
  }
  function drawWater() {
    const { cell: C, ox, oy, d } = V, w = L.w * C, h = L.h * C, y0 = oy + h - h * clamp(water), t = calm() ? 0 : T(), im = pic("tide"); if (water <= 0.004) return; c.setTransform(d, 0, 0, d, shX * d, shY * d); c.save(); c.beginPath(); c.rect(ox, oy, w, h); c.clip();
    c.fillStyle = waterTo > 0.75 ? "rgba(18,120,160,.34)" : "rgba(22,150,176,.26)"; c.beginPath(); c.moveTo(ox, oy + h); for (let k = 0; k <= 16; k++) c.lineTo(ox + (k / 16) * w, y0 + sin(k * 0.9 + t * 2.4) * C * 0.06); c.lineTo(ox + w, oy + h); c.fill();
    if (im) { const th = C * 0.62, tw = (im.naturalWidth / im.naturalHeight) * th, off = (t * C * 0.35) % tw; c.globalAlpha = 0.62; for (let x = ox - off; x < ox + w; x += tw) c.drawImage(im, x, y0 - th * 0.35 + sin(t * 2) * 1.5, tw + 0.5, th); c.globalAlpha = 1; }
    else { c.strokeStyle = "rgba(240,255,255,.85)"; c.lineWidth = C * 0.07; c.lineCap = "round"; c.beginPath(); for (let k = 0; k <= 16; k++) c.lineTo(ox + (k / 16) * w, y0 + sin(k * 0.9 + t * 2.4) * C * 0.06); c.stroke(); }
    c.restore();
  }
  /** The board darkens and the two pieces to swap glow, lean towards each other and are pointed at. */
  function drawHint([a, b]: [number, number], u: number) {
    const { d, cell: C, ox, oy } = V, still = calm(), k = still ? 0 : max(0, sin((u % 1.5) / 1.5 * PI * 2)) * 0.2, dx = X(b) - X(a), dy = Y(b) - Y(a);
    c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = `rgba(6,10,34,${0.42 * clamp(u * 5)})`; c.fillRect(ox, oy, L.w * C, L.h * C);
    for (const i of a === b ? [a] : [a, b]) {
      const q = show.slot[i]; if (!q) continue; const way = i === a ? k : -k, x = X(i) + dx * way, y = Y(i) + dy * way, big = 1.1 + (still ? 0 : 0.05 * sin(u * 8));
      c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = "rgba(255,236,150,.9)"; c.strokeStyle = "#FFFFFF"; c.lineWidth = 3; c.beginPath(); c.roundRect(X(i) - C / 2 + 1, Y(i) - C / 2 + 1, C - 2, C - 2, C * 0.18); c.fill(); c.stroke(); blit(V.piece2(q.p), x, y, C * 1.08, big, big, 0);
    }
    if (!still) drawHand({ a, b }, (u % 1.5) / 1.5);
  }
  /** A gloved hand that shows the first swipes. */
  function drawHand(n: { a: number; b: number }, u: number) {
    const e = inOut(clamp((u - 0.2) / 0.45)), x = X(n.a) + (X(n.b) - X(n.a)) * e, y = Y(n.a) + (Y(n.b) - Y(n.a)) * e, k = V.cell / 40, d = V.d; c.setTransform(d * k, 0, 0, d * k, (x + V.cell * 0.12) * d, (y + V.cell * 0.1) * d); c.globalAlpha = u < 0.15 ? u / 0.15 : u > 0.8 ? (1 - u) * 5 : 1; c.rotate(-0.35); c.lineJoin = "round"; c.lineCap = "round"; c.fillStyle = "#FFFDF6"; c.strokeStyle = "#3B2413"; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-4, 0); c.quadraticCurveTo(0, -6, 4, 0); c.lineTo(5, 15); c.quadraticCurveTo(10, 11, 13, 16); c.quadraticCurveTo(18, 14, 20, 19); c.quadraticCurveTo(26, 20, 25, 28); c.lineTo(22, 42); c.lineTo(3, 42); c.quadraticCurveTo(-2, 32, -11, 27); c.quadraticCurveTo(-12, 20, -4, 23); c.closePath(); c.fill(); c.stroke(); c.fillStyle = "#EF7A62"; c.beginPath(); c.roundRect(1, 41, 23, 9, 3); c.fill(); c.stroke(); c.globalAlpha = 1;
  }
  /** The ribbon across the board when a level is won, with its star. */
  function drawBanner() {
    const { W, d, cell: C } = V, cy = V.oy + C * L.h * 0.4, cx = V.wide ? V.ox + (C * L.w) / 2 : W / 2, u = banner.t, e = calm() ? 1 : u < 0.4 ? back(clamp(u / 0.4)) : 1, w = min((V.wide ? C * L.w + 60 : W - 12), 430), h = w / 3; c.setTransform(d * max(0.01, e), 0, 0, d, cx * d, cy * d); const im = pic("ribbon_win");
    if (im) c.drawImage(im, -w / 2, -h / 2, w, h); else { c.fillStyle = "#8E1A36"; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * w * 0.36, -h * 0.12); c.lineTo(q * w * 0.5, -h * 0.12); c.lineTo(q * w * 0.45, h * 0.1); c.lineTo(q * w * 0.5, h * 0.32); c.lineTo(q * w * 0.36, h * 0.32); c.fill(); } c.fillStyle = "#F0C055"; c.beginPath(); c.roundRect(-w * 0.41, -h * 0.26, w * 0.82, h * 0.52, 6); c.fill(); c.fillStyle = "#D23552"; c.beginPath(); c.roundRect(-w * 0.41, -h * 0.22, w * 0.82, h * 0.44, 4); c.fill(); }
    if (u > 0.2) V.words(c, banner.text, 0, im ? h * 0.03 : 1, w * 0.088, "#FFFBEA", "#6E1026", 5);
    const q = clamp((u - 0.35) / 0.45), sz = w * 0.27 * (calm() ? 1 : max(0.01, back(q)) + (1 - q) * 1.2), art = V.icon("star", 120); if (q > 0) { c.globalAlpha = min(1, q * 3); shX = shY = 0; blit(art, cx, cy - h * (im ? 0.72 : 0.62), sz, 1, 1, calm() ? 0 : (1 - q) * 1.4 + sin(u * 3) * 0.05); c.globalAlpha = 1; }
  }
  function bars() { barsDirty = false; V.paintBars({ need, moves, mood, hop: calm() ? 0 : hop, bump, tick, kit: home.kit, armed, tide: L.tide ? waterTo : null, daily }); }

  // ---- time -----------------------------------------------------------------------------------

  let nudge: { a: number; b: number; t: number } | null = null, guide = false;
  function wake() { if (!frame && !dead) { if (waiting) { clearTimeout(waiting); waiting = 0; } last = frameNow(); frame = requestAnimationFrame(step); } }
  const moving = () => !show.idle || fx.busy || shapes.length > 0 || fliers.length > 0 || hop > 0 || tick > 0 || bump.some((b) => b > 0) || abs(water - waterTo) > 0.002 || dim > 0.01 || dimTo > 0 || banner.on || grab.i >= 0 || (chosen >= 0 && !calm()) || !!hint || hintWanted || tapped >= 0 || !!later || (!!nudge && T() - nudge.t < 1.5) || T() - settledAt < 0.45;
  const drift: number[][] = [];
  let settledAt = 0, painted = 0, tapped = -1, hintWanted = false;
  function step(now: number) {
    frame = 0; const dt = min(0.1, max(0, now - last) / 1000); last = now;
    if (api.paused || cards.covers || palace.open) { if (!dead) waiting = window.setTimeout(() => { waiting = 0; wake(); }, 200); if (!api.paused) { if (barsDirty) bars(); draw(); if (cards.covers || palace.open) { clearTimeout(waiting); waiting = 0; } } return; }
    const go = dt * speed, busyBefore = !show.idle; show.run(go); fx.step(dt); if (banner.on) banner.t += dt;
    let some = false; for (const q of shapes) if (q.t1 <= T()) { some = true; q.done?.(); q.done = null; } if (some) shapes = shapes.filter((q) => q.t1 > T());
    some = false; for (const f of fliers) { f.t += go; if (f.t >= FLY) { some = true; arrive(f); } } if (some) fliers = fliers.filter((f) => f.t < FLY);
    if (hop > 0) { hop += dt * 3.2; barsDirty = true; if (hop >= 1) hop = 0; } if (tick > 0) { tick += dt * 5; barsDirty = true; if (tick >= 1) tick = 0; }
    for (let j = 0; j < bump.length; j++) if (bump[j] > 0) { bump[j] += dt * 5; barsDirty = true; if (bump[j] >= 1) bump[j] = 0; }
    water += (waterTo - water) * min(1, dt * 3.5); if (abs(water - waterTo) <= 0.002) water = waterTo; dim += (dimTo - dim) * min(1, dt * 14); if (!dimTo && dim < 0.011) dim = 0;
    if (busyBefore && show.idle) settledAt = T();
    if (tapped >= 0 && mayMove()) { const i = tapped; tapped = -1; if (armed) useBooster(armed, i); }
    if (hint && T() - hintT > 9) { hint = null; rested = false; }
    if (hintWanted && show.idle && !fliers.length) giveHint();
    if (later && performance.now() - later.t > 260) later = null; if (later && ready(later.a, later.b)) { const q = later; later = null; act(q.a, q.b, q.t); }
    if (show.idle && !fliers.length && !over) rest();
    if (barsDirty && (now - painted > 30 || show.idle && !moving())) { painted = now; bars(); } draw();
    if (moving() || barsDirty) wake(); else { rested = true; plotNudge(); }
  }
  /** All is still: show exactly what the rules say, then see whether the level is over. */
  function rest() {
    if (rested && T() - settledAt > 0.05) return; box = [...s.box]; vase = [...s.vase!]; clam = [...s.clam!]; vine = [...s.vine!]; ink = [...s.lawn]; ribbon = [...s.chain]; carpet = [...s.grass];
    if (need.some((n, k) => n !== s.need[k])) { L.goals.forEach(([k]) => { if (need[k] !== s.need[k]) drift.push([k, need[k], s.need[k]]); }); need = [...s.need]; barsDirty = true; } onWay.fill(0); if (s.tide !== undefined && waterTo !== s.tide) { waterTo = s.tide; barsDirty = true; }
    if (r.won(s)) win(); else if (r.lost(L, s)) lose();
  }
  function plotNudge() {
    clearTimeout(idleTimer); if (over || cards.covers || palace.open || hint || armed) return; const first2 = !daily && api.level <= 2 && s.moves === L.moves;
    if (nudges >= 3 && !first2) return; idleTimer = window.setTimeout(() => { if (dead || over || api.paused || cards.covers || palace.open || !show.idle || grab.i >= 0) return; const m = first2 ? r.best(L, s) : r.moves(L, s)[0]; if (!m || m[1] < 0) return; nudges++; guide = first2; nudge = { a: m[0], b: m[1], t: T() }; wake(); }, first2 ? 900 : 7000);
  }

  // ---- the course of a level ------------------------------------------------------------------

  const keep = () => api.save({ v: 1, s, log, undone, paid } satisfies Saved);
  function refresh() { show.place(s.p); dimTo = 0; grab.i = -1; shapes = []; fliers = []; fx.clear(); onWay.fill(0); box = [...s.box]; vase = [...s.vase!]; clam = [...s.clam!]; vine = [...s.vine!]; ink = [...s.lawn]; ribbon = [...s.chain]; carpet = [...s.grass]; need = [...s.need]; moves = s.moves; waterTo = s.tide ?? 0; hint = nudge = later = null; hintWanted = false; tapped = -1; chosen = -1; barsDirty = true; rested = false; }
  const live = () => !over && !cards.covers && !palace.open && !r.won(s) && !r.lost(L, s), mayMove = () => live() && T() >= show.open;
  /** The rules are always ahead of the picture, so a move may be made anywhere the board has already come to rest, while matches elsewhere still play out. */
  const ready = (a: number, b: number) => live() && show.busy[a] <= T() && (b < 0 || show.busy[b] <= T());
  /** Something close to these two is still on its way down. */
  const unsettled = (a: number, b: number) => [a, b].some((i) => { const u = i % L.w, v = floor(i / L.w); for (let y = max(0, v - 2); y <= min(L.h - 1, v + 2); y++) for (let x = max(0, u - 2); x <= min(L.w - 1, u + 2); x++) if (show.busy[y * L.w + x] > T()) return true; return false; });
  /** Swaps a and b, or sets off the special at a when b is -1. */
  function act(a: number, b: number, since = performance.now()) {
    if (over) return; nudge = null; const wait = () => { if (performance.now() - since < 260) later = { a, b, t: since }; else later = null; wake(); }; if (!ready(a, b)) { wait(); return; }
    const gx = grab.i === a ? grab.dx : 0, gy = grab.i === a ? grab.dy : 0;
    if (b >= 0 && !r.legal(L, s.p, a, b, s.chain)) { if (unsettled(a, b)) { wait(); return; } if (r.movable(s.p[a]) && !s.chain[a] && r.near(L, a, b) && r.movable(s.p[b]) && !s.chain[b]) show.swap(a, b, false, gx, gy); else hitT[a] = T(); snd.nope(); api.buzz(8); wake(); return; }
    if (b < 0 && !r.canTap(s, a)) return;
    const both = b >= 0 && r.kind(s.p[a]) > 0 && r.kind(s.p[b]) > 0, old = s; log = [...log, { s: old, used: null }].slice(-3); hint = null; chosen = -1; rested = false; nudges = 0;
    const [t, steps] = r.play(L, old, a, b); s = t; keep(); moves = s.moves; tick = 0.001; barsDirty = true; armedNow = null; if (b >= 0) { show.swap(a, b, true, gx, gy); snd.swap(); }
    if (both) { snd.gather(); gather(a, b); } show.plan(steps, (b >= 0 ? 0.125 : 0.02) + (both ? 0.16 : b < 0 || r.kind(old.p[a]) > 0 || r.kind(old.p[b]) > 0 ? 0.07 : 0)); tools(); wake();
    if (!L.tide && s.moves === 5 && !r.won(s)) { say("Five moves left. Let's make them good ones."); feel("worried", 2400); }
  }
  /** Light drawn in before two specials go off together. */
  function gather(a: number, b: number) { if (calm()) return; const x = (X(a) + X(b)) / 2, y = (Y(a) + Y(b)) / 2, C = V.cell; for (let k = 0; k < 16; k++) { const q = (k / 16) * PI * 2, R = C * 2.2; fx.put("spark", "#FFF2C0", x + cos(q) * R, y + sin(q) * R, -cos(q) * R * 4.2, -sin(q) * R * 4.2, C * 0.36, 0.24, 0, 0.2); } dimFor(0.22, 0.3); }
  function useBooster(k: InLevel, i: number) {
    if (!mayMove() || home.kit[k] <= 0) return false; const [t, steps] = r.boost(L, s, k, i); if (!steps.length) { snd.nope(); return false; }
    log = [...log, { s, used: k }].slice(-3); s = t; home.kit[k]--; save(home); keep(); armed = null; aim = -1; armedNow = k; hint = null; rested = false; barsDirty = true; api.buzz(16);
    if (k === "hammer") shape("ghost", T(), 0.16, X(i) + V.cell * 0.3, Y(i) - V.cell * 1.3, X(i), Y(i) - V.cell * 0.4, 0, V.icon("hammer", V.cell * 1.08)); show.plan(steps, k === "hammer" ? 0.13 : 0.03); tools(); wake(); return true;
  }
  /** Shows a good move, over and over, until something is touched. Only counted once there is one to show. */
  function giveHint() {
    hintWanted = false; if (!live()) return; const m = r.best(L, s) ?? r.moves(L, s)[0]; if (!m) return; hint = [m[0], m[1] < 0 ? m[0] : m[1]]; hintT = T(); nudge = null; clearTimeout(idleTimer); api.sound("hint"); api.hinted(); wake();
  }
  function tools() {
    api.status(L.tide ? "tide level" : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length || over || palace.open, act: () => { if (over || !log.length || cards.covers || palace.open) return; const q = log.at(-1)!; log = log.slice(0, -1); s = q.s; if (q.used) { home.kit[q.used]++; save(home); } undone = true; refresh(); water = waterTo; api.sound("undo"); keep(); tools(); wake(); } },
      { icon: "hint", label: "Hint", off: over || palace.open, act: () => { if (over || palace.open) return; if (cards.covers && !cards.press()) return; hintWanted = true; wake(); } },
    ]);
  }
  const PRAISE = ["Oh, beautifully done!", "The palace thanks you.", "That was a joy to watch.", "Look at you go!", "I felt the sea applaud."];
  function win() {
    if (over) return; over = true; armed = null; later = null; clearTimeout(idleTimer); const spare = L.tide ? round((1 - (s.tide ?? 0)) * 10) : s.moves, perfect = !undone && (L.tide ? (s.tide ?? 1) < 0.45 : spare >= max(3, L.moves * 0.22)), fresh = !daily && api.level > home.best && !paid; let gifts: Kit[] | null = null;
    if (!daily && !paid) { home.streak++; if (fresh) { home.best = api.level; if (floor(home.best / CHEST) > home.chests) { gifts = chest(home.chests); home.chests = floor(home.best / CHEST); for (const k of gifts) home.kit[k] = min(99, home.kit[k] + 1); } } save(home); paid = true; }
    keep(); feel("cheer", 99999); say(PRAISE[api.level % PRAISE.length]); snd.star(); fx.confetti(V.W, V.H, 26); tools();
    const [t, steps] = r.finale(L, s); s = t; comets = true; const start = show.now + 0.4;
    if (steps.length) {
      word(spare > 1 ? `${spare} to spare!` : "Fireworks!", V.W / 2, V.oy + V.cell * L.h * 0.45);
      show.cue(start, () => {
        // Every spare move flies out of the counter and turns a piece into a lance.
        const m = V.moves, mx = m.x + m.w / 2, my = m.y + m.h / 2, when = show.plan(steps, 0.45, 0.12); let k = 0; speed = clamp((show.end - show.now) / 2.4, 1.15, 7);
        steps.forEach((st, j) => { const i = st.turned?.[0]?.[0]; if (i === undefined) return; const n = k++; show.cue(max(show.now, when[j] - 0.3), () => { snd.whistle(n); shape("comet", T(), 0.38, mx, my, X(i), Y(i)); }); });
      });
    }
    const finish = () => { if (dead) return; if (!show.idle || shapes.length || fliers.length) { show.cue(show.now + 0.12, finish); wake(); return; } speed = 1; comets = false; moves = 0; banner.on = true; banner.t = 0; banner.text = daily ? "Today's level done" : `Level ${api.level} complete`; snd.win(); music.duck(4.6); dimTo = 0.42; sky(); window.setTimeout(done, calm() ? 1000 : 1700); wake(); };
    show.cue(start + 0.1, finish); wake();
    let finished = false; skip = () => { if (banner.t > 0.5) done(); };
    const done = () => { if (dead || finished) return; if (api.paused) { window.setTimeout(done, 300); return; } finished = true; const end = () => { if (dead) return; api.end({ won: true, perfect, picture: "./queen/mari_cheer.webp", text: fresh ? "A star for the palace." : undefined, figures: L.tide ? [["Water held at", `${round((1 - spare / 10) * 100)}%`]] : [["Moves left", `${spare}`], ["Moves used", `${L.moves - spare}`]] }); };
      if (gifts) cards.chest(gifts.map((k) => ({ k, name: NAMES[k], art: V.icon(k, 72) })), end); else end(); };
  }
  /** Fireworks over the board while the ribbon is up. */
  function sky() { for (let k = 0; k < (calm() ? 2 : 9); k++) window.setTimeout(() => { if (dead || api.paused) return; fx.firework(V.W * (0.15 + Math.random() * 0.7), V.H * (0.12 + Math.random() * 0.4), min(V.W, V.H) * (0.13 + Math.random() * 0.09), k); if (k % 2) snd.box(0); wake(); }, k * 210); fx.confetti(V.W, V.H, 80); }
  function lose() {
    if (over) return; over = true; const streak = home.streak; later = null; clearTimeout(idleTimer); if (!daily) { home.streak = 0; save(home); } feel("worried", 99999); snd.lose(); music.duck(2.4); tools(); keep(); const left = L.goals.reduce((a, [k]) => a + max(0, s.need[k]), 0);
    say(L.tide ? "My shoes are wet! Shall we push it back?" : left <= 6 ? "So near! I could almost touch it." : "Never mind. The sea is patient, and so are we.");
    window.setTimeout(() => { if (dead) return; api.end({ won: false, picture: "./queen/mari_worried.webp", title: L.tide ? "The tide came in" : "Out of moves", text: `${left} more to go.`, more: { label: L.tide ? "Push the tide back" : "Five more moves", act: () => { over = false; if (L.tide) s = { ...s, tide: 0.55 }; else s = { ...s, moves: s.moves + 5 }; if (!daily) { home.streak = streak; save(home); } moves = s.moves; waterTo = s.tide ?? 0; rested = false; barsDirty = true; feel("happy", 100); keep(); tools(); wake(); } } }); }, 1300);
  }

  // ---- cards and the palace -------------------------------------------------------------------

  const say = (text: string) => { const q = V.queen; cards.say(text, V.wide ? { x: q.x + q.w * 0.75, y: q.y + 4, w: min(240, V.W - q.x - q.w * 0.75 - 8) } : V.tall ? { x: q.x + q.w * 0.97, y: V.goals.y + V.goals.h + 16, w: min(250, V.W - q.x - q.w - 8) } : { x: q.x + q.w * 0.92, y: max(2, V.goals.y - 30), w: min(270, V.W - q.x - q.w - 8) }); };
  const palace = new Palace(api, () => home, { spent: () => { save(home); barsDirty = true; }, gift: (n) => api.reward(4, n, V.W / 2, V.H / 2), close: () => { if (V.room !== palaceNow(home).room) { V.room = palaceNow(home).room; V.paintBack(); } levelCard(); } });
  /** Something new on this board that Marigold should explain. */
  const NEW: [string, () => boolean, string][] = [
    ["box", () => L.boxes.some(Boolean), "Hat boxes! Make a match beside one to knock a layer off."], ["ink", () => L.lawn.some(Boolean), "Someone spilled the ink. Match on top of it to wipe it up."], ["ribbon", () => L.chains.some(Boolean), "A ribbon holds its piece still. Match that piece and the bow comes undone."], ["tide", () => !!L.tide, "The tide is rising! No move limit here. Every piece you clear pushes the water back."],
    ["carpet", () => L.grass.some(Boolean), "Marigold carpet! Match on it and it spreads to the other tiles you matched."], ["vase", () => !!L.vases?.some(Boolean), "Vases take two hits. Match beside them, or use a special."], ["clam", () => !!L.clams?.some(Boolean), "Clams open and close with every move. Match beside an open one to take its pearl."], ["vine", () => !!L.vines?.some(Boolean), "Vines creep a little after every move, unless you cut one. Match beside them."], ["drop", () => !!L.drops?.some(Boolean), "My tea trolley! Clear what is under it, so it rolls out at the bottom."],
  ];
  const HELLO = ["Ready when you are.", "Shall we?", "I put the kettle on. No hurry.", "Two specials side by side? Swap them. Trust me.", "A square of four makes a dove. She finds what we need.", "I like this one.", "Five in a line, and the mirror orb is yours.", "The gulls are watching. Show them."];
  function line() { for (const [k, on, text] of NEW) if (!home.met.includes(k) && on()) { home.met.push(k); save(home); return text; } if (L.hard) return "This one is a tangle. Take your time with it."; return HELLO[api.level % HELLO.length]; }
  let lineNow = "";
  function levelCard() {
    if (daily) { begin(); return; } lineNow ||= line(); const free = streakGift(home.streak), tiles: Tile[] = BEFORE.map((k) => ({ k, name: NAMES[k], art: V.icon(k, 64), n: home.kit[k], on: picked.has(k), free: free.includes(k) }));
    cards.level({ level: api.level, hard: L.hard, tide: !!L.tide, moves: L.moves, line: lineNow, goals: L.goals.map(([k, n]) => ({ art: V.icon(k, 56), n, name: GOAL_WORD[k] })), tiles, streak: home.streak, stars: stars(home), toChest: CHEST - (home.best % CHEST), pick: (k) => { if (picked.has(k)) picked.delete(k); else if (home.kit[k] > 0) picked.add(k); else { buy(k, levelCard); return; } snd.lift(); levelCard(); }, palace: () => { cards.close(); palace.show(); }, play: begin });
  }
  function buy(k: Kit, then: () => void) {
    cards.buy({ name: NAMES[k], art: V.icon(k, 84), price: PRICE[k], have: wallet(), yes: () => { if (pay(PRICE[k])) { home.kit[k]++; save(home); snd.gift(); barsDirty = true; } else snd.nope(); cards.close(); then(); wake(); }, no: () => { cards.close(); then(); wake(); } });
  }
  function begin() {
    cards.close(); snd.start(); const free = streakGift(home.streak), list: Before[] = daily ? [] : [...picked, ...free]; for (const k of picked) home.kit[k] = max(0, home.kit[k] - 1); picked = new Set(); save(home); let made: [number, number][] = [];
    if (list.length) { const [t, m] = r.starters(L, s, list); s = t; made = m; const plain = [...s.p]; for (const [i] of m) plain[i] = L.colours[i % L.colours.length]; show.place(plain); } else show.place(s.p);
    keep(); barsDirty = true; rested = false; if (!calm()) show.dropIn(); const t0 = show.end + 0.12;
    // Starters arrive one by one, from the queen's hand.
    made.forEach(([i, p], k) => { const t = t0 + k * 0.2, q = V.queen; show.cue(t, () => { snd.whistle(k * 2); shape("comet", T(), 0.36, q.x + q.w * 0.7, q.y + q.h * 0.6, X(i), Y(i)); feel("cheer", 1200); }); show.cue(t + 0.36, () => { const a = show.slot[i]; if (a) { a.p = p; a.pop = true; a.born = T(); } fx.flash(X(i), Y(i), V.cell, "#FFF3C0"); fx.stars(X(i), Y(i), V.cell, 9); snd.made(r.kind(p)); }); show.open = show.end = max(show.end, t + 0.45); });
    if (!daily && lineNow) show.cue(show.end, () => {}); tools(); wake();
  }

  // ---- touch ----------------------------------------------------------------------------------

  const el = V.top, spot = (e: PointerEvent): [number, number] => { const q = el.getBoundingClientRect(); return [e.clientX - q.x, e.clientY - q.y]; };
  const press = (e: PointerEvent) => {
    if (api.paused) return; grab.i = -1; /* the newest finger counts */ const [x, y] = spot(e); cards.hush(); later = null; tapped = -1; nudge = hint = null; hintWanted = false; clearTimeout(idleTimer);
    if (over) { if (comets) speed = 14; if (banner.on) skip(); wake(); return; }
    for (const q of V.spots) if (inside(q, x, y, 2)) { if (!show.idle && (!home.kit[q.k] || q.k === "shuffle")) return; if (!home.kit[q.k]) { armed = null; buy(q.k, () => {}); return; } if (q.k === "shuffle") { useBooster("shuffle", 0); return; } armed = armed === q.k ? null : q.k; aim = -1; snd.lift(); barsDirty = true; if (armed) say(armed === "hammer" ? "Tap one thing to knock it out." : armed === "arrow" ? "Tap a row to sweep it." : "Tap a column to sweep it."); wake(); return; }
    if (inside(V.queen, x, y)) { say(HELLO[floor(T() * 7) % HELLO.length]); feel("talk", 1800); wake(); return; }
    const i = V.hit(x, y); if (i < 0) { armed = null; chosen = -1; barsDirty = true; wake(); return; }
    if (armed) { aim = i; if (live() && !mayMove()) { tapped = i; wake(); return; } useBooster(armed, i); wake(); return; }
    try { el.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ }
    grab.i = i; grab.id = e.pointerId; grab.x = x; grab.y = y; grab.dx = grab.dy = 0; grab.far = false; if (r.movable(s.p[i]) && !s.chain[i]) snd.lift(); wake();
  };
  const drag = (e: PointerEvent) => {
    if (grab.i < 0 || e.pointerId !== grab.id || grab.far) return; const [x, y] = spot(e), dx = (x - grab.x) / V.cell, dy = (y - grab.y) / V.cell, across = abs(dx) > abs(dy), d = across ? dx : dy, a = grab.i, u = a % L.w, v = floor(a / L.w), tu = u + (across ? Math.sign(d) : 0), tv = v + (across ? 0 : Math.sign(d)), good = tu >= 0 && tu < L.w && tv >= 0 && tv < L.h, b = tv * L.w + tu;
    // The piece follows the finger a little, then the swap takes over.
    const pull = r.movable(s.p[a]) && !s.chain[a] && show.busy[a] <= T() ? clamp(d, -0.3, 0.3) : 0; grab.dx = across ? pull : 0; grab.dy = across ? 0 : pull; if (abs(d) < 0.25) return;
    grab.far = true; if (good && L.cells[b]) { chosen = -1; act(a, b); } grab.dx = grab.dy = 0;
  };
  const lift = (e: PointerEvent) => {
    if (grab.i < 0 || e.pointerId !== grab.id) return; if (e.type !== "pointercancel") drag(e); /* a quick flick may end before it was seen to move */ const i = grab.i, moved = grab.far; grab.i = -1; grab.dx = grab.dy = 0; wake(); if (moved || e.type === "pointercancel") return;
    if (chosen >= 0 && chosen !== i && r.near(L, chosen, i)) { const a = chosen; chosen = -1; act(a, i); return; }
    if (r.canTap(s, i)) { chosen = -1; act(i, -1); return; } chosen = chosen === i || !r.movable(s.p[i]) || s.chain[i] ? -1 : i;
  };
  el.addEventListener("pointerdown", press); el.addEventListener("pointermove", drag); el.addEventListener("pointerup", lift); el.addEventListener("pointercancel", lift);

  // ---- begin ----------------------------------------------------------------------------------

  const music = new Music(); let tuneNow: Tune | "" = "", hurried = false;
  /** The palace has a calm tune; levels take turns between two brighter ones. */
  const tune = () => { const t: Tune = palace.open ? "palace" : L.tide || api.level % 2 === 0 ? "shore" : "level"; if (t === tuneNow) return; const was = tuneNow; music.play(tuneNow = t); if (was === "palace" || t === "palace") tools(); };
  loadClips();
  function relay() { V.layout(); V.paintBack(); barsDirty = true; bars(); draw(); }
  let soon = 0; const stopWatching = onPicture((name: Picture) => { if (dead) return; if (name.startsWith("room") || name === "logo") return; clearTimeout(soon); soon = window.setTimeout(() => { if (dead) return; freshen(); V.fresh(); V.paintBack(); barsDirty = true; bars(); draw(); if (cards.covers === "level") levelCard(); }, 60); });
  show.place(s.p); relay(); tools();
  void document.fonts.load("400 20px w-lilita").then(() => { if (!dead) { barsDirty = true; bars(); } }).catch(() => {});
  void fetchAll([...BOARD, "btn", `backdrop${V.room}` as Picture, "star"]).then(() => { if (!dead) void fetchAll(["mari_happy", "mari_talk", "mari_cheer", "mari_worried", ...(["fx_flash", "fx_ring", "fx_spark", "fx_petal", "fx_shard", "fx_smoke", "fx_beam", "fx_drop", "ribbon_win", "btn", "btn_gold"] as Picture[])]); });
  if (isNew && !daily) { if (stars(home) > 0) palace.show(); else levelCard(); } else if (isNew) begin(); else wake();
  tune(); const tuneTimer = window.setInterval(() => { loadClips(); tune(); const close = !L.tide && !over && s.moves <= 5 && s.moves < L.moves; if (close !== hurried) music.hurry(hurried = close); }, 300);
  void IN_LEVEL; void GOAL_ART;

  return {
    destroy() { dead = true; cancelAnimationFrame(frame); for (const t of [waiting, idleTimer, moodTimer, soon]) clearTimeout(t); stopWatching(); clearInterval(tuneTimer); music.destroy(); cards.destroy(); palace.destroy(); V.destroy(); },
    resize() { relay(); palace.resize(); if (cards.covers === "level") levelCard(); wake(); },
    relook() { relay(); palace.resize(); if (cards.covers === "level") levelCard(); wake(); },
    peek: () => ({ clock: T() + banner.t, need, true: s.need, moves, trueMoves: s.moves, w: L.w, h: L.h, goals: L.goals, p: s.p, shown: show.slot.map((a) => a?.p ?? null), at: s.p.map((_, i) => [X(i), Y(i)]), free: s.p.map((_, i) => ready(i, -1)), idle: show.idle && !fliers.length, hint, later: !!later, drift, banner: banner.on, kit: home.kit, spots: V.spots, music: music.playing, best: r.moves(L, s), over }),
    demo(): Gesture | null {
      const p = cards.target() ?? (palace.open ? palace.target() : null); if (p) return [p]; if (cards.covers || palace.open) return null;
      if (!mayMove() || !show.idle || fliers.length) return null; const m = r.best(L, s); if (!m) return null; const a: [number, number] = [X(m[0]), Y(m[0])]; if (m[1] < 0) return [a]; const b: [number, number] = [X(m[1]), Y(m[1])]; return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b];
    },
  };
}
