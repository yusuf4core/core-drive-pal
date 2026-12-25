// Describe a meal, a photo of a meal and describe a workout: the model only names what is there and guesses how much.
// Every food is matched here to our food database (the foods catalogue and the member's own saved foods), and the
// calories and macros always come from the matched food, never from the model. The model's answer has no field for
// them (MEAL_SCHEMA in coach-prompt.ts). Unmatched items go to manual search. Pure, with explicit .ts imports for Deno.
import { t, translate, FALLBACK_LANGUAGE } from "./i18n.ts";
import type { FoodItem } from "./foods.ts";
import { draftFromFood, setAmount, setUnit, type FoodDraft } from "./fuel.ts";
import { massUnitOf, parseServingLabel } from "./portion.ts";
import { EXERCISES, englishExerciseName, type Exercise } from "./exercises.ts";
import { ACTIVITIES, type Activity, type ActivityEffort } from "./activities.ts";
import type { LogSource } from "./log.ts";
import type { SupportKind } from "./safety-words.ts";
import type { LoggedExercise, WorkoutEntry } from "./programmes.ts";

export type Confidence = "high" | "medium" | "low";

/** What the model said about one food: a name and a portion. Nothing else is read from it. */
export type AiFoodItem = { name: string; grams: number | null; count: number | null; drink: boolean; confidence: number };

export type FoodMatch = {
  /** What the model called it, shown so the member can see what was understood. */
  said: string;
  /** The food from our database, or null: the member searches for it. */
  food: FoodItem | null;
  /** How well the names agree, 0 to 1. */
  score: number;
  confidence: Confidence;
  grams: number | null;
  count: number | null;
  drink: boolean;
};

/** Below this, a name is not taken as a match: the member searches instead. */
export const MATCH_MIN = 0.7;
export const MAX_ITEMS = 12;

const STOP = new Set(["a", "an", "the", "of", "with", "and", "some", "my", "on", "in", "few", "bit", "piece", "pieces", "plate", "bowl", "glass", "cup", "mug", "portion", "serving", "slice", "slices", "handful", "large", "small", "medium", "big", "little", "half", "whole", "fresh", "plain", "homemade", "x"]);
// Same food, other words. Whole phrases first, so "oat milk" is not read as milk.
const PHRASES: Array<[RegExp, string]> = [
  [/\boat ?milk\b/g, "oat drink"], [/\bjacket potato(es)?\b/g, "jacket potato"], [/\bbaked potato(es)?\b/g, "jacket potato"], [/\bbaked beans?\b/g, "baked beans"],
  [/\bporridge\b/g, "porridge oats"], [/\bsemi[- ]?skimmed\b/g, "semi skimmed"], [/\bpeanut butter\b/g, "peanut butter"], [/\bprotein shake\b/g, "whey protein"],
  [/\bwhey\b/g, "whey protein"], [/\bspuds?\b/g, "potato"], [/\byoghurt\b/g, "yogurt"], [/\bwholemeal toast\b/g, "wholemeal bread"], [/\btoast\b/g, "bread"],
  [/\bcrisp packet\b/g, "crisps"], [/\bsarnie\b/g, "sandwich"], [/\bbutty\b/g, "sandwich"], [/\bmince\b/g, "beef mince"], [/\bsteak\b/g, "sirloin steak"],
];

const singular = (w: string) => (w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 4 && /(ches|shes|xes|oes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

/** A name as words to compare: lower case, no accents or marks, synonyms joined up, plurals made single. */
export function nameWords(name: string): string[] {
  let s = name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[’']/g, "");
  for (const [re, to] of PHRASES) s = s.replace(re, to);
  return s.split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w) && !/^\d+(g|ml|kg)?$/.test(w)).map(singular);
}

/** Brands in the catalogue that stand for a plain food, not a product. */
const GENERIC_BRANDS = new Set(["uk staple", "homemade", "uk coffee"]);

/**
 * How well a said name fits a food, 0 to 1. The last word said is the food itself ("rice" in "white rice"), so it
 * weighs most; then how much of what was said the food covers; then how much of the food's own name was said.
 */
export function nameScore(said: string, food: Pick<FoodItem, "name" | "brand">): number {
  const s = nameWords(said);
  if (!s.length) return 0;
  const n = new Set(nameWords(food.name));
  const b = new Set(nameWords(food.brand ?? ""));
  const head = s[s.length - 1]!;
  const headHit = n.has(head) ? 1 : 0;
  const covered = s.reduce((sum, w) => sum + (n.has(w) ? 1 : b.has(w) ? 0.5 : 0), 0) / s.length;
  const named = n.size ? [...n].filter((w) => s.includes(w)).length / n.size : 0;
  // A branded food the member did not name the brand of is a step further away than a plain one.
  const unsaidBrand = b.size > 0 && !GENERIC_BRANDS.has((food.brand ?? "").toLowerCase()) && ![...b].some((w) => s.includes(w)) ? 0.1 : 0;
  return Math.max(0, Math.round((0.5 * headHit + 0.35 * covered + 0.15 * named - unsaidBrand) * 100) / 100);
}

/** The best food for a said name. The member's own foods win a tie. */
export function bestFood(said: string, foods: readonly FoodItem[]): { food: FoodItem | null; score: number } {
  let best: FoodItem | null = null;
  let top = 0;
  for (const food of foods) {
    const score = nameScore(said, food);
    const own = food.id.startsWith("saved:");
    if (score > top || (score === top && score > 0 && own && !best?.id.startsWith("saved:"))) {
      best = food;
      top = score;
    }
  }
  return top >= MATCH_MIN ? { food: best, score: top } : { food: null, score: top };
}

/** The label shown beside each item: how sure we are of both the food and the amount. */
export function confidenceOf(model: number, score: number): Confidence {
  const m = Number.isFinite(model) ? Math.min(1, Math.max(0, model)) : 0;
  if (m >= 0.75 && score >= 0.85) return "high";
  if (m >= 0.45 && score >= MATCH_MIN) return "medium";
  return "low";
}

export const confidenceLabel = (c: Confidence): string => t(`coach:confidence.${c}`);

/**
 * Uses left today on Describe a meal, a photo of a meal and Describe a workout. The number is the one shared daily
 * allowance (AI_DAILY_CAP in coach.ts, across the coach, describe and photo), which the app names "coach messages"
 * everywhere (the limit line: "You’ve used today’s 10 coach messages"; plus-offers.test keeps "AI uses" out of every
 * language file). A second sentence says this step spends one, so "coach messages" is true on a screen with no chat:
 * "7 coach messages left today. Each meal you describe uses one."
 */
export const aiUsesLeftText = (left: number, kind: DescribeKind = "meal"): string =>
  t(kind === "photo" ? "fuel:aiLog.usesLeftPhoto" : kind === "workout" ? "fuel:aiLog.usesLeftWorkout" : "fuel:aiLog.usesLeftMeal", { count: left });

/**
 * Whether food search, finding nothing, points to Describe a meal: only for a search of several words ("two eggs on
 * toast" is a meal, not a food), only once the search has finished with no results at all, only where Describe a
 * meal is switched on, and only online (offline it cannot answer). Never when the search was opened from Describe a
 * meal ("Search" on a food it could not find): that would send the member round the two for ever, a use each time.
 * Consent and the daily allowance are asked about on the way, as from + Log.
 */
export function describeFromSearch(i: { query: string; results: number; searching: boolean; describeOn: boolean; online: boolean; from: "describe" | null }): boolean {
  if (i.from === "describe" || !i.online) return false;
  return i.describeOn && !i.searching && i.results === 0 && i.query.trim().split(/\s+/).filter(Boolean).length >= 2;
}

/** Where a sheet was opened from, read from its `from` parameter: only the two values the screens send count. */
export function openedFrom(param: unknown): "describe" | "search" | null {
  return param === "describe" || param === "search" ? param : null;
}

/**
 * What "Search" on a food Describe a meal could not find does: when Describe was opened from food search, it goes back
 * to that search (one of each sheet, never a pile), first marking that search as described (its `from` becomes
 * "describe"), so it offers Quick add, not Describe a meal again; otherwise it opens food search, marked as from Describe.
 * Either way the search below Describe never offers it again (describeFromSearch).
 */
export function describeSearchStep(from: "describe" | "search" | null): "back" | "open" {
  return from === "search" ? "back" : "open";
}

/**
 * The search below Describe, as it is left on going back: marked as described, and searching for the one food Describe
 * could not find ("zoblax stew"), not the whole meal first typed, so Quick add starts with that food's name.
 */
export function describedSearchParams(said: string): { from: "describe"; q: string } {
  return { from: "describe", q: said.trim() };
}

/** Quick add's starting name from the words searched for: "zoblax stew" starts as "Zoblax stew". The rest is kept. */
export function quickAddStartName(query: string): string {
  const name = query.trim();
  return name.charAt(0).toLocaleUpperCase() + name.slice(1);
}

export type DescribeKind = "meal" | "photo" | "workout";

/**
 * In this step's own voice: it could not be read just now, and the way on (try again, or search or log it yourself).
 * `givenBack`: the coach function gave the use back ("unavailable"), so the line says it did not count.
 */
export const describeUnavailableText = (kind: DescribeKind, givenBack = false): string =>
  t(givenBack ? `fuel:aiLog.${kind}GivenBack` : `fuel:aiLog.${kind}Unavailable`);

/**
 * Whether a refusal from the coach function is shown in its own words on Describe or a photo: yes for one it chose to
 * explain (the daily allowance, too long, words it will not read, consent), and for "empty" on a photo ("That photo
 * couldn’t be read. Try another.": the same photo would fail again). No for "unavailable" (the coach's voice), for no
 * code at all (a network failure) and for "empty" on words: the screen only sends words it has, so it means the server
 * could not read them, and "Write something first." would be untrue. Those get describeUnavailableText.
 */
export function describeKeepsRefusal(code: string | null | undefined, kind: DescribeKind): boolean {
  if (code === "empty") return kind === "photo";
  return !!code && code !== "unavailable";
}

/** The line a refusal shows on Describe or a photo: the server's own words when kept, else this step's own line. */
export function describeRefusalText(code: string | null | undefined, kind: DescribeKind, serverMessage: string | null): string {
  if (describeKeepsRefusal(code, kind) && serverMessage?.trim()) return serverMessage;
  return describeUnavailableText(kind, code === "unavailable");
}

export type DescribeSupport = { kind: SupportKind; message: string | null };
export type DescribeReplyView = { left: number | null; support: DescribeSupport | null; note: string | null };

/**
 * A Describe or photo answer, read safely whatever its shape. When the member's words suggest they may be struggling,
 * the coach function answers with no items, a `support` kind and its own kind `message` (and no `left`): that message
 * is shown as it came, with where to find help, never "Nothing matched". `left` only when it is a number.
 */
export function readDescribeReply(r: { left?: unknown; support?: unknown; message?: unknown }): DescribeReplyView {
  const left = typeof r.left === "number" && Number.isFinite(r.left) ? Math.max(0, Math.floor(r.left)) : null;
  const message = typeof r.message === "string" && r.message.trim() ? r.message : null;
  const kind = r.support === "eating" || r.support === "self-harm" ? r.support : null;
  return { left, support: kind ? { kind, message } : null, note: kind ? null : message };
}

/**
 * The line under the title: uses left once known, else what this step does. Never a raw key. While a support reply
 * shows (`support`), none: the screen is about the member, not a meal to log, so it says nothing about logging.
 */
export function describeSubtitle(kind: DescribeKind, left: number | null, support = false): string {
  if (support) return "";
  if (left !== null) return aiUsesLeftText(left, kind);
  return kind === "workout" ? t("coach:describe.workoutSubtitle") : kind === "photo" ? t("coach:photo.subtitle") : t("coach:describe.mealSubtitle");
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

/** The model's items, made safe: names trimmed, nonsense portions dropped, at most MAX_ITEMS. */
export function cleanFoodItems(raw: unknown): AiFoodItem[] {
  const items = (raw as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return [];
  return items.slice(0, MAX_ITEMS).flatMap((i) => {
    const r = (i ?? {}) as Record<string, unknown>;
    const name = typeof r["name"] === "string" ? r["name"].trim().slice(0, 80) : "";
    if (!name) return [];
    const grams = num(r["grams"]);
    const count = num(r["count"]);
    return [{ name, grams: grams !== null && grams <= 3000 ? Math.round(grams) : null, count: count !== null && count <= 50 ? count : null, drink: r["drink"] === true, confidence: typeof r["confidence"] === "number" ? r["confidence"] : 0 }];
  });
}

/** Every item matched to our database. Only names and portions come from the model. */
export function matchFoods(items: readonly AiFoodItem[], foods: readonly FoodItem[]): FoodMatch[] {
  return items.map((i) => {
    const { food, score } = bestFood(i.name, foods);
    return { said: i.name, food, score, confidence: food ? confidenceOf(i.confidence, score) : "low", grams: i.grams, count: i.count, drink: i.drink };
  });
}

/**
 * The draft for a matched food, in the portion guessed: grams (or ml) when the food's serving weight is known, else a
 * count of its servings ("3 eggs" of "2 large (120g)" is 1.5 servings), else one serving. The nutrients are the food's.
 */
export function draftFromMatch(m: FoodMatch, source: Extract<LogSource, "describe" | "photo">): FoodDraft | null {
  if (!m.food) return null;
  const draft = draftFromFood(m.food, source, { shared: !m.food.id.startsWith("saved:") });
  const perServingCount = parseServingLabel(m.food.servingLabel).count;
  if (m.count !== null && perServingCount) return setAmount(draft, Math.max(0.1, Math.round((m.count / perServingCount) * 10) / 10));
  if (m.grams !== null && m.food.servingGrams > 0) {
    const unit = massUnitOf(m.food.servingLabel, m.drink);
    return setAmount(setUnit(draft, unit), m.grams);
  }
  if (m.count !== null) return setAmount(draft, m.count);
  return draft;
}

// ---------------------------------------------------------------- Workouts

export type AiWorkoutItem = {
  kind: "exercise" | "activity";
  name: string;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  minutes: number | null;
  distanceKm: number | null;
  effort: ActivityEffort | null;
  confidence: number;
};

export type WorkoutMatch =
  | { kind: "exercise"; said: string; exercise: Exercise | null; score: number; confidence: Confidence; sets: number; reps: number; weightKg: number }
  | { kind: "activity"; said: string; activity: Activity | null; score: number; confidence: Confidence; minutes: number; distanceKm: number | null; effort: ActivityEffort };

const EFFORTS: readonly ActivityEffort[] = ["easy", "moderate", "hard"];

export function cleanWorkoutItems(raw: unknown): AiWorkoutItem[] {
  const items = (raw as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return [];
  return items.slice(0, 15).flatMap((i) => {
    const r = (i ?? {}) as Record<string, unknown>;
    const name = typeof r["name"] === "string" ? r["name"].trim().slice(0, 80) : "";
    if (!name) return [];
    const kind = r["kind"] === "activity" ? "activity" : "exercise";
    const small = (v: unknown, max: number) => { const n = num(v); return n !== null && n <= max ? n : null; };
    return [{
      kind, name,
      sets: small(r["sets"], 20), reps: small(r["reps"], 100), weightKg: small(r["weightKg"], 500),
      minutes: small(r["minutes"], 600), distanceKm: small(r["distanceKm"], 300),
      effort: EFFORTS.includes(r["effort"] as ActivityEffort) ? (r["effort"] as ActivityEffort) : null,
      confidence: typeof r["confidence"] === "number" ? r["confidence"] : 0,
    }];
  });
}

const activityWords = (a: Activity) => [translate(FALLBACK_LANGUAGE, `train:activities.names.${a.id}`), ...a.words];

/** Each item matched to the exercise library or the activities list, with sensible numbers for anything not said. */
export function matchWorkout(items: readonly AiWorkoutItem[], exercises: readonly Exercise[] = EXERCISES): WorkoutMatch[] {
  const strength = exercises.filter((e) => e.type === "strength" && !e.custom);
  return items.map((i): WorkoutMatch => {
    if (i.kind === "activity") {
      let best: Activity | null = null;
      let top = 0;
      for (const a of ACTIVITIES) {
        if (a.id === "other") continue;
        const score = Math.max(...activityWords(a).map((w) => nameScore(i.name, { name: w })));
        if (score > top) { best = a; top = score; }
      }
      const found = top >= MATCH_MIN ? best : null;
      return { kind: "activity", said: i.name, activity: found, score: top, confidence: found ? confidenceOf(i.confidence, top) : "low", minutes: Math.round(i.minutes ?? 30), distanceKm: i.distanceKm, effort: i.effort ?? "moderate" };
    }
    let best: Exercise | null = null;
    let top = 0;
    for (const e of strength) {
      const score = nameScore(i.name, { name: englishExerciseName(e.id) });
      if (score > top) { best = e; top = score; }
    }
    const found = top >= MATCH_MIN ? best : null;
    return { kind: "exercise", said: i.name, exercise: found, score: top, confidence: found ? confidenceOf(i.confidence, top) : "low", sets: Math.round(i.sets ?? 3), reps: Math.round(i.reps ?? 10), weightKg: Math.round((i.weightKg ?? 0) * 10) / 10 };
  });
}

/** Minutes a strength set takes with its rest, for a described workout that has no times. */
const MINUTES_PER_SET = 2.5;

/**
 * The strength part of a described workout as one finished workout, the way the logger saves one: every set done,
 * at the reps and weight the member checked. Activities are saved one each through activityEntry. Null when no
 * exercise matched.
 */
export function describedStrengthEntry(items: readonly WorkoutMatch[], at: { id: string; date: string; now: number; week: number }): WorkoutEntry | null {
  const lifts = items.filter((i): i is Extract<WorkoutMatch, { kind: "exercise" }> & { exercise: Exercise } => i.kind === "exercise" && i.exercise !== null);
  if (!lifts.length) return null;
  const sets = lifts.reduce((n, l) => n + Math.max(1, Math.min(10, l.sets)), 0);
  const minutes = Math.max(5, Math.round(sets * MINUTES_PER_SET));
  const exercises: LoggedExercise[] = lifts.map((l) => ({
    exerciseId: l.exercise.id,
    name: englishExerciseName(l.exercise.id),
    isLower: l.exercise.isLower,
    sets: Array.from({ length: Math.max(1, Math.min(10, l.sets)) }, () => ({ weightKg: Math.max(0, l.weightKg), reps: Math.max(1, Math.min(50, l.reps)), rpe: 7, done: true, setType: "working" as const, completedAt: at.now })),
  }));
  return {
    id: at.id,
    date: at.date,
    week: Math.max(1, at.week),
    programmeId: "free",
    dayId: "own-session",
    title: t("coach:describe.workoutTitle"),
    durationMin: minutes,
    volumeKg: Math.round(exercises.reduce((n, e) => n + e.sets.reduce((m, s) => m + s.weightKg * s.reps, 0), 0)),
    prs: [],
    exercises,
    startedAt: at.now - minutes * 60_000,
    finishedAt: at.now,
    plannedSets: sets,
  };
}

/**
 * Whether leaving Describe's results asks first (“Leave without logging these foods?”): only with foods found and
 * none logged yet, as a use has been spent on them. `onTop`: the results are the screen on show. The foods are logged
 * only from the confirm sheet above them, which closes every sheet at once as it saves: the results are not on show
 * then, so logging never asks.
 */
export function describeAsksBeforeLeaving(x: { found: number; onTop: boolean }): boolean {
  return x.found > 0 && x.onTop;
}
