// Checks every puzzle: shape, spelling, and that only one solution exists. Run from the web folder with Node 24: node src/games/groups/check.mjs
// A word fits a group if the puzzle says so, if any other group with the same name holds it, or if word play can be tested here.
import { readFileSync } from "node:fs";
import words from "wordlist-english";
import { puzzles } from "./data.ts";
import { solutions } from "./rules.ts";

const dictionary = new Set(readFileSync("public/words/dictionary.txt", "utf8").split(/\s+/));
const regional = new Set(Object.keys(words).filter((k) => /^english\/(american|british|australian|canadian)$/.test(k)).flatMap((k) => words[k]));
const list = (s) => s.split(" ");
const animals = list("ant ape ass asp bat bear bee boar bug bull calf cat colt cow crab crow cub deer dog dove duck eel elk emu ewe flea fly foal fox frog gnat gnu goat goose hare hen hog horse kid lamb lark lion lynx mole moose moth mouse mule newt otter owl ox panda pig pony pup puma ram rat seal shark sheep shrew slug snail snake squid stag stoat swan tick tiger toad vole wasp whale wolf worm yak zebra eagle wren");
const body = list("arm back brow calf cheek chest chin ear elbow eye face finger foot hair hand head heel hip jaw knee leg lip lung mouth nail neck nose palm rib shin skin skull spine thigh thumb toe tooth waist wrist"), colours = list("black blue brown cream gold green orange pink purple red silver tan teal violet white yellow"), away = (w, l) => l.some((x) => x.length === w.length && [...x].filter((c, i) => c !== w[i]).length === 1);
const holds = (w, l) => l.some((x) => w.includes(x) && w !== x), starts = (w, l) => l.some((x) => w.startsWith(x) && w !== x);
const play = {
  "Hiding a number": (w) => holds(w, list("one two three four five six seven eight nine ten")),
  "Hiding a body part": (w) => holds(w, body), "Hiding an animal": (w) => holds(w, animals), "Hiding a colour": (w) => holds(w, colours),
  "Hiding a drink": (w) => holds(w, list("tea gin rum wine ale beer milk cola port cocoa soda")), "Hiding a tree": (w) => holds(w, list("oak ash elm fir pine yew palm cedar beech maple")),
  "Hiding something to wear": (w) => holds(w, list("hat cap cape coat vest robe tie shoe boot sock belt bra gown sari scarf")),
  "Animal after the first letter": (w) => animals.includes(w.slice(1)), "Body part after the first letter": (w) => body.includes(w.slice(1)),
  "Starts with a vehicle": (w) => starts(w, list("car van bus cab tram jet taxi bike truck train")), "Starts with an animal": (w) => starts(w, animals),
  "Starts with a short month": (w) => starts(w, list("jan feb mar apr may jun jul aug sep oct nov dec")), "Starts with a short weekday": (w) => starts(w, list("mon tue wed thu fri sat sun")),
  "No A, E, I, O or U": (w) => !/[aeiou]/.test(w), "Double O": (w) => w.includes("oo"), "Same backwards": (w) => [...w].reverse().join("") === w, "First letter is silent": (w) => /^(kn|gn|wr|hour|hon|ps)/.test(w),
  "One letter from a colour": (w) => away(w, colours), "One letter from an animal": (w) => away(w, animals), "One letter from a body part": (w) => away(w, body),
};
const same = new Map();
for (const g of puzzles.flat()) { if (!same.has(g.name)) same.set(g.name, new Set()); for (const w of [...g.words, ...g.also]) same.get(g.name).add(w); }

let bad = 0; const say = (n, t) => { bad++; console.log(`puzzle ${n}: ${t}`); }, seen = new Map();
puzzles.forEach((p, i) => {
  const n = i + 1, all = p.flatMap((g) => g.words);
  if (p.length !== 4 || all.length !== 16 || new Set(all).size !== 16) return say(n, "needs sixteen different words");
  for (const w of all) { if (w.length > 9) say(n, `${w} is long`); if (regional.has(w)) say(n, `${w} is spelled differently elsewhere`); if (!dictionary.has(w) && !/^(mars|venus|saturn|jupiter|neptune|yo-yo|wal|coco|el|ox|or|so|up|gouda|barcode)$/.test(w)) say(n, `${w} is not in the dictionary`); }
  const fits = p.map((g) => new Set(all.filter((w) => {
    if (g.words.includes(w) || g.also.includes(w)) return true;
    const [pre, post] = g.name.includes("___") ? g.name.toLowerCase().split("___").map((x) => x.trim()) : [], joined = pre !== undefined && dictionary.has(pre + w + post);
    if (joined || play[g.name]?.(w)) { console.log(`  note ${n}: ${w} also fits ${g.name}`); return true; }
    return same.get(g.name).has(w);
  })));
  for (const g of p) { for (const w of g.also) if (!all.includes(w)) say(n, `${w} is not in the puzzle`); if (play[g.name]) for (const w of g.words) if (!play[g.name](w)) say(n, `${w} does not fit ${g.name}`); }
  const k = solutions(all, fits); if (k.length !== 1) say(n, `${k.length} solutions: ${k.slice(0, 3).map((s) => s.map((x) => x.join(" ")).join(" / ")).join("  OR  ")}`);
  for (const g of p) { const key = [...g.words].sort().join(" "); if (seen.has(key)) say(n, `repeats a group of ${seen.get(key)}`); seen.set(key, n); }
});
// Words of one group that other groups with the same tag hold, for a read by eye with: node check.mjs near
if (process.argv[2] === "near") puzzles.forEach((p, i) => p.forEach((g) => p.forEach((h) => { if (g !== h && g.tag !== "?" && g.tag !== "x") for (const w of h.words) if (!g.also.includes(w) && puzzles.flat().some((o) => o.tag === g.tag && o.words.includes(w))) console.log(`  near ${i + 1}: ${w} (${h.name}) and ${g.name}`); })));
console.log(`${puzzles.length} puzzles, ${bad} problems`);
process.exitCode = bad ? 1 : 0;
