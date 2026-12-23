// Collections: small, named sets the coach offers in Fuel and Train ("High-protein snacks", "No equipment"). The
// items come from data core already has (discovery.ts: the food list in foods.ts and the exercises in exercises.ts);
// this file decides which collections a member sees, in what order, what each is called and how each item reads.
// Screens only draw the result and send a tap where that item already goes (a food to its log screen, an exercise to
// its page in the library, a session to the session screen).
//
// Rules that always hold:
// - Nothing framed around eating less, for anyone (so discovery's "Under 400 kcal" is not offered).
// - Under 18s (and a member whose age is not known yet) see nothing framed around cutting, weight loss, max lifts or
//   sessions over 60 minutes.
// - Calories and protein are the food list's own figures (nutrientsForItem), and none show with Hide numbers on.
// - No health claims, and nothing from Strava or any other member.
import { collectionExercises, collectionFoods, discoveryProgramme } from "./discovery.ts";
import { EQUIPMENT_TYPES, exerciseById, type Exercise } from "./exercises.ts";
import { nutrientsForItem, type FoodItem } from "./foods.ts";
import type { Programme, ProgrammeDay } from "./programmes.ts";
import { t } from "./i18n.ts";
import { fmtInt } from "./simple.ts";
import { formatEnergy, type EnergyUnit } from "./units.ts";

export type CollectionArea = "fuel" | "train";
/** What a collection is about. Some frames are never offered, some not to under 18s (see `blockedFor`). */
export type CollectionFrame = "eatingLess" | "cutting" | "weightLoss" | "maxLifts" | "longSessions";
export type CollectionId = "high-protein-snacks" | "before-training" | "after-training" | "no-equipment" | "short-sessions" | "home-dumbbells" | "legs-and-glutes" | "stretch-and-move";

export type CollectionDef = {
  id: CollectionId;
  area: CollectionArea;
  /** The collection in discovery.ts whose items this shows. */
  source: string;
  frames: readonly CollectionFrame[];
  /** Language keys under collections:list. `detailHidden` is used with Hide numbers on, where the detail has a figure. */
  key: string;
  hasFigure?: boolean;
  /** The card says no kit is needed: every move, and the ready session, must need none (`needsKit`). */
  noKit?: boolean;
};

/** Frames no member is offered. */
export const NEVER_OFFERED: readonly CollectionFrame[] = ["eatingLess"];
/** Frames under 18s are not offered. */
export const NOT_UNDER_18: readonly CollectionFrame[] = ["eatingLess", "cutting", "weightLoss", "maxLifts", "longSessions"];
/** Longest ready session any collection may offer an under 18 (the plan's own cap). */
export const UNDER_18_MAX_MINUTES = 60;
/** At most this many items in one collection: a small set, not a catalogue. */
export const MAX_ITEMS = 12;

export const COLLECTIONS: readonly CollectionDef[] = [
  { id: "high-protein-snacks", area: "fuel", source: "protein", frames: [], key: "highProteinSnacks", hasFigure: true },
  { id: "before-training", area: "fuel", source: "before", frames: [], key: "beforeTraining" },
  { id: "after-training", area: "fuel", source: "after", frames: [], key: "afterTraining", hasFigure: true },
  { id: "short-sessions", area: "train", source: "20min", frames: [], key: "shortSessions", noKit: true },
  { id: "no-equipment", area: "train", source: "no-equipment", frames: [], key: "noEquipment", noKit: true },
  { id: "home-dumbbells", area: "train", source: "dumbbells", frames: [], key: "homeDumbbells" },
  { id: "legs-and-glutes", area: "train", source: "glutes", frames: [], key: "legsAndGlutes" },
  { id: "stretch-and-move", area: "train", source: "recovery", frames: [], key: "stretchAndMove" },
];

/**
 * Left out of discovery.ts on purpose, with the reason (the PR lists them too):
 * - "under400" (Under 400 kcal): framed around eating less.
 * - "halal" (Halal friendly): it is guessed from food names, and the list has no certification to back it.
 * - "vegetarian" (Vegetarian): also guessed from food names; the food list has no diet field, and a wrong diet label
 *   does real harm (cheese made with animal rennet, bars with gelatine). For the owner: it needs a diet field on foods.
 */
export const LEFT_OUT = ["under400", "halal", "vegetarian"] as const;

/**
 * A move needs kit if it is not tagged bodyweight, or if its name names kit: some moves are tagged bodyweight but need
 * a bench, a bar or a machine (45-degree back extension, bench dip, pull-up). Read from the name, so the next such move
 * is caught too. Used only where a card says no kit is needed.
 */
const KIT_WORDS = /\b(bench|box|step-?up|bars?|pull-?ups?|chin-?ups?|dips?|45-degree|extension|rings?|suspension|trx|machine|cable|band(ed)?|ball|sled|rope|rower|bike|kettlebell|dumbbell|barbell|plate|landmine|ghd|sliders?)\b/i;
export function needsKit(ex: Pick<Exercise, "name" | "equipment">): boolean {
  return ex.equipment !== "bodyweight" || KIT_WORDS.test(ex.name);
}

/** Under 18, or an age not known yet: the safer rules apply until the profile says otherwise. */
export const youngRules = (age: number | null | undefined): boolean => age == null || !Number.isFinite(age) || age < 18;

export function blockedFor(def: Pick<CollectionDef, "frames">, age: number | null | undefined): boolean {
  const blocked = youngRules(age) ? NOT_UNDER_18 : NEVER_OFFERED;
  return def.frames.some((f) => blocked.includes(f));
}

export type CollectionCard = { id: CollectionId; area: CollectionArea; title: string; detail: string };

export type CollectionContext = {
  area: CollectionArea;
  age: number | null | undefined;
  /** A session is planned today. Fuel puts before and after training first; Train puts a gentle one first on a rest day. */
  trainingToday: boolean;
  /** Hide numbers is on. */
  hidden: boolean;
};

const ORDER: Record<CollectionArea, { training: CollectionId[]; rest: CollectionId[] }> = {
  fuel: {
    training: ["before-training", "after-training", "high-protein-snacks"],
    rest: ["high-protein-snacks", "before-training", "after-training"],
  },
  train: {
    training: ["short-sessions", "no-equipment", "home-dumbbells", "legs-and-glutes", "stretch-and-move"],
    rest: ["stretch-and-move", "short-sessions", "no-equipment", "home-dumbbells", "legs-and-glutes"],
  },
};

export function collectionTitle(def: CollectionDef): string {
  return t(`collections:list.${def.key}.title`);
}

export function collectionDetail(def: CollectionDef, hidden: boolean): string {
  return t(`collections:list.${def.key}.${hidden && def.hasFigure ? "detailHidden" : "detail"}`);
}

/** The collections one member sees in one area, in order. */
export function visibleCollections(ctx: CollectionContext, catalogue: readonly CollectionDef[] = COLLECTIONS): CollectionCard[] {
  const order = ORDER[ctx.area][ctx.trainingToday ? "training" : "rest"];
  const rank = (id: string) => {
    const i = order.indexOf(id as CollectionId);
    return i === -1 ? order.length : i;
  };
  return catalogue
    .filter((d) => d.area === ctx.area && !blockedFor(d, ctx.age))
    .sort((a, b) => rank(a.id) - rank(b.id))
    .map((d) => ({ id: d.id, area: d.area, title: collectionTitle(d), detail: collectionDetail(d, ctx.hidden) }));
}

export function collectionById(id: string | null | undefined, catalogue: readonly CollectionDef[] = COLLECTIONS): CollectionDef | null {
  return catalogue.find((d) => d.id === id) ?? null;
}

export type CollectionItem =
  | { kind: "food"; key: string; title: string; detail: string; spoken: string; food: FoodItem }
  | { kind: "exercise"; key: string; title: string; detail: string; spoken: string; exerciseId: string }
  | { kind: "session"; key: string; title: string; detail: string; spoken: string; dayId: string; minutes: number };

export type CollectionPage =
  | { state: "missing" }
  | { state: "ready"; id: CollectionId; area: CollectionArea; title: string; intro: string; session: CollectionItem | null; items: CollectionItem[] };

type FoodFigures = { kcal: number; protein: number; carbs: number; fat: number };
const perServing = (f: FoodItem): FoodFigures => {
  const n = nutrientsForItem(f, "serving", 1);
  return { kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat };
};

/** A snack, to a beginner: at most this much energy per serving. */
export const SNACK_MAX_KCAL = 250;
/** Foods that are a meal, not a snack, whatever their figures. */
const MEAL_WORDS = /\b(sandwich|roll|wrap|baguette|bowl|bake|pasta|pot|rice|tofu|fillet|steak|mince|chicken|breast|liquid)\b/i;
/** Before training: under this much fat per serving, so never a chocolate bar, crisps or a pastry. */
export const BEFORE_MAX_FAT_G = 10;

/** Extra rules on top of discovery.ts. */
const FOOD_EXTRA: Record<string, (food: FoodItem, n: FoodFigures) => boolean> = {
  before: (_food, n) => n.fat < BEFORE_MAX_FAT_G,
  protein: (food, n) => n.kcal <= SNACK_MAX_KCAL && !MEAL_WORDS.test(food.name),
};

/** Whether a food from discovery's list also passes this collection's own rule (and has any energy at all). */
export function fitsCollection(source: string, food: FoodItem): boolean {
  const n = perServing(food);
  return n.kcal > 0 && (FOOD_EXTRA[source]?.(food, n) ?? true);
}
const FOOD_SORT: Record<string, (a: FoodFigures, b: FoodFigures) => number> = {
  protein: (a, b) => b.protein - a.protein,
  after: (a, b) => b.protein - a.protein,
  before: (a, b) => b.carbs - a.carbs,
};

function foodItem(food: FoodItem, hidden: boolean, energy: EnergyUnit): CollectionItem {
  const n = perServing(food);
  const values = { serving: food.servingLabel, energy: formatEnergy(n.kcal, energy), protein: fmtInt(n.protein) };
  return {
    kind: "food",
    key: `food-${food.id}`,
    title: food.name,
    detail: hidden ? food.servingLabel : t("collections:item.food", values),
    spoken: hidden ? t("collections:item.foodSpokenHidden", { name: food.name, serving: food.servingLabel }) : t("collections:item.foodSpoken", { name: food.name, ...values }),
    food,
  };
}

function exerciseItem(ex: Exercise): CollectionItem {
  const equipment = EQUIPMENT_TYPES.find((e) => e.id === ex.equipment)?.label ?? "";
  return {
    kind: "exercise",
    key: `exercise-${ex.id}`,
    title: ex.name,
    detail: equipment,
    spoken: t("collections:item.exerciseSpoken", { name: ex.name, equipment }),
    exerciseId: ex.id,
  };
}

const DIFFICULTY_RANK = { beginner: 0, intermediate: 1, advanced: 2 } as const;

/** One collection, ready to draw, for one member. `missing` for an unknown id or one this member is not offered. */
export function collectionPage(id: string | null | undefined, ctx: { age: number | null | undefined; hidden: boolean; energy: EnergyUnit }, catalogue: readonly CollectionDef[] = COLLECTIONS, make: MakeProgramme = discoveryProgramme): CollectionPage {
  const def = collectionById(id, catalogue);
  if (!def || blockedFor(def, ctx.age)) return { state: "missing" };
  const base = { state: "ready" as const, id: def.id, area: def.area, title: collectionTitle(def), intro: collectionDetail(def, ctx.hidden) };
  if (def.area === "fuel") {
    const sort = FOOD_SORT[def.source] ?? (() => 0);
    const foods = collectionFoods(def.source)
      .map((food) => ({ food, n: perServing(food) }))
      .filter(({ food }) => fitsCollection(def.source, food))
      .sort((a, b) => sort(a.n, b.n) || a.food.name.localeCompare(b.food.name))
      .slice(0, MAX_ITEMS)
      .map(({ food }) => foodItem(food, ctx.hidden, ctx.energy));
    return { ...base, session: null, items: foods };
  }
  const ready = sessionFor(def, ctx.age, make);
  const day = ready?.day;
  const session: CollectionItem | null = day
    ? {
        kind: "session",
        key: `session-${day.id}`,
        title: t("collections:item.sessionTitle"),
        detail: t("collections:item.session", { minutes: day.estMinutes, count: day.exercises.length }),
        spoken: t("collections:item.sessionSpoken", { minutes: day.estMinutes, count: day.exercises.length }),
        dayId: day.id,
        minutes: day.estMinutes,
      }
    : null;
  // The ready session's moves first, in its order, then the easiest; never a cardio one.
  const inSession = (exId: string) => {
    const i = day?.exercises.findIndex((e) => e.id === exId) ?? -1;
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const items = movesFor(def)
    .sort((a, b) => inSession(a.id) - inSession(b.id) || DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] || a.name.localeCompare(b.name))
    .slice(0, MAX_ITEMS)
    .map(exerciseItem);
  return { ...base, session, items };
}

/** A Train collection's moves: never a cardio one, never a member's own, and no kit where the card says none. */
function movesFor(def: CollectionDef): Exercise[] {
  return collectionExercises(def.source).filter((ex) => !ex.custom && ex.type !== "cardio" && EQUIPMENT_TYPES.some((e) => e.id === ex.equipment) && !(def.noKit && needsKit(ex)));
}

/**
 * A collection's ready session, from discovery.ts, with this collection's rules on top: no move that needs kit where
 * the card says none (topped up from its other moves, to at least 3), and nothing over 60 minutes for under 18s.
 */
type MakeProgramme = (id: string) => Programme | null;

function sessionFor(def: CollectionDef, age: number | null | undefined, make: MakeProgramme): { programmeId: string; day: ProgrammeDay } | null {
  const programme = make(`discovery-${def.source}`);
  const base = programme?.days[0];
  if (!programme || !base) return null;
  let exercises = base.exercises;
  if (def.noKit) {
    const kit = (id: string) => {
      const ex = exerciseById(id);
      return !ex || needsKit(ex);
    };
    exercises = exercises.filter((e) => !kit(e.id));
    const template = base.exercises[0];
    for (const ex of movesFor(def)) {
      if (exercises.length >= 4 || !template) break;
      if (exercises.some((e) => e.id === ex.id)) continue;
      exercises = [...exercises, { ...template, id: ex.id, name: ex.name, isLower: ex.isLower, reps: ex.type === "mobility" || ex.trackingType === "time" ? "30-45" : "8-12", alternatives: [] }];
    }
  }
  if (exercises.length < 3) return null;
  if (youngRules(age) && base.estMinutes > UNDER_18_MAX_MINUTES) return null;
  return { programmeId: programme.id, day: { ...base, exercises } };
}

/**
 * A collection's ready session, for the session screen: only ids a collection hands out ("discovery-..."), never a
 * plan day, and nothing at all with the flag off (`enabled`), so a link cannot open one. It is not part of the
 * member's plan: it starts as a free workout, so it never counts as a plan session.
 */
export function readySession(dayId: string | null | undefined, opts: { enabled: boolean; age: number | null | undefined }, catalogue: readonly CollectionDef[] = COLLECTIONS, make: MakeProgramme = discoveryProgramme): { programmeId: string; day: ProgrammeDay } | null {
  if (!opts.enabled || !dayId?.startsWith("discovery-")) return null;
  const def = catalogue.find((d) => d.area === "train" && `discovery-${d.source}` === dayId);
  if (!def || blockedFor(def, opts.age)) return null;
  return sessionFor(def, opts.age, make);
}

/** Words the collection screens use around the items. */
export const COLLECTION_TEXT = {
  strip: () => t("collections:strip.title"),
  hint: () => t("collections:hint.body"),
  hintDismiss: () => t("collections:hint.dismiss"),
  sessionSection: () => t("collections:screen.sessionSection"),
  itemsSection: (area: CollectionArea) => t(area === "fuel" ? "collections:screen.foodsSection" : "collections:screen.movesSection"),
  foodSource: () => t("collections:screen.foodSource"),
  empty: (area: CollectionArea) => ({
    title: t("collections:empty.title"),
    body: t(area === "fuel" ? "collections:empty.fuelBody" : "collections:empty.trainBody"),
    action: t(area === "fuel" ? "collections:empty.fuelAction" : "collections:empty.trainAction"),
  }),
  openHint: (kind: CollectionItem["kind"]) => t(kind === "food" ? "collections:item.foodHint" : kind === "exercise" ? "collections:item.exerciseHint" : "collections:item.sessionHint"),
  openCollection: (title: string, detail: string) => t("collections:strip.spoken", { title, detail }),
};
