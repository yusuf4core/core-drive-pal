// The plan engine: onboarding answers in, a training week and daily targets out. Pure. The rules and their sources are
// in docs/PLAN_ENGINE.md; this file is that document as code.
import { LANGUAGES, t as tx, translate } from "./i18n.ts";
import { sessionLengthNote } from "./session-length.ts";
import { YOUTH_SESSION_MINUTES } from "./session-minutes.ts";
import { EXERCISES, exerciseById } from "./exercises.ts";
import { addDays, layOutWeeks, mondayOf, type Phase, type PlanWeek, type WeekRecord } from "./goal-phases.ts";
import { goalWeek, KIT, type EventGoal, type Kit } from "./goal-plans.ts";
import type { BodyResponse } from "./body-response.ts";
import { dayTargets as nutritionTargets, STRENGTH_MET, type PlanGoal, type SessionPart } from "./plan-nutrition.ts";
export * from "./plan-nutrition.ts";
import type { ActivityLevel, DailyTargets, GoalType, Sex } from "./goals.ts";
import type { ExerciseTemplate, Programme, ProgrammeDay } from "./programmes.ts";
import type { StandardLift } from "./strength-standards.ts";
import {
  estimateSessionMinutes,
  muscleForZone,
  exerciseTier,
  generateTrainingPlan,
  allowedPlanExercise,
  planTemplate,
  setShares,
  PRIMARY_GROUPS,
  weightedSets,
  type PlanPreferences,
  type Split,
  type PlanMuscle,
} from "./training-plan.ts";

// ---------------------------------------------------------------- Inputs

export type EngineGoal = PlanGoal | "event";
export const GOAL_LABELS: Record<PlanGoal, string> = { get build() { return tx("plan:planEngine.buildMuscle"); }, get perform() { return tx("plan:planEngine.getFitterForSport"); }, get maintain() { return tx("plan:planEngine.moreEnergy"); }, get lean() { return tx("plan:planEngine.recoverBetter"); }, get lose() { return tx("plan:planEngine.loseFat"); } };
/** Goals offered at an age: Lose fat is not offered under 18. */
export function goalsForAge(age: number): EngineGoal[] {
  return age < 18 ? ["build", "perform", "maintain", "lean", "event"] : ["build", "perform", "maintain", "lean", "lose", "event"];
}
/** The gym plan's goal type for a plan goal: Lose fat lifts like More energy, with its own volume band. */
const gymGoal = (g: PlanGoal): GoalType => (g === "lose" ? "maintain" : g);
export type Experience = PlanPreferences["experience"];
export type Equipment = PlanPreferences["equipment"];
export type TimeSlot = "morning" | "after-work" | "evening";

export const SESSION_LENGTHS = [30, 45, 60, 75, 90] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];

export const INJURIES = ["shoulder", "elbow-wrist", "lower-back", "hip", "knee", "ankle-foot"] as const;
export type Injury = (typeof INJURIES)[number];
export const INJURY_LABELS: Record<Injury, string> = {
  get shoulder() { return tx("plan:planEngine.shoulder"); },
  get "elbow-wrist"() { return tx("plan:planEngine.elbowOrWrist"); },
  get "lower-back"() { return tx("plan:planEngine.lowerBack"); },
  get hip() { return tx("plan:planEngine.hip"); },
  get knee() { return tx("plan:planEngine.knee"); },
  get "ankle-foot"() { return tx("plan:planEngine.ankleOrFoot"); },
};

export const CARDIO_CHOICES = ["run", "cycle", "row", "swim", "walk", "mixed"] as const;
export type CardioChoice = (typeof CARDIO_CHOICES)[number];
export const CARDIO_LABELS: Record<CardioChoice, string> = { get run() { return tx("plan:planEngine.run"); }, get cycle() { return tx("plan:planEngine.cycle"); }, get row() { return tx("plan:planEngine.row"); }, get swim() { return tx("plan:planEngine.swim"); }, get walk() { return tx("plan:planEngine.walk"); }, get mixed() { return tx("plan:planEngine.aMix"); } };

export const RUNNING_LEVELS = ["none", "under-10", "10-25", "25-40", "40-plus"] as const;
export type RunningLevel = (typeof RUNNING_LEVELS)[number];
export const RUNNING_LEVEL_LABELS: Record<RunningLevel, string> = {
  get none() { return tx("plan:planEngine.iDonTRunYet"); },
  get "under-10"() { return tx("plan:planEngine.upTo10KmA"); },
  get "10-25"() { return tx("plan:planEngine.n10To25KmA"); },
  get "25-40"() { return tx("plan:planEngine.n25To40KmA"); },
  get "40-plus"() { return tx("plan:planEngine.over40KmAWeek"); },
};

export const RIDE_LEVELS = ["under-1", "1-2", "over-2"] as const;
export type RideLevel = (typeof RIDE_LEVELS)[number];
export const SWIM_LEVELS = ["under-400", "400-1500", "over-1500"] as const;
export type SwimLevel = (typeof SWIM_LEVELS)[number];
export const HIKE_LEVELS = ["under-3", "3-6", "full-day"] as const;
export type HikeLevel = (typeof HIKE_LEVELS)[number];
export const EVENT_SIZES = ["short", "mid", "long"] as const;
export type EventSize = (typeof EVENT_SIZES)[number];

/** Where the member is now, for an event. Every field is optional: “Not sure” is no answer. */
export type EventLevel = {
  /** A recent race: distance in km and time in seconds. */
  raceTime?: { km: number; seconds: number } | null;
  ride?: RideLevel | null;
  swim?: SwimLevel | null;
  hike?: HikeLevel | null;
  /** Sportive and open-water distance band. */
  size?: EventSize | null;
  /** A trek with several days at altitude. */
  multiDay?: boolean;
};

export const EVENT_IDS = [
  "5k", "10k", "half-marathon", "marathon", "ultra",
  "tri-sprint", "tri-olympic", "tri-70-3", "tri-full", "duathlon",
  "hybrid-race", "functional-fitness", "sportive", "open-water-swim", "obstacle-race",
  "combat", "powerlifting", "team-season", "hiking-trek",
] as const;
export type EventId = (typeof EVENT_IDS)[number];
export type EventFamily = "run" | "tri" | "duathlon" | "goal-plan" | "ride" | "swim" | "obstacle" | "powerlifting" | "team" | "hike";

export type EventInfo = {
  id: EventId;
  name: string;
  family: EventFamily;
  /** Longest long session in minutes (run, ride or hike), before taper. */
  longCap: number;
  /** Which level questions the event asks. */
  asks: ReadonlyArray<"running" | "race-time" | "ride" | "swim" | "hike" | "size" | "lifts">;
  /** Protein in g per kg. */
  protein: number;
  /** For the three events the Goal plans engine already builds. */
  goalPlan?: EventGoal;
};

const RUN_ASKS = ["running", "race-time"] as const;
export const EVENTS: Record<EventId, EventInfo> = {
  "5k": { id: "5k", name: "5K", family: "run", longCap: 60, asks: RUN_ASKS, protein: 1.6 },
  "10k": { id: "10k", name: "10K", family: "run", longCap: 75, asks: RUN_ASKS, protein: 1.6 },
  "half-marathon": { id: "half-marathon", get name() { return tx("plan:planEngine.halfMarathon"); }, family: "run", longCap: 120, asks: RUN_ASKS, protein: 1.6 },
  marathon: { id: "marathon", get name() { return tx("plan:planEngine.marathon"); }, family: "run", longCap: 195, asks: RUN_ASKS, protein: 1.6 },
  ultra: { id: "ultra", get name() { return tx("plan:planEngine.ultra"); }, family: "run", longCap: 240, asks: RUN_ASKS, protein: 1.6 },
  "tri-sprint": { id: "tri-sprint", get name() { return tx("plan:planEngine.triathlonSprint"); }, family: "tri", longCap: 60, asks: ["running", "race-time", "swim", "ride"], protein: 1.6 },
  "tri-olympic": { id: "tri-olympic", get name() { return tx("plan:planEngine.triathlonOlympic"); }, family: "tri", longCap: 90, asks: ["running", "race-time", "swim", "ride"], protein: 1.6 },
  "tri-70-3": { id: "tri-70-3", get name() { return tx("plan:planEngine.triathlon703"); }, family: "tri", longCap: 180, asks: ["running", "race-time", "swim", "ride"], protein: 1.6 },
  "tri-full": { id: "tri-full", get name() { return tx("plan:planEngine.triathlonFullDistance"); }, family: "tri", longCap: 300, asks: ["running", "race-time", "swim", "ride"], protein: 1.6 },
  duathlon: { id: "duathlon", get name() { return tx("plan:planEngine.duathlon"); }, family: "duathlon", longCap: 90, asks: ["running", "race-time", "ride"], protein: 1.6 },
  "hybrid-race": { id: "hybrid-race", get name() { return tx("plan:planEngine.hybridFitnessRace"); }, family: "goal-plan", longCap: 60, asks: ["running"], protein: 1.8, goalPlan: "hybrid-race" },
  "functional-fitness": { id: "functional-fitness", get name() { return tx("plan:planEngine.functionalFitnessCompetition"); }, family: "goal-plan", longCap: 60, asks: ["running"], protein: 1.8, goalPlan: "functional-fitness" },
  sportive: { id: "sportive", get name() { return tx("plan:planEngine.cyclingSportive"); }, family: "ride", longCap: 300, asks: ["ride", "size"], protein: 1.6 },
  "open-water-swim": { id: "open-water-swim", get name() { return tx("plan:planEngine.openWaterSwim"); }, family: "swim", longCap: 90, asks: ["swim", "size"], protein: 1.6 },
  "obstacle-race": { id: "obstacle-race", get name() { return tx("plan:planEngine.obstacleRace"); }, family: "obstacle", longCap: 90, asks: ["running"], protein: 1.8 },
  combat: { id: "combat", get name() { return tx("plan:planEngine.boxingOrCombatSportBout"); }, family: "goal-plan", longCap: 45, asks: ["running"], protein: 1.8, goalPlan: "boxing-camp" },
  powerlifting: { id: "powerlifting", get name() { return tx("plan:planEngine.powerliftingMeet"); }, family: "powerlifting", longCap: 0, asks: ["lifts"], protein: 2.0 },
  "team-season": { id: "team-season", get name() { return tx("plan:planEngine.teamSportSeason"); }, family: "team", longCap: 60, asks: ["running"], protein: 1.8 },
  "hiking-trek": { id: "hiking-trek", get name() { return tx("plan:planEngine.hikingTrek"); }, family: "hike", longCap: 360, asks: ["hike"], protein: 1.6 },
};

export type PlanEvent = { id: EventId; date: string; level: EventLevel };

/** A known best lift: weight and reps on the lift or one of its alternatives (Part 3). */
export type BestLift = { kg: number; reps: number; exerciseId?: string };

export type PlanAnswers = {
  goal: EngineGoal;
  event: PlanEvent | null;
  experience: Experience;
  days: number;
  sessionMinutes: SessionLength;
  /** False when the length was set from the goal, not picked: the plan then never says "not the 60 you chose". */
  sessionMinutesChosen?: boolean;
  timeSlot: TimeSlot;
  equipment: Equipment;
  sex: Sex;
  age: number;
  heightCm: number | null;
  weightKg: number | null;
  activity: ActivityLevel;
  bodyResponse: BodyResponse | null;
  bestLifts: Partial<Record<StandardLift, BestLift>>;
  runningLevel: RunningLevel;
  injuries: Injury[];
  cardio: CardioChoice;
};

export function defaultPlanAnswers(): PlanAnswers {
  return {
    goal: "build",
    event: null,
    experience: "beginner",
    days: 3,
    sessionMinutes: 60,
    timeSlot: "evening",
    equipment: "gym",
    sex: "male",
    age: 30,
    heightCm: null,
    weightKg: null,
    activity: "light",
    bodyResponse: null,
    bestLifts: {},
    runningLevel: "under-10",
    injuries: [],
    cardio: "run",
  };
}

// ---------------------------------------------------------------- Rules as numbers

/** Weekly hard sets per main muscle: goal by experience (PLAN_ENGINE.md section 2). */
export const VOLUME_BANDS: Record<PlanGoal, Record<Experience, readonly [number, number]>> = {
  build: { beginner: [8, 10], intermediate: [10, 14], advanced: [12, 18] },
  perform: { beginner: [6, 8], intermediate: [6, 10], advanced: [8, 12] },
  maintain: { beginner: [6, 8], intermediate: [6, 10], advanced: [8, 10] },
  lean: { beginner: [4, 6], intermediate: [4, 8], advanced: [6, 8] },
  lose: { beginner: [8, 10], intermediate: [8, 12], advanced: [10, 12] },
};
/** Weekly sets per main muscle for a goal and experience (not endurance event phases or deloads), capped under 18. */
export function strengthBand(goal: PlanGoal | "event", experience: Experience, age: number): [number, number] {
  const g: PlanGoal = goal === "event" ? "perform" : goal === "lose" && age < 18 ? "maintain" : goal;
  const band = VOLUME_BANDS[g]?.[experience] ?? VOLUME_BANDS[g]?.beginner ?? VOLUME_BANDS.build.beginner;
  return age > 0 && age < 18 ? [Math.min(band[0], YOUTH_MAX_SETS), Math.min(band[1], YOUTH_MAX_SETS)] : [band[0], band[1]];
}

/** Endurance events: weekly sets per main muscle by phase. */
export const ENDURANCE_SETS: Record<Phase, number> = { base: 6, build: 4, peak: 3, taper: 2 };
export const YOUTH_MAX_SETS = 12;
/** The under-18 limit on a session’s length (YOUTH_SESSION_MINUTES in session-minutes.ts, the one constant). */
export const YOUTH_MAX_MINUTES = YOUTH_SESSION_MINUTES;
/** Under 18, the least time kept for lifting on a day shared with cardio: the same floor as the room for lifting. */
const YOUTH_LIFT_FLOOR = 15;
/** Under 18: the hardest a lifting set is planned, RPE 8 (2 reps in reserve). No sets to failure. */
export const YOUTH_MAX_RPE = 8;
/** Under 18: the fewest reps a set is planned with. No heavy singles or doubles, so no max lifts. */
export const YOUTH_MIN_PLAN_REPS = 3;



const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
/** Which weekdays (0 is Monday) hold sessions, by sessions a week. The last is Saturday, for the long session. */
export const WEEKDAY_PATTERN: Record<number, readonly number[]> = { 1: [5], 2: [0, 3], 3: [0, 2, 5], 4: [0, 1, 3, 5], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };

const SLOT_TIME: Record<TimeSlot, string> = { morning: "07:30", "after-work": "17:00", evening: "18:30" };

// ---------------------------------------------------------------- Sessions

export type Effort = "easy" | "moderate" | "hard";
export const EFFORT_RPE: Record<Effort, number> = { easy: 4, moderate: 6, hard: 8 };
export const EFFORT_WORDS: Record<Effort, string> = { get easy() { return tx("plan:planEngine.easyYouCanTalk"); }, get moderate() { return tx("plan:planEngine.steadyShortSentences"); }, get hard() { return tx("plan:planEngine.hardAFewWordsAt"); } };

type StrengthKind = "full" | "upper" | "lower" | "push" | "pull" | "legs";
const STRENGTH_TITLES: Record<StrengthKind, string> = { get full() { return tx("plan:planEngine.fullBody"); }, get upper() { return tx("plan:planEngine.strengthTitles.upper"); }, get lower() { return tx("plan:planEngine.strengthTitles.lower"); }, get push() { return tx("plan:planEngine.strengthTitles.push"); }, get pull() { return tx("plan:planEngine.strengthTitles.pull"); }, get legs() { return tx("plan:planEngine.strengthTitles.legs"); } };

export type CardioKind =
  | "easy-run" | "intervals" | "tempo-run" | "long-run" | "hill-run" | "mp-run" | "b2b-long" | "strides"
  | "easy-ride" | "tempo-ride" | "hill-repeats" | "long-ride"
  | "swim-technique" | "swim-endurance" | "swim-intervals" | "open-water"
  | "brick" | "conditioning" | "easy-cardio" | "mobility" | "hike" | "pack-hike" | "stairs" | "speed-agility" | "team-training" | "grip-carry";

export const CARDIO_TITLES: Record<CardioKind, string> = {
  get "easy-run"() { return tx("plan:planEngine.easyRun"); }, get intervals() { return tx("plan:planEngine.intervals"); }, get "tempo-run"() { return tx("plan:planEngine.tempoRun"); }, get "long-run"() { return tx("plan:planEngine.longRun"); }, get "hill-run"() { return tx("plan:planEngine.hillRun"); },
  get "mp-run"() { return tx("plan:planEngine.marathonPaceRun"); }, get "b2b-long"() { return tx("plan:planEngine.backToBackLongRun"); }, get strides() { return tx("plan:planEngine.easyRunWithStrides"); },
  get "easy-ride"() { return tx("plan:planEngine.easyRide"); }, get "tempo-ride"() { return tx("plan:planEngine.tempoRide"); }, get "hill-repeats"() { return tx("plan:planEngine.hillRepeats"); }, get "long-ride"() { return tx("plan:planEngine.longRide"); },
  get "swim-technique"() { return tx("plan:planEngine.swimTechnique"); }, get "swim-endurance"() { return tx("plan:planEngine.swimEndurance"); }, get "swim-intervals"() { return tx("plan:planEngine.swimIntervals"); }, get "open-water"() { return tx("plan:planEngine.openWaterPractice"); },
  get brick() { return tx("plan:planEngine.brick"); }, get conditioning() { return tx("plan:planEngine.conditioning"); }, get "easy-cardio"() { return tx("plan:planEngine.easyCardio"); }, get mobility() { return tx("plan:planEngine.mobility"); }, get hike() { return tx("plan:planEngine.hike"); }, get "pack-hike"() { return tx("plan:planEngine.hikeWithAPack"); },
  get stairs() { return tx("plan:planEngine.stairsOrInclineWalk"); }, get "speed-agility"() { return tx("plan:planEngine.speedAndAgility"); }, get "team-training"() { return tx("plan:planEngine.teamTraining"); }, get "grip-carry"() { return tx("plan:planEngine.gripAndCarry"); },
};

/** Compendium of Physical Activities (2024) METs, by session. */
export const CARDIO_MET: Record<CardioKind, number> = {
  "easy-run": 8, intervals: 10, "tempo-run": 9.5, "long-run": 8.5, "hill-run": 9, "mp-run": 9.5, "b2b-long": 8.5, strides: 8.3,
  "easy-ride": 6.8, "tempo-ride": 8.5, "hill-repeats": 9.5, "long-ride": 7.5,
  "swim-technique": 6, "swim-endurance": 7.5, "swim-intervals": 9, "open-water": 7.5,
  brick: 9, conditioning: 8, "easy-cardio": 5, mobility: 2.5, hike: 6, "pack-hike": 7, stairs: 6.5, "speed-agility": 8, "team-training": 7, "grip-carry": 6,
};
const MODALITY_MET: Record<Exclude<CardioChoice, "mixed">, number> = { run: 8, cycle: 6.8, row: 7, swim: 6, walk: 4 };

/** How a session is recorded: the GPS recorder for runs, rides, walks and hikes, a timer for the rest, the logger for lifting. */
export type Opens = "gps-run" | "gps-ride" | "gps-walk" | "timer" | "logger";



export type EngineDay = {
  weekday: number;
  dayLabel: (typeof WEEKDAYS)[number];
  time: string;
  /** Null on a rest day. */
  session: ProgrammeDay | null;
  parts: SessionPart[];
  effort: Effort | null;
  /** “35 min easy, about 6 km”. Null for lifting and rest. */
  target: string | null;
  opens: Opens | null;
  targets: DailyTargets;
};

export type EnginePlan = {
  programme: Programme;
  /** The session length the plan was built for: the answer, capped at 60 minutes under 18. */
  sessionMinutes: SessionLength;
  week: EngineDay[];
  /** Typical training-day and rest-day targets. */
  targets: { training: DailyTargets; rest: DailyTargets };
  steps: number | null;
  phase: Phase | null;
  /** Event plans: weeks of each phase, and weeks to go including this one. */
  schedule: { phases: Record<Phase, number>; weeksToGo: number } | null;
  weekNumber: number;
  deload: boolean;
  /** Weekly hard sets per main muscle aimed at, and what the plan gives. */
  volume: { band: readonly [number, number]; sets: Record<string, number> };
  /** Starting weights from best lifts, by exercise id. */
  startLoads: Record<string, number>;
  /** Said when sessions come out well under the chosen length, with why (session-length.ts). */
  lengthNote: string | null;
  notes: string[];
};

// ---------------------------------------------------------------- Strength

/** Engine injuries in the gym plan's terms, plus exercise checks the gym plan does not have. */
function planInjuries(injuries: readonly Injury[]): PlanPreferences["injuries"] {
  return injuries.filter((i): i is "shoulder" | "knee" | "lower-back" => i === "shoulder" || i === "knee" || i === "lower-back");
}
const INJURY_BLOCKS: Partial<Record<Injury, RegExp>> = {
  // Straight bars load the wrist and elbow: dumbbells and neutral grips instead.
  "elbow-wrist": /skull|close-grip|dip|diamond|bb-bicep|ez-bar|preacher|plyo|^bench-press$|^ohp$|^barbell-row$|^incline-bb-press$/,
  hip: /lunge|split-squat|hip-thrust|curtsy|pistol|sumo|kickback|abduction/,
  "ankle-foot": /jump|^calf-raise$|single-leg-db-calf|box|skip|lunge/,
};
function blockedByInjury(id: string, injuries: readonly Injury[]): boolean {
  return injuries.some((i) => INJURY_BLOCKS[i]?.test(id) ?? false);
}
/** Same-muscle swaps for an exercise an injury rules out. */
function swapFor(t: ExerciseTemplate, injuries: readonly Injury[], equipment: Equipment, used: ReadonlySet<string>): ExerciseTemplate | null {
  const ex = exerciseById(t.id);
  if (!ex) return null;
  const allowed = (id: string) => !blockedByInjury(id, injuries) && !used.has(id);
  const kit = (e: (typeof EXERCISES)[number]) => equipment === "gym" || (equipment === "dumbbells" ? ["dumbbell", "bodyweight"].includes(e.equipment) : e.equipment === "bodyweight");
  const alt = EXERCISES.find((e) => e.type === "strength" && !e.event && e.primaryMuscles[0] === ex.primaryMuscles[0] && kit(e) && e.difficulty !== "advanced" && allowed(e.id));
  return alt ? { ...t, id: alt.id, name: alt.name } : null;
}

function strengthPlan(split: Split, days: number, a: PlanAnswers, goal: PlanGoal): ProgrammeDay[] {
  const preferences: PlanPreferences = {
    split,
    experience: a.experience,
    equipment: a.equipment,
    minutes: Math.max(45, Math.min(75, a.sessionMinutes)),
    injuries: planInjuries(a.injuries),
  };
  return generateTrainingPlan({ days, goal: gymGoal(goal), age: a.age, preferences }).days;
}

/** Strength days for the kinds asked for, in order, from the gym plan's exercise picker. */
function strengthDays(kinds: readonly StrengthKind[], a: PlanAnswers, goal: PlanGoal): ProgrammeDay[] {
  const n = (k: StrengthKind) => kinds.filter((x) => x === k).length;
  const fulls = n("full") ? strengthPlan("full-body", Math.max(2, Math.min(6, n("full"))), a, goal) : [];
  const ul = n("upper") || n("lower") ? strengthPlan("upper-lower", 4, a, goal) : [];
  const pplCount = n("push") + n("pull") + n("legs");
  const ppl = pplCount ? strengthPlan(pplCount > 3 ? "ppl2" : "ppl", pplCount > 3 ? 6 : 3, a, goal) : [];
  const seen: Record<StrengthKind, number> = { full: 0, upper: 0, lower: 0, push: 0, pull: 0, legs: 0 };
  return kinds.map((k) => {
    const i = seen[k]++;
    const source =
      k === "full" ? fulls[i % Math.max(1, fulls.length)]
      : k === "upper" ? ul[(i % 2) * 2]
      : k === "lower" ? ul[(i % 2) * 2 + 1]
      : ppl[(k === "push" ? 0 : k === "pull" ? 1 : 2) + 3 * (i % Math.max(1, Math.floor(ppl.length / 3)))];
    const day = source ?? fulls[0] ?? ul[0] ?? ppl[0]!;
    const used = new Set<string>();
    const exercises = day.exercises.flatMap((t) => {
      if (!blockedByInjury(t.id, a.injuries)) {
        used.add(t.id);
        return [{ ...t }];
      }
      const swap = swapFor(t, a.injuries, a.equipment, used);
      if (swap) used.add(swap.id);
      return swap ? [swap] : [];
    });
    return { ...day, title: STRENGTH_TITLES[k], exercises };
  });
}

/**
 * Scales sets so each main muscle lands near the middle of the band (exercises scale by their first muscle), then
 * fits each day into its minutes. Null band: keep the sets as written (powerlifting).
 */
/** Exercises the fill step may add, for this member's kit, experience, injuries and age. */
type AddPool = { candidates: readonly (typeof EXERCISES)[number][]; age: number };
function shapeStrength(days: ProgrammeDay[], band: readonly [number, number] | null, room: readonly number[], position = 0.5, pool?: AddPool): void {
  const all = days.flatMap((d) => d.exercises);
  if (!all.length) return;
  const mid = band ? band[0] + (band[1] - band[0]) * position : 0;
  for (let pass = 0; band && pass < 3; pass++) {
    const totals = weightedSets(all);
    const trained = PRIMARY_GROUPS.filter((m) => totals[m] > 0);
    const mean = trained.reduce((s, m) => s + totals[m], 0) / Math.max(1, trained.length);
    for (const e of all) {
      const ex = exerciseById(e.id);
      if (!ex || ex.type !== "strength") continue;
      const first = muscleForZone(ex.primaryMuscles[0]!);
      const total = first && PRIMARY_GROUPS.includes(first) ? totals[first] : mean;
      if (total > 0) e.sets = Math.max(1, Math.min(5, Math.round(e.sets * (mid / total))));
    }
  }
  if (band) trimToBand(days, band);
  days.forEach((d, i) => {
    const max = room[i] ?? 60;
    const tier = (t: ExerciseTemplate) => {
      const ex = exerciseById(t.id);
      return ex ? exerciseTier(ex) : 5;
    };
    for (let safety = 0; estimateSessionMinutes(d.exercises) > max && safety < 80; safety++) {
      const trim = [...d.exercises].filter((e) => e.sets > 1).sort((x, y) => tier(y) - tier(x) || y.sets - x.sets)[0];
      if (trim) trim.sets--;
      else if (d.exercises.length > 3) d.exercises.pop();
      else break;
    }
  });
  if (band) fillToFloor(days, band, room, pool);
}

/**
 * Tops up main muscles left under the bottom of the band, one set at a time, only where the session still fits its
 * minutes and no main muscle goes over the top. Up to 5 sets an exercise.
 */
function fillToFloor(days: ProgrammeDay[], band: readonly [number, number], room: readonly number[], pool?: AddPool): void {
  const oneSet = (id: string) => weightedSets([{ id, sets: 1 }]);
  for (let safety = 0; safety < 200; safety++) {
    const totals = weightedSets(days.flatMap((d) => d.exercises));
    const unders = PRIMARY_GROUPS.filter((m) => totals[m] > 0 && totals[m] < band[0]).sort((x, y) => totals[x] - totals[y]);
    let added = false;
    for (const m of unders) {
      const options = days.flatMap((d, i) =>
        d.exercises
          .filter((e) => {
            if (e.sets >= 5) return false;
            const one = oneSet(e.id);
            if (one[m] <= 0 || PRIMARY_GROUPS.some((k) => totals[k] + one[k] > band[1])) return false;
            e.sets++;
            const fits = estimateSessionMinutes(d.exercises) <= (room[i] ?? 60);
            e.sets--;
            return fits;
          })
          .map((e) => ({ e, share: oneSet(e.id)[m] })),
      );
      const best = options.sort((x, y) => y.share - x.share || x.e.sets - y.e.sets)[0];
      if (best) {
        best.e.sets++;
        added = true;
        break;
      }
      // A muscle at the top blocks the set: move a set from an exercise led by that muscle, if it stays at its floor.
      let traded = false;
      for (const [i, d] of days.entries()) {
        for (const e of d.exercises) {
          if (traded || e.sets >= 5) continue;
          const one = oneSet(e.id);
          if (one[m] <= 0) continue;
          const blockers = PRIMARY_GROUPS.filter((k) => totals[k] + one[k] > band[1]);
          if (!blockers.length) continue;
          const donor = days.flatMap((dd) => dd.exercises).find((x) => {
            if (x === e || x.sets < 2 || (exerciseTier(exerciseById(x.id)!) <= 2 && x.sets <= 2)) return false;
            const lead = setShares(exerciseById(x.id)!)[0]?.[0];
            if (!lead || !blockers.includes(lead)) return false;
            const off = oneSet(x.id);
            if (off[m] > 0) return false;
            return PRIMARY_GROUPS.every((k) => {
              const after = totals[k] - off[k] + one[k];
              return after <= band[1] && (totals[k] <= 0 || after >= Math.min(band[0], totals[k]));
            });
          });
          if (!donor) continue;
          donor.sets--;
          e.sets++;
          if (estimateSessionMinutes(d.exercises) <= (room[i] ?? 60) && days.every((dd, j) => estimateSessionMinutes(dd.exercises) <= (room[j] ?? 60) + (j === i ? 0 : 99))) traded = true;
          else {
            donor.sets++;
            e.sets--;
          }
        }
      }
      if (traded) {
        added = true;
        break;
      }
      // No set fits on what is there: add a new exercise for this muscle, isolation first, on the day with most room.
      const fresh = (pool?.candidates ?? [])
        .filter((x) => setShares(x)[0]?.[0] === m && !days.some((d) => d.exercises.some((e) => e.id === x.id)))
        .filter((x) => {
          const one = oneSet(x.id);
          return PRIMARY_GROUPS.every((k) => totals[k] + one[k] * 2 <= band[1]);
        })
        .sort((x, y) => setShares(x).length - setShares(y).length || exerciseTier(y) - exerciseTier(x));
      const spare = days
        .map((d, i) => ({ d, left: (room[i] ?? 60) - estimateSessionMinutes(d.exercises) }))
        .filter((x) => x.d.exercises.some((e) => exerciseById(e.id)?.type === "strength"))
        .sort((x, y) => y.left - x.left);
      for (const x of fresh) {
        const t = { ...planTemplate(x, pool!.age), sets: 2 };
        const day = spare.find((s) => estimateSessionMinutes([...s.d.exercises, t]) <= (room[days.indexOf(s.d)] ?? 60));
        if (!day) break;
        day.d.exercises.push(t);
        added = true;
        break;
      }
      if (added) break;
    }
    if (!added) return;
  }
}

/**
 * No main muscle over the top of its band, counting the half sets it gets from helping in other lifts. Takes a set
 * from the exercise doing most for that muscle, isolation work first, and never takes one that would drop another
 * main muscle under the bottom of the band.
 */
function trimToBand(days: ProgrammeDay[], band: readonly [number, number]): void {
  const tierOf = (id: string) => {
    const ex = exerciseById(id);
    return ex ? exerciseTier(ex) : 5;
  };
  const oneSet = (id: string) => weightedSets([{ id, sets: 1 }]);
  const strength = (e: ExerciseTemplate) => exerciseById(e.id)?.type === "strength";
  for (let safety = 0; safety < 400; safety++) {
    const all = days.flatMap((d) => d.exercises).filter(strength);
    const totals = weightedSets(all);
    const overs = PRIMARY_GROUPS.filter((m) => totals[m] > band[1]).sort((x, y) => totals[y] - totals[x]);
    if (!overs.length) return;
    // The top of the band is a hard limit, the bottom a soft one. First pass: a cut may lower a muscle already under
    // its floor, but never push one that is in band under it. Second pass, only when nothing else is left: the cut
    // that pushes the fewest sets under the floor.
    const floorLoss = (e: ExerciseTemplate, over: string) => {
      const one = oneSet(e.id);
      return PRIMARY_GROUPS.reduce((n, m) => (m === over || one[m] === 0 || totals[m] < band[0] ? n : n + Math.max(0, band[0] - (totals[m] - one[m]))), 0);
    };
    let cut = false;
    for (const strict of [true, false]) for (const over of overs) {
      if (cut) break;
      const keepsFloor = (e: ExerciseTemplate) => !strict || floorLoss(e, over) === 0;
      const share = (e: ExerciseTemplate) => oneSet(e.id)[over as PlanMuscle];
      // Two sets an exercise at least where possible: one set is the last resort.
      const can = (min: number) => all.filter((e) => e.sets > min && share(e) > 0 && keepsFloor(e)).sort((x, y) => floorLoss(x, over) - floorLoss(y, over) || share(y) - share(x) || tierOf(y.id) - tierOf(x.id) || y.sets - x.sets)[0];
      const pick = can(2) ?? can(1);
      if (pick) {
        pick.sets--;
        cut = true;
        continue;
      }
      // Then drop a one-set exercise, never the first of a day, and never leaving a day under 3 exercises.
      const drops = days.flatMap((d) => d.exercises.slice(1).filter((e) => strength(e) && e.sets === 1 && share(e) > 0 && keepsFloor(e) && d.exercises.length > 3).map((e) => ({ d, e })));
      const drop = drops.sort((x, y) => floorLoss(x.e, over) - floorLoss(y.e, over) || tierOf(y.e.id) - tierOf(x.e.id) || share(y.e) - share(x.e))[0];
      if (drop) {
        drop.d.exercises.splice(drop.d.exercises.indexOf(drop.e), 1);
        cut = true;
      }
    }
    if (!cut) return;
  }
}

/** Lower RPE for new lifters, Recover better, deloads and youth: never more than the cap on compounds. */
function capEffort(days: ProgrammeDay[], cap: number, isolation: number): void {
  for (const d of days) for (const e of d.exercises) {
    const ex = exerciseById(e.id);
    if (ex && ex.type === "strength" && exerciseTier(ex) <= 2) e.targetRpe = Math.min(e.targetRpe, cap);
    else if (ex && ex.type === "strength") e.targetRpe = isolation;
  }
}

// ---------------------------------------------------------------- Cardio

const RUN_EASY: Record<RunningLevel, number> = { none: 20, "under-10": 25, "10-25": 35, "25-40": 40, "40-plus": 50 };
const RUN_LONG: Record<RunningLevel, number> = { none: 30, "under-10": 40, "10-25": 60, "25-40": 80, "40-plus": 100 };
const RUN_ROUNDS: Record<RunningLevel, number> = { none: 4, "under-10": 5, "10-25": 6, "25-40": 7, "40-plus": 8 };
const RIDE_EASY: Record<RideLevel, number> = { "under-1": 40, "1-2": 60, "over-2": 75 };
const RIDE_LONG: Record<RideLevel, number> = { "under-1": 60, "1-2": 90, "over-2": 120 };
const SWIM_MIN: Record<SwimLevel, number> = { "under-400": 30, "400-1500": 40, "over-1500": 50 };
const HIKE_MIN: Record<HikeLevel, number> = { "under-3": 90, "3-6": 150, "full-day": 210 };
const SIZE_LONG: Record<EventSize, number> = { short: 180, mid: 240, long: 300 };
const SWIM_SIZE_CAP: Record<EventSize, number> = { short: 45, mid: 75, long: 90 };

/** Riegel: a race time scaled to another distance. */
export function riegel(seconds: number, fromKm: number, toKm: number): number {
  return seconds * Math.pow(toKm / fromKm, 1.06);
}
/** Easy pace in seconds per km from a recent race, about 30% slower than 5K pace. */
export function easyPace(race: { km: number; seconds: number }): number {
  return (riegel(race.seconds, race.km, 5) / 5) * 1.3;
}

/** How long an event's long sessions start, against the member's level: longer events start longer. */
export const EVENT_SCALE: Record<EventId, number> = {
  "5k": 0.8, "10k": 0.9, "half-marathon": 1, marathon: 1.2, ultra: 1.4,
  "tri-sprint": 0.7, "tri-olympic": 0.85, "tri-70-3": 1.1, "tri-full": 1.3, duathlon: 0.9,
  "hybrid-race": 1, "functional-fitness": 1, sportive: 1, "open-water-swim": 1, "obstacle-race": 0.9,
  combat: 1, powerlifting: 1, "team-season": 1, "hiking-trek": 1,
};
const SIZE_SCALE: Record<EventSize, number> = { short: 0.85, mid: 1, long: 1.2 };
function eventScale(event: PlanEvent | null): number {
  if (!event) return 1;
  return EVENT_SCALE[event.id] * (event.level.size ? SIZE_SCALE[event.level.size] : 1);
}

type CardioCtx = {
  a: PlanAnswers;
  /** Growth through the plan: 1 at the start. */
  grow: number;
  /** Share of normal volume this week (taper, step-back, deload). */
  volume: number;
  longCap: number;
  index: number;
  /**
   * Under 18: the most minutes this cardio may take, so the whole session (any lifting on the same day included) stays
   * within 60. Each kind shortens as it would for a shorter session: a shorter run or ride, fewer rounds, a shorter
   * steady block. Unset for adults, whose sessions are unchanged.
   */
  limit?: number | undefined;
};

const roundTo = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);
const item = (id: string, sets: number, reps: string, restSec: number, effort: Effort, name?: string): ExerciseTemplate => ({
  id, name: name ?? exerciseById(id)?.name ?? id, sets, reps, targetRpe: EFFORT_RPE[effort], restSec, isLower: true, alternatives: [],
});

type Built = { exercises: ExerciseTemplate[]; minutes: number; effort: Effort; target: string; met: number };

/** One cardio session: exercises with targets, its minutes, effort and what it opens. */
export function cardioSession(kind: CardioKind, ctx: CardioCtx): Built {
  const { a } = ctx;
  const level = a.event?.level ?? {};
  const cap: number = a.sessionMinutes;
  const limit = ctx.limit ?? Infinity;
  // Minutes within the limit, in steps of 5 (5 at least).
  const fit = (m: number) => (m <= limit ? m : Math.max(5, Math.floor(limit / 5) * 5));
  // Rounds within the limit (1 at least), for a session of `warm` minutes plus rounds of `each` seconds.
  const fitRounds = (rounds: number, each: number, warm: number) => {
    let r = rounds;
    while (r > 1 && warm + Math.round((r * each) / 60) > limit) r--;
    return r;
  };
  // Ankle or foot trouble: runs become rides, the low-impact swap.
  const noRun = a.injuries.includes("ankle-foot");
  const ease = (m: number, max = cap) => roundTo(Math.min(max, m * ctx.grow) * ctx.volume, 5);
  const pace = level.raceTime ? easyPace(level.raceTime) : null;
  const km = (min: number) => (pace ? Math.round(((min * 60) / pace) * 2) / 2 : null);
  const runName = (min: number) => {
    const d = km(min);
    return d ? tx("plan:planEngine.runAboutKm", { d }) : tx("plan:planEngine.run");
  };
  const run = (min: number, effort: Effort, title: string): Built =>
    noRun
      ? { exercises: [item("ride-minutes", 1, tx("plan:planEngine.min", { min }), 0, effort)], minutes: min, effort, target: tx("plan:planEngine.min2", { min, value: EFFORT_WORDS[effort] }), met: CARDIO_MET["easy-ride"] }
      : { exercises: [item("run-minutes", 1, tx("plan:planEngine.min", { min }), 0, effort, runName(min))], minutes: min, effort, target: (km(min) ? tx("plan:planEngine.min3AboutKm", { min, value: EFFORT_WORDS[effort], part1: km(min) }) : tx("plan:planEngine.min3None", { min, value: EFFORT_WORDS[effort] })), met: CARDIO_MET[title as CardioKind] ?? 8 };
  const intervals = (id: string, wanted: number, work: number, rest: number, warm: number): Built => {
    const rounds = fitRounds(wanted, work * 60 + rest, warm);
    const minutes = warm + Math.round((rounds * (work * 60 + rest)) / 60);
    return { exercises: [item(id, rounds, tx("plan:planEngine.min4", { work }), rest, "hard")], minutes, effort: "hard", target: tx("plan:planEngine.xMinHardSEasy", { rounds, work, rest }), met: CARDIO_MET.intervals };
  };
  const modality: Exclude<CardioChoice, "mixed"> = a.cardio === "mixed" ? (["cycle", "row", "walk"] as const)[ctx.index % 3]! : a.cardio === "run" && noRun ? "cycle" : a.cardio;
  const MODE_ID: Record<Exclude<CardioChoice, "mixed">, string> = { run: "run-minutes", cycle: "ride-minutes", row: "row-minutes", swim: "swim-minutes", walk: "walk-minutes" };
  const runLevel = a.runningLevel;
  switch (kind) {
    case "easy-run":
    case "strides": {
      const m = fit(ease(RUN_EASY[runLevel]));
      const built = run(m, "easy", kind);
      return kind === "strides" ? { ...built, target: tx("plan:planEngine.then6X20S", { target: built.target }) } : built;
    }
    case "long-run":
    case "b2b-long": {
      const m = roundTo(Math.min(ctx.longCap, RUN_LONG[runLevel] * eventScale(a.event) * ctx.grow) * ctx.volume, 5);
      return run(fit(kind === "b2b-long" ? roundTo(m * 0.6, 5) : m), "easy", kind);
    }
    case "hill-run":
      return { ...intervals(noRun ? "ride-minutes" : "run-minutes", Math.min(10, RUN_ROUNDS[runLevel] + Math.floor(ctx.grow * 2) - 2), 1, 90, 20), target: tx("plan:planEngine.hillEffortsOf1Min") };
    case "intervals": {
      const work = a.event?.id === "10k" ? 4 : a.event?.id === "5k" ? 3 : 2;
      const rounds = Math.max(3, Math.round(Math.min(10, RUN_ROUNDS[runLevel] * Math.min(1.4, ctx.grow)) * Math.max(0.6, ctx.volume)));
      return intervals(noRun ? "ride-minutes" : "run-minutes", rounds, work, 90, 15);
    }
    case "tempo-run":
    case "mp-run": {
      const whole = Math.min(cap, roundTo(Math.min(kind === "mp-run" ? 60 : 40, 15 * ctx.grow) * ctx.volume, 5) + 15);
      const m = fit(whole);
      // A shorter session keeps its 15 easy minutes around a shorter steady block.
      const block = m < whole ? Math.max(5, m - 15) : roundTo(Math.min(kind === "mp-run" ? 60 : 40, 15 * ctx.grow) * ctx.volume, 5);
      const effort: Effort = "moderate";
      return { ...run(m, effort, kind), target: (kind === "mp-run" ? tx("plan:planEngine.minWithMinInTheAtMarathonPace", { m, block }) : tx("plan:planEngine.minWithMinInTheSteady", { m, block })), met: CARDIO_MET[kind] };
    }
    case "easy-ride": {
      const m = fit(ease(RIDE_EASY[level.ride ?? "1-2"], Math.max(cap, 45)));
      return { exercises: [item("ride-minutes", 1, tx("plan:planEngine.min5", { m }), 0, "easy")], minutes: m, effort: "easy", target: tx("plan:planEngine.min6", { m, easy: EFFORT_WORDS.easy }), met: CARDIO_MET["easy-ride"] };
    }
    case "long-ride": {
      const m = fit(roundTo(Math.min(ctx.longCap, RIDE_LONG[level.ride ?? "1-2"] * eventScale(a.event) * ctx.grow) * ctx.volume, 15));
      return { exercises: [item("ride-minutes", 1, tx("plan:planEngine.min5", { m }), 0, "easy")], minutes: m, effort: "easy", target: tx("plan:planEngine.min6", { m, easy: EFFORT_WORDS.easy }), met: CARDIO_MET["long-ride"] };
    }
    case "tempo-ride": {
      // Two steady blocks with 25 easy minutes around them: a shorter session has shorter blocks.
      let block = roundTo(Math.min(20, 10 * ctx.grow) * ctx.volume, 5);
      while (block > 5 && 25 + block * 2 > limit) block -= 5;
      return { exercises: [item("ride-minutes", 2, tx("plan:planEngine.min7", { block }), 300, "moderate")], minutes: 25 + block * 2, effort: "moderate", target: tx("plan:planEngine.n2XMinSteady5", { block }), met: CARDIO_MET["tempo-ride"] };
    }
    case "hill-repeats":
      // Under 18: at most 5 climbs, so the ride stays within 60 minutes.
      return { ...intervals("ride-minutes", Math.min(a.age < 18 ? 5 : 8, Math.round(Math.min(8, 4 * ctx.grow) * Math.max(0.6, ctx.volume))), 4, 180, 20), met: CARDIO_MET["hill-repeats"], target: tx("plan:planEngine.n4MinClimbsHardRoll") };
    case "swim-technique":
    case "swim-endurance":
    case "open-water": {
      const base = SWIM_MIN[level.swim ?? "under-400"];
      const sizeCap = level.size ? SWIM_SIZE_CAP[level.size] : 75;
      const m = fit(kind === "swim-technique" ? Math.min(cap, 30) : roundTo(Math.min(sizeCap, base * eventScale(a.event) * ctx.grow) * ctx.volume, 5));
      const effort: Effort = kind === "swim-technique" ? "easy" : "moderate";
      return { exercises: [item("swim-minutes", 1, tx("plan:planEngine.min5", { m }), 0, effort)], minutes: m, effort, target: kind === "swim-technique" ? tx("plan:planEngine.minDrillsAndEasyLengths", { m }) : tx("plan:planEngine.min8", { m, value: EFFORT_WORDS[effort] }), met: CARDIO_MET[kind] };
    }
    case "swim-intervals": {
      const rounds = fitRounds(Math.round(Math.min(16, 8 * ctx.grow) * Math.max(0.6, ctx.volume)), 150, 10);
      return { exercises: [item("swim-minutes", rounds, tx("plan:planEngine.n2Min"), 30, "hard")], minutes: 10 + Math.round((rounds * 150) / 60), effort: "hard", target: tx("plan:planEngine.x2MinHard30", { rounds }), met: CARDIO_MET["swim-intervals"] };
    }
    case "brick": {
      const runMin = roundTo(Math.min(30, 10 * ctx.grow) * ctx.volume, 5);
      // Under 18 the whole brick fits in 60 minutes.
      const ride = Math.max(5, fit(roundTo(Math.min(a.age < 18 ? YOUTH_MAX_MINUTES - runMin : 120, 40 * ctx.grow) * ctx.volume, 5) + runMin) - runMin);
      const second = noRun ? item("walk-minutes", 1, tx("plan:planEngine.min9", { runMin }), 0, "moderate") : item("run-minutes", 1, tx("plan:planEngine.min9", { runMin }), 0, "moderate");
      return { exercises: [item("ride-minutes", 1, tx("plan:planEngine.min10", { ride }), 0, "moderate"), second], minutes: ride + runMin, effort: "moderate", target: tx("plan:planEngine.minRideStraightIntoA", { ride, runMin }), met: CARDIO_MET.brick };
    }
    case "conditioning": {
      const rounds = fitRounds(Math.max(4, Math.min(10, Math.round(((Math.min(cap, 40) - 10) * 60) / 150))), 150, 10);
      return { exercises: [item(modality === "run" ? "conditioning-round" : MODE_ID[modality], rounds, tx("plan:planEngine.n1Min"), 90, "hard")], minutes: 10 + Math.round((rounds * 150) / 60), effort: "hard", target: tx("plan:planEngine.x1MinHard90", { rounds }), met: CARDIO_MET.conditioning };
    }
    case "easy-cardio": {
      // Runners run for their level; other cardio by goal.
      const goalMinutes = modality === "run" ? RUN_EASY[runLevel] : a.goal === "lean" ? 30 : a.goal === "lose" ? 45 : 40;
      const m = fit(roundTo(Math.min(cap, goalMinutes) * ctx.volume, 5));
      const id = modality === "run" ? "run-minutes" : MODE_ID[modality];
      const any = a.cardio === "mixed" ? ", any machine you like" : "";
      return { exercises: [item(id, 1, tx("plan:planEngine.min5", { m }), 0, "easy")], minutes: m, effort: "easy", target: tx("plan:planEngine.min11", { m, easy: EFFORT_WORDS.easy, any }), met: MODALITY_MET[modality] };
    }
    case "mobility": {
      const m = fit(Math.min(cap, 30));
      return { exercises: [item("mobility-flow", 1, tx("plan:planEngine.min5", { m }), 0, "easy")], minutes: m, effort: "easy", target: tx("plan:planEngine.minSlowAndEasy", { m }), met: CARDIO_MET.mobility };
    }
    case "hike":
    case "pack-hike": {
      const m = fit(roundTo(Math.min(ctx.longCap, HIKE_MIN[level.hike ?? "under-3"] * ctx.grow) * ctx.volume, 15));
      return { exercises: [item("hike-minutes", 1, tx("plan:planEngine.min5", { m }), 0, "moderate", kind === "pack-hike" ? tx("plan:planEngine.hikeWithAPack") : tx("plan:planEngine.hike"))], minutes: m, effort: "moderate", target: (kind === "pack-hike" ? tx("plan:planEngine.minOnHillsWithAPack", { m }) : tx("plan:planEngine.minOnHillsNone", { m })), met: CARDIO_MET[kind] };
    }
    case "stairs": {
      const m = fit(roundTo(Math.min(cap, 30 * ctx.grow) * ctx.volume, 5));
      return { exercises: [item("walk-minutes", 1, tx("plan:planEngine.min5", { m }), 0, "moderate", tx("plan:planEngine.stairsOrInclineWalk"))], minutes: m, effort: "moderate", target: tx("plan:planEngine.min12", { m, moderate: EFFORT_WORDS.moderate }), met: CARDIO_MET.stairs };
    }
    case "speed-agility":
      return { ...intervals("shuttle-run", 8, 1, 60, 15), met: CARDIO_MET["speed-agility"], target: tx("plan:planEngine.sprintsAndShuttlesFullRest") };
    case "team-training":
      return { exercises: [item("sport-team", 1, tx("plan:planEngine.n60Min"), 0, "hard")], minutes: 60, effort: "hard", target: tx("plan:planEngine.yourTeamSSessionLog"), met: CARDIO_MET["team-training"] };
    case "grip-carry": {
      const carry = a.equipment === "bodyweight" ? "backpack-carry" : "farmers-carry-distance";
      return { exercises: [item(carry, 4, "40", 90, "hard"), item("dead-hang", 3, "30", 60, "hard")].filter((e) => exerciseById(e.id)), minutes: 30, effort: "hard", target: tx("plan:planEngine.carriesAndHangs"), met: CARDIO_MET["grip-carry"] };
    }
  }
}

// ---------------------------------------------------------------- The week's shape

/** `title`: a name for the strength part other than its kind's, as the event table gives it (“Legs and core”). */
type Slot = { strength?: StrengthKind; cardio?: CardioKind; second?: CardioKind; title?: string };

/** Non-event weeks, by goal and days (the split table in PLAN_ENGINE.md). */
export function goalSlots(goal: PlanGoal, days: number): Slot[] {
  const S = (k: StrengthKind): Slot => ({ strength: k });
  const C = (k: CardioKind): Slot => ({ cardio: k });
  const table: Record<PlanGoal, Record<number, Slot[]>> = {
    build: {
      2: [S("full"), S("full")],
      3: [S("full"), S("full"), S("full")],
      4: [S("upper"), S("lower"), S("upper"), S("lower")],
      5: [S("upper"), S("lower"), S("push"), S("pull"), S("legs")],
      6: [S("push"), S("pull"), S("legs"), S("push"), S("pull"), S("legs")],
    },
    perform: {
      2: [S("full"), C("intervals")],
      3: [S("full"), C("intervals"), { strength: "full", second: "easy-run" }],
      4: [S("full"), C("intervals"), S("full"), C("easy-run")],
      // Hard runs are never the day before Lower (PLAN_ENGINE.md, concurrent training).
      5: [S("lower"), S("upper"), C("intervals"), C("easy-run"), C("conditioning")],
      6: [S("lower"), S("upper"), C("intervals"), C("easy-run"), S("full"), C("long-run")],
    },
    maintain: {
      2: [S("full"), S("full")],
      3: [S("full"), C("easy-cardio"), S("full")],
      4: [S("full"), C("easy-cardio"), S("full"), C("easy-cardio")],
      5: [S("full"), C("easy-cardio"), S("full"), C("mobility"), S("full")],
      6: [S("full"), C("easy-cardio"), S("full"), C("easy-cardio"), S("full"), C("mobility")],
    },
    lose: {
      2: [S("full"), S("full")],
      3: [S("full"), C("easy-cardio"), S("full")],
      4: [S("full"), C("easy-cardio"), S("full"), S("full")],
      5: [S("full"), C("easy-cardio"), S("full"), C("easy-cardio"), S("full")],
      6: [S("full"), C("easy-cardio"), S("full"), C("easy-cardio"), S("full"), C("mobility")],
    },
    lean: {
      2: [S("full"), C("mobility")],
      3: [S("full"), C("mobility"), S("full")],
      4: [S("full"), C("easy-cardio"), S("full"), C("mobility")],
      5: [S("full"), C("mobility"), S("full"), C("easy-cardio"), C("mobility")],
      6: [S("full"), C("easy-cardio"), C("mobility"), S("full"), C("easy-cardio"), C("mobility")],
    },
  };
  return table[goal][Math.max(2, Math.min(6, days))]!;
}

/** Event weeks: the event's sessions for this phase, as many as the member's days. */
export function eventSlots(event: EventId, phase: Phase, days: number): Slot[] {
  const info = EVENTS[event];
  const n = Math.max(2, Math.min(6, days));
  const S = (k: StrengthKind): Slot => ({ strength: k });
  const C = (k: CardioKind): Slot => ({ cardio: k });
  const pick = (order: Slot[]) => order.slice(0, n);
  switch (info.family) {
    case "run": {
      const quality: CardioKind =
        phase === "base" ? (event === "ultra" ? "hill-run" : "strides")
        : event === "5k" || event === "10k" ? "intervals"
        : phase === "peak" && event === "marathon" ? "mp-run"
        : phase === "peak" && event === "ultra" ? "b2b-long"
        : event === "ultra" ? "hill-run"
        : "tempo-run";
      const second: CardioKind = event === "5k" || event === "10k" ? "tempo-run" : "intervals";
      // Long run last. Strength stays in every phase but taper.
      const easyLift: Slot = phase === "taper" ? C("easy-run") : { cardio: "easy-run", strength: "full" };
      const byDays: Record<number, Slot[]> = {
        2: [C(quality), C("long-run")],
        3: [C("easy-run"), C(quality), C("long-run")],
        4: [C("easy-run"), C(quality), easyLift, C("long-run")],
        5: [C("easy-run"), C(quality), easyLift, C(phase === "base" ? "easy-run" : second), C("long-run")],
        6: [C("easy-run"), C(quality), easyLift, C(phase === "base" ? "easy-run" : second), C("easy-run"), C("long-run")],
      };
      return byDays[n]!;
    }
    case "tri": {
      const late = phase !== "base";
      const order: Slot[] = [C("swim-technique"), C("easy-run"), late ? C("brick") : { cardio: "swim-endurance", strength: "full" }, C(late ? "tempo-ride" : "easy-ride"), C("long-ride"), C("long-run")];
      if (n <= 3) return [order[0]!, order[1]!, C("long-ride")].slice(0, n);
      if (n === 4) return [order[0]!, order[1]!, order[2]!, order[4]!];
      if (n === 5) return [order[0]!, order[1]!, order[2]!, order[3]!, order[4]!];
      return order;
    }
    case "duathlon":
      return pick([C("easy-run"), C(phase === "base" ? "easy-ride" : "intervals"), S("full"), C(phase === "base" ? "long-ride" : "brick"), C("easy-ride"), C("long-run")]);
    case "ride":
      return pick([C("easy-ride"), S("full"), C(phase === "base" ? "tempo-ride" : "hill-repeats"), C("long-ride"), C("tempo-ride"), C("easy-ride")]).sort((x, y) => (x.cardio === "long-ride" ? 1 : 0) - (y.cardio === "long-ride" ? 1 : 0));
    case "swim":
      return pick([C("swim-technique"), S("full"), C("swim-endurance"), C(phase === "peak" ? "open-water" : "swim-intervals"), C("easy-cardio"), C("swim-endurance")]);
    case "obstacle":
      return pick([C("easy-run"), C("grip-carry"), C(phase === "base" ? "hill-run" : "intervals"), S("full"), C("long-run"), C("easy-run")]).sort((x, y) => (x.cardio === "long-run" ? 1 : 0) - (y.cardio === "long-run" ? 1 : 0));
    case "team":
      return pick([C("speed-agility"), S("full"), C("conditioning"), C("team-training"), S("full"), C("easy-run")]);
    case "hike": {
      const hike: CardioKind = phase === "base" ? "hike" : "pack-hike";
      const order: Slot[] = [{ strength: "legs", title: tx("plan:planEngine.legsAndCore") }, C("stairs"), C(hike), C("easy-cardio"), S("full"), phase === "peak" ? C(hike) : C("stairs")];
      const chosen = pick(order);
      return [...chosen.filter((s) => s.cardio !== hike), ...chosen.filter((s) => s.cardio === hike)];
    }
    case "powerlifting":
    case "goal-plan":
      return [];
  }
}

// ---------------------------------------------------------------- Powerlifting

const PL_REPS: Record<Phase, { reps: string; sets: number; rpe: number }> = {
  base: { reps: "5", sets: 4, rpe: 7 },
  build: { reps: "3", sets: 4, rpe: 8 },
  peak: { reps: "1-2", sets: 3, rpe: 9 },
  taper: { reps: "1", sets: 2, rpe: 7 },
};
/** Under 18: no heavy singles. Peak and taper stay at 3 reps with 2 in reserve, and there is no 1RM. */
const PL_YOUTH: Record<Phase, { reps: string; sets: number; rpe: number }> = { ...PL_REPS, peak: { reps: String(YOUTH_MIN_PLAN_REPS), sets: 3, rpe: YOUTH_MAX_RPE }, taper: { reps: String(YOUTH_MIN_PLAN_REPS), sets: 2, rpe: 7 } };
function powerliftingDays(phase: Phase, days: number, youth: boolean): ProgrammeDay[] {
  const p = (youth ? PL_YOUTH : PL_REPS)[phase];
  const main = (id: string) => item(id, p.sets, p.reps, 180, "hard");
  const acc = (id: string, sets = 3, reps = "8-10") => ({ ...item(id, sets, reps, 90, "moderate"), targetRpe: 7 });
  const mk = (title: string, exercises: ExerciseTemplate[]): ProgrammeDay => ({ id: `pl-${title.toLowerCase().replace(/\s+/g, "-")}`, dayLabel: "Mon", title, estMinutes: 0, load: phase === "taper" ? "moderate" : "high", exercises: exercises.map((e) => ({ ...e, targetRpe: e.sets === p.sets && e.reps === p.reps ? p.rpe : e.targetRpe })) });
  const all = [
    mk(tx("plan:planEngine.squatDay"), [main("back-squat"), acc("leg-press"), acc("lying-leg-curl"), acc("front-plank", 3, "45")]),
    mk(tx("plan:planEngine.benchDay"), [main("bench-press"), acc("incline-db"), acc("chest-supported-row"), acc("rope-tricep-pushdown")]),
    mk(tx("plan:planEngine.deadliftDay"), [main("conv-deadlift"), acc("rdl", 3, "6-8"), acc("lat-pulldown"), acc("hanging-knee-raise", 3, "10")]),
    mk(tx("plan:planEngine.accessoryDay"), [acc("ohp", 3, "6-8"), acc("split-squat"), acc("barbell-row"), acc("face-pull", 3, "12-15")]),
    mk(tx("plan:planEngine.benchDay"), [main("bench-press"), acc("close-grip-bench"), acc("single-arm-db-row")]),
    mk(tx("plan:planEngine.squatDay"), [main("back-squat"), acc("hack-squat"), acc("seated-calf-raise")]),
  ];
  // Two days: squat and bench, then deadlift and bench.
  const chosen = days <= 2 ? [{ ...all[0]!, exercises: [...all[0]!.exercises.slice(0, 2), main("bench-press")] }, { ...all[2]!, exercises: [...all[2]!.exercises.slice(0, 2), main("bench-press")] }] : all.slice(0, Math.min(6, days));
  return chosen.map((d, i) => ({ ...d, id: `${d.id}-${i}`, exercises: d.exercises.filter((e) => exerciseById(e.id)) }));
}

// ---------------------------------------------------------------- Nutrition

/** The day's targets for a member's answers (plan-nutrition.ts does the maths). */
export function dayTargets(a: PlanAnswers, parts: readonly SessionPart[]): DailyTargets {
  return nutritionTargets(
    { ...a, goal: a.goal === "lose" && a.age < 18 ? "maintain" : a.goal, ...(a.event ? { eventProtein: EVENTS[a.event.id].protein } : {}), strengthEvent: a.event?.id === "powerlifting" },
    parts,
  );
}

// ---------------------------------------------------------------- Best lifts

/** The exercise each best lift is first matched to in a plan. */
export const LIFT_EXERCISE: Record<StandardLift, string> = { squat: "back-squat", bench: "bench-press", deadlift: "conv-deadlift", "overhead-press": "ohp", "pull-up": "neutral-pullup" } as Record<StandardLift, string>;

/** Epley estimated one-rep max. */
export function epley(kg: number, reps: number): number {
  return reps <= 1 ? kg : kg * (1 + reps / 30);
}

function startLoads(days: readonly ProgrammeDay[], lifts: PlanAnswers["bestLifts"]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [lift, best] of Object.entries(lifts) as Array<[StandardLift, BestLift | undefined]>) {
    if (!best || !(best.kg > 0) || !(best.reps > 0)) continue;
    const id = best.exerciseId ?? LIFT_EXERCISE[lift];
    const e1rm = epley(best.kg, best.reps);
    for (const d of days) for (const e of d.exercises) {
      if (e.id !== id || out[id] !== undefined) continue;
      const reps = Number(/\d+/.exec(e.reps)?.[0] ?? 8);
      const rir = Math.max(0, 10 - e.targetRpe);
      out[id] = Math.round((e1rm / (1 + (reps + rir) / 30)) / 2.5) * 2.5;
    }
  }
  return out;
}

// ---------------------------------------------------------------- The plan

export type BuildOptions = {
  /** Today, YYYY-MM-DD. */
  today: string;
  /** The day the plan began. Defaults to today. */
  startDate?: string;
  /** Event plans: finished weeks, for missed-week re-planning. */
  past?: readonly WeekRecord[];
};

const gpsOf = (day: ProgrammeDay): Opens => {
  const first = day.exercises[0]?.id ?? "";
  if (/^run-minutes$/.test(first) && day.exercises.every((e) => e.reps.endsWith("min") && e.sets === 1)) return "gps-run";
  if (/^ride-minutes$/.test(first) && day.exercises.length === 1 && day.exercises[0]!.sets === 1) return "gps-ride";
  if (/^(walk|hike)-minutes$/.test(first)) return "gps-walk";
  return "timer";
};

/**
 * Every session name the engine may show (PLAN_ENGINE.md section 6). A test sweeps the engine's answers and fails on
 * any name not here, and another checks section 6 lists exactly these.
 */
export const SESSION_NAMES = {
  Strength: ["Full body", "Upper", "Lower", "Push", "Pull", "Legs", "Legs and core", "Strength", "Power", "Squat day", "Bench day", "Deadlift day", "Accessory day", "Squat and press", "Power and pull", "Gymnastics", "Grip and carry"],
  Running: ["Easy run", "Easy run with strides", "Intervals", "Run intervals", "Tempo run", "Long run", "Hill run", "Marathon pace run", "Back-to-back long run"],
  Cycling: ["Easy ride", "Tempo ride", "Hill repeats", "Long ride"],
  Swimming: ["Swim technique", "Swim endurance", "Swim intervals", "Open-water practice"],
  Mixed: ["Brick", "Conditioning", "Conditioning rounds", "Mixed conditioning", "Run and stations", "Station practice", "Race simulation", "Benchmark day", "Speed and agility", "Team training"],
  Other: ["Easy cardio", "Mobility", "Hike", "Hike with a pack", "Stairs or incline walk"],
} as const;

/** The Goal plans engine's names in this engine's words: “Strength A” is Strength, and jargon becomes a listed name. */
const GOAL_PLAN_TITLES: Record<string, string> = {
  get "Fight camp rounds"() { return tx("plan:planEngine.conditioningRounds"); },
  get "Road work"() { return tx("plan:planEngine.easyRun"); },
  get "Running intervals"() { return tx("plan:planEngine.runIntervals"); },
  get Engine() { return tx("plan:planEngine.conditioning"); },
};
function plainGoalPlanTitle(title: string): string {
  const t = title.replace(/ [AB]$/, "");
  return GOAL_PLAN_TITLES[t] ?? t;
}

/** Builds this week of the member's plan. */
export function buildEnginePlan(a0: PlanAnswers, opts: BuildOptions): EnginePlan {
  const a: PlanAnswers = {
    ...a0,
    days: Math.max(2, Math.min(6, Math.round(a0.days))),
    sessionMinutes: (a0.age < 18 ? Math.min(YOUTH_MAX_MINUTES, a0.sessionMinutes) : a0.sessionMinutes) as SessionLength,
  };
  const start = opts.startDate ?? opts.today;
  const notes: string[] = [];
  const event = a.goal === "event" && a.event ? a.event : null;
  const goal: PlanGoal = a.goal === "event" ? "perform" : a.goal === "lose" && a0.age < 18 ? "maintain" : a.goal;

  // Where we are: event phase, or the deload rhythm for everyone else.
  let weekInfo: PlanWeek | null = null;
  let schedule: EnginePlan["schedule"] = null;
  let weekNumber = Math.max(1, Math.floor((Date.parse(mondayOf(opts.today)) - Date.parse(mondayOf(start))) / (7 * 864e5)) + 1);
  if (event) {
    const weeks = layOutWeeks(start, event.date, opts.past ?? []);
    weekInfo = weeks.find((w) => w.monday === mondayOf(opts.today)) ?? weeks[Math.min(weeks.length - 1, Math.max(0, weekNumber - 1))] ?? null;
    weekNumber = weekInfo?.week ?? weekNumber;
    const phases: Record<Phase, number> = { base: 0, build: 0, peak: 0, taper: 0 };
    for (const w of weeks) phases[w.phase]++;
    schedule = { phases, weeksToGo: Math.max(1, weeks.length - weekNumber + 1) };
  }
  const deloadEvery = a.experience === "beginner" ? 6 : 4;
  const deload = event ? Boolean(weekInfo?.light) : weekNumber % deloadEvery === 0;
  const phase = weekInfo?.phase ?? null;
  const volume = event ? (weekInfo?.volume ?? 1) : deload ? 0.7 : 1;
  // Growth: 8% a trained week, never more than 10%, up to 80% over the plan.
  const grow = event && weekInfo ? Math.min(1.8, 1 + 0.08 * Math.max(0, weekInfo.week - 1 - Math.floor((weekInfo.week - 1) / 4))) : 1;
  const info = event ? EVENTS[event.id] : null;
  // Under 18, every session is up to 60 minutes, long runs, rides and hikes too.
  const longCap = Math.min(a.age < 18 ? YOUTH_MAX_MINUTES : Infinity, info?.family === "ride" && event?.level.size ? SIZE_LONG[event.level.size] : (info?.longCap ?? 60));

  // Strength band.
  let band: readonly [number, number] = strengthBand(a.goal, a.experience, a0.age);
  if (info && ["run", "tri", "duathlon", "ride", "swim", "hike"].includes(info.family) && phase) band = [ENDURANCE_SETS[phase], ENDURANCE_SETS[phase] + 2];
  if (deload) band = [Math.max(1, Math.round(band[0] * 0.6)), Math.max(1, Math.round(band[1] * 0.6))];

  let days: ProgrammeDay[];
  let parts: SessionPart[][];
  let efforts: Array<Effort | null>;
  let targetsText: Array<string | null>;

  if (info?.goalPlan && event) {
    // Hybrid race, functional fitness and combat: the Goal plans engine, already tested, builds the week.
    const kit: Kit[] = a.equipment === "gym" ? [...KIT] : a.equipment === "dumbbells" ? ["weights"] : [];
    const config = { goal: info.goalPlan, eventDate: event.date, startDate: start, days: Math.max(2, Math.min(5, a.days)), kit, ownDays: [], preferences: { experience: a.experience, equipment: a.equipment, minutes: a.sessionMinutes, injuries: planInjuries(a.injuries) }, age: a.age };
    const w = weekInfo ?? layOutWeeks(start, event.date)[0]!;
    // Plain names: “Strength A” and “Strength B” are both Strength on screen.
    days = goalWeek(config, w).days.map((d) => ({ ...d, title: plainGoalPlanTitle(d.title), exercises: d.exercises.map((e) => ({ ...e })) }));
    // Fewer days than the event plan's minimum: keep its first sessions.
    days = days.slice(0, a.days);
    // The event plan has up to 5 sessions: a sixth day is an easy run, so sessions always match days a week.
    const taken = new Set(days.map((d) => d.dayLabel));
    for (const label of ["Sun", "Sat", "Wed", "Thu", "Fri", "Tue", "Mon"]) {
      if (days.length >= a.days) break;
      if (taken.has(label)) continue;
      const easy = cardioSession("easy-run", { a, grow: 1, volume: w.volume, longCap: 60, index: days.length });
      days.push({ id: `engine-extra-${label}`, dayLabel: label, title: tx("plan:planEngine.easyRun"), estMinutes: easy.minutes, load: "low", exercises: easy.exercises });
      taken.add(label);
    }
    parts = days.map((d) => [{ kind: "conditioning", minutes: d.estMinutes, met: d.load === "high" ? 7.5 : 6 }]);
    efforts = days.map((d) => (d.load === "high" ? "hard" : d.load === "moderate" ? "moderate" : "easy"));
    targetsText = days.map(() => null);
  } else if (info?.family === "powerlifting" && event) {
    days = powerliftingDays(phase ?? "base", a.days, a.age < 18);
    if (a.equipment !== "gym") notes.push(tx("plan:planEngine.aMeetPlanNeedsA"));
    for (const d of days) d.estMinutes = estimateSessionMinutes(d.exercises);
    shapeStrength(days, null, days.map(() => a.sessionMinutes));
    parts = days.map((d) => [{ kind: "strength", minutes: estimateSessionMinutes(d.exercises), met: STRENGTH_MET }]);
    efforts = days.map(() => null);
    targetsText = days.map(() => null);
  } else {
    const slots = event ? eventSlots(event.id, phase ?? "base", a.days) : goalSlots(goal, a.days);
    const ctx = (index: number): CardioCtx => ({ a, grow, volume, longCap, index });
    // Under 18 the whole session is up to 60 minutes: the cardio leaves the lifting on the same day its 15 minutes at
    // least (the room below), and a second cardio part takes what the first leaves.
    const youth = a.age < 18;
    const cardioLimit = (s: Slot, taken: number) => (youth ? YOUTH_MAX_MINUTES - (s.strength ? YOUTH_LIFT_FLOOR : 0) - taken : undefined);
    const cardio = slots.map((s, i) => (s.cardio ? cardioSession(s.cardio, { ...ctx(i), limit: cardioLimit(s, s.second ? 5 : 0) }) : null));
    const second = slots.map((s, i) => (s.second ? cardioSession(s.second, { ...ctx(i), volume: volume * 0.7, limit: cardioLimit(s, cardio[i]?.minutes ?? 0) }) : null));
    const kinds = slots.flatMap((s) => (s.strength ? [s.strength] : []));
    const strength = strengthDays(kinds, a, goal);
    const strengthIndex = slots.map((s, i) => (s.strength ? slots.slice(0, i).filter((x) => x.strength).length : -1));
    // Room for lifting: the session length, less any cardio sharing the day.
    const room = slots.flatMap((s, i) => (s.strength ? [Math.max(15, a.sessionMinutes - (cardio[i]?.minutes ?? 0) - (second[i]?.minutes ?? 0))] : []));
    // Session length sets where in the band the week lands: 30 min the bottom, 90 min the top.
    const prefs: PlanPreferences = { split: "auto", experience: a.experience, equipment: a.equipment, minutes: a.sessionMinutes, injuries: planInjuries(a.injuries) };
    const addPool = { candidates: EXERCISES.filter((x) => allowedPlanExercise(x, prefs, a.age) && !blockedByInjury(x.id, a.injuries)), age: a.age };
    shapeStrength(strength, band, room, Math.max(0, Math.min(1, (a.sessionMinutes - 30) / 60)), addPool);
    const rpeCap = goal === "lean" || deload ? 7 : a.experience === "beginner" ? 8 : 9;
    // Isolation work: new lifters stop 2 short, others 1; experienced lifters may take the last set to failure.
    const isolation = goal === "lean" || deload ? 7 : a.age < 18 || a.experience === "beginner" ? 8 : a.experience === "advanced" ? 10 : 9;
    capEffort(strength, a.age < 18 ? Math.min(rpeCap, YOUTH_MAX_RPE) : rpeCap, isolation);
    // Under 18, lifting that still takes more than its room (its fewest exercises run over 15 minutes) leaves the
    // cardio on that day less: the cardio is built again to fit what is left, so the parts add up to 60 at most.
    if (youth) {
      slots.forEach((s, i) => {
        if (!s.strength || !(s.cardio || s.second)) return;
        const lifting = estimateSessionMinutes(strength[strengthIndex[i]!]!.exercises);
        const both = (cardio[i]?.minutes ?? 0) + (second[i]?.minutes ?? 0);
        if (lifting + both <= YOUTH_MAX_MINUTES) return;
        if (s.cardio) cardio[i] = cardioSession(s.cardio, { ...ctx(i), limit: YOUTH_MAX_MINUTES - lifting - (second[i]?.minutes ?? 0) });
        if (s.second && lifting + (cardio[i]?.minutes ?? 0) + second[i]!.minutes > YOUTH_MAX_MINUTES) second[i] = cardioSession(s.second, { ...ctx(i), volume: volume * 0.7, limit: YOUTH_MAX_MINUTES - lifting - (cardio[i]?.minutes ?? 0) });
      });
    }
    days = slots.map((s, i) => {
      const lift = s.strength ? strength[strengthIndex[i]!] : undefined;
      const c = cardio[i];
      const c2 = second[i];
      // Strength goals lift first; endurance events do the cardio first.
      const cardioFirst = Boolean(event);
      const exercises = [...(cardioFirst ? c?.exercises ?? [] : []), ...(lift?.exercises ?? []), ...(cardioFirst ? [] : c?.exercises ?? []), ...(c2?.exercises ?? [])];
      const names = [s.cardio && cardioFirst ? CARDIO_TITLES[s.cardio] : null, s.strength ? (s.title ?? STRENGTH_TITLES[s.strength]) : null, s.cardio && !cardioFirst ? CARDIO_TITLES[s.cardio] : null, s.second ? CARDIO_TITLES[s.second] : null].filter(Boolean);
      const title = s.cardio === "hike" || s.cardio === "pack-hike" ? (c?.exercises[0]?.name ?? names.join(" + ")) : names.join(" + ");
      const lifting = lift ? estimateSessionMinutes(lift.exercises) : 0;
      const load: ProgrammeDay["load"] = c?.effort === "hard" || (lift && !c) ? (deload ? "moderate" : "high") : c?.effort === "moderate" ? "moderate" : "low";
      return { id: `engine-${i}-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`, dayLabel: "Mon", title, estMinutes: lifting + (c?.minutes ?? 0) + (c2?.minutes ?? 0), load, exercises };
    });
    parts = slots.map((s, i) => [
      ...(s.strength ? [{ kind: "strength" as const, minutes: estimateSessionMinutes(strength[strengthIndex[i]!]!.exercises), met: STRENGTH_MET }] : []),
      ...(s.cardio && cardio[i] ? [{ kind: s.cardio, minutes: cardio[i]!.minutes, met: cardio[i]!.met }] : []),
      ...(s.second && second[i] ? [{ kind: s.second, minutes: second[i]!.minutes, met: second[i]!.met }] : []),
    ]);
    efforts = slots.map((s, i) => (s.cardio ? cardio[i]!.effort : null));
    targetsText = slots.map((s, i) => (s.cardio ? cardio[i]!.target : null));
    if (slots.some((s) => s.strength && (s.cardio || s.second)) && a.timeSlot === "morning") notes.push(tx("plan:planEngine.onASharedDayDo"));
  }

  // Lay the sessions on weekdays; in an event week, nothing in the last two days before the event.
  const pattern = WEEKDAY_PATTERN[Math.max(1, Math.min(6, days.length))] ?? WEEKDAY_PATTERN[3]!;
  const usesOwnLabels = Boolean(info?.goalPlan);
  const placed = days.map((d, i) => ({ d, p: parts[i] ?? [], e: efforts[i] ?? null, t: targetsText[i] ?? null, weekday: usesOwnLabels ? WEEKDAYS.indexOf(d.dayLabel as (typeof WEEKDAYS)[number]) : pattern[i]! }));
  let kept = placed;
  if (event && mondayOf(event.date) === mondayOf(opts.today)) {
    const eventWeekday = (new Date(`${event.date}T00:00:00Z`).getUTCDay() + 6) % 7;
    kept = placed.filter((x) => x.weekday < eventWeekday - 2);
  }
  for (const x of kept) x.d.dayLabel = WEEKDAYS[x.weekday]!;
  for (const x of kept) if (!usesOwnLabels) x.d.estMinutes = x.p.reduce((n, p) => n + p.minutes, 0) || x.d.estMinutes;

  const time = SLOT_TIME[a.timeSlot];
  const rest = dayTargets(a, []);
  const week: EngineDay[] = WEEKDAYS.map((label, weekday) => {
    const x = kept.find((k) => k.weekday === weekday);
    if (!x) return { weekday, dayLabel: label, time, session: null, parts: [], effort: null, target: null, opens: null, targets: rest };
    const cardioOnly = x.p.length > 0 && x.p.every((p) => p.kind !== "strength");
    return { weekday, dayLabel: label, time, session: x.d, parts: x.p, effort: x.e, target: x.t, opens: cardioOnly && !usesOwnLabels ? gpsOf(x.d) : "logger", targets: dayTargets(a, x.p) };
  });
  const trainingDays = week.filter((d) => d.session);
  const avg = (k: keyof DailyTargets) => Math.round(trainingDays.reduce((n, d) => n + d.targets[k], 0) / Math.max(1, trainingDays.length));
  const training: DailyTargets = trainingDays.length
    ? { kcal: Math.round(avg("kcal") / 10) * 10, protein: avg("protein"), carbs: avg("carbs"), fat: avg("fat"), fibre: 30, sodium: 2800, potassium: 3500, waterMl: Math.round(avg("waterMl") / 50) * 50, caffeineCap: rest.caffeineCap, creatine: 5 }
    : rest;
  if (a.timeSlot === "evening") notes.push(tx("plan:planEngine.noCaffeineAfter1400"));
  if (a.age < 18) notes.push(tx("plan:planEngine.under18SessionsUpTo"));

  const sessions = kept.map((x) => x.d);
  const sets = weightedSets(sessions.flatMap((d) => d.exercises.filter((e) => exerciseById(e.id)?.type === "strength")));
  const programme: Programme = {
    id: event ? `engine-${event.id}-${event.date}` : `engine-${goal}-${a.days}`,
    goal: gymGoal(goal),
    name: info ? info.name : GOAL_LABELS[goal],
    daysPerWeek: sessions.length,
    deloadEvery,
    summary: phase ? tx("plan:planEngine.phase", { value: phase[0]!.toUpperCase(), phase: phase.slice(1) }) : deload ? tx("plan:planEngine.deloadSummary") : tx("plan:planEngine.addRepsBeforeAddingWeight"),
    days: sessions,
  };
  return {
    programme,
    sessionMinutes: a.sessionMinutes,
    week,
    targets: { training, rest },
    steps: event ? null : goal === "maintain" ? (a.activity === "sedentary" ? 7000 : 8000) : goal === "lean" ? 9000 : goal === "lose" ? (a.activity === "sedentary" ? 8000 : 10000) : null,
    phase,
    schedule,
    weekNumber,
    deload,
    volume: { band, sets: Object.fromEntries(PRIMARY_GROUPS.map((m) => [m, sets[m]])) },
    startLoads: startLoads(sessions, a.bestLifts),
    lengthNote: a.sessionMinutesChosen === false ? null : sessionLengthNote(sessions, a.sessionMinutes, volume < 1),
    notes,
  };
}

/** A deload week's programme summary, which is how the app knows the week is one. */
export const DELOAD_SUMMARY = () => tx("plan:planEngine.deloadSummary");
/** The deload summary in every language, so a plan made in one is still recognised after a switch. */
export const DELOAD_SUMMARIES = (): string[] => LANGUAGES.map((l) => translate(l.code, "plan:planEngine.deloadSummary"));

/** “Mon: Upper. Tue: rest.” for tests and the design document. */
export function weekLine(plan: EnginePlan): string {
  return plan.week.map((d) => `${d.dayLabel} ${d.session ? d.session.title : "rest"}`).join(", ");
}

/** The first planned session on or after a day, for “Your plan starts tomorrow”. */
export function firstSessionFrom(plan: EnginePlan, weekday: number): EngineDay | null {
  return plan.week.find((d) => d.weekday >= weekday && d.session) ?? null;
}

export { addDays };
