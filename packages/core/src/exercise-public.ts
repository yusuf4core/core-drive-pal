// The public exercise library, for app.4corefuel.com: the same content as the app's sheet for each exercise, with
// nothing about any member (no history, no favourites, no member's own exercises), as plain JSON. The website is
// generated from this at build time, so web and app never differ. Pure: it reads no member state and changes none.
// Explicit .ts imports, for Deno.
import { locale, t } from "./i18n.ts";
import { libraryIndex, muscleFilterLabel, type LibraryEntry } from "./exercise-index.ts";
import { alternativesFor, APPROVED_FIGURES, contentOf, figureEntry, joinedNames, launchExercise, type Choice, type ExerciseContent, type FigureEntry, type FigureRegistry } from "./exercise-sheet.ts";
import { ALL_EQUIPMENT, DIFFICULTIES, EQUIPMENT_TYPES, EXERCISES, MOVEMENT_PATTERNS, type Difficulty, type EquipmentType, type Exercise, type MovementPattern } from "./exercises.ts";
import { MUSCLE_REGIONS, type MuscleRegion } from "./muscle-regions.ts";
import { BENCHMARKS } from "./benchmarks.ts";

/** Plan items that are a round of anything, not one move: no page of their own. */
const PLAN_ONLY: ReadonlySet<string> = new Set(["conditioning-round"]);
const BENCHMARK_IDS: ReadonlySet<string> = new Set(BENCHMARKS.map((b) => b.id));

/**
 * Whether an exercise gets a public page. Not a block of minutes (a walk, a ride, a swim, a mobility flow, a member's
 * own sport or class: logged in minutes, `unit: "minutes"`), not a benchmark test (BENCHMARKS), and not the plan's
 * conditioning round. They stay in the app's library; on the website they would be thin pages with general cues.
 */
export function hasPublicPage(id: string): boolean {
  const ex = launchExercise(id);
  return Boolean(ex && !ex.custom && ex.unit !== "minutes" && !BENCHMARK_IDS.has(ex.id) && !PLAN_ONLY.has(ex.id));
}

export type PublicExercise = Omit<ExerciseContent, "slug"> & {
  slug: string;
  /** Exercises it can be swapped for, with any equipment, as public links. */
  alternatives: Array<{ slug: string; name: string }>;
  /** The approved stills, or null for the placeholder. Asset keys: figureAssetKey(clip, body, position, scheme). */
  figure: FigureEntry | null;
  /** For search engines: the page title and a one or two sentence description, built from the exercise's own data. */
  seo: { title: string; description: string };
};

/** The longest page title search engines show in full, brand included. */
export const SEO_TITLE_MAX = 70;
/** The longest description search engines show in full. */
export const SEO_DESCRIPTION_MAX = 155;

/** The kit phrase in the level sentence. None for `other` (a sled, a sandbag, a medicine ball), nor for runs. */
function kitPhrase(ex: Pick<Exercise, "equipment" | "trackingType">): string | null {
  if (ex.equipment === "other") return null;
  // Runs (bodyweight, logged as cardio or intervals): “using your own body weight” reads oddly there, so no phrase.
  if (ex.equipment === "bodyweight" && (ex.trackingType === "cardio" || ex.trackingType === "intervals")) return null;
  // Weighted pull-up and push-up: body weight with weight added, as their data says (trackingType).
  if (ex.equipment === "bodyweight" && ex.trackingType === "weighted-bodyweight") return t("exerciseSheet:seo.kit.bodyweightAdded");
  return t(`exerciseSheet:seo.kit.${ex.equipment}`);
}

/**
 * The page title and description, by one rule from the exercise's data. No sentence names the exercise, so none
 * depends on whether the name is singular or plural: the title carries the name.
 * - Title: “{{name}}: muscles worked and tips | 4Core”. Over SEO_TITLE_MAX, “{{name}} | 4Core”.
 * - Description: what it works, then its level and kit, and what the page has. Over SEO_DESCRIPTION_MAX, the helping
 *   muscles go first, then the level sentence. Never a promise of steps while none are written.
 * Plain words: no health claims, no promises and no brand claims.
 */
export function exerciseSeo(ex: Pick<Exercise, "equipment" | "trackingType">, c: Pick<ExerciseContent, "name" | "countedIn" | "muscles" | "difficulty" | "cues" | "mistakes">): { title: string; description: string } {
  const lower = (names: readonly string[]) => joinedNames(names.map((n) => n.toLocaleLowerCase(locale())));
  const { primary, secondary } = c.muscles;
  // Two exercises share a name when one is counted in distance and one in time (Run): the title tells them apart.
  const name = c.countedIn ? t("exerciseSheet:seo.counted", { name: c.name, counted: c.countedIn.toLocaleLowerCase(locale()) }) : c.name;
  // Promise only what the page shows: tips when it has cues or mistakes, and in the description exactly which.
  const has = c.cues.length ? (c.mistakes.length ? "level" : "levelCues") : c.mistakes.length ? "levelMistakes" : "levelPlain";
  const long = t(has === "levelPlain" ? "exerciseSheet:seo.titleMuscles" : "exerciseSheet:seo.title", { name });
  const title = long.length <= SEO_TITLE_MAX ? long : t("exerciseSheet:seo.titleShort", { name });

  const worksAll = secondary.length ? t("exerciseSheet:seo.worksWithHelp", { primary: lower(primary), secondary: lower(secondary) }) : null;
  const worksMain = t("exerciseSheet:seo.works", { primary: lower(primary) });
  const kit = kitPhrase(ex);
  const level = kit ? t(`exerciseSheet:seo.${has}.${c.difficulty.id}`, { kit }) : t(`exerciseSheet:seo.${has}NoKit.${c.difficulty.id}`);
  const tries = [worksAll && `${worksAll} ${level}`, `${worksMain} ${level}`, worksAll, worksMain].filter((s): s is string => Boolean(s));
  const description = tries.find((s) => s.length <= SEO_DESCRIPTION_MAX) ?? worksMain;
  return { title, description };
}

const BUILT_IN: ReadonlySet<string> = new Set(EXERCISES.map((e) => e.id));
/**
 * Exercises a public page may link to: built-in (by id), with a page. A member's own exercise in the registry is
 * filtered out here, never cleared from the registry.
 */
const publicAlternative = (e: Exercise): boolean => BUILT_IN.has(e.id) && !e.custom && hasPublicPage(e.id);

/** One exercise's public page content, or null for an unknown, own or not-for-launch exercise. */
export function publicExercise(id: string, figures: FigureRegistry = APPROVED_FIGURES): PublicExercise | null {
  return publicPage(id, figures);
}

function publicPage(id: string, figures: FigureRegistry): PublicExercise | null {
  const ex = launchExercise(id);
  if (!ex || !hasPublicPage(ex.id)) return null;
  const c = contentOf(ex);
  if (!c.slug) return null;
  const figure = figureEntry(ex.id, figures);
  return {
    ...c,
    slug: c.slug,
    alternatives: alternativesFor(ex.id, ALL_EQUIPMENT, 8, publicAlternative).flatMap((a) => (a.slug ? [{ slug: a.slug, name: a.name }] : [])),
    figure: figure ? { clip: figure.clip, positions: [...figure.positions] } : null,
    seo: exerciseSeo(ex, c),
  };
}

export type PublicIndexEntry = Pick<LibraryEntry, "name" | "countedIn" | "equipment" | "movement" | "difficulty" | "primaryRegions" | "secondaryRegions" | "muscles"> & { slug: string };

export type PublicLibrary = {
  /** One per page, in library order. */
  exercises: PublicExercise[];
  /** The list page: search and filters, in the same order. */
  index: PublicIndexEntry[];
  /** The filter choices, with their names. */
  filters: {
    regions: Array<Choice<MuscleRegion>>;
    equipment: Array<Choice<EquipmentType>>;
    movement: Array<Choice<MovementPattern>>;
    difficulty: Array<Choice<Difficulty>>;
  };
};

/** The whole public library, as plain JSON-safe data: every launch exercise with a public page (hasPublicPage). */
export function publicLibrary(figures: FigureRegistry = APPROVED_FIGURES): PublicLibrary {
  const exercises = EXERCISES.flatMap((ex) => publicPage(ex.id, figures) ?? []);
  const index = libraryIndex({ own: false }).flatMap((e) =>
    e.slug && hasPublicPage(e.id) ? [{ slug: e.slug, name: e.name, countedIn: e.countedIn, equipment: e.equipment, movement: e.movement, difficulty: e.difficulty, primaryRegions: e.primaryRegions, secondaryRegions: e.secondaryRegions, muscles: e.muscles }] : [],
  );
  const used = <T extends string>(ids: Iterable<T>, list: ReadonlyArray<{ id: T; label: string }>) => {
    const set = new Set(ids);
    return list.filter((x) => set.has(x.id)).map((x) => ({ id: x.id, label: x.label }));
  };
  return {
    exercises,
    index,
    filters: {
      regions: used(index.flatMap((e) => [...e.primaryRegions, ...e.secondaryRegions]), MUSCLE_REGIONS.map((id) => ({ id, label: muscleFilterLabel(id) }))),
      equipment: used(index.map((e) => e.equipment.id), [...EQUIPMENT_TYPES, { id: "other" as const, label: t("exercises:equipment.other") }]),
      movement: used(index.map((e) => e.movement.id), MOVEMENT_PATTERNS),
      difficulty: used(index.map((e) => e.difficulty.id), DIFFICULTIES),
    },
  };
}
