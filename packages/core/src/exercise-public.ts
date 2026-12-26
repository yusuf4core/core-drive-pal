// The public exercise library, for app.4corefuel.com: the same content as the app's sheet for each exercise, with
// nothing about any member (no history, no favourites, no member's own exercises), as plain JSON. The website is
// generated from this at build time, so web and app never differ. Pure. Explicit .ts imports, for Deno.
import { locale, t } from "./i18n.ts";
import { libraryIndex, type LibraryEntry } from "./exercise-index.ts";
import { alternativesFor, APPROVED_FIGURES, contentOf, launchExercise, type Choice, type ExerciseContent, type FigureEntry, type FigureRegistry } from "./exercise-sheet.ts";
import { ALL_EQUIPMENT, customExercises, DIFFICULTIES, EQUIPMENT_TYPES, EXERCISES, MOVEMENT_PATTERNS, setCustomExercises, type Difficulty, type EquipmentType, type MovementPattern } from "./exercises.ts";
import { MUSCLE_REGIONS, REGION_LABELS, type MuscleRegion } from "./muscle-regions.ts";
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

/** "chest", "chest and triceps", "chest, triceps and front shoulders": lower case, joined in the language in use. */
function joined(names: readonly string[]): string {
  const lower = names.map((n) => n.toLocaleLowerCase(locale()));
  if (lower.length <= 1) return lower[0] ?? "";
  if (lower.length === 2) return t("exerciseSheet:list.two", { first: lower[0], second: lower[1] });
  return t("exerciseSheet:list.more", { rest: lower.slice(0, -1).join(", "), last: lower.at(-1) });
}

/**
 * The page title and description, by one rule from the exercise's data: what it works, its level and its equipment.
 * Plain words: no health claims, no promises and no brand claims.
 */
export function exerciseSeo(c: Pick<ExerciseContent, "name" | "countedIn" | "muscles" | "difficulty" | "equipment">): { title: string; description: string } {
  const { primary, secondary } = c.muscles.listed;
  // Two exercises share a name when one is counted in distance and one in time (Run): the title tells them apart.
  const name = c.countedIn ? t("exerciseSheet:seo.counted", { name: c.name, counted: c.countedIn.toLocaleLowerCase(locale()) }) : c.name;
  const works = secondary.length
    ? t("exerciseSheet:seo.worksWithHelp", { name, primary: joined(primary), secondary: joined(secondary) })
    : t("exerciseSheet:seo.works", { name, primary: joined(primary) });
  const level = t(`exerciseSheet:seo.level.${c.difficulty.id}`, { kit: t(`exerciseSheet:seo.kit.${c.equipment.id}`) });
  return { title: t("exerciseSheet:seo.title", { name }), description: `${works} ${level}` };
}

/**
 * Runs `build` as if no member were signed in. The member's own exercises are a registry in exercises.ts that Swap
 * reads: left in, they would change which alternatives a public page lists. Put back before returning, so nothing
 * outside sees the change (the website build has none anyway).
 */
function asNoMember<T>(build: () => T): T {
  const own = customExercises();
  if (!own.length) return build();
  setCustomExercises([]);
  try {
    return build();
  } finally {
    setCustomExercises(own);
  }
}

/** One exercise's public page content, or null for an unknown, own or not-for-launch exercise. */
export function publicExercise(id: string, figures: FigureRegistry = APPROVED_FIGURES): PublicExercise | null {
  return asNoMember(() => publicPage(id, figures));
}

function publicPage(id: string, figures: FigureRegistry): PublicExercise | null {
  const ex = launchExercise(id);
  if (!ex || !hasPublicPage(ex.id)) return null;
  const c = contentOf(ex);
  if (!c.slug) return null;
  return {
    ...c,
    slug: c.slug,
    alternatives: alternativesFor(ex.id, ALL_EQUIPMENT, 64, false)
      .flatMap((a) => (a.slug && hasPublicPage(a.id) ? [{ slug: a.slug, name: a.name }] : []))
      .slice(0, 8),
    figure: figures[ex.id] && figures[ex.id]!.positions.length >= 2 ? { clip: figures[ex.id]!.clip, positions: [...figures[ex.id]!.positions] } : null,
    seo: exerciseSeo(c),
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
  return asNoMember(() => buildLibrary(figures));
}

function buildLibrary(figures: FigureRegistry): PublicLibrary {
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
      regions: used(index.flatMap((e) => [...e.primaryRegions, ...e.secondaryRegions]), MUSCLE_REGIONS.map((id) => ({ id, label: REGION_LABELS[id] }))),
      equipment: used(index.map((e) => e.equipment.id), [...EQUIPMENT_TYPES, { id: "other" as const, label: t("exercises:equipment.other") }]),
      movement: used(index.map((e) => e.movement.id), MOVEMENT_PATTERNS),
      difficulty: used(index.map((e) => e.difficulty.id), DIFFICULTIES),
    },
  };
}
