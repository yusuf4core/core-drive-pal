import { bandShortfall, type BandShortfall, type PlanFix } from "@4core/core/band-shortfall";
import { knownLiftsFromForm } from "@4core/core/muscle-map";
import { dismissItems, readGettingStartedState, type GettingStartedId, type GettingStartedState } from "@4core/core/getting-started";
import {
  answersFromProfile,
  answerStep,
  buildOnboardingResult,
  engineAnswers,
  enginePreferences,
  engineStampOf,
  engineWeekStamp,
  readEngineSetup,
  replacingNeedsAsk,
  showMarketingConsent,
  type OnboardingAnswers,
  type ProfileGoal,
  type SkippableStep,
} from "@4core/core/onboarding-flow";
import { unwrapRpcMaybe, type Db } from "./client";
import type { Json } from "./database.types";
import { addWater } from "./logs";
import { getActivePlan, getPlan, savePlan, type SavedPlan } from "./plans";
import { saveKnownLifts } from "./progress";
import { getProfile, getSettings, recordConsent, updateProfile, updateSettings } from "./profile";

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Saves what a new member answered during onboarding, once their account exists: profile fields,
 * training time, consents, the generated plan as the active plan (with the answers the engine used, so it can build
 * each new week), a glass of water logged today, and any best lifts typed in (they fill the muscle map, never XP).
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
  const saved = await savePlan(db, result.plan, { source: "generated", active: true, preferences: enginePreferences(result, answers, opts.localDay) as unknown as Json, details: { engineWeek: engineWeekStamp(opts.today ?? new Date()) } });
  if (answers.firstDrinkLogged && answers.firstDrinkDay === opts.localDay) await addWater(db, opts.localDay, 250);
  await saveKnownLifts(db, knownLiftsFromForm(answers.bestLifts ?? {}).lifts, opts.localDay);
  return saved;
}

/** The member's answers: the profile, plus what the engine needs that is kept with their plan. */
async function savedAnswers(db: Db, preferences: unknown): Promise<OnboardingAnswers | null> {
  const [profile, settings] = await Promise.all([getProfile(db), getSettings(db)]);
  return answersFromProfile(profile, settings.training_time_slot ?? null, readEngineSetup(preferences)?.answers ?? null);
}

/**
 * Makes the plan again from the saved answers, when the member has none (another phone, or an earlier save stopped
 * part way), or when they ask for one. Consents are not touched. Workouts, XP and levels are history, so they stay.
 */
export async function regeneratePlanFromProfile(db: Db, opts: { today?: Date; change?: Partial<OnboardingAnswers> } = {}): Promise<SavedPlan> {
  return (await rebuildFromSavedAnswers(db, opts)).plan;
}

/**
 * The plan made again, with the goal as the profile keeps it. That is not the plan's own goal: a Lose fat plan lifts
 * like More energy, so its plan row says More energy while the profile, Fuel and its targets say Lose fat.
 */
async function rebuildFromSavedAnswers(db: Db, opts: { today?: Date; change?: Partial<OnboardingAnswers> }): Promise<{ plan: SavedPlan; goal: ProfileGoal }> {
  const active = await getActivePlan(db);
  const saved = await savedAnswers(db, active?.plan.preferences ?? null);
  const answers = saved ? { ...saved, ...opts.change } : null;
  const today = opts.today ?? new Date();
  const result = answers ? buildOnboardingResult(answers, today) : null;
  if (!result || !answers) throw new Error("The profile is missing what a plan needs.");
  const plan = await savePlan(db, result.plan, { source: "generated", active: true, preferences: enginePreferences(result, answers, dayKey(today)) as unknown as Json, details: { engineWeek: engineWeekStamp(today) } });
  return { plan, goal: result.goal };
}

export type RegenerateOutcome = { kind: "saved"; plan: SavedPlan; goal: ProfileGoal } | { kind: "ask"; source: "edited" | "custom" };

/**
 * A new plan from the saved answers for an existing member. A plan they built or edited is never replaced without a
 * yes: without `replaceOwn` this says so and changes nothing.
 */
export async function regenerateEnginePlan(db: Db, opts: { today?: Date; replaceOwn?: boolean; change?: Partial<OnboardingAnswers> } = {}): Promise<RegenerateOutcome> {
  const active = await getActivePlan(db);
  const source = active?.plan.source;
  if (!opts.replaceOwn && (source === "edited" || source === "custom") && replacingNeedsAsk(source)) return { kind: "ask", source };
  return { kind: "saved", ...(await rebuildFromSavedAnswers(db, opts)) };
}

/**
 * Main muscles the member's engine plan leaves under their band, with the changes that fix it. Null for a plan the
 * engine did not make, or one the member built or edited (its sets are theirs).
 */
export async function planShortfall(db: Db, saved: SavedPlan, opts: { today?: Date } = {}): Promise<BandShortfall | null> {
  const setup = readEngineSetup(saved.plan.preferences);
  if (!setup || saved.plan.source !== "generated" || saved.plan.goal_type) return null;
  const today = opts.today ?? new Date();
  const answers = await savedAnswers(db, saved.plan.preferences);
  const plan = answers ? engineAnswers(answers, today) : null;
  return plan ? bandShortfall(plan, { today: dayKey(today), ...(setup.startDate ? { startDate: setup.startDate } : {}) }) : null;
}

/**
 * Settings > Training > Plan answers: makes the plan again with changed answers. Goal, session length and injuries are
 * kept with the plan; days, experience and equipment on the profile, so every later rebuild uses them.
 */
export async function rebuildPlanWithAnswers(
  db: Db,
  change: Partial<OnboardingAnswers>,
  opts: { today?: Date; replaceOwn?: boolean; localDay?: string } = {},
): Promise<RegenerateOutcome> {
  const outcome = await regenerateEnginePlan(db, { ...opts, change });
  if (outcome.kind === "saved") {
    // Best lifts from Getting started also fill the muscle map, as they do from onboarding. They never earn XP.
    if (change.bestLifts) await saveKnownLifts(db, knownLiftsFromForm(change.bestLifts).lifts, opts.localDay ?? dayKey(opts.today ?? new Date()));
    const height = change.heightCm?.trim() ? Number(change.heightCm) : null;
    const weight = change.weightKg?.trim() ? Number(change.weightKg) : null;
    const profile = {
      // The profile's goal, never the plan row's: Lose fat saved as the plan's More energy put Fuel back on More energy.
      ...(change.goal ? { goal: outcome.goal } : {}),
      ...(change.trainingDays ? { training_days: change.trainingDays } : {}),
      ...(change.equipment ? { equipment: change.equipment } : {}),
      ...(change.experience ? { experience: change.experience } : {}),
      ...(change.sex ? { sex: change.sex } : {}),
      ...(change.activity ? { activity: change.activity } : {}),
      ...(change.bodyResponse ? { body_response: change.bodyResponse } : {}),
      ...(height !== null && Number.isFinite(height) ? { height_cm: height } : {}),
      ...(weight !== null && Number.isFinite(weight) ? { weight_kg: weight } : {}),
    };
    if (Object.keys(profile).length) await updateProfile(db, profile);
    if (change.timeSlot) await updateSettings(db, { training_time_slot: change.timeSlot });
  }
  return outcome;
}

/**
 * A question skipped in onboarding, answered from Getting started: its answers are saved, it comes off the skipped
 * list, and the plan is made again from every answer.
 */
export async function answerSkippedStep(db: Db, step: SkippableStep, change: Partial<OnboardingAnswers>, opts: { today?: Date; replaceOwn?: boolean; localDay?: string } = {}): Promise<RegenerateOutcome> {
  const now = await currentPlanAnswers(db);
  const skipped = now ? answerStep(step, now) : {};
  return rebuildPlanWithAnswers(db, { ...change, ...skipped, ...(step === "lifts" && change.bestLifts && knownLiftsFromForm(change.bestLifts).lifts.length ? { liftsSkipped: false } : {}) }, opts);
}

/** Getting started on Today: what the member dismissed, kept on the account. */
export async function getGettingStarted(db: Db): Promise<{ state: GettingStartedState; waterLogged: boolean }> {
  const [settings, water] = await Promise.all([getSettings(db), db.from("water_logs").select("id").limit(1)]);
  return { state: readGettingStartedState(settings.getting_started), waterLogged: (water.data ?? []).length > 0 };
}

/** Skip on the username step: sign-in goes on to Today, and “Pick a username” is on Getting started. */
export async function putOffUsername(db: Db): Promise<GettingStartedState> {
  const settings = await getSettings(db);
  const state = { ...readGettingStartedState(settings.getting_started), usernameLater: true };
  await updateSettings(db, { getting_started: state as unknown as NonNullable<Json> });
  return state;
}

export async function dismissGettingStarted(db: Db, ids: readonly GettingStartedId[]): Promise<GettingStartedState> {
  const settings = await getSettings(db);
  const state = dismissItems(readGettingStartedState(settings.getting_started), ids);
  await updateSettings(db, { getting_started: state as unknown as NonNullable<Json> });
  return state;
}

/**
 * Getting started and Train settings: session length, best lifts and where an injury is. Any answer makes the plan again
 * (rebuildPlanWithAnswers), with the session length marked as chosen and best lifts no longer skipped.
 */
export async function fineTunePlan(
  db: Db,
  change: Partial<Pick<OnboardingAnswers, "sessionMinutes" | "injuryAnswer" | "injuries" | "bestLifts">>,
  opts: { today?: Date; replaceOwn?: boolean; localDay?: string } = {},
): Promise<RegenerateOutcome> {
  const lifts = change.bestLifts ? knownLiftsFromForm(change.bestLifts).lifts.length > 0 : false;
  const now = lifts ? await currentPlanAnswers(db) : null;
  return rebuildPlanWithAnswers(db, {
    ...change,
    ...(now ? answerStep("lifts", now) : {}),
    ...(change.sessionMinutes ? { sessionMinutesChosen: true } : {}),
    ...(lifts ? { liftsSkipped: false } : {}),
    ...(change.injuryAnswer === "no" ? { injuries: [] } : {}),
  }, opts);
}

/** The answers a plan is made from, for Settings > Training > Plan answers. Null when the profile can't say. */
export async function currentPlanAnswers(db: Db): Promise<OnboardingAnswers | null> {
  const active = await getActivePlan(db);
  return savedAnswers(db, active?.plan.preferences ?? null);
}

/** Applies a one-tap fix: more days are saved on the profile, a longer session with the plan, then the plan is made again. */
export async function applyPlanFix(db: Db, fix: PlanFix, opts: { today?: Date; replaceOwn?: boolean } = {}): Promise<RegenerateOutcome> {
  const change: Partial<OnboardingAnswers> = {
    ...(fix.days ? { trainingDays: fix.days } : {}),
    ...(fix.sessionMinutes ? { sessionMinutes: fix.sessionMinutes as OnboardingAnswers["sessionMinutes"] } : {}),
  };
  const outcome = await regenerateEnginePlan(db, { ...opts, change });
  if (outcome.kind === "saved" && fix.days) await updateProfile(db, { training_days: fix.days });
  return outcome;
}

/**
 * Builds this week of a plan the engine made, when the week has moved on: the long run grows, a lighter week, a new
 * phase. Null when the plan is not the engine's, or already this week's. Needs apply_plan_week (migration
 * 20261225090000); until then it fails and the plan on the phone carries on.
 */
export async function refreshEnginePlan(db: Db, saved: SavedPlan, opts: { today?: Date } = {}): Promise<SavedPlan | null> {
  const today = opts.today ?? new Date();
  const setup = readEngineSetup(saved.plan.preferences);
  if (!setup || saved.plan.source !== "generated" || saved.plan.goal_type) return null;
  const week = engineWeekStamp(today);
  if (engineStampOf(saved.plan.details) === week) return null;
  const answers = await savedAnswers(db, saved.plan.preferences);
  const result = answers ? buildOnboardingResult(answers, today, setup.startDate ? { startDate: setup.startDate } : {}) : null;
  if (!result) return null;
  const details = { ...((saved.plan.details as Record<string, Json> | null) ?? {}), engineWeek: week, phase: result.engine.phase };
  unwrapRpcMaybe(await db.rpc("apply_plan_week", { target_plan: saved.plan.id, new_summary: result.plan.summary, new_details: details as Json, new_sessions: result.plan.days as unknown as Json }));
  return getPlan(db, saved.plan.id);
}
