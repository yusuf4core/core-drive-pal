// The native onboarding flow: the answers a new member gives before they have an account, and the
// plan and 4 Cores targets built from them. Pure. The web demo's own steps live in onboarding.ts.
import { t, locale, formatDate } from "./i18n.ts";
import { goalLabel, type ActivityLevel, type DailyTargets, type GoalType, type Sex } from "./goals.ts";
import type { Dob } from "./data.ts";
import { ageBandDefaults, defaultPendingOnboarding, TRAINING_TIME_SLOTS, type PendingOnboarding, type TrainingTimeSlot } from "./onboarding.ts";
import { ACCOUNT_MIN_AGE, ageOn, parseDateOfBirth } from "./signup.ts";
import { availableSplits, DEFAULT_PLAN_PREFS, type PlanPreferences, type Split } from "./training-plan.ts";
import { isBodyResponse, type BodyResponse } from "./body-response.ts";
import { SLEEP_GOAL_HOURS, type CoreId } from "./cores.ts";
import { litresFigure } from "./water-units.ts";
import { knownLiftsFromForm, ONBOARDING_LIFTS, type KnownLiftForm } from "./muscle-map.ts";
import { eventDateError } from "./goal-phases.ts";
import { CM_PER_IN, KG_PER_LB, type HeightUnit, type WeightUnit } from "./units.ts";
import type { Programme } from "./programmes.ts";
import {
  buildEnginePlan,
  CARDIO_CHOICES,
  defaultPlanAnswers,
  EVENT_IDS,
  EVENT_SIZES,
  EVENTS,
  HIKE_LEVELS,
  INJURIES,
  RIDE_LEVELS,
  RUNNING_LEVELS,
  SESSION_LENGTHS,
  SWIM_LEVELS,
  type BestLift,
  type CardioChoice,
  type EngineGoal,
  type EnginePlan,
  type EventId,
  type EventLevel,
  type Injury,
  type PlanAnswers,
  type RunningLevel,
  type SessionLength,
  strengthBand,
  YOUTH_MAX_MINUTES,
} from "./plan-engine.ts";
import type { PlanGoal } from "./plan-nutrition.ts";

export type Experience = PlanPreferences["experience"];
export type InjuryAnswer = "no" | "yes";
export type Equipment = PlanPreferences["equipment"];

/** “Train for an event”: which event, its date as typed, and where the member is now. */
export type OnboardingEvent = { id: EventId; date: Dob; level: EventLevel };

export type OnboardingAnswers = Omit<PendingOnboarding, "goal"> & {
  /** One of the five goals, or Train for an event. Lose fat is not offered under 18 (goalsForAge). */
  goal: EngineGoal | null;
  event: OnboardingEvent | null;
  /** Session length in minutes. Not asked in onboarding: set from the goal until chosen on Fine-tune your plan. */
  sessionMinutes: SessionLength;
  /** Whether the member chose the session length. Until then it comes from the goal (defaultSessionMinutes). */
  sessionMinutesChosen: boolean;
  /** “Any injuries or pain?”: no, yes, or not answered yet. */
  injuryAnswer: InjuryAnswer | null;
  /** Where it hurts, only after Yes. Yes with none picked is finished on Fine-tune your plan. */
  injuries: Injury[];
  /** “Skip, work it out from my first sessions” on best lifts. */
  liftsSkipped: boolean;
  /** “Favourite cardio?” Run until the member picks one (as on main), which is saved even when they do not. */
  cardio: CardioChoice;
  /** Whether the member picked a cardio themself. Until then nothing is shown as picked and running is not asked. */
  cardioPicked: boolean;
  /** “How much do you run now?”, null until answered. */
  runningLevel: RunningLevel | null;
  experience: Experience | null;
  equipment: Equipment | null;
  sex: Sex | null;
  activity: ActivityLevel | null;
  /** “How does your body usually respond?”, optional. */
  bodyResponse: BodyResponse | null;
  /** Kept as typed, so a half-typed number survives a restart. */
  heightCm: string;
  weightKg: string;
  /** The first glass logged before the account exists, saved once it does. */
  firstDrinkDay: string | null;
  /** Which screen the member was on, so closing the app resumes there. */
  step: number;
  /** “Know your best lifts?”, optional. Kept as typed. Saved as known lifts: they fill the map but never earn XP. */
  bestLifts: KnownLiftForm;
  /** Questions the member skipped. Each one shows on Getting started until answered or dismissed. */
  skipped: SkippableStep[];
  /** “I don’t train yet” on How many days a week: 3 days (NOT_TRAINING_YET_DAYS), as if 3 had been picked. */
  notTrainingYet: boolean;
};

/** Every question but the birthday (the 16+ gate) can be skipped. The account and its health-data tick cannot. */
export const SKIPPABLE_STEPS = ["goal", "training", "experience", "cardio", "body", "lifts"] as const;
export type SkippableStep = (typeof SKIPPABLE_STEPS)[number];

/** Days a week and goal when either was skipped: a starter plan anyone can follow. */
export const STARTER_DAYS = 3;
export const STARTER_GOAL: EngineGoal = "maintain";
export const STARTER_NAME = () => t("plan:onboardingFlow.starterName");
/**
 * Onboarding in plain words (PR 121) is a proposal behind the app's `onboardingPlainWords` flag. Core never reads the
 * flag: anything whose words or rules differ takes `{ plain }`, and leaves it out for onboarding as it is on main.
 */
export type OnboardingWords = { plain?: boolean };

export const STARTER_LINE = (opts: OnboardingWords = {}) => t(opts.plain ? "plan:onboardingFlow.starterLinePlain" : "plan:onboardingFlow.starterLine");

export const EXPERIENCE_OPTIONS: ReadonlyArray<{ id: Experience; label: string; desc: string }> = [
  { id: "beginner", get label() { return t("plan:onboardingFlow.newToIt"); }, get desc() { return t("plan:onboardingFlow.underAYearOfRegular"); } },
  { id: "intermediate", get label() { return t("plan:onboardingFlow.someExperience"); }, get desc() { return t("plan:onboardingFlow.oneToThreeYearsComfortable"); } },
  { id: "advanced", get label() { return t("plan:onboardingFlow.experienced"); }, get desc() { return t("plan:onboardingFlow.threeYearsOrMoreOf"); } },
];

/** EXPERIENCE_OPTIONS in plain words (onboardingPlainWords). */
export const EXPERIENCE_OPTIONS_PLAIN: typeof EXPERIENCE_OPTIONS = [
  { id: "beginner", get label() { return t("plan:onboardingFlow.newToIt"); }, get desc() { return t("plan:onboardingFlow.neverOrUnderAYear"); } },
  { id: "intermediate", get label() { return t("plan:onboardingFlow.someExperience"); }, get desc() { return t("plan:onboardingFlow.oneToThreeYearsKnowGym"); } },
  { id: "advanced", get label() { return t("plan:onboardingFlow.experienced"); }, get desc() { return t("plan:onboardingFlow.threeYearsOrMoreToAPlan"); } },
];

export const EQUIPMENT_OPTIONS: ReadonlyArray<{ id: Equipment; label: string; desc: string }> = [
  { id: "gym", get label() { return t("plan:onboardingFlow.fullGym"); }, get desc() { return t("plan:onboardingFlow.barbellsMachinesAndCables"); } },
  { id: "dumbbells", get label() { return t("plan:onboardingFlow.homeDumbbells"); }, get desc() { return t("plan:onboardingFlow.aPairOfDumbbellsAnd"); } },
  { id: "bodyweight", get label() { return t("plan:onboardingFlow.bodyweightOnly"); }, get desc() { return t("plan:onboardingFlow.noKitNeeded"); } },
];

/** EQUIPMENT_OPTIONS in plain words (onboardingPlainWords). */
export const EQUIPMENT_OPTIONS_PLAIN: typeof EQUIPMENT_OPTIONS = [
  { id: "gym", get label() { return t("plan:onboardingFlow.fullGym"); }, get desc() { return t("plan:onboardingFlow.barbellsMachinesAndCablesPlain"); } },
  ...EQUIPMENT_OPTIONS.slice(1),
];

export const SEX_OPTIONS: ReadonlyArray<{ id: Sex; label: string }> = [
  { id: "female", get label() { return t("plan:onboardingFlow.female"); } },
  { id: "male", get label() { return t("plan:onboardingFlow.male"); } },
];

export const ACTIVITY_OPTIONS: ReadonlyArray<{ id: ActivityLevel; label: string }> = [
  { id: "sedentary", get label() { return t("plan:onboardingFlow.mostlySitting"); } },
  { id: "light", get label() { return t("plan:onboardingFlow.onMyFeetABit"); } },
  { id: "moderate", get label() { return t("plan:onboardingFlow.onMyFeetALot"); } },
  { id: "active", get label() { return t("plan:onboardingFlow.physicalJob"); } },
];

/** What a plan is built with when “How active are you day to day?” is left: On my feet a lot, as on main. */
export const UNPICKED_ACTIVITY: ActivityLevel = "moderate";

/**
 * The line under the activity chips while none is picked, naming what the plan will use, in that choice’s own words.
 * Null once one is picked.
 */
export function activityNote(a: Pick<OnboardingAnswers, "activity">): string | null {
  if (a.activity !== null) return null;
  const label = ACTIVITY_OPTIONS.find((o) => o.id === UNPICKED_ACTIVITY)?.label ?? "";
  return t("plan:onboardingFlow.activityNotPicked", { label });
}

/** Height and weight ranges the profile accepts. */
export const HEIGHT_RANGE_CM = [100, 250] as const;
export const WEIGHT_RANGE_KG = [30, 300] as const;

/**
 * The native flow has seven question screens, eight with an event (birthday, goal, training, experience, cardio,
 * about you, best lifts). The web demo asks three (see ONBOARDING_QUESTION_COUNT).
 */
export const NATIVE_QUESTION_COUNT = 7;

/** On the first screen. Never says it stays free forever. */
export const FREE_LINE = () => t("plan:onboardingFlow.freeLine");

/** Session length until the member chooses one: 45 to 60 minutes by goal, never over 60 for under 18s. */
export function defaultSessionMinutes(goal: EngineGoal | null, age: number): SessionLength {
  const byGoal: SessionLength = goal === "build" || goal === "perform" || goal === "event" ? 60 : 45;
  return age < 18 ? (Math.min(YOUTH_MAX_MINUTES, byGoal) as SessionLength) : byGoal;
}

/** The session length a plan is built with: the member's choice, or the goal's default. Capped at 60 under 18. */
export function effectiveSessionMinutes(a: Pick<OnboardingAnswers, "goal" | "sessionMinutes" | "sessionMinutesChosen">, age: number): SessionLength {
  const m = a.sessionMinutesChosen ? a.sessionMinutes : defaultSessionMinutes(a.goal, age);
  return (age < 18 ? Math.min(YOUTH_MAX_MINUTES, m) : m) as SessionLength;
}

export function defaultOnboardingAnswers(): OnboardingAnswers {
  return {
    ...defaultPendingOnboarding(),
    goal: null,
    event: null,
    sessionMinutes: 60,
    sessionMinutesChosen: false,
    injuryAnswer: null,
    injuries: [],
    liftsSkipped: false,
    cardio: "run",
    cardioPicked: false,
    runningLevel: null,
    experience: null,
    equipment: null,
    sex: null,
    activity: null,
    bodyResponse: null,
    heightCm: "",
    weightKg: "",
    firstDrinkDay: null,
    step: 0,
    bestLifts: {},
    skipped: [],
    notTrainingYet: false,
  };
}

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
const pickOrNull = <T extends string>(value: unknown, allowed: readonly T[]): T | null =>
  typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
const text = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max) : "");
const digits = (value: unknown, max: number): string => text(value, 64).replace(/\D/g, "").slice(0, max);

/** Reads saved answers back, dropping anything malformed, so a bad or old save never breaks the flow. */
export function restoreOnboardingAnswers(raw: unknown): OnboardingAnswers {
  const base = defaultOnboardingAnswers();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const dob = (r["dob"] && typeof r["dob"] === "object" ? r["dob"] : {}) as Record<string, unknown>;
  const days = Number(r["trainingDays"]);
  const step = Number(r["step"]);
  const goals: EngineGoal[] = ["build", "lean", "perform", "maintain", "lose", "event"];
  const splits: Split[] = ["auto", "full-body", "upper-lower", "ppl", "ppl2", "arnold", "bro", "hybrid"];
  const trainingDays = Number.isInteger(days) && days >= 2 && days <= 6 ? days : base.trainingDays;
  const split = pickOrNull(r["split"], splits);
  return {
    ...base,
    dob: { d: digits(dob["d"], 2), m: digits(dob["m"], 2), y: digits(dob["y"], 4) },
    goal: pickOrNull(r["goal"], goals),
    event: restoreEvent(r["event"]),
    sessionMinutes: SESSION_LENGTHS.includes(Number(r["sessionMinutes"]) as SessionLength) ? (Number(r["sessionMinutes"]) as SessionLength) : base.sessionMinutes,
    sessionMinutesChosen: r["sessionMinutesChosen"] === true,
    injuryAnswer: pickOrNull(r["injuryAnswer"], ["no", "yes"] as const),
    injuries: Array.isArray(r["injuries"]) ? INJURIES.filter((i) => (r["injuries"] as unknown[]).includes(i)) : [],
    liftsSkipped: r["liftsSkipped"] === true,
    cardio: pick(r["cardio"], CARDIO_CHOICES, base.cardio),
    // Saved before this was kept: anything but the Run default, or a running level, was picked by the member.
    cardioPicked: r["cardioPicked"] === true || (r["cardioPicked"] === undefined && ((typeof r["cardio"] === "string" && r["cardio"] !== base.cardio) || pickOrNull(r["runningLevel"], RUNNING_LEVELS) !== null)),
    runningLevel: pickOrNull(r["runningLevel"], RUNNING_LEVELS),
    trainingDays,
    ...(split && availableSplits(trainingDays).some((s) => s.id === split) ? { split } : {}),
    timeSlot: pick(r["timeSlot"], TRAINING_TIME_SLOTS.map((s) => s.id), base.timeSlot),
    inviteCode: typeof r["inviteCode"] === "string" && r["inviteCode"] ? text(r["inviteCode"], 64) : null,
    canCode: null,
    firstDrinkLogged: r["firstDrinkLogged"] === true,
    healthConsent: r["healthConsent"] === true,
    marketingConsent: r["marketingConsent"] === true,
    experience: pickOrNull(r["experience"], EXPERIENCE_OPTIONS.map((o) => o.id)),
    equipment: pickOrNull(r["equipment"], EQUIPMENT_OPTIONS.map((o) => o.id)),
    sex: pickOrNull(r["sex"], SEX_OPTIONS.map((o) => o.id)),
    activity: pickOrNull(r["activity"], ["sedentary", "light", "moderate", "active", "athlete"] as const),
    bodyResponse: isBodyResponse(r["bodyResponse"]) ? r["bodyResponse"] : null,
    heightCm: text(r["heightCm"], 5).replace(/[^\d.]/g, ""),
    weightKg: text(r["weightKg"], 5).replace(/[^\d.]/g, ""),
    bestLifts: restoreBestLifts(r["bestLifts"]),
    skipped: Array.isArray(r["skipped"]) ? SKIPPABLE_STEPS.filter((x) => (r["skipped"] as unknown[]).includes(x)) : [],
    notTrainingYet: r["notTrainingYet"] === true && trainingDays === NOT_TRAINING_YET_DAYS,
    firstDrinkDay: typeof r["firstDrinkDay"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r["firstDrinkDay"]) ? r["firstDrinkDay"] : null,
    step: Number.isInteger(step) && step >= 0 && step < ONBOARDING_STEPS.length ? step : 0,
  };
}

export type BirthdayVerdict = { ok: true; dateOfBirth: string; age: number } | { ok: false; underAge: boolean; error: string };

/** The birthday question: a real date, and 16 or over (the database refuses younger members). */
export function checkBirthday(dob: PendingOnboarding["dob"], today: Date = new Date()): BirthdayVerdict {
  const dateOfBirth = parseDateOfBirth(dob.d, dob.m, dob.y);
  if (!dateOfBirth) return { ok: false, underAge: false, error: t("plan:onboardingFlow.enterARealDateDd") };
  const age = ageOn(dateOfBirth, today);
  if (age > 110) return { ok: false, underAge: false, error: t("plan:onboardingFlow.checkTheYear") };
  if (age < ACCOUNT_MIN_AGE) return { ok: false, underAge: true, error: t("plan:onboardingFlow.n4coreIsForAgesAnd", { ACCOUNT_MIN_AGE }) };
  return { ok: true, dateOfBirth, age };
}

export type BodyStatsVerdict =
  | { ok: true; heightCm: number | null; weightKg: number | null }
  | { ok: false; errors: Partial<Record<"sex" | "heightCm" | "weightKg", string>> };

/** The units the member typed height and weight in, and the feet and inches as typed (they are saved in cm). */
export type BodyStatsUnits = { height?: HeightUnit; weight?: WeightUnit; ftIn?: { ft: string; in: string } };

/** The height range in feet and inches, rounded inwards so every height it allows is in range. */
export function heightRangeFtIn(): { from: { ft: number; in: number }; to: { ft: number; in: number } } {
  const inches = (cm: number, round: (n: number) => number) => round(cm / CM_PER_IN);
  const split = (n: number) => ({ ft: Math.floor(n / 12), in: n % 12 });
  return { from: split(inches(HEIGHT_RANGE_CM[0], Math.ceil)), to: split(inches(HEIGHT_RANGE_CM[1], Math.floor)) };
}

/**
 * Sex is needed for the energy maths. Height and weight are optional, but must be in range when given. A mistake is
 * said in the units the member typed in: feet and inches (with inches over 11 said on their own), or pounds.
 */
export function checkBodyStats(a: Pick<OnboardingAnswers, "sex" | "heightCm" | "weightKg">, units: BodyStatsUnits = {}, opts: OnboardingWords = {}): BodyStatsVerdict {
  const errors: Partial<Record<"sex" | "heightCm" | "weightKg", string>> = {};
  if (!a.sex) errors.sex = t(opts.plain ? "plan:onboardingFlow.chooseOneItSetsYourPlain" : "plan:onboardingFlow.chooseOneItSetsYour");
  const height = a.heightCm.trim() ? Number(a.heightCm) : null;
  const weight = a.weightKg.trim() ? Number(a.weightKg) : null;
  const ftIn = units.height === "ft-in";
  if (ftIn && units.ftIn && Number(units.ftIn.in || 0) > 11) {
    errors.heightCm = t("plan:onboardingFlow.inchesGoFrom0To11");
  } else if (height !== null && !(Number.isFinite(height) && height >= HEIGHT_RANGE_CM[0] && height <= HEIGHT_RANGE_CM[1])) {
    if (ftIn) {
      const r = heightRangeFtIn();
      errors.heightCm = t("plan:onboardingFlow.enterAHeightFromToFtIn", { fromFt: r.from.ft, fromIn: r.from.in, toFt: r.to.ft, toIn: r.to.in });
    } else {
      errors.heightCm = t("plan:onboardingFlow.enterAHeightFromTo", { value: HEIGHT_RANGE_CM[0], value2: HEIGHT_RANGE_CM[1] });
    }
  }
  if (weight !== null && !(Number.isFinite(weight) && weight >= WEIGHT_RANGE_KG[0] && weight <= WEIGHT_RANGE_KG[1])) {
    errors.weightKg = units.weight === "lb"
      ? t("plan:onboardingFlow.enterAWeightFromToLb", { value: Math.ceil(WEIGHT_RANGE_KG[0] / KG_PER_LB), value2: Math.floor(WEIGHT_RANGE_KG[1] / KG_PER_LB) })
      : t("plan:onboardingFlow.enterAWeightFromTo", { value: WEIGHT_RANGE_KG[0], value2: WEIGHT_RANGE_KG[1] });
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, heightCm: height === null ? null : Math.round(height * 10) / 10, weightKg: weight === null ? null : Math.round(weight * 10) / 10 };
}

export type CoreTarget = { id: CoreId; name: string; target: string; detail: string };

/** The goal saved on the profile: an event plan is scored as Get fitter for sport, and under 18s never cut. */
export type ProfileGoal = PlanGoal;

export type OnboardingResult = {
  age: number;
  /** For the profile. */
  goal: ProfileGoal;
  intro: string;
  /** This week's sessions, to save as the active plan. */
  plan: Programme;
  /** The gym plan's settings, kept with the plan so edits and event plans start from them. */
  preferences: PlanPreferences;
  /** The answers the engine used, saved with the plan so it can be built again each week. */
  answers: PlanAnswers;
  engine: EnginePlan;
  /** Targets on a training day. */
  targets: DailyTargets;
  week: Array<{ dayLabel: string; title: string; time: string; minutes: number; target: string | null }>;
  cores: CoreTarget[];
  /** Goal or days were skipped: the plan is named Starter plan until both are answered. */
  starter: boolean;
};

/**
 * A weekday as one letter (M T W T F S S), for when its short name ("Mon") would wrap at large text sizes.
 * Anything that is not a weekday's short or full name comes back as it was.
 */
export function weekdayLetter(label: string): string {
  return /^(mon|tue|wed|thu|fri|sat|sun)/i.test(label.trim()) ? label.trim()[0]!.toUpperCase() : label;
}

/** Plan preferences from the answers. Under 18s keep sessions to 60 minutes, as the plan settings do. */
export function onboardingPlanPreferences(a: Pick<OnboardingAnswers, "split" | "experience" | "equipment"> & Partial<Pick<OnboardingAnswers, "goal" | "sessionMinutes" | "sessionMinutesChosen" | "injuries">>, age: number): PlanPreferences {
  const minutes = a.sessionMinutes === undefined ? DEFAULT_PLAN_PREFS.minutes : effectiveSessionMinutes({ goal: a.goal ?? null, sessionMinutes: a.sessionMinutes, sessionMinutesChosen: a.sessionMinutesChosen ?? true }, age);
  return {
    ...DEFAULT_PLAN_PREFS,
    split: a.split ?? "auto",
    experience: a.experience ?? DEFAULT_PLAN_PREFS.experience,
    equipment: a.equipment ?? DEFAULT_PLAN_PREFS.equipment,
    minutes: age < 18 ? Math.min(60, minutes) : minutes,
    injuries: (a.injuries ?? []).filter((i): i is "shoulder" | "knee" | "lower-back" => i === "shoulder" || i === "knee" || i === "lower-back"),
  };
}

const iso = (d: Dob): string => `${d.y.padStart(4, "0")}-${d.m.padStart(2, "0")}-${d.d.padStart(2, "0")}`;
const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The event date as typed, checked: at least 2 weeks and at most a year away. */
export function checkEventDate(e: OnboardingEvent | null, today: Date = new Date()): { ok: true; date: string } | { ok: false; error: string } {
  if (!e) return { ok: false, error: t("plan:onboardingFlow.chooseAnEvent") };
  const date = iso(e.date);
  const error = eventDateError(date, dayKey(today));
  return error ? { ok: false, error } : { ok: true, date };
}

/** The best lifts typed in, as the engine takes them. Rows with a mistake are left out. */
function bestLiftsOf(form: KnownLiftForm): PlanAnswers["bestLifts"] {
  const out: PlanAnswers["bestLifts"] = {};
  for (const l of knownLiftsFromForm(form).lifts) {
    const row = form[l.lift];
    const lift: BestLift = { kg: l.weightKg, reps: l.reps, ...(row?.exerciseId ? { exerciseId: row.exerciseId } : {}) };
    out[l.lift] = lift;
  }
  return out;
}

/** The engine's answers from onboarding's, or null when the birthday or event date does not check out. */
export function engineAnswers(a: OnboardingAnswers, today: Date = new Date()): PlanAnswers | null {
  const birthday = checkBirthday(a.dob, today);
  if (!birthday.ok) return null;
  const stats = checkBodyStats(a);
  let event: PlanAnswers["event"] = null;
  if (a.goal === "event") {
    const date = checkEventDate(a.event, today);
    if (!date.ok || !a.event) return null;
    event = { id: a.event.id, date: date.date, level: a.event.level };
  }
  const base = defaultPlanAnswers();
  const goal = a.goal ?? STARTER_GOAL;
  return {
    ...base,
    goal: goal === "lose" && birthday.age < 18 ? "maintain" : goal,
    event,
    experience: a.experience ?? base.experience,
    days: a.skipped.includes("training") ? STARTER_DAYS : a.trainingDays,
    sessionMinutes: effectiveSessionMinutes(a, birthday.age),
    sessionMinutesChosen: a.sessionMinutesChosen,
    timeSlot: a.timeSlot ?? base.timeSlot,
    equipment: a.equipment ?? base.equipment,
    sex: a.sex ?? "male",
    age: birthday.age,
    heightCm: stats.ok ? stats.heightCm : null,
    weightKg: stats.ok ? stats.weightKg : null,
    activity: a.activity ?? UNPICKED_ACTIVITY,
    bodyResponse: a.bodyResponse,
    bestLifts: bestLiftsOf(a.bestLifts ?? {}),
    runningLevel: a.runningLevel ?? base.runningLevel,
    injuries: a.injuryAnswer === "no" ? [] : [...a.injuries],
    cardio: a.cardio,
  };
}

/** The goal as the profile keeps it. */
export function profileGoalOf(a: Pick<PlanAnswers, "goal" | "age">): ProfileGoal {
  if (a.goal === "event") return "perform";
  if (a.goal === "lose" && a.age < 18) return "maintain";
  return a.goal;
}

const GOAL_PHRASE: Record<PlanGoal, string> = { get build() { return t("plan:onboardingFlow.buildingMuscle"); }, get perform() { return t("plan:onboardingFlow.gettingFitterForSport"); }, get maintain() { return t("plan:onboardingFlow.moreEnergy"); }, get lean() { return t("plan:onboardingFlow.betterRecovery"); }, get lose() { return t("plan:onboardingFlow.losingFat"); } };

/** In plain words, what the plan is built for, said once: the reveal shows this line on its own, not after the goal’s name. */
const GOAL_PHRASE_PLAIN: Record<PlanGoal, string> = { get build() { return t("plan:onboardingFlow.introBuild"); }, get perform() { return t("plan:onboardingFlow.introPerform"); }, get maintain() { return t("plan:onboardingFlow.introMaintain"); }, get lean() { return t("plan:onboardingFlow.introLean"); }, get lose() { return t("plan:onboardingFlow.introLose"); } };

/**
 * The plan and 4 Cores targets shown before the account step, and saved once it exists. `plain` changes only the
 * words (intro and the 4 Cores lines) and rounds the minutes shown to 5: the plan, targets and week are the same.
 */
export function buildOnboardingResult(a: OnboardingAnswers, today: Date = new Date(), opts: { startDate?: string } & OnboardingWords = {}): OnboardingResult | null {
  const answers = engineAnswers(a, today);
  if (!answers) return null;
  const engine = buildEnginePlan(answers, { today: dayKey(today), ...(opts.startDate ? { startDate: opts.startDate } : {}) });
  const starter = isStarterPlan(a);
  const plan = starter ? { ...engine.programme, name: STARTER_NAME() } : engine.programme;
  const targets = engine.targets.training;
  const goal = profileGoalOf(answers);
  const sessions = engine.week.filter((d) => d.session);
  const plain = opts.plain === true;
  const averageMinutes = sessions.reduce((n, d) => n + d.session!.estMinutes, 0) / Math.max(1, sessions.length);
  // In plain words, to the nearest 5 minutes, as session lengths read everywhere else (sessionLengthLabel).
  const sessionMinutes = plain ? Math.max(5, Math.round(averageMinutes / 5) * 5) : Math.round(averageMinutes);
  const eventName = answers.event ? EVENTS[answers.event.id].name.toLowerCase() : "";
  const what = answers.event
    ? t(plain ? "plan:onboardingFlow.introEvent" : "plan:onboardingFlow.your", { name: eventName })
    : (plain ? GOAL_PHRASE_PLAIN : GOAL_PHRASE)[goal];
  const steps = engine.steps ? `, plus ${engine.steps.toLocaleString(locale())} steps a day` : "";
  return {
    age: answers.age,
    goal,
    intro: starter
      ? t("plan:onboardingFlow.starterLineSentence", { line: STARTER_LINE({ plain }) })
      : t(plain ? "plan:onboardingFlow.builtForDaysAWeekPlain" : "plan:onboardingFlow.builtForDaysAWeek", { what, days: plan.days.length }),
    starter,
    plan,
    preferences: onboardingPlanPreferences(a, answers.age),
    answers,
    engine,
    targets,
    week: sessions.map((d) => ({ dayLabel: d.dayLabel, title: d.session!.title, time: d.time, minutes: d.session!.estMinutes, target: d.target })),
    cores: [
      { id: "energy", name: t("plan:onboardingFlow.energy"), target: t("plan:onboardingFlow.kcal", { kcal: targets.kcal.toLocaleString(locale()) }), detail: t(plain ? "plan:onboardingFlow.onTrainingDaysWithProtein" : "plan:onboardingFlow.gProteinOnTrainingDays", { protein: targets.protein }) },
      { id: "performance", name: t("plan:onboardingFlow.performance"), target: t("plan:onboardingFlow.sessionsAWeek", { days: plan.days.length }), detail: t("plan:onboardingFlow.aboutMinEach", { sessionMinutes, steps }) },
      { id: "hydration", name: t("plan:onboardingFlow.hydration"), target: t("plan:onboardingFlow.lADay", { litres: litresFigure(targets.waterMl) }), detail: t(plain ? "plan:onboardingFlow.waterAnd4coreCansBothCount" : "plan:onboardingFlow.waterAndCansBothCount") },
      { id: "recovery", name: t("plan:onboardingFlow.recovery"), target: t("plan:onboardingFlow.hSleep", { SLEEP_GOAL_HOURS }), detail: t(plain ? "plan:onboardingFlow.plusAQuickSleepCheck" : "plan:onboardingFlow.plusADailyReadinessCheck") },
    ],
  };
}

/** Whether the marketing checkbox shows on Save your progress. */
export function showMarketingConsent(age: number): boolean {
  return !ageBandDefaults(age).hideMarketingCheckbox;
}

/**
 * Order of the native onboarding screens. Index is the saved `step`. "sessions" (session length) is no longer shown:
 * it stays in the list so a step saved by an older version still opens the same screen.
 */
export const ONBOARDING_STEPS = ["welcome", "birthday", "goal", "event", "training", "experience", "sessions", "cardio", "body", "lifts", "plan", "first-log", "save", "check-email"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

const QUESTIONS: readonly OnboardingStep[] = ["birthday", "goal", "event", "training", "experience", "cardio", "body", "lifts"];

/**
 * Whether a step is shown for these answers: the event step only after Train for an event. Never session length or the
 * first glass of water (now on Getting started): both stay in the list so a saved step index still opens the same screen.
 */
export function stepShown(step: OnboardingStep, a: Pick<OnboardingAnswers, "goal">): boolean {
  if (step === "sessions" || step === "first-log") return false;
  return step !== "event" || a.goal === "event";
}

/** The step after this one, skipping any not shown. */
export function nextStep(index: number, a: Pick<OnboardingAnswers, "goal">): number {
  let i = index + 1;
  while (i < ONBOARDING_STEPS.length - 1 && !stepShown(ONBOARDING_STEPS[i]!, a)) i++;
  return Math.min(i, ONBOARDING_STEPS.length - 1);
}

/** The step before this one, skipping any not shown. */
export function previousStep(index: number, a: Pick<OnboardingAnswers, "goal">): number {
  let i = index - 1;
  while (i > 0 && !stepShown(ONBOARDING_STEPS[i]!, a)) i--;
  return Math.max(0, i);
}

/** Which question number a step is, or null for screens that are not questions. */
export function questionNumber(step: OnboardingStep, a: Pick<OnboardingAnswers, "goal"> = { goal: null }): number | null {
  const shown = QUESTIONS.filter((q) => stepShown(q, a));
  const n = shown.indexOf(step);
  return n === -1 ? null : n + 1;
}

/** How many question screens these answers show: 7, or 8 with an event. */
export function questionTotal(a: Pick<OnboardingAnswers, "goal"> = { goal: null }): number {
  return QUESTIONS.filter((q) => stepShown(q, a)).length;
}

/** “Step 3 of 7” on a question screen, or null on any other. */
export function stepLabel(step: OnboardingStep, a: Pick<OnboardingAnswers, "goal">): string | null {
  const n = questionNumber(step, a);
  return n === null ? null : t("plan:onboardingFlow.stepOf", { n, questionTotal: questionTotal(a) });
}

/**
 * Whether a question has an answer, so its Continue button can be used. Choosing an option never moves
 * on by itself. Training starts answered (split, days and time have defaults), and height and weight
 * are optional. Values are still checked on Continue (checkBirthday, checkBodyStats).
 *
 * In plain words (`plain`): the birthday also waits while dobProblem has a line, and cardio waits for a running level
 * only when the member picked Run (runningLevelRequired). `canSkip: false` is a screen with no Skip (answering from
 * Getting started), where a running question that shows must be answered. Without `plain`, the rules are main's.
 */
export function canContinue(step: OnboardingStep, a: OnboardingAnswers, opts: { canSkip?: boolean } & OnboardingWords = {}): boolean {
  switch (step) {
    case "birthday":
      return a.dob.d.length > 0 && a.dob.m.length > 0 && a.dob.y.length === 4 && (!opts.plain || dobProblem(a.dob) === null);
    case "goal":
      return a.goal !== null;
    case "event":
      return a.event !== null && a.event.date.d.length > 0 && a.event.date.m.length > 0 && a.event.date.y.length === 4;
    case "cardio":
      return opts.plain ? !runningLevelRequired(a, opts) || a.runningLevel !== null : a.runningLevel !== null;
    case "training":
      return a.trainingDays >= 2 && a.trainingDays <= 6 && Boolean(a.timeSlot);
    case "experience":
      return a.experience !== null && a.equipment !== null && a.injuryAnswer !== null;
    case "body":
      return a.sex !== null;
    default:
      return true;
  }
}

/** Which skippable question a step belongs to. Skipping the event step skips the goal: an event needs its date. */
export function skippableOf(step: OnboardingStep): SkippableStep | null {
  if (step === "event") return "goal";
  return (SKIPPABLE_STEPS as readonly string[]).includes(step) ? (step as SkippableStep) : null;
}

/** Whether a step has a Skip: every question but the birthday. */
export function canSkip(step: OnboardingStep): boolean {
  return skippableOf(step) !== null;
}

const withSkipped = (list: readonly SkippableStep[], s: SkippableStep): SkippableStep[] => SKIPPABLE_STEPS.filter((x) => x === s || list.includes(x));

/** The answers after Skip: that question's answers cleared and the question marked skipped. */
export function skipStep(step: OnboardingStep, a: Pick<OnboardingAnswers, "skipped">): Partial<OnboardingAnswers> {
  const which = skippableOf(step);
  if (!which) return {};
  const skipped = withSkipped(a.skipped, which);
  switch (which) {
    case "goal":
      return { goal: null, event: null, skipped };
    case "training":
      return { trainingDays: STARTER_DAYS, split: "auto", timeSlot: "evening", notTrainingYet: false, skipped };
    case "experience":
      return { experience: null, equipment: null, injuryAnswer: null, injuries: [], skipped };
    case "cardio":
      return { runningLevel: null, cardioPicked: false, skipped };
    case "body":
      return { sex: null, heightCm: "", weightKg: "", activity: null, bodyResponse: null, skipped };
    case "lifts":
      return { bestLifts: {}, liftsSkipped: true, skipped };
  }
}

/** The answers once a question is answered: no longer skipped. */
export function answerStep(step: OnboardingStep, a: Pick<OnboardingAnswers, "skipped">): Partial<OnboardingAnswers> {
  const which = skippableOf(step);
  if (!which || !a.skipped.includes(which)) return {};
  return { skipped: a.skipped.filter((x) => x !== which) };
}

/**
 * Plan answers' change, as the rebuild takes it: a goal or days a week picked there answers that question, so it comes
 * off the skipped list (answerStep, as Getting started does) and the plan is built from it, not as the Starter plan.
 */
export function planAnswersChange(saved: Pick<OnboardingAnswers, "skipped">, edit: Partial<OnboardingAnswers>): Partial<OnboardingAnswers> {
  let now: Pick<OnboardingAnswers, "skipped"> = saved;
  if (edit.goal !== undefined) now = { ...now, ...answerStep("goal", now) };
  if (edit.trainingDays !== undefined) now = { ...now, ...answerStep("training", now) };
  return now.skipped === saved.skipped ? edit : { ...edit, skipped: now.skipped };
}

/** Goal or days a week skipped: More energy, 3 days a week (under 18 rules still apply), named Starter plan. */
export function isStarterPlan(a: Pick<OnboardingAnswers, "goal" | "skipped">): boolean {
  return a.goal === null || a.skipped.includes("goal") || a.skipped.includes("training");
}

/**
 * What a rebuilt plan is for, named as the member chose it (Plan answers' toast, planRebuiltLine): the Starter plan
 * when a goal or the days were skipped, the event's generic name when they train for one (the profile keeps that as
 * Get fitter for sport), otherwise the goal the profile kept (an under 18's Lose fat is kept as More energy).
 */
export function rebuiltPlanName(a: Pick<OnboardingAnswers, "goal" | "event" | "skipped">, profileGoal: ProfileGoal): string {
  if (isStarterPlan(a)) return STARTER_NAME();
  if (a.goal === "event" && a.event) return EVENTS[a.event.id].name;
  return goalLabel(profileGoal);
}

/** Saved profile fields, as far as a plan needs them. */
export type ProfileForPlan = {
  date_of_birth: string;
  goal: GoalType | "lose" | null;
  experience: OnboardingAnswers["experience"];
  equipment: OnboardingAnswers["equipment"];
  training_days: number | null;
  sex: OnboardingAnswers["sex"];
  activity: OnboardingAnswers["activity"];
  height_cm: number | null;
  weight_kg: number | null;
  body_response?: string | null;
};

/**
 * Answers rebuilt from a saved profile, so a plan can be made again when the answers kept on the
 * phone are gone (another phone, or a save that failed part way). Null if the birthday is unreadable.
 */
export function answersFromProfile(p: ProfileForPlan, timeSlot: OnboardingAnswers["timeSlot"] | null, saved: unknown = null): OnboardingAnswers | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.date_of_birth);
  if (!m) return null;
  const base = defaultOnboardingAnswers();
  const days = p.training_days !== null && p.training_days >= 2 && p.training_days <= 6 ? p.training_days : base.trainingDays;
  const a: OnboardingAnswers = {
    ...base,
    dob: { d: m[3]!, m: m[2]!, y: m[1]! },
    goal: p.goal,
    experience: p.experience,
    equipment: p.equipment,
    trainingDays: days,
    timeSlot: timeSlot ?? base.timeSlot,
    sex: p.sex,
    activity: p.activity,
    bodyResponse: isBodyResponse(p.body_response) ? p.body_response : null,
    heightCm: p.height_cm !== null ? String(p.height_cm) : "",
    weightKg: p.weight_kg !== null ? String(p.weight_kg) : "",
    healthConsent: true,
    ...savedEngineAnswers(saved),
    // Cardio was answered in onboarding unless it was skipped (skipStep below clears this).
    cardioPicked: true,
  };
  // The profile keeps the starter values a skipped question was saved with. Show the question unanswered again.
  return a.skipped.reduce((out, step) => ({ ...out, ...skipStep(step, out) }), a);
}

/** What the engine needs that the profile does not keep: saved with the plan (plans.preferences.engine). */
export type SavedEngineAnswers = Pick<
  OnboardingAnswers,
  "goal" | "event" | "sessionMinutes" | "sessionMinutesChosen" | "injuryAnswer" | "injuries" | "liftsSkipped" | "cardio" | "runningLevel" | "bestLifts" | "skipped"
>;

export function engineAnswersToSave(a: OnboardingAnswers): SavedEngineAnswers {
  return {
    goal: a.goal,
    event: a.event,
    sessionMinutes: a.sessionMinutes,
    sessionMinutesChosen: a.sessionMinutesChosen,
    injuryAnswer: a.injuryAnswer,
    injuries: a.injuries,
    liftsSkipped: a.liftsSkipped,
    cardio: a.cardio,
    runningLevel: a.runningLevel,
    bestLifts: a.bestLifts,
    skipped: a.skipped,
  };
}

/** Reads saved engine answers back, dropping anything malformed. Only fields present come back. */
export function savedEngineAnswers(raw: unknown): Partial<SavedEngineAnswers> {
  if (!raw || typeof raw !== "object") return {};
  const r = restoreOnboardingAnswers(raw);
  const has = (k: string) => k in (raw as Record<string, unknown>);
  return {
    ...(has("goal") && r.goal ? { goal: r.goal } : {}),
    ...(has("event") ? { event: r.event } : {}),
    ...(has("sessionMinutes") ? { sessionMinutes: r.sessionMinutes } : {}),
    // Plans saved before these were asked: the session length was chosen, injuries were ticked or not, nothing skipped.
    ...(has("sessionMinutes") ? { sessionMinutesChosen: has("sessionMinutesChosen") ? r.sessionMinutesChosen : true } : {}),
    ...(has("injuryAnswer") ? { injuryAnswer: r.injuryAnswer } : has("injuries") ? { injuryAnswer: r.injuries.length ? "yes" : "no" } : {}),
    ...(has("liftsSkipped") ? { liftsSkipped: r.liftsSkipped } : {}),
    ...(has("injuries") ? { injuries: r.injuries } : {}),
    ...(has("cardio") ? { cardio: r.cardio } : {}),
    ...(has("runningLevel") ? { runningLevel: r.runningLevel } : {}),
    ...(has("bestLifts") ? { bestLifts: r.bestLifts } : {}),
    ...(has("skipped") ? { skipped: r.skipped } : {}),
  };
}

export type SignedInStep = "reset-password" | "profile" | "plan" | "username" | "join" | "home";

/**
 * Where a signed-in member belongs, checked on every launch so a sign-up that stopped part way
 * carries on from the first unfinished step: a new password after a reset code, then the profile (a new Google or
 * Apple account finishes it through onboarding), then the plan, then the username, then an invited group, then Today.
 */
export function nextSignedInStep(s: { recovering: boolean; hasProfile: boolean; hasPlan: boolean; hasUsername: boolean; usernameLater?: boolean; pendingInvite: boolean }): SignedInStep {
  if (s.recovering) return "reset-password";
  if (!s.hasProfile) return "profile";
  if (!s.hasPlan) return "plan";
  // Skip on the username step puts it on Getting started instead.
  if (!s.hasUsername && !s.usernameLater) return "username";
  if (s.pendingInvite) return "join";
  return "home";
}

/** A read the root layout needs before it chooses a screen (the profile, the plan): did its latest try fail, and is an earlier answer kept on the phone. */
export type SignedInRead = { failed: boolean; kept: boolean };

/**
 * Whether the signed-in reads failed with nothing to go on, so the layout shows its error screen with Try again.
 * A failed refresh with an earlier answer kept (no signal, or the server out of reach) is not a failure: the member
 * keeps the app as it was, with what was last loaded, and the read tries again on its own.
 */
export function signedInLookupFailed(reads: readonly SignedInRead[]): boolean {
  return reads.some((r) => r.failed && !r.kept);
}

function restoreBestLifts(raw: unknown): KnownLiftForm {
  if (!raw || typeof raw !== "object") return {};
  const out: KnownLiftForm = {};
  for (const lift of ONBOARDING_LIFTS) {
    const row = (raw as Record<string, unknown>)[lift] as Record<string, unknown> | undefined;
    if (!row || typeof row !== "object") continue;
    const exerciseId = typeof row["exerciseId"] === "string" ? text(row["exerciseId"], 64) : "";
    out[lift] = { weight: text(row["weight"], 6).replace(/[^\d.,]/g, ""), reps: digits(row["reps"], 2), ...(exerciseId ? { exerciseId } : {}) };
  }
  return out;
}

function restoreEvent(raw: unknown): OnboardingEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = pickOrNull(r["id"], EVENT_IDS);
  if (!id) return null;
  const date = (r["date"] && typeof r["date"] === "object" ? r["date"] : {}) as Record<string, unknown>;
  const l = (r["level"] && typeof r["level"] === "object" ? r["level"] : {}) as Record<string, unknown>;
  const race = l["raceTime"] as { km?: unknown; seconds?: unknown } | null | undefined;
  const km = Number(race?.km);
  const seconds = Number(race?.seconds);
  const level: EventLevel = {
    ...(race && km > 0 && km <= 100 && seconds > 0 && seconds < 86400 ? { raceTime: { km, seconds } } : {}),
    ...(pickOrNull(l["ride"], RIDE_LEVELS) ? { ride: pickOrNull(l["ride"], RIDE_LEVELS) } : {}),
    ...(pickOrNull(l["swim"], SWIM_LEVELS) ? { swim: pickOrNull(l["swim"], SWIM_LEVELS) } : {}),
    ...(pickOrNull(l["hike"], HIKE_LEVELS) ? { hike: pickOrNull(l["hike"], HIKE_LEVELS) } : {}),
    ...(pickOrNull(l["size"], EVENT_SIZES) ? { size: pickOrNull(l["size"], EVENT_SIZES) } : {}),
    ...(l["multiDay"] === true ? { multiDay: true } : {}),
  };
  return { id, date: { d: digits(date["d"], 2), m: digits(date["m"], 2), y: digits(date["y"], 4) }, level };
}

// ---------------------------------------------------------------- Plans the engine made

/** The engine's setup, kept in plans.preferences next to the gym plan's settings: the answers and the plan's first day. */
export type EnginePreferences = PlanPreferences & { engine: SavedEngineAnswers & { startDate: string } };

export function enginePreferences(result: Pick<OnboardingResult, "preferences">, a: OnboardingAnswers, startDate: string): EnginePreferences {
  return { ...result.preferences, engine: { ...engineAnswersToSave(a), startDate } };
}

/** A plan's engine setup, or null for a plan the engine did not make (an older plan, an event plan, a custom one). */
/** The engine's weekly sets band for a saved engine plan (from its goal and the plan's experience). Null otherwise. */
export function engineSetsBand(preferences: unknown, age: number): [number, number] | null {
  const setup = readEngineSetup(preferences);
  const experience = (preferences as { experience?: unknown } | null)?.experience;
  if (!setup?.answers.goal || (experience !== "beginner" && experience !== "intermediate" && experience !== "advanced")) return null;
  return strengthBand(setup.answers.goal, experience, age);
}

export function readEngineSetup(preferences: unknown): { answers: Partial<SavedEngineAnswers>; startDate: string } | null {
  const engine = preferences && typeof preferences === "object" ? (preferences as Record<string, unknown>)["engine"] : null;
  if (!engine || typeof engine !== "object") return null;
  const start = (engine as Record<string, unknown>)["startDate"];
  return { answers: savedEngineAnswers(engine), startDate: typeof start === "string" && /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : "" };
}

/** The session length the member picked, for the "not the 60 you chose" note. Null when it was set from the goal. */
export function chosenSessionMinutes(answers: Partial<Pick<SavedEngineAnswers, "sessionMinutes" | "sessionMinutesChosen">> | null | undefined): number | null {
  if (!answers || answers.sessionMinutesChosen === false) return null;
  return answers.sessionMinutes ?? null;
}

/** Which week a saved engine plan holds, from plans.details. */
export function engineStampOf(details: unknown): string | null {
  const stamp = details && typeof details === "object" ? (details as Record<string, unknown>)["engineWeek"] : null;
  return typeof stamp === "string" ? stamp : null;
}

/** The week a plan built today holds: its Monday. A new week means a new build (the long run grows, a deload, a phase). */
export function engineWeekStamp(today: Date): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(d);
}

/**
 * Whether making a new plan from the answers needs the member's yes first: a plan they built or changed themselves is
 * theirs, so it is never replaced without asking. Their workouts, XP and levels are kept either way.
 */
export function replacingNeedsAsk(source: "generated" | "edited" | "custom" | null | undefined): boolean {
  return source === "edited" || source === "custom";
}

// ---------------------------------------------------------------- New questions: words and choices

/** “What’s your main goal?”: the five goals and Train for an event. Lose fat is left out under 18. */
export const GOAL_OPTIONS: ReadonlyArray<{ id: EngineGoal; label: string; desc: string }> = [
  { id: "build", get label() { return t("plan:onboardingFlow.buildMuscle"); }, get desc() { return t("plan:onboardingFlow.liftToGrowWithA"); } },
  { id: "perform", get label() { return t("plan:onboardingFlow.getFitterForSport"); }, get desc() { return t("plan:onboardingFlow.strengthPowerAndConditioningFuelled"); } },
  { id: "maintain", get label() { return t("plan:onboardingFlow.moreEnergy2"); }, get desc() { return t("plan:onboardingFlow.balancedTrainingDailyStepsAnd"); } },
  { id: "lean", get label() { return t("plan:onboardingFlow.recoverBetter"); }, get desc() { return t("plan:onboardingFlow.easierTrainingSleepFirstEating"); } },
  { id: "lose", get label() { return t("plan:onboardingFlow.loseFat"); }, get desc() { return t("plan:onboardingFlow.aGentleDeficitThatKeeps"); } },
  { id: "event", get label() { return t("plan:onboardingFlow.trainForAnEvent"); }, get desc() { return t("plan:onboardingFlow.aRaceAMeetA"); } },
];

/** GOAL_OPTIONS in plain words (onboardingPlainWords): the same goals, with plain lines under them. */
export const GOAL_OPTIONS_PLAIN: typeof GOAL_OPTIONS = [
  { id: "build", get label() { return t("plan:onboardingFlow.buildMuscle"); }, get desc() { return t("plan:onboardingFlow.buildMusclePlain"); } },
  { id: "perform", get label() { return t("plan:onboardingFlow.getFitterForSport"); }, get desc() { return t("plan:onboardingFlow.performPlain"); } },
  { id: "maintain", get label() { return t("plan:onboardingFlow.moreEnergy2"); }, get desc() { return t("plan:onboardingFlow.balancedTrainingDailyStepsAndPlain"); } },
  { id: "lean", get label() { return t("plan:onboardingFlow.recoverBetter"); }, get desc() { return t("plan:onboardingFlow.recoverPlain"); } },
  { id: "lose", get label() { return t("plan:onboardingFlow.loseFat"); }, get desc() { return t("plan:onboardingFlow.loseFatPlain"); } },
  { id: "event", get label() { return t("plan:onboardingFlow.trainForAnEvent"); }, get desc() { return t("plan:onboardingFlow.eventPlain"); } },
];

/** The goals to show for the birthday typed. Until it is a real date, Lose fat stays hidden. */
export function goalOptionsFor(dob: Dob, today: Date = new Date(), opts: OnboardingWords = {}): typeof GOAL_OPTIONS {
  const b = checkBirthday(dob, today);
  const options = opts.plain ? GOAL_OPTIONS_PLAIN : GOAL_OPTIONS;
  return b.ok && b.age >= 18 ? options : options.filter((g) => g.id !== "lose");
}

/** Other plain words people search with, so a search lands on the event’s generic name. No brand names. */
const EVENT_WORDS: Partial<Record<EventId, string>> = {
  get "5k"() { return t("plan:onboardingFlow.n5KmRunRacePark"); },
  get "10k"() { return t("plan:onboardingFlow.n10KmRunRace"); },
  get "half-marathon"() { return t("plan:onboardingFlow.half21KmRunRace"); },
  get marathon() { return t("plan:onboardingFlow.n42KmRunRace"); },
  get ultra() { return t("plan:onboardingFlow.ultramarathonTrail50Km100"); },
  get "tri-sprint"() { return t("plan:onboardingFlow.triathlonSwimBikeRun"); },
  get "tri-olympic"() { return t("plan:onboardingFlow.triathlonStandardSwimBikeRun"); },
  get "tri-70-3"() { return t("plan:onboardingFlow.triathlonHalfDistanceMiddle"); },
  get "tri-full"() { return t("plan:onboardingFlow.triathlonLongDistance"); },
  get duathlon() { return t("plan:onboardingFlow.runBikeRun"); },
  get "hybrid-race"() { return t("plan:onboardingFlow.fitnessRaceStationsSledWall"); },
  get "functional-fitness"() { return t("plan:onboardingFlow.competitionGamesWorkouts"); },
  get sportive() { return t("plan:onboardingFlow.cyclingBikeRideGranFondo"); },
  get "open-water-swim"() { return t("plan:onboardingFlow.swimLakeSea"); },
  get "obstacle-race"() { return t("plan:onboardingFlow.mudRun"); },
  get combat() { return t("plan:onboardingFlow.boxingFightKickboxingMmaMuay"); },
  get powerlifting() { return t("plan:onboardingFlow.meetSquatBenchDeadliftStrength"); },
  get "team-season"() { return t("plan:onboardingFlow.footballRugbyNetballHockeyBasketball"); },
  get "hiking-trek"() { return t("plan:onboardingFlow.hikeTrekWalkingMountainsAltitude"); },
};

/** Events whose name or common words match every word typed, in the doc's order. */
export function searchEvents(query: string): EventId[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return EVENT_IDS.filter((id) => {
    const hay = `${EVENTS[id].name} ${EVENT_WORDS[id] ?? ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export type LevelQuestion = "race-time" | "ride" | "swim" | "hike" | "size";

/** What the event step asks about where the member is now. Running is asked for everyone; lifts have their own step. */
export function eventLevelQuestions(id: EventId): LevelQuestion[] {
  return EVENTS[id].asks.filter((q): q is LevelQuestion => q !== "running" && q !== "lifts");
}

export const LEVEL_TITLES: Record<LevelQuestion, string> = {
  get "race-time"() { return t("plan:onboardingFlow.aRecentRaceTime"); },
  get ride() { return t("plan:onboardingFlow.yourLongestRideLately"); },
  get swim() { return t("plan:onboardingFlow.howFarCanYouSwim"); },
  get hike() { return t("plan:onboardingFlow.yourLongestWalkLately"); },
  get size() { return t("plan:onboardingFlow.howLongIsTheEvent"); },
};

export const LEVEL_CHOICES: { [K in Exclude<LevelQuestion, "race-time">]: ReadonlyArray<{ id: NonNullable<EventLevel[K]>; label: string }> } = {
  ride: [
    { id: "under-1", get label() { return t("plan:onboardingFlow.underAnHour"); } },
    { id: "1-2", get label() { return t("plan:onboardingFlow.n1To2Hours"); } },
    { id: "over-2", get label() { return t("plan:onboardingFlow.over2Hours"); } },
  ],
  swim: [
    { id: "under-400", get label() { return t("plan:onboardingFlow.under400M"); } },
    { id: "400-1500", get label() { return t("plan:onboardingFlow.n400MTo15"); } },
    { id: "over-1500", get label() { return t("plan:onboardingFlow.over15Km"); } },
  ],
  hike: [
    { id: "under-3", get label() { return t("plan:onboardingFlow.under3Hours"); } },
    { id: "3-6", get label() { return t("plan:onboardingFlow.n3To6Hours"); } },
    { id: "full-day", get label() { return t("plan:onboardingFlow.aFullDay"); } },
  ],
  size: [
    { id: "short", get label() { return t("plan:onboardingFlow.short"); } },
    { id: "mid", get label() { return t("plan:onboardingFlow.middle"); } },
    { id: "long", get label() { return t("plan:onboardingFlow.long"); } },
  ],
};

/** Race distances to pick from for a recent race time. */
export const RACE_DISTANCES: ReadonlyArray<{ km: number; label: string }> = [
  { km: 5, label: "5K" },
  { km: 10, label: "10K" },
  { km: 21.1, get label() { return t("plan:onboardingFlow.half"); } },
  { km: 42.2, get label() { return t("plan:onboardingFlow.marathon"); } },
];

/** A race time as typed (“25:30” or “1:52:10”) in seconds, or null. */
export function parseRaceTime(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d{1,2}$/.test(p))) return null;
  const n = parts.map(Number);
  const [h, m, s] = n.length === 3 ? (n as [number, number, number]) : [0, n[0]!, n[1]!];
  if (m >= 60 || s >= 60) return null;
  const total = h * 3600 + m * 60 + s;
  return total > 0 && total < 24 * 3600 ? total : null;
}

/** Seconds as a race time: 25:30 or 1:52:10. */
export function formatRaceTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const two = (x: number) => String(x).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

export const SESSION_LENGTH_OPTIONS: ReadonlyArray<{ id: SessionLength; label: string }> = SESSION_LENGTHS.map((m) => ({ id: m, label: t("plan:onboardingFlow.min", { m }) }));

/** The session lengths offered: up to 60 minutes under 18 (and until the birthday is real). */
export function sessionLengthsFor(dob: Dob, today: Date = new Date()): typeof SESSION_LENGTH_OPTIONS {
  const b = checkBirthday(dob, today);
  return b.ok && b.age >= 18 ? SESSION_LENGTH_OPTIONS : SESSION_LENGTH_OPTIONS.filter((o) => o.id <= 60);
}

// ---------------------------------------------------------------- Fine-tune your plan

/** Session lengths offered on Getting started and in Plan answers: 30 to 90 minutes in 15 minute steps, up to 60 under 18. */
export function fineTuneSessionLengths(age: number): SessionLength[] {
  return SESSION_LENGTHS.filter((m) => age >= 18 || m <= YOUTH_MAX_MINUTES);
}

// ---------------------------------------------------------------- Onboarding in plain words

/** “I don’t train yet” starts on this many days a week, the same plan as picking 3. */
export const NOT_TRAINING_YET_DAYS = STARTER_DAYS;

/**
 * “I don’t train yet”: 3 days a week on the recommended split, and How long have you trained? starts on New to it
 * (the beginner level) unless it was already answered. Nothing else changes: the plan is the one 3 days would give.
 */
export function answerNotTrainingYet(a: Pick<OnboardingAnswers, "experience">): Partial<OnboardingAnswers> {
  return { notTrainingYet: true, trainingDays: NOT_TRAINING_YET_DAYS, split: "auto", ...(a.experience ? {} : { experience: "beginner" as const }) };
}

/** A number of days picked: no longer “I don’t train yet”, and a split that does not fit the days goes back to auto. */
export function chooseTrainingDays(days: number, a: Pick<OnboardingAnswers, "split">): Partial<OnboardingAnswers> {
  const split = a.split ?? "auto";
  return { trainingDays: days, notTrainingYet: false, ...(availableSplits(days).some((s) => s.id === split) ? {} : { split: "auto" as const }) };
}

/**
 * The split is not asked in onboarding: it never changes the plan made there (the plan engine picks its own split,
 * onboarding-split.test.mjs), so every member saves Recommended for me, exactly what Skip saves. It can be changed
 * in Train settings. To ask it again, for members who train already, return !a.notTrainingYet.
 */
export function splitChoiceShown(_a: Pick<OnboardingAnswers, "notTrainingYet">): boolean {
  return false;
}

/** One plain line for each way of splitting the week, shown under the choice. The names stay as Train shows them. */
export const SPLIT_PLAIN: Record<Split, () => string> = {
  auto: () => t("plan:onboardingFlow.splitAutoPlain"),
  "full-body": () => t("plan:onboardingFlow.splitFullBodyPlain"),
  "upper-lower": () => t("plan:onboardingFlow.splitUpperLowerPlain"),
  ppl: () => t("plan:onboardingFlow.splitPplPlain"),
  ppl2: () => t("plan:onboardingFlow.splitPpl2Plain"),
  arnold: () => t("plan:onboardingFlow.splitArnoldPlain"),
  bro: () => t("plan:onboardingFlow.splitBroPlain"),
  hybrid: () => t("plan:onboardingFlow.splitHybridPlain"),
};

/**
 * Whether the plan has running in it: Run as the cardio (picked, or the Run default left as it was), and every Get
 * fitter for sport and event plan (they hold runs whatever the favourite cardio). For anything else the running level
 * does not change the plan (onboarding-plain-words.test.mjs checks).
 */
export function planRuns(a: Pick<OnboardingAnswers, "goal" | "cardio">): boolean {
  return a.cardio === "run" || a.goal === "perform" || a.goal === "event";
}

/**
 * Whether “How much do you run now?” is shown on Favourite cardio: after the member picks Run themself, and on a plan for
 * sport or an event (with a line saying why). Never for the Run default nobody chose.
 */
export function asksRunningLevel(a: Pick<OnboardingAnswers, "goal" | "cardio" | "cardioPicked">): boolean {
  return (a.cardioPicked && a.cardio === "run") || a.goal === "perform" || a.goal === "event";
}

/**
 * Whether Continue waits for a running level. In onboarding, only when the member picked Run themself: a sport or event
 * plan asks it but does not wait. An unanswered level builds as the engine default, “Up to 10 km a week” (not the
 * lowest: “I don’t run yet” is lower), which is what Skip gave on main, and Getting started asks for it later
 * (runningLevelMissing). Where there is no Skip (answering from Getting started or Plan answers), a running question
 * that shows must be answered, or the item would close with nothing saved.
 */
export function runningLevelRequired(a: Pick<OnboardingAnswers, "goal" | "cardio" | "cardioPicked">, opts: { canSkip?: boolean } = {}): boolean {
  if (opts.canSkip === false) return asksRunningLevel(a);
  return a.cardioPicked && a.cardio === "run";
}

/** Why the running question is there when the member did not pick Run, or null when they did. */
export function runningLevelNote(a: Pick<OnboardingAnswers, "goal" | "cardio" | "cardioPicked">): string | null {
  if (!asksRunningLevel(a) || runningLevelRequired(a)) return null;
  return a.goal === "event" ? t("plan:onboardingFlow.yourEventPlanHasRunning") : t("plan:onboardingFlow.yourSportPlanHasRunning");
}

/** The cardio shown as picked: none until the member picks one. */
export function cardioShown(a: Pick<OnboardingAnswers, "cardio" | "cardioPicked">): CardioChoice | null {
  return a.cardioPicked ? a.cardio : null;
}

/**
 * A plan with running in it and no running level: Getting started asks for it (“How much do you run now?”), as it does
 * for a skipped question. Saved answers from before cardioPicked count as picked. A skipped cardio is listed on its own.
 */
export function runningLevelMissing(a: Partial<Pick<OnboardingAnswers, "goal" | "cardio" | "runningLevel" | "skipped">>): boolean {
  if (!a.cardio || (a.skipped ?? []).includes("cardio")) return false;
  return planRuns({ goal: a.goal ?? null, cardio: a.cardio }) && (a.runningLevel ?? null) === null;
}

/**
 * Whether Know your best lifts? opens on the form. A member new to training, or one who skipped how long they have
 * trained, gets one plain line and Continue (the same as Skip, so their plan works their weights out from the first
 * sessions), with the form a tap away. An event that asks for lifts (a lifting competition) always shows it.
 */
export function liftsFormShown(a: Pick<OnboardingAnswers, "experience" | "goal" | "event">): boolean {
  if (a.goal === "event" && a.event && EVENTS[a.event.id].asks.includes("lifts")) return true;
  return a.experience === "intermediate" || a.experience === "advanced";
}

/**
 * Height and weight when the member switches units on About you. A value that is wrong in the units it was typed in
 * (5 ft 13 in, 400 kg) is cleared rather than converted, so a typo never turns into a real-looking height or weight
 * in the other units. A value that was right is kept, and shows converted.
 */
export function bodyStatsOnUnitsChange(a: Pick<OnboardingAnswers, "heightCm" | "weightKg">, typedIn: BodyStatsUnits): Pick<OnboardingAnswers, "heightCm" | "weightKg"> {
  const verdict = checkBodyStats({ sex: "female", heightCm: a.heightCm, weightKg: a.weightKg }, typedIn);
  const errors = verdict.ok ? {} : verdict.errors;
  return { heightCm: errors.heightCm ? "" : a.heightCm, weightKg: errors.weightKg ? "" : a.weightKg };
}

/**
 * “How does your body usually respond?” is asked from 18. Under 18s are never asked about gaining fat or body shape:
 * their answer is left empty, as Skip leaves it. Until the birthday is a real date it is not asked either.
 */
export function bodyResponseAsked(dob: Dob, today: Date = new Date()): boolean {
  const b = checkBirthday(dob, today);
  return b.ok && b.age >= 18;
}

/** About you’s answers on Continue: an answer to a question not asked (under 18) is cleared, as Skip would leave it. */
export function bodyOnContinue(a: Pick<OnboardingAnswers, "dob" | "bodyResponse">, today: Date = new Date()): Partial<OnboardingAnswers> {
  return bodyResponseAsked(a.dob, today) || a.bodyResponse === null ? {} : { bodyResponse: null };
}

/** “When do you usually train?”, or “When would you like to train?” after “I don’t train yet”. */
export function timeSlotQuestion(a: Pick<OnboardingAnswers, "notTrainingYet">): string {
  return a.notTrainingYet ? t("plan:onboardingFlow.whenWouldYouLikeToTrain") : t("plan:onboardingFlow.whenDoYouUsuallyTrain");
}

export type StepQuestion =
  | "days" | "time" | "split"
  | "experience" | "equipment" | "injuries"
  | "cardio" | "running"
  | "sex" | "units" | "height" | "weight" | "activity" | "bodyResponse"
  | "startingWeights" | "bestLifts";

/**
 * The questions a screen shows for these answers, top to bottom. The screens draw from this list, so which question
 * shows when is tested here rather than only on the simulator.
 */
export function stepQuestions(step: OnboardingStep, a: OnboardingAnswers, today: Date = new Date()): StepQuestion[] {
  switch (step) {
    case "training":
      return ["days", "time", ...(splitChoiceShown(a) ? (["split"] as const) : [])];
    case "experience":
      return ["experience", "equipment", "injuries"];
    case "cardio":
      return ["cardio", ...(asksRunningLevel(a) ? (["running"] as const) : [])];
    case "body":
      return ["sex", "units", "height", "weight", "activity", ...(bodyResponseAsked(a.dob, today) ? (["bodyResponse"] as const) : [])];
    case "lifts":
      return [liftsFormShown(a) || Object.values(a.bestLifts).some((r) => r && (r.weight || r.reps)) ? "bestLifts" : "startingWeights"];
    default:
      return [];
  }
}

/**
 * Why Continue cannot be used yet, in one line next to it: the first thing missing, top to bottom. Null when it can.
 * `canSkip` adds where Skip is (not on Getting started’s answer screens, which have none).
 */
export function continueHint(step: OnboardingStep, a: OnboardingAnswers, opts: { canSkip?: boolean } = {}): string | null {
  if (canContinue(step, a, { canSkip: opts.canSkip ?? true, plain: true })) return null;
  const line = ((): string | null => {
    switch (step) {
      case "birthday":
        return dobProblem(a.dob) ?? dobHint(a.dob);
      case "goal":
        return t("plan:onboardingFlow.hintGoal");
      case "event":
        return a.event ? t("plan:onboardingFlow.hintEventDate") : t("plan:onboardingFlow.hintEvent");
      case "training":
        return t("plan:onboardingFlow.hintDays");
      case "experience":
        if (a.experience === null) return t("plan:onboardingFlow.hintExperience");
        if (a.equipment === null) return t("plan:onboardingFlow.hintEquipment");
        return t("plan:onboardingFlow.hintInjuries");
      case "cardio":
        return t("plan:onboardingFlow.hintRunning");
      case "body":
        return t("plan:onboardingFlow.hintSex");
      default:
        return null;
    }
  })();
  if (!line) return null;
  return opts.canSkip && step !== "birthday" ? `${line} ${t("plan:onboardingFlow.hintOrSkip")}` : line;
}

/**
 * A line by a Continue that can be used, for an answer that is fine but not finished. “Yes” to injuries with nowhere
 * picked may carry on (where it hurts can wait for Getting started on Today), but the list sits below the question, so
 * the line says it is there and that it can wait.
 */
export function continueNote(step: OnboardingStep, a: Pick<OnboardingAnswers, "injuryAnswer" | "injuries">): string | null {
  if (step === "experience" && a.injuryAnswer === "yes" && a.injuries.length === 0) return t("plan:onboardingFlow.noteInjuryWhere");
  return null;
}

// ---------------------------------------------------------------- The birthday box

/**
 * The birthday is one box for all 8 digits, shown as 14/03/1990, so no digit is ever lost moving between boxes and a
 * whole date can be pasted. A first digit that can only start a one-digit day (4 to 9) or month (2 to 9) gets its 0.
 */
export const DOB_DIGITS = 8;

/** The birthday as it is typed: the digits of the day, month and year, in that order. */
export function dobDigits(dob: Dob): string {
  const later = (s: string) => s.length > 0;
  // A save from the three boxes may hold one-digit days and months: pad them once more follows.
  const d = later(dob.m) || later(dob.y) ? dob.d.padStart(2, "0") : dob.d;
  const m = later(dob.y) ? dob.m.padStart(2, "0") : dob.m;
  return `${d}${m}${dob.y}`;
}

/** Digits into day, month and year. */
export function dobFromDigits(typed: string): Dob {
  let rest = typed.replace(/\D/g, "");
  const part = (len: number, padAbove: number): string => {
    if (!rest) return "";
    if (Number(rest[0]) > padAbove) {
      const out = `0${rest[0]}`;
      rest = rest.slice(1);
      return out;
    }
    const out = rest.slice(0, len);
    rest = rest.slice(len);
    return out;
  };
  const d = part(2, 3);
  const m = d.length === 2 ? part(2, 1) : "";
  const y = m.length === 2 ? rest.slice(0, 4) : "";
  return { d, m, y };
}

/** The box’s text: 14, 14/0, 14/03/19. A slash shows only once a digit follows it. */
export function dobText(dob: Dob): string {
  // In their places, as typed: a mistake such as day 43 shows as 43, never moved into the month.
  const shown = dobInPlace(dobDigits(dob));
  return [shown.d, shown.m, shown.y].filter(Boolean).join("/");
}

const dobComplete = (dob: Dob): boolean => dob.d.length === 2 && dob.m.length === 2 && dob.y.length === 4;

/**
 * What the birthday box still needs, for the line by Continue while it is part typed: the month and year once the day
 * is there, the year once the month is. Anything less asks for the whole birthday.
 */
export function dobHint(dob: Dob): string {
  // A lone 1, 2 or 3 may be the start of 14 or a day of its own: say a day of its own needs its 0 (02), and the
  // month likewise for a lone 1.
  if (dob.d.length === 1 && !dob.m && !dob.y) return t("plan:onboardingFlow.hintBirthdayTwoDigitDay");
  if (dob.d.length === 2 && dob.m.length === 1 && !dob.y) return t("plan:onboardingFlow.hintBirthdayTwoDigitMonth");
  if (dob.d.length === 2 && dob.m.length < 2) return t("plan:onboardingFlow.hintBirthdayMonthAndYear");
  if (dob.d.length === 2 && dob.y.length < 4) return t("plan:onboardingFlow.hintBirthdayYear");
  return t("plan:onboardingFlow.hintBirthday");
}

/**
 * The birthday read back in words under the box, so a slip (03 for 04, 21 for 2 then 1) is seen before Continue:
 * “21 November” once the day and month are in, “2 November 1990” once the whole date is. Null while there is a
 * problem, or before the month is in.
 */
export function dobReadBack(dob: Dob, today: Date = new Date()): string | null {
  if (dobProblem(dob, today) !== null) return null;
  const digits = dobDigits(dob);
  if (digits.length < 4) return null;
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  if (digits.length === DOB_DIGITS) {
    return formatDate(Date.UTC(Number(digits.slice(4)), month - 1, day, 12), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }
  // 2000 was a leap year, so 29 February reads back while the year is still to come.
  return formatDate(Date.UTC(2000, month - 1, day, 12), { day: "numeric", month: "long", timeZone: "UTC" });
}

/**
 * Whether a change to the box dropped digits the member typed (an edit in the middle: typeDob). Only then does
 * VoiceOver say what the box still needs: a 0 added for a one-digit day or month is not a drop.
 */
export function dobDropped(next: Dob, typed: string): boolean {
  // A 0 added only makes the box longer, and a ninth digit refused by a full box leaves it full.
  return dobDigits(next).length < Math.min(DOB_DIGITS, typed.replace(/\D/g, "").length);
}

/** Digits in their places as the box shows them (day 1 and 2, month 3 and 4, year 5 to 8), with no padding. */
function dobInPlace(digits: string): Dob {
  return { d: digits.slice(0, 2), m: digits.slice(2, 4), y: digits.slice(4, DOB_DIGITS) };
}

/**
 * The birthday after the box changed to `typed`, from `before`. No digit ever moves to another place in the date:
 * - Typing or deleting at the end, and pasting, work as they read: 14031990 is 14/03/1990.
 * - A digit typed over another (a selected digit, or a whole selected date) takes its place, and the rest stay.
 * - Any other change in the middle (a digit deleted or added there, a part replaced by fewer digits, a slash
 *   deleted) keeps the digits in front of it, adds what was typed, and drops the rest. The date is then unfinished,
 *   so Continue waits while the member types forward. Deleting a slash deletes the digit in front of it.
 * - A full box takes no more digits, wherever the cursor is.
 */
export function typeDob(before: Dob, typed: string): Dob {
  const was = dobDigits(before);
  const now = typed.replace(/\D/g, "");
  if (now === was) {
    // Only slashes changed. One deleted slash takes the digit in front of it, and the date is retyped from there. The
    // same date pasted, with or without slashes, changes nothing.
    const shown = dobText(before);
    if (typed.length !== shown.length - 1) return dobInPlace(was);
    let p = 0;
    while (p < typed.length && typed[p] === shown[p]) p++;
    const front = shown.slice(0, p).replace(/\D/g, "").length;
    return dobFromDigits(was.slice(0, Math.max(0, front - 1)));
  }
  // No slash left: the whole box was typed over, or it holds only a day so far, or a drag across both slashes was typed
  // over. Read as typed only while that leaves the date unfinished; a whole date goes by the rules below, so a drag
  // over 4/03/ in 14/03/1990 typed as 12 never becomes 11/02/1990.
  if (!typed.includes("/")) {
    const fresh = dobFromDigits(now.slice(0, DOB_DIGITS));
    if (!dobComplete(fresh)) return fresh;
  }
  // Where the digits changed: the same digits before (p) and after (s) the change.
  let p = 0;
  while (p < was.length && p < now.length && was[p] === now[p]) p++;
  let s = 0;
  while (s < was.length - p && s < now.length - p && was[was.length - 1 - s] === now[now.length - 1 - s]) s++;
  const removed = was.length - p - s;
  const added = now.slice(p, now.length - s);
  // At the end, or a paste over the whole date: read as typed.
  if (s === 0) return dobFromDigits(now.slice(0, DOB_DIGITS));
  // As many digits typed as taken away: each takes the place of the one it replaced.
  if (added.length === removed) return dobInPlace(now);
  // A full box takes no more digits.
  if (removed === 0 && was.length >= DOB_DIGITS) return dobInPlace(was);
  // Anything else in the middle would move the digits after it: they go.
  // A 0 added for a one-digit day or month never finishes the date here: when it would (a long paste in the middle),
  // every digit stays where it was typed instead.
  const kept = (was.slice(0, p) + added).slice(0, DOB_DIGITS);
  const read = dobFromDigits(kept);
  return kept.length === DOB_DIGITS || dobComplete(read) ? dobInPlace(kept) : read;
}

/** Whether `to` is `from` with at most one character added, taken away or typed over: one key. */
function oneKeyFrom(from: string, to: string): boolean {
  if (from === to) return true;
  if (Math.abs(from.length - to.length) > 1) return false;
  let p = 0;
  while (p < from.length && p < to.length && from[p] === to[p]) p++;
  let s = 0;
  while (s < from.length - p && s < to.length - p && from[from.length - 1 - s] === to[to.length - 1 - s]) s++;
  return from.length - p - s <= 1 && to.length - p - s <= 1;
}

/**
 * The birthday after a change event from the box. `lastTyped` is the text the previous event carried: what the box
 * held natively until the app redrew it. When the box was rewritten (digits dropped, a 0 added), a fast second key
 * can land on that old text before the redraw. Such a key is never read as a fresh entry, which could move digits:
 * - a key on the text the box shows now is read as usual (typeDob), first, so a slow key after the redraw is never
 *   mistaken for one on the old text;
 * - a digit typed, or a Delete, at the end of the old text is applied at the end of the text shown, as a slow key would be;
 * - any other single key on the old text (a second Delete in the middle) is ignored: `before` itself comes back, and the
 *   box stays as shown (dobKeyIgnored).
 * Anything else (a paste, a whole box typed over) is read as usual. When the box was not rewritten, every change is read
 * as usual.
 */
export function dobFromEvent(before: Dob, lastTyped: string | null, incoming: string): Dob {
  const shown = dobText(before);
  if (lastTyped === null || lastTyped === shown) return typeDob(before, incoming);
  if (oneKeyFrom(shown, incoming)) return typeDob(before, incoming);
  if (incoming.length === lastTyped.length + 1 && incoming.startsWith(lastTyped)) return typeDob(before, shown + incoming.slice(-1));
  if (incoming.length === lastTyped.length - 1 && lastTyped.startsWith(incoming)) return typeDob(before, shown.slice(0, -1));
  if (oneKeyFrom(lastTyped, incoming)) return before;
  return typeDob(before, incoming);
}

/**
 * How long the box's old text is kept for dobFromEvent after a change. A key on old text comes straight after the one
 * before, while the box is being redrawn. A selection replaced, a box cleared or a paste takes longer than this (a tap
 * and hold, or a menu), and is then always read on the text shown, as typeDob alone reads it: from the text alone it
 * could look like one key on the old text.
 */
export const DOB_OLD_TEXT_MS = 500;

/** The old text to pass to dobFromEvent: the last change's text while it is recent, else null. */
export function dobOldText(last: { text: string; at: number } | null, now: number): string | null {
  return last && now - last.at >= 0 && now - last.at < DOB_OLD_TEXT_MS ? last.text : null;
}

/**
 * Whether dobFromEvent ignored a key on the box's old text. The box then keeps its text, but the key moved the native
 * cursor, so the app puts it back at the end: the member's next key types on, as it would have after a slow key.
 */
export function dobKeyIgnored(before: Dob, lastTyped: string | null, incoming: string): boolean {
  const shown = dobText(before);
  return lastTyped !== null && lastTyped !== shown && incoming !== shown && dobFromEvent(before, lastTyped, incoming) === before;
}

const daysInMonth = (m: number, y: number | null): number => (m === 2 ? (y === null || (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31);

/**
 * A plain line for a birthday that cannot be a date, as soon as the part is typed: month 22, day 35, 31 April, 29
 * February outside a leap year (1900 was not one), a date after today. Null while it can still be one. Age is checked on
 * Continue (checkBirthday): a date in the future is a typo, never a reason to say the member is too young.
 */
export function dobProblem(dob: Dob, today: Date = new Date()): string | null {
  // Checked as saved (a birthday kept from the old three boxes can hold any two digits), with a one-digit day or
  // month counted once a later part is there.
  const y = dob.y;
  const d = dob.d.length === 1 && (dob.m || y) ? `0${dob.d}` : dob.d;
  const m = dob.m.length === 1 && y ? `0${dob.m}` : dob.m;
  const day = Number(d);
  const month = Number(m);
  if (d.length === 2 && (day < 1 || day > 31)) return t("plan:onboardingFlow.checkTheDay");
  if (m.length === 2 && (month < 1 || month > 12)) return t("plan:onboardingFlow.checkTheMonth");
  if (y.length === 4 && (Number(y) < 1900 || Number(y) > today.getFullYear())) return t("plan:onboardingFlow.checkTheYear");
  if (d.length === 2 && m.length === 2 && day > daysInMonth(month, y.length === 4 ? Number(y) : null)) {
    return t("plan:onboardingFlow.noSuchDate");
  }
  if (d.length === 2 && m.length === 2 && y.length === 4 && new Date(Number(y), month - 1, day) > today) return t("plan:onboardingFlow.checkTheYear");
  return null;
}
