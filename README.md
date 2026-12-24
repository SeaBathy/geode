# Geode

127 arcade, puzzle, word, card and brain games in one app, for Android and the web. Every good move cracks open a gem.

No ads, no purchases, no accounts, no tracking. Nothing ever goes online: the Android app's only network use is the Play together games, which talk straight to friends' phones on the same Wi-Fi or a phone's hotspot. The web version works offline after the first visit.

<p>
<img src="docs/hub.png" width="19%"> <img src="docs/play.png" width="19%"> <img src="docs/gems-game.png" width="19%"> <img src="docs/solitaire.png" width="19%"> <img src="docs/arrows.png" width="19%">
</p>

## Play it

- **In your browser, on any phone or computer:** [seabathy.github.io/geode](https://seabathy.github.io/geode/). After the first visit it works with no connection.
- **iPhone and iPad:** open that link in Safari, tap the Share button, then **Add to Home Screen**. Geode then opens full screen like an app and works offline.
- **Android:** install the APK from the [latest release](https://github.com/SeaBathy/geode/releases/latest), or open the link in Chrome and tap **Install**. The Play together games need the APK on each phone.
- **Updates come by themselves** in the browser and home-screen version: Geode checks for a new version when it opens, when you come back to it and every hour, and switches over within seconds, waiting only while a game is open.

## The games

| Shelf | Games |
|---|---|
| Play together | Gem Gulp, Crystal Clash, Gem Volley, Twin Snap, Crystal Crew |
| Arcade | Crystal Tower, Bubble Bastion, Prism Wing, Firefly Hour, Quartz Gate, Shard Throw, Gem Scythe, Gem Carillon, Land Claim, Glow Moth, Ridge Run, Moon Hare, Starhook, Cart Dash, Safe Crossing, Plunge, Gem Serpent, Lantern Break, Cavern Links, Hoop Streak, Crystal Pinball, Sky Shield, Air Puck, Sky Bridge, Colour Gate, Rock Drift, Moon Lander, Gem Archery, Gem Tap, Odd Gem, Darts, Echo, Cave Claw, Canyon Rally, Crystal Bowl, Balloon Rise, Light Trails, Crater Duel, Duel Pack |
| Match and merge | Queen Match, Spot Three, Mahjong, Gem Match, Gem Manor, Trinket Heap, Block Fit, Bubble Pop, Gem Drop, Number Merge, Tile Trio, Merge Workshop, Marble Loop, Ball Burst, Gem Hole, Gem Mine |
| Sort and escape | Colour Pour, Hex Stack, Slide Out, Arrow Escape, Car Jam, Path Link, Bus Bay, Pixel Pop, Pipe Turn, Slide Tiles |
| Brain teasers | Sudoku, Crowns, Minefield, Picture Cross, Chess, Four in a Line, Slice, Checkers, Reversi, Mancala, Dots and Boxes, Five in a Row, Fleet Hunt, Pairs, Code Breaker, Mill, Zero One, Gem Isles, Untangle, Skyline, Flip Grid, Ice Glide, Crate Cave, Cross Sums, Nine Boards |
| Words | Word Guess, Word Wheel, Word Search, Word Groups, Letter Hive, Word Rescue, Word Steps, Who's Out?, Guess It!, Sketch Guess |
| Cards and dice | Solitaire, Spider, Three Peaks, FreeCell, Pyramid, Fairway, Crazy Eights, Dominoes, Hearts, Race Home, Backgammon, Snakes and Ladders, Liar's Dice, Five Dice, Eight Ball Pool |
| Casino, for play chips only | Blackjack, Poker, Roulette, Baccarat, Three Card Poker, Video Poker, Count Drill |

- **Queen Match.** Swap pieces, set off lances, doves, firework boxes and mirror orbs, and help Queen Marigold restore the Sunwater Palace. 360 levels, no lives and no waiting, with music of its own.
- **Spot Three.** Search five busy little 3D worlds for the things on the cards, pinch to look closer, and clear them three at a time before the clock runs out. No lives and no waiting.
- **Kind by design.** No adverts and no real money anywhere. Only Gem Manor and Trinket Heap have hearts, which come back by themselves. Most games give you a few free hints and two second chances a level. A little more help costs gems you have earned, and no amount of gems can buy a whole win.
- **Today's three.** Three games a day, the same for everyone. Clearing any game keeps your day streak, and every seventh day earns a rest day.
- **Play together, each on your own phone.** Gem Gulp, Crystal Clash, Gem Volley, Twin Snap and Crystal Crew: one phone hosts, friends on the same Wi-Fi or the host's hotspot tap Join. No internet, no accounts. Each also has a practice mode against computer players.
- **Play friends on one phone.** Chess, Checkers, Reversi, Four in a Line, Mancala, Dots and Boxes, Five in a Row, Mill, Nine Boards, Crazy Eights, Dominoes, Backgammon and Air Puck have a two-player mode. Race Home, Snakes and Ladders, Liar's Dice, Light Trails and Crater Duel take up to four players, and Duel Pack is two players head to head. Who's Out?, Guess It! and Sketch Guess are party games for a group.
- **A place for every game.** Nineteen rendered worlds, from a crystal cave to a neon arcade, each with its own lettering and buttons. Turn it off with "Scenery in games" in Settings.
- **A store with no money in it.** A gift every day, a deal every day, backgrounds, card tables, card backs, bursts and helpers, all for gems you earn by playing. Player levels grow with every gem you find.
- **Medals to chase.** Every endless arcade game has bronze, silver, gold and crystal medals, each paying gems once.
- **Hard in the end.** Puzzles keep getting bigger and trickier to level 200 and beyond, with an easier one now and then. Higher levels pay more gems.
- **Reasons to play one more.** Crack open geodes, pick from three quests a day, charge up power-ups by playing well, and go back for three stars on any level. One switch turns the extras off.
- **One gem collection.** Eight gems, each growing its own crystal. Spend them on extra chances, looks and a crystal cave to build. They are only ever earned by playing.
- **Easy on the eyes.** Seven backgrounds, large pieces, colour-blind marks, and gentle or no effects.
- **Your progress is yours.** Save it to a file and load it on another device.

Needs Android 8.0 or newer with an up-to-date WebView, or any current browser.

## Building

You need JDK 21, the Android SDK (platform 36) and Node 22 or newer. From the `web` folder:

```
npm ci
npm run core      # compiles the mahjong rules from Kotlin to JavaScript
npm run dev       # try it in a browser
npm run build     # a ready-to-host site in web/dist
npm test          # plays every game in a browser (first run: npx playwright install chromium)
```

For the Android app:

```
npm run android   # in web: packs the games into the app
./gradlew :arcade:assembleDebug
```

| Folder | What it is |
|---|---|
| `web` | The app: hub, shared effects, and one folder per game in `web/src/games` |
| `arcade` | The Android app, a thin shell around `web` |
| `core` | Mahjong rules in Kotlin, used by `web` and `app` |
| `app` | A separate, fully native Android app with only the mahjong game |

Want to add a game? [How to make one](web/docs/MAKING-GAMES.md) explains it all; a game is one folder.

## Licence and thanks

[GPL-3.0](LICENSE). Built with [PixiJS](https://pixijs.com), [Preact](https://preactjs.com), [howler.js](https://howlerjs.com), [Planck.js](https://piqnt.com/planck.js), [three.js](https://threejs.org), [cannon-es](https://github.com/pmndrs/cannon-es), [js-chess-engine](https://github.com/josefjadrny/js-chess-engine), [Vite](https://vite.dev) and [Workbox](https://developer.chrome.com/docs/workbox) (MIT), and [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause). Number Merge adapts the rules of [2048](https://github.com/gabrielecirulli/2048) by Gabriele Cirulli (MIT). Word lists come from [SCOWL](http://wordlist.aspell.net) and [Wordnik](https://github.com/wordnik/wordlist) (MIT); see `web/public/words/SOURCES.txt`. The scenery and game covers are our own, modelled in code and rendered with [Blender](https://www.blender.org) (`art/`). Fonts are Noto Serif TC, Figtree, Lilita One, Sniglet, Patrick Hand, Black Ops One, Righteous, Russo One, Rye, DM Serif Display, Alfa Slab One, Abril Fatface, Bubblegum Sans, Germania One and Audiowide, all under the [SIL Open Font License](licenses). Each game folder has a `CREDITS.md`.
