// The exercise library's index: every exercise a member may see, with what search and the filters need, one rule for
// filtering and ordering, and the rules for "recent" and "favourites" at the top. The lists themselves live on the
// phone; this holds the rules and the shape of what is stored. Pure. Explicit .ts imports, for Deno.
import { FALLBACK_LANGUAGE, languageResources, locale, t } from "./i18n.ts";
import { contentOf, isForLaunch, joinedNames, type Choice } from "./exercise-sheet.ts";
import { allExercises, EXERCISES, MUSCLE_LABELS, type Difficulty, type EquipmentType, type Exercise, type MovementPattern, type MuscleGroup, type MuscleZone } from "./exercises.ts";
import { REGION_LABELS, ZONE_REGIONS, type MuscleRegion } from "./muscle-regions.ts";
import { meansSomething, queryForms, SEARCH_WORDS, searchMeaning, withoutFiller, withParts, type SearchMeaning } from "./exercise-search-words.ts";
import { FIT_FACTS } from "./exercise-fit.ts";

export type LibraryEntry = {
  id: string;
  slug: string | null;
  name: string;
  countedIn: string | null;
  /** A member's own exercise. */
  own: boolean;
  equipment: Choice<EquipmentType>;
  movement: Choice<MovementPattern>;
  difficulty: Choice<Difficulty>;
  /** The library's muscle group (“upper body” and the like search by it). */
  muscleGroup: MuscleGroup;
  /** Map regions it works hardest, then those that help: what a tap on the map filters by. */
  primaryRegions: MuscleRegion[];
  secondaryRegions: MuscleRegion[];
  /** The muscle names the list row shows today ("Chest, Triceps"), and every name it is known by, for search. */
  muscles: string[];
  muscleNames: string[];
};

function entryOf(ex: Exercise): LibraryEntry {
  const c = contentOf(ex);
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    countedIn: c.countedIn,
    own: Boolean(ex.custom),
    equipment: c.equipment,
    movement: c.movement,
    difficulty: c.difficulty,
    muscleGroup: ex.muscleGroup,
    primaryRegions: c.muscles.map.primary.map((m) => m.region),
    secondaryRegions: c.muscles.map.secondary.map((m) => m.region),
    muscles: c.muscles.primary,
    muscleNames: [...c.muscles.primary, ...c.muscles.secondary, ...c.muscles.map.primary.map((m) => m.name), ...c.muscles.map.secondary.map((m) => m.name)],
  };
}

/**
 * Every exercise a member may see, in library order: their own first (`own: true`), then the built-in ones as the
 * library lists them. Not-for-launch exercises never appear. With `own: false`, only the built-in ones (the website).
 */
export function libraryIndex(opts: { own?: boolean } = {}): LibraryEntry[] {
  const list = opts.own === false ? EXERCISES : allExercises();
  return list.filter((ex) => isForLaunch(ex.id)).map(entryOf);
}

/**
 * The muscle filter's word for a map region, in the list rows' own words: the muscles a row may name that the region
 * covers, joined in sentence case (“Upper back and lats”, “Front shoulders and side shoulders”). So every muscle a row
 * shows is named in the filter that finds it. A region no row names (Traps, Inner thighs, Outer hips) keeps the map's
 * name.
 */
export function muscleFilterLabel(region: MuscleRegion): string {
  const zones = (Object.keys(ZONE_REGIONS) as MuscleZone[]).filter((z) => ZONE_REGIONS[z].includes(region));
  // Where the joined names would read badly (two shoulder labels both naming side shoulders), the language file has
  // the label: “Shoulders: front and side”.
  const own = (languageResources(FALLBACK_LANGUAGE)["exerciseSheet"]?.["filters"] as { muscle?: Record<string, string> } | undefined)?.muscle;
  if (own && Object.hasOwn(own, region)) return t(`exerciseSheet:filters.muscle.${region}`);
  // Sentence case: the first name as the row writes it, the rest in lower case (“Upper back and lats”).
  return zones.length ? joinedNames(zones.map((z, i) => (i ? MUSCLE_LABELS[z].toLocaleLowerCase(locale()) : MUSCLE_LABELS[z]))) : REGION_LABELS[region];
}

export type LibraryFilter = {
  query?: string | undefined;
  /** A muscle map region: exercises that work it, as the main muscle or as a helper. */
  region?: MuscleRegion | null | undefined;
  equipment?: EquipmentType | null | undefined;
  movement?: MovementPattern | null | undefined;
  difficulty?: Difficulty | null | undefined;
};

/**
 * Lower case, with accents and apostrophes taken off, so “farmer’s” finds Farmer’s carry, and a hyphen read as a
 * space, so “pull up” finds Pull-up.
 */
export function searchText(s: string): string {
  return s
    .toLocaleLowerCase(locale())
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, "")
    .replace(/[-‐‑–]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The same text with no spaces, so “pullup” finds Pull-up and “tbar” finds T-bar row. */
const squashed = (s: string) => s.replace(/ /g, "");

/** Whether a phrase starts at a word in the text: “run” in “tempo run”, never in “crunch”. */
const startsAWord = (text: string, phrase: string) => ` ${text}`.includes(` ${phrase}`);

/**
 * Whether the text, with its spaces taken out, holds the query starting at one of its words: “pushup” in “incline push
 * up”, “tbar” in “t bar row”. Never inside a word: “weights” is not in “bodyweight squat”, “row” not in “arrow”.
 */
const holdsFromAWord = (text: string, qq: string) => {
  const words = text.split(" ");
  return words.some((_, i) => words.slice(i).join("").startsWith(qq));
};

/** Bodyweight moves that still need kit: left out of “home” and “no equipment” (exercise-fit.ts). */
const NEEDS_KIT: ReadonlySet<string> = new Set(FIT_FACTS.needsKit);

/**
 * Filter and search the index. Every filter given must match. Order:
 * - with a search for an everyday word in the table (exercise-search-words.ts): first what it means (“arms”: exercises
 *   whose main muscle is the biceps or triceps; “home”: moves that need nothing), then the rest below;
 * - names that start with it, then names with a word that starts with it, then names that hold it from the start of a
 *   word (never inside one), then a muscle, equipment or movement match;
 * - then other forms of the words (“squats”, “running”), and exercises where a meant muscle only helps;
 * - with a muscle: exercises that work it hardest before those where it helps;
 * - ties keep library order (the member's own first, then the library's own order).
 * Case, accents, apostrophes, hyphens and spaces never matter: “pull up”, “pullup” and “Pull-up” find the same, and
 * filler words (“workout”, “for”, “my”) are left out. An exercise is listed once, at its best place.
 */
export function filterLibrary(entries: readonly LibraryEntry[], f: LibraryFilter = {}, words: Readonly<Record<string, SearchMeaning>> = SEARCH_WORDS): LibraryEntry[] {
  const typed = searchText(f.query ?? "");
  const q = withoutFiller(typed);
  // A name as search reads it: compound words in their parts (“dead lift”, “bar bell”), so a word may start at a part.
  const nameOf = (e: LibraryEntry) => withParts(searchText([e.name, e.countedIn ?? ""].join(" ")));
  const nameWords = new Set(entries.flatMap((e) => nameOf(e).split(" ")));
  const meaning = searchMeaning(q, words, nameWords);
  const mapped = meansSomething(meaning);
  const alternatives = [...queryForms(q, words, nameWords).filter((x) => x !== q), ...meaning.names];
  // 0 for an exercise or name the word means (“lift”: deadlifts), 1 for its kit, movement or muscles, null for neither.
  const means = (e: LibraryEntry, name: string): number | null => {
    if (meaning.exercises.includes(e.id) || meaning.names.some((n) => startsAWord(name, n) || startsAWord(whole(e), n))) return 0;
    const kit = meaning.equipment.includes(e.equipment.id) && !(meaning.bareHands && e.equipment.id === "bodyweight" && NEEDS_KIT.has(e.id));
    const other = meaning.movements.includes(e.movement.id) || meaning.groups.includes(e.muscleGroup) || meaning.regions.some((m) => e.primaryRegions.includes(m));
    return kit || other ? 1 : null;
  };
  const whole = (e: LibraryEntry) => searchText([e.name, e.countedIn ?? ""].join(" "));
  // How well the words match as typed: 0 is the best. Null for no match.
  const asTyped = (e: LibraryEntry, name: string, text: string): number | null => {
    const qq = squashed(text);
    if (squashed(name).startsWith(qq)) return 0;
    if (name.split(" ").some((w) => w.startsWith(text)) || whole(e).split(" ").some((w) => w.startsWith(text))) return 10;
    if (holdsFromAWord(name, qq)) return 20;
    // A muscle it works hardest, its equipment or movement before a muscle that only helps (“abs”: planks before push-ups).
    const main = [...e.muscles, ...e.primaryRegions.map((m) => REGION_LABELS[m]), e.equipment.label, e.equipment.id, e.movement.label, e.movement.id].map((x) => withParts(searchText(x)));
    if (main.some((s) => holdsFromAWord(s, qq))) return 30;
    if (e.muscleNames.map((x) => withParts(searchText(x))).some((s) => holdsFromAWord(s, qq))) return 32;
    return null;
  };
  const rank = (e: LibraryEntry): number | null => {
    if (f.equipment && e.equipment.id !== f.equipment) return null;
    if (f.movement && e.movement.id !== f.movement) return null;
    if (f.difficulty && e.difficulty.id !== f.difficulty) return null;
    let r = 0;
    if (f.region) {
      if (e.primaryRegions.includes(f.region)) r = 0;
      else if (e.secondaryRegions.includes(f.region)) r = 1;
      else return null;
    }
    if (!typed) return r;
    const name = nameOf(e);
    const meant = mapped ? means(e, name) : null;
    if (meant !== null) return meant + r;
    // A word the table knows lists its meaning first; the same matches as before follow it.
    const shift = mapped ? 5 : 0;
    const exact = [asTyped(e, name, typed), q === typed ? null : asTyped(e, name, q)].filter((x): x is number => x !== null);
    if (exact.length) return Math.min(...exact) + shift + r;
    const other = [...e.muscleNames, e.equipment.label, e.equipment.id, e.movement.label, e.movement.id].map((x) => withParts(searchText(x)));
    if (alternatives.some((alt) => startsAWord(name, alt) || startsAWord(whole(e), alt))) return 40 + r;
    if (alternatives.some((alt) => other.some((s) => startsAWord(s, alt)))) return 45 + r;
    if (meaning.regions.some((m) => e.secondaryRegions.includes(m))) return 51 + r;
    return null;
  };
  return entries
    .map((e, i) => ({ e, i, r: rank(e) }))
    .filter((x): x is { e: LibraryEntry; i: number; r: number } => x.r !== null)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.e);
}

// ---------------------------------------------------------------- Recent and favourites

/** How many recent exercises show at the top of the library. */
export const RECENT_LIMIT = 8;
/**
 * How many recent exercises the phone keeps: more than show, so favourites, deleted exercises and not-for-launch ones
 * can be taken out and 8 still show.
 */
export const RECENT_KEPT = 30;
/** The most favourites kept. */
export const FAVOURITES_LIMIT = 100;

/**
 * What the phone keeps (AsyncStorage, one key per account), newest first. `at` is milliseconds since 1970. Recent:
 * an exercise whose sheet or page was opened, or that was logged in a finished workout. Favourites: starred by the
 * member, newest star first. readShelf takes the parsed value: parse the stored string inside a try first.
 */
export type ExerciseShelf = { v: 1; recent: Array<{ id: string; at: number }>; favourites: Array<{ id: string; at: number }> };

export const EMPTY_SHELF: ExerciseShelf = { v: 1, recent: [], favourites: [] };

/** Readable entries only, newest first, each id once (its newest), at most `limit`. */
const cleanList = (raw: unknown, limit: number): Array<{ id: string; at: number }> => {
  if (!Array.isArray(raw)) return [];
  const newest = new Map<string, number>();
  for (const x of raw) {
    const id = (x as { id?: unknown })?.id;
    const at = (x as { at?: unknown })?.at;
    if (typeof id !== "string" || typeof at !== "number" || !Number.isFinite(at)) continue;
    const had = newest.get(id);
    if (had === undefined || at > had) newest.set(id, at);
  }
  return [...newest].map(([id, at]) => ({ id, at })).sort((a, b) => b.at - a.at).slice(0, limit);
};

/** Reads a stored shelf, whatever was stored: anything unreadable becomes empty, never an error. */
export function readShelf(raw: unknown): ExerciseShelf {
  const r = (raw && typeof raw === "object" ? raw : {}) as { recent?: unknown; favourites?: unknown };
  return { v: 1, recent: cleanList(r.recent, RECENT_KEPT), favourites: cleanList(r.favourites, FAVOURITES_LIMIT) };
}

/** An exercise opened or logged: to the front of recent, once. */
export function noteRecent(shelf: ExerciseShelf, id: string, at: number): ExerciseShelf {
  return { ...shelf, recent: [{ id, at }, ...shelf.recent.filter((x) => x.id !== id)].slice(0, RECENT_KEPT) };
}

export function isFavourite(shelf: ExerciseShelf, id: string): boolean {
  return shelf.favourites.some((x) => x.id === id);
}

/** Star or unstar. A new star goes to the front. */
export function toggleFavourite(shelf: ExerciseShelf, id: string, at: number): ExerciseShelf {
  const favourites = isFavourite(shelf, id) ? shelf.favourites.filter((x) => x.id !== id) : [{ id, at }, ...shelf.favourites].slice(0, FAVOURITES_LIMIT);
  return { ...shelf, favourites };
}

/**
 * The two lists at the top of the library, with their headings: favourites (newest star first), then recent (newest
 * first, without any that are already favourites). Only exercises still in the index: a deleted own exercise or a
 * not-for-launch one drops out. The cap of RECENT_LIMIT comes after all of that. Both are hidden while searching or
 * filtering (the screen's call): they are a way back, not results.
 */
export function libraryTop(shelf: ExerciseShelf, entries: readonly LibraryEntry[]): { favourites: LibraryEntry[]; recent: LibraryEntry[]; headings: { favourites: string; recent: string } } {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const pick = (list: Array<{ id: string }>) => list.flatMap((x) => byId.get(x.id) ?? []);
  const favourites = pick(shelf.favourites);
  const starred = new Set(favourites.map((e) => e.id));
  return {
    favourites,
    recent: pick(shelf.recent).filter((e) => !starred.has(e.id)).slice(0, RECENT_LIMIT),
    headings: { favourites: t("exerciseSheet:headings.favourites"), recent: t("exerciseSheet:headings.recent") },
  };
}

// ---------------------------------------------------------------- Words for the library screen

export type LibraryFilterName = "muscle" | "equipment" | "movement" | "difficulty";

const FILTER_KEYS: Record<LibraryFilterName, string> = {
  muscle: "screens:train.libraryList.muscle",
  equipment: "screens:train.libraryList.equipment",
  movement: "screens:train.libraryList.movement",
  difficulty: "exerciseSheet:filters.difficulty",
};

/** A filter's name: "Muscle", "Equipment", "Movement", "Difficulty". */
export function filterName(filter: LibraryFilterName): string {
  return t(FILTER_KEYS[filter]);
}

/**
 * A filter chip for a screen reader: “Equipment: Barbell”. The label is the same picked or not; whether it is picked
 * goes on the control's selected state, so it is said once.
 */
export function filterChipSpoken(filter: LibraryFilterName, value: string, selected: boolean): { label: string; selected: boolean } {
  return { label: t("exerciseSheet:spoken.filterChip", { filter: filterName(filter), value }), selected };
}

/** What shows over the results: the count (“12 exercises”), or, when nothing matches, only that line. */
export function libraryResultWords(count: number): { count: string | null; nothing: string | null } {
  return count ? { count: t("screens:train.libraryList.exercise", { count }), nothing: null } : { count: null, nothing: t("screens:train.libraryList.nothingMatchesTryAnotherWord") };
}
