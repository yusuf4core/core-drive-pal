// Activities and health data from outside 4Core: Strava, Google Health (Fitbit, Pixel Watch) and Android Health
// Connect. Pure. Edge functions (supabase/functions/connections) and the app both use these rules, so an activity that
// arrives from more than one place is kept once, wherever it arrives first.
//
// The rule: one person cannot do two activities at once, so two activities whose times overlap by at least half of
// the shorter one are the same activity. The one kept comes from the best source: 4Core's own GPS recording first,
// then anything logged by hand in 4Core, then Strava, Google Health and Health Connect.
import { t as tx } from "./i18n.ts";
import { metricAllowed } from "./body-metrics.ts";
import type { WorkoutEntry } from "./programmes.ts";
import type { CardioSummary } from "./tracking.ts";

export type ActivitySource = CardioSummary["source"];
export type Provider = "strava" | "google_health" | "health_connect";
export type ImportKind = "run" | "walk" | "ride" | "hike";

/** Best first. Anything recorded in 4Core beats any import. */
export const SOURCE_RANK: ReadonlyArray<ActivitySource> = ["GPS", "Manual", "Strava", "Google Health", "Health Connect", "Apple Health"];

export const PROVIDER_SOURCE: Record<Provider, ActivitySource> = { strava: "Strava", google_health: "Google Health", health_connect: "Health Connect" };

export const PROVIDERS: ReadonlyArray<{ id: Provider; name: string; what: string; platform: "all" | "android" }> = [
  { id: "google_health", get name() { return tx("train:activitySources.googleHealth"); }, get what() { return tx("train:activitySources.fitbitAndPixelWatchWorkouts"); }, platform: "all" },
  { id: "health_connect", get name() { return tx("train:activitySources.healthConnect"); }, get what() { return tx("train:activitySources.workoutsStepsHeartRateAnd"); }, platform: "android" },
  { id: "strava", get name() { return tx("train:activitySources.strava"); }, get what() { return tx("train:activitySources.runsRidesAndWalks"); }, platform: "all" },
];

/**
 * Whether a source (a workout's imported_from, or a cardio session's source) is Strava, whatever its case or spacing.
 * The one Strava check in core: every rule that keeps Strava data private goes through it (a test in
 * strava-one-check.test.mjs fails on any other comparison with a Strava string).
 */
export const isStrava = (source: string | null | undefined): boolean => (source ?? "").trim().toLowerCase() === "strava";

export const isImported = (source: ActivitySource | string) => isStrava(source) || source === "Google Health" || source === "Health Connect";

/**
 * Strava can write its activities into Health Connect. Those records are Strava data under Strava's terms: they are
 * saved with the source "Strava" (no XP, never shown to others, never sent to the coach or OpenAI) and an external id
 * starting "hc:", so they are told apart from what the Strava connection brings in, and go when Health Connect is
 * disconnected. Strava's own Android apps, by package name.
 */
export const STRAVA_PACKAGES: ReadonlyArray<string> = ["com.strava"];
export const writtenByStrava = (origin: string | null | undefined): boolean => !!origin && STRAVA_PACKAGES.some((p) => origin === p || origin.startsWith(`${p}.`));
/** The external id prefix of a Strava activity read from Health Connect. */
export const VIA_HEALTH_CONNECT = "hc:";
export const stravaViaHealthConnect = (a: { source: ActivitySource | string; externalId?: string | null }): boolean => isStrava(a.source) && !!a.externalId?.startsWith(VIA_HEALTH_CONNECT);

/**
 * A delete that has to name its rows names at most this many ids at a time. Each id is 36 characters in the request
 * URL, so a batch stays near 4 KB, well under the 8 KB a gateway allows. Naming a year of daily activities in one
 * request (15 KB or more) can be refused, and a disconnect must never leave Strava data behind.
 */
export const DELETE_BATCH = 100;

/** The items in order, in batches of at most `size`. */
export function inBatches<T>(items: ReadonlyArray<T>, size = DELETE_BATCH): T[][] {
  const n = Math.max(1, Math.floor(size));
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
  return out;
}

/**
 * The Strava workouts a Strava disconnect deletes: every one, except those read from Health Connect, which belong to
 * that connection. A workout with no cardio row is still deleted. Each id once.
 */
export function stravaDisconnectIds(stravaWorkouts: ReadonlyArray<string>, viaHealthConnect: ReadonlyArray<string>): string[] {
  const keep = new Set(viaHealthConnect);
  return [...new Set(stravaWorkouts)].filter((id) => !keep.has(id));
}
/**
 * Where a copy sits in SOURCE_RANK. A Strava activity read from Health Connect sits just under the same activity from
 * the Strava connection, so the connection's copy replaces it, and above everything else, as Strava does.
 */
export const copyRank = (a: { source: ActivitySource | string; externalId?: string | null }): number => sourceRank(a.source) + (stravaViaHealthConnect(a) ? 0.5 : 0);

export function sourceRank(source: ActivitySource | string): number {
  const i = SOURCE_RANK.indexOf(source as ActivitySource);
  return i === -1 ? SOURCE_RANK.length : i;
}

/** Overlap needed, as a share of the shorter activity, for two activities to be one. */
export const SAME_ACTIVITY_OVERLAP = 0.5;
/** Activities with no length (a start time only) are the same when they start this close. */
export const SAME_START_MS = 3 * 60_000;

export type Timed = { startedAt: number; durationSec: number };

export function sameActivity(a: Timed, b: Timed): boolean {
  const aEnd = a.startedAt + Math.max(0, a.durationSec) * 1000;
  const bEnd = b.startedAt + Math.max(0, b.durationSec) * 1000;
  const shorter = Math.min(aEnd - a.startedAt, bEnd - b.startedAt);
  if (shorter <= 0) return Math.abs(a.startedAt - b.startedAt) <= SAME_START_MS;
  const overlap = Math.min(aEnd, bEnd) - Math.max(a.startedAt, b.startedAt);
  return overlap >= shorter * SAME_ACTIVITY_OVERLAP;
}

export type HeldActivity = Timed & { id: string; source: ActivitySource | string; externalId?: string | null };
export type IncomingActivity = Timed & { source: ActivitySource; externalId: string };

export type ImportDecision =
  | { action: "skip"; keptId: string }
  | { action: "update"; id: string }
  | { action: "insert"; replaceIds: string[] };

/**
 * What to do with an activity arriving from a source. Already held from the same source with the same id: update it.
 * The same activity held from a source as good or better: skip it. Otherwise insert it and drop the worse copies.
 */
export function resolveImport(incoming: IncomingActivity, held: ReadonlyArray<HeldActivity>): ImportDecision {
  const own = held.find((h) => h.source === incoming.source && h.externalId === incoming.externalId);
  if (own) return { action: "update", id: own.id };
  const same = held.filter((h) => sameActivity(h, incoming));
  const better = same.filter((h) => copyRank(h) <= copyRank(incoming)).sort((x, y) => copyRank(x) - copyRank(y))[0];
  if (better) return { action: "skip", keptId: better.id };
  return { action: "insert", replaceIds: same.map((h) => h.id) };
}

/**
 * For a set of activities, the ids to drop so each real activity is kept once, from its best source. Run after 4Core
 * saves its own recording, which may arrive after an import of the same activity. Ties keep the earliest started.
 */
export function duplicatesToDrop(activities: ReadonlyArray<HeldActivity>): string[] {
  const order = [...activities].sort((a, b) => copyRank(a) - copyRank(b) || a.startedAt - b.startedAt || a.id.localeCompare(b.id));
  const kept: HeldActivity[] = [];
  const drop: string[] = [];
  for (const a of order) {
    if (kept.some((k) => sameActivity(k, a))) {
      // Only imports are ever dropped: two of the member's own recordings are both kept.
      if (isImported(a.source)) drop.push(a.id);
      else kept.push(a);
    } else kept.push(a);
  }
  return drop;
}

// ---------------------------------------------------------------- Sleep and daily figures

/** Sleep sources, best first. A night logged by hand in 4Core is never replaced by an import. */
export const SLEEP_RANK = ["manual", "google_health", "health_connect"] as const;
export type SleepSource = (typeof SLEEP_RANK)[number];

const sleepRank = (s: string) => {
  const i = (SLEEP_RANK as ReadonlyArray<string>).indexOf(s);
  return i === -1 ? SLEEP_RANK.length : i;
};

/** Whether an imported night may be written over what is held for that night. */
export function shouldWriteSleep(incoming: SleepSource, held: string | null | undefined): boolean {
  if (!held) return true;
  return sleepRank(incoming) <= sleepRank(held) && held !== "manual";
}

export type DailyFigures = { source: Provider; steps: number | null; restingHr: number | null; hrvMs: number | null; activeKcal: number | null };

/** One day's figures from every source, merged: each figure from the best source that has it. */
export function bestDaily(rows: ReadonlyArray<DailyFigures>): Omit<DailyFigures, "source"> {
  const order = [...rows].sort((a, b) => sleepRank(a.source) - sleepRank(b.source));
  const pick = <K extends keyof Omit<DailyFigures, "source">>(k: K) => order.find((r) => r[k] !== null && r[k] !== undefined)?.[k] ?? null;
  return { steps: pick("steps"), restingHr: pick("restingHr"), hrvMs: pick("hrvMs"), activeKcal: pick("activeKcal") };
}

// ---------------------------------------------------------------- Recovery from a watch

/** Readiness with no rating and no baseline yet: the middle, as an unrated night. */
export const VITALS_NEUTRAL = 60;
/** Days of history a baseline needs before it moves readiness. */
export const BASELINE_MIN_DAYS = 4;

/** The usual resting heart rate and HRV: the median of up to 28 earlier days. Null until there are enough days. */
export function vitalsBaseline(history: ReadonlyArray<{ restingHr: number | null; hrvMs: number | null }>): { restingHr: number | null; hrvMs: number | null } {
  const median = (xs: number[]) => {
    if (xs.length < BASELINE_MIN_DAYS) return null;
    const s = [...xs].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  };
  const recent = history.slice(-28);
  return {
    restingHr: median(recent.flatMap((d) => (d.restingHr && d.restingHr > 0 ? [d.restingHr] : []))),
    hrvMs: median(recent.flatMap((d) => (d.hrvMs && d.hrvMs > 0 ? [d.hrvMs] : []))),
  };
}

/**
 * Readiness, 0 to 100, from last night's resting heart rate and HRV against the member's own usual. A resting heart
 * rate below usual and an HRV above usual both raise it. Never compared with anyone else.
 */
export function readinessFromVitals(today: { restingHr: number | null; hrvMs: number | null }, baseline: { restingHr: number | null; hrvMs: number | null }): number | null {
  let score = VITALS_NEUTRAL;
  let used = false;
  if (today.restingHr && baseline.restingHr) {
    score += (baseline.restingHr - today.restingHr) * 3;
    used = true;
  }
  if (today.hrvMs && baseline.hrvMs) {
    score += ((today.hrvMs - baseline.hrvMs) / baseline.hrvMs) * 100;
    used = true;
  }
  return used ? Math.round(Math.min(100, Math.max(0, score))) : null;
}

// ---------------------------------------------------------------- Activities into 4Core

export const IMPORT_KINDS: Record<ImportKind, { label: string; exerciseId: string; gpsKind: "run" | "walk" | "ride" }> = {
  run: { get label() { return tx("train:activitySources.run"); }, exerciseId: "run-minutes", gpsKind: "run" },
  walk: { get label() { return tx("train:activitySources.walk"); }, exerciseId: "sport-walk", gpsKind: "walk" },
  hike: { get label() { return tx("train:activitySources.hike"); }, exerciseId: "sport-walk", gpsKind: "walk" },
  ride: { get label() { return tx("train:activitySources.ride"); }, exerciseId: "sport-ride", gpsKind: "ride" },
};

/** Strava's sport_type. Only runs, rides and walks come in. */
export function stravaKind(sportType: string | null | undefined): ImportKind | null {
  switch (sportType) {
    case "Run":
    case "TrailRun":
    case "VirtualRun":
      return "run";
    case "Walk":
      return "walk";
    case "Hike":
      return "hike";
    case "Ride":
    case "GravelRide":
    case "MountainBikeRide":
    case "EBikeRide":
    case "EMountainBikeRide":
    case "VirtualRide":
      return "ride";
    default:
      return null;
  }
}

/** Google Health's exerciseType. */
export function googleHealthKind(type: string | null | undefined): ImportKind | null {
  switch (type) {
    case "RUNNING":
    case "TREADMILL":
    case "TRAIL_RUN":
    case "INCLINE_RUN":
      return "run";
    case "WALKING":
    case "TREADMILL_WALK":
    case "INCLINE_WALK":
    case "POWER_WALKING":
    case "NORDIC_WALKING":
    case "STROLLER_WALK":
    case "WALK_WITH_WEIGHTS":
      return "walk";
    case "HIKING":
      return "hike";
    case "BIKING":
    case "OUTDOOR_BIKE":
    case "MOUNTAIN_BIKE":
    case "STATIONARY_BIKE":
    case "ELECTRIC_BIKE":
      return "ride";
    default:
      return null;
  }
}

/** Health Connect's ExerciseSessionRecord exercise types (androidx.health.connect), by number. */
export const HEALTH_CONNECT_TYPES = { BIKING: 8, BIKING_STATIONARY: 9, HIKING: 37, RUNNING: 56, RUNNING_TREADMILL: 57, WALKING: 79 } as const;

export function healthConnectKind(type: number | null | undefined): ImportKind | null {
  switch (type) {
    case HEALTH_CONNECT_TYPES.RUNNING:
    case HEALTH_CONNECT_TYPES.RUNNING_TREADMILL:
      return "run";
    case HEALTH_CONNECT_TYPES.WALKING:
      return "walk";
    case HEALTH_CONNECT_TYPES.HIKING:
      return "hike";
    case HEALTH_CONNECT_TYPES.BIKING:
    case HEALTH_CONNECT_TYPES.BIKING_STATIONARY:
      return "ride";
    default:
      return null;
  }
}

export type ImportedActivity = {
  source: ActivitySource;
  externalId: string;
  kind: ImportKind;
  /** Epoch ms. */
  startedAt: number;
  /** Moving time where the source has it, otherwise the elapsed time. */
  durationSec: number;
  distanceKm: number;
  avgHr: number;
  maxHr: number;
  calories: number;
  steps: number;
  elevationGainM: number | null;
  title: string | null;
};

/** The shortest activity worth bringing in: anything under a minute is a mis-tap on a watch. */
export const MIN_IMPORT_SEC = 60;

export const worthImporting = (a: Pick<ImportedActivity, "durationSec">) => a.durationSec >= MIN_IMPORT_SEC;

/**
 * An imported activity as a 4Core workout: one set in minutes with its cardio, the same shape as a GPS session, so it
 * credits Performance and earns XP the same way. It is its own session (not a plan day) unless matched by the caller.
 * The route is never imported: we keep only what the 4 Cores need.
 */
export function importedEntry(a: ImportedActivity, input: { id: string; date: string; week: number; day?: { id: string; title: string } | null; programmeId?: string | null; targetShare?: number | null }): WorkoutEntry {
  const kind = IMPORT_KINDS[a.kind];
  const sec = Math.max(1, Math.round(a.durationSec));
  const minutes = Math.max(1, Math.round(sec / 60));
  const km = Math.round(Math.max(0, a.distanceKm) * 100) / 100;
  const finishedAt = a.startedAt + sec * 1000;
  const cardio: CardioSummary = {
    trackingType: "cardio",
    distanceKm: km,
    durationSec: sec,
    avgPaceSecKm: km > 0 ? Math.round(sec / km) : 0,
    avgHr: Math.max(0, Math.round(a.avgHr)),
    maxHr: Math.max(0, Math.round(a.maxHr)),
    heartRateZones: [],
    steps: Math.max(0, Math.round(a.steps)),
    calories: Math.max(0, Math.round(a.calories)),
    splits: [],
    route: [],
    source: a.source,
    activity: kind.gpsKind,
    ...(a.elevationGainM !== null ? { elevationGainM: Math.max(0, Math.round(a.elevationGainM)) } : {}),
  };
  return {
    id: input.id,
    date: input.date,
    week: Math.max(1, input.week),
    programmeId: input.programmeId ?? "free",
    dayId: input.day?.id ?? "own-session",
    title: input.day?.title ?? (a.title?.trim() ? a.title.trim().slice(0, 60) : kind.label),
    durationMin: minutes,
    volumeKg: 0,
    prs: [],
    exercises: [{ exerciseId: kind.exerciseId, name: kind.label, isLower: true, note: tx("train:activitySources.km", { km: km.toFixed(2) }), sets: [{ weightKg: 0, reps: minutes, rpe: 6, done: true, setType: "working", completedAt: finishedAt }] }],
    startedAt: a.startedAt,
    finishedAt,
    plannedSets: 1,
    cardio,
    ...(input.targetShare !== null && input.targetShare !== undefined ? { targetShare: input.targetShare } : {}),
  };
}

/** The local date an activity happened on, from its start and the member's time zone offset in minutes. */
export function activityDate(startedAt: number, utcOffsetMin: number): string {
  return new Date(startedAt + utcOffsetMin * 60_000).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------- Privacy

/**
 * Strava's terms let us show a member's Strava data to that member only. A Strava activity is never in Squad, a
 * league, a group or a challenge others can see, and never goes to an AI provider. The same holds for anything
 * else marked here.
 */
export const PRIVATE_SOURCES: ReadonlyArray<ActivitySource> = ["Strava"];

/** A source kept to its owner (PRIVATE_SOURCES, which is only Strava: a test pins it, so a new one is added here too). */
const isPrivate = (source: string | null | undefined) => isStrava(source);

export const sharedWithOthers = (source: ActivitySource | string | null | undefined) => !isPrivate(source);
export const mayGoToAi = (source: ActivitySource | string | null | undefined) => !isPrivate(source);
/**
 * Strava activities count for the member's own Performance core, plan and history, but earn no XP: XP drives level,
 * streak, league and challenge numbers that friends see. Other imports and 4Core's own sessions earn XP as usual.
 */
export const earnsXp = (source: ActivitySource | string | null | undefined) => !isPrivate(source);

// ---------------------------------------------------------------- Connecting

/** Google Health's answer when the Google account has never set up the Google Health app. */
export function isAccountNotLinked(body: unknown): boolean {
  const details = (body as { error?: { details?: Array<{ reason?: string }> } } | null)?.error?.details ?? [];
  return details.some((d) => d?.reason === "ACCOUNT_NOT_LINKED");
}

export const GOOGLE_HEALTH_SETUP_URL = "https://fitbit.google.com/auth/signup";

/**
 * During the beta, an unverified Google project can serve at most 100 people. The cap is set a little under it, and
 * someone already connected can always reconnect.
 */
export const GOOGLE_HEALTH_BETA_CAP = 90;

export function canConnect(input: { provider: Provider; enabled: boolean; connectedCount: number; cap: number | null; alreadyConnected: boolean }): { ok: true } | { ok: false; reason: "off" | "full" } {
  if (!input.enabled) return { ok: false, reason: "off" };
  if (input.alreadyConnected || input.cap === null) return { ok: true };
  return input.connectedCount < input.cap ? { ok: true } : { ok: false, reason: "full" };
}

/** How far back the first sync reaches, and each later one, in days. */
export const FIRST_SYNC_DAYS = 14;
export const RESYNC_DAYS = 3;

export function syncWindow(lastSyncedAt: number | null, now: number): { from: number; to: number } {
  const days = lastSyncedAt === null ? FIRST_SYNC_DAYS : RESYNC_DAYS;
  return { from: now - days * 86_400_000, to: now };
}

export type ConnectionStatus = "connected" | "not_linked" | "needs_reconnect" | "off";

/** The local calendar day of a moment, as a day count, so two moments can be compared by date. */
const calendarDay = (ms: number) => {
  const d = new Date(ms);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
};

/** The words on Connected apps for each state. Short. */
export function connectionLine(provider: Provider, status: ConnectionStatus | null, lastSyncedAt: number | null, now: number): string {
  if (status === "not_linked") return provider === "google_health" ? tx("train:activitySources.setUpTheGoogleHealth") : tx("train:activitySources.notLinkedYet");
  if (status === "needs_reconnect") return tx("train:activitySources.connectionLostConnectAgain");
  if (status !== "connected") return tx("train:activitySources.notConnected");
  if (lastSyncedAt === null) return tx("train:activitySources.connectedFirstSyncSoon");
  const mins = Math.max(0, Math.round((now - lastSyncedAt) / 60_000));
  if (mins < 2) return tx("train:activitySources.syncedJustNow");
  if (mins < 60) return tx("train:activitySources.syncedMinAgo", { mins });
  // Calendar days on the phone’s clock, checked first: a sync at 00:10 read at 23:50 is today, not “yesterday”, and a
  // sync at 23:00 two nights ago is not “yesterday” at 09:00.
  const days = calendarDay(now) - calendarDay(lastSyncedAt);
  const hours = Math.round(mins / 60);
  // The same day never rounds up to a full day's hours. It can still say 24 h on the UK's 25-hour day in October, once
  // 24 hours have really passed: that is true, and "yesterday" would not be.
  if (days <= 0) return tx("train:activitySources.syncedHAgo", { hours: hours >= 24 ? Math.floor(mins / 60) : hours });
  if (hours < 24) return tx("train:activitySources.syncedHAgo", { hours });
  return days === 1 ? tx("train:activitySources.syncedYesterday") : tx("train:activitySources.syncedDAgo", { value: days });
}

// ---------------------------------------------------------------- Health Connect records

/** Health Connect record types 4Core reads, and why. Read only: 4Core never writes to Health Connect. */
export const HEALTH_CONNECT_READS = [
  { id: "ExerciseSession", why: "workouts" },
  { id: "Distance", why: "workouts" },
  { id: "TotalCaloriesBurned", why: "workouts" },
  { id: "HeartRate", why: "workouts" },
  { id: "Steps", why: "steps" },
  { id: "SleepSession", why: "sleep" },
  { id: "RestingHeartRate", why: "recovery" },
  { id: "HeartRateVariabilityRmssd", why: "recovery" },
  { id: "Weight", why: "weight" },
  { id: "BodyFat", why: "bodyFat" },
] as const;
export type HealthConnectRead = (typeof HEALTH_CONNECT_READS)[number]["id"];
export type HealthConnectReason = (typeof HEALTH_CONNECT_READS)[number]["why"];

/** Under 18 (or an age not known) never reads body fat: it is not asked for, so Android never shows it. */
export const healthConnectReads = (age: number): HealthConnectRead[] =>
  HEALTH_CONNECT_READS.filter((r) => r.id !== "BodyFat" || metricAllowed("bodyFat", age)).map((r) => r.id);

/** The reasons to show before Android's permission sheet, in order, once each. */
export const healthConnectReasons = (age: number): HealthConnectReason[] => {
  const ids = new Set<string>(healthConnectReads(age));
  return [...new Set(HEALTH_CONNECT_READS.filter((r) => ids.has(r.id)).map((r) => r.why))];
};

/** How much a session tells us, to keep the fuller one of two copies. */
const sessionDetail = (a: ImportedActivity) => (a.distanceKm > 0 ? 4 : 0) + (a.avgHr > 0 ? 2 : 0) + (a.calories > 0 ? 1 : 0);

/**
 * Health Connect can hold the same session twice, written by two apps (a watch app and a running app). Overlapping
 * sessions are one: keep the one from the best source (Strava's copy is Strava data, as from the Strava connection),
 * then the one with the most detail, then the longer, then the earlier id.
 */
export function collapseSameSessions<T extends { activity: ImportedActivity }>(items: ReadonlyArray<T>): T[] {
  const order = [...items].sort((x, y) => copyRank(x.activity) - copyRank(y.activity) || sessionDetail(y.activity) - sessionDetail(x.activity) || y.activity.durationSec - x.activity.durationSec || x.activity.externalId.localeCompare(y.activity.externalId));
  const kept: T[] = [];
  for (const it of order) if (!kept.some((k) => sameActivity(k.activity, it.activity))) kept.push(it);
  return kept.sort((x, y) => x.activity.startedAt - y.activity.startedAt);
}

/**
 * What the phone reads from Health Connect, already summed per session and per day where the platform does it.
 * `origin` is the package name of the app that wrote the record (its metadata.dataOrigin). A session's figures are
 * summed from its own app only, and the day's steps leave Strava out (healthConnectStepOrigins).
 */
type Origin = { origin?: string | null };
export type HealthConnectRecords = {
  sessions: ReadonlyArray<Origin & { id: string; exerciseType: number; startTime: string; endTime: string; distanceM?: number | null; kcal?: number | null; avgHr?: number | null; maxHr?: number | null; steps?: number | null }>;
  sleeps: ReadonlyArray<Origin & { startTime: string; endTime: string; awakeMin?: number | null }>;
  steps: ReadonlyArray<{ day: string; count: number }>;
  restingHr: ReadonlyArray<Origin & { time: string; bpm: number }>;
  hrv: ReadonlyArray<Origin & { time: string; ms: number }>;
  /** Smart scale readings: Weight (kg) and BodyFat (%) records. */
  weights?: ReadonlyArray<Origin & { time: string; kg: number }>;
  bodyFat?: ReadonlyArray<Origin & { time: string; pct: number }>;
};

/**
 * The apps whose steps count, for Health Connect's daily sum: every app that wrote steps except Strava. Null when no
 * Strava app wrote any, so the plain sum (all apps, de-duplicated by Health Connect) is used.
 */
export function healthConnectStepOrigins(origins: ReadonlyArray<string | null | undefined>): string[] | null {
  const all = [...new Set(origins.filter((o): o is string => !!o))];
  return all.some(writtenByStrava) ? all.filter((o) => !writtenByStrava(o)) : null;
}

export type ImportBatch = {
  activities: Array<{ activity: ImportedActivity; date: string }>;
  nights: Array<{ sleptOn: string; minutes: number; bedtime: string | null; wakeTime: string | null }>;
  days: Array<{ day: string; steps?: number | null; restingHr?: number | null; hrvMs?: number | null }>;
  /** The last weight and body fat reading of each day, unchecked: importedReading (body-metrics.ts) checks them. */
  readings: Array<{ date: string; weightKg: number | null; bodyFatPct: number | null }>;
};

/**
 * Whether a read brought nothing in: no workout, night, steps, heart reading, weight or body fat. Connected apps then
 * says so, rather than “Synced just now” over an empty history. No batch at all is a read that failed, not an empty one.
 */
export function importBatchEmpty(b: ImportBatch | null): boolean {
  if (!b) return false;
  const some = (n: number | null | undefined) => typeof n === "number" && Number.isFinite(n) && n > 0;
  return (
    b.activities.length === 0 &&
    b.nights.length === 0 &&
    !b.days.some((d) => some(d.steps) || some(d.restingHr) || some(d.hrvMs)) &&
    !b.readings.some((r) => some(r.weightKg) || some(r.bodyFatPct))
  );
}

/**
 * What a read of Health Connect brought: unread when it could not be read at all (no batch: the app missing or not
 * starting), empty when it read but found nothing, ok otherwise. Unread is never shown as “nothing to bring in”.
 */
export function healthConnectReadResult(b: ImportBatch | null): "ok" | "empty" | "unread" {
  if (!b) return "unread";
  return importBatchEmpty(b) ? "empty" : "ok";
}

/** A night needs at least this long asleep: anything shorter is a nap and is left out. */
export const MIN_NIGHT_MIN = 180;

const num = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

/** Health Connect records as 4Core imports, dated in the member's time zone. Pure. */
export function healthConnectBatch(r: HealthConnectRecords, utcOffsetMin: number): ImportBatch {
  const activities = r.sessions.flatMap((s) => {
    const kind = healthConnectKind(s.exerciseType);
    const start = Date.parse(s.startTime);
    const end = Date.parse(s.endTime);
    if (!kind || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
    const strava = writtenByStrava(s.origin);
    const activity: ImportedActivity = {
      source: strava ? "Strava" : "Health Connect",
      externalId: strava ? `${VIA_HEALTH_CONNECT}${s.id}` : s.id,
      kind,
      startedAt: start,
      durationSec: Math.round((end - start) / 1000),
      distanceKm: num(s.distanceM) / 1000,
      avgHr: num(s.avgHr),
      maxHr: num(s.maxHr),
      calories: num(s.kcal),
      steps: num(s.steps),
      elevationGainM: null,
      title: null,
    };
    return worthImporting(activity) ? [{ activity, date: activityDate(start, utcOffsetMin) }] : [];
  });

  // Strava's records other than its activities are left out: the Strava connection brings in nothing else either.
  const notStrava = <T extends Origin>(list: ReadonlyArray<T> | undefined): T[] => (list ?? []).filter((x) => !writtenByStrava(x.origin));
  const nights = new Map<string, ImportBatch["nights"][number]>();
  for (const s of notStrava(r.sleeps)) {
    const start = Date.parse(s.startTime);
    const end = Date.parse(s.endTime);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const minutes = Math.round((end - start) / 60_000 - num(s.awakeMin));
    if (minutes < MIN_NIGHT_MIN) continue;
    const sleptOn = activityDate(end, utcOffsetMin);
    const held = nights.get(sleptOn);
    if (!held || minutes > held.minutes) nights.set(sleptOn, { sleptOn, minutes, bedtime: new Date(start).toISOString(), wakeTime: new Date(end).toISOString() });
  }

  const days = new Map<string, ImportBatch["days"][number]>();
  const at = (day: string) => days.get(day) ?? (days.set(day, { day }), days.get(day)!);
  for (const s of r.steps) if (s.count > 0) at(s.day).steps = Math.round(s.count);
  // Resting heart rate: the day's lowest reading. HRV: the day's average.
  for (const h of notStrava(r.restingHr)) {
    const t = Date.parse(h.time);
    if (!Number.isFinite(t) || !(h.bpm > 0)) continue;
    const d = at(activityDate(t, utcOffsetMin));
    d.restingHr = d.restingHr == null ? h.bpm : Math.min(d.restingHr, h.bpm);
  }
  const hrv = new Map<string, number[]>();
  for (const h of notStrava(r.hrv)) {
    const t = Date.parse(h.time);
    if (!Number.isFinite(t) || !(h.ms > 0)) continue;
    const day = activityDate(t, utcOffsetMin);
    hrv.set(day, [...(hrv.get(day) ?? []), h.ms]);
  }
  for (const [day, list] of hrv) at(day).hrvMs = Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10;

  const readings = new Map<string, { date: string; weightKg: number | null; bodyFatPct: number | null; wAt: number; fAt: number }>();
  const reading = (date: string) => readings.get(date) ?? (readings.set(date, { date, weightKg: null, bodyFatPct: null, wAt: -Infinity, fAt: -Infinity }), readings.get(date)!);
  for (const w of notStrava(r.weights)) {
    const at = Date.parse(w.time);
    if (!Number.isFinite(at) || !(w.kg > 0)) continue;
    const d = reading(activityDate(at, utcOffsetMin));
    if (at >= d.wAt) Object.assign(d, { weightKg: w.kg, wAt: at });
  }
  for (const f of notStrava(r.bodyFat)) {
    const at = Date.parse(f.time);
    if (!Number.isFinite(at) || !(f.pct > 0)) continue;
    const d = reading(activityDate(at, utcOffsetMin));
    if (at >= d.fAt) Object.assign(d, { bodyFatPct: f.pct, fAt: at });
  }

  return {
    activities: collapseSameSessions(activities),
    nights: [...nights.values()],
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    readings: [...readings.values()].map(({ date, weightKg, bodyFatPct }) => ({ date, weightKg, bodyFatPct })).sort((a, b) => a.date.localeCompare(b.date)),
  };
}
