// Connected apps. Strava and Google Health go through the connections edge function, which keeps their tokens.
// Health Connect is read on the phone and written here, with the member's own rights and the same rules from core.
import {
  VIA_HEALTH_CONNECT, bestDaily, duplicatesToDrop, importedEntry, inBatches, readinessFromVitals, resolveImport, shouldWriteSleep, vitalsBaseline,
  type ConnectionStatus, type DailyFigures, type HeldActivity, type ImportBatch, type Provider,
} from "@4core/core/activity-sources";
import { currentUserId, MemberError, unwrap, unwrapMaybe, type Db } from "./client";
import { afterGameWrite } from "./game";
import { workoutToRows } from "./mappers";
import { t } from "@4core/core/i18n";
import { importedReading, shouldWriteBodyReading } from "@4core/core/body-metrics";
import { ageOn } from "@4core/core/game-replay";

export type ConnectedApp = {
  provider: Provider;
  name: string;
  what: string;
  platform: "all" | "android";
  /** False while the app is not set up on the server yet (no client secret), or switched off. */
  available: boolean;
  status: ConnectionStatus | null;
  lastSyncedAt: string | null;
};

const CANT = () => t("errors:api.connectedApps");

async function call<T>(db: Db, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.functions.invoke<T>("connections", { body });
  if (error) {
    // The function's own words, such as the beta being full.
    const context = (error as { context?: Response }).context;
    const said = context ? await context.json().catch(() => null) : null;
    throw new MemberError((said as { error?: string } | null)?.error ?? CANT());
  }
  if (!data) throw new MemberError(CANT());
  return data;
}

export const listConnections = (db: Db) => call<{ providers: ConnectedApp[] }>(db, { action: "status" }).then((r) => r.providers);

/** The page to open to sign in to Strava or Google Health, and the link it comes back to. */
export const startConnection = (db: Db, provider: "strava" | "google_health") => call<{ url: string; returnUrl: string }>(db, { action: "start", provider });

/** Brings in anything new. The server skips an app synced in the last few minutes unless force is set. */
export const syncConnections = (db: Db, opts: { provider?: Provider; force?: boolean } = {}) =>
  call<{ providers: ConnectedApp[] }>(db, { action: "sync", ...opts }).then((r) => r.providers);

/** Removes access and deletes everything that came from the app. */
export async function disconnectApp(db: Db, provider: Provider): Promise<void> {
  if (provider === "health_connect") return disconnectHealthConnect(db);
  await call(db, { action: "disconnect", provider });
}

// ---------------------------------------------------------------- Dedupe after 4Core's own recording

type HeldRow = { id: string; started_at: string | null; cardio_sessions: Array<{ source: string; external_id: string | null; started_at: string | null; duration_sec: number }> };

const DAY_MS = 86_400_000;
const shift = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

async function heldAround(db: Db, date: string): Promise<HeldActivity[]> {
  const rows = unwrap(
    await db
      .from("workouts")
      .select("id, started_at, cardio_sessions(source, external_id, started_at, duration_sec)")
      .gte("performed_on", shift(date, -1))
      .lte("performed_on", shift(date, 1))
      .not("finished_at", "is", null),
  ) as unknown as HeldRow[];
  return rows.flatMap((w) => {
    const c = w.cardio_sessions[0];
    const startedAt = Date.parse(c?.started_at ?? w.started_at ?? "");
    return c && Number.isFinite(startedAt) ? [{ id: w.id, source: c.source, externalId: c.external_id, startedAt, durationSec: c.duration_sec }] : [];
  });
}

/**
 * After a GPS or logged session: removes an imported copy of the same activity (the watch's run that 4Core also
 * recorded). Only imports are ever removed. Returns how many.
 */
export async function dropImportedDuplicates(db: Db, date: string): Promise<number> {
  const drop = duplicatesToDrop(await heldAround(db, date));
  if (!drop.length) return 0;
  unwrapMaybe(await db.from("workouts").delete().in("id", drop).not("imported_from", "is", null));
  return drop.length;
}

// ---------------------------------------------------------------- Health Connect, from the phone

export type HealthConnectBatch = ImportBatch & { days: Array<ImportBatch["days"][number] & { activeKcal?: number | null }> };

/** Writes what the phone read from Health Connect, with the core dedupe rules, then updates XP and the 4 Cores. */
export async function importHealthConnect(db: Db, batch: HealthConnectBatch, opts: { age?: number } = {}): Promise<{ inserted: number; updated: number; skipped: number; nights: number; readings: number }> {
  const userId = await currentUserId(db);
  const counts = { inserted: 0, updated: 0, skipped: 0, nights: 0, readings: 0 };
  // Smart scale readings, never over one entered by hand or one from Google Health. Body fat only for adults: the age
  // comes from the profile, and an unknown age counts as under 18.
  const age = opts.age ?? (await memberAge(db, userId));
  for (const raw of batch.readings ?? []) {
    const r = importedReading(raw, "health_connect", age);
    if (!r) continue;
    if (r.weightKg != null) {
      const held = unwrapMaybe(await db.from("weigh_ins").select("source").eq("weighed_on", r.date).maybeSingle()) as { source: string } | null;
      if (shouldWriteBodyReading("health_connect", held?.source)) {
        unwrapMaybe(await db.from("weigh_ins").upsert({ user_id: userId, weighed_on: r.date, weight_kg: r.weightKg, source: "health_connect" }, { onConflict: "user_id,weighed_on" }));
        counts.readings++;
      }
    }
    if (r.bodyFatPct != null) {
      const held = unwrapMaybe(await db.from("body_measurements").select("source").eq("measured_on", r.date).maybeSingle()) as { source: string } | null;
      if (shouldWriteBodyReading("health_connect", held?.source)) {
        unwrapMaybe(await db.from("body_measurements").upsert({ user_id: userId, measured_on: r.date, body_fat_pct: r.bodyFatPct, source: "health_connect" }, { onConflict: "user_id,measured_on" }));
        counts.readings++;
      }
    }
  }
  for (const { activity, date } of batch.activities) {
    const decision = resolveImport(activity, await heldAround(db, date));
    if (decision.action === "skip") {
      counts.skipped++;
      continue;
    }
    if (decision.action === "insert" && decision.replaceIds.length) unwrapMaybe(await db.from("workouts").delete().in("id", decision.replaceIds).not("imported_from", "is", null));
    const id = decision.action === "update" ? decision.id : crypto.randomUUID();
    const rows = workoutToRows(importedEntry(activity, { id, date, week: 1 }), userId, { id });
    const cardio = { ...rows.cardio!, external_id: activity.externalId, started_at: new Date(activity.startedAt).toISOString() };
    if (decision.action === "update") {
      unwrapMaybe(await db.from("cardio_sessions").delete().eq("workout_id", id));
      unwrapMaybe(await db.from("workout_sets").delete().eq("workout_id", id));
    }
    // What Strava wrote into Health Connect is saved as Strava, so every Strava rule holds (activity.source).
    unwrap(await db.from("workouts").upsert({ ...rows.workout, imported_from: activity.source }, { onConflict: "id" }).select("id").single());
    unwrapMaybe(await db.from("workout_sets").insert(rows.sets));
    unwrapMaybe(await db.from("cardio_sessions").insert(cardio));
    counts[decision.action === "update" ? "updated" : "inserted"]++;
  }
  for (const n of batch.nights) {
    const minutes = Math.round(n.minutes);
    if (minutes <= 0 || minutes > 1440) continue;
    const held = unwrapMaybe(await db.from("sleep_logs").select("source").eq("slept_on", n.sleptOn).maybeSingle()) as { source: string } | null;
    if (!shouldWriteSleep("health_connect", held?.source ?? null)) continue;
    unwrap(await db.from("sleep_logs").upsert({ user_id: userId, slept_on: n.sleptOn, duration_min: minutes, bedtime: n.bedtime, wake_time: n.wakeTime, source: "health_connect" }, { onConflict: "user_id,slept_on" }).select("id"));
    counts.nights++;
  }
  for (const d of batch.days) {
    const row = {
      user_id: userId,
      day: d.day,
      source: "health_connect",
      ...(d.steps != null ? { steps: Math.round(d.steps) } : {}),
      ...(d.restingHr != null ? { resting_hr: Math.round(d.restingHr) } : {}),
      ...(d.hrvMs != null ? { hrv_ms: Math.round(d.hrvMs * 10) / 10 } : {}),
      ...(d.activeKcal != null ? { active_kcal: Math.round(d.activeKcal) } : {}),
    };
    unwrap(await db.from("daily_health").upsert(row, { onConflict: "user_id,day,source" }).select("id"));
  }
  const now = new Date().toISOString();
  unwrap(await db.from("health_connections").upsert({ user_id: userId, provider: "health_connect", status: "connected", last_synced_at: now }, { onConflict: "user_id,provider" }).select("id"));
  if (counts.inserted || counts.updated || counts.nights || counts.readings) await afterGameWrite(db);
  return counts;
}

/** Turning Health Connect on in Connected apps. Reading starts with the next import. */
export async function connectHealthConnect(db: Db): Promise<void> {
  const userId = await currentUserId(db);
  unwrap(await db.from("health_connections").upsert({ user_id: userId, provider: "health_connect", status: "connected", connected_at: new Date().toISOString() }, { onConflict: "user_id,provider" }).select("id"));
}

async function memberAge(db: Db, userId: string): Promise<number> {
  const p = unwrapMaybe(await db.from("profiles").select("date_of_birth").eq("id", userId).maybeSingle()) as { date_of_birth: string | null } | null;
  return ageOn(p?.date_of_birth, Date.now());
}

async function disconnectHealthConnect(db: Db): Promise<void> {
  unwrapMaybe(await db.from("workouts").delete().eq("imported_from", "Health Connect"));
  // Strava's activities read from Health Connect go too; those from the Strava connection stay.
  // A page at a time after the last id read (the server returns at most its max_rows, so only an empty page ends it, and
  // a row deleted meanwhile never moves another past the page), deleted in small batches, never every id in one URL.
  const viaHc: string[] = [];
  for (let after: string | null = null; ;) {
    const q = db.from("cardio_sessions").select("id, workout_id").eq("source", "Strava").like("external_id", `${VIA_HEALTH_CONNECT}%`);
    const page = unwrap(await (after === null ? q : q.gt("id", after)).order("id").limit(1000)) as Array<{ id: string; workout_id: string | null }>;
    if (!page.length) break;
    viaHc.push(...page.map((r) => r.workout_id ?? ""));
    after = page[page.length - 1]!.id;
  }
  for (const ids of inBatches(viaHc.filter(Boolean))) unwrapMaybe(await db.from("workouts").delete().in("id", ids).eq("imported_from", "Strava"));
  // A Strava cardio row read from Health Connect whose workout is already gone.
  unwrapMaybe(await db.from("cardio_sessions").delete().eq("source", "Strava").like("external_id", `${VIA_HEALTH_CONNECT}%`));
  unwrapMaybe(await db.from("weigh_ins").delete().eq("source", "health_connect"));
  unwrapMaybe(await db.from("body_measurements").delete().eq("source", "health_connect"));
  unwrapMaybe(await db.from("cardio_sessions").delete().eq("source", "Health Connect"));
  unwrapMaybe(await db.from("sleep_logs").delete().eq("source", "health_connect"));
  unwrapMaybe(await db.from("daily_health").delete().eq("source", "health_connect"));
  unwrapMaybe(await db.from("health_connections").delete().eq("provider", "health_connect"));
  await afterGameWrite(db);
}

// ---------------------------------------------------------------- Recovery from a watch

/** Today's readiness (0 to 100) from resting heart rate and HRV against the member's own 28 days, or null. */
export async function watchReadiness(db: Db, today: string): Promise<number | null> {
  const rows = unwrap(await db.from("daily_health").select("day, source, steps, resting_hr, hrv_ms, active_kcal").gte("day", shift(today, -28)).lte("day", today));
  const byDay = new Map<string, DailyFigures[]>();
  for (const r of rows) {
    const list = byDay.get(r.day) ?? [];
    list.push({ source: r.source as Provider, steps: r.steps, restingHr: r.resting_hr, hrvMs: r.hrv_ms, activeKcal: r.active_kcal });
    byDay.set(r.day, list);
  }
  const todays = byDay.get(today);
  if (!todays) return null;
  const history = [...byDay.entries()].filter(([day]) => day < today).map(([, list]) => bestDaily(list));
  return readinessFromVitals(bestDaily(todays), vitalsBaseline(history));
}
