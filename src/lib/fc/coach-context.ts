import type { CoachContextPayload } from "@/lib/ai/coach.server";
import { computeReadiness, programmeById, type ReadinessMetrics, type WorkoutEntry } from "./programmes";
import type { DailyTargets, UserProfile } from "./goals";
import type { Nutrients } from "./foods";
import type { DaySummary } from "./store";

export type MealSuggestion = {
  name: string;
  meal: "breakfast" | "pre-workout" | "lunch" | "post-workout" | "dinner" | "snacks";
  servingLabel: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  caffeine: number;
};

export function buildCoachContext(args: {
  name: string;
  age: number;
  under16: boolean;
  profile: UserProfile;
  isTrainingDay: boolean;
  targets: DailyTargets;
  today: Nutrients;
  from4Core: Nutrients;
  waterMl: number;
  weekHistory: DaySummary[];
  programmeId: string;
  programmeWeek: number;
  readiness: ReadinessMetrics;
  workoutLog: WorkoutEntry[];
}): CoachContextPayload {
  const prog = programmeById(args.programmeId);
  const doneThisWeek = new Set(
    args.workoutLog.filter((w) => w.programmeId === prog.id && w.week === args.programmeWeek).map((w) => w.dayId),
  );
  const nextDay = prog.days.find((d) => !doneThisWeek.has(d.id)) ?? prog.days[0]!;
  const rd = computeReadiness(args.readiness);

  const allKcal = [...args.weekHistory.map((d) => d.kcal), args.today.kcal];
  const allProt = [...args.weekHistory.map((d) => d.protein), args.today.protein];
  const allCaf = [...args.weekHistory.map((d) => d.caffeine), args.today.caffeine];
  const avg = (arr: number[]) => Math.round(arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length));

  const recentWorkouts = [...args.workoutLog]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
    .map((w) => {
      const firstEx = w.exercises[0];
      const top = firstEx?.sets[0];
      return {
        date: w.date,
        title: w.title,
        volumeKg: w.volumeKg,
        topSet: firstEx && top ? `${firstEx.name} ${top.weightKg}kg x ${top.reps} @ RPE ${top.rpe}` : "Completed",
      };
    });

  return {
    name: args.name,
    age: args.age,
    under16: args.under16,
    under18: args.age < 18,
    sex: args.profile.sex,
    heightCm: args.profile.heightCm,
    weightKg: args.profile.weightKg,
    goal: args.profile.goal,
    diet: args.profile.diet,
    activity: args.profile.activity,
    trainingDays: args.profile.trainingDays,
    isTrainingDay: args.isTrainingDay,
    localHour: new Date().getHours(),
    targets: {
      kcal: args.targets.kcal,
      protein: args.targets.protein,
      carbs: args.targets.carbs,
      fat: args.targets.fat,
      fibre: args.targets.fibre,
      waterMl: args.targets.waterMl,
      caffeineCap: args.targets.caffeineCap,
      creatine: args.targets.creatine,
    },
    today: {
      kcal: args.today.kcal,
      protein: Math.round(args.today.protein),
      carbs: Math.round(args.today.carbs),
      fat: Math.round(args.today.fat),
      fibre: Math.round(args.today.fibre),
      sodium: args.today.sodium,
      potassium: args.today.potassium,
      waterMl: args.waterMl,
      caffeine: args.today.caffeine,
      creatine: args.today.creatine,
    },
    from4Core: {
      protein: Math.round(args.from4Core.protein),
      caffeine: args.from4Core.caffeine,
      creatine: args.from4Core.creatine,
    },
    weekAvg: {
      kcal: avg(allKcal),
      protein: avg(allProt),
      caffeine: avg(allCaf),
    },
    plannedSession: `${nextDay.title} (${prog.name}, Week ${args.programmeWeek})`,
    readiness: {
      score: rd.score,
      label: rd.label,
      sleepHours: args.readiness.sleepHours,
      restingHr: args.readiness.restingHr,
      hrvMs: args.readiness.hrvMs,
    },
    recentWorkouts,
  };
}

export function buildRulesBriefing(ctx: CoachContextPayload): string[] {
  const kcalLeft = ctx.targets.kcal - ctx.today.kcal;
  const protLeft = Math.max(0, ctx.targets.protein - ctx.today.protein);
  const waterLeftL = Math.max(0, (ctx.targets.waterMl - ctx.today.waterMl) / 1000);

  const b1 =
    protLeft > 0
      ? `Nutrition gap: ${Math.max(0, kcalLeft)} kcal and ${protLeft}g protein left today. Lean whole-food dinner will close it cleanly.`
      : `Protein target hit (${ctx.today.protein}g). Keep dinner balanced with carbs and veg to finish your ${ctx.targets.kcal} kcal target.`;

  const b2 = `Training focus: ${ctx.plannedSession} is up next. Hit all target reps at RPE 8 or under to earn your next load jump.`;

  const b3 =
    ctx.today.caffeine >= 300 || ctx.localHour >= 16
      ? `Recovery: readiness ${ctx.readiness.score}/100 (${ctx.readiness.label}). Hold off on any more caffeine today and drink ${waterLeftL.toFixed(1)}L more water.`
      : `Recovery: readiness ${ctx.readiness.score}/100 after ${ctx.readiness.sleepHours}h sleep. Top up ${waterLeftL.toFixed(1)}L water to hit your daily target.`;

  return [b1, b2, b3];
}

export function parseMealSuggestion(text: string): { cleanText: string; meal: MealSuggestion | null } {
  const re = /```meal-suggestion\s*([\s\S]*?)```/;
  const m = text.match(re);
  if (!m || !m[1]) return { cleanText: text.replace(/—/g, ", "), meal: null };
  try {
    const parsed = JSON.parse(m[1].trim()) as Partial<MealSuggestion>;
    if (!parsed.name || typeof parsed.kcal !== "number") {
      return { cleanText: text.replace(re, "").replace(/—/g, ", ").trim(), meal: null };
    }
    const validMeals = ["breakfast", "pre-workout", "lunch", "post-workout", "dinner", "snacks"] as const;
    const mealSlot = validMeals.includes(parsed.meal as MealSuggestion["meal"])
      ? (parsed.meal as MealSuggestion["meal"])
      : "dinner";
    return {
      cleanText: text.replace(re, "").replace(/—/g, ", ").trim(),
      meal: {
        name: String(parsed.name),
        meal: mealSlot,
        servingLabel: String(parsed.servingLabel || "1 serving"),
        kcal: Math.max(0, Math.round(parsed.kcal)),
        protein: Math.max(0, Math.round(parsed.protein ?? 0)),
        carbs: Math.max(0, Math.round(parsed.carbs ?? 0)),
        fat: Math.max(0, Math.round(parsed.fat ?? 0)),
        caffeine: Math.max(0, Math.round(parsed.caffeine ?? 0)),
      },
    };
  } catch {
    return { cleanText: text.replace(re, "").replace(/—/g, ", ").trim(), meal: null };
  }
}