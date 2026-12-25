// Live check of Fuel logging through packages/api: a fresh test user logs food in one batch (and again, as a queued
// write would replay), copies it, edits a shared food into their own version, saves and deletes a meal, logs water
// with a phone-made id, and game-sync awards XP for it. The user is deleted after.
//
// Usage: bun packages/api/tests/fuel.ts
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
import "../scripts/not-live";
import { createClient } from "@supabase/supabase-js";
import { draftFromEntry, draftFromFood, draftToEntry, ownVersionOf, previousDay, setMacro, setName } from "@4core/core/fuel";
import { ukFoodById } from "@4core/core/foods";
import {
  addFoodLogs, addWater, catalogueByBarcode, createFourCoreClient, deleteFoodLog, deleteSavedMeal, deleteWater, getGameState, listFoodLogs,
  listSavedFoods, listSavedMeals, listWater, saveFood, savedFoodByBarcode, saveMeal, searchCatalogue, updateFoodLog,
} from "../src/index";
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

const d = new Date();
const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

let userId: string | null = null;
try {
  const email = `fuel-${run}@example.com`;
  const password = `Fuel-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Fuel", date_of_birth: "1995-02-11" } });
  if (error) throw error;
  userId = data.user.id;
  const db = createFourCoreClient(url, need("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: e } = await db.auth.signInWithPassword({ email, password });
  if (e) throw e;

  const oats = ukFoodById("uk-porridge-oats")!;
  const banana = ukFoodById("uk-banana")!;
  const yesterday = previousDay(today);
  const breakfast = [
    draftToEntry(draftFromFood(oats, "search"), { id: crypto.randomUUID(), date: yesterday, time: "07:30", meal: "breakfast" }),
    draftToEntry(draftFromFood(banana, "search"), { id: crypto.randomUUID(), date: yesterday, time: "07:31", meal: "breakfast" }),
  ];
  await addFoodLogs(db, breakfast);
  await addFoodLogs(db, breakfast, { sync: false }); // a queued write replayed
  check("a replayed batch does not log twice", (await listFoodLogs(db, yesterday)).length === 2);

  const copied = (await listFoodLogs(db, yesterday)).map((e) => draftToEntry(draftFromEntry(e, "copy"), { id: crypto.randomUUID(), date: today, time: "08:00", meal: "breakfast" }));
  const saved = await addFoodLogs(db, copied);
  check("copies yesterday's breakfast with source copy", saved.length === 2 && saved.every((s) => s.source === "copy" && !s.edited), saved.map((s) => [s.source, s.edited]));

  const game = await getGameState(db);
  check("game-sync awarded XP for the meals", game.xp > 0, game.xp);

  const edited = setMacro(setName(draftFromFood(banana, "barcode"), "Banana, large"), "kcal", 140);
  const own = ownVersionOf(edited)!;
  const mine = await saveFood(db, own);
  check("an edited shared food is saved as the member's own", mine.id.startsWith("saved:") && mine.name === "Banana, large", mine);
  const shared = (await searchCatalogue(db, "banana")).find((f) => f.id === "uk-banana");
  check("the shared food is unchanged", shared?.name === "Banana, medium" && shared.per100g.kcal === 89, shared);
  const logged = (await addFoodLogs(db, [draftToEntry(edited, { id: crypto.randomUUID(), date: today, time: "10:00", meal: "snacks" })]))[0]!;
  check("the edited log is flagged", logged.edited === true && logged.source === "barcode" && logged.nutrients.kcal === 140, logged);
  const relabelled = await updateFoodLog(db, { ...logged, amount: 2, qty: 2, nutrients: { ...logged.nutrients, kcal: 280 } });
  check("an entry can be edited after saving", relabelled.qty === 2 && relabelled.nutrients.kcal === 280, relabelled);

  const manual = await saveFood(db, { id: "", name: "Test bar", barcode: "5012345678900", servingLabel: "60 g", servingGrams: 60, per100g: { ...oats.per100g } });
  check("a manual barcode food is found by barcode", (await savedFoodByBarcode(db, "5012345678900"))?.id === manual.id);
  check("the catalogue finds a barcode", (await catalogueByBarcode(db, "5000159484695"))?.id === "uk-snickers");
  check("saved foods list the member's own", (await listSavedFoods(db)).length === 2);

  const meal = await saveMeal(db, { name: "Usual breakfast", meal: "breakfast", items: saved.map((s) => ({ kind: s.kind, name: s.name, servingLabel: s.servingLabel, qty: s.qty, nutrients: s.nutrients })) });
  check("a slot saves as a meal", (await listSavedMeals(db)).some((m) => m.id === meal.id && m.items.length === 2));
  await deleteSavedMeal(db, meal.id);
  check("a saved meal can be deleted", !(await listSavedMeals(db)).some((m) => m.id === meal.id));

  const waterId = crypto.randomUUID();
  await addWater(db, today, 250, { id: waterId });
  await addWater(db, today, 250, { id: waterId, sync: false });
  check("water with a phone-made id logs once", (await listWater(db, today)).length === 1);

  // Undo on a removed entry puts it back as it was: the same id, amount and logged time, not the time of the Undo.
  const [firstGlass] = await listWater(db, today);
  await deleteWater(db, firstGlass!.id, { sync: false });
  await new Promise((r) => setTimeout(r, 1100));
  await addWater(db, today, firstGlass!.amount_ml, { id: firstGlass!.id, loggedAt: firstGlass!.logged_at, sync: false });
  await addWater(db, today, firstGlass!.amount_ml, { id: firstGlass!.id, loggedAt: firstGlass!.logged_at, sync: false });
  const restored = await listWater(db, today);
  check(
    "an Undo puts the water back with its own logged time, once",
    restored.length === 1 && restored[0]!.id === firstGlass!.id && restored[0]!.amount_ml === firstGlass!.amount_ml && Date.parse(restored[0]!.logged_at) === Date.parse(firstGlass!.logged_at),
    restored,
  );
  const plainId = crypto.randomUUID();
  const stamped = await addWater(db, today, 330, { id: plainId, sync: false });
  check("water added without a time is stamped by the server", Date.parse(stamped.logged_at) > Date.parse(firstGlass!.logged_at), stamped.logged_at);
  await deleteWater(db, plainId, { sync: false });

  await deleteFoodLog(db, logged.id);
  check("an entry can be deleted", !(await listFoodLogs(db, today)).some((e) => e.id === logged.id));
} catch (error) {
  check("ran without errors", false, String(error));
} finally {
  if (userId) {
    const { error } = await admin.auth.admin.deleteUser(userId);
    console.log(`Test user deleted: ${error ? `NO (${error.message})` : "yes"}`);
  }
}

for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass || !detail ? "" : `  ${detail}`}`);
if (results.some(([, pass]) => !pass)) process.exit(1);
