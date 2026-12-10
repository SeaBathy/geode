// Makes data.ts from public/words/easy.txt. Run from the web folder: node src/games/guess/make.mjs
import { readFileSync, writeFileSync } from "node:fs";
import words from "wordlist-english";

const read = (f) => readFileSync(`public/words/${f}.txt`, "utf8").split(/\s+/).filter(Boolean);
const easy = read("easy"), common = new Set(read("common")), dictionary = new Set(read("dictionary"));
const regional = new Set(Object.keys(words).filter((k) => /^english\/(american|british|australian|canadian)$/.test(k)).flatMap((k) => words[k]));
const set = (s) => new Set(s.trim().split(/\s+/));

// Left out by hand: rude, sad, technical, old, regional, comparatives and past forms that feel unfair.
const drop = set(`
akin alas baud beta blew bred bust buss byte came cant cite coke cult cums daft dies dire disc disk dole done drew duff dumb duly ergo fell felt flew gave goes grew hash held hung jerk kept knew laid lain lent lest lisp
lust made null onus opus oral paid pope ploy punt putt rang rend rode rout said sang sank scum sect sent sine slag slid sped sung sunk swam swum thee thou tire told took tore torn tome unto vend vice went were wive woke wont wore worn been info
abort abuse alias axiom bible bigot borne burnt circa crass creed cynic datum debug deity deter devil dogma draft drank ethic farce fewer finer fiver glean goody gross idiom inane incur infer inter irate leach libel lorry maize mania
meter mummy naked newer nicer older optic parse pence petty prone purge rabid rarer roman safer sexes sigma spoke stark swore sworn terse tying undid unset vicar vomit whoop wider wiser wrath lager lousy
addict albeit advert aerial allege anorak append arcane ashcan assort bigger bitmap bloody boggle bugger cancer causal caveat censor choral clique closer clothe concur condom dealer deduce deeper demise denote devoid dreary drivel easier equate expiry extant
fairer famine faster faucet fender fewest filthy finest fiscal floppy french fuller garble gotten guinea hacker harder hereby heresy heroin higher humane impair impend kernel kidnap larger latter lesser lethal livest loader longer louder lowest mangle misled
nearer negate neural newest nicest obsess oldest parity pedant petrol physic plague poorer porter pseudo racial racism racist rarest refute repent reread resent richer sadden safest scotch sexist sicken sinful slower smoker sordid sought spigot subset sundry syntax
terror thesis thieve toward trusty unduly unread upward usable vector victim virgin whence whilst wholly widest wildly wisest humbly sprang versus
`);
// Friendly words the list was missing.
const add = set(`
crab deer swan hawk moth wasp tuna pear plum lime kiwi leek herb oven sofa vase kite doll yoga harp moss vine twig reef tide dune silk wool lace ruby opal jade clay buoy barn calf lamb pony foal hare newt crow dove yolk stew tart loaf tuba palm pine cork dome tent raft wink grin clap gull
camel koala panda zebra otter llama hippo rhino goose robin raven finch shark squid prawn coral trout peach grape melon mango berry olive bagel pasta salad bacon candy cocoa apron spoon ladle daisy tulip petal bloom cedar maple birch shore cabin igloo canoe ferry kayak yacht banjo cello
comet frost sleet puppy bunny chick hedge sauna pearl topaz crane stork moose windy foggy gravy syrup wafer pouch torch quilt medal kiosk jumbo lilac ivory latte waltz tango polka
turtle badger beaver jaguar falcon spider lizard donkey walrus salmon oyster shrimp magpie toucan canary kitten cherry papaya pepper garlic ginger celery radish turnip muffin noodle pickle butter pillow candle saucer anchor sailor lagoon meadow canyon sunset meteor violet orchid button mitten sandal
velvet bronze riddle goblin pirate jigsaw marble trophy throne picnic bakery clover willow walnut almond cashew gallop giggle tickle wiggle sizzle sprout pebble puddle ripple
`);
const bent = (w) => {
  const has = (...x) => x.some((y) => common.has(y));
  return (/[^s]s$/.test(w) && has(w.slice(0, -1), w.slice(0, -2), w.replace(/ies$/, "y"))) || (/ed$/.test(w) && has(w.slice(0, -1), w.slice(0, -2), w.slice(0, -3), w.replace(/ied$/, "y"))) || (/ing$/.test(w) && has(w.slice(0, -3), `${w.slice(0, -3)}e`, w.slice(0, -4)));
};
const base = new Set([10, 20].flatMap((n) => words[`english/${n}`]));
// The first ten are friendly ones.
const first = { 5: "heart beach smile plant cloud bread music dance lemon horse", 4: "milk bird cake snow moon game star lion fish song", 6: "garden friend planet orange winter market pencil silver castle monkey" };
const out = {};
for (const n of [5, 4, 6]) {
  const list = [...new Set([...easy.filter((w) => !bent(w) && !drop.has(w)), ...add])].filter((w) => w.length === n && !regional.has(w));
  for (const w of list) if (!dictionary.has(w)) throw new Error(w);
  const share = {}; for (const w of list) for (const l of new Set(w)) share[l] = (share[l] ?? 0) + 1 / list.length;
  // Hard words have rare or doubled letters, many look-alikes, and are seldom seen.
  const hard = (w) => {
    const twins = list.filter((x) => [...x].filter((l, i) => l !== w[i]).length === 1).length;
    return -[...new Set(w)].reduce((a, l) => a + share[l], 0) * 0.9 + (n - new Set(w).size) * 0.15 + twins * 0.07 + (base.has(w) ? 0 : 0.25);
  };
  // A little noise, the same on every run, so neighbours in the list are not alike.
  const noise = (w) => { let h = 7; for (const l of w) h = (Math.imul(h, 31) + l.charCodeAt(0) * 2654435) | 0; return ((h >>> 8) % 1000) / 1000; };
  out[n] = list.map((w) => [hard(w) + noise(w) * 0.9, w]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  out[n] = [...new Set([...first[n].split(" "), ...out[n]])];
}
writeFileSync("src/games/guess/data.ts", `// Made by make.mjs: hidden words, roughly from easy to hard.\nexport const answers: Record<string, string> = {\n${[5, 4, 6].map((n) => `  ${n}: "${out[n].join(" ")}",`).join("\n")}\n};\n`);
for (const n of [5, 4, 6]) console.log(n, out[n].length, out[n].slice(0, 30).join(" "));
