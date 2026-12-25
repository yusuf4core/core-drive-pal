import type { FoodItem } from "@4core/core/foods";
import type { LogEntry, SavedMeal } from "@4core/core/log";
import { currentUserId, unwrap, unwrapMaybe, type Db, type Tables, type TablesInsert } from "./client";
import { foodItemToSavedRow, foodLogToRow, rowToCatalogueFood, rowToFoodLog, rowToSavedFood, rowToSavedMeal, savedMealToRow } from "./mappers";
import { afterGameWrite, type GameWriteOptions } from "./game";

export async function listFoodLogs(db: Db, from: string, to: string = from): Promise<LogEntry[]> {
  const rows = unwrap(await db.from("food_logs").select("*").gte("logged_on", from).lte("logged_on", to).order("logged_on").order("logged_time"));
  return rows.map(rowToFoodLog);
}

// Food, water, sleep and workout writes feed the game rules, so each one asks the server to recalculate (see game.ts).

export async function addFoodLog(db: Db, entry: LogEntry, opts: GameWriteOptions = {}): Promise<LogEntry> {
  const userId = await currentUserId(db);
  const saved = rowToFoodLog(unwrap(await db.from("food_logs").insert(foodLogToRow(entry, userId)).select("*").single()));
  await afterGameWrite(db, opts);
  return saved;
}

/**
 * Logs several entries in one write, then syncs the game once. Entries made on the phone carry UUIDs, so a write
 * that is replayed after being queued offline updates the same rows instead of adding them twice.
 */
export async function addFoodLogs(db: Db, entries: LogEntry[], opts: GameWriteOptions = {}): Promise<LogEntry[]> {
  if (entries.length === 0) return [];
  const userId = await currentUserId(db);
  const rows = entries.map((e) => foodLogToRow(e, userId));
  const saved = unwrap(await db.from("food_logs").upsert(rows, { onConflict: "id" }).select("*"));
  await afterGameWrite(db, opts);
  return saved.map(rowToFoodLog);
}

/** Changes an entry's portion, name or nutrients in place. */
export async function updateFoodLog(db: Db, entry: LogEntry, opts: GameWriteOptions = {}): Promise<LogEntry> {
  const userId = await currentUserId(db);
  const { id: _id, user_id: _u, ...changes } = foodLogToRow(entry, userId);
  const saved = rowToFoodLog(unwrap(await db.from("food_logs").update(changes).eq("id", entry.id).select("*").single()));
  await afterGameWrite(db, opts);
  return saved;
}

/** Food logged since a day, newest first. Feeds recents and the copy menus. */
export async function listRecentFoodLogs(db: Db, from: string, limit = 300): Promise<LogEntry[]> {
  const rows = unwrap(await db.from("food_logs").select("*").gte("logged_on", from).order("logged_on", { ascending: false }).order("logged_time", { ascending: false }).limit(limit));
  return rows.map(rowToFoodLog);
}

export async function deleteFoodLog(db: Db, id: string, opts: GameWriteOptions = {}): Promise<void> {
  unwrapMaybe(await db.from("food_logs").delete().eq("id", id));
  await afterGameWrite(db, opts);
}

/**
 * Pass a phone-made UUID as id so a queued write replays without adding the water twice. `loggedAt`: the time an entry
 * was first logged, for an Undo that puts a removed entry back as it was. Left out, the server stamps the time.
 */
export async function addWater(db: Db, day: string, amountMl: number, opts: GameWriteOptions & { id?: string; loggedAt?: string } = {}): Promise<Tables<"water_logs">> {
  const userId = await currentUserId(db);
  const row = { user_id: userId, logged_on: day, amount_ml: Math.round(amountMl), ...(opts.id ? { id: opts.id } : {}), ...(opts.loggedAt ? { logged_at: opts.loggedAt } : {}) };
  const saved = unwrap(await db.from("water_logs").upsert(row, { onConflict: "id" }).select("*").single());
  await afterGameWrite(db, opts);
  return saved;
}

export async function deleteWater(db: Db, id: string, opts: GameWriteOptions = {}): Promise<void> {
  unwrapMaybe(await db.from("water_logs").delete().eq("id", id));
  await afterGameWrite(db, opts);
}

export async function listWater(db: Db, from: string, to: string = from): Promise<Array<Tables<"water_logs">>> {
  return unwrap(await db.from("water_logs").select("*").gte("logged_on", from).lte("logged_on", to).order("logged_at"));
}

/** Millilitres per day, keyed YYYY-MM-DD, as the app's waterMl record. */
export async function waterByDay(db: Db, from: string, to: string = from): Promise<Record<string, number>> {
  const rows = unwrap(await db.from("water_logs").select("logged_on, amount_ml").gte("logged_on", from).lte("logged_on", to));
  const totals: Record<string, number> = {};
  for (const r of rows) totals[r.logged_on] = (totals[r.logged_on] ?? 0) + r.amount_ml;
  return totals;
}

export async function saveSleep(db: Db, sleep: Omit<TablesInsert<"sleep_logs">, "user_id">, opts: GameWriteOptions = {}) {
  const userId = await currentUserId(db);
  // Logged by the member: it replaces a night from a watch, and an import never overwrites it.
  const saved = unwrap(await db.from("sleep_logs").upsert({ source: "manual", ...sleep, user_id: userId }, { onConflict: "user_id,slept_on" }).select("*").single());
  await afterGameWrite(db, opts);
  return saved;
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

export async function listSavedMeals(db: Db): Promise<SavedMeal[]> {
  const rows = unwrap(await db.from("saved_meals").select("*").order("created_at", { ascending: false }));
  return rows.map(rowToSavedMeal);
}

export async function saveMeal(db: Db, meal: Omit<SavedMeal, "id"> & { id?: string }): Promise<SavedMeal> {
  const userId = await currentUserId(db);
  return rowToSavedMeal(unwrap(await db.from("saved_meals").upsert(savedMealToRow(meal, userId), { onConflict: "id" }).select("*").single()));
}

export async function deleteSavedMeal(db: Db, id: string): Promise<void> {
  unwrapMaybe(await db.from("saved_meals").delete().eq("id", id));
}

/** The member's own foods, as FoodItems with ids "saved:<uuid>". */
export async function listSavedFoods(db: Db): Promise<FoodItem[]> {
  const rows = unwrap(await db.from("saved_foods").select("*").order("name"));
  return rows.map(rowToSavedFood);
}

/** Saves the member's own food, such as an edited shared food or a manual entry for an unknown barcode. */
export async function saveFood(db: Db, food: FoodItem & { basedOn?: string }, opts: { id?: string } = {}): Promise<FoodItem> {
  const userId = await currentUserId(db);
  const row = { ...foodItemToSavedRow(food, userId), ...(opts.id ? { id: opts.id } : {}) };
  return rowToSavedFood(unwrap(await db.from("saved_foods").upsert(row, { onConflict: "id" }).select("*").single()));
}

/** The member's newest own food for a barcode. Their own version wins over every database. */
export async function savedFoodByBarcode(db: Db, barcode: string): Promise<FoodItem | null> {
  const rows = unwrap(await db.from("saved_foods").select("*").eq("barcode", barcode).order("created_at", { ascending: false }).limit(1));
  return rows[0] ? rowToSavedFood(rows[0]) : null;
}

/** Our shared foods catalogue. Read-only for members. */
export async function searchCatalogue(db: Db, query: string, limit = 20): Promise<FoodItem[]> {
  const terms = query.trim().split(/\s+/).filter(Boolean).slice(0, 4);
  let q = db.from("foods").select("*");
  for (const t of terms) q = q.or(`name.ilike.%${t.replace(/[%,()]/g, "")}%,brand.ilike.%${t.replace(/[%,()]/g, "")}%`);
  return unwrap(await q.order("name").limit(limit)).map(rowToCatalogueFood);
}

export async function catalogueByBarcode(db: Db, barcode: string): Promise<FoodItem | null> {
  const row = unwrapMaybe(await db.from("foods").select("*").eq("barcode", barcode).maybeSingle());
  return row ? rowToCatalogueFood(row) : null;
}
