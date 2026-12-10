// Word lists shared by the word games.
const kept = new Map<string, Promise<string[]>>();
/** One of the lists in public/words, as an array. Fetched once. */
export function wordList(name: "easy" | "common" | "dictionary"): Promise<string[]> {
  let p = kept.get(name);
  if (!p) {
    p = fetch(`./words/${name}.txt`).then((r) => { if (!r.ok) throw new Error(`words ${r.status}`); return r.text(); }).then((t) => t.split(/\s+/).filter(Boolean));
    p.catch(() => kept.delete(name)); kept.set(name, p);
  }
  return p;
}
/** Plain A to Z in the saved data, or null. */
export const letters = (v: unknown): string | null => (typeof v === "string" && /^[a-z]*$/.test(v) ? v : null);
