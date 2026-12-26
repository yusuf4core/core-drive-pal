// Everyday words for the exercise library's search, so a beginner's word finds something: “legs”, “bum”, “press up”,
// “no equipment”, “running”. A small table the owner can read and correct, in British English, with only obvious
// synonyms. filterLibrary (exercise-index.ts) uses it after the exact and prefix matches, so it only ever adds
// results, never removes or reorders one that matched before. Pure. Explicit .ts imports, for Deno.
import type { EquipmentType } from "./exercises.ts";
import type { MuscleRegion } from "./muscle-regions.ts";

/** What an everyday word means in the library: map regions it works, kinds of equipment, or other names to search. */
export type SearchMeaning = {
  regions?: readonly MuscleRegion[];
  equipment?: readonly EquipmentType[];
  /** Other words to search the names for, as if the member had typed them. */
  names?: readonly string[];
};

/**
 * Everyday words, written as searchText gives them (lower case, no hyphens or apostrophes). A plural or simple ending
 * (“squats”, “press ups”, “running”) is taken back to the word here before it is looked up, so only one form is needed.
 */
export const SEARCH_WORDS: Readonly<Record<string, SearchMeaning>> = {
  // Body. Shoulders and chest are found as they are (“Front shoulders”, “Chest”).
  leg: { regions: ["quadriceps", "hamstring", "gluteal", "calves"] },
  stomach: { regions: ["abs", "obliques"] },
  tummy: { regions: ["abs", "obliques"] },
  belly: { regions: ["abs", "obliques"] },
  ab: { regions: ["abs", "obliques"] },
  bum: { regions: ["gluteal"] },
  bottom: { regions: ["gluteal"] },
  arm: { regions: ["biceps", "triceps"] },
  back: { regions: ["upper-back", "lower-back"] },
  // Equipment
  home: { equipment: ["bodyweight"] },
  "at home": { equipment: ["bodyweight"] },
  "no equipment": { equipment: ["bodyweight"] },
  "no kit": { equipment: ["bodyweight"] },
  bodyweight: { equipment: ["bodyweight"] },
  "body weight": { equipment: ["bodyweight"] },
  weight: { equipment: ["dumbbell", "barbell", "kettlebell"] },
  // UK names
  "press up": { names: ["push up"] },
  pressup: { names: ["push up"] },
  skipping: { names: ["skipping rope"] },
  cycling: { names: ["bike", "ride"] },
  jog: { names: ["run"] },
};

/** The longest query looked up, in characters: anything longer is searched as typed and never stemmed or looked up. */
export const SEARCH_WORDS_MAX = 40;

/**
 * The forms a word may be: itself, and without a plural or simple ending. “squats” to squat, “lunges” to lunge,
 * “presses” to press, “running” to run, “hiking” to hike, “stretches” to stretch. Short words are left as they are.
 */
export function wordForms(word: string): string[] {
  const out = new Set([word]);
  if (word.length >= 4 && word.endsWith("ies")) out.add(word.slice(0, -3) + "y");
  if (word.length >= 5 && /(ss|x|z|ch|sh)es$/.test(word)) out.add(word.slice(0, -2));
  // “ups” in “press ups” is long enough; “us” and “ss” endings are not plurals.
  else if (word.length >= 3 && word.endsWith("s") && !/(ss|us)$/.test(word)) out.add(word.slice(0, -1));
  if (word.length >= 5 && word.endsWith("ing")) {
    const stem = word.slice(0, -3);
    // A doubled last letter is one: running to run, skipping to skip.
    out.add(/([b-df-hj-np-tv-z])\1$/.test(stem) ? stem.slice(0, -1) : stem);
    out.add(stem + "e");
  }
  return [...out];
}

/** The most words a query may have to be read in its other forms; a longer one is searched only as typed. */
const FORMS_MAX_WORDS = 4;

/** Every way to read a query: as typed first, then with its words in their other forms (“press ups” to “press up”). */
export function queryForms(q: string): string[] {
  if (!q) return [];
  const words = q.split(" ");
  if (q.length > SEARCH_WORDS_MAX || words.length > FORMS_MAX_WORDS) return [q];
  let forms = [""];
  for (const w of words) forms = forms.flatMap((f) => wordForms(w).map((x) => (f ? `${f} ${x}` : x)));
  return [...new Set([q, ...forms])];
}

/** What a query means through the table: every form of it that the table has, merged. */
export function searchMeaning(q: string, words: Readonly<Record<string, SearchMeaning>> = SEARCH_WORDS): Required<SearchMeaning> {
  const regions = new Set<MuscleRegion>();
  const equipment = new Set<EquipmentType>();
  const names = new Set<string>();
  for (const form of queryForms(q)) {
    const m = Object.hasOwn(words, form) ? words[form] : undefined;
    if (!m) continue;
    m.regions?.forEach((r) => regions.add(r));
    m.equipment?.forEach((e) => equipment.add(e));
    m.names?.forEach((n) => names.add(n));
  }
  return { regions: [...regions], equipment: [...equipment], names: [...names] };
}
