// Body metrics, the weekly nutrition check-in and big plan changes. Private to the member: never on Squad.
// Rules: packages/core/src/body-metrics.ts, nutrition-checkin.ts and adaptive-training.ts.
import type { BodyEntry, MetricSource } from "@4core/core/body-metrics";
import { appliedMessage, type CheckIn } from "@4core/core/nutrition-checkin";
import { t } from "@4core/core/i18n";
import { currentUserId, unwrap, unwrapMaybe, type Db } from "./client";

const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** Every reading from a date on, weight and the rest together, one entry per day and source. Oldest first. */
export async function listBodyEntries(db: Db, from: string): Promise<BodyEntry[]> {
  const [weights, others] = await Promise.all([
    db.from("weigh_ins").select("weighed_on, weight_kg, source").gte("weighed_on", from).order("weighed_on"),
    db.from("body_measurements").select("measured_on, body_fat_pct, muscle_pct, waist_cm, source").gte("measured_on", from).order("measured_on"),
  ]);
  const byKey = new Map<string, BodyEntry>();
  const at = (date: string, source: MetricSource) => {
    const key = `${date} ${source}`;
    if (!byKey.has(key)) byKey.set(key, { date, source });
    return byKey.get(key)!;
  };
  for (const r of unwrap(weights)) at(r.weighed_on, r.source as MetricSource).weightKg = Number(r.weight_kg);
  for (const r of unwrap(others)) Object.assign(at(r.measured_on, r.source as MetricSource), { bodyFatPct: num(r.body_fat_pct), musclePct: num(r.muscle_pct), waistCm: num(r.waist_cm) });
  return [...byKey.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Saves a day’s readings, checked first with checkEntry in core. Weight goes to weigh_ins (and from there to the
 * profile); the rest to body_measurements. A value left out is cleared for that day.
 */
export async function saveBodyEntry(db: Db, entry: BodyEntry): Promise<void> {
  const userId = await currentUserId(db);
  const source = entry.source ?? "manual";
  if (entry.weightKg != null) {
    unwrapMaybe(await db.from("weigh_ins").upsert({ user_id: userId, weighed_on: entry.date, weight_kg: entry.weightKg, source }, { onConflict: "user_id,weighed_on" }));
  }
  const rest = { body_fat_pct: entry.bodyFatPct ?? null, muscle_pct: entry.musclePct ?? null, waist_cm: entry.waistCm ?? null };
  if (rest.body_fat_pct === null && rest.muscle_pct === null && rest.waist_cm === null) {
    unwrapMaybe(await db.from("body_measurements").delete().eq("measured_on", entry.date));
  } else {
    unwrapMaybe(await db.from("body_measurements").upsert({ user_id: userId, measured_on: entry.date, source, ...rest }, { onConflict: "user_id,measured_on" }));
  }
}

/** Removes a day’s readings: weight and the rest. */
export async function deleteBodyEntry(db: Db, date: string): Promise<void> {
  unwrapMaybe(await db.from("weigh_ins").delete().eq("weighed_on", date));
  unwrapMaybe(await db.from("body_measurements").delete().eq("measured_on", date));
}

export type BodyTarget = { targetKg: number | null; targetDate: string | null };

/**
 * Saves a target weight and date, checked first with checkTarget in core. Nulls clear it. The database refuses an
 * under 18's target below their weight too (profiles_youth_body): that refusal gets core's own words.
 */
export async function saveBodyTarget(db: Db, target: BodyTarget): Promise<void> {
  const userId = await currentUserId(db);
  const result = await db.from("profiles").update({ target_weight_kg: target.targetKg, target_date: target.targetKg === null ? null : target.targetDate }).eq("id", userId);
  if (result.error?.hint === "youth_target") throw new Error(t("plan:bodyMetrics.youthNoLoss"));
  unwrapMaybe(result);
}

/** Calories logged each day from a date on (entry totals). */
export async function dailyIntake(db: Db, from: string): Promise<Array<{ date: string; kcal: number }>> {
  const rows = unwrap(await db.from("food_logs").select("logged_on, kcal").gte("logged_on", from).limit(5000));
  const days = new Map<string, number>();
  for (const r of rows) days.set(r.logged_on, (days.get(r.logged_on) ?? 0) + Number(r.kcal));
  return [...days.entries()].map(([date, kcal]) => ({ date, kcal })).sort((a, b) => a.date.localeCompare(b.date));
}

export type CheckInKind = "nutrition" | "fewer-days";
export type CheckInAnswer = { kind: CheckInKind; weekOf: string; decision: "applied" | "kept"; reason: string; changeKcal: number | null; estimateKcal: number | null };

export async function listCheckIns(db: Db, from: string): Promise<CheckInAnswer[]> {
  return unwrap(await db.from("plan_checkins").select("kind, week_of, decision, reason, change_kcal, estimate_kcal").gte("week_of", from).order("week_of")).map((r) => ({
    kind: r.kind as CheckInKind, weekOf: r.week_of, decision: r.decision as "applied" | "kept", reason: r.reason, changeKcal: r.change_kcal, estimateKcal: r.estimate_kcal,
  }));
}

async function saveAnswer(db: Db, a: CheckInAnswer): Promise<void> {
  const userId = await currentUserId(db);
  unwrapMaybe(await db.from("plan_checkins").upsert({ user_id: userId, kind: a.kind, week_of: a.weekOf, decision: a.decision, reason: a.reason.slice(0, 400), change_kcal: a.changeKcal, estimate_kcal: a.estimateKcal }, { onConflict: "user_id,kind,week_of", ignoreDuplicates: true }));
}

/**
 * The member’s answer to this week’s nutrition check-in. Apply adds the change to their calories (calorie_adjustments,
 * which the profile sums); Keep only records the answer, so it is not asked again this week.
 */
export async function answerNutritionCheckIn(db: Db, checkIn: Extract<CheckIn, { weekOf: string }>, decision: "applied" | "kept", today: string): Promise<void> {
  if (decision === "applied" && checkIn.change !== 0) {
    const userId = await currentUserId(db);
    unwrapMaybe(await db.from("calorie_adjustments").upsert({ user_id: userId, adjusted_on: today, kcal: checkIn.change, message: appliedMessage(checkIn.change) }, { onConflict: "user_id,adjusted_on" }));
  }
  await saveAnswer(db, { kind: "nutrition", weekOf: checkIn.weekOf, decision, reason: checkIn.reason, changeKcal: checkIn.change || null, estimateKcal: checkIn.estimateKcal });
}

/** Records Apply or Not now on a big training change. Applying it (a new plan) is done by the caller first. */
export async function answerPlanChange(db: Db, kind: Exclude<CheckInKind, "nutrition">, weekOf: string, decision: "applied" | "kept", reason: string): Promise<void> {
  await saveAnswer(db, { kind, weekOf, decision, reason, changeKcal: null, estimateKcal: null });
}
