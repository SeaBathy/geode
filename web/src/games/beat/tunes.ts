// The tunes of Gem Carillon as letters. C is middle C and c the octave above, ^ raises and _ lowers by a half step, numbers are lengths, z is a rest and | ends a bar.
// The sources are in CREDITS.md. check.mjs counts every bar.

export interface Tune {
  id: string; name: string; by: string; gem: number;
  /** Quarter notes a minute at the start, quarter notes in one letter, letters in a bar. */ pace: number; unit: number; bar: number;
  /** Sharps in the key. */ key: number; /** Half steps to move it all by. */ shift: number;
  /** One group of chords for each bar. */ chords: string; notes: string; beat: "march" | "waltz" | "flow" | "dance" | "harp";
  /** How much faster it ends than it started. */ rise: number;
  /** Long tunes are played in parts: first bar, and the one after the last. */ parts?: [number, number][];
}
export const tunes: Tune[] = [
  { id: "joy", name: "Ode to Joy", by: "Beethoven", gem: 4, pace: 108, unit: 1, bar: 4, key: 0, shift: 5, beat: "march", rise: 0.08,
    notes: "EEFG|GFED|CCDE|E3/2D/2D2|EEFG|GFED|CCDE|D3/2C/2C2|DDEC|DE/2F/2EC|DE/2F/2ED|CDG,2|EEFG|GFED|CCDE|D3/2C/2C2",
    chords: "C|G|Am|G|C|G|Am|G C|G C|G C|G E|D G|C|G|Am|G C" },
  { id: "water", name: "Deep Water", by: "Geode", gem: 0, pace: 122, unit: 0.5, bar: 6, key: 1, shift: 0, beat: "waltz", rise: 0.08, parts: [[0, 16], [16, 32]],
    notes: "B4g2|f4e2|B6|A2G2A2|B4e2|d4B2|A6|F2G2A2|G4e2|d4c2|B6|c2B2A2|G4B2|A4^D2|E6|E6|e2f2g2|a4g2|f2g2f2|d6|c2e2g2|f4e2|^d2e2f2|B6|e2f2g2|b4a2|g2a2g2|e6|c2B2A2|G4F2|E6|E6",
    chords: "Em|Em|Em|C|G|G|D|D|C|Am|Em|Am|Em|B|Em|Em|Em|Am|D|G|C|Am|B|B|Em|Em|C|Em|Am|B|Em|Em" },
  { id: "minuet", name: "Minuet in G", by: "Petzold", gem: 1, pace: 116, unit: 0.5, bar: 6, key: 1, shift: 0, beat: "waltz", rise: 0.08, parts: [[0, 16], [16, 32]],
    notes: "d2GABc|d2G2G2|e2cdef|g2G2G2|c2dcBA|B2cBAG|F2GABG|A6|d2GABc|d2G2G2|e2cdef|g2G2G2|c2dcBA|B2cBAG|A2BAGF|G6|b2gabg|a2defd|g2efgd|^c2B^cA2|AB^cdef|g2f2e2|f2A2^c2|d6|d2GFG2|e2GFG2|d2c2B2|AGFGA2|DEFGAB|c2B2A2|BdG2F2|G6",
    chords: "G|G|C|G|Am|G|D|D|G|G|C|G|Am|G|D|G|G|D|Em|A|A|Em|A|D|G|C|G|D|D|Am|D|G" },
  { id: "canon", name: "Canon in D", by: "Pachelbel", gem: 7, pace: 112, unit: 1, bar: 4, key: 2, shift: 0, beat: "harp", rise: 0.08, parts: [[0, 12], [8, 20]],
    notes: "f2e2|d2c2|B2A2|B2c2|DFAG|FDFE|DB,DA|GBAG|FDEc|dfaA|BGAF|Ddd3/2c/2|af/2g/2af/2g/2|a/2A/2B/2c/2d/2e/2f/2g/2|fd/2e/2fF/2G/2|A/2B/2A/2G/2A/2F/2G/2A/2|GB/2A/2GF/2E/2|F/2E/2D/2E/2F/2G/2A/2B/2|GB/2A/2Bc/2d/2|A/2B/2c/2d/2e/2f/2g/2a/2",
    chords: "D A|Bm F#m|G D|G A|D A|Bm F#m|G D|G A|D A|Bm F#m|G D|G A|D A|Bm F#m|G D|G A|D A|Bm F#m|G D|G A" },
  { id: "lantern", name: "Lantern Caves", by: "Geode", gem: 3, pace: 114, unit: 0.5, bar: 8, key: 0, shift: -2, beat: "dance", rise: 0.08,
    notes: "A2e2dcA2|c2f2ecA2|G2c2edc2|B2d2gfd2|A2e2dcA2|f2ecA2c2|edcde2g2|^g2e2B2E2|a2gea2ge|f2ecf2ec|g2ecg2ec|dBGBd4|ageagea2|fecfecf2|gfedcBAG|A8",
    chords: "Am|F|C|G|Am|F|C|E|Am|F|C|G|Am|F|G|Am" },
  { id: "elise", name: "For Elise", by: "Beethoven", gem: 5, pace: 70, unit: 0.25, bar: 6, key: 0, shift: 0, beat: "flow", rise: 0.08, parts: [[1, 23], [15, 37]],
    notes: "z4e^d|e^deB=dc|A2zCEA|B2zE^GB|c2zEe^d|e^deB=dc|A2zCEA|B2zEcB|A2zBcd|e3Gfe|d3Fed|c3Edc|B2zEez|zee'zz^d|ezz^de^d|e^deB=dc|A2zCEA|B2zE^GB|c2zEe^d|e^deB=dc|A2zCEA|B2zEcB|A2zBcd|e3Gfe|d3Fed|c3Edc|B2zEez|zee'zz^d|ezz^de^d|e^deB=dc|A2zCEA|B2zE^GB|c2zEe^d|e^deB=dc|A2zCEA|B2zEcB|A6",
    chords: "-|-|Am|E|Am|-|Am|E|Am|C|G|Am|E|E|E|-|Am|E|Am|-|Am|E|Am|C|G|Am|E|E|E|-|Am|E|Am|-|Am|E|Am" },
  { id: "sleeves", name: "Greensleeves", by: "Trad. English", gem: 1, pace: 96, unit: 0.5, bar: 6, key: 0, shift: 2, beat: "waltz", rise: 0.1,
    notes: "z5A|c2de3/2^f/2e|d2BG3/2A/2B|c2AA3/2^G/2A|B2^GE2A|c2de3/2^f/2e|d2BG3/2A/2B|c3/2B/2A^G3/2^F/2^G|A3A3|g3g3/2^f/2e|d2BG3/2A/2B|c2AA3/2^G/2A|B2^GE3|g3g3/2^f/2e|d2BG3/2A/2B|c3/2B/2A^G3/2^F/2^G|A6",
    chords: "-|Am|G|Am|E|Am|G|Am E|Am|C|G|Am|E|C|G|Am E|Am" },
  { id: "king", name: "Hall of the Mountain King", by: "Grieg", gem: 2, pace: 112, unit: 0.5, bar: 8, key: 2, shift: 0, beat: "march", rise: 0.45,
    notes: "B,CDEFDF2|^EC^E2=E=C=E2|B,CDEFDFB|AFDFA4|B,CDEFDF2|^EC^E2=E=C=E2|B,CDEFDFB|AFDFA4|F^G^ABc^Ac2|d^Ad2c^Ac2|F^G^ABc^Ac2|d^Ad2c4|Bcdefdf2|^ec^e2=e=c=e2|Bcdefdfb|afdfa4|Bcdefdf2|^ec^e2=e=c=e2|Bcdefdfb|b2B2b4",
    chords: "Bm|F#|Bm|D|Bm|F#|Bm|D|F#|F#|F#|F#|Bm|F#|Bm|D|Bm|F#|Bm|Bm" },
  { id: "reel", name: "Quartz Reel", by: "Geode", gem: 6, pace: 116, unit: 0.5, bar: 8, key: 2, shift: 0, beat: "dance", rise: 0.1,
    notes: "d2fdadfd|e2gebege|d2fdadfa|geced4|A2dAfAdA|B2dBgBdB|Adfagfed|ceAcd4|a2afdfa2|b2bgegb2|agfedcBA|Bcdef2A2|a2afdfa2|b2bgegb2|afgefdec|d8",
    chords: "D|Em|D|A D|D|G|D|A D|D|G|D|G A|D|G|A|D" },
  { id: "cancan", name: "Infernal Galop", by: "Offenbach", gem: 5, pace: 126, unit: 0.5, bar: 4, key: 0, shift: 2, beat: "march", rise: 0.15,
    notes: "C4|DFED|G2G2|GAEF|D2D2|DFED|CcBA|GFED|C4|DFED|G2G2|GAEF|D2D2|DFED|CGDE|C4|c4|dfed|g2g2|gaef|d2d2|dfed|cBAG|GFED|c4|dfed|g2g2|gaef|d2d2|dfed|cGde|c4",
    chords: "C|G|C|C|G|G|C|G|C|G|C|C|G|G|C G|C|C|G|C|C|G|G|C|G|C|G|C|C|G|G|C G|C" },
  { id: "march", name: "Turkish March", by: "Mozart", gem: 4, pace: 112, unit: 0.25, bar: 8, key: 0, shift: 0, beat: "march", rise: 0.1,
    notes: "z4BA^GA|c2z2dcBc|e2z2fe^de|ba^gaba^ga|c'4a2c'2|b2a2g2a2|b2a2g2a2|b2a2g2^f2|e4e2f2|g2g2agfe|d4e2f2|g2g2agfe|d4c2d2|e2e2fedc|B4c2d2|e2e2fedc|B4BA^GA|c2z2dcBc|e2z2fe^de|ba^gaba^ga|c'4a2b2|c'2b2a2^g2|a2e2f2d2|c4B3A|A8",
    chords: "-|Am|Am|Am|Am|Em|Em|B|Em|C|G|C|G|Am|E|Am|E|Am|Am|Am|F|Am E|Am Dm|Am E|Am" },
  { id: "tell", name: "William Tell Gallop", by: "Rossini", gem: 2, pace: 118, unit: 0.25, bar: 8, key: 0, shift: 4, beat: "march", rise: 0.12,
    notes: "z6GG|G2GGG2GG|c2d2e2GG|G2GGG2ce|d2B2G2GG|G2GGG2GG|c2d2e2ce|g5fed|c2e2c2GG|G2GGG2GG|c2d2e2GG|G2GGG2ce|d2B2G2GG|G2GGG2GG|c2d2e2ce|g5fed|c2e2c2z2|e2ede2ed|e2g2g2fe|d2dcd2dc|d2f2f2ed|e2ede2ed|e2g2c'2ba|g2f2e2d2|c2e2c2GG|G2GGG2GG|c2d2e2GG|G2GGG2ce|d2B2G2GG|G2GGG2GG|c2d2e2ce|g5fed|c8",
    chords: "-|C|C|C|G|C|C|G|C|C|C|C|G|C|C|G|C|C|C|G|G|C|C|G|C|C|C|C|G|C|C|G|C" },
];
