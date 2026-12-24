// The front page: today's three, what you played last, and every game on its shelf.
import { DIAMOND } from "../art";
import * as m from "../model";
import { Cover, Drawn, Gem, Icon, IconButton, num } from "../parts";
import { fx } from "./Play";
import { levelNow, takeLevel, waiting } from "./rewards";
import { styles, worldOf, worldPicture, worlds } from "./worlds";
import * as a from "./arcade";
import { drawCave, moods, things } from "./cave";
import { owns } from "./goods";
import { caveCount, caveNow, cavePrice, harvestDue } from "./Shop";
import { goals, questOf, reached, rock, swap } from "./goals";
import { MEDALS, playDaily, playGame } from "./Play";
import { drawRock, Filling, RockSheet } from "./Rock";
import { useSignal } from "@preact/signals";
import type { Category, Meta } from "./types";
import { Install } from "./Install";

const shelves: [Category, string][] = [["arcade", "Arcade"], ["match", "Match and merge"], ["sort", "Sort and escape"], ["brain", "Brain teasers"], ["words", "Words"], ["cards", "Cards and dice"], ["casino", "Casino tables"]];

/** Games matching what was typed, best first: names that start with it, then names with it, then what the game is about. */
function find(all: Meta[], text: string): Meta[] {
  const words = text.toLowerCase().trim().split(/\s+/).filter(Boolean); if (!words.length) return [];
  const shelf = (g: Meta) => (g.together ? "play together multiplayer friends " : "") + (shelves.find(([c]) => c === g.category)?.[1] ?? "");
  const scored = all.map((g) => {
    const title = g.title.toLowerCase(), about = `${g.blurb} ${shelf(g)}`.toLowerCase(), how = g.how.join(" ").toLowerCase(); let score = 0;
    for (const w of words) {
      if (title.startsWith(w) || title.split(/[\s-]+/).some((t) => t.startsWith(w))) score += 10;
      else if (title.includes(w)) score += 6;
      else if (about.includes(w)) score += 3;
      else if (how.includes(w)) score += 1;
      else return [g, 0] as const;
    }
    return [g, score] as const;
  });
  return scored.filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1] || x[0].title.localeCompare(y[0].title)).map(([g]) => g);
}
const open = (g: Meta) => (g.id === "mahjong" ? m.open("mahjong") : playGame(g.id));

function line(g: Meta) {
  if (g.id === "mahjong") return `Level ${m.profile.value.level}`;
  const v = a.variantOf(g), key = a.runKey(g.id, v), r = a.runOf(key), mode = a.modeOf(g, v);
  if (mode === "levels") return r.level > 1 || r.state ? `Level ${r.level}${r.level > 1 ? `  ★ ${num(a.starsOf(key).reduce((x, y) => x + y, 0))}` : ""}` : g.blurb;
  if (mode === "endless") return r.best ? `Best ${num(r.best)}${r.medals ? `  ·  ${MEDALS[r.medals - 1]}` : ""}` : g.blurb;
  return r.wins ? `${num(r.wins)} won` : g.blurb;
}

const Picture = ({ g, size }: { g: Meta; size: number }) => <Cover id={g.id} size={size} />;

export function Hub() {
  const opening = useSignal(false), query = useSignal(""), quiet = a.arcade.value.quiet, ready = rock().ready;
  const day = m.today(), s = m.streak(), done = a.doneOn(day), all = a.everything, byId = (id: string) => all.find((g) => g.id === id);
  const three = a.todays(day), cave = caveNow(), want = things.filter((t) => !owns(`cave${cave}:${t.id}`)).sort((a, b) => a.cost - b.cost)[0], cost = want && cavePrice(want.cost, cave);
  const recent = a.arcade.value.recent.map(byId).filter((g): g is Meta => !!g).slice(0, 4), fav = a.arcade.value.favourites.map(byId).filter((g): g is Meta => !!g);
  const lv = levelNow(), prizes = waiting(), star = a.list[(day * 37) % a.list.length], sw = worldOf(star), look = worlds[sw], chip = useSignal<Category | "">("");
  const tile = (g: Meta) => <div class="gamecard" key={g.id}><button onClick={() => open(g)}><Picture g={g} size={132} /><b>{g.title}</b><small>{line(g)}</small></button>
    <button class={`fav${a.arcade.value.favourites.includes(g.id) ? " on" : ""}`} aria-label={`Favourite ${g.title}`} aria-pressed={a.arcade.value.favourites.includes(g.id)} onClick={() => a.favourite(g.id)}><Icon i="star" /></button></div>;
  return (
    <main class="page hub">
      <header><button class={`rank${prizes ? " due" : ""}`} aria-label={prizes ? `Level ${lv.level}: open your reward` : `Level ${lv.level}, ${lv.have} of ${lv.need} gems`} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(), p = takeLevel(); if (!p) { m.open("records"); return; } fx.resize(); fx.effects = m.scene.effects; document.body.append(fx.canvas); fx.fountain(); fx.burst(r.x + r.width / 2, r.y + r.height / 2, p.level % 7, 2); fx.say(`Level ${p.level}! +${p.gems}`, innerWidth / 2, innerHeight * 0.3, 4); m.play("win"); m.buzz(24); }} style={{ "--p": `${(lv.have / lv.need) * 360}deg` }}><b>{lv.level}</b></button><h1>Geode</h1><span class="grow" />
        <button class="pill" onClick={() => m.open("shop")} aria-label={`Shop, ${num(m.wallet())} gems to spend`}><Gem g={DIAMOND} size={22} /><b>{num(m.wallet())}</b></button>
        <IconButton i="settings" label="Settings" act={() => m.open("settings")} /></header>
      <div class="search"><Icon d="M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 0 1 0-13ZM15.5 15.5L20 20" />
        <input type="search" placeholder={`Search ${all.length} games`} aria-label="Search games" value={query.value} enterkeyhint="go" autocomplete="off" spellcheck={false}
          onInput={(e) => (query.value = e.currentTarget.value)} onKeyDown={(e) => { if (e.key === "Enter") { const first = find(all, query.value)[0]; if (first) open(first); } else if (e.key === "Escape") query.value = ""; }} />
        {query.value && <button aria-label="Clear search" onClick={() => (query.value = "")}><Icon d="M6 6L18 18M18 6L6 18" /></button>}</div>
      {query.value.trim() ? (() => { const hits = find(all, query.value); return <section><h3>{hits.length ? `${hits.length} game${hits.length === 1 ? "" : "s"}` : "No games match"}</h3>{hits.length ? <div class="shelf">{hits.map(tile)}</div> : <p class="soft">Try another word, such as cards, words, puzzle or race.</p>}</section>; })() : <>
      <Install />
      <button class="hero3d" onClick={() => open(star)} style={{ backgroundImage: `url(${worldPicture(sw)})`, "--hb": look.shade, "--ha": look.accent, "--ho": look.onAccent }}><span><small>Game of the day</small><b style={{ fontFamily: `w-${styles[sw][0]}, Figtree`, fontSize: `${30 * styles[sw][2]}px` }}>{star.title}</b><em>{star.blurb}</em><i>Play</i></span><Cover id={star.id} size={150} /></button>
      <section class="panel today"><div class="row"><h2 class="grow">Today</h2>{!quiet && <small>{s.length ? `${s.length} day streak` : "Clear any game to start a streak"}</small>}</div>
        <div class="three">{three.map((g) => <button key={g.id} onClick={() => playDaily(g.id)}><span class={done.includes(g.id) ? "done" : ""}><Picture g={g} size={76} />{done.includes(g.id) && <i><Icon i="check" /></i>}</span><small>{g.title}</small></button>)}</div></section>
      {!quiet && <section class="panel quests"><div class="row"><h2 class="grow">Quests</h2>{ready ? null : <Filling />}</div>
        {ready > 0 && <button class="rockready" onClick={() => (opening.value = true)}><Drawn w={56} h={56} deps={[ready]} draw={(c) => { c.scale(0.56, 0.56); drawRock(c, 1, "#BFE9FF"); }} /><b>{ready === 1 ? "A geode is ready to crack" : `${ready} geodes are ready to crack`}</b></button>}
        {goals(day).list.map((x, i) => { const q = questOf(x.id), ok = reached(x); return <div class={`quest${ok ? " ok" : ""}`} key={x.id}><span class="grow">{q.text}<i><b style={{ width: `${(x.have / q.need) * 100}%` }} /></i></span>{ok ? <Icon i="check" /> : <><small>{x.have} / {q.need}</small><button aria-label={`Swap: ${q.text}`} title="Swap for another" onClick={() => swap(day, i)}><Icon d="M5 9A7.5 7.5 0 0 1 18.5 8M19 4V8.5H14.5M19 15A7.5 7.5 0 0 1 5.5 16M5 20V15.5H9.5" /></button></>}</div>; })}</section>}
      <button class="panel cavecard" onClick={() => m.open("cave")}><Drawn w={92} h={92} deps={[cave, caveCount(cave)]} draw={(c) => { c.beginPath(); c.roundRect(0, 0, 92, 92, 10); c.clip(); c.scale(92 / 400, 92 / 400); c.translate(0, -90); drawCave(c, moods[cave], (id) => owns(`cave${cave}:${id}`)); }} /><span class="grow"><b>{moods[cave].name}</b><small>{harvestDue() > 0 ? <em>{num(harvestDue())} gems to harvest</em> : want ? <>Next: {want.name.toLowerCase()}, {m.wallet() >= cost ? <em>ready to add</em> : `${num(cost - m.wallet())} more gems`}</> : "Finished"}</small><i><b style={{ width: `${(caveCount(cave) / things.length) * 100}%` }} /></i></span></button>
      {opening.value && <div class="modal"><RockSheet close={() => (opening.value = false)} /></div>}
      {recent.length > 0 && <section><h3>Carry on</h3><div class="strip">{recent.map((g) => <button key={g.id} class="panel" onClick={() => open(g)}><Picture g={g} size={44} /><span><b>{g.title}</b><small>{line(g)}</small></span></button>)}</div></section>}
      <div class="chips" role="group" aria-label="Kinds of game">{([["", "All"], ...shelves] as [Category | "", string][]).map(([c, name]) => <button key={c} aria-pressed={chip.value === c} onClick={() => (chip.value = c)}>{name}</button>)}</div>
      {chip.value ? <section><div class="shelf">{all.filter((g) => g.category === chip.value).map(tile)}</div></section> : <>
      {fav.length > 0 && <section><h3>Favourites</h3><div class="rail">{fav.map(tile)}</div></section>}
      {all.some((g) => g.together) && <section><h3>Play together</h3><div class="rail">{all.filter((g) => g.together).map(tile)}</div></section>}
      {shelves.map(([c, name]) => { const here = all.filter((g) => g.category === c && !g.together); return here.length > 0 && <section key={c}><div class="row railhead"><h3 class="grow">{name}</h3><button onClick={() => { chip.value = c; document.querySelector(".chips")?.scrollIntoView({ block: "start" }); }}>All {here.length}</button></div><div class="rail">{here.map(tile)}</div></section>; })}</>}
      </>}
    </main>
  );
}
