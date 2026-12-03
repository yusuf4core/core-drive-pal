import type { LogEntry } from "@4core/core/log";
import { currentUserId, unwrap, unwrapMaybe, type Db, type Tables, type TablesInsert } from "./client";
import { foodLogToRow, rowToFoodLog } from "./mappers";
import { afterGameWrite, type GameWriteOptions } from "./game";

export async function listFoodLogs(db: Db, from: string, to: string = from): Promise<LogEntry[]> {
  const rows = unwrap(await db.from("food_logs").select("*").gte("logged_on", from).lte("logged_on", to).order("logged_on").order("logged_time"));
  return rows.map(rowToFoodLog);
}

// Food, water and workout writes feed the game rules, so each one asks the server to recalculate (see game.ts).

export async function addFoodLog(db: Db, entry: LogEntry, opts: GameWriteOptions = {}): Promise<LogEntry> {
  const userId = await currentUserId(db);
  const saved = rowToFoodLog(unwrap(await db.from("food_logs").insert(foodLogToRow(entry, userId)).select("*").single()));
  await afterGameWrite(db, opts);
  return saved;
}

export async function deleteFoodLog(db: Db, id: string, opts: GameWriteOptions = {}): Promise<void> {
  unwrapMaybe(await db.from("food_logs").delete().eq("id", id));
  await afterGameWrite(db, opts);
}

export async function addWater(db: Db, day: string, amountMl: number, opts: GameWriteOptions = {}): Promise<Tables<"water_logs">> {
  const userId = await currentUserId(db);
  const saved = unwrap(await db.from("water_logs").insert({ user_id: userId, logged_on: day, amount_ml: Math.round(amountMl) }).select("*").single());
  await afterGameWrite(db, opts);
  return saved;
}

export async function deleteWater(db: Db, id: string, opts: GameWriteOptions = {}): Promise<void> {
  unwrapMaybe(await db.from("water_logs").delete().eq("id", id));
  await afterGameWrite(db, opts);
}

/** Millilitres per day, keyed YYYY-MM-DD, as the app's waterMl record. */
export async function waterByDay(db: Db, from: string, to: string = from): Promise<Record<string, number>> {
  const rows = unwrap(await db.from("water_logs").select("logged_on, amount_ml").gte("logged_on", from).lte("logged_on", to));
  const totals: Record<string, number> = {};
  for (const r of rows) totals[r.logged_on] = (totals[r.logged_on] ?? 0) + r.amount_ml;
  return totals;
}

export async function saveSleep(db: Db, sleep: Omit<TablesInsert<"sleep_logs">, "user_id">) {
  const userId = await currentUserId(db);
  return unwrap(await db.from("sleep_logs").upsert({ ...sleep, user_id: userId }, { onConflict: "user_id,slept_on" }).select("*").single());
}

export async function listSleep(db: Db, from: string, to: string) {
  return unwrap(await db.from("sleep_logs").select("*").gte("slept_on", from).lte("slept_on", to).order("slept_on"));
}

/** One row per day with the 4 Cores percentages. Writing a day again replaces it. */
export async function saveDailyProgress(db: Db, day: string, cores: { energy: number; performance: number; hydration: number; recovery: number }) {
  const userId = await currentUserId(db);
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n * 10) / 10));
  return unwrap(
    await db
      .from("daily_progress")
      .upsert({ user_id: userId, day, energy_pct: clamp(cores.energy), performance_pct: clamp(cores.performance), hydration_pct: clamp(cores.hydration), recovery_pct: clamp(cores.recovery) }, { onConflict: "user_id,day" })
      .select("*")
      .single(),
  );
}

export async function listDailyProgress(db: Db, from: string, to: string) {
  return unwrap(await db.from("daily_progress").select("*").gte("day", from).lte("day", to).order("day"));
}

export async function listSavedMeals(db: Db) {
  return unwrap(await db.from("saved_meals").select("*").order("created_at", { ascending: false }));
}

export async function saveMeal(db: Db, meal: Omit<TablesInsert<"saved_meals">, "user_id">) {
  const userId = await currentUserId(db);
  return unwrap(await db.from("saved_meals").insert({ ...meal, user_id: userId }).select("*").single());
}

export async function listSavedFoods(db: Db) {
  return unwrap(await db.from("saved_foods").select("*").order("name"));
}

export async function saveFood(db: Db, food: Omit<TablesInsert<"saved_foods">, "user_id">) {
  const userId = await currentUserId(db);
  return unwrap(await db.from("saved_foods").insert({ ...food, user_id: userId }).select("*").single());
}
