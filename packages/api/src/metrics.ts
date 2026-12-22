// Metrics: reads the member’s own daily figures for the Metrics screen. Read only, from tables that already exist:
// sleep_logs (one night a day, logged by hand or imported) and daily_health (one row a day per connected source).
// The rules that turn them into cards are packages/core/src/metrics.ts.
import type { HealthDay, SleepNight } from "@4core/core/metrics";
import { unwrap, type Db } from "./client";

/** Every night and every source’s day from `from` to `to` (YYYY-MM-DD, both included). Row level security keeps it to the member. */
export async function listMetricDays(db: Db, from: string, to: string): Promise<{ sleep: SleepNight[]; days: HealthDay[] }> {
  const [sleep, days] = await Promise.all([
    db.from("sleep_logs").select("slept_on, duration_min, source").gte("slept_on", from).lte("slept_on", to).order("slept_on"),
    db.from("daily_health").select("day, source, steps, resting_hr, hrv_ms, active_kcal").gte("day", from).lte("day", to).order("day"),
  ]);
  return {
    sleep: unwrap(sleep).map((r) => ({ date: r.slept_on, minutes: r.duration_min, source: r.source })),
    days: unwrap(days).map((r) => ({ date: r.day, source: r.source, steps: r.steps, restingHr: r.resting_hr, hrvMs: r.hrv_ms === null ? null : Number(r.hrv_ms), activeKcal: r.active_kcal })),
  };
}
