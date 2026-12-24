# Queen Match: shared plan

A match-three level game for Geode (`id: "queen"`, title "Queen Match", category "match", mode "levels"). It follows the
design principles of the big royal match-three games (short levels, clear goals, generous specials, a palace to restore, a
character who reacts) with everything of our own. **Never copy** another game's name, character, piece designs, boards,
level layouts, room designs, texts, sounds or interface art, and do not look at their files for tracing or measuring.
Gem Manor (`src/games/manor`) is our own code: its engine may be reused and extended. Leave Gem Manor itself unchanged.

## World
Queen Marigold returns to the Sunwater Palace, a sea-side palace the tide and weeds have taken back. Early thirties, warm
brown skin, big dark curls with marigold flowers, small gold circlet, teal and coral dress, quick and funny. Palette: sea
teal, coral, cream stone, warm gold; painted-toy 3D look like Geode's covers (`art/covers.py`, `art/kit.py`): rounded forms, soft light, crisp edges.

## Pieces (colour numbers are fixed)
0 rose (red) · 1 teacup (blue) · 2 pear (green) · 3 bell (gold) · 4 butterfly (violet) · 5 seashell (pink-white).
Each must be told apart by outline alone. Specials: ROW/COL = lance (four in a line), DART = dove (a square of four; flies
to what the goals need), BOMB = firework box (L or T), PRISM = mirror orb (five in a line).

## Blockers and goals
Gem Manor's: boxes 1-3 layers (here: hat boxes), lawn (here: spilled ink, cleared by matching on it), chains (here: ribbons),
grass (here: marigold carpet, spread by matching). New: VASE (2 hits, only specials or neighbouring matches), CLAM (opens
and closes every move, only hit while open, holds a pearl to collect), VINE (grows one cell after a move in which no vine
was cut), DROP items (a tea trolley that must reach the bottom row). Introduce one at a time, first in a very easy level.
Every tenth level is hard. Every fifteenth is a **tide level**: no move limit but a rising tide, pushed back by matches;
Queen Marigold is on the sandbank. Kind by design: no lives, no waiting, no ads, no real money, no pressure texts.

## Files and owners
- `rules.ts`, `levels.ts`, `check.mjs`, `data.ts`: RULES agent. Pure, no imports, no drawing. **Contract:** keep every export name and
  signature of `src/games/manor/rules.ts` (level, deal, legal, moves, play, best, smash, boost, starters, finale, reshuffle,
  target, clone, won, needOf, kind, colour, isGem, near, State, Level, Step, Fx, Booster, Starter, constants). Additions
  are optional fields: `Level.vases/clams/vines/drops/tide?`, `State.vase/clam/vine/drop/tide?`, `Step.vases/clams/vines/drops/tide?`
  (`[cell, left][]` for vases; `[cell, open][]` for clams; `{ cut: number[]; grown: number[] }` for vines; `[from, to][]` for drops,
  to = -1 when it leaves the board; tide = new height 0-1), goals VASES = 10, PEARLS = 11, VINES = 12, DROPS = 13.
- `art/queen.py` and `web/public/queen/*.webp`, plus `src/games/queen/pictures.ts` (names, sizes, a loader): ART agent.
  Transparent: `p0..p5`, `lance`, `box` (firework box), `dove`, `orb`, `hat1..hat3`, `vase2`, `vase1`, `clam_open`, `clam_shut`, `pearl`,
  `vine`, `ribbon`, `trolley`, `mari_happy`, `mari_talk`, `mari_cheer`, `mari_worried` (waist up), boosters `b_hammer`, `b_row`, `b_col`, `b_shuffle`.
  Rooms, 900x1200: `room<k>_0` (ruined) and `room<k>_1` (restored), k = 0..4: gate, fountain court, tea room, ballroom, lighthouse
  terrace. Each room is restored in 8 tasks: also `room<k>.json` with eight masks as polygons in 0-1 coordinates, so the game can
  reveal the restored picture part by part.
- `game.ts`, `view.ts`, `store.ts`, `palace.ts`, `meta.ts`, `sounds.ts`, `CREDITS.md`: GAME agent. Must run before the art exists (draw simple shapes when a picture is missing).

## Art is split between four agents (this replaces the single ART owner above)
All use headless Blender on the processor (Cycles, never the graphics card), at most 3 render threads each, low priority.
- **PIECES**: `art/queen.py`; pieces, specials, blockers, pearl, trolley, boosters; and `src/games/queen/pictures.ts` with EVERY name below.
- **QUEEN**: `art/queen_mari.py`; `mari_happy/talk/cheer/worried` (waist up, about 700x800) and `mari_full` (full figure, about 700x1100).
- **ROOMS**: `art/queen_rooms.py`; `room0..4_0`, `room0..4_1`, `room0..4.json`.
- **STAGE**: `art/queen_ui.py`; everything around the board: `frame` (board frame, nine-slice, corners 96 px in a 384 px square),
  `cell_a`, `cell_b` (board cells), `goalbar`, `moves` (moves counter plate), `btn`, `btn_gold`, `ribbon_win`, `chest_shut`, `chest_open`, `star`,
  `star_empty`, `backdrop0..4` (900x1600 play backgrounds, soft and calm behind the board, one per room), `tide` (water surface strip that tiles
  sideways), effect sprites `fx_flash`, `fx_ring`, `fx_spark`, `fx_petal`, `fx_shard`, `fx_smoke`, `fx_beam`, `fx_drop`, and `logo` (the words Queen Match).
Shared look, so it all belongs together: key light warm from the upper left, cool sea-coloured fill from the right, thin bright rim; filmic but
saturated; materials are glazed china, polished gold, lacquered wood, velvet and wet stone; bevels on every edge; nothing left as a bare primitive.
All web files go to `web/public/queen/`, raw renders to `art/out/queen/<agent>/`. `art/kit.py` is shared: read it, don't change it; put helpers in your own script.

## Working rules for every agent
- The PC is shared with the user, who needs it usable: run every build, test, capture and Blender render through
  `python shots/low.py <command>` (from `web/`), one heavy job per agent at a time, and at most ONE test browser per agent.
- Never commit, push, publish, switch branches, stash, or reset. Never edit files you don't own; ask the main agent. No emulator.
- `web/dist` and the server on port 4391 belong to the TEST agent. Others build with `--outDir` into their own scratch folder and
  serve that with `python -m http.server`. Stop only programs you started, by process id.
- Works from 320x568 to desktop, on touch and mouse, with calm mode (no motion) and strong colours. The player reads plain English: short, no hype.
