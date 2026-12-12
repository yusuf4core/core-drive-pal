// The native onboarding flow: the answers a new member gives before they have an account, and the
// plan and 4 Cores targets built from them. Pure. The web demo's own steps live in onboarding.ts.
import { computeTargets, type ActivityLevel, type DailyTargets, type GoalType, type Sex } from "./goals.ts";
import { ageBandDefaults, defaultPendingOnboarding, onboardingGoalPhrase, timeForTrainingSlot, TRAINING_TIME_SLOTS, type PendingOnboarding, type TrainingTimeSlot } from "./onboarding.ts";
import { ACCOUNT_MIN_AGE, ageOn, parseDateOfBirth } from "./signup.ts";
import { availableSplits, DEFAULT_PLAN_PREFS, generateTrainingPlan, type PlanPreferences, type Split, type TailoredPlan } from "./training-plan.ts";
import { isBodyResponse, type BodyResponse } from "./body-response.ts";
import { SLEEP_GOAL_HOURS, formatLitres, type CoreId } from "./cores.ts";
import { ONBOARDING_LIFTS, type KnownLiftForm } from "./muscle-map.ts";

export type Experience = PlanPreferences["experience"];
export type Equipment = PlanPreferences["equipment"];

export type OnboardingAnswers = PendingOnboarding & {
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
};

export const EXPERIENCE_OPTIONS: ReadonlyArray<{ id: Experience; label: string; desc: string }> = [
  { id: "beginner", label: "New to it", desc: "Under a year of regular training." },
  { id: "intermediate", label: "Some experience", desc: "One to three years, comfortable with the main lifts." },
  { id: "advanced", label: "Experienced", desc: "Three years or more of structured training." },
];

export const EQUIPMENT_OPTIONS: ReadonlyArray<{ id: Equipment; label: string; desc: string }> = [
  { id: "gym", label: "Full gym", desc: "Barbells, machines and cables." },
  { id: "dumbbells", label: "Home dumbbells", desc: "A pair of dumbbells and a bench." },
  { id: "bodyweight", label: "Bodyweight only", desc: "No kit needed." },
];

export const SEX_OPTIONS: ReadonlyArray<{ id: Sex; label: string }> = [
  { id: "female", label: "Female" },
  { id: "male", label: "Male" },
];

export const ACTIVITY_OPTIONS: ReadonlyArray<{ id: ActivityLevel; label: string }> = [
  { id: "sedentary", label: "Mostly sitting" },
  { id: "light", label: "On my feet a bit" },
  { id: "moderate", label: "On my feet a lot" },
  { id: "active", label: "Physical job" },
];

/** Height and weight ranges the profile accepts. */
export const HEIGHT_RANGE_CM = [100, 250] as const;
export const WEIGHT_RANGE_KG = [30, 300] as const;

/** The native flow asks five questions. The web demo asks three (see ONBOARDING_QUESTION_COUNT). */
export const NATIVE_QUESTION_COUNT = 5;

/** Shown once, on the first question. The segmented bar shows progress from there. */
export const QUESTIONS_INTRO = `${NATIVE_QUESTION_COUNT} quick questions to build your plan`;

export function defaultOnboardingAnswers(): OnboardingAnswers {
  return {
    ...defaultPendingOnboarding(),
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
  const goals: GoalType[] = ["build", "lean", "perform", "maintain"];
  const splits: Split[] = ["auto", "full-body", "upper-lower", "ppl", "ppl2", "arnold", "bro", "hybrid"];
  const trainingDays = Number.isInteger(days) && days >= 2 && days <= 6 ? days : base.trainingDays;
  const split = pickOrNull(r["split"], splits);
  return {
    ...base,
    dob: { d: digits(dob["d"], 2), m: digits(dob["m"], 2), y: digits(dob["y"], 4) },
    goal: pickOrNull(r["goal"], goals),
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
    firstDrinkDay: typeof r["firstDrinkDay"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r["firstDrinkDay"]) ? r["firstDrinkDay"] : null,
    step: Number.isInteger(step) && step >= 0 && step <= 20 ? step : 0,
  };
}

export type BirthdayVerdict = { ok: true; dateOfBirth: string; age: number } | { ok: false; underAge: boolean; error: string };

/** The birthday question: a real date, and 16 or over (the database refuses younger members). */
export function checkBirthday(dob: PendingOnboarding["dob"], today: Date = new Date()): BirthdayVerdict {
  const dateOfBirth = parseDateOfBirth(dob.d, dob.m, dob.y);
  if (!dateOfBirth) return { ok: false, underAge: false, error: "Enter a real date (DD MM YYYY)." };
  const age = ageOn(dateOfBirth, today);
  if (age > 110) return { ok: false, underAge: false, error: "Check the year." };
  if (age < ACCOUNT_MIN_AGE) return { ok: false, underAge: true, error: `4Core is for ages ${ACCOUNT_MIN_AGE} and up.` };
  return { ok: true, dateOfBirth, age };
}

export type BodyStatsVerdict =
  | { ok: true; heightCm: number | null; weightKg: number | null }
  | { ok: false; errors: Partial<Record<"sex" | "heightCm" | "weightKg", string>> };

/** Sex is needed for the energy maths. Height and weight are optional, but must be in range when given. */
export function checkBodyStats(a: Pick<OnboardingAnswers, "sex" | "heightCm" | "weightKg">): BodyStatsVerdict {
  const errors: Partial<Record<"sex" | "heightCm" | "weightKg", string>> = {};
  if (!a.sex) errors.sex = "Choose one. It sets your energy target.";
  const height = a.heightCm.trim() ? Number(a.heightCm) : null;
  const weight = a.weightKg.trim() ? Number(a.weightKg) : null;
  if (height !== null && !(Number.isFinite(height) && height >= HEIGHT_RANGE_CM[0] && height <= HEIGHT_RANGE_CM[1])) {
    errors.heightCm = `Enter a height from ${HEIGHT_RANGE_CM[0]} to ${HEIGHT_RANGE_CM[1]} cm.`;
  }
  if (weight !== null && !(Number.isFinite(weight) && weight >= WEIGHT_RANGE_KG[0] && weight <= WEIGHT_RANGE_KG[1])) {
    errors.weightKg = `Enter a weight from ${WEIGHT_RANGE_KG[0]} to ${WEIGHT_RANGE_KG[1]} kg.`;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, heightCm: height === null ? null : Math.round(height * 10) / 10, weightKg: weight === null ? null : Math.round(weight * 10) / 10 };
}

export type CoreTarget = { id: CoreId; name: string; target: string; detail: string };

export type OnboardingResult = {
  age: number;
  goal: GoalType;
  intro: string;
  plan: TailoredPlan;
  preferences: PlanPreferences;
  /** Targets on a training day. */
  targets: DailyTargets;
  week: Array<{ dayLabel: string; title: string; time: string; minutes: number }>;
  cores: CoreTarget[];
};

/**
 * A weekday as one letter (M T W T F S S), for when its short name ("Mon") would wrap at large text sizes.
 * Anything that is not a weekday's short or full name comes back as it was.
 */
export function weekdayLetter(label: string): string {
  return /^(mon|tue|wed|thu|fri|sat|sun)/i.test(label.trim()) ? label.trim()[0]!.toUpperCase() : label;
}

/** Plan preferences from the answers. Under 18s keep sessions to 60 minutes, as the plan settings do. */
export function onboardingPlanPreferences(a: Pick<OnboardingAnswers, "split" | "experience" | "equipment">, age: number): PlanPreferences {
  return {
    ...DEFAULT_PLAN_PREFS,
    split: a.split ?? "auto",
    experience: a.experience ?? DEFAULT_PLAN_PREFS.experience,
    equipment: a.equipment ?? DEFAULT_PLAN_PREFS.equipment,
    minutes: age < 18 ? 60 : DEFAULT_PLAN_PREFS.minutes,
    injuries: [],
  };
}

/** The plan and 4 Cores targets shown before the account step, and saved once it exists. */
export function buildOnboardingResult(a: OnboardingAnswers, today: Date = new Date()): OnboardingResult | null {
  const birthday = checkBirthday(a.dob, today);
  if (!birthday.ok) return null;
  const age = birthday.age;
  const goal = a.goal ?? "build";
  const stats = checkBodyStats(a);
  const heightCm = stats.ok ? stats.heightCm ?? 0 : 0;
  const weightKg = stats.ok ? stats.weightKg ?? 0 : 0;
  const preferences = onboardingPlanPreferences(a, age);
  const plan = generateTrainingPlan({ days: a.trainingDays, goal, age, preferences });
  const targets = computeTargets(
    { sex: a.sex ?? "male", heightCm, weightKg, activity: a.activity ?? "moderate", trainingDays: a.trainingDays, diet: "omnivore", goal, bodyResponse: a.bodyResponse },
    age,
    true,
  );
  const time = timeForTrainingSlot(a.timeSlot);
  const sessionMinutes = Math.round(plan.days.reduce((n, d) => n + d.estMinutes, 0) / Math.max(1, plan.days.length));
  return {
    age,
    goal,
    intro: `Built for ${onboardingGoalPhrase(goal)}, ${plan.days.length} days a week.`,
    plan,
    preferences,
    targets,
    week: plan.days.map((d) => ({ dayLabel: d.dayLabel, title: d.title, time, minutes: d.estMinutes })),
    cores: [
      { id: "energy", name: "Energy", target: `${targets.kcal.toLocaleString("en-GB")} kcal`, detail: `${targets.protein} g protein on training days` },
      { id: "performance", name: "Performance", target: `${plan.days.length} sessions a week`, detail: `About ${sessionMinutes} min each` },
      { id: "hydration", name: "Hydration", target: `${formatLitres(targets.waterMl)} L a day`, detail: "Water and cans both count" },
      { id: "recovery", name: "Recovery", target: `${SLEEP_GOAL_HOURS} h sleep`, detail: "Plus a daily readiness check" },
    ],
  };
}

/** Whether the marketing checkbox shows on Save your progress. */
export function showMarketingConsent(age: number): boolean {
  return !ageBandDefaults(age).hideMarketingCheckbox;
}

/** Order of the native onboarding screens. Index is the saved `step`. */
export const ONBOARDING_STEPS = ["welcome", "birthday", "goal", "training", "experience", "body", "lifts", "plan", "first-log", "save", "check-email"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Which question number a step is, or null for screens that are not questions. */
export function questionNumber(step: OnboardingStep): number | null {
  const n = ["birthday", "goal", "training", "experience", "body"].indexOf(step);
  return n === -1 ? null : n + 1;
}

/**
 * Whether a question has an answer, so its Continue button can be used. Choosing an option never moves
 * on by itself. Training starts answered (split, days and time have defaults), and height and weight
 * are optional. Values are still checked on Continue (checkBirthday, checkBodyStats).
 */
export function canContinue(step: OnboardingStep, a: OnboardingAnswers): boolean {
  switch (step) {
    case "birthday":
      return a.dob.d.length > 0 && a.dob.m.length > 0 && a.dob.y.length === 4;
    case "goal":
      return a.goal !== null;
    case "training":
      return a.trainingDays >= 2 && a.trainingDays <= 6 && Boolean(a.timeSlot);
    case "experience":
      return a.experience !== null && a.equipment !== null;
    case "body":
      return a.sex !== null;
    default:
      return true;
  }
}

/** Saved profile fields, as far as a plan needs them. */
export type ProfileForPlan = {
  date_of_birth: string;
  goal: OnboardingAnswers["goal"];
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
export function answersFromProfile(p: ProfileForPlan, timeSlot: OnboardingAnswers["timeSlot"] | null): OnboardingAnswers | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.date_of_birth);
  if (!m) return null;
  const base = defaultOnboardingAnswers();
  const days = p.training_days !== null && p.training_days >= 2 && p.training_days <= 6 ? p.training_days : base.trainingDays;
  return {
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
  };
}

export type SignedInStep = "reset-password" | "profile" | "plan" | "username" | "join" | "home";

/**
 * Where a signed-in member belongs, checked on every launch so a sign-up that stopped part way
 * carries on from the first unfinished step: a new password after a reset code, then the profile (a new Google or
 * Apple account finishes it through onboarding), then the plan, then the username, then an invited group, then Today.
 */
export function nextSignedInStep(s: { recovering: boolean; hasProfile: boolean; hasPlan: boolean; hasUsername: boolean; pendingInvite: boolean }): SignedInStep {
  if (s.recovering) return "reset-password";
  if (!s.hasProfile) return "profile";
  if (!s.hasPlan) return "plan";
  if (!s.hasUsername) return "username";
  if (s.pendingInvite) return "join";
  return "home";
}

function restoreBestLifts(raw: unknown): KnownLiftForm {
  if (!raw || typeof raw !== "object") return {};
  const out: KnownLiftForm = {};
  for (const lift of ONBOARDING_LIFTS) {
    const row = (raw as Record<string, unknown>)[lift] as Record<string, unknown> | undefined;
    if (!row || typeof row !== "object") continue;
    out[lift] = { weight: text(row["weight"], 6).replace(/[^\d.,]/g, ""), reps: digits(row["reps"], 2) };
  }
  return out;
}
