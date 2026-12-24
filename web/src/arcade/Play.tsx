// The shell around every arcade game: bars, sheets, gems and progress.
import { signal, useSignal } from "@preact/signals";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { DIAMOND, ramps } from "../art";
import { Core } from "../core";
import * as m from "../model";
import { Gem, Icon, IconButton, Main, num, plural, schemeFor, Sheet, toolIcons } from "../parts";
import * as a from "./arcade";
import { Fx } from "./fx";
import { type Event, tokens, track, useToken } from "./goals";
import { Gallery, LevelMap, Stars } from "./Map";
import { Filling, RockSheet } from "./Rock";
import { guard, tellError } from "./clock";
import { note, sampleRate, setCharacter, tone } from "./synth";
import { letter, smallFace, styles, worldNow, worldPicture } from "./worlds";
import type { Api, End, Gesture, Handle, Meta, Power, Tool } from "./types";

export const fx = new Fx();
/** Rescues that can be bought in one attempt. After that the level is lost, however many gems there are. */
export const BUYS = 2;
/** The price of a hint once the free ones are used: it doubles each time. */
export const hintPrice = (bought: number) => 20 * 2 ** bought;
const hintRule = ([free, most]: [number, number]) => `${free ? `${free === 1 ? "One hint is" : `${free} hints are`} free. ` : ""}${free ? "More cost" : "A hint costs"} gems, up to ${most} a day on one puzzle.`;
/** For every star a replay adds. Replays pay nothing else, so easy levels are no gem farm. */
export const STAR = 5;
/** Extra gems for clearing a level the first time: the higher, the more. */
export const bonusFor = (level: number) => Math.min(20, Math.floor(level / 10));
/** The least a first win pays, for games with few moves. */
const LEAST = 8;
/** Every tenth level pays double. */
export const rush = (mode: Meta["mode"], level: number) => mode === "levels" && level % 10 === 0;
/** Moves quests along and says so when one is done. */
export function tell(e: Event) { const done = track(m.today(), e); if (!a.arcade.value.quiet) done.forEach((t, i) => setTimeout(() => { fx.say(`Quest done: ${t}`, innerWidth / 2, innerHeight * 0.2, 4); m.play("surge", 0.6); }, i * 900)); }
/** For the tests: the running game, if any. */
export const running: { handle: Handle | null; host: HTMLElement | null; ended: End | null; end?: Api["end"] } = { handle: null, host: null, ended: null };
export const demo = (): Gesture | null => {
  const g = running.handle?.demo() ?? null, r = running.host?.getBoundingClientRect();
  return g && r ? g.map(([x, y]) => [x + r.x, y + r.y]) : null;
};
const daily = signal(false);
export function playDaily(id: string) { if (id === "mahjong") { m.playDaily(m.today()); return; } daily.value = true; m.openGame(id); }
export function playGame(id: string) { daily.value = false; m.openGame(id); }

const CAP = 60;
/** Second chances in one attempt at a level. */
export const CHANCES = 2;
/** What the next rescue costs in gems once those are gone: 30, 60, 120 and so on. */
export const price = (spent: number, free = CHANCES) => 40 * 2 ** Math.max(0, spent - free);
export const MEDALS = ["Bronze", "Silver", "Gold", "Crystal"], MEDAL_GEMS = [10, 25, 60, 150], MEDAL_TINT = [5, 7, 4, 6];

export function Play({ meta }: { meta: Meta }) {
  const host = useRef<HTMLDivElement>(null), counter = useRef<HTMLSpanElement>(null), over = useRef<HTMLDivElement>(null), broke = useRef(0);
  const variant = useSignal(a.variantOf(meta)), round = useSignal(0);
  const score = useSignal<number | null>(null), extra = useSignal(0), status = useSignal(""), notice = useSignal(""), tools = useSignal<Tool[]>([]), power = useSignal<Power | null>(null), charge = useSignal(0), opening = useSignal(false), map = useSignal(false), gallery = useSignal(false), replay = useSignal(0), stars = useSignal(0), left = useSignal(CHANCES), cost = useSignal(0), gems = useSignal(0), ended = useSignal<End | null>(null), menu = useSignal(false), help = useSignal(!a.arcade.value.seen.includes(meta.id)), failed = useSignal(false);
  const isDaily = daily.value, key = a.runKey(meta.id, variant.value), run = a.runOf(key), record = useSignal(false);
  const level = isDaily ? 12 : run.level, haul = useRef<number[]>([]), shownLevel = useRef(level);

  useLayoutEffect(() => {
    const box = host.current!, h = document.createElement("div"), day = m.today(), v = variant.value, k = a.runKey(meta.id, v), start = a.runOf(k);
    h.className = "arena"; box.replaceChildren(h);
    score.value = null; status.value = notice.value = ""; tools.value = []; power.value = null; charge.value = replay.value > 0 && !isDaily && replay.value < start.level ? 0 : start.charge ?? 0; ended.value = null; gems.value = extra.value = 0; record.value = false; failed.value = false; haul.current = Core.gemNames.map(() => 0);
    const own = meta.chances ?? CHANCES, buys = meta.category === "arcade" ? 1 : BUYS; let medals = start.medals ?? 0;
    const mode = a.modeOf(meta, v), again = !isDaily && replay.value > 0 && replay.value < start.level, lv = isDaily ? 12 : again ? replay.value : start.level; stars.value = 0; shownLevel.current = lv;
    // Endless and versus games get a fresh deal each round; numbered levels are fixed.
    const puzzle = isDaily ? `${meta.id} ${v} day ${day}` : mode === "levels" ? `${meta.id} ${v} ${lv}` : `${meta.id} ${v} round ${start.plays}`;
    const saveKey = isDaily ? `${k}@daily` : again ? `${k}@again` : k, kept = a.runOf(saveKey).state;
    const double = !isDaily && rush(mode, lv) ? 2 : 1, same = kept?.key === puzzle;
    const old = a.runOf(saveKey).tally, mine = old?.key === puzzle ? old : null, [free, most] = meta.hints ?? [3, 6], paying = !again && !(isDaily && a.doneOn(day).includes(meta.id));
    let hints = mine?.day === day ? mine.hints : 0, board: unknown = same ? kept.data : null, asked = "";
    // A game that broke is started again from its last save; if it breaks again soon after, that save is no good and goes.
    const mend = () => { if (!alive || finished) return; const now = Date.now(), bad = now - broke.current < 20000; broke.current = now; if (bad) a.setRun(saveKey, { state: undefined }, true); fx.say(bad ? "Fresh start" : "Back on track", innerWidth / 2, innerHeight * 0.3, 4); round.value++; };
    let alive = true, handle: Handle | null = null, given = mine?.given ?? 0, helped = !!(same && kept.hint) || !!mine?.helped, undone = !!(same && kept.undo), spent = same ? (kept.spent ?? 0) : 0, touched = false, raw: Tool[] = [], finished = false, best = start.best;
    const uses: Record<string, number> = same ? { ...kept.uses } : {};
    /** Buttons as the player sees them: counted where the game sets a limit. */
    const jot = () => a.setRun(saveKey, { tally: { key: puzzle, given, hints, day, helped } }), due = () => (hints < free ? 0 : hintPrice(hints - free));
    const show = () => { tools.value = raw.map((x) => {
      if (x.icon === "hint") { const token = due() > 0 && tokens().hint > 0; return { ...x, label: hints < free ? `Hint ${free - hints}` : hints < most ? (token ? `Hint · token ${tokens().hint}` : "Hint") : "Hint 0", cost: hints < most && !token ? due() : 0, off: x.off || hints >= most, act: () => { if (hints >= most) return; if (token || m.wallet() >= due()) x.act(); else { m.play("blocked"); fx.say(`A hint costs ${due()} gems`, innerWidth / 2, innerHeight * 0.8, 4); } } }; }
      const limit = meta.limits?.[x.icon], left = limit === undefined ? Infinity : limit - (uses[x.icon] ?? 0);
      if (x.icon !== "undo" && limit === undefined) return x;
      return { ...x, label: limit === undefined ? x.label : `${x.label} ${Math.max(0, left)}`, off: x.off || left <= 0, act: () => {
        if (left <= 0) return;
        if (x.icon === "undo") undone = true;
        // Only a press that did something counts.
        if (limit !== undefined) { touched = false; uses[x.icon] = (uses[x.icon] ?? 0) + 1; x.act(); if (!touched) uses[x.icon]--; show(); } else x.act();
      } };
    }); };
    const at = (x: number, y: number) => { const r = h.getBoundingClientRect(); return [r.x + x, r.y + y] as const; };
    const s = () => m.profile.value.settings;
    setCharacter(meta.id, meta.category);
    const api: Api = {
      host: h, level: lv, variant: v, daily: isDaily, best, random: a.seeded(puzzle), saved: same ? kept.data : null,
      get width() { return h.clientWidth; }, get height() { return h.clientHeight; },
      get chances() { return Math.max(0, own - spent); },
      get paused() { return document.hidden || !!h.closest("[inert]"); },
      tone(n, pitch, gain) { if (alive) tone(n, pitch, gain); }, note(n, ms, gain) { if (alive) note(n, ms, gain); },
      chance() { if (spent >= own) return false; spent++; return true; },
      hinted() {
        if (!alive) return;
        const now = JSON.stringify(board); if (asked === now) return;
        if (due() && !useToken("hint")) m.pay(due());
        asked = now; hints++; helped = true; jot(); show();
      },
      press(icon) { const t = tools.value.find((x) => x.icon === icon); if (t && !t.off) t.act(); },
      save(data) { touched = true; board = data; if (alive && !finished) a.setRun(saveKey, { state: { key: puzzle, data, hint: helped, undo: undone, spent, uses: { ...uses } } }); },
      score(n) { if (!alive) return; score.value = n; if (n > best && mode === "endless") { if (start.plays > 0 && best > 0 && !record.value) { record.value = true; fx.say("New best!", innerWidth / 2, innerHeight * 0.3, 4); m.play("surge", 0.7); } best = n; a.setRun(k, { best: n }); }
        // Each medal pays once, however often it is passed.
        while (mode === "endless" && meta.medals && medals < 4 && n >= meta.medals[medals]) { const i = medals++, g = MEDAL_TINT[i]; a.setRun(k, { medals }, true); haul.current[g] += MEDAL_GEMS[i]; m.addGems(g, MEDAL_GEMS[i]); tell({ type: "gems", n: MEDAL_GEMS[i] }); fx.say(`${MEDALS[i]} medal! +${MEDAL_GEMS[i]}`, innerWidth / 2, innerHeight * 0.24, g); fx.burst(innerWidth / 2, innerHeight * 0.24, g, 1.6); m.play("diamond"); m.buzz(24); } },
      status(t) { if (alive) status.value = t; }, notice(t) { if (alive) notice.value = t; }, tools(t) { if (alive) { raw = t; show(); } },
      power(p) { if (alive) power.value = p && { ...p, act: () => { if (charge.value < p.need) return; let spent = false; p.act(() => { if (spent || !alive) return; spent = true; charge.value = 0; a.setRun(k, { charge: 0 }); m.play("surge", 0.8); m.buzz(20); }); } }; },
      burst(x, y, g, p = 1) { if (alive) fx.burst(...at(x, y), g, p); },
      reward(g, one, x, y) { const n = one * double, take = Math.min(n, CAP * double - given); if (!alive || !paying || take <= 0) return; given += take; jot();
        // Endless games have no finish, so a good long round counts as a win.
        if (mode === "endless" && given >= 10 && given - take < 10) tell({ type: "win", id: meta.id, category: meta.category, clean: !helped });
        haul.current[g] += take; m.addGems(g, take); tell({ type: "gems", n: take });
        const p = power.value; if (p && charge.value < p.need) { charge.value = Math.min(p.need, charge.value + one); a.setRun(k, { charge: charge.value }); if (charge.value === p.need) { fx.say(`${p.label} ready`, innerWidth / 2, innerHeight * 0.82, 4); m.play("hint"); } }
        fx.fly(g, Math.min(take, 5), ...at(x, y)); if (take > 5) gems.value += take - 5; },
      say(t, x, y, g) { if (alive) fx.say(t, ...at(x, y), g); },
      chime(n) { if (!alive) return; if (n >= 5) tell({ type: "chain", n: Math.round(n) }); m.play(`match_${`${Math.min(12, Math.max(1, Math.round(n)))}`.padStart(2, "0")}`, 0.8, sampleRate()); },
      sound(n, gain) { if (alive) m.play(n, gain, sampleRate()); }, buzz(ms) { if (alive) m.buzz(ms); },
      end(e) {
        if (!alive || finished) return;
        finished = true; running.ended = e;
        const prize = (n: number) => { const g = lv % 7; haul.current[g] += n; m.addGems(g, n); tell({ type: "gems", n }); };
        const back = e.undo, more = e.more;
        const r = a.runOf(k);
        if (e.won || !(back || more)) a.setRun(saveKey, { state: undefined });
        a.setRun(k, { plays: r.plays + 1, wins: r.wins + (e.won ? 1 : 0), row: e.won ? (r.row ?? 0) + 1 : mode === "versus" ? 0 : r.row, level: e.won && !isDaily && !again && mode !== "endless" ? r.level + 1 : r.level }, true);
        // One star for clearing it, one for no hints, one for a perfect game.
        let better = true;
        if (e.won && mode === "levels") { const n = 1 + (helped ? 0 : 1) + ((e.perfect ?? !undone) ? 1 : 0), had = a.starsOf(k)[lv - 1] ?? 0; stars.value = n; if (!isDaily) better = a.setStars(k, lv, n); if (again && n > had) prize((extra.value = (n - had) * STAR)); }
        if (e.won && mode === "levels" && !isDaily && !again && (extra.value = bonusFor(lv) * double + Math.max(0, LEAST - given))) { prize(extra.value); given = Math.max(given, LEAST); jot(); }
        if (e.won || mode === "endless") m.playedToday();
        if (e.won && mode !== "endless" && (again ? better : paying)) tell({ type: "win", id: meta.id, category: meta.category, clean: !helped });
        if (e.won) { if (isDaily) a.markDone(day, meta.id); m.play("win"); fx.fountain(); } else m.play("undo");
        /** Takes the loss back and plays on. */
        const revive = (act: () => void) => () => { if (spent >= own + buys || (spent >= own && !useToken("chance") && !m.pay(price(spent, own)))) return; a.setRun(k, { plays: r.plays, wins: r.wins, level: r.level, row: r.row }, true); spent++; finished = false; running.ended = null; ended.value = null; left.value = own - spent; cost.value = price(spent, own); act(); };
        left.value = own - spent; cost.value = price(spent, own);
        ended.value = { ...e, more: more && { label: more.label, act: revive(more.act) }, undo: back && revive(() => { undone = true; back(); }) };
      },
      look: { get scheme() { return schemeFor(meta); }, get calm() { return fx.effects !== "FULL"; }, get colourblind() { return s().strongColours; } },
    };
    // Sounds, sparks and words are trimmings: an error in one must not stop the game that asked for it.
    for (const k of ["tone", "note", "burst", "reward", "say", "chime", "sound", "buzz", "status", "notice", "score"] as const) { const f = api[k] as (...l: unknown[]) => void; (api as unknown as Record<string, unknown>)[k] = (...l: unknown[]) => { try { f(...l); } catch (e) { tellError(e); } }; }
    const unguard = guard(mend);
    fx.effects = m.scene.effects; fx.landed = () => { gems.value++; m.play("gem", 0.5); };
    const size = () => { fx.resize(); const r = counter.current?.getBoundingClientRect(); if (r) { fx.targetX = r.x + r.width / 2; fx.targetY = r.y + r.height / 2; } };
    size();
    over.current!.append(fx.canvas);
    running.host = h; running.ended = null; running.end = api.end;
    const watch = new ResizeObserver(() => { size(); if (handle && h.clientWidth) handle.resize?.(); });
    tell({ type: "open", id: meta.id, fresh: !a.arcade.value.runs[k] && !a.arcade.value.seen.includes(meta.id) }); a.touch(meta.id);
    void Promise.all([document.fonts.load("700 20px Figtree"), letter(worldNow(meta))]).then(() => a.loadGame(meta.id)).then((f) => (alive ? f(api) : null)).then((x) => { if (!x) return; if (!alive) { x.destroy(); return; } handle = running.handle = x; watch.observe(h); }).catch((e) => { console.error(e); if (alive) failed.value = true; });
    const relook = m.onLook(() => { fx.effects = m.scene.effects; handle?.relook?.(); });
    return () => {
      alive = false; unguard(); m.edges(false);
      // Walking away from a lost game means starting afresh next time.
      if (finished) a.setRun(saveKey, { state: undefined });
      relook(); watch.disconnect(); handle?.destroy(); running.handle = null; running.host = null; fx.clear(); void letter(null); };
  }, [round.value, variant.value, isDaily, replay.value]);

  useEffect(() => { void m.refreshWakeLock(); const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !ended.value) menu.value = !menu.value; }; addEventListener("keydown", k); return () => { removeEventListener("keydown", k); }; }, []);

  const mode = a.modeOf(meta, variant.value), old = replay.value > 0 && replay.value < run.level, pieces = a.galleryOf(meta.id);
  const again = () => { menu.value = false; a.setRun(isDaily ? `${key}@daily` : old ? `${key}@again` : key, { state: undefined }, true); round.value++; };
  const world = worldNow(meta), e = ended.value, levels = mode === "levels", covered = map.value || gallery.value || opening.value || menu.value || help.value || !!e;
  // Swiping games need the edges of the screen, which Android otherwise takes for "back". Off as soon as a sheet is open.
  useEffect(() => { m.edges(!!meta.swipes && !covered); }, [covered, meta.id]);
  const quiet = a.arcade.value.quiet, p = power.value, full = !!p && charge.value >= p.need, row = run.row ?? 0;
  const name = isDaily ? "Today" : levels ? `Level ${shownLevel.current}${rush(mode, shownLevel.current) ? "  ·  Gem rush ×2" : ""}` : (meta.variants?.find((x) => x.id === variant.value)?.name ?? "");
  const closeHelp = () => { help.value = false; if (!a.arcade.value.seen.includes(meta.id)) a.update({ seen: [...a.arcade.value.seen, meta.id] }); };
  const next = a.todays(m.today()).find((x) => !a.doneOn(m.today()).includes(x.id));
  return (
    <main class={`play${world ? ` scenic k-${styles[world][1]}` : ""}`} style={world ? { "--face-font": `w-${styles[world][0]}`, "--fs": styles[world][2], "--small-font": smallFace(world) } : undefined}>
      {world && <div class="world" style={{ backgroundImage: `url(${worldPicture(world)})` }} aria-hidden="true" />}
      <div class="stage2" inert={covered}>
        <div class="bar2"><IconButton i="pause" label="Pause" act={() => (menu.value = true)} />
          <div class="title"><h1>{meta.title}</h1><small>{[name, score.value !== null && num(score.value), status.value].filter(Boolean).join("  ·  ")}</small></div>
          <div class="count2" role="img" aria-label={`${plural(gems.value, "gem")} this round`}><span ref={counter} key="c"><Gem g={DIAMOND} size={26} /></span><b>{gems.value}</b></div></div>
        <div class="field" ref={host} />
        {failed.value && <p class="notice">This game did not load. Check your connection and try again.</p>}
        <p class="notice" role="status">{notice.value}</p>
        <div class="tools">{tools.value.map((t) => <button key={t.label} class={`panel${t.strong ? " strong" : ""}`} disabled={t.off || (!!t.cost && m.wallet() < t.cost)} onClick={t.act}><Icon d={toolIcons[t.icon]} /><span class="tag">{t.label}{!!t.cost && <><Gem g={DIAMOND} size={14} />{t.cost}</>}</span></button>)}
          {p && <button class={`panel power${p.armed ? " armed" : full ? " full" : ""}`} disabled={!full} onClick={() => p.act(() => {})} aria-label={full ? p.label : `${p.label}, ${charge.value} of ${p.need} gems`}><i style={{ height: `${(charge.value / p.need) * 100}%` }} /><Icon d={toolIcons[p.icon]} />{p.label}</button>}</div>
      </div>
      <div ref={over} />
      {map.value ? <LevelMap run={key} now={shownLevel.current} close={() => (map.value = false)} pick={(n) => { map.value = menu.value = false; replay.value = n >= run.level ? 0 : n; if (ended.value) round.value++; }} /> : gallery.value && pieces ? <Gallery load={pieces} level={run.level} close={() => (gallery.value = false)} />
        : opening.value ? <RockSheet close={() => (opening.value = false)} /> : help.value ? <Sheet label="How to play"><h2>{meta.title}</h2><ul class="how">{meta.how.map((t) => <li key={t}>{t}</li>)}{tools.value.some((t) => t.icon === "hint") && <li>{hintRule(meta.hints ?? [3, 6])}</li>}</ul><Main text="Play" act={closeHelp} /></Sheet>
        : e ? <Sheet label="Result" kind={`${e.won ? "won" : "over"}${e.picture ? " pictured" : ""}`}>{e.picture && <img class="host" src={e.picture} alt="" />}<h2>{e.title ?? (e.won ? (isDaily ? "Cleared for today" : levels ? "Level cleared" : "You win") : "Game over")}</h2>{e.won && levels && <Stars n={stars.value} big />}{e.text && <p>{e.text}</p>}
          {extra.value > 0 && <p>{old ? "New star" : "Level bonus"}: {extra.value} extra gems</p>}
          {haul.current.some((n) => n) && <div class="haul">{haul.current.map((n, i) => n > 0 && <span key={i} role="img" aria-label={`${n} ${Core.gemTitles[i]}`}><Gem g={i} size={40} /><b>{n}</b></span>)}</div>}
          <div class="figures">{score.value !== null && <span class={record.value ? "best" : ""}><b>{num(score.value)}</b><small>{record.value ? "New best" : "Score"}</small></span>}{mode === "endless" && !record.value && run.best > 0 && <span><b>{num(run.best)}</b><small>Best</small></span>}{e.figures?.map(([l, v]) => <span key={l}><b>{v}</b><small>{l}</small></span>)}</div>
          {mode === "endless" && meta.medals && <p class="medals">{MEDALS.map((n, i) => <i key={n} class={i < (run.medals ?? 0) ? "on" : ""} style={{ "--m": ramps[MEDAL_TINT[i]][2] }} role="img" aria-label={`${n}${i < (run.medals ?? 0) ? ", won" : ""}`} />)}<small>{(run.medals ?? 0) < 4 ? `${MEDALS[run.medals ?? 0]} at ${num(meta.medals[run.medals ?? 0])}` : "All medals won"}</small></p>}
          {!quiet && e.won && row >= 3 && !isDaily && <p class="gold"><b>{row} wins in a row</b></p>}
          {!quiet && <Filling />}
          {isDaily && e.won ? <>{next ? <Main text={`Next: ${next.title}`} act={() => { const id = next.id; m.back(); setTimeout(() => playDaily(id)); }} /> : <p class="gold"><b>All three done for today</b></p>}</> : <Main text={e.won && levels ? `Level ${run.level}` : "Play again"} act={() => { if (e.won) replay.value = 0; round.value++; }} />}
          {levels && !isDaily && e.won && stars.value < 3 && <button class="plain" onClick={() => { replay.value = shownLevel.current; round.value++; }}>Try for three stars</button>}
          {pieces && e.won && !isDaily && <button class="plain" onClick={() => (gallery.value = true)}>Gallery</button>}
          {!e.won && e.undo && left.value > 0 && <button class="plain" onClick={e.undo}>Undo last move ({left.value} left)</button>}
          {!e.won && !e.undo && e.more && left.value > 0 && <button class="plain glow" onClick={e.more.act}>{e.more.label} ({left.value} left)</button>}
          {!e.won && left.value <= 0 && left.value > -(meta.category === "arcade" ? 1 : BUYS) && (e.more ?? e.undo) && <button class="plain pay" disabled={m.wallet() < cost.value && !tokens().chance} onClick={e.more?.act ?? e.undo}>{e.more?.label ?? "Undo last move"}{tokens().chance ? <small>Uses a second-chance token ({tokens().chance} left)</small> : <><Gem g={DIAMOND} size={20} />{num(cost.value)}<small>You have {num(m.wallet())}</small></>}</button>}<button class="plain" onClick={m.back}>Home</button></Sheet>
        : menu.value && <Sheet label="Paused"><h2>{meta.title}</h2><p>{name}</p><Main text="Resume" act={() => (menu.value = false)} />
          {meta.variants && !isDaily && <div class="choice" style={{ "--n": Math.min(3, meta.variants.length) }}>{meta.variants.map((x) => <label key={x.id}><input type="radio" name="variant" checked={x.id === variant.value} onChange={() => { a.update({ variant: { ...a.arcade.value.variant, [meta.id]: x.id } }); menu.value = false; replay.value = 0; variant.value = x.id; }} /><span>{x.name}</span></label>)}</div>}
          {levels && !isDaily && run.level > 1 && <button class="plain" onClick={() => (map.value = true)}>Levels</button>}{pieces && <button class="plain" onClick={() => (gallery.value = true)}>Gallery</button>}
          <button class="plain" onClick={again}>Start again</button><button class="plain" onClick={() => { menu.value = false; help.value = true; }}>How to play</button><button class="plain" onClick={() => m.open("settings")}>Settings</button><button class="plain" onClick={m.back}>Home</button><small>Your game is saved.</small></Sheet>}
    </main>
  );
}
