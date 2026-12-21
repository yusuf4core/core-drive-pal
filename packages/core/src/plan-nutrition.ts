// Daily targets: energy, protein, carbs, fat, water and caffeine. Pure, and small enough for the game-sync edge function,
// which scores the 4 Cores with these targets from scoring version 4. Rules and sources: docs/PLAN_ENGINE.md section 2.
import { bodyResponseShare, SAFE_MIN_KCAL, type BodyResponse } from "./body-response.ts";
import type { ActivityLevel, DailyTargets, GoalType, Sex, UserProfile } from "./goals.ts";
import { leanMassKg, usableBodyFat } from "./body-metrics.ts";

/** The five goals. `lean` is Recover better (maintenance calories); `lose` is Lose fat, adults only. */
export type PlanGoal = GoalType | "lose";

/** NEAT factor: day-to-day activity without training (Mifflin BMR times this). */
export const NEAT: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.35, moderate: 1.5, active: 1.65, athlete: 1.75 };
export const GOAL_PROTEIN: Record<PlanGoal, number> = { build: 2.0, lean: 1.8, perform: 1.8, maintain: 1.6, lose: 2.2 };
/**
 * Protein per kg of lean mass, used when a body fat % is saved: about 1.2 times the per-kg figure, as lean mass is
 * roughly 80 to 85% of body weight (Helms et al. 2014: 2.3 to 3.1 g per kg of fat-free mass in a deficit).
 */
export const LEAN_PROTEIN: Record<PlanGoal, number> = { build: 2.4, lean: 2.2, perform: 2.2, maintain: 1.9, lose: 2.6 };
export const LEAN_PROTEIN_SHARE = 1.2;
export const BUILD_SURPLUS = { share: 0.08, cap: 350 };
/** Lose fat: 15 to 20% under maintenance, at most 500 kcal. */
export const LOSE_DEFICIT = { share: 0.175, cap: 500 };
/** Energy availability floor, kcal per kg of fat-free mass (IOC REDs 2023). */
export const EA_FLOOR = 30;
/** Fat between 20 and 35% of energy. */
export const FAT_FLOOR_SHARE = 0.2;
export const FAT_CAP_SHARE = 0.35;

/** One part of a day's training: lifting or a cardio session, its minutes and MET. */
export type SessionPart = { kind: string; minutes: number; met: number };

export type NutritionInput = {
  goal: PlanGoal | "event";
  /** Event plans: protein for the event, and whether it is a strength event. */
  eventProtein?: number;
  strengthEvent?: boolean;
  sex: Sex;
  age: number;
  heightCm: number | null;
  weightKg: number | null;
  activity: ActivityLevel;
  bodyResponse: BodyResponse | null;
  /** What weigh-ins have added to or taken off energy so far. */
  kcalAdjust?: number;
  /** A measured body fat %, adults only: energy and protein then use lean mass (body-metrics.ts). */
  bodyFatPct?: number | null;
};

/** Strength METs a session (2024 Compendium, resistance training with rests). */
export const STRENGTH_MET = 5;

/**
 * Both kinds of day, for Settings: a training day has more energy, carbs, fat and water for the session; protein
 * stays the same. Before anything a day adds (sessions logged in 4Core, connected apps).
 */
export function trainingAndRestTargets(profile: UserProfile, age: number): { training: DailyTargets; rest: DailyTargets } {
  return { training: profileDayTargets(profile, age, true), rest: profileDayTargets(profile, age, false) };
}

/**
 * Targets from a saved profile, for Today and the 4 Cores, when the day's plan parts are not to hand: a training
 * day counts one hour at the goal's typical effort.
 */
export function profileDayTargets(profile: UserProfile, age: number, trainingDay: boolean, goal: PlanGoal | "event" = profile.goal): DailyTargets {
  const met = goal === "perform" || goal === "event" ? 7 : STRENGTH_MET;
  return dayTargets(
    {
      goal,
      sex: profile.sex,
      age,
      heightCm: profile.heightCm || null,
      weightKg: profile.weightKg || null,
      activity: profile.activity,
      bodyResponse: profile.bodyResponse ?? null,
      kcalAdjust: profile.kcalAdjust ?? 0,
      bodyFatPct: profile.bodyFatPct ?? null,
    },
    trainingDay ? [{ kind: "training", minutes: 60, met }] : [],
  );
}

/**
 * Resting energy. Mifflin-St Jeor; with a measured body fat % (adults), Katch-McArdle from lean mass, which does not
 * mistake muscle for fat. Missing height or weight use 175 cm and 75 kg (70 kg for women).
 */
export function bmr(a: Pick<NutritionInput, "sex" | "age" | "heightCm" | "weightKg" | "bodyFatPct">): number {
  const w = clampWeight(a);
  const bf = usableBodyFat(a.bodyFatPct, a.age);
  if (bf !== null && a.weightKg) return 370 + 21.6 * leanMassKg(w, bf);
  const h = Math.max(120, Math.min(240, a.heightCm || (a.sex === "female" ? 163 : 177)));
  const age = Math.max(13, Math.min(99, a.age || 30));
  return 10 * w + 6.25 * h - 5 * age + (a.sex === "male" ? 5 : -161);
}
const clampWeight = (a: Pick<NutritionInput, "weightKg" | "sex">) => Math.max(35, Math.min(250, a.weightKg || (a.sex === "female" ? 70 : 80)));

/**
 * Fat-free mass: from a measured body fat % when there is one (adults), otherwise from body fat estimated by BMI, age
 * and sex (Deurenberg, Weststrate and Seidell 1991).
 */
export function fatFreeMass(a: Pick<NutritionInput, "sex" | "age" | "heightCm" | "weightKg" | "bodyFatPct">): number {
  const kg = clampWeight(a);
  const bf = usableBodyFat(a.bodyFatPct, a.age);
  if (bf !== null && a.weightKg) return leanMassKg(kg, bf);
  const m = Math.max(1.2, Math.min(2.4, (a.heightCm || (a.sex === "female" ? 163 : 177)) / 100));
  const fat = Math.max(8, Math.min(50, 1.2 * (kg / (m * m)) + 0.23 * Math.max(16, a.age) - 10.8 * (a.sex === "male" ? 1 : 0) - 5.4));
  return kg * (1 - fat / 100);
}

/** Net energy for a day’s training, `(MET - 1) x kg x hours` (2024 Compendium). */
export function trainingKcal(parts: readonly SessionPart[], kg: number): number {
  return Math.round(parts.reduce((n, p) => n + (p.met - 1) * kg * (p.minutes / 60), 0));
}

/** Bottom of the carbohydrate band for a day (Thomas, Erdman and Burke 2016), g per kg. */
export function carbsPerKg(parts: readonly SessionPart[], strengthGoal: boolean): number {
  const minutes = parts.reduce((n, p) => n + p.minutes, 0);
  const light = parts.every((p) => p.met < 5);
  if (!minutes || light) return 3;
  // Strength goals: 4 to 5 g/kg on training days (ISSN, Kerksick et al. 2018). The bottom, fat caps fill the rest.
  if (strengthGoal) return 4;
  if (minutes <= 75) return 5;
  if (minutes <= 180) return 6;
  return 8;
}

export function proteinPerKg(a: Pick<NutritionInput, "goal" | "eventProtein">): number {
  if (a.goal === "event") return a.eventProtein ?? GOAL_PROTEIN.perform;
  return GOAL_PROTEIN[a.goal];
}

/** The day's targets: energy, macros, water and caffeine (section 2, Nutrition). */
export function dayTargets(a: NutritionInput, parts: readonly SessionPart[]): DailyTargets {
  const kg = clampWeight(a);
  const training = parts.length > 0;
  const base = bmr(a) * NEAT[a.activity];
  const exercise = trainingKcal(parts, kg);
  const maintenance = base + exercise;
  const youth = a.age < 18;
  // Lose fat is adults only: an under 18 answer falls back to More energy.
  const goal: PlanGoal = a.goal === "event" ? "perform" : a.goal === "lose" && youth ? "maintain" : a.goal;
  let change = 0;
  if (goal === "build") change = Math.min(BUILD_SURPLUS.cap, maintenance * BUILD_SURPLUS.share) * (training ? 1 : 0.5);
  if (goal === "lose") change = -Math.min(LOSE_DEFICIT.cap, maintenance * LOSE_DEFICIT.share);
  let kcal = maintenance + change;
  // Body response: hard gainers get 5% more on Build and the smaller Lose fat deficit; easy gainers half the
  // Build surplus and the larger deficit. Other goals are not moved.
  if (goal === "build") kcal += a.bodyResponse === "easy-gain" ? -change / 2 : kcal * bodyResponseShare(a.bodyResponse, "build", a.age);
  if (goal === "lose") kcal = maintenance - Math.min(LOSE_DEFICIT.cap, maintenance * (a.bodyResponse === "hard-gain" ? 0.15 : a.bodyResponse === "easy-gain" ? 0.2 : LOSE_DEFICIT.share));
  // Only Lose fat has a deficit, and never more than 20% or 500 kcal, body response included.
  if (goal !== "lose") kcal = Math.max(kcal, maintenance);
  else kcal = Math.max(kcal, maintenance - Math.min(LOSE_DEFICIT.cap, maintenance * 0.2));
  // A deficit never takes energy availability under the REDs floor, nor kcal under the safe minimum.
  const ffm = fatFreeMass(a);
  if (kcal < maintenance) kcal = Math.max(kcal, EA_FLOOR * ffm + exercise, SAFE_MIN_KCAL[a.sex]);
  // With a measured body fat %, protein is set per kg of lean mass, so it is not inflated by body fat.
  const lean = usableBodyFat(a.bodyFatPct, a.age) !== null && a.weightKg ? ffm : null;
  const protein = lean !== null
    ? Math.round(lean * (a.goal === "event" ? proteinPerKg(a) * LEAN_PROTEIN_SHARE : LEAN_PROTEIN[goal]))
    : Math.round(kg * (a.goal === "event" ? proteinPerKg(a) : GOAL_PROTEIN[goal]));
  const strengthGoal = (a.goal !== "event" && goal !== "perform") || a.strengthEvent === true;
  let carbs = Math.round(kg * carbsPerKg(parts, strengthGoal));
  if (kcal < maintenance) {
    // In a deficit, fat is a quarter of energy and carbs take the rest, never under 2 g/kg.
    // Protein, 2 g/kg of carbs and 20% fat must fit: if not, energy rises to fit, as on any other day.
    kcal = Math.ceil(Math.max(kcal, ((protein + kg * 2) * 4) / (1 - FAT_FLOOR_SHARE)) / 10) * 10;
    carbs = Math.max(Math.round(kg * 2), Math.round((kcal - protein * 4 - kcal * 0.25) / 4));
  } else {
    // Energy rises to fit when protein, carbs and 20% fat do not: a hard day is fuelled.
    kcal = Math.ceil(Math.max(kcal, ((protein + carbs) * 4) / (1 - FAT_FLOOR_SHARE)) / 10) * 10;
    // Fat is capped at 35%: carbs fill the rest.
    carbs = Math.max(carbs, Math.round((kcal * (1 - FAT_CAP_SHARE) - protein * 4) / 4));
  }
  let fat = Math.round((kcal - protein * 4 - carbs * 4) / 9);
  const hours = parts.reduce((n, p) => n + p.minutes, 0) / 60;
  const waterBase = a.weightKg ? a.weightKg * 35 : a.sex === "female" ? 2000 : 2500;
  const waterMl = Math.round((waterBase + hours * 500) / 50) * 50;
  const caffeineCap = youth ? Math.min(400, Math.round(3 * kg)) : 400;
  // Weigh-in adjustments (body-response.ts) move energy after all this, never under 18 below maintenance, never
  // under the safe minimum. They come off or go on carbs.
  const adjust = youth ? Math.max(0, a.kcalAdjust ?? 0) : (a.kcalAdjust ?? 0);
  if (adjust) {
    const moved = Math.max(SAFE_MIN_KCAL[a.sex], Math.round((kcal + adjust) / 10) * 10);
    carbs = Math.max(Math.round(kg * 2), carbs + Math.round((moved - kcal) / 4));
    kcal = moved;
    fat = Math.round((kcal - protein * 4 - carbs * 4) / 9);
  }
  return { kcal, protein, carbs, fat, fibre: 30, sodium: training ? 2800 : 2300, potassium: 3500, waterMl, caffeineCap, creatine: 5 };
}

