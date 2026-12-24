// Health Connect on Android: workouts, steps, sleep, resting heart rate, HRV, weight and body fat, read on the phone
// and written through packages/api with the same rules as the other apps. Read only: 4Core never writes to Health
// Connect. Permission is asked only from Connected apps, after the screen that says what is read and why
// (settings/health-connect.tsx). What is asked for depends on age (healthConnectReads in core): never body fat under 18.
import { healthConnectBatch, healthConnectReads, healthConnectStepOrigins, type HealthConnectRead, type HealthConnectRecords } from "@4core/core/activity-sources";
import type { HealthAppPhone } from "@4core/core/health-app-names";
import { Linking, Platform } from "react-native";
import type { RecordResult, RecordType } from "react-native-health-connect";
import { FEATURES } from "./features";

export const healthConnectReady = () => Platform.OS === "android" && FEATURES.healthConnect;

/** This phone, for the lines that name health apps (health-app-names.ts in core): never Health Connect on iPhone or with the flag off. */
export const healthAppPhone = (): HealthAppPhone => ({ platform: Platform.OS, healthConnect: FEATURES.healthConnect });

/** Health Connect's own app, for phones that need to install or update it (Android 13 and older). */
const PROVIDER = "com.google.android.apps.healthdata";

type Hc = typeof import("react-native-health-connect");
let module: Hc | null = null;
/** The native module, loaded only on Android with the feature on, so iOS and web never touch it. */
function hc(): Hc | null {
  if (!healthConnectReady()) return null;
  if (!module) {
    try {
      module = require("react-native-health-connect") as Hc;
    } catch {
      return null;
    }
  }
  return module;
}

export type HealthConnectStatus = "ready" | "needs_install" | "needs_update" | "unavailable";

/** Whether Health Connect can be used on this phone. */
export async function healthConnectStatus(): Promise<HealthConnectStatus> {
  const m = hc();
  if (!m) return "unavailable";
  try {
    const s = await m.getSdkStatus(PROVIDER);
    if (s === m.SdkAvailabilityStatus.SDK_AVAILABLE) return "ready";
    if (s === m.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return "needs_update";
    return "needs_install";
  } catch {
    return "unavailable";
  }
}

/** Opens Health Connect in the Play Store, to install or update it. */
export const openHealthConnectInStore = () => Linking.openURL(`market://details?id=${PROVIDER}&url=healthconnect%3A%2F%2Fonboarding`).catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${PROVIDER}`));

let started = false;
async function start(m: Hc) {
  if (!started) started = await m.initialize(PROVIDER);
  return started;
}

const readPermissions = (ids: ReadonlyArray<HealthConnectRead>) => ids.map((recordType) => ({ accessType: "read" as const, recordType }));

/** Shows Android's permission sheet for what this member may share. True if at least workouts or weight were allowed. */
export async function requestHealthConnect(age: number): Promise<boolean> {
  const m = hc();
  if (!m || !(await start(m))) return false;
  const granted = await m.requestPermission(readPermissions(healthConnectReads(age)));
  return granted.some((p) => p.accessType === "read");
}

/** The record types this member allowed and may share. */
async function allowed(m: Hc, age: number): Promise<Set<HealthConnectRead>> {
  const mine = new Set<string>(healthConnectReads(age));
  const granted = await m.getGrantedPermissions();
  return new Set(granted.filter((p) => p.accessType === "read" && mine.has(p.recordType)).map((p) => p.recordType as HealthConnectRead));
}

/** Every page of a record type in a time range. */
async function readAll<T extends RecordType>(m: Hc, type: T, fromIso: string, toIso: string): Promise<RecordResult<T>[]> {
  const out: RecordResult<T>[] = [];
  let pageToken: string | undefined;
  do {
    const page = await m.readRecords(type, { timeRangeFilter: { operator: "between", startTime: fromIso, endTime: toIso }, pageSize: 500, ...(pageToken ? { pageToken } : {}) });
    out.push(...page.records);
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return out;
}

const AWAKE_STAGES = new Set([1, 3]);
const minutesBetween = (a: string, b: string) => Math.max(0, (Date.parse(b) - Date.parse(a)) / 60_000);

/**
 * What Health Connect holds in a time range, only the types allowed. Nothing is read that was not asked for. Every
 * record carries the app that wrote it, so what Strava wrote is kept as Strava data (healthConnectBatch in core).
 */
async function readRecords(m: Hc, age: number, fromMs: number, toMs: number): Promise<HealthConnectRecords> {
  const ok = await allowed(m, age);
  const from = new Date(fromMs).toISOString();
  const to = new Date(toMs).toISOString();
  const between = (startTime: string, endTime: string) => ({ operator: "between" as const, startTime, endTime });

  const sessions: HealthConnectRecords["sessions"][number][] = [];
  if (ok.has("ExerciseSession")) {
    for (const s of await readAll(m, "ExerciseSession", from, to)) {
      const range = between(s.startTime, s.endTime);
      // A session's figures come only from the app that wrote it, so another app's copy (Strava's) never mixes in.
      const origin = s.metadata?.dataOrigin ?? null;
      const only = origin ? { dataOriginFilter: [origin] } : {};
      const [distance, energy, heart] = await Promise.all([
        ok.has("Distance") ? m.aggregateRecord({ recordType: "Distance", timeRangeFilter: range, ...only }).catch(() => null) : null,
        ok.has("TotalCaloriesBurned") ? m.aggregateRecord({ recordType: "TotalCaloriesBurned", timeRangeFilter: range, ...only }).catch(() => null) : null,
        ok.has("HeartRate") ? m.aggregateRecord({ recordType: "HeartRate", timeRangeFilter: range, ...only }).catch(() => null) : null,
      ]);
      sessions.push({
        origin,
        id: s.metadata?.id ?? `${s.startTime}-${s.exerciseType}`,
        exerciseType: s.exerciseType,
        startTime: s.startTime,
        endTime: s.endTime,
        distanceM: distance?.DISTANCE?.inMeters ?? null,
        kcal: energy?.ENERGY_TOTAL?.inKilocalories ?? null,
        avgHr: heart?.BPM_AVG ?? null,
        maxHr: heart?.BPM_MAX ?? null,
      });
    }
  }

  const sleeps = ok.has("SleepSession")
    ? (await readAll(m, "SleepSession", from, to)).map((s) => ({
        origin: s.metadata?.dataOrigin ?? null,
        startTime: s.startTime,
        endTime: s.endTime,
        awakeMin: (s.stages ?? []).filter((st) => AWAKE_STAGES.has(st.stage)).reduce((sum, st) => sum + minutesBetween(st.startTime, st.endTime), 0),
      }))
    : [];

  // Steps per local day, de-duplicated across apps by Health Connect itself, leaving out any Strava wrote.
  let steps: HealthConnectRecords["steps"] = [];
  if (ok.has("Steps")) {
    const origins = healthConnectStepOrigins((await readAll(m, "Steps", from, to)).map((r) => r.metadata?.dataOrigin));
    steps = origins?.length === 0
      ? []
      : (await m.aggregateGroupByPeriod({ recordType: "Steps", timeRangeFilter: between(from, to), timeRangeSlicer: { period: "DAYS", length: 1 }, ...(origins ? { dataOriginFilter: origins } : {}) }).catch(() => [])).map((g) => ({ day: g.startTime.slice(0, 10), count: g.result.COUNT_TOTAL ?? 0 }));
  }

  const restingHr = ok.has("RestingHeartRate") ? (await readAll(m, "RestingHeartRate", from, to)).map((r) => ({ origin: r.metadata?.dataOrigin ?? null, time: r.time, bpm: r.beatsPerMinute })) : [];
  const hrv = ok.has("HeartRateVariabilityRmssd") ? (await readAll(m, "HeartRateVariabilityRmssd", from, to)).map((r) => ({ origin: r.metadata?.dataOrigin ?? null, time: r.time, ms: r.heartRateVariabilityMillis })) : [];

  const weights = ok.has("Weight") ? (await readAll(m, "Weight", from, to)).map((r) => ({ origin: r.metadata?.dataOrigin ?? null, time: r.time, kg: r.weight.inKilograms })) : [];
  // Never read under 18: healthConnectReads leaves BodyFat out, so `ok` cannot hold it.
  const bodyFat = ok.has("BodyFat") ? (await readAll(m, "BodyFat", from, to)).map((r) => ({ origin: r.metadata?.dataOrigin ?? null, time: r.time, pct: r.percentage })) : [];

  return { sessions, sleeps, steps, restingHr, hrv, weights, bodyFat };
}

/** What changed in Health Connect in a time range, as rows to write. Null when it cannot be read on this phone. */
export async function readHealthConnect(age: number, fromMs: number, toMs: number) {
  const m = hc();
  if (!m || !(await start(m))) return null;
  const records = await readRecords(m, age, fromMs, toMs);
  return healthConnectBatch(records, -new Date().getTimezoneOffset());
}
