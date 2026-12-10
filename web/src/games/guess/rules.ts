/** 2: right place. 1: in the word, wrong place. 0: not there, or no more of them. */
export type Mark = 0 | 1 | 2;
/** Right places are claimed first, so a repeated letter is never marked more often than the word holds it. */
export function marksOf(guess: string, word: string): Mark[] {
  const left = [...word], out: Mark[] = [...guess].map(() => 0);
  [...guess].forEach((l, i) => { if (word[i] === l) { out[i] = 2; left[i] = ""; } });
  [...guess].forEach((l, i) => { const j = out[i] ? -1 : left.indexOf(l); if (j >= 0) { out[i] = 1; left[j] = ""; } });
  return out;
}
/** Could `word` be the answer, given what `guess` showed? */
export const fits = (word: string, guess: string, marks: Mark[]) => marksOf(guess, word).every((m, i) => m === marks[i]);
