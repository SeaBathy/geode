# The big overhaul: music, sound and graphics for every game

Asked for on 2026-12-13: better graphics (3D where it suits), background music of its own for each kind of game,
better and different sound effects per game, all of it original. This is the plan, then the order of work.

## What the best phone games do (and what Geode lacked)

- **Music sets the mood and never tires.** Top casual games loop 1–3 minute tracks with A and B sections, soft
  enough to sit under the sound effects, a different style per game type (calm piano for puzzles, bouncy marimba for
  match games, driving synths for action). Geode had one track for everything, off by default.
- **Sound effects are layered and tuned to the action.** A good "match" is a pitched glassy hit plus a sparkle plus a
  low thump, climbing in pitch with combos; a good "drop" has a body and a tail. Geode's arcade sounds were single
  oscillators with no room.
- **Graphics: depth, light and motion.** Soft shadows, gradients that suggest a light source, squash and stretch,
  particles on every success, screen shake on big moments, and real 3D where the object is a 3D thing (dice, balls,
  pins, boards).

## The plan

### Phase 1: every game at once
1. **Music engine** (`src/arcade/music.ts`): a small sequencer in Web Audio with pads, plucks, bells, marimba, bass,
   piano-like keys, harpsichord and drums, a soft room echo and a limiter. Songs are written as chord progressions,
   bass and drum patterns, with melodies grown from a seeded motif per song, in A and B sections, so they vary but
   stay the same song every time. No audio files, nothing licensed.
2. **Sixteen songs**, one per mood, chosen per game (and by shelf where a game has no song of its own):
   home, neon arcade, space, sport, racing, match garden, gem mine, clockwork sorting, quiet study, old library
   (board games), velvet lounge (cards), paper kites (words), party (play together), tide pools (calm puzzles),
   royal gardens (Gem Manor), market day (Trinket Heap).
3. **Richer sound for every arcade tone**: the shared tones get a second voice, a little room echo and a soft
   attack, so all 115 games sound fuller before any game is touched.
4. Music follows the Music slider, which is turned up by default for new players, stops in the background and while
   paused, and fades between songs.

### Phase 2: game by game
For each game: its own sound set (what it hits, drops, wins), lighting and depth in its drawing, particles and
motion on every success, and 3D where the game is about solid things:

| Shelf | Games | Main work |
|---|---|---|
| Cards and dice | Five Dice, Liar's Dice, Backgammon, Race Home, Snakes and Ladders | 3D dice that really roll (three.js + physics) |
| Cards and dice | Solitaire, FreeCell, Spider, Pyramid, Three Peaks, Fairway, Hearts, Crazy Eights, Dominoes | card art with depth and shine, felt table, deal and win flourishes |
| Arcade, sport | Crystal Bowl, Darts, Cavern Links, Hoop Streak, Air Puck, Gem Archery, Crystal Pinball | 3D scenes: lanes and pins, a board, a course, a table |
| Arcade, other | the remaining 37 | lighting, parallax backdrops, trails, shake, per-game sound |
| Brain | Chess, Checkers, Reversi, Mill, Mancala, Four in a Line, Five in a Row, Nine Boards | 3D-looking boards and pieces, moves that arc and land |
| Brain | the logic puzzles | calm, polished boards; satisfying fills and solves |
| Match | Gem Match, Bubble Pop, Gem Drop, Block Fit and the rest | the Gem Manor treatment: shards, rings, flight to goals |
| Sort | all ten | crisper pieces, slides with weight, clear win moments |
| Words | all ten | paper and ink look, letter tiles with depth, typing sounds |

### Order of work
Phase 1 first (it helps every game), released on its own. Then shelves in this order, releasing after each:
cards and dice (3D dice first), arcade sport (3D), match, arcade others, brain, sort, words. Every game is tested
as it is finished (play-through, reload, long-play rest check, iPhone engine) before a release.
