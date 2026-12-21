// Writing imported activities, nights and daily figures for a member, with the dedupe rule from packages/core. Used by
// the connections function for Strava and Google Health. Health Connect is written from the phone through
// packages/api (importActivities), with the same rules.
import {
  VIA_HEALTH_CONNECT, duplicatesToDrop, importedEntry, resolveImport, shouldWriteSleep, type HeldActivity, type ImportedActivity, type Provider, type SleepSource,
} from "../../../packages/core/src/activity-sources.ts";
import type { adminClient } from "./http.ts";
import { shouldWriteBodyReading, type BodyEntry } from "../../../packages/core/src/body-metrics.ts";

type Admin = ReturnType<typeof adminClient>;

const DAY_MS = 86_400_000;
const shiftDate = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

type HeldRow = { id: string; started_at: string | null; imported_from: string | null; cardio_sessions: Array<{ source: string; external_id: string | null; started_at: string | null; duration_sec: number }> };

/** The member's finished activities around a date: anything that could be the same activity as one arriving. */
export async function heldActivities(admin: Admin, userId: string, date: string): Promise<HeldActivity[]> {
  const { data, error } = await admin
    .from("workouts")
    .select("id, started_at, imported_from, cardio_sessions(source, external_id, started_at, duration_sec)")
    .eq("user_id", userId)
    .gte("performed_on", shiftDate(date, -1))
    .lte("performed_on", shiftDate(date, 1))
    .not("finished_at", "is", null);
  if (error) throw new Error(`Could not read workouts: ${error.message}`);
  return (data as unknown as HeldRow[]).flatMap((w) => {
    const c = w.cardio_sessions[0];
    const startedAt = Date.parse(c?.started_at ?? w.started_at ?? "");
    if (!c || !Number.isFinite(startedAt)) return [];
    return [{ id: w.id, source: c.source, externalId: c.external_id, startedAt, durationSec: c.duration_sec }];
  });
}

function rowsFor(userId: string, a: ImportedActivity, date: string, id: string) {
  const entry = importedEntry(a, { id, date, week: 1 });
  const ex = entry.exercises[0]!;
  const set = ex.sets[0]!;
  const c = entry.cardio!;
  return {
    workout: {
      id,
      user_id: userId,
      programme_id: entry.programmeId,
      day_id: entry.dayId,
      title: entry.title,
      performed_on: date,
      week: entry.week,
      duration_min: entry.durationMin,
      volume_kg: 0,
      prs: [],
      started_at: new Date(entry.startedAt!).toISOString(),
      finished_at: new Date(entry.finishedAt!).toISOString(),
      auto_finished: false,
      planned_sets: 1,
      target_share: null,
      imported_from: a.source,
    },
    set: {
      user_id: userId,
      workout_id: id,
      exercise_position: 0,
      set_position: 0,
      exercise_id: ex.exerciseId,
      exercise_name: ex.name,
      is_lower: true,
      weight_kg: 0,
      reps: set.reps,
      rpe: set.rpe,
      done: true,
      set_type: "working",
      note: ex.note ?? null,
      completed_at: new Date(set.completedAt!).toISOString(),
    },
    cardio: {
      user_id: userId,
      workout_id: id,
      activity: c.activity ?? "run",
      performed_on: date,
      tracking_type: c.trackingType,
      distance_km: c.distanceKm,
      duration_sec: c.durationSec,
      avg_pace_sec_km: c.avgPaceSecKm,
      avg_hr: c.avgHr,
      max_hr: c.maxHr,
      heart_rate_zones: [],
      steps: c.steps,
      calories: c.calories,
      splits: [],
      route: [],
      source: c.source,
      external_id: a.externalId,
      started_at: new Date(a.startedAt).toISOString(),
      ...(c.elevationGainM !== undefined ? { elevation_gain_m: c.elevationGainM } : {}),
    },
  };
}

export type ImportResult = "inserted" | "updated" | "skipped";

/** Brings one activity in, or updates it, or skips it when a better copy is held. */
export async function writeActivity(admin: Admin, userId: string, a: ImportedActivity, date: string): Promise<ImportResult> {
  const held = await heldActivities(admin, userId, date);
  const decision = resolveImport(a, held);
  if (decision.action === "skip") return "skipped";
  if (decision.action === "update") {
    const rows = rowsFor(userId, a, date, decision.id);
    const { id: _id, user_id: _u, ...workout } = rows.workout;
    const w = await admin.from("workouts").update(workout).eq("id", decision.id).eq("user_id", userId);
    if (w.error) throw new Error(w.error.message);
    const { user_id: _cu, workout_id: _cw, ...cardio } = rows.cardio;
    const c = await admin.from("cardio_sessions").update(cardio).eq("workout_id", decision.id).eq("user_id", userId);
    if (c.error) throw new Error(c.error.message);
    const s = await admin.from("workout_sets").update({ reps: rows.set.reps, note: rows.set.note, completed_at: rows.set.completed_at }).eq("workout_id", decision.id).eq("user_id", userId);
    if (s.error) throw new Error(s.error.message);
    return "updated";
  }
  if (decision.replaceIds.length) {
    const d = await admin.from("workouts").delete().in("id", decision.replaceIds).eq("user_id", userId).not("imported_from", "is", null);
    if (d.error) throw new Error(d.error.message);
  }
  const rows = rowsFor(userId, a, date, crypto.randomUUID());
  const w = await admin.from("workouts").insert(rows.workout);
  if (w.error) throw new Error(w.error.message);
  const s = await admin.from("workout_sets").insert(rows.set);
  const c = s.error ? s : await admin.from("cardio_sessions").insert(rows.cardio);
  if (s.error || c.error) {
    // Half a workout is worse than none: take it back out.
    await admin.from("workouts").delete().eq("id", rows.workout.id);
    throw new Error((s.error ?? c.error)!.message);
  }
  return "inserted";
}

/** Drops imported copies of anything held twice around a date. Run after a batch, as a safety net. */
export async function dropDuplicates(admin: Admin, userId: string, date: string): Promise<number> {
  const drop = duplicatesToDrop(await heldActivities(admin, userId, date));
  if (!drop.length) return 0;
  const { error } = await admin.from("workouts").delete().in("id", drop).eq("user_id", userId).not("imported_from", "is", null);
  if (error) throw new Error(error.message);
  return drop.length;
}

/** An imported activity that the source has deleted. */
export async function deleteActivity(admin: Admin, userId: string, source: string, externalId: string): Promise<void> {
  const { data, error } = await admin.from("cardio_sessions").select("workout_id").eq("user_id", userId).eq("source", source).eq("external_id", externalId);
  if (error) throw new Error(error.message);
  const ids = (data ?? []).flatMap((r) => (r.workout_id ? [r.workout_id as string] : []));
  if (!ids.length) return;
  const d = await admin.from("workouts").delete().in("id", ids).eq("user_id", userId).not("imported_from", "is", null);
  if (d.error) throw new Error(d.error.message);
}

/** A night's sleep, written only where no better source holds that night. */
export async function writeSleep(admin: Admin, userId: string, source: SleepSource, night: { sleptOn: string; minutes: number; bedtime: string | null; wakeTime: string | null }): Promise<boolean> {
  const minutes = Math.round(night.minutes);
  if (minutes <= 0 || minutes > 1440) return false;
  const { data: held, error } = await admin.from("sleep_logs").select("source").eq("user_id", userId).eq("slept_on", night.sleptOn).maybeSingle();
  if (error) throw new Error(error.message);
  if (!shouldWriteSleep(source, held?.source ?? null)) return false;
  const row = { user_id: userId, slept_on: night.sleptOn, duration_min: minutes, bedtime: night.bedtime, wake_time: night.wakeTime, source };
  const w = await admin.from("sleep_logs").upsert(row, { onConflict: "user_id,slept_on" });
  if (w.error) throw new Error(w.error.message);
  return true;
}

/**
 * A day's weight and body fat from an app (importedReading in core has already checked it). Never over a reading
 * entered by hand. Returns whether anything was written.
 */
export async function writeBodyReading(admin: Admin, userId: string, r: BodyEntry): Promise<boolean> {
  const source = r.source ?? "google_health";
  let wrote = false;
  if (r.weightKg != null) {
    const { data: held, error } = await admin.from("weigh_ins").select("source").eq("user_id", userId).eq("weighed_on", r.date).maybeSingle();
    if (error) throw new Error(error.message);
    if (shouldWriteBodyReading(source, held?.source)) {
      const w = await admin.from("weigh_ins").upsert({ user_id: userId, weighed_on: r.date, weight_kg: r.weightKg, source }, { onConflict: "user_id,weighed_on" });
      if (w.error) throw new Error(w.error.message);
      wrote = true;
    }
  }
  if (r.bodyFatPct != null) {
    const { data: held, error } = await admin.from("body_measurements").select("source").eq("user_id", userId).eq("measured_on", r.date).maybeSingle();
    if (error) throw new Error(error.message);
    if (shouldWriteBodyReading(source, held?.source)) {
      const w = await admin.from("body_measurements").upsert({ user_id: userId, measured_on: r.date, body_fat_pct: r.bodyFatPct, source }, { onConflict: "user_id,measured_on" });
      if (w.error) throw new Error(w.error.message);
      wrote = true;
    }
  }
  return wrote;
}

export type DayFigures = { day: string; steps?: number | null; restingHr?: number | null; hrvMs?: number | null; activeKcal?: number | null };

/** A day's figures from one source. Figures the source did not send are left as they were. */
export async function writeDaily(admin: Admin, userId: string, source: Exclude<Provider, "strava">, days: DayFigures[]): Promise<void> {
  const rows = days.map((d) => ({
    user_id: userId,
    day: d.day,
    source,
    ...(d.steps !== undefined ? { steps: d.steps === null ? null : Math.round(d.steps) } : {}),
    ...(d.restingHr !== undefined ? { resting_hr: d.restingHr === null ? null : Math.round(d.restingHr) } : {}),
    ...(d.hrvMs !== undefined ? { hrv_ms: d.hrvMs === null ? null : Math.round(d.hrvMs * 10) / 10 } : {}),
    ...(d.activeKcal !== undefined ? { active_kcal: d.activeKcal === null ? null : Math.round(d.activeKcal) } : {}),
  }));
  for (const row of rows) {
    const { error } = await admin.from("daily_health").upsert(row, { onConflict: "user_id,day,source" });
    if (error) throw new Error(error.message);
  }
}

/** Everything held from a source, for a disconnect: its activities, nights and daily figures. */
export async function deleteSourceData(admin: Admin, userId: string, provider: Provider): Promise<void> {
  const source = provider === "strava" ? "Strava" : provider === "google_health" ? "Google Health" : "Health Connect";
  // Strava activities read from Health Connect (external id "hc:...") belong to Health Connect's connection: a Strava
  // disconnect leaves them, a Health Connect disconnect removes them.
  const viaHc = `external_id.like.${VIA_HEALTH_CONNECT}*`;
  const notViaHc = `external_id.is.null,external_id.not.like.${VIA_HEALTH_CONNECT}*`;
  const ids = async (src: string, filter: string) => {
    const { data, error } = await admin.from("cardio_sessions").select("workout_id").eq("user_id", userId).eq("source", src).or(filter);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => r.workout_id as string).filter(Boolean);
  };
  const extra = provider === "health_connect" ? await ids("Strava", viaHc) : [];
  const stravaOwn = provider === "strava" ? await ids("Strava", notViaHc) : [];
  const steps = [
    provider === "strava"
      ? admin.from("workouts").delete().eq("user_id", userId).eq("imported_from", source).in("id", stravaOwn)
      : admin.from("workouts").delete().eq("user_id", userId).eq("imported_from", source),
    provider === "strava"
      ? admin.from("cardio_sessions").delete().eq("user_id", userId).eq("source", source).or(notViaHc)
      : admin.from("cardio_sessions").delete().eq("user_id", userId).eq("source", source),
    ...(extra.length ? [admin.from("workouts").delete().eq("user_id", userId).eq("imported_from", "Strava").in("id", extra)] : []),
    ...(provider === "strava" ? [] : [admin.from("daily_health").delete().eq("user_id", userId).eq("source", provider), admin.from("sleep_logs").delete().eq("user_id", userId).eq("source", provider), admin.from("weigh_ins").delete().eq("user_id", userId).eq("source", provider), admin.from("body_measurements").delete().eq("user_id", userId).eq("source", provider)]),
  ];
  for (const s of steps) {
    const { error } = await s;
    if (error) throw new Error(error.message);
  }
}
