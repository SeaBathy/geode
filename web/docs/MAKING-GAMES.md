# Making a game for Geode

Geode is one free, open source (GPL-3.0) app with many small games: no ads, no purchases, no accounts, no tracking, no network. They share one gem collection and one day streak. The games should feel as good as the best phone games, and be kinder.

## The shape of a game

A game is a folder, `src/games/<id>/`, and nothing outside it:

- `meta.ts` exports `meta: Meta` (title, shelf, how to play, hub picture). It loads with the hub, so it must stay tiny.
- `game.ts` exports `start(api): Handle`. It loads when opened. Split out `rules.ts`, `data.ts` and so on as you like.
- `CREDITS.md` lists every outside source: name, author, link, licence, what was used. Write "All original." if there are none.

Read these first: `src/arcade/types.ts` (the whole contract), `src/games/pour/` (a complete worked example), `src/art.ts` (`ramps`, `drawGem`, `mix` and the eight gem colours), `src/arcade/fx.ts` (what `api.burst`, `reward` and `say` do).

The shell already does the top bar, buttons, pause menu, how-to sheet, end sheet, gem flights, crystal bursts, sounds, saving, levels, daily games and streaks. Never rebuild any of it.

The shell gives up to three stars for a won level: one for clearing it, one for no hints, and one for `perfect` in `api.end` (or for no undo, if you leave `perfect` out). A variant can have its own `mode`, and `gallery.ts` can export pictures to collect.

Games with room for it can offer one power-up with `api.power`: the shell charges it with the gems the player earns, draws the button and remembers the charge. Leave it out of pure logic games. See [what makes each game fun](../../docs/WHAT-MAKES-IT-FUN.md).

## Rules

1. **Always winnable.** Every level must have a solution you have checked by solver or by construction. The same level must be the same puzzle everywhere: take all randomness that shapes it from `api.random()`. Making a level must take under 300 ms on a phone; if it can't, generate levels ahead into a small data file in your folder, with the script that made it.
2. **Kind, but you can lose.** Level 1 takes under a minute and teaches itself. Difficulty ramps gently past level 100, with an easier level now and then after a hard one. No waiting, nothing sold for money, no timers unless the game is about reflexes. A player gets **two second chances** an attempt (`api.chances`, `api.chance()`): more moves, another slot, taking back a disaster. With none left, call `api.end({ won: false, more: { label, act } })`; the shell then offers `more` for gems, at a price that doubles. Never hand out a rescue that can be repeated for free. Where undo or shuffle would win the game by itself, set `limits` in `meta.ts`, such as `{ undo: 3 }`; leave logic puzzles unlimited.
3. **Feels good.** Answer a touch in the same frame. Move things with easing over 120-250 ms, never teleport, never block input for long. Use `api.burst` + `api.chime(step)` for success with the step climbing along a chain, `api.say` for combos, `api.reward` about once per good move, and `api.buzz(6..20)`. Small touches get `api.sound("select")`. The best games of this kind share four things, so design for them: an answer to every touch that **grows with how well you did** (research finds this is what motivates; making everything flashy does the opposite); something **always about to happen** (a nearly full slot, a chain one step from going off); **curiosity** (hidden layers, what comes next, a picture appearing); and a **cascade you caused but did not fully foresee**. Build up to a big moment at the end of a level, let it play for about half a second, then call `api.end`.
4. **Easy on the eyes.** Use `api.look.scheme` colours and the gem ramps. Large pieces, large text (16 px or more; letters and digits in play 20 px or more), touch targets 44 px or more when there is any way to fit them. No emoji, no gradients for their own sake, no clutter. Must look right on all seven backgrounds, including the light one (`scheme.light`).
5. **For everyone.** With `api.look.colourblind`, nothing may depend on colour alone (pour shows one way: gem shapes). With `api.look.calm`, cut travel and shaking.
6. **Fits.** Works from 320 x 568 to a desktop window, upright and sideways, and keeps its state when resized. Draw at `devicePixelRatio`.
7. **Quiet when idle.** Stop the animation frame loop when nothing moves.
8. **Remembers.** `api.save` after every move, with enough to carry on exactly, including undo history (cap it at about 200 steps). `api.saved` came from storage: if it is malformed, start fresh instead of crashing.
   Hints: call `api.hinted()` each time one is really shown, never when there was none to give. Set `hints: [free, most]` in `meta.ts` so that all of them together solve well under half a level. For shortcut keys use `api.press("hint")`.
9. **`demo()` is honest.** It returns the next gesture a good player would make, at real positions, and must finish levels. The tests depend on it.
10. **Own names, own art.** Game rules are free for anyone; names, artwork, levels, sounds and word lists of commercial games are not. Never use a trademarked name (in text, code or comments) and never copy another game's look or levels.

## Action games

The shelf `arcade` is for games of reflexes and nerve. The rules above hold, with these changes. `src/games/tower/` is the worked example.

1. **Understood in five seconds, played with one thumb.** The first run needs no text beyond "Tap to start". The first 10 to 15 seconds are hard to lose.
2. **Short runs, instant again.** A first run lasts 20 to 60 seconds, a good one two to four minutes. After a loss, no more than 0.7 seconds until `api.end`. The player must see at once why they lost, and think "my fault, again".
3. **No two runs alike.** Things come in different mixes every time, but always fair: build them so that there is a way through, and prove it in `check.mjs`. Better still, let the player choose between upgrades or risks, so runs differ by what they did.
4. **Speed climbs, with breathers.** Never a wall. Keep something to reach every 10 to 20 seconds: a new zone or colour, a bigger prize, a new kind of obstacle.
5. **Risk pays.** Near misses, exact landings and long streaks earn more and sound better. The safe way always works too.
6. **Juice that grows with skill.** `api.tone` with a pitch that climbs with the streak, `stage.slow` on a narrow escape or a big hit, `stage.shake` for real impacts only. Never flash the whole screen.
7. **Use `stage.ts`** for the canvas, the fixed clock and pausing. All rules go in `rules.ts`, pure and without imports, moved on by `step(dt)`. Nothing moves until the first touch, after a pause or after a rescue. Save in `paused()` and now and then while playing; a reload carries on from there, waiting for a touch.
8. **Losing:** `chances: 1` in `meta.ts`, and `api.end({ won: false, title, figures, more: { label, act } })` every time. The shell offers `more` free once, once more for gems, then not at all. `act` must make the next seconds safe.
9. **Scores:** `api.score` as it goes. Set `medals` from `check.mjs`, which plays thousands of runs with first-time, casual, good and expert players (a reaction time and an error, never perfect): bronze is a casual player's good run, crystal an expert's rare one. Pay about 10 to 25 gems for two minutes of good play; `api.reward` now and then, not for everything.
10. **60 frames a second on a cheap phone:** draw repeated things once to a small canvas and copy them, no shadows or blur while moving, no more than about 200 moving things, and no new arrays by the hundred in every step.
11. **`pilot()`** says where a finger should be on this frame, or null for lifted. Make it good enough to play for 45 seconds, but `demo()` must still suggest something sensible to a slow tester within ten seconds.

## Reusing open source

Please do: a proven generator, solver or engine beats a new one. Check the licence file yourself. Fine: MIT, BSD, ISC, Apache-2.0, zlib, Unlicense, CC0, public domain, GPL-3.0 (or "2 or later"), CC BY for data. Not fine: no licence, GPL-2.0-only, anything non-commercial or no-derivatives. Copy only what you need into your folder, keep the copyright notice at the top of the file, and note it in `CREDITS.md`. Treat downloaded code as untrusted: read it, don't run its scripts.

Already installed, import freely inside `game.ts`: `planck` (physics), `chess.js`, `js-chess-engine`, `pixi.js`. Do not add packages. Word lists are in `public/words/`, fetched with `fetch("./words/common.txt")`: `easy` (9,800 everyday words, for answers), `common` (34,000, for bonus words), `dictionary` (129,000, for checking what people type).

Write plain, short English with British spelling. Comments only where the code can't speak for itself.

## Checking

```
npx tsc --noEmit
npx vite build
GAMES=<id>,<id> npx playwright test games
```

The test plays level 1 to the end by touch, reloads in the middle of level 30, and leaves pictures in `shots/*_g_<id>_*.png`. **Look at the pictures**: 1 (start), 2 (mid-play), 3 (end), 30, wide, small and paper, for `phone` and `desktop`. A green test with an ugly or empty picture is a failure.
