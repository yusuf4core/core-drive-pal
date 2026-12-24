// Live check of saveOnboarding: a fresh test user's onboarding answers land in their profile, settings,
// consents, active plan and water log. The user is deleted after.
//
// Usage: bun packages/api/tests/onboarding.ts
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
import "../scripts/not-live";
import { createClient } from "@supabase/supabase-js";
import { buildOnboardingResult, defaultOnboardingAnswers } from "@4core/core/onboarding-flow";
import { ageOn } from "@4core/core/game-replay";
import { goalsForAge } from "@4core/core/plan-engine";
import { createFourCoreClient, currentPlanAnswers, getActivePlan, rebuildPlanWithAnswers, saveOnboarding } from "../src/index";
import { TEST_DATA } from "@4core/core/moderation";

const url = need("SUPABASE_URL");
const admin = createClient(url, need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const run = Date.now().toString(36);
const results: Array<[string, boolean, string | undefined]> = [];
const check = (name: string, pass: boolean, detail?: unknown) => results.push([name, pass, detail === undefined ? undefined : JSON.stringify(detail)]);

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

let userId: string | null = null;
try {
  const email = `ob-${run}@example.com`;
  const password = `Ob-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Onboard", date_of_birth: "2001-04-20" } });
  if (error) throw error;
  userId = data.user.id;
  const db = createFourCoreClient(url, need("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: e } = await db.auth.signInWithPassword({ email, password });
  if (e) throw e;

  const today = new Date();
  const answers = {
    ...defaultOnboardingAnswers(),
    dob: { d: "20", m: "04", y: "2001" },
    goal: "perform" as const,
    trainingDays: 3,
    timeSlot: "morning" as const,
    experience: "advanced" as const,
    equipment: "dumbbells" as const,
    sex: "female" as const,
    activity: "light" as const,
    heightCm: "168",
    weightKg: "61.5",
    healthConsent: true,
    marketingConsent: false,
    firstDrinkLogged: true,
    firstDrinkDay: localDay(today),
    bestLifts: { squat: { weight: "90", reps: "5" }, "pull-up": { weight: "0", reps: "6" }, bench: { weight: "", reps: "" } },
  };
  const saved = await saveOnboarding(db, answers, { today, localDay: localDay(today) });

  const { data: profile } = await admin.from("profiles").select("goal, experience, equipment, training_days, sex, activity, height_cm, weight_kg").eq("id", userId).single();
  check("profile holds the answers", JSON.stringify(profile) === JSON.stringify({ goal: "perform", experience: "advanced", equipment: "dumbbells", training_days: 3, sex: "female", activity: "light", height_cm: 168, weight_kg: 61.5 }), profile);
  const { data: settings } = await admin.from("settings").select("training_time_slot").eq("user_id", userId).single();
  check("training time saved", settings?.training_time_slot === "morning", settings);
  const { data: consents } = await admin.from("consents").select("kind, granted").eq("user_id", userId).order("kind");
  check("consents recorded", JSON.stringify(consents) === JSON.stringify([{ kind: "health_data", granted: true }, { kind: "marketing", granted: false }]), consents);
  const active = await getActivePlan(db);
  check("generated plan is active", active?.plan.id === saved.plan.id && active.programme.days.length === 3, { id: active?.plan.id, days: active?.programme.days.length });
  const { data: water } = await admin.from("water_logs").select("logged_on, amount_ml").eq("user_id", userId);
  const { data: lifts } = await admin.from("known_lifts").select("lift, weight_kg, reps").eq("user_id", userId).order("lift");
  check("best lifts saved, empty rows skipped", JSON.stringify(lifts) === JSON.stringify([{ lift: "pull-up", weight_kg: 0, reps: 6 }, { lift: "squat", weight_kg: 90, reps: 5 }]), lifts);
  check("first glass logged today", water?.length === 1 && water[0]?.amount_ml === 250 && water[0]?.logged_on === localDay(today), water);

  // Plan answers: a new goal reaches the profile (Fuel’s label and targets) and the plan. Lose fat lifts like More
  // energy, so its plan row says maintain: the profile must still say lose.
  // Every goal the member can pick, at 24 and at 16: the profile gets what sign-up would have saved for that goal.
  const event = { id: "marathon" as const, date: { d: "18", m: "04", y: String(today.getFullYear() + 1) }, level: {} };
  for (const dob of ["2001-04-20", `${today.getFullYear() - 16}-01-15`]) {
    await admin.from("profiles").update({ date_of_birth: dob }).eq("id", userId);
    const [y, m, d] = dob.split("-") as [string, string, string];
    const age = ageOn(dob, today.getTime());
    for (const goal of goalsForAge(age)) {
      const change = { goal, ...(goal === "event" ? { event } : {}) };
      const atSignUp = buildOnboardingResult({ ...answers, ...change, dob: { d, m, y } }, today)?.goal;
      const outcome = await rebuildPlanWithAnswers(db, change, { today, localDay: localDay(today) });
      const { data: after } = await admin.from("profiles").select("goal").eq("id", userId).single();
      const plan = await getActivePlan(db);
      const shown = await currentPlanAnswers(db);
      check(`age ${age}, goal changed to ${goal}: profile saved as at sign-up (${atSignUp})`, outcome.kind === "saved" && atSignUp !== undefined && after?.goal === atSignUp && plan?.plan.id === outcome.plan.plan.id && shown?.goal === goal, { profile: after?.goal, plan: plan?.plan.name, answers: shown?.goal });
    }
  }
} catch (error) {
  check("run", false, error instanceof Error ? error.message : error);
} finally {
  if (userId) await admin.auth.admin.deleteUser(userId);
}

for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass || !detail ? "" : `: ${detail}`}`);
if (results.some(([, pass]) => !pass)) process.exit(1);
