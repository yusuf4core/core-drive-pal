import { t } from "./i18n.ts";
import { bodyResponseShare, SAFE_MIN_KCAL, type BodyResponse } from "./body-response.ts";

export type Sex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "athlete";
export type DietType = "omnivore" | "pescatarian" | "vegetarian" | "vegan" | "halal";
export type GoalType = "build" | "lean" | "perform" | "maintain";

export type UserProfile = {
  sex: Sex;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  trainingDays: number;
  diet: DietType;
  /** Lose fat is the plan engine's (plan-nutrition.ts). The first formula treats it as its old deficit goal, lean. */
  goal: ProfileGoalType;
  /** How they say their body responds. Moves starting calories a little. */
  bodyResponse?: BodyResponse | null | undefined;
  /** What weigh-ins have added to or taken off their calories so far. */
  kcalAdjust?: number | undefined;
  /** The latest measured body fat %, adults only (body-metrics.ts). Targets use lean mass with it. */
  bodyFatPct?: number | null | undefined;
};

export type DailyTargets = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  sodium: number;
  potassium: number;
  waterMl: number;
  caffeineCap: number;
  creatine: number;
};

export const JAKE_PROFILE: UserProfile = {
  sex: "male",
  heightCm: 182,
  weightKg: 84,
  activity: "active",
  trainingDays: 4,
  diet: "omnivore",
  goal: "build",
};

export const FRESH_PROFILE: UserProfile = {
  sex: "male",
  heightCm: 0,
  weightKg: 0,
  activity: "moderate",
  trainingDays: 4,
  diet: "omnivore",
  goal: "build",
};

/** A profile's goal: the four first goals, plus Lose fat. */
export type ProfileGoalType = GoalType | "lose";

/** The same names as onboarding and the plan engine (GOAL_LABELS). */
export const GOALS: Array<{ id: ProfileGoalType; label: string; desc: string }> = [
  { id: "build", get label() { return t("plan:goals.buildMuscle"); }, get desc() { return t("plan:goals.smallSurplusHighProtein"); } },
  { id: "perform", get label() { return t("plan:goals.getFitterForSport"); }, get desc() { return t("plan:goals.fuelForTrainingAndSport"); } },
  { id: "maintain", get label() { return t("plan:goals.moreEnergy"); }, get desc() { return t("plan:goals.holdWeightFeelSharp"); } },
  { id: "lean", get label() { return t("plan:goals.recoverBetter"); }, get desc() { return t("plan:goals.atMaintenanceRecoveryFirst"); } },
  { id: "lose", get label() { return t("plan:goals.loseFat"); }, get desc() { return t("plan:goals.gentleDeficitKeepMuscle"); } },
];

export const ACTIVITIES: Array<{ id: ActivityLevel; label: string; mult: number }> = [
  { id: "sedentary", get label() { return t("plan:goals.deskBased"); }, mult: 1.2 },
  { id: "light", get label() { return t("plan:goals.lightlyActive"); }, mult: 1.375 },
  { id: "moderate", get label() { return t("plan:goals.moderate"); }, mult: 1.55 },
  { id: "active", get label() { return t("plan:goals.active"); }, mult: 1.725 },
  { id: "athlete", get label() { return t("plan:goals.athlete"); }, mult: 1.9 },
];

export const DIETS: Array<{ id: DietType; label: string }> = [
  { id: "omnivore", get label() { return t("plan:goals.omnivore"); } },
  { id: "pescatarian", get label() { return t("plan:goals.pescatarian"); } },
  { id: "vegetarian", get label() { return t("plan:goals.vegetarian"); } },
  { id: "vegan", get label() { return t("plan:goals.vegan"); } },
  { id: "halal", get label() { return t("plan:goals.halal"); } },
];

const ACTIVITY_MULT: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
};

const PROTEIN_PER_KG: Record<GoalType, number> = {
  build: 2.0,
  lean: 2.2,
  perform: 1.7,
  maintain: 1.6,
};

export function computeTargets(member: UserProfile, age: number, isTrainingDay: boolean): DailyTargets {
  const profile = { ...member, goal: member.goal === "lose" ? ("lean" as const) : member.goal };
  const safeAge = Math.max(13, Math.min(99, age || 30));
  const safeWeight = Math.max(35, Math.min(250, profile.weightKg || 75));
  const safeHeight = Math.max(120, Math.min(240, profile.heightCm || 175));

  // Mifflin-St Jeor BMR
  const bmr =
    profile.sex === "male"
      ? 10 * safeWeight + 6.25 * safeHeight - 5 * safeAge + 5
      : 10 * safeWeight + 6.25 * safeHeight - 5 * safeAge - 161;

  const tdee = bmr * ACTIVITY_MULT[profile.activity];

  let kcalAdj = 0;
  if (profile.goal === "build") kcalAdj = isTrainingDay ? 250 : 100;
  else if (profile.goal === "lean") kcalAdj = isTrainingDay ? -400 : -500;
  else if (profile.goal === "perform") kcalAdj = isTrainingDay ? 150 : 0;
  else kcalAdj = isTrainingDay ? 75 : -75;

  // Under 18s never have a deficit.
  if (safeAge < 18) kcalAdj = Math.max(0, kcalAdj);

  const base = Math.max(1200, Math.round((tdee + kcalAdj) / 10) * 10);
  let adjust = base * bodyResponseShare(profile.bodyResponse, profile.goal, safeAge) + (profile.kcalAdjust ?? 0);
  if (safeAge < 18) adjust = Math.max(0, adjust);
  // An adjustment never takes calories below the safe minimum.
  const kcal = Math.max(Math.min(base, SAFE_MIN_KCAL[profile.sex]), Math.round((base + adjust) / 10) * 10);
  const protein = Math.round(safeWeight * PROTEIN_PER_KG[profile.goal]);
  const fatShare = isTrainingDay ? 0.24 : 0.27;
  const fat = Math.round((kcal * fatShare) / 9);
  const carbs = Math.max(50, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const hasWeight = Number.isFinite(profile.weightKg) && profile.weightKg > 0;
  const waterMl = hasWeight
    ? Math.round((safeWeight * 35 + (isTrainingDay ? (safeAge < 18 ? 250 : 500) : 0)) / 50) * 50
    : safeAge < 18
      ? 2000
      : 2250;

  return {
    kcal,
    protein,
    carbs,
    fat,
    fibre: 30,
    sodium: isTrainingDay ? 2800 : 2300,
    potassium: 3500,
    waterMl,
    caffeineCap: 400,
    creatine: 5,
  };
}

export function goalLabel(goal: ProfileGoalType): string {
  return GOALS.find((g) => g.id === goal)?.label ?? t("plan:goals.buildMuscle");
}

export function activityLabel(activity: ActivityLevel): string {
  return ACTIVITIES.find((a) => a.id === activity)?.label ?? t("plan:goals.active");
}

export function dietLabel(diet: DietType): string {
  return DIETS.find((d) => d.id === diet)?.label ?? t("plan:goals.omnivore");
}
export function validBodyMeasurements(height: number, weight: number): boolean {
  return Number.isFinite(height) && height >= 120 && height <= 240 && Number.isFinite(weight) && weight >= 30 && weight <= 250;
}

// ---------------------------------------------------------------- Calories from connected apps and watches
//
// Two rules, and only two:
// 1. Sessions logged in 4Core (Log activity, 4Core GPS) always add their estimate when extra to the plan: half for
//    Lose fat, at most 1,000 kcal a day (extraActivityKcal in activities.ts). No switch, any age.
// 2. Sessions from connected apps and watches add a share of their calories only when the member turns on the
//    Nutrition switch (settings.burn_back). Off by default, never shown and never applied under 18.

/** Share of an imported session's calories that goes on the day's target. */
export const BURN_BACK_SHARE = 0.5;
/** The most a day's target can rise from imported sessions, however much they burned. */
export const BURN_BACK_CAP_KCAL = 500;
/** Members under this age never get imported calories added, and never see the switch. */
export const BURN_BACK_MIN_AGE = 18;

/** Extra kcal for the day from connected apps and watches (dayImportedKcal), when the switch is on and 18 or over. */
export function importedKcalAdded(input: { enabled: boolean; age: number; importedKcal: number }): number {
  if (!input.enabled || !(input.age >= BURN_BACK_MIN_AGE) || !(input.importedKcal > 0)) return 0;
  return Math.min(BURN_BACK_CAP_KCAL, Math.round((input.importedKcal * BURN_BACK_SHARE) / 10) * 10);
}
