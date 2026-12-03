// Seeds a demo member like Jake: profile, the active Upper/Lower plan from packages/core, and two weeks of food,
// water, sleep, 4 Cores progress and workouts. Game state is not written here: game-sync works it out on the server
// from the logs, the same way it does for every member.
//
// Usage: bun packages/api/scripts/seed.ts
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, and optionally SEED_EMAIL and SEED_PASSWORD.
// Re-running replaces the previous seed user (only a user this script created, marked seed: true).
//
// Data goes in through the typed API as the signed-in user, so the seed also exercises RLS and the API. The server
// stamps each log with the time it was written, so the script then dates the logs to the days they describe (only the
// secret key can do that), as if Jake had logged them as he went.
import { createClient } from "@supabase/supabase-js";
import { demoJakePlan, JAKE_PLAN_PREFS } from "@4core/core/training-plan";
import { seedJakeWorkouts } from "@4core/core/programmes";
import { computeTargets, JAKE_PROFILE } from "@4core/core/goals";
import { UK_FOODS, canNutrients, nutrientsForItem } from "@4core/core/foods";
import { SKUS } from "@4core/core/data";
import { buildCores } from "@4core/core/cores";
import type { LogEntry, MealType } from "@4core/core/log";
import {
  addFoodLog, addWater, createFourCoreClient, recordConsent, saveDailyProgress, savePlan, saveSessionFeedback,
  saveSleep, saveWorkout, syncGame, updateNotificationSettings, updateProfile, updateSettings,
} from "../src/index";
import { env } from "./management";

const DAYS = 14;
const email = process.env["SEED_EMAIL"] ?? "jake.demo@example.com";
const password = process.env["SEED_PASSWORD"] ?? `Demo-${crypto.randomUUID()}`;
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

const now = new Date();
const dayKey = (offset: number) => new Date(now.getTime() - offset * 864e5).toISOString().slice(0, 10);
const food = (id: string) => {
  const item = UK_FOODS.find((f) => f.id === id);
  if (!item) throw new Error(`Unknown food ${id}`);
  return item;
};

// A simple rotating menu. Each entry: meal, time, food id, servings.
const MENUS: Array<Array<[MealType, string, string, number]>> = [
  [["breakfast", "07:30", "uk-porridge-oats", 1], ["breakfast", "07:30", "uk-banana", 1], ["lunch", "12:45", "uk-chicken-breast", 1], ["lunch", "12:45", "uk-basmati-rice", 1], ["after-training", "18:30", "uk-whey-isolate", 1], ["dinner", "19:45", "uk-salmon", 1], ["dinner", "19:45", "uk-sweet-potato", 1], ["dinner", "19:45", "uk-broccoli", 1]],
  [["breakfast", "07:45", "uk-eggs", 1], ["breakfast", "07:45", "uk-sourdough", 1], ["lunch", "13:00", "uk-tesco-chick-bacon", 1], ["snacks", "16:00", "uk-greek-yogurt", 1], ["dinner", "19:30", "uk-beef-mince", 1], ["dinner", "19:30", "uk-pasta", 1], ["dinner", "19:30", "uk-spinach", 1]],
  [["breakfast", "08:00", "uk-greek-yogurt", 1], ["breakfast", "08:00", "uk-blueberries", 1], ["lunch", "12:30", "uk-pret-salmon-bowl", 1], ["snacks", "15:30", "uk-almonds", 1], ["after-training", "18:15", "uk-whey-isolate", 1], ["dinner", "20:00", "uk-sirloin", 1], ["dinner", "20:00", "uk-white-potato", 1]],
];

async function removePreviousSeed() {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const previous = data.users.find((u) => u.email === email);
    if (previous) {
      if (previous.user_metadata?.["seed"] !== true) throw new Error(`${email} exists and was not made by this script. Set SEED_EMAIL to another address.`);
      await admin.auth.admin.deleteUser(previous.id);
      console.log(`Removed the previous seed user.`);
      return;
    }
    if (data.users.length < 200) return;
  }
}

/** Dates a log to when it happened. Never later than now, so today's logs stay in the past. */
async function backdate(table: "food_logs" | "water_logs" | "workouts", id: string, at: string) {
  const when = new Date(Math.min(Date.parse(at), Date.now() - 60_000)).toISOString();
  const { error } = await admin.from(table).update({ created_at: when }).eq("id", id);
  if (error) throw new Error(`Could not date ${table} ${id}: ${error.message}`);
}

async function main() {
  await removePreviousSeed();
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { seed: true, first_name: "Jake", date_of_birth: "1994-03-14" },
  });
  if (error || !created.user) throw new Error(`Could not create the demo user: ${error?.message}`);
  const db = createFourCoreClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await db.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;

  // Profile and preferences.
  await updateProfile(db, {
    first_name: "Jake", username: "jake_demo", bio: "Upper/Lower, four days a week. Chasing a 140 kg squat.",
    sex: JAKE_PROFILE.sex, height_cm: JAKE_PROFILE.heightCm, weight_kg: JAKE_PROFILE.weightKg, activity: JAKE_PROFILE.activity, diet: JAKE_PROFILE.diet,
    goal: JAKE_PROFILE.goal, experience: JAKE_PLAN_PREFS.experience, training_days: JAKE_PROFILE.trainingDays, equipment: JAKE_PLAN_PREFS.equipment, units: "metric",
  });
  await updateSettings(db, { training_time_slot: "after-work", visibility: "friends" });
  await updateNotificationSettings(db, { offers: false });
  for (const kind of ["terms", "privacy", "health_data"] as const) await recordConsent(db, kind, true);

  // The active Upper/Lower plan, straight from packages/core.
  const plan = demoJakePlan();
  const saved = await savePlan(db, plan, { source: "generated", active: true });

  // Two weeks of workouts from the core demo history.
  const since = dayKey(DAYS - 1);
  const workouts = seedJakeWorkouts(now).filter((w) => w.date >= since && w.date <= dayKey(0));
  for (const w of workouts) {
    const stored = await saveWorkout(db, w, { planId: saved.plan.id, sync: false });
    await backdate("workouts", stored.id, `${w.date}T18:30:00Z`);
    await saveSessionFeedback(db, { workoutId: stored.id, dayId: w.dayId, date: w.date, feeling: w.title.startsWith("Lower") ? "hard" : "right" });
  }
  const trainingDates = new Set(workouts.map((w) => w.date));

  // Two weeks of food, water, sleep and 4 Cores.
  const age = 32;
  let foodCount = 0;
  for (let offset = DAYS - 1; offset >= 0; offset--) {
    const day = dayKey(offset);
    const trainingDay = trainingDates.has(day);
    const targets = computeTargets(JAKE_PROFILE, age, trainingDay);
    const menu = MENUS[offset % MENUS.length]!;
    let kcal = 0;
    let protein = 0;
    for (const [meal, time, id, qty] of menu) {
      const item = food(id);
      const nutrients = nutrientsForItem(item, "serving", qty);
      kcal += nutrients.kcal;
      protein += nutrients.protein;
      const entry: LogEntry = { id: "", date: day, time, meal, kind: "food", name: item.name, ...(item.brand ? { brand: item.brand } : {}), servingLabel: item.servingLabel, qty, nutrients, source: "search", pts: 0 };
      const logged = await addFoodLog(db, entry, { sync: false });
      await backdate("food_logs", logged.id, `${day}T${time}:00Z`);
      foodCount++;
    }
    // One 4Core can before training, or mid-afternoon on rest days.
    const sku = SKUS[offset % SKUS.length]!;
    const can = canNutrients(sku.id);
    const canTime = trainingDay ? "17:15" : "15:00";
    const canLog = await addFoodLog(db, { id: "", date: day, time: canTime, meal: trainingDay ? "before-training" : "snacks", kind: "4core", sku: sku.id, name: sku.name, servingLabel: "1 can", qty: 1, nutrients: can, source: "scan", pts: 10 }, { sync: false });
    await backdate("food_logs", canLog.id, `${day}T${canTime}:00Z`);
    foodCount++;
    kcal += can.kcal;
    protein += can.protein;

    const glasses = [500, 500, 750, 500, 750].slice(0, 3 + (offset % 3));
    for (const [i, ml] of glasses.entries()) {
      const glass = await addWater(db, day, ml, { sync: false });
      await backdate("water_logs", glass.id, `${day}T${String(9 + i * 2).padStart(2, "0")}:00:00Z`);
    }
    const waterMl = glasses.reduce((a, b) => a + b, 0) + 330;

    const sleepMin = 420 + ((offset * 37) % 75);
    const wake = new Date(`${day}T06:45:00Z`);
    await saveSleep(db, { slept_on: day, bedtime: new Date(wake.getTime() - sleepMin * 60_000).toISOString(), wake_time: wake.toISOString(), duration_min: sleepMin, quality: 3 + (offset % 3), resting_hr: 52 + (offset % 5), hrv_ms: 60 + (offset % 12), source: "Apple Health" });

    const cores = buildCores({
      kcal, kcalTarget: targets.kcal, protein, proteinTarget: targets.protein, waterMl, waterTargetMl: targets.waterMl, canCount: 1,
      trainingDay, workoutLoggedToday: trainingDay, restDayLogged: !trainingDay, sessionTime: trainingDay ? "18:00" : null,
      sleepHours: sleepMin / 60, readinessScore: 70 + (offset % 20),
    });
    const pct = (id: string) => cores.find((c) => c.id === id)?.value ?? 0;
    await saveDailyProgress(db, day, { energy: pct("energy"), performance: pct("performance"), hydration: pct("hydration"), recovery: pct("recovery") });
  }

  // Jake plays in the Gold league. Tiers are set by the weekly league job, so the script sets it with the secret key.
  const { error: tierError } = await admin.from("game_state").update({ league_tier: "Gold" }).eq("user_id", created.user.id);
  if (tierError) throw tierError;

  // XP, level, streak, freezes, badges and league XP, worked out by the server from the logs above.
  const game = await syncGame(db);

  console.log(`Seeded ${email}.`);
  console.log(`  Plan: ${saved.plan.name}, ${plan.days.filter((d) => d.exercises.length).length} sessions, active`);
  console.log(`  ${workouts.length} workouts, ${foodCount} food logs, ${DAYS} days of water, sleep and 4 Cores`);
  console.log(`  Level ${game.level}, ${game.xp} XP, ${game.weeklyXp} XP this week, ${game.streakDays}-day streak, ${game.freezes} freezes`);
  console.log(`  Badges: ${game.badges.join(", ") || "none"}`);
  if (!process.env["SEED_PASSWORD"]) console.log(`  Password (set SEED_PASSWORD to choose one): ${password}`);
}

await main();
