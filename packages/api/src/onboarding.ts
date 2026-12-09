import { buildOnboardingResult, showMarketingConsent, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import type { Db } from "./client";
import { addWater } from "./logs";
import { savePlan, type SavedPlan } from "./plans";
import { recordConsent, updateProfile, updateSettings } from "./profile";

/**
 * Saves what a new member answered during onboarding, once their account exists: profile fields,
 * training time, consents, the generated plan as the active plan, and a glass of water logged today.
 */
export async function saveOnboarding(db: Db, answers: OnboardingAnswers, opts: { today?: Date; localDay: string }): Promise<SavedPlan> {
  const result = buildOnboardingResult(answers, opts.today);
  if (!result) throw new Error("Onboarding answers are incomplete.");
  const height = answers.heightCm.trim() ? Number(answers.heightCm) : null;
  const weight = answers.weightKg.trim() ? Number(answers.weightKg) : null;
  await updateProfile(db, {
    goal: result.goal,
    experience: result.preferences.experience,
    equipment: result.preferences.equipment,
    training_days: answers.trainingDays,
    ...(answers.sex ? { sex: answers.sex } : {}),
    ...(answers.activity ? { activity: answers.activity } : {}),
    ...(height !== null ? { height_cm: height } : {}),
    ...(weight !== null ? { weight_kg: weight } : {}),
  });
  await updateSettings(db, { training_time_slot: answers.timeSlot });
  await recordConsent(db, "health_data", answers.healthConsent);
  if (showMarketingConsent(result.age)) await recordConsent(db, "marketing", answers.marketingConsent);
  const saved = await savePlan(db, result.plan, { source: "generated", active: true });
  if (answers.firstDrinkLogged && answers.firstDrinkDay === opts.localDay) await addWater(db, opts.localDay, 250);
  return saved;
}
