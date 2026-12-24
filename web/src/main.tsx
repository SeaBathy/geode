import "./style.css";
import { useSignal } from "@preact/signals";
import { render } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import * as arcade from "./arcade/arcade";
import { Hub } from "./arcade/Hub";
import * as play from "./arcade/Play";
import { Cave, Shop } from "./arcade/Shop";
import { wear } from "./arcade/goods";
import { DIAMOND, mix, stoneOf, tileCanvas } from "./art";
import { Core, type WebGame, type WebLayout } from "./core";
import * as m from "./model";
import { keepFresh } from "./update";
import { effect } from "@preact/signals";
import { playSong, songFor, songNow, stopSong } from "./arcade/music";
import { Tabs } from "./arcade/Tabs";
import { clock, Cluster, dpr, Drawn, Gem, Icon, IconButton, Main, night, num, Page, plural, scene, scheme, schemeFor, Sheet } from "./parts";

// ---- small parts ----------------------------------------------------------------------------

function Tiles({ faces, w, crystal = -1 }: { faces: number[]; w: number; crystal?: number }) {
  const s = m.profile.value.settings, ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { ref.current!.replaceChildren(...faces.map((f) => { const e = tileCanvas({ faces: s.faces, material: s.material, strong: s.strongColours, labels: s.cornerLabels }, w * dpr(), f, f === crystal); e.style.width = `${e.width / dpr()}px`; return e; })); }, [s.faces, s.material, s.strongColours, s.cornerLabels, w]);
  return <div class="tiles" ref={ref} aria-hidden="true" />;
}

const date = (day: number, o: Intl.DateTimeFormatOptions) => new Date(day * 86400000).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
const dayName = (day: number) => date(day, { day: "numeric", month: "long" });
const title = (g: WebGame) => (g.mode === "JOURNEY" ? `Level ${g.number}` : g.mode === "DAILY" ? dayName(g.number) : g.layoutTitle);
const started = (g?: WebGame) => !!g && g.remaining < g.size;
const gemsOf = (i: number) => m.profile.value.gems[Core.gemNames[i]] ?? 0;

const Dot = ({ on, rest, now }: { on: boolean; rest?: boolean; now?: boolean }) => <span class={`dot${on ? " on" : ""}${now ? " now" : ""}`}>{on ? <Icon i="check" /> : rest ? "–" : ""}</span>;

// ---- home -----------------------------------------------------------------------------------

function Mahjong() {
  const p = m.profile.value, t = m.today(), j = m.journeyOpen();
  return <Page name="Mahjong">
    <Tiles faces={[4, 9, 14, 20, 27, 31, 34, 39]} w={46} crystal={14} />
    <Main text={`Level ${p.level}`} detail={started(j) ? `Continue, ${plural(j!.remaining / 2, "pair")} left` : undefined} act={m.playJourney} />
    <div class="menu"><button class="panel dailycard" onClick={() => m.open("daily")}><span class="row"><Icon i="calendar" /><span class="grow"><b>Daily board</b><small>{p.daily[t] ? "Cleared today" : started(m.dailyOpen(t)) ? "In progress" : date(t, { day: "numeric", month: "short" })}</small></span></span></button>
      <div class="cells two"><button class="panel" onClick={() => m.open("boards")}><Icon i="boards" />Boards</button><button class="panel" onClick={() => m.open("help")}><Icon i="help" />How to play</button></div></div>
  </Page>;
}

// ---- the game -------------------------------------------------------------------------------

/** The canvas outlives page changes, so the GPU is set up only once. */
const host = document.createElement("div");
host.className = "board";
let booted: Promise<void> | null = null;

function pointers(e: HTMLElement) {
  const down = new Map<number, { x: number; y: number }>();
  let tile = -1, did: m.Press = "nothing", sx = 0, sy = 0, moved = false, pinched = false;
  const draggable = () => did === "picked" || did === "already";
  e.onpointerdown = (v) => {
    if (v.button) return;
    e.setPointerCapture(v.pointerId); down.set(v.pointerId, { x: v.clientX, y: v.clientY });
    if (down.size === 1) { tile = m.scene.hit(v.clientX, v.clientY); did = m.press(tile); sx = v.clientX; sy = v.clientY; moved = pinched = false; }
    else { pinched = true; if (draggable()) m.scene.drag(tile, 0, 0); }
  };
  e.onpointermove = (v) => {
    const p = down.get(v.pointerId);
    if (!p) { const i = m.scene.hit(v.clientX, v.clientY); e.style.cursor = i >= 0 && m.game.value?.free[i] ? "pointer" : "default"; return; }
    const at = { x: v.clientX, y: v.clientY };
    if (down.size > 1) {
      const o = [...down].find(([id]) => id !== v.pointerId)![1], was = Math.hypot(p.x - o.x, p.y - o.y) || 1;
      m.scene.transform((p.x + o.x) / 2, (p.y + o.y) / 2, (at.x - p.x) / 2, (at.y - p.y) / 2, Math.hypot(at.x - o.x, at.y - o.y) / was);
    } else if (!pinched) {
      if (Math.hypot(at.x - sx, at.y - sy) > 8) moved = true;
      if (moved && draggable()) m.scene.drag(tile, at.x - sx, at.y - sy);
      else if (moved && m.scene.zoom > 1) m.scene.transform(0, 0, at.x - p.x, at.y - p.y, 1);
    }
    down.set(v.pointerId, at);
  };
  const up = (v: PointerEvent) => {
    if (!down.delete(v.pointerId) || down.size) return;
    if (pinched || m.scene.zoom > 1) m.scene.settleZoom();
    if (pinched) return;
    if (v.type === "pointercancel") { if (draggable()) m.scene.drag(tile, 0, 0); return; }
    if (moved && draggable()) m.drop(tile, m.scene.hit(v.clientX, v.clientY, tile));
    else if (!moved && did === "already") m.unpick();
    else if (!moved && did === "blocked") m.refuse(tile);
  };
  e.onpointerup = e.onpointercancel = up;
  let timer = 0;
  e.addEventListener("wheel", (v) => { v.preventDefault(); m.scene.transform(v.clientX, v.clientY, 0, 0, Math.exp(-v.deltaY * 0.0015)); clearTimeout(timer); timer = window.setTimeout(() => m.scene.settleZoom(), 160); }, { passive: false });
}
pointers(host);

function Board() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current!.appendChild(host);
    const size = () => {
      const s = getComputedStyle(document.documentElement), px = (n: string) => parseFloat(s.getPropertyValue(n)) || 0, wide = innerWidth > innerHeight;
      const side = wide ? 108 : 6;
      m.scene.resize(px("--sl") + side, px("--st") + (wide ? 10 : 104), innerWidth - px("--sr") - side, innerHeight - px("--sb") - (wide ? 10 : 152));
      const c = document.querySelector("#counter canvas")?.getBoundingClientRect();
      if (c) { m.scene.gemX = c.x + c.width / 2; m.scene.gemY = c.y + c.height / 2; }
      m.layoutTick.value++;
    };
    booted ??= document.fonts.load("20px GeodeTiles", "東").then(() => document.fonts.load("700 20px Figtree")).then(() => m.scene.start(host));
    void booted.then(size);
    size(); addEventListener("resize", size);
    void m.refreshWakeLock();
    return () => { removeEventListener("resize", size); void m.refreshWakeLock(); };
  }, []);
  return <div ref={ref} />;
}

/** Invisible buttons over the tiles, so the board can be played with a keyboard or a screen reader. */
function Keys() {
  const g = m.game.value;
  m.layoutTick.value;
  if (!g) return null;
  const w = m.scene.tileW;
  const act = (i: number) => { const r = m.press(i); if (r === "blocked") m.refuse(i); else if (r === "already") m.unpick(); };
  return <div class="keys" role="group" aria-label="Tiles">{g.faces.map((_, i) => i).filter((i) => g.present[i] && !g.covered[i]).sort((a, b) => g.ys[a] - g.ys[b] || g.xs[a] - g.xs[b]).map((i) => {
    const [x, y] = m.scene.centre(i);
    return <button key={i} data-tile={i} style={{ left: `${x - w / 2}px`, top: `${y - w * 0.65}px`, width: `${w}px`, height: `${w * 1.3}px` }} tabIndex={g.free[i] ? 0 : -1} aria-pressed={i === m.selected.value} aria-label={Core.faceName(g.faces[i]) + (g.crystal[i] ? ", crystal" : "") + (g.free[i] ? "" : ", locked")} onClick={() => act(i)} />;
  })}</div>;
}

function Chain() {
  const bar = useRef<HTMLElement>(null), g = m.game.value!, alive = useSignal(false);
  useEffect(() => { const f = () => { const l = m.chainLeft(); alive.value = l > 0; if (bar.current) bar.current.style.width = `${l * 100}%`; }; f(); const t = setInterval(f, 60); return () => clearInterval(t); }, []);
  return <div class={`chain${g.combo >= 2 && alive.value && !g.won ? " on" : ""}`}><b>Chain {Math.max(2, g.combo)}</b><span><i ref={bar} /></span></div>;
}

function Title() {
  const g = m.game.value!, s = m.profile.value.settings, time = useSignal(m.elapsed);
  useEffect(() => { if (!s.showTimer) return; const t = setInterval(() => (time.value = m.elapsed), 250); return () => clearInterval(t); }, [s.showTimer]);
  const parts = [s.showScore && num(g.score), s.showTimer && clock(time.value), s.showMoves && !g.won && plural(g.moves, "match", "matches")].filter(Boolean);
  return <div class="title"><h1>{title(g)}</h1><small>{parts.join("  ·  ")}</small><Chain /></div>;
}

function Game() {
  const g = m.game.value;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "z") { e.preventDefault(); m.undo(); return; }
      if (e.ctrlKey || e.altKey || e.metaKey || m.result.value) return;
      if (e.key === "Escape") m.paused.value = !m.paused.value;
      else if (!m.paused.value) ({ u: m.undo, h: m.hint, s: m.shuffle } as Record<string, () => void>)[e.key.toLowerCase()]?.();
    };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, []);
  if (!g) return null;
  const n = m.shownGems.value, covered = m.paused.value || !!m.result.value;
  return (
    <main class="game">
      <Board />
      <div class="stage" inert={covered}>
        {!g.won && <Keys />}
        <div class="bar top"><IconButton i="pause" label="Pause" act={() => (m.paused.value = true)} /><Title /><div id="counter" key="counter" role="img" aria-label={`${plural(n, "gem")} on this board`}><span key={n} class={n ? "bump" : ""}><Gem g={DIAMOND} size={26} /></span><b>{n}</b></div></div>
        <div class="bar bottom">
          <p class="notice" role="status">{m.notice.value}</p>
          <div class="tools">
            <button class="panel" disabled={g.won || !g.canUndo} onClick={m.undo} title="Undo (U)"><Icon i="undo" />Undo</button>
            <button class="panel" disabled={g.won || !g.moves || m.hintState().out || m.wallet() < m.hintState().cost} onClick={m.hint} title="Hint (H)"><Icon i="hint" /><span class="tag">{m.hintState().free ? `Hint ${m.hintState().free}` : m.hintState().out ? "Hint 0" : "Hint"}{m.hintState().cost > 0 && <><Gem g={DIAMOND} size={14} />{m.hintState().cost}</>}</span></button>
            <button class={`panel${m.stuck.value ? " strong" : ""}`} disabled={g.won || !m.shufflesLeft()} onClick={m.shuffle} title="Shuffle (S)"><Icon i="shuffle" />Shuffle {m.shufflesLeft()}</button>
          </div>
        </div>
      </div>
      {m.result.value ? <Win /> : m.paused.value && <Pause />}
    </main>
  );
}

function Pause() {
  const g = m.game.value!;
  return <Sheet label="Paused"><h2>{title(g)}</h2><p>{g.difficulty}  ·  {plural(g.remaining / 2, "pair")} left  ·  {clock(m.elapsed)}</p>
    <Main text="Resume" act={() => (m.paused.value = false)} /><button class="plain" onClick={m.restart}>Start this board again</button><button class="plain" onClick={() => m.open("settings")}>Settings</button>
    <button class="plain" onClick={() => m.open("help")}>How to play</button><button class="plain" onClick={m.home}>Home</button><small>Your board is saved.</small></Sheet>;
}

function Win() {
  const g = m.game.value!, r = m.result.value!, k = useSignal(0), s = m.streak();
  useEffect(() => { const t0 = performance.now(); let id = 0; const f = (t: number) => { k.value = Math.min(1, Math.max(0, (t - t0) / 900)); if (k.value < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, []);
  const name = g.flawless ? "Cleared without help" : "Board cleared";
  return <Sheet label={name}><h2>{name}</h2><p>{title(g)}</p>
    <div class="haul">{g.gems.map((n, i) => n > 0 && <span key={i} role="img" aria-label={`${n} ${Core.gemTitles[i]}`}><Gem g={i} size={44} /><b>{Math.round(n * k.value)}</b></span>)}</div>
    <div class="figures"><span class={r.bestScore ? "best" : ""}><b>{num(g.score)}</b><small>{r.bestScore ? "Best score" : "Score"}</small></span><span class={r.bestTime ? "best" : ""}><b>{clock(g.elapsedMs)}</b><small>{r.bestTime ? "Best time" : "Time"}</small></span><span><b>{g.bestCombo}</b><small>Longest chain</small></span></div>
    {r.streakGrew && s.length > 1 && <p class="gold"><b>{s.length} days in a row</b></p>}
    {r.milestones.slice(0, 3).map((t) => <p class="gold" key={t}>{t}</p>)}{r.milestones.length > 3 && <p class="gold">and {plural(r.milestones.length - 3, "more milestone")}</p>}
    <Main text={g.mode === "JOURNEY" ? `Level ${m.profile.value.level}` : g.mode === "DAILY" ? "Done" : "Deal again"} act={m.next} />{g.mode !== "DAILY" && <button class="plain" onClick={m.home}>Home</button>}</Sheet>;
}

// ---- other pages ----------------------------------------------------------------------------

function Daily() {
  const t = m.today(), p = m.profile.value, now = new Date(t * 86400000), month = useSignal(now.getUTCFullYear() * 12 + now.getUTCMonth()), picked = useSignal(t), s = m.streak();
  const y = Math.floor(month.value / 12), mo = month.value % 12, first = Date.UTC(y, mo, 1) / 86400000, days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(), lead = (new Date(first * 86400000).getUTCDay() + 6) % 7, r = p.daily[picked.value];
  return <Page name="Daily board">
    <div class="row month"><IconButton i="back" label="Previous month" act={() => month.value--} /><h2 class="grow">{date(first, { month: "long", year: "numeric" })}</h2><IconButton i="next" label="Next month" off={month.value >= now.getUTCFullYear() * 12 + now.getUTCMonth()} act={() => month.value++} /></div>
    <div class="calendar">{[..."MTWTFSS"].map((d, i) => <small key={`h${i}`}>{d}</small>)}{Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
      {Array.from({ length: days }, (_, i) => first + i).map((d, i) => { const done = p.daily[d]; return <button key={d} disabled={d > t} class={`${done ? "done " : ""}${d === picked.value ? "picked" : ""}`} aria-pressed={d === picked.value} aria-label={dayName(d) + (done ? ", cleared" : "")} onClick={() => (picked.value = d)}>{done ? <Gem g={done.flawless ? DIAMOND : d % 7} size={30} /> : i + 1}</button>; })}</div>
    <h2>{dayName(picked.value)}</h2><p>{r ? `Cleared in ${clock(r.timeMs)}, score ${num(r.score)}${r.flawless ? ", without help" : ""}` : "Not cleared yet"}</p>
    <Main text={started(m.dailyOpen(picked.value)) ? "Continue" : r ? "Play again" : "Play"} act={() => m.playDaily(picked.value)} />
    <h3>Days in a row</h3><p>{s.length ? `${plural(s.length, "day")}. Your longest is ${s.longest}.` : "Clear any board today to start."} Every seventh day earns a rest day, used by itself if you miss one{s.restDays ? `; you have ${s.restDays} saved.` : "."}</p>
  </Page>;
}

function Shape({ l }: { l: WebLayout }) {
  const W = 130, H = 100, s = stoneOf("IVORY", false);
  return <Drawn w={W} h={H} deps={[l]} draw={(c) => {
    const cols = (Math.max(...l.xs) + 2) / 2, rows = (Math.max(...l.ys) + 2) / 2, w = Math.min(W / cols, H / (rows * 1.3 + 0.3), 15), top = Math.max(1, ...l.zs), ox = (W - cols * w) / 2, oy = (H - rows * w * 1.3) / 2;
    l.xs.forEach((_, i) => { const z = l.zs[i], x = ox + (l.xs[i] / 2) * w - z * w * 0.05, y = oy + (l.ys[i] / 2) * w * 1.3 - z * w * 0.13; for (const [d, k] of [[w * 0.12, s.deep], [0, mix(s.deep, s.face, 0.5 + (0.5 * z) / top)]] as [number, string][]) { c.fillStyle = k; c.beginPath(); c.roundRect(x, y + d, w * 0.92, w * 1.196, w * 0.14); c.fill(); } });
  }} />;
}

/** Remembered while the page is open. */
const level = { value: "BALANCED" };
function Boards() {
  const d = useSignal(level.value), f = m.games.value.FREE;
  return <Page name="Boards">{f && <Main text={`Continue ${f.layoutTitle}`} detail={`${plural(f.remaining / 2, "pair")} left`} act={m.resumeFree} />}
    <Choice label="Difficulty" hide options={[["GENTLE", "Gentle"], ["BALANCED", "Balanced"], ["TRICKY", "Tricky"]]} value={d.value} pick={(v) => { d.value = level.value = v; }} />
    <div class="grid">{Core.layouts.map((l) => { const b = m.profile.value.best[l.id]; return <button class="panel" key={l.id} onClick={() => m.playFree(l.id, d.value)}><Shape l={l} /><b>{l.title}</b><small>{b ? `Best ${clock(b.timeMs)}` : `${l.xs.length} tiles`}</small></button>; })}</div></Page>;
}

function Gems() {
  return <Page name="Gems"><p>Every match releases gems, and each kind grows its own crystal. Spend gems in the shop and the cave: your crystals count every gem you ever found, so they never shrink.</p>
    <div class="grid gems">{Core.gemTitles.map((t, i) => { const n = gemsOf(i), next = Core.nextGrowth(n); return <div class="panel" key={t}><Cluster g={i} stage={Core.growth(n)} w={130} h={116} /><span class="row"><Gem g={i} size={22} /><b>{num(n)}</b></span>{t}<small>{next ? `Grows at ${num(next)}` : "Fully grown"}</small></div>; })}</div>
    <h3>Where they come from</h3><p>Dots hold sapphires, bamboo emeralds, characters rubies, winds amethysts, dragons citrines, flowers rose quartz and seasons aquamarines. Shimmering tiles with a small stone in the corner hold diamonds.</p></Page>;
}

function Records() {
  const p = m.profile.value, s = m.streak(), all = m.milestones(), min = Math.floor(p.playMs / 60000);
  const rows: [string, string][] = [["Boards cleared", num(p.boardsCleared)], ["Cleared without help", num(p.flawless)], ["Pairs matched", num(p.pairs)], ["Gems collected", num(Object.values(p.gems).reduce((a, b) => a + b, 0))], ["Longest chain", num(p.bestCombo)], ["Best score", num(p.bestScore)], ["Days in a row", `${s.length}`], ["Most days in a row", `${s.longest}`], ["Time played", min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`]];
  return <Page name="Records"><dl>{rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><h3>Milestones, {all.filter((x) => x.done).length} of {all.length}</h3>
    <ul class="milestones">{all.map((x) => <li key={x.title}><Dot on={x.done} /><span class="grow"><b>{x.title}</b><small>{x.detail}</small></span>{!x.done && <small>{num(Math.min(x.value, x.goal))} / {num(x.goal)}</small>}</li>)}</ul></Page>;
}

function Choice<T extends string | number>({ label, hide, options, value, pick }: { label: string; hide?: boolean; options: [T, string][]; value: T; pick: (v: T) => void }) {
  return <fieldset><legend class={hide ? "hidden" : ""}>{label}</legend><div class="choice" style={{ "--n": options.length > 4 ? Math.ceil(options.length / 2) : options.length }}>{options.map(([v, t]) => <label key={v}><input type="radio" name={label} checked={v === value} onChange={() => pick(v)} /><span>{t}</span></label>)}</div></fieldset>;
}
const Toggle = ({ label, detail, k }: { label: string; detail?: string; k: keyof m.Settings }) => <label class="toggle"><span class="grow">{label}{detail && <small>{detail}</small>}</span><input type="checkbox" role="switch" checked={m.profile.value.settings[k] as boolean} onChange={(e) => m.change({ [k]: e.currentTarget.checked })} /></label>;
const Level = ({ label, k, done }: { label: string; k: "sound" | "music"; done?: () => void }) => { const v = m.profile.value.settings[k]; return <label class="level"><span class="row"><span class="grow">{label}</span><small>{v ? `${Math.round(v * 100)}%` : "Off"}</small></span><input type="range" min="0" max="1" step="0.05" value={v} onInput={(e) => m.change({ [k]: +e.currentTarget.value })} onChange={done} /></label>; };

function Settings() {
  const s = m.profile.value.settings, file = useRef<HTMLInputElement>(null), say = useSignal("");
  const set = (k: keyof m.Settings) => (v: string | number) => m.change({ [k]: v });
  const save = () => { if (m.native) { m.native.save(m.exportText()); return; } const u = URL.createObjectURL(new Blob([m.exportText()], { type: "application/json" })), a = document.createElement("a"); a.href = u; a.download = "geode-progress.json"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  const load = async () => { const f = file.current?.files?.[0]; if (!f) return; const t = await f.text(); file.current!.value = ""; if (confirm("Replace the progress in this browser with the copy?")) say.value = m.importText(t) ? "Progress loaded." : "That file is not a Geode copy. Nothing was changed."; };
  return <Page name="Settings">
    <h3>Tiles and colours</h3><Tiles faces={[4, 9, 14, 20, 27, 31, 32, 34, 39]} w={46} crystal={14} />
    <Choice label="Faces" options={[["CLASSIC", "Classic"], ["NUMBERS", "Numbers"], ["JEWELS", "Jewels"]]} value={s.faces} pick={set("faces")} />
    <Choice label="Tiles" options={[["IVORY", "Ivory"], ["PORCELAIN", "Porcelain"], ["JADE", "Jade"], ["ROSE", "Rose"], ["AMBER", "Amber"], ["ONYX", "Onyx"]]} value={s.material} pick={set("material")} />
    <Choice label="Background" options={[["PINE", "Crystal"], ["DUSK", "Dusk"], ["SLATE", "Slate"], ["CLAY", "Clay"], ["INK", "Black"], ["PAPER", "Paper"], ["AUTO", "Day / night"]]} value={s.backdrop} pick={(v) => { wear("back", ""); m.change({ backdrop: v }); }} />
    <Toggle label="Corner labels" detail="A small number or letter on every tile" k="cornerLabels" /><Toggle label="Colour-blind colours" detail="Orange, blue and black instead of red, blue and green" k="strongColours" />
    <h3>Sound and feel</h3><Level label="Sounds" k="sound" done={() => m.play("diamond")} /><Level label="Music" k="music" />
    {m.canBuzz && <Choice label="Vibration" options={[["OFF", "Off"], ["LIGHT", "Light"], ["STRONG", "Strong"]]} value={s.haptics} pick={(v) => { m.change({ haptics: v }); m.buzz(22); }} />}
    <Choice label="Crystal effects" options={[["FULL", "Full"], ["GENTLE", "Gentle"], ["OFF", "Off"]]} value={s.effects} pick={set("effects")} /><Choice label="Animation speed" options={[[0.75, "Slow"], [1, "Normal"], [1.5, "Fast"]]} value={s.speed} pick={set("speed")} />
    <h3>Play</h3><Choice label="Time to keep a chain going" options={[["BRISK", "6 s"], ["RELAXED", "12 s"], ["ENDLESS", "No limit"]]} value={s.chain} pick={set("chain")} />
    <Toggle label="Darken locked tiles" k="dimBlocked" /><Toggle label="Show partners" detail="Pick a tile and its free matches light up" k="showPartners" /><Toggle label="Warn about dead ends" detail="Says so once a board can't be cleared any more" k="warnDeadEnd" /><Toggle label="Shuffle by itself" detail="When no matches are left" k="autoShuffle" />
    <h3>On screen</h3><Toggle label="Score" k="showScore" /><Toggle label="Clock" k="showTimer" /><Toggle label="Number of open matches" k="showMoves" /><Toggle label="Keep the screen on while playing" k="keepAwake" />
    <label class="toggle"><span class="grow">Scenery in games<small>Turn off to play everything on your own background</small></span><input type="checkbox" role="switch" checked={!arcade.arcade.value.plain} onChange={(e) => arcade.update({ plain: !e.currentTarget.checked }, true)} /></label>
    <label class="toggle"><span class="grow">Quests, geodes and streaks<small>Turn off for just the games</small></span><input type="checkbox" role="switch" checked={!arcade.arcade.value.quiet} onChange={(e) => arcade.update({ quiet: !e.currentTarget.checked }, true)} /></label>
    <h3>Your progress</h3><p>Everything is kept in this browser, and clearing its data erases it. Save a copy to keep it safe or to carry on in the Android app; copies work both ways.</p>
    <div class="pair"><button class="plain" onClick={save}>Save a copy</button><button class="plain" onClick={() => file.current!.click()}>Load a copy</button></div><input ref={file} type="file" accept=".json,application/json" hidden onChange={load} />
    <button class="plain" onClick={() => { if (confirm("Erase all levels, gems and records? Settings stay as they are. This can't be undone.")) { m.erase(); say.value = "Progress erased."; } }}>Erase progress</button><p role="status" class="gold">{say}</p>
    <h3>About</h3><p>Geode. Free software under the GNU GPL, version 3. No ads, no purchases, no accounts and no tracking. After the first visit it works with no connection.</p><p>Built with PixiJS, Preact, howler.js, Planck.js, three.js, cannon-es and Workbox (MIT) and chess.js (BSD). Word lists: SCOWL and Wordnik. Each game's own sources are listed in its folder. Tile characters: Noto Serif TC. Text: Figtree. Both under the SIL Open Font License.</p>
  </Page>;
}

const Help = () => <Page name="How to play">
  <h3>Clear the board</h3><Tiles faces={[4, 4]} w={54} /><p>Pick two tiles with the same face, or drag one onto the other. Clear every tile to finish.</p>
  <h3>Free tiles</h3><p>A tile is free when nothing lies on it and its left or right side is open. Locked tiles look the same as free ones; pick one and the tiles holding it will shake. To see them darker, turn on Darken locked tiles in Settings.</p>
  <h3>Flowers and seasons</h3><Tiles faces={[34, 35, 36, 37]} w={54} /><p>Any flower matches any other flower: look for the round pink frame.</p><Tiles faces={[38, 39, 40, 41]} w={54} /><p>Any season matches any other season: look for the square teal frame.</p>
  <h3>Gems and chains</h3><Tiles faces={[20]} w={54} crystal={20} /><p>Each match cracks open a gem. Match again before the line under “Chain” runs out and the chain grows: 3, 7 and 12 in a row each add one more gem to every match. Shimmering tiles hold a diamond as well.</p>
  <h3>Help is free</h3><p>Every board can be cleared. Undo and Hint never run out, and you can shuffle twice. Hint and Shuffle end the chain, and a board cleared without any help is marked as such.</p>
  <h3>Keys and zooming</h3><p>Pinch or scroll to zoom in, and drag the background to move around. On a keyboard: Tab and Enter pick tiles, U undoes, H hints, S shuffles and Esc pauses.</p>
</Page>;

// ---- the app --------------------------------------------------------------------------------

function App() {
  const s = m.screen.value, playing = s === "play" ? arcade.metaOf(m.gameId.value) : undefined, c = playing ? schemeFor(playing) : scheme();
  useLayoutEffect(() => {
    const r = document.documentElement;
    for (const [k, v] of Object.entries(c)) if (typeof v === "string") r.style.setProperty(`--${k}`, v);
    r.style.colorScheme = c.light ? "light" : "dark";
    document.querySelector("meta[name=theme-color]")!.setAttribute("content", c.top);
    m.applyScheme(c); m.native?.bars(c.top, !!c.light);
  }, [c]);
  useLayoutEffect(() => { scrollTo(0, 0); document.title = s === "home" ? "Geode" : s === "play" ? `${arcade.metaOf(m.gameId.value)?.title} · Geode` : `${s[0].toUpperCase()}${s.slice(1)} · Geode`; }, [s]);
  if (s === "play") { const meta = arcade.metaOf(m.gameId.value); return meta ? <play.Play key={meta.id} meta={meta} /> : null; }
  const P = { home: Hub, mahjong: Mahjong, game: Game, daily: Daily, boards: Boards, gems: Gems, shop: Shop, cave: Cave, records: Records, settings: Settings, help: Help }[s];
  const place = s === "game" ? "" : scene();
  return <>{place && <div class="backdrop" style={{ backgroundImage: `url(./worlds/${place}.webp)` }} aria-hidden="true" />}<P key={s} />{["home", "shop", "cave", "gems", "records"].includes(s) && <Tabs />}</>;
}
m.won.add((g) => { play.tell({ type: "win", id: "mahjong", category: "match", clean: g.flawless }); play.tell({ type: "chain", n: g.bestCombo }); play.tell({ type: "gems", n: g.gemCount }); });
night.addEventListener("change", () => { m.profile.value = { ...m.profile.value }; });
render(<App />, document.getElementById("app")!);
keepFresh();
// Each screen's music: a game's own song, the home song elsewhere, and Mahjong's recording in Mahjong.
effect(() => {
  const s = m.screen.value, id = m.gameId.value; m.refreshSound();
  if (s === "mahjong" || s === "game") stopSong();
  else if (s === "play") { const meta = arcade.metaOf(id); playSong(meta ? songFor(meta.id, meta.category) : "home"); }
  else playSong("home");
});
// A handle for the tests.
Object.assign(window, { geode: { ...m, Core, elapsed: () => m.elapsed, arcade, play, songNow } });
