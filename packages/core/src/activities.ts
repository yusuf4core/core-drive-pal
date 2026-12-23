// Log activity: anything done away from the logger, from a swim to a padel match. It is saved as a finished workout,
// so XP (workout_finished, at most 2 a day, inside the daily cap), streaks and the plan count it like any session.
// Its energy is (MET - 1) x kg x hours, net of rest, with METs from the 2024 Adult Compendium of Physical
// Activities (Herrmann et al. 2024), one code per effort. PLAN_ENGINE.md, Log activity. Pure.
import { t } from "./i18n.ts";
import { formatWeight, type WeightUnit } from "./units.ts";
import type { WeekSetting } from "./week-start.ts";
import { EXTRA_DAY_ID as EXTRA, matchOwnSession, OWN_MINUTES, type OwnKind } from "./own-sessions.ts";
import { isImported } from "./activity-sources.ts";
import { PLAN_MATCH_SHARE } from "./gps-run.ts";
import type { Programme, ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import type { CardioSummary } from "./tracking.ts";

export type ActivityEffort = "easy" | "moderate" | "hard";

export const ACTIVITY_EFFORTS: ReadonlyArray<{ id: ActivityEffort; label: string; rpe: number; hint: string }> = [
  { id: "easy", get label() { return t("train:activities.easy"); }, rpe: 4, get hint() { return t("train:activities.couldChatTheWholeWay"); } },
  { id: "moderate", get label() { return t("train:activities.moderate"); }, rpe: 6, get hint() { return t("train:activities.breathingHarderAFewWords"); } },
  { id: "hard", get label() { return t("train:activities.hard"); }, rpe: 8, get hint() { return t("train:activities.hardToTalkAtAll"); } },
];

/** RPE 1 to 10 (Advanced mode) as an effort: up to 4 easy, 5 and 6 moderate, 7 and up hard. */
export function effortFromRpe(rpe: number): ActivityEffort {
  const r = Math.round(Math.min(10, Math.max(1, rpe)));
  return r <= 4 ? "easy" : r <= 6 ? "moderate" : "hard";
}

export type Activity = {
  id: string;
  label: string;
  /** Other words people search for. Generic only, never a brand. */
  words: readonly string[];
  /** The library exercise it logs as, and the own-session kind it can stand in for in a plan. */
  exerciseId: string;
  kind: OwnKind;
  /** METs by effort, from the 2024 Compendium. */
  met: Readonly<Record<ActivityEffort, number>>;
  /** The Compendium code each MET comes from ("none" for Other). */
  codes: Readonly<Record<ActivityEffort, string>>;
  /** Fastest believable average speed in km/h, when a distance can be given. Null: no distance. */
  maxKmh: number | null;
};

// METs and their 2024 Compendium codes, easy / moderate / hard (pacompendium.com, read 13 Dec 2026). Where the
// Compendium has no lower value, two efforts share one. Padel has no entry: tennis doubles stands in.
// Other is a generic guess, not a code.
type Mets = [easy: [number, string], moderate: [number, string], hard: [number, string]];
// The label is in the language files (train:activities.names); the English one here is for the reader.
const a = (id: string, _english: string, words: string[], exerciseId: string, kind: OwnKind, m: Mets, maxKmh: number | null = null): Activity => ({
  id, get label() { return t(`train:activities.names.${id}`); }, words, exerciseId, kind, met: { easy: m[0][0], moderate: m[1][0], hard: m[2][0] }, codes: { easy: m[0][1], moderate: m[1][1], hard: m[2][1] }, maxKmh,
});

export const ACTIVITIES: readonly Activity[] = [
  a("swim", "Swim", ["swimming", "pool", "lengths", "open water"], "sport-swim", "swim", [[5.8, "18240"], [5.8, "18292"], [8, "18290"]], 6),
  a("cycle", "Cycle", ["cycling", "bike", "ride", "road bike", "commute"], "sport-ride", "ride", [[4.3, "01015"], [8, "01030"], [10, "01040"]], 60),
  a("row", "Row", ["rowing", "erg", "rowing machine", "kayak"], "sport-other", "other", [[5, "02071"], [7.5, "02072"], [11, "02073"]], 20),
  a("walk", "Walk", ["walking", "steps", "dog walk"], "sport-walk", "other", [[3, "17170"], [4.8, "17200"], [5.5, "17220"]], 8),
  a("hike", "Hike", ["hiking", "trek", "hill walk", "trail"], "sport-walk", "other", [[6, "17080"], [7, "17010"], [7.8, "17012"]], 8),
  a("yoga", "Yoga", ["stretch", "flow", "mobility"], "sport-class", "class", [[2.3, "02150"], [4, "02160"], [8, "02153"]]),
  a("pilates", "Pilates", ["reformer", "mat", "core class"], "sport-class", "class", [[1.8, "02103"], [2.8, "02105"], [2.8, "02105"]]),
  a("climbing", "Climbing", ["bouldering", "climbing wall", "rock"], "sport-other", "other", [[5.8, "15537"], [7.3, "15535"], [8.8, "15534"]]),
  a("football", "Football", ["soccer", "five-a-side", "match"], "sport-team", "team", [[7, "15610"], [7, "15610"], [9.5, "15605"]]),
  a("rugby", "Rugby", ["touch rugby", "union", "league"], "sport-team", "team", [[6.3, "15562"], [8.3, "15560"], [8.3, "15560"]]),
  a("basketball", "Basketball", ["hoops", "netball"], "sport-team", "team", [[5, "15070"], [7.5, "15055"], [8, "15040"]]),
  a("tennis", "Tennis", ["racket", "racquet", "doubles", "singles"], "sport-other", "other", [[4.5, "15685"], [6.8, "15675"], [8, "15676"]]),
  a("padel", "Padel", ["racket", "racquet", "doubles"], "sport-other", "other", [[4.5, "15685"], [6, "15680"], [6.8, "15675"]]),
  a("squash", "Squash", ["racket", "racquet"], "sport-other", "other", [[7.3, "15652"], [7.3, "15652"], [12, "15650"]]),
  a("boxing", "Boxing", ["pads", "bag", "sparring", "boxing class"], "sport-boxing", "boxing", [[7, "15113"], [7.8, "15120"], [10.8, "15118"]]),
  a("martial-arts", "Martial arts", ["karate", "judo", "taekwondo", "jiu-jitsu", "kickboxing", "grappling"], "sport-boxing", "boxing", [[5.3, "15425"], [7.3, "15457"], [10.3, "15430"]]),
  a("dance", "Dance", ["dancing", "zumba", "dance class"], "sport-class", "class", [[3.8, "03070"], [4.8, "02005"], [8, "02006"]]),
  a("hiit", "HIIT class", ["circuits", "bootcamp", "interval class", "conditioning"], "sport-class", "class", [[5, "02035"], [7, "02210"], [7.5, "02040"]]),
  a("spin", "Spin class", ["indoor cycling", "spinning", "studio bike"], "sport-class", "class", [[6, "01220"], [9, "01270"], [10.8, "01236"]]),
  a("ski", "Ski", ["skiing", "slopes", "cross-country"], "sport-other", "other", [[4.3, "19150"], [6.3, "19160"], [8, "19170"]]),
  a("snowboard", "Snowboard", ["snowboarding", "slopes"], "sport-other", "other", [[4.3, "19150"], [6.3, "19160"], [8, "19170"]]),
  a("surf", "Surf", ["surfing", "bodyboard", "paddle board"], "sport-other", "other", [[3, "18220"], [3, "18220"], [5, "18222"]]),
  a("other", "Other", ["something else", "sport", "activity"], "sport-other", "other", [[3.5, "none"], [5, "none"], [7, "none"]]),
];

export const activityById = (id: string): Activity | null => ACTIVITIES.find((x) => x.id === id) ?? null;

/** The list for a search: label matches first, then other words. Empty search: everything, Other last. */
export function searchActivities(query: string): Activity[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...ACTIVITIES];
  const byLabel = ACTIVITIES.filter((x) => x.label.toLowerCase().includes(q));
  const byWord = ACTIVITIES.filter((x) => !byLabel.includes(x) && x.words.some((w) => w.includes(q)));
  const found = [...byLabel, ...byWord];
  // Always a way to log it.
  return found.length ? found : [activityById("other")!];
}

/** Below this, an activity that stands in for nothing in the plan earns its share of a session: 10 minutes is half. */
export const FULL_ACTIVITY_MINUTES = 20;
/** The most activity energy added to one day's Energy target, however much is logged. */
export const ACTIVITY_DAY_KCAL_CAP = 1000;
/** Weight used for energy when none is saved. */
const DEFAULT_KG = { female: 65, male: 80 } as const;

/** The MET and weight an estimate uses, for the line under it: "5.8 MET at 80 kg". */
export function activityBasis(activityId: string, effort: ActivityEffort, weightKg: number | null, sex: "female" | "male" = "male"): { met: number; code: string; kg: number; savedWeight: boolean } | null {
  const act = activityById(activityId);
  if (!act) return null;
  const saved = !!weightKg && weightKg >= 30 && weightKg <= 250;
  return { met: act.met[effort], code: act.codes[effort], kg: saved ? weightKg! : DEFAULT_KG[sex], savedWeight: saved };
}

/**
 * What the estimate is from, in plain words: "the activity, how hard it was and your saved weight of 80 kg", or of
 * 176 lb in the member's weight unit. The MET figure is ours, a term a member does not need, so it is never shown
 * (activityBasis still carries it).
 */
export function activityBasisLine(b: { met: number; kg: number; savedWeight: boolean }, unit: WeightUnit = "kg"): string {
  const weight = formatWeight(b.kg, unit, 0);
  return b.savedWeight ? t("train:activities.basisYourSavedWeight", { weight }) : t("train:activities.basisATypicalWeight", { weight });
}

/** Net energy of an activity, `(MET - 1) x kg x hours`, rounded to 5 kcal. */
export function activityKcal(activityId: string, effort: ActivityEffort, minutes: number, weightKg: number | null, sex: "female" | "male" = "male"): number {
  const act = activityById(activityId);
  if (!act || !(minutes > 0)) return 0;
  const kg = activityBasis(activityId, effort, weightKg, sex)!.kg;
  const hours = Math.min(OWN_MINUTES[1], minutes) / 60;
  return Math.round(((act.met[effort] - 1) * kg * hours) / 5) * 5;
}

export type ActivityErrors = { minutes?: string; distance?: string };

/** What stops a save. Minutes 5 to 300; a distance only where it makes sense, and never faster than is believable. */
export function checkActivity(input: { activityId: string; minutes: number; distanceKm?: number | null }): ActivityErrors {
  const out: ActivityErrors = {};
  const act = activityById(input.activityId);
  if (!Number.isFinite(input.minutes) || input.minutes < OWN_MINUTES[0]) out.minutes = t("train:activities.atLeastMinutes", { value: OWN_MINUTES[0] });
  else if (input.minutes > OWN_MINUTES[1]) out.minutes = t("train:activities.hoursAtMostLogA", { value: OWN_MINUTES[1] / 60 });
  const km = input.distanceKm;
  if (km !== null && km !== undefined) {
    if (!act?.maxKmh) out.distance = t("train:activities.noDistanceForThisOne");
    else if (!Number.isFinite(km) || km <= 0) out.distance = t("train:activities.enterADistanceInKm");
    else if (!out.minutes && km / (input.minutes / 60) > act.maxKmh) out.distance = t("train:activities.thatIsFasterThanKm", { maxKmh: act.maxKmh });
  }
  return out;
}

/**
 * The plan session an activity stands in for, and how much of it. It counts as the session at 80% of the planned
 * time (as GPS sessions do). Short of that it is an extra session with the share it reached: that share of XP and of
 * Performance, which it never closes. With nothing to stand in for, a session under 20 minutes earns its share.
 */
export function matchActivity(prog: Pick<Programme, "id" | "days"> | null, workouts: Array<Pick<WorkoutEntry, "id" | "programmeId" | "dayId" | "date">>, activityId: string, minutes: number, date: Date, startedAt: string | null | undefined, planned?: ProgrammeDay | null, week?: WeekSetting): { day: ProgrammeDay | null; targetShare: number | null; line: string } {
  const act = activityById(activityId) ?? activityById("other")!;
  const candidate = planned ?? (prog ? matchOwnSession(prog, workouts, act.kind, date, startedAt, week) : null);
  const floor = (x: number) => Math.floor(Math.min(1, Math.max(0, x)) * 1000) / 1000;
  if (candidate && candidate.estMinutes > 0) {
    const share = minutes / candidate.estMinutes;
    if (share >= PLAN_MATCH_SHARE) return { day: candidate, targetShare: null, line: t("train:activities.countsAsInYourPlan", { title: candidate.title }) };
    const need = Math.ceil((candidate.estMinutes * PLAN_MATCH_SHARE) / 5) * 5;
    return { day: null, targetShare: floor(share), line: t("train:activities.minutesOrMoreCountsAs", { need, title: candidate.title, value: Math.round(floor(share) * 100) }) };
  }
  if (minutes < FULL_ACTIVITY_MINUTES) return { day: null, targetShare: floor(minutes / FULL_ACTIVITY_MINUTES), line: t("train:activities.underMinutesCountsAsPart", { FULL_ACTIVITY_MINUTES }) };
  return { day: null, targetShare: null, line: prog ? t("train:activities.anExtraSessionItCounts") : t("train:activities.itCountsTowardsYourTraining") };
}

export type ActivityInput = {
  id: string;
  activityId: string;
  minutes: number;
  effort: ActivityEffort;
  /** Advanced mode: the RPE given, kept on the set. */
  rpe?: number | null;
  distanceKm?: number | null;
  notes?: string | null;
  kcal: number;
  date: string;
  now: number;
  programme: Pick<Programme, "id"> | null;
  day: Pick<ProgrammeDay, "id" | "title"> | null;
  targetShare: number | null;
  week: number;
};

export const ACTIVITY_NOTES_MAX = 280;

/** The activity as a finished workout: one set counted in minutes, with a manual cardio summary carrying its energy. */
export function activityEntry(input: ActivityInput): WorkoutEntry {
  const act = activityById(input.activityId) ?? activityById("other")!;
  const minutes = Math.min(OWN_MINUTES[1], Math.max(OWN_MINUTES[0], Math.round(input.minutes)));
  const km = act.maxKmh && input.distanceKm && input.distanceKm > 0 ? Math.round(input.distanceKm * 100) / 100 : 0;
  const notes = (input.notes ?? "").trim().slice(0, ACTIVITY_NOTES_MAX);
  const rpe = input.rpe && input.rpe >= 1 && input.rpe <= 10 ? Math.round(input.rpe) : ACTIVITY_EFFORTS.find((e) => e.id === input.effort)!.rpe;
  const cardio: CardioSummary = {
    trackingType: "time", distanceKm: km, durationSec: minutes * 60, avgPaceSecKm: km > 0 ? Math.round((minutes * 60) / km) : 0, avgHr: 0, maxHr: 0,
    heartRateZones: [], steps: 0, calories: Math.max(0, Math.round(input.kcal)), splits: [], route: [], source: "Manual", activity: act.id,
  };
  return {
    id: input.id,
    date: input.date,
    week: Math.max(1, input.week),
    programmeId: input.programme?.id ?? "free",
    dayId: input.day?.id ?? "own-session",
    title: input.day?.title ?? act.label,
    durationMin: minutes,
    volumeKg: 0,
    prs: [],
    exercises: [{ exerciseId: act.exerciseId, name: act.label, isLower: false, ...(notes ? { note: notes } : {}), sets: [{ weightKg: 0, reps: minutes, rpe, done: true, setType: "working", completedAt: input.now }] }],
    startedAt: input.now - minutes * 60_000,
    finishedAt: input.now,
    plannedSets: 1,
    cardio,
    ...(input.targetShare !== null ? { targetShare: input.targetShare } : {}),
  };
}

/** Whether a finished workout came from Log activity: a manual cardio summary for a known activity. */
export const isLoggedActivity = (w: Pick<WorkoutEntry, "cardio">): boolean => w.cardio?.source === "Manual" && !!w.cardio.activity && activityById(w.cardio.activity) !== null;

/**
 * A session logged in 4Core: Log activity, or a run, walk or ride recorded with 4Core's GPS. Its estimate always goes
 * on the day's Energy target when it is extra to the plan. Sessions from connected apps and watches are not: only the
 * Nutrition switch adds those (importedKcalAdded in goals.ts).
 */
export const isLoggedInApp = (w: Pick<WorkoutEntry, "cardio">): boolean => isLoggedActivity(w) || w.cardio?.source === "GPS";

/** extraActivityKcal for a day's finished workouts on the phone, as game-sync reads them. */
export const dayActivityKcal = (day: ReadonlyArray<Pick<WorkoutEntry, "cardio" | "dayId">>, goal?: string | null): number =>
  extraActivityKcal(day.map((w) => ({ dayId: w.dayId, activityKcal: isLoggedInApp(w) ? (w.cardio?.calories ?? 0) : 0 })), goal);

/**
 * Calories from a day's extra sessions that came from connected apps and watches (Strava, Apple Health, Health
 * Connect). Only added when the member turns it on, and never under 18 (importedKcalAdded). A session that counts as
 * the plan's session adds nothing: the training-day target already holds it.
 */
export const dayImportedKcal = (day: ReadonlyArray<Pick<WorkoutEntry, "cardio" | "dayId">>): number =>
  day.filter((w) => w.dayId === EXTRA && !!w.cardio && isImported(w.cardio.source)).reduce((n, w) => n + Math.max(0, w.cardio?.calories ?? 0), 0);

/** Share of an extra session's estimate added back: half for Lose fat, so the deficit holds; all of it otherwise. */
export const LOSE_FAT_ADD_BACK = 0.5;
export const activityAddBack = (goal: string | null | undefined): number => (goal === "lose" ? LOSE_FAT_ADD_BACK : 1);

/**
 * Energy added to a day's Energy target by sessions logged in 4Core: only extra ones (a session that counts as the
 * planned one is already in the training-day target), half for Lose fat, at most ACTIVITY_DAY_KCAL_CAP. Always on,
 * at any age. Scoring version 4 on. Calories from connected apps and watches are separate (importedKcalAdded in
 * goals.ts). Daily active calories and steps from a watch are never added.
 */
export function extraActivityKcal(day: ReadonlyArray<{ dayId?: string | null | undefined; activityKcal?: number | null | undefined }>, goal?: string | null): number {
  const sum = day.filter((w) => w.dayId === EXTRA).reduce((n, w) => n + Math.max(0, w.activityKcal ?? 0), 0);
  return Math.min(ACTIVITY_DAY_KCAL_CAP, Math.round(sum * activityAddBack(goal)));
}
