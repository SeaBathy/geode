// Makes data.ts: the everyday words used in puzzles, and the first 400 levels. Run from the web folder with Node 24: node src/games/wheel/make.mjs
import { readFileSync, writeFileSync } from "node:fs";
import words from "wordlist-english";
import { build, canSpell, cellsOf, pack, shape, TALL, unpack, WIDE } from "./rules.ts";

const read = (f) => readFileSync(`public/words/${f}.txt`, "utf8").split(/\s+/).filter(Boolean);
const easy = read("easy"), common = new Set(read("common")), dictionary = new Set(read("dictionary")), set = (s) => new Set(s.trim().split(/\s+/));
const regional = new Set(Object.keys(words).filter((k) => /^english\/(american|british|australian|canadian)$/.test(k)).flatMap((k) => words[k]));
// Left out: rude, sad, technical, old or awkward words.
const block = set(`
abide abort aborted abuse abusive addict adhere akin alas albeit algebra alpha amend amp apt arcane archaic arose arse ashcan assault assort atheism atheist axiom axis backlog baud beta bigot bitmap bloody bob bogus
bugger bullet buss bust byte cam cancer cant causal caveat circa codes coke compute con condom crass creed cult cums cursor cynic daft datum debug decode deduce deity delta denote derange despise deter devil devise devoid
dialect dies dire disc disk dogma dole draft duff duly dumb dying embed emulate encode enquire entail era ergo err ethic extant fainter finest fiscal fiver fuller fullest funeral gay gin god gut hardest hash hereby heresy
heroin hes huh impair impend imply inane incur indent infer integer inter interim invert invoke ion irate ken kernel lager lain largest latter leach lest libel linear linkage lisp liter loader lowest lust madness matrix
meter metre mod module mom mum mummy naked namely nay negate neural newest nil node nodes novice null numeric nun obsess onus optic opus oral ought parity parse payed pedant pending per physic ploy pope pro prone prose
proven pseudo purge putt quote rabid racial racism racist rarest realm rectify refute reign rend reread resent revert rewrote rout saki screw scum sect sector segment sexes sexist sic sigma silicon sin sine sinful slag
slowest sober sod spatial stark subset sundry syntax tab tend terror terse thee theorem thereof thesis thieve thou thy tire tires token tome topical torture tutor typeset ugh unduly unset unto ups usage utter vat vector
vend verbose via viable vice victim vile violent virgin void vomit vouch wary wed wee whence whereby whilst whim whom widest wive wont wrath yeti
`);
const add = set(`
ant bee owl elk emu ewe cub fox hen pup rye fig pea bun jam ham jug mop rug tub zip zoo kit gem hue ivy elm oak fir bud nap hop jog row sew dye den web wig yak yam gel inn jar lap pal pod sap tar vow wax
crab deer swan hawk moth wasp tuna pear plum lime kiwi leek herb oven sofa vase kite doll yoga harp moss vine twig reef tide dune silk wool lace ruby opal jade clay barn calf lamb pony foal hare newt crow dove yolk stew tart loaf tuba palm pine cork dome tent raft wink grin clap gull oats snap snow slam slap
pond peel peas beak beet bean bead chin claw coil cola crib dart dial flea fern germ gust hive hoop hose husk kale lava lily lobe mane mast mole mule oboe pail paws pear pest plum pods pram rake ramp rind robe sage sled slug soda spin stag stew swap sway tart thaw tofu toad tram vest volt wick yarn zest
camel koala panda zebra otter llama hippo rhino goose robin raven finch shark squid prawn coral trout peach grape melon mango berry olive bagel pasta salad bacon candy cocoa apron spoon ladle daisy tulip petal bloom cedar maple birch shore cabin igloo canoe ferry kayak yacht banjo cello organ
comet frost sleet puppy bunny chick hedge sauna pearl topaz crane stork moose windy foggy gravy syrup wafer pouch torch quilt medal kiosk lilac ivory latte waltz tango polka snore stool towel trail teddy tiara swoop swirl steak spark roast porch pecan paddle nacho minty lunar lemur latch kneel hound heron hazel groom flock
easel diner denim creek crate cloak chime cherub caper cacao bread brook braid blaze beads aroma
turtle badger beaver jaguar falcon spider lizard donkey walrus salmon oyster shrimp magpie toucan canary kitten cherry papaya pepper garlic ginger celery radish turnip muffin noodle pickle butter pillow candle saucer anchor sailor lagoon meadow canyon sunset meteor violet orchid button mitten sandal
velvet bronze riddle goblin pirate jigsaw marble trophy throne picnic bakery clover willow walnut almond cashew gallop giggle tickle wiggle sizzle sprout pebble puddle ripple lantern penguin dolphin giraffe panther hamster buffalo octopus ostrich sparrow pelican gorilla leopard
lobster pumpkin avocado coconut apricot spinach lettuce cabbage parsnip popcorn pancake biscuit brownie custard sunrise rainbow thunder iceberg volcano blossom cottage teacher painter blanket curtain cushion drawers slipper sweater trumpet bicycle balloon compass captain harvest gardens orchard
emerald diamond crystal stadium snorkel sandpit seaside seashell lullaby marbles nostril oatmeal pretzel raccoon sandals sardine scooter shampoo sprinkle starlet thimble toaster unicorn whisker
`);
const has = (...x) => x.some((y) => common.has(y));
// Plain plurals, -ed and -ing forms make dull answers; players still score them as bonus words.
const bent = (w) => (/[^s]s$/.test(w) && has(w.slice(0, -1), w.slice(0, -2), w.replace(/ies$/, "y"))) || (/ed$/.test(w) && w.length > 4 && has(w.slice(0, -1), w.slice(0, -2), w.slice(0, -3), w.replace(/ied$/, "y"))) || (/ing$/.test(w) && w.length > 5 && has(w.slice(0, -3), `${w.slice(0, -3)}e`, w.slice(0, -4)));
const usual = new Set([...words["english/10"], ...words["english/20"], ...add]);
const pool = [...new Set([...easy.filter((w) => !bent(w) || /^(this|bus|gas|news|yes|his|plus|lens|less|kiss|miss|boss|dress|glass|grass|class|cross|press|needs?)$/.test(w)), ...add])].filter((w) => w.length >= 3 && w.length <= 7 && !block.has(w) && !regional.has(w) && dictionary.has(w)).sort();

let h = 2024;
const random = () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
const levels = [], used = new Set(), often = new Map(), key = (w) => [...w].sort().join("");
for (let n = 1; n <= 400; n++) {
  const [size, count] = shape(n);
  let best = null, score = -1e9;
  // Many tries: take the base whose puzzle is compact, made of well-known words, and not full of words seen in recent levels.
  for (let t = 0, good = 0; t < 4000 && good < 30; t++) {
    const base = pool[Math.floor(random() * pool.length)];
    if (base.length !== size || used.has(key(base))) continue;
    const l = build(base, count, n <= 60 ? pool.filter((w) => usual.has(w)) : pool, random, 12);
    if (!l) continue;
    good++;
    const three = l.words.filter((p) => p.word.length === 3).length, v = -l.w * l.h * 0.25 - l.words.reduce((a, p) => a + (often.get(p.word) ?? 0) * 3, 0) - Math.max(0, three - count * 0.4) * 3 + (usual.has(base) ? 2 : 0);
    if (v > score) { score = v; best = [base, l]; }
  }
  if (!best) throw new Error(`level ${n}`);
  used.add(key(best[0])); for (const [w, k] of often) often.set(w, k * 0.96); for (const p of best[1].words) often.set(p.word, (often.get(p.word) ?? 0) + 1);
  levels.push(pack(best[1]));
}
// Every level is checked again from its packed form: in bounds, spelled from the wheel, letters agreeing, and every run of cells a listed word.
for (const s of levels) {
  const l = unpack(s), grid = new Map(), runs = new Set(l.words.map((p) => `${p.word}${p.x}${p.y}${p.down}`));
  if (l.w > WIDE || l.h > TALL) throw new Error(s);
  for (const p of l.words) { if (!canSpell(p.word, l.letters) || !dictionary.has(p.word)) throw new Error(s); cellsOf(p).forEach(([x, y], i) => { const k = `${x},${y}`; if (grid.has(k) && grid.get(k) !== p.word[i]) throw new Error(s); grid.set(k, p.word[i]); }); }
  for (const k of grid.keys()) for (const down of [false, true]) {
    let [x, y] = k.split(",").map(Number); const [dx, dy] = down ? [0, 1] : [1, 0];
    if (grid.has(`${x - dx},${y - dy}`)) continue;
    const sx = x, sy = y; let run = ""; while (grid.has(`${x},${y}`)) { run += grid.get(`${x},${y}`); x += dx; y += dy; }
    if (run.length > 1 && !runs.has(`${run}${sx}${sy}${down}`)) throw new Error(`${s}: ${run}`);
  }
}
writeFileSync("src/games/wheel/data.ts", `// Made by make.mjs.\n/** Everyday words that puzzles are made from. */\nexport const pool = "${pool.join(" ")}".split(" ");\n/** Letters, then each word with its column, row and 1 if it goes down. */\nexport const levels = \`${levels.join("\n")}\`.split("\\n");\n`);
console.log(pool.length, levels.length, levels.slice(0, 5), levels.slice(-3));
