// Everyday words for the exercise library's search, so a beginner's word finds something: “legs”, “bum”, “press up”,
// “no equipment”, “running”, “abs workout”. A small table the owner can read and correct, in British English, with
// only obvious synonyms. filterLibrary (exercise-index.ts) lists what a word in this table means first (“arms”: curls
// and tricep work before single-arm rows), then everything the words match as typed. A word not in the table searches
// as before. Adding a word only ever adds results. Pure. Explicit .ts imports, for Deno.
import type { EquipmentType, MovementPattern, MuscleGroup } from "./exercises.ts";
import type { MuscleRegion } from "./muscle-regions.ts";

/** What an everyday word means in the library. An exercise that has any one of these is what the word means. */
export type SearchMeaning = {
  /** Map regions it works as its main muscle. */
  regions?: readonly MuscleRegion[];
  /** Kinds of equipment. */
  equipment?: readonly EquipmentType[];
  /** With `equipment`: only moves that need nothing at all (no bar, bench, box, wheel, rope or added weight). */
  bareHands?: boolean;
  /** Kinds of movement. */
  movements?: readonly MovementPattern[];
  /** Muscle groups. */
  groups?: readonly MuscleGroup[];
  /** Other words to search the names for, from the start of a word, as if the member had typed them. */
  names?: readonly string[];
  /** Exercises by id. */
  exercises?: readonly string[];
};

const ROWING = ["rowing-erg", "row-distance", "row-calories", "row-minutes"];
const RUNNING = ["run-z2", "tempo-run", "run-thresh", "run-distance", "run-minutes"];
const AT_HOME: SearchMeaning = { equipment: ["bodyweight"], bareHands: true };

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
  "upper body": { groups: ["chest", "back", "shoulders", "arms"] },
  "lower body": { groups: ["legs", "glutes"] },
  "full body": { groups: ["full_body"] },
  // Equipment. “Home” and “no equipment” mean moves that need nothing at all; “bodyweight” means every bodyweight move.
  home: AT_HOME,
  "at home": AT_HOME,
  "no equipment": AT_HOME,
  "no kit": AT_HOME,
  bodyweight: { equipment: ["bodyweight"] },
  "body weight": { equipment: ["bodyweight"] },
  weight: { equipment: ["dumbbell", "barbell", "kettlebell"] },
  band: { equipment: ["band"] },
  "resistance band": { equipment: ["band"] },
  // UK and everyday names
  "press up": { names: ["push up"] },
  pressup: { names: ["push up"] },
  skipping: { names: ["skipping rope"] },
  cycling: { names: ["bike", "ride"] },
  jog: { names: ["run"] },
  rower: { exercises: ROWING },
  "rowing machine": { exercises: ROWING },
  treadmill: { exercises: RUNNING },
  lift: { names: ["deadlift"], equipment: ["barbell"] },
  "warm up": { movements: ["mobility"] },
  warmup: { movements: ["mobility"] },
};

/**
 * The library's compound words, in their parts, so a search may start at any part: “lift” finds Romanian deadlift,
 * “bell” finds barbell, dumbbell and kettlebell moves, “down” finds pulldowns and pushdowns. A search never starts in the
 * middle of a part: “row” never finds a throw.
 */
export const COMPOUND_PARTS: Readonly<Record<string, string>> = {
  barbell: "bar bell",
  dumbbell: "dumb bell",
  kettlebell: "kettle bell",
  bodyweight: "body weight",
  deadlift: "dead lift",
  pulldown: "pull down",
  pushdown: "push down",
  pullover: "pull over",
  woodchop: "wood chop",
  skullcrusher: "skull crusher",
  skierg: "ski erg",
  sandbag: "sand bag",
  rollout: "roll out",
  handstand: "hand stand",
  kickback: "kick back",
  walkout: "walk out",
};

/** Text as search reads it (after searchText): each compound word in its parts. */
export function withParts(text: string): string {
  return text
    .split(" ")
    .map((w) => (Object.hasOwn(COMPOUND_PARTS, w) ? COMPOUND_PARTS[w] : w))
    .join(" ");
}

/** Words that say nothing about the exercise, left out of a query: “abs workout” searches “abs”. */
export const FILLER_WORDS: ReadonlySet<string> = new Set(["workout", "workouts", "exercise", "exercises", "for", "my", "the", "a", "at", "with"]);

/** The query without filler words; the query as it was when that would leave nothing. */
export function withoutFiller(q: string): string {
  const kept = q.split(" ").filter((w) => !FILLER_WORDS.has(w));
  return kept.length ? kept.join(" ") : q;
}

/** The longest query looked up, in characters: anything longer is searched as typed and never stemmed or looked up. */
export const SEARCH_WORDS_MAX = 40;

/** The most words a query may have to be read in its other forms; a longer one is searched only as typed. */
const FORMS_MAX_WORDS = 4;

/**
 * The forms a word may take without a plural or simple ending: “squats” to squat, “presses” to press, “running” to
 * run, “hiking” to hike, “stretches” to stretch. Short words are left as they are. These are candidates only:
 * queryForms keeps one only when it is a word in the table or names an exercise and the word as typed does not.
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

/**
 * Every way to read a query: as typed first, then with its words in their other forms (“press ups” to “press up”).
 * A shorter form is kept only when it is a word in the table, or when it names an exercise and the word as typed does
 * not: “running” becomes run, but “boxing” (Boxing class) never becomes box.
 */
export function queryForms(q: string, words: Readonly<Record<string, SearchMeaning>> = SEARCH_WORDS, nameWords: ReadonlySet<string> = new Set()): string[] {
  if (!q) return [];
  const parts = q.split(" ");
  if (q.length > SEARCH_WORDS_MAX || parts.length > FORMS_MAX_WORDS) return [q];
  const keep = (w: string, form: string) => form === w || Object.hasOwn(words, form) || (nameWords.has(form) && !nameWords.has(w));
  let forms = [""];
  for (const w of parts) forms = forms.flatMap((f) => wordForms(w).filter((x) => keep(w, x)).map((x) => (f ? `${f} ${x}` : x)));
  return [...new Set([q, ...forms])];
}

/** What a query means through the table: every form of it that the table has, merged. */
export function searchMeaning(q: string, words: Readonly<Record<string, SearchMeaning>> = SEARCH_WORDS, nameWords: ReadonlySet<string> = new Set()): Required<SearchMeaning> {
  const out = { regions: new Set<MuscleRegion>(), equipment: new Set<EquipmentType>(), movements: new Set<MovementPattern>(), groups: new Set<MuscleGroup>(), names: new Set<string>(), exercises: new Set<string>() };
  // Bare hands only when every word that names bodyweight asks for it: “home” alone is bare hands, “bodyweight” is not.
  let bareHands: boolean | null = null;
  for (const form of queryForms(q, words, nameWords)) {
    const m = Object.hasOwn(words, form) ? words[form] : undefined;
    if (!m) continue;
    m.regions?.forEach((r) => out.regions.add(r));
    m.equipment?.forEach((e) => out.equipment.add(e));
    m.movements?.forEach((e) => out.movements.add(e));
    m.groups?.forEach((e) => out.groups.add(e));
    m.names?.forEach((n) => out.names.add(n));
    m.exercises?.forEach((n) => out.exercises.add(n));
    if (m.equipment?.includes("bodyweight")) bareHands = (bareHands ?? true) && Boolean(m.bareHands);
  }
  return {
    regions: [...out.regions], equipment: [...out.equipment], movements: [...out.movements], groups: [...out.groups], names: [...out.names],
    exercises: [...out.exercises], bareHands: bareHands ?? false,
  };
}

/** Whether a meaning says anything. */
export function meansSomething(m: Required<SearchMeaning>): boolean {
  return Boolean(m.regions.length || m.equipment.length || m.movements.length || m.groups.length || m.names.length || m.exercises.length);
}
