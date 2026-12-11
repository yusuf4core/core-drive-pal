import { knownLiftsFromForm } from "@4core/core/muscle-map";
import { answersFromProfile, buildOnboardingResult, showMarketingConsent, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import type { Db } from "./client";
import { addWater } from "./logs";
import { savePlan, type SavedPlan } from "./plans";
import { saveKnownLifts } from "./progress";
import { getProfile, getSettings, recordConsent, updateProfile, updateSettings } from "./profile";

/**
 * Saves what a new member answered during onboarding, once their account exists: profile fields,
 * training time, consents, the generated plan as the active plan, a glass of water logged today, and any best lifts
 * typed in (they fill the muscle map, never XP).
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
    ...(answers.bodyResponse ? { body_response: answers.bodyResponse } : {}),
    ...(height !== null ? { height_cm: height } : {}),
    ...(weight !== null ? { weight_kg: weight } : {}),
  });
  await updateSettings(db, { training_time_slot: answers.timeSlot });
  await recordConsent(db, "health_data", answers.healthConsent);
  if (showMarketingConsent(result.age)) await recordConsent(db, "marketing", answers.marketingConsent);
  const saved = await savePlan(db, result.plan, { source: "generated", active: true });
  if (answers.firstDrinkLogged && answers.firstDrinkDay === opts.localDay) await addWater(db, opts.localDay, 250);
  await saveKnownLifts(db, knownLiftsFromForm(answers.bestLifts ?? {}).lifts, opts.localDay);
  return saved;
}

/**
 * Makes the plan again from the saved profile, when the member has none: the answers kept on the
 * phone are gone (another phone) or an earlier save stopped part way. Consents are not touched.
 */
export async function regeneratePlanFromProfile(db: Db, opts: { today?: Date } = {}): Promise<SavedPlan> {
  const [profile, settings] = await Promise.all([getProfile(db), getSettings(db)]);
  const answers = answersFromProfile(profile, settings.training_time_slot ?? null);
  const result = answers ? buildOnboardingResult(answers, opts.today) : null;
  if (!result) throw new Error("The profile is missing what a plan needs.");
  return savePlan(db, result.plan, { source: "generated", active: true });
}
