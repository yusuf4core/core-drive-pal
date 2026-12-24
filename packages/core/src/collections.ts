// Collections: small, named sets the coach offers in Fuel and Train ("High-protein snacks", "No equipment"). The
// items come from data core already has (discovery.ts: the food list in foods.ts and the exercises in exercises.ts);
// this file decides which collections a member sees, in what order, what each is called and how each item reads.
// Screens only draw the result and send a tap where that item already goes (a food to its log screen, an exercise to
// its page in the library, a session to the session screen).
//
// Rules that always hold:
// - Nothing framed around eating less, for anyone (so discovery's "Under 400 kcal" is not offered).
// - Under 18s (and a member whose age is not known yet) see nothing framed around cutting, weight loss, max lifts or
//   sessions over 60 minutes, and no supplements or protein bars.
// - A card never promises less kit than its moves need: every move, and the ready session, fits the card's kit.
// - Calories and protein are the food list's own figures (nutrientsForItem), and none show with Hide numbers on.
// - No health claims, and nothing from Strava or any other member.
import { collectionExercises, collectionFoods, discoveryProgramme } from "./discovery.ts";
import { EQUIPMENT_TYPES, MUSCLE_GROUPS, type EquipmentType, type Exercise, type MovementPattern } from "./exercises.ts";
import { nutrientsForItem, type FoodItem } from "./foods.ts";
import type { Programme, ProgrammeDay } from "./programmes.ts";
import { estimateSessionMinutes } from "./training-plan.ts";
import { t } from "./i18n.ts";
import { fmtInt } from "./simple.ts";
import { formatEnergy, type EnergyUnit } from "./units.ts";

export type CollectionArea = "fuel" | "train";
/** What a collection is about. Some frames are never offered, some not to under 18s (see `blockedFor`). */
export type CollectionFrame = "eatingLess" | "cutting" | "weightLoss" | "maxLifts" | "longSessions";
export type CollectionId = "high-protein-snacks" | "before-training" | "after-training" | "no-equipment" | "home-dumbbells" | "legs-and-glutes" | "stretch-and-move";

/**
 * Kit a move can need beyond the member's own body: an equipment type, or something the library's equipment tag does
 * not say (a bench or other raised surface, a bar to hang from, a household item such as a table, door, towel, sofa or wall, or
 * anything else such as a wheel, sliders or a weight plate).
 */
export type Kit = Exclude<EquipmentType, "bodyweight"> | "bench" | "bar" | "household" | "other";

export type CollectionDef = {
  id: CollectionId;
  area: CollectionArea;
  /** The collection in discovery.ts whose items this shows. */
  source: string;
  frames: readonly CollectionFrame[];
  /** Language keys under collections:list. `detailHidden` is used with Hide numbers on, where the detail has a figure. */
  key: string;
  hasFigure?: boolean;
  /** Train: the kit the card promises, beyond the body. Every move and the ready session must need nothing else. */
  kit?: readonly Kit[];
  /** Train: strength moves (the default) or mobility moves. */
  moves?: "strength" | "mobility";
  /** Train: the order the ready session covers patterns in (the default is the whole body, squat first). */
  spread?: readonly MovementPattern[];
  /** Fuel: the meal a food opens in, instead of the one for the time of day. */
  meal?: "snacks";
};

/** Frames no member is offered. */
export const NEVER_OFFERED: readonly CollectionFrame[] = ["eatingLess"];
/** Frames under 18s are not offered. */
export const NOT_UNDER_18: readonly CollectionFrame[] = ["eatingLess", "cutting", "weightLoss", "maxLifts", "longSessions"];
/** Longest ready session any collection may offer an under 18 (the plan's own cap). */
export const UNDER_18_MAX_MINUTES = 60;
/** At most this many items in one collection: a small set, not a catalogue. */
export const MAX_ITEMS = 12;
/** Moves in a ready session. */
export const SESSION_MOVES = 4;

export const COLLECTIONS: readonly CollectionDef[] = [
  { id: "high-protein-snacks", area: "fuel", source: "protein", frames: [], key: "highProteinSnacks", hasFigure: true, meal: "snacks" },
  { id: "before-training", area: "fuel", source: "before", frames: [], key: "beforeTraining" },
  { id: "after-training", area: "fuel", source: "after", frames: [], key: "afterTraining" },
  { id: "no-equipment", area: "train", source: "no-equipment", frames: [], key: "noEquipment", kit: [] },
  { id: "home-dumbbells", area: "train", source: "dumbbells", frames: [], key: "homeDumbbells", kit: ["dumbbell"] },
  { id: "legs-and-glutes", area: "train", source: "glutes", frames: [], key: "legsAndGlutes", kit: ["dumbbell"], spread: ["hinge", "lunge", "squat"] },
  { id: "stretch-and-move", area: "train", source: "recovery", frames: [], key: "stretchAndMove", kit: [], moves: "mobility" },
];

/**
 * Left out of discovery.ts on purpose, with the reason (the PR lists them too):
 * - "under400" (Under 400 kcal): framed around eating less.
 * - "halal" (Halal friendly): it is guessed from food names, and the list has no certification to back it.
 * - "vegetarian" (Vegetarian): also guessed from food names; the food list has no diet field, and a wrong diet label
 *   does real harm (cheese made with animal rennet, bars with gelatine). For the owner: it needs a diet field on foods.
 * - "20min" (Short sessions): with no kit it was the same moves as No equipment, five minutes shorter.
 */
export const LEFT_OUT = ["under400", "halal", "vegetarian", "20min"] as const;

/**
 * What a move's name says it needs, where the library's equipment tag does not: a "bodyweight" pull-up still needs a
 * bar, and a "dumbbell" bench press still needs a bench. The library has no field for this, so it is read from the
 * name, by the kind of thing named, which catches the next such move too.
 */
const NAMED_KIT: ReadonlyArray<readonly [Kit, RegExp]> = [
  ["bench", /\b(bench|incline|decline|chest-supported|seated|pullover|concentration|bulgarian|rear-foot|elevated|chest fly|box|step-?ups?|step)\b/i],
  ["bar", /\b(pull-?ups?|chin-?ups?|hanging|toes to bar|muscle-?ups?|dips?|rings?|suspension|trx|inverted)\b/i],
  ["household", /\b(table|door|towel|chair|couch|sofa|wall|nordic|assisted)\b/i],
  ["machine", /\b(machine|sled|rower|bike|ghd|45-degree|back extension|leg extension|leg press)\b/i],
  ["cable", /\bcable\b/i],
  ["band", /\bband(ed)?\b/i],
  ["kettlebell", /\bkettlebell\b/i],
  ["barbell", /\b(barbell|landmine|trap bar|ez bar)\b/i],
  ["dumbbell", /\b(dumbbell|db)\b/i],
  ["other", /\b(plate|weighted|ball|wheel|sliders?|sliding|rope|foam roller)\b/i],
];

/** Everything a move needs beyond the body: its equipment tag, plus what its name says. */
export function kitFor(ex: Pick<Exercise, "name" | "equipment"> & { assisted?: boolean | undefined }): Kit[] {
  const kit = new Set<Kit>();
  if (ex.equipment !== "bodyweight") kit.add(ex.equipment === "other" ? "other" : ex.equipment);
  if (ex.assisted) kit.add("machine");
  for (const [k, words] of NAMED_KIT) if (words.test(ex.name)) kit.add(k);
  return [...kit];
}

/** A move fits a card when it needs nothing the card does not promise. */
export function fitsKit(ex: Pick<Exercise, "name" | "equipment"> & { assisted?: boolean | undefined }, allowed: readonly Kit[]): boolean {
  return kitFor(ex).every((k) => allowed.includes(k));
}

/** A move needs anything at all beyond the body. */
export const needsKit = (ex: Pick<Exercise, "name" | "equipment"> & { assisted?: boolean | undefined }): boolean => kitFor(ex).length > 0;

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
    training: ["no-equipment", "home-dumbbells", "legs-and-glutes", "stretch-and-move"],
    rest: ["stretch-and-move", "no-equipment", "home-dumbbells", "legs-and-glutes"],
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
  | { kind: "session"; key: string; title: string; detail: string; spoken: string; dayId: string; minutes: number; live: boolean };

export type CollectionPage =
  | { state: "missing" }
  | {
      state: "ready";
      id: CollectionId;
      area: CollectionArea;
      title: string;
      intro: string;
      session: CollectionItem | null;
      items: CollectionItem[];
      /** Fuel: the meal a food opens in; null for the one that fits the time of day. */
      meal: "snacks" | null;
      /** The line under the list (where the figures come from), or null where there is none to show. */
      foot: string | null;
    };

type FoodFigures = { kcal: number; protein: number; carbs: number; fat: number; fibre: number };
const perServing = (f: FoodItem): FoodFigures => {
  const n = nutrientsForItem(f, "serving", 1);
  return { kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat, fibre: n.fibre };
};

/** A snack, to a beginner: at most this much energy per serving. Before training and snacks keep to it. */
export const SNACK_MAX_KCAL = 250;
/** Foods that are a meal, not a snack, whatever their figures. */
const MEAL_WORDS = /\b(sandwich|roll|wrap|baguette|bowl|bake|pasta|pot|rice|tofu|fillet|steak|mince|chicken|breast|liquid)\b/i;
/** Before training: under this much fat per serving, so never a chocolate bar, crisps or a pastry. */
export const BEFORE_MAX_FAT_G = 10;

/**
 * Supplements and products sold for their protein: powders, shakes and ready-to-drink bottles, and bars with this much
 * protein (a chocolate bar has a few grams). Under 18s are not offered them: the cautious default, for the owner to
 * confirm.
 */
export const PROTEIN_BAR_MIN_G = 10;
const SUPPLEMENT_WORDS = /\b(whey|isolate|casein|protein powder|protein shake|mass gainer|creatine|pre-?workout|ready-to-drink|shake|scoop)\b/i;
export function isSupplement(food: FoodItem): boolean {
  const text = `${food.name} ${food.servingLabel}`;
  if (SUPPLEMENT_WORDS.test(text)) return true;
  return /\bbars?\b/i.test(text) && perServing(food).protein >= PROTEIN_BAR_MIN_G;
}

const snackSized = (food: FoodItem, n: FoodFigures) => n.kcal <= SNACK_MAX_KCAL && !MEAL_WORDS.test(food.name);
/** Before training: at most this much fibre per serving, so the list keeps to lighter carbs (from the food's own figures). */
export const BEFORE_MAX_FIBRE_G = 4;
/** After training is a plate, not a snack: more energy than a snack, with this much carbs and protein at least. */
export const AFTER_MIN_CARBS_G = 20;
export const AFTER_MIN_PROTEIN_G = 20;

/** Extra rules on top of discovery.ts. */
const FOOD_EXTRA: Record<string, (food: FoodItem, n: FoodFigures) => boolean> = {
  before: (food, n) => n.fat < BEFORE_MAX_FAT_G && n.fibre <= BEFORE_MAX_FIBRE_G && snackSized(food, n),
  protein: snackSized,
  // A meal: never one of the snacks, never a supplement or a drink in place of a meal.
  after: (food, n) => n.kcal > SNACK_MAX_KCAL && n.carbs >= AFTER_MIN_CARBS_G && n.protein >= AFTER_MIN_PROTEIN_G && !isSupplement(food),
};

/** Whether a food from discovery's list also passes this collection's own rule (and has any energy at all). */
export function fitsCollection(source: string, food: FoodItem): boolean {
  const n = perServing(food);
  return n.kcal > 0 && (FOOD_EXTRA[source]?.(food, n) ?? true);
}

/**
 * Most protein (or carbs, before training) for the energy first, so a small, lean choice leads and the biggest meal
 * never does just because it is big.
 */
const per100kcal = (grams: number, kcal: number) => (kcal > 0 ? (grams * 100) / kcal : 0);
const FOOD_SORT: Record<string, (a: FoodFigures, b: FoodFigures) => number> = {
  protein: (a, b) => per100kcal(b.protein, b.kcal) - per100kcal(a.protein, a.kcal),
  after: (a, b) => per100kcal(b.protein, b.kcal) - per100kcal(a.protein, a.kcal),
  before: (a, b) => per100kcal(b.carbs, b.kcal) - per100kcal(a.carbs, a.kcal),
};

/** A food row: its serving, energy and the figures the collection is about (carbs before training, protein and carbs
 * after it, protein for snacks). */
type FoodFigure = "protein" | "carbs" | "both";
const FOOD_TEXT: Record<FoodFigure, { detail: string; spoken: string }> = {
  protein: { detail: "collections:item.food", spoken: "collections:item.foodSpoken" },
  carbs: { detail: "collections:item.foodCarbs", spoken: "collections:item.foodSpokenCarbs" },
  both: { detail: "collections:item.foodBoth", spoken: "collections:item.foodSpokenBoth" },
};
const FOOD_FIGURE: Record<string, FoodFigure> = { before: "carbs", after: "both" };

/** Where a row's figures are cut: a line breaks only between whole pieces, never before a separator. */
export const FIGURE_SEPARATOR = " · ";
const NO_BREAK = "\u00a0";
/** Keeps each figure ("107 kcal", "27 g carbs") whole and its separator on the line before it. The serving keeps its
 * own spaces, so a long one can still wrap. */
export function wholeFigures(detail: string): string {
  return detail
    .split(FIGURE_SEPARATOR)
    .map((piece, i) => (i === 0 ? piece : piece.replace(/ /g, NO_BREAK)))
    .join(`${NO_BREAK}· `);
}

function foodItem(food: FoodItem, hidden: boolean, energy: EnergyUnit, figure: FoodFigure): CollectionItem {
  const n = perServing(food);
  const values = { serving: food.servingLabel, energy: formatEnergy(n.kcal, energy), protein: fmtInt(n.protein), carbs: fmtInt(n.carbs) };
  const text = FOOD_TEXT[figure];
  return {
    kind: "food",
    key: `food-${food.id}`,
    title: food.name,
    detail: hidden ? food.servingLabel : wholeFigures(t(text.detail, values)),
    spoken: hidden ? t("collections:item.foodSpokenHidden", { name: food.name, serving: food.servingLabel }) : t(text.spoken, { name: food.name, ...values }),
    food,
  };
}

/** A move's second line: what it works ("Legs", "Core"), not its kit, which the card already says. */
function exerciseItem(ex: Exercise): CollectionItem {
  const works = MUSCLE_GROUPS.find((g) => g.id === ex.muscleGroup)?.label ?? "";
  return {
    kind: "exercise",
    key: `exercise-${ex.id}`,
    title: ex.name,
    detail: works,
    spoken: t("collections:item.exerciseSpoken", { name: ex.name, works }),
    exerciseId: ex.id,
  };
}

const DIFFICULTY_RANK = { beginner: 0, intermediate: 1, advanced: 2 } as const;

export type PageContext = {
  age: number | null | undefined;
  hidden: boolean;
  energy: EnergyUnit;
  /** The day id of the member's live workout, if any: its session row then says it is in progress. */
  liveDayId?: string | null | undefined;
};

/** One collection, ready to draw, for one member. `missing` for an unknown id or one this member is not offered. */
export function collectionPage(id: string | null | undefined, ctx: PageContext, catalogue: readonly CollectionDef[] = COLLECTIONS, make: MakeProgramme = discoveryProgramme): CollectionPage {
  const def = collectionById(id, catalogue);
  if (!def || blockedFor(def, ctx.age)) return { state: "missing" };
  const base = { state: "ready" as const, id: def.id, area: def.area, title: collectionTitle(def), intro: collectionDetail(def, ctx.hidden), meal: def.meal ?? null };
  if (def.area === "fuel") {
    const sort = FOOD_SORT[def.source] ?? (() => 0);
    const young = youngRules(ctx.age);
    const foods = collectionFoods(def.source)
      .filter((food) => fitsCollection(def.source, food) && !(young && isSupplement(food)))
      .map((food) => ({ food, n: perServing(food) }))
      .sort((a, b) => sort(a.n, b.n) || a.food.name.localeCompare(b.food.name))
      .slice(0, MAX_ITEMS)
      .map(({ food }) => foodItem(food, ctx.hidden, ctx.energy, FOOD_FIGURE[def.source] ?? "protein"));
    return { ...base, session: null, items: foods, foot: ctx.hidden ? null : t("collections:screen.foodSource") };
  }
  const ready = sessionFor(def, ctx.age, make);
  const day = ready?.day;
  const session: CollectionItem | null = day ? sessionItem(day, ctx.liveDayId === day.id) : null;
  // The ready session's moves first, in its order, then the easiest.
  const inSession = (exId: string) => {
    const i = day?.exercises.findIndex((e) => e.id === exId) ?? -1;
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const items = movesFor(def)
    .sort((a, b) => inSession(a.id) - inSession(b.id) || DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] || a.name.localeCompare(b.name))
    .slice(0, MAX_ITEMS)
    .map(exerciseItem);
  return { ...base, session, items, foot: null };
}

/** The ready session's row: what is in it, and "In progress" while it is the live workout. */
function sessionItem(day: ProgrammeDay, live: boolean): CollectionItem {
  // Move names joined plainly: they are the library's own names, in the language in use.
  const moves = day.exercises.map((e) => e.name).join(", ");
  const values = { moves, minutes: day.estMinutes };
  return {
    kind: "session",
    key: `session-${day.id}`,
    title: t("collections:item.sessionTitle"),
    detail: t(live ? "collections:item.sessionLive" : "collections:item.session", values),
    spoken: t(live ? "collections:item.sessionSpokenLive" : "collections:item.sessionSpoken", values),
    dayId: day.id,
    minutes: day.estMinutes,
    live,
  };
}

/** A Train collection's moves: of its kind, never cardio, never a member's own or an event move, and nothing beyond the card's kit. */
function movesFor(def: CollectionDef): Exercise[] {
  const kind = def.moves ?? "strength";
  const fit = collectionExercises(def.source).filter((ex) => !ex.custom && !ex.event && ex.type === kind && EQUIPMENT_TYPES.some((e) => e.id === ex.equipment) && fitsKit(ex, def.kit ?? []));
  // One of each move as a beginner reads it ("Reverse lunge" and "Bodyweight reverse lunge" are one move): the one
  // with the card's kit first (a dumbbell list shows the dumbbell one), then the easier.
  const best = new Map<string, Exercise>();
  const rank = (ex: Exercise) => (def.kit?.some((k) => k === ex.equipment) ? 0 : 1) * 10 + DIFFICULTY_RANK[ex.difficulty];
  for (const ex of fit) {
    const key = sameMoveKey(ex.name);
    const had = best.get(key);
    if (!had || rank(ex) < rank(had)) best.set(key, ex);
  }
  return fit.filter((ex) => best.get(sameMoveKey(ex.name)) === ex);
}

/** A move's name without its kit words, so two moves that read as the same to a beginner match. */
export function sameMoveKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(bodyweight|dumbbell|db|barbell|kettlebell|bw)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The order a ready session covers the body in: one move per pattern first, so it is never four chest moves. */
const SPREAD: readonly MovementPattern[] = ["squat", "push", "pull", "hinge", "core", "lunge", "carry"];
/** No more than this many moves of one pattern in a ready session. */
export const MAX_PER_PATTERN = 2;
/** Muscle groups a ready session leads with only when nothing bigger fits a pattern. */
const SMALL_GROUPS: readonly string[] = ["arms", "shoulders"];

type MakeProgramme = (id: string) => Programme | null;

/** Rest between holds of a stretch, in seconds: a stretch needs a breath, not a recovery. */
export const STRETCH_REST_SEC = 15;

function sessionEntry(ex: Exercise): ProgrammeDay["exercises"][number] {
  return { id: ex.id, name: ex.name, sets: 2, reps: ex.type === "mobility" || ex.trackingType === "time" ? "30-45" : "8-12", targetRpe: 6, restSec: 60, isLower: ex.isLower, alternatives: [] };
}

/**
 * A collection's ready session, from discovery.ts, with this collection's rules on top: named after the collection,
 * no move beyond the card's kit, spread across the body (strength), at least 3 moves, and nothing over 60 minutes for
 * under 18s.
 */
/** A ready session needs at least this many moves, or it is not offered. */
export const MIN_SESSION_MOVES = 3;

/**
 * The moves of a ready session, from candidates in order of preference. Strength: one move per pattern first (a
 * whole-body one before an arm or shoulder one), then the least-used pattern, never more than `MAX_PER_PATTERN` of one.
 * Mobility: the first `SESSION_MOVES`.
 */
export function pickSessionMoves(candidates: readonly Exercise[], def: Pick<CollectionDef, "moves" | "spread">): Exercise[] {
  const chosen: Exercise[] = [];
  const used = (pattern: MovementPattern) => chosen.filter((c) => c.movementPattern === pattern).length;
  if ((def.moves ?? "strength") === "strength") {
    const order = def.spread ? [...def.spread, ...SPREAD.filter((p) => !def.spread?.includes(p))] : SPREAD;
    for (const pattern of order) {
      if (chosen.length >= SESSION_MOVES) break;
      const open = candidates.filter((ex) => ex.movementPattern === pattern && !chosen.includes(ex));
      const pick = open.find((ex) => !SMALL_GROUPS.includes(ex.muscleGroup)) ?? open[0];
      if (pick) chosen.push(pick);
    }
    while (chosen.length < SESSION_MOVES) {
      const open = candidates.filter((ex) => !chosen.includes(ex) && used(ex.movementPattern) < MAX_PER_PATTERN);
      const pick = [...open].sort((a, b) => used(a.movementPattern) - used(b.movementPattern) || order.indexOf(a.movementPattern) - order.indexOf(b.movementPattern))[0];
      if (!pick) break;
      chosen.push(pick);
    }
  } else {
    for (const ex of candidates) if (chosen.length < SESSION_MOVES) chosen.push(ex);
  }
  return chosen;
}

/** The moves of a ready session, or null when there are too few to offer one (under `MIN_SESSION_MOVES`). */
export function sessionMovesOrNone(candidates: readonly Exercise[], def: Pick<CollectionDef, "moves" | "spread">): Exercise[] | null {
  const chosen = pickSessionMoves(candidates, def);
  return chosen.length < MIN_SESSION_MOVES ? null : chosen;
}

/** A ready session: its day, and whether it is all stretches (its start button then says session, not workout). */
export type ReadySession = { programmeId: string; day: ProgrammeDay; stretch: boolean };

function sessionFor(def: CollectionDef, age: number | null | undefined, make: MakeProgramme): ReadySession | null {
  const programme = make(`discovery-${def.source}`);
  const base = programme?.days[0];
  if (!programme || !base) return null;
  const allowed = movesFor(def);
  const fits = (id: string) => allowed.find((ex) => ex.id === id);
  // The template's own moves that fit first, then the collection's, easiest first.
  const kept = base.exercises.map((e) => fits(e.id)).filter((ex): ex is Exercise => !!ex);
  const rest = allowed.filter((ex) => !kept.includes(ex)).sort((a, b) => DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] || a.name.localeCompare(b.name));
  const chosen = sessionMovesOrNone([...kept, ...rest], def);
  if (!chosen) return null;
  const fromTemplate = (id: string) => base.exercises.find((e) => e.id === id);
  const exercises = chosen.map((ex) => {
    const entry = fromTemplate(ex.id) ?? sessionEntry(ex);
    return ex.type === "mobility" ? { ...entry, restSec: STRETCH_REST_SEC } : entry;
  });
  // The time is the plan's own estimate for these sets and rests, so four stretches do not read as a full workout.
  const estMinutes = estimateSessionMinutes(exercises);
  if (youngRules(age) && estMinutes > UNDER_18_MAX_MINUTES) return null;
  return { programmeId: programme.id, day: { ...base, title: collectionTitle(def), estMinutes, exercises }, stretch: def.moves === "mobility" };
}

/**
 * A collection's ready session, for the session screen: only ids a collection hands out ("discovery-..."), never a
 * plan day, and nothing at all with the flag off (`enabled`), so a link cannot open one. It is not part of the
 * member's plan: it starts as a free workout, so it never counts as a plan session.
 */
export function readySession(dayId: string | null | undefined, opts: { enabled: boolean; age: number | null | undefined }, catalogue: readonly CollectionDef[] = COLLECTIONS, make: MakeProgramme = discoveryProgramme): ReadySession | null {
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
  sessionOpen: () => t("collections:item.sessionOpen"),
  itemsSection: (area: CollectionArea) => t(area === "fuel" ? "collections:screen.foodsSection" : "collections:screen.movesSection"),
  empty: (area: CollectionArea) => ({
    title: t("collections:empty.title"),
    body: t(area === "fuel" ? "collections:empty.fuelBody" : "collections:empty.trainBody"),
    action: t(area === "fuel" ? "collections:empty.fuelAction" : "collections:empty.trainAction"),
  }),
  openHint: (kind: CollectionItem["kind"]) => t(kind === "food" ? "collections:item.foodHint" : kind === "exercise" ? "collections:item.exerciseHint" : "collections:item.sessionHint"),
  openCollection: (title: string, detail: string) => t("collections:strip.spoken", { title, detail }),
};
