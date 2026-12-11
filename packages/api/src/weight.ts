// Weigh-ins, and the calorie changes that follow them. Private to the member: never on Squad.
import type { CalorieChange, WeighIn } from "@4core/core/body-response";
import { currentUserId, unwrap, unwrapMaybe, type Db } from "./client";

export async function listWeighIns(db: Db, from: string): Promise<WeighIn[]> {
  return unwrap(await db.from("weigh_ins").select("weighed_on, weight_kg").gte("weighed_on", from).order("weighed_on")).map((r) => ({ date: r.weighed_on, kg: Number(r.weight_kg) }));
}

/** One weigh-in a day: a second one replaces the first. The newest is also the profile's weight. */
export async function saveWeighIn(db: Db, weighIn: WeighIn): Promise<void> {
  const userId = await currentUserId(db);
  unwrapMaybe(await db.from("weigh_ins").upsert({ user_id: userId, weighed_on: weighIn.date, weight_kg: weighIn.kg }, { onConflict: "user_id,weighed_on" }));
}

export async function listCalorieChanges(db: Db): Promise<CalorieChange[]> {
  return unwrap(await db.from("calorie_adjustments").select("adjusted_on, kcal, message").order("adjusted_on")).map((r) => ({ date: r.adjusted_on, kcal: r.kcal, message: r.message }));
}

/** Saves a change worked out by adaptCalories. A second on the same day is left out, so two phones cannot both add one. */
export async function saveCalorieChange(db: Db, change: CalorieChange): Promise<void> {
  const userId = await currentUserId(db);
  unwrapMaybe(await db.from("calorie_adjustments").upsert({ user_id: userId, adjusted_on: change.date, kcal: change.kcal, message: change.message }, { onConflict: "user_id,adjusted_on", ignoreDuplicates: true }));
}
