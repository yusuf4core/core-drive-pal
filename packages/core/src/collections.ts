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
import { EQUIPMENT_TYPES, type Exercise } from "./exercises.ts";
import { nutrientsForItem, type FoodItem } from "./foods.ts";
import type { ProgrammeDay } from "./programmes.ts";
import { t } from "./i18n.ts";
import { fmtInt } from "./simple.ts";
import { formatEnergy, type EnergyUnit } from "./units.ts";

export type CollectionArea = "fuel" | "train";
/** What a collection is about. Some frames are never offered, some not to under 18s (see `blockedFor`). */
export type CollectionFrame = "eatingLess" | "cutting" | "weightLoss" | "maxLifts" | "longSessions";
export type CollectionId = "high-protein-snacks" | "before-training" | "after-training" | "vegetarian" | "no-equipment" | "short-sessions" | "home-dumbbells" | "legs-and-glutes" | "stretch-and-move";

export type CollectionDef = {
  id: CollectionId;
  area: CollectionArea;
  /** The collection in discovery.ts whose items this shows. */
  source: string;
  frames: readonly CollectionFrame[];
  /** Language keys under collections:list. `detailHidden` is used with Hide numbers on, where the detail has a figure. */
  key: string;
  hasFigure?: boolean;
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
  { id: "vegetarian", area: "fuel", source: "vegetarian", frames: [], key: "vegetarian" },
  { id: "short-sessions", area: "train", source: "20min", frames: [], key: "shortSessions" },
  { id: "no-equipment", area: "train", source: "no-equipment", frames: [], key: "noEquipment" },
  { id: "home-dumbbells", area: "train", source: "dumbbells", frames: [], key: "homeDumbbells" },
  { id: "legs-and-glutes", area: "train", source: "glutes", frames: [], key: "legsAndGlutes" },
  { id: "stretch-and-move", area: "train", source: "recovery", frames: [], key: "stretchAndMove" },
];

/**
 * Left out of discovery.ts on purpose, with the reason (the PR lists them too):
 * - "under400" (Under 400 kcal): framed around eating less.
 * - "halal" (Halal friendly): it is guessed from food names, and the list has no certification to back it.
 */
export const LEFT_OUT = ["under400", "halal"] as const;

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
    training: ["before-training", "after-training", "high-protein-snacks", "vegetarian"],
    rest: ["high-protein-snacks", "vegetarian", "before-training", "after-training"],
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

/** Extra rules on top of discovery.ts, so the coach never offers a chocolate bar or crisps as a pre-training choice. */
const FOOD_EXTRA: Record<string, (n: FoodFigures) => boolean> = {
  before: (n) => n.fat < 10,
};
const FOOD_SORT: Record<string, (a: FoodFigures, b: FoodFigures) => number> = {
  protein: (a, b) => b.protein - a.protein,
  after: (a, b) => b.protein - a.protein,
  before: (a, b) => b.carbs - a.carbs,
  vegetarian: (a, b) => b.protein - a.protein,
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
export function collectionPage(id: string | null | undefined, ctx: { age: number | null | undefined; hidden: boolean; energy: EnergyUnit }, catalogue: readonly CollectionDef[] = COLLECTIONS): CollectionPage {
  const def = collectionById(id, catalogue);
  if (!def || blockedFor(def, ctx.age)) return { state: "missing" };
  const base = { state: "ready" as const, id: def.id, area: def.area, title: collectionTitle(def), intro: collectionDetail(def, ctx.hidden) };
  if (def.area === "fuel") {
    const extra = FOOD_EXTRA[def.source] ?? (() => true);
    const sort = FOOD_SORT[def.source] ?? (() => 0);
    const foods = collectionFoods(def.source)
      .map((food) => ({ food, n: perServing(food) }))
      .filter(({ n }) => n.kcal > 0 && extra(n))
      .sort((a, b) => sort(a.n, b.n) || a.food.name.localeCompare(b.food.name))
      .slice(0, MAX_ITEMS)
      .map(({ food }) => foodItem(food, ctx.hidden, ctx.energy));
    return { ...base, session: null, items: foods };
  }
  const programme = discoveryProgramme(`discovery-${def.source}`);
  const day = programme?.days[0];
  const cap = youngRules(ctx.age) ? UNDER_18_MAX_MINUTES : Infinity;
  const session: CollectionItem | null =
    day && day.exercises.length > 0 && day.estMinutes <= cap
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
  const items = collectionExercises(def.source)
    .filter((ex) => !ex.custom && ex.type !== "cardio" && EQUIPMENT_TYPES.some((e) => e.id === ex.equipment))
    .sort((a, b) => inSession(a.id) - inSession(b.id) || DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] || a.name.localeCompare(b.name))
    .slice(0, MAX_ITEMS)
    .map(exerciseItem);
  return { ...base, session, items };
}

/**
 * A collection's ready session, for the session screen: only ids a collection hands out ("discovery-..."), never a
 * plan day. It is not part of the member's plan: it starts as a free workout, so it never counts as a plan session.
 */
export function readySession(dayId: string | null | undefined): { programmeId: string; day: ProgrammeDay } | null {
  if (!dayId?.startsWith("discovery-")) return null;
  const programme = discoveryProgramme(dayId);
  const day = programme?.days[0];
  return programme && day && day.exercises.length > 0 ? { programmeId: programme.id, day } : null;
}

/** Words the collection screens use around the items. */
export const COLLECTION_TEXT = {
  strip: () => t("collections:strip.title"),
  stripHint: () => t("collections:strip.hint"),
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
  loading: () => t("collections:screen.loading"),
  openHint: (kind: CollectionItem["kind"]) => t(kind === "food" ? "collections:item.foodHint" : kind === "exercise" ? "collections:item.exerciseHint" : "collections:item.sessionHint"),
  openCollection: (title: string, detail: string) => t("collections:strip.spoken", { title, detail }),
};
