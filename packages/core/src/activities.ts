// Log activity: anything done away from the logger, from a swim to a padel match. It is saved as a finished workout,
// so XP (workout_finished, at most 2 a day, inside the daily cap), streaks and the plan count it like any session.
// Its energy is (MET - 1) x kg x hours, net of rest, with METs from the 2024 Adult Compendium of Physical
// Activities (Herrmann et al. 2024), rounded and grouped by effort. PLAN_ENGINE.md, Log activity. Pure.
import { matchOwnSession, OWN_MINUTES, type OwnKind } from "./own-sessions.ts";
import { PLAN_MATCH_SHARE } from "./gps-run.ts";
import type { Programme, ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import type { CardioSummary } from "./tracking.ts";

export type ActivityEffort = "easy" | "moderate" | "hard";

export const ACTIVITY_EFFORTS: ReadonlyArray<{ id: ActivityEffort; label: string; rpe: number; hint: string }> = [
  { id: "easy", label: "Easy", rpe: 4, hint: "Could chat the whole way" },
  { id: "moderate", label: "Moderate", rpe: 6, hint: "Breathing harder, a few words at a time" },
  { id: "hard", label: "Hard", rpe: 8, hint: "Hard to talk at all" },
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
  /** METs by effort, rounded from the 2024 Compendium. */
  met: Readonly<Record<ActivityEffort, number>>;
  /** Fastest believable average speed in km/h, when a distance can be given. Null: no distance. */
  maxKmh: number | null;
};

const a = (id: string, label: string, words: string[], exerciseId: string, kind: OwnKind, met: [number, number, number], maxKmh: number | null = null): Activity => ({
  id, label, words, exerciseId, kind, met: { easy: met[0], moderate: met[1], hard: met[2] }, maxKmh,
});

export const ACTIVITIES: readonly Activity[] = [
  a("swim", "Swim", ["swimming", "pool", "lengths", "open water"], "sport-swim", "swim", [6, 8.3, 10], 6),
  a("cycle", "Cycle", ["cycling", "bike", "ride", "road bike", "commute"], "sport-ride", "ride", [4, 6.8, 10], 60),
  a("row", "Row", ["rowing", "erg", "rowing machine", "kayak"], "sport-other", "other", [4.8, 7, 8.5], 20),
  a("walk", "Walk", ["walking", "steps", "dog walk"], "sport-walk", "other", [3, 3.8, 5], 8),
  a("hike", "Hike", ["hiking", "trek", "hill walk", "trail"], "sport-walk", "other", [5.3, 6, 7.8], 8),
  a("yoga", "Yoga", ["stretch", "flow", "mobility"], "sport-class", "class", [2.5, 3, 4]),
  a("pilates", "Pilates", ["reformer", "mat", "core class"], "sport-class", "class", [2.8, 3, 3.8]),
  a("climbing", "Climbing", ["bouldering", "climbing wall", "rock"], "sport-other", "other", [5, 5.8, 8]),
  a("football", "Football", ["soccer", "five-a-side", "match"], "sport-team", "team", [5, 7, 10]),
  a("rugby", "Rugby", ["touch rugby", "union", "league"], "sport-team", "team", [6.3, 8.3, 10]),
  a("basketball", "Basketball", ["hoops", "netball"], "sport-team", "team", [4.5, 6.5, 8]),
  a("tennis", "Tennis", ["racket", "racquet", "doubles", "singles"], "sport-other", "other", [5, 7.3, 8]),
  a("padel", "Padel", ["racket", "racquet", "doubles"], "sport-other", "other", [4.5, 6, 7.3]),
  a("squash", "Squash", ["racket", "racquet"], "sport-other", "other", [5.8, 7.3, 10]),
  a("boxing", "Boxing", ["pads", "bag", "sparring", "boxing class"], "sport-boxing", "boxing", [5.5, 7.8, 9]),
  a("martial-arts", "Martial arts", ["karate", "judo", "taekwondo", "jiu-jitsu", "kickboxing", "grappling"], "sport-boxing", "boxing", [5.3, 7.5, 10.3]),
  a("dance", "Dance", ["dancing", "zumba", "dance class"], "sport-class", "class", [4, 5.5, 7.8]),
  a("hiit", "HIIT class", ["circuits", "bootcamp", "interval class", "conditioning"], "sport-class", "class", [5, 8, 10]),
  a("spin", "Spin class", ["indoor cycling", "spinning", "studio bike"], "sport-class", "class", [5.5, 8.5, 10]),
  a("ski", "Ski", ["skiing", "slopes", "cross-country"], "sport-other", "other", [4.3, 5.3, 8]),
  a("snowboard", "Snowboard", ["snowboarding", "slopes"], "sport-other", "other", [4.3, 5.3, 8]),
  a("surf", "Surf", ["surfing", "bodyboard", "paddle board"], "sport-other", "other", [3, 4, 5]),
  a("other", "Other", ["something else", "sport", "activity"], "sport-other", "other", [3.5, 5, 7]),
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

/** Net energy of an activity, `(MET - 1) x kg x hours`, rounded to 5 kcal. */
export function activityKcal(activityId: string, effort: ActivityEffort, minutes: number, weightKg: number | null, sex: "female" | "male" = "male"): number {
  const act = activityById(activityId);
  if (!act || !(minutes > 0)) return 0;
  const kg = weightKg && weightKg >= 30 && weightKg <= 250 ? weightKg : DEFAULT_KG[sex];
  const hours = Math.min(OWN_MINUTES[1], minutes) / 60;
  return Math.round(((act.met[effort] - 1) * kg * hours) / 5) * 5;
}

export type ActivityErrors = { minutes?: string; distance?: string };

/** What stops a save. Minutes 5 to 300; a distance only where it makes sense, and never faster than is believable. */
export function checkActivity(input: { activityId: string; minutes: number; distanceKm?: number | null }): ActivityErrors {
  const out: ActivityErrors = {};
  const act = activityById(input.activityId);
  if (!Number.isFinite(input.minutes) || input.minutes < OWN_MINUTES[0]) out.minutes = `At least ${OWN_MINUTES[0]} minutes.`;
  else if (input.minutes > OWN_MINUTES[1]) out.minutes = `${OWN_MINUTES[1] / 60} hours at most. Log a longer day as two.`;
  const km = input.distanceKm;
  if (km !== null && km !== undefined) {
    if (!act?.maxKmh) out.distance = "No distance for this one.";
    else if (!Number.isFinite(km) || km <= 0) out.distance = "Enter a distance in km, or leave it empty.";
    else if (!out.minutes && km / (input.minutes / 60) > act.maxKmh) out.distance = `That is faster than ${act.maxKmh} km/h. Check the distance and time.`;
  }
  return out;
}

/**
 * The plan session an activity stands in for, and how much of it. It counts as the session at 80% of the planned
 * time (as GPS sessions do). Short of that it is an extra session with the share it reached: that share of XP and of
 * Performance, which it never closes. With nothing to stand in for, a session under 20 minutes earns its share.
 */
export function matchActivity(prog: Pick<Programme, "id" | "days"> | null, workouts: Array<Pick<WorkoutEntry, "id" | "programmeId" | "dayId" | "date">>, activityId: string, minutes: number, date: Date, startedAt: string | null | undefined, planned?: ProgrammeDay | null): { day: ProgrammeDay | null; targetShare: number | null; line: string } {
  const act = activityById(activityId) ?? activityById("other")!;
  const candidate = planned ?? (prog ? matchOwnSession(prog, workouts, act.kind, date, startedAt) : null);
  const floor = (x: number) => Math.floor(Math.min(1, Math.max(0, x)) * 1000) / 1000;
  if (candidate && candidate.estMinutes > 0) {
    const share = minutes / candidate.estMinutes;
    if (share >= PLAN_MATCH_SHARE) return { day: candidate, targetShare: null, line: `Counts as ${candidate.title} in your plan.` };
    const need = Math.ceil((candidate.estMinutes * PLAN_MATCH_SHARE) / 5) * 5;
    return { day: null, targetShare: floor(share), line: `${need} minutes or more counts as ${candidate.title}. This counts as ${Math.round(floor(share) * 100)}% of it.` };
  }
  if (minutes < FULL_ACTIVITY_MINUTES) return { day: null, targetShare: floor(minutes / FULL_ACTIVITY_MINUTES), line: `Under ${FULL_ACTIVITY_MINUTES} minutes counts as part of a session.` };
  return { day: null, targetShare: null, line: prog ? "An extra session. It counts towards your week." : "It counts towards your training." };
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

/** extraActivityKcal for a day's finished workouts on the phone, as game-sync reads them. */
export const dayActivityKcal = (day: ReadonlyArray<Pick<WorkoutEntry, "cardio" | "dayId">>): number =>
  extraActivityKcal(day.map((w) => ({ dayId: w.dayId, activityKcal: isLoggedActivity(w) ? (w.cardio?.calories ?? 0) : 0 })));

/**
 * Energy added to a day's Energy target by its logged activities: only extra ones (an activity that counts as the
 * planned session is already in the training-day target), at most ACTIVITY_DAY_KCAL_CAP. Scoring version 4 on.
 */
export function extraActivityKcal(day: ReadonlyArray<{ dayId?: string | null | undefined; activityKcal?: number | null | undefined }>): number {
  const sum = day.filter((w) => w.dayId === "own-session").reduce((n, w) => n + Math.max(0, w.activityKcal ?? 0), 0);
  return Math.min(ACTIVITY_DAY_KCAL_CAP, Math.round(sum));
}
