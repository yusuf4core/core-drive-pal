// Google Health API (Fitbit, Pixel Watch): read-only, through the 4Core Web OAuth client. Tokens never leave the
// server. Field names from https://developers.google.com/health/reference/rest (v4).
import { googleHealthKind, isAccountNotLinked, type ImportedActivity } from "../../../packages/core/src/activity-sources.ts";
import type { DayFigures } from "../_shared/health-import.ts";
import { t } from "../_shared/i18n.ts";

/** The 4Core Web client (public). Its secret is GOOGLE_HEALTH_CLIENT_SECRET, entered in Supabase by hand. */
export const GOOGLE_WEB_CLIENT_ID = "793274450023-lubnu1ie99ks98anc0mjt02j293uj6rp.apps.googleusercontent.com";

/** Read-only: activity (workouts and steps), heart rate (resting and HRV) and sleep. Nothing else. */
export const GOOGLE_HEALTH_SCOPES = [
  "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly",
  "https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly",
  "https://www.googleapis.com/auth/googlehealth.sleep.readonly",
];

const API = "https://health.googleapis.com/v4/users/me";

export const clientId = () => Deno.env.get("GOOGLE_HEALTH_CLIENT_ID") ?? GOOGLE_WEB_CLIENT_ID;
export const hasSecret = () => !!Deno.env.get("GOOGLE_HEALTH_CLIENT_SECRET");

export function authorizeUrl(redirectUri: string, state: string): string {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", clientId());
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", GOOGLE_HEALTH_SCOPES.join(" "));
  u.searchParams.set("access_type", "offline");
  u.searchParams.set("prompt", "consent");
  u.searchParams.set("state", state);
  return u.toString();
}

export type Tokens = { accessToken: string; refreshToken: string | null; expiresAt: string | null; scopes: string[] };

async function tokenCall(body: Record<string, string>): Promise<Tokens> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId(), client_secret: Deno.env.get("GOOGLE_HEALTH_CLIENT_SECRET") ?? "", ...body }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new TokenError(res.status, String(j.error ?? res.status));
  return {
    accessToken: j.access_token,
    refreshToken: j.refresh_token ?? null,
    expiresAt: j.expires_in ? new Date(Date.now() + (Number(j.expires_in) - 60) * 1000).toISOString() : null,
    scopes: String(j.scope ?? "").split(" ").filter(Boolean),
  };
}

export class TokenError extends Error {
  constructor(public status: number, public code: string) {
    super(`Google token error ${status}: ${code}`);
  }
  /** The member revoked access, or the refresh token expired: they need to connect again. */
  get lost() {
    return this.code === "invalid_grant" || this.status === 401;
  }
}

export const exchangeCode = (code: string, redirectUri: string) => tokenCall({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
export const refresh = (refreshToken: string) => tokenCall({ refresh_token: refreshToken, grant_type: "refresh_token" });

/** Revokes the grant at Google. A refresh token takes its access tokens with it. Best effort. */
export async function revoke(token: string): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" } }).catch(() => undefined);
}

export class NotLinkedError extends Error {
  constructor() {
    super(t("errors:server.googleNotLinked"));
  }
}

async function get(token: string, path: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const j = await res.json().catch(() => ({}));
  if (isAccountNotLinked(j)) throw new NotLinkedError();
  if (res.status === 401) throw new TokenError(401, "unauthorized");
  if (!res.ok) throw new Error(`Google Health ${path.split("?")[0]}: ${res.status} ${JSON.stringify(j).slice(0, 200)}`);
  return j as Record<string, unknown>;
}

/** Checks the account is set up in Google Health. Throws NotLinkedError when it is not. */
export async function identity(token: string): Promise<{ id: string | null }> {
  const j = await get(token, "/identity");
  return { id: (j.healthUserId ?? j.name ?? null) as string | null };
}

type DataPoint = Record<string, unknown>;

async function listAll(token: string, type: string, filter: string, pageSize: number): Promise<DataPoint[]> {
  const out: DataPoint[] = [];
  let pageToken = "";
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({ filter, pageSize: String(pageSize) });
    if (pageToken) q.set("pageToken", pageToken);
    const j = await get(token, `/dataTypes/${type}/dataPoints?${q}`);
    out.push(...((j.dataPoints as DataPoint[] | undefined) ?? []));
    pageToken = (j.nextPageToken as string | undefined) ?? "";
    if (!pageToken) break;
  }
  return out;
}

/** Tries the documented filter field spellings in turn: the reference shows both. */
async function listDaily(token: string, type: string, fields: string[], fromDate: string): Promise<DataPoint[]> {
  let last: unknown;
  for (const f of fields) {
    try {
      return await listAll(token, type, `${f}.date >= "${fromDate}"`, 1000);
    } catch (e) {
      if (e instanceof NotLinkedError || e instanceof TokenError) throw e;
      last = e;
    }
  }
  throw last;
}

const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
const dateOf = (d: unknown): string | null => {
  const x = d as { year?: number; month?: number; day?: number } | null;
  return x?.year && x.month && x.day ? `${x.year}-${String(x.month).padStart(2, "0")}-${String(x.day).padStart(2, "0")}` : null;
};
const civilDate = (c: unknown): string | null => {
  const x = c as { date?: unknown } | null;
  return x?.date ? dateOf(x.date) : typeof c === "string" ? c.slice(0, 10) : null;
};
const durationSec = (d: unknown): number => (typeof d === "string" && d.endsWith("s") ? Number(d.slice(0, -1)) : NaN);

/** Workouts: runs, walks, hikes and rides, with their local date. */
export async function exercises(token: string, fromDate: string): Promise<Array<{ activity: ImportedActivity; date: string }>> {
  const points = await listAll(token, "exercise", `exercise.interval.civil_start_time >= "${fromDate}"`, 25);
  return points.flatMap((p) => {
    const e = p.exercise as Record<string, unknown> | undefined;
    if (!e) return [];
    const kind = googleHealthKind(e.exerciseType as string);
    const interval = e.interval as { startTime?: string; endTime?: string; civilStartTime?: unknown } | undefined;
    const start = Date.parse(interval?.startTime ?? "");
    const end = Date.parse(interval?.endTime ?? "");
    if (!kind || !Number.isFinite(start)) return [];
    const active = durationSec(e.activeDuration);
    const elapsed = Number.isFinite(end) ? (end - start) / 1000 : NaN;
    const m = (e.metricsSummary ?? {}) as Record<string, unknown>;
    const id = String(p.name ?? `${e.exerciseType}-${interval?.startTime}`).split("/").pop()!;
    const date = civilDate(interval?.civilStartTime) ?? new Date(start).toISOString().slice(0, 10);
    const activity: ImportedActivity = {
      source: "Google Health",
      externalId: id,
      kind,
      startedAt: start,
      durationSec: Math.round(Number.isFinite(active) && active > 0 ? active : Number.isFinite(elapsed) ? elapsed : 0),
      distanceKm: Number.isFinite(num(m.distanceMillimeters)) ? num(m.distanceMillimeters) / 1_000_000 : 0,
      avgHr: Number.isFinite(num(m.averageHeartRateBeatsPerMinute)) ? num(m.averageHeartRateBeatsPerMinute) : 0,
      maxHr: 0,
      calories: Number.isFinite(num(m.caloriesKcal)) ? num(m.caloriesKcal) : 0,
      steps: Number.isFinite(num(m.steps)) ? num(m.steps) : 0,
      elevationGainM: Number.isFinite(num(m.elevationGainMillimeters)) ? num(m.elevationGainMillimeters) / 1000 : null,
      // Google names workouts after their type ("Walking"): 4Core's own label reads better.
      title: null,
    };
    return [{ activity, date }];
  });
}

/** Nights: the date woken on, minutes asleep, bedtime and wake time. Naps are left out. */
export async function sleeps(token: string, fromIso: string): Promise<Array<{ sleptOn: string; minutes: number; bedtime: string | null; wakeTime: string | null }>> {
  const points = await listAll(token, "sleep", `sleep.interval.end_time >= "${fromIso}"`, 25);
  const nights = new Map<string, { sleptOn: string; minutes: number; bedtime: string | null; wakeTime: string | null }>();
  for (const p of points) {
    const s = p.sleep as Record<string, unknown> | undefined;
    if (!s || (s.metadata as { nap?: boolean } | undefined)?.nap) continue;
    const interval = s.interval as { startTime?: string; endTime?: string; civilEndTime?: unknown } | undefined;
    const sleptOn = civilDate(interval?.civilEndTime) ?? interval?.endTime?.slice(0, 10);
    const minutes = num((s.summary as { minutesAsleep?: unknown } | undefined)?.minutesAsleep);
    if (!sleptOn || !Number.isFinite(minutes)) continue;
    const prev = nights.get(sleptOn);
    // The main sleep of the night: the longest, if a watch split it.
    if (!prev || minutes > prev.minutes) nights.set(sleptOn, { sleptOn, minutes, bedtime: interval?.startTime ?? null, wakeTime: interval?.endTime ?? null });
  }
  return [...nights.values()];
}

/** Steps a day, resting heart rate and HRV, from the given date on. */
export async function dailyFigures(token: string, fromDate: string, toDate: string): Promise<DayFigures[]> {
  const days = new Map<string, DayFigures>();
  const at = (day: string) => days.get(day) ?? (days.set(day, { day }), days.get(day)!);

  const [y1, m1, d1] = fromDate.split("-").map(Number);
  const [y2, m2, d2] = toDate.split("-").map(Number);
  const res = await fetch(`${API}/dataTypes/steps/dataPoints:dailyRollUp`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ range: { start: { date: { year: y1, month: m1, day: d1 } }, end: { date: { year: y2, month: m2, day: d2 } } }, windowSizeDays: 1 }),
  });
  const rolled = await res.json().catch(() => ({}));
  if (isAccountNotLinked(rolled)) throw new NotLinkedError();
  if (res.ok) {
    for (const r of (rolled.rollupDataPoints ?? []) as Array<Record<string, unknown>>) {
      const day = civilDate(r.civilStartTime);
      const value = r.steps as Record<string, unknown> | undefined;
      // The rollup's steps value: its count total, whatever the field is called.
      const count = value ? Object.values(value).map(num).find((n) => Number.isFinite(n)) : undefined;
      if (day && count !== undefined) at(day).steps = count;
    }
  }

  for (const p of await listDaily(token, "daily-resting-heart-rate", ["daily_resting_heart_rate", "dailyRestingHeartRate"], fromDate).catch((e) => (e instanceof NotLinkedError || e instanceof TokenError ? Promise.reject(e) : []))) {
    const v = p.dailyRestingHeartRate as { date?: unknown; beatsPerMinute?: unknown } | undefined;
    const day = dateOf(v?.date);
    if (day && Number.isFinite(num(v?.beatsPerMinute))) at(day).restingHr = num(v?.beatsPerMinute);
  }
  for (const p of await listDaily(token, "daily-heart-rate-variability", ["daily_heart_rate_variability", "dailyHeartRateVariability"], fromDate).catch((e) => (e instanceof NotLinkedError || e instanceof TokenError ? Promise.reject(e) : []))) {
    const v = p.dailyHeartRateVariability as { date?: unknown; averageHeartRateVariabilityMilliseconds?: unknown } | undefined;
    const day = dateOf(v?.date);
    if (day && Number.isFinite(num(v?.averageHeartRateVariabilityMilliseconds))) at(day).hrvMs = num(v?.averageHeartRateVariabilityMilliseconds);
  }
  return [...days.values()];
}

/** Tries each filter in turn; a data type the account or API does not offer gives nothing rather than an error. */
async function listAny(token: string, type: string, filters: string[]): Promise<DataPoint[]> {
  for (const f of filters) {
    try {
      return await listAll(token, type, f, 1000);
    } catch (e) {
      if (e instanceof NotLinkedError || e instanceof TokenError) throw e;
    }
  }
  return [];
}

/** The first finite number among a value's fields, for fields whose exact name the reference shows two ways. */
const firstNumber = (v: Record<string, unknown> | undefined, keys: string[]): number => {
  for (const k of keys) if (v && Number.isFinite(num(v[k]))) return num(v[k]);
  return NaN;
};

const sampleDate = (v: Record<string, unknown> | undefined): string | null => {
  const s = (v?.sampleTime ?? v?.time) as { civilTime?: unknown; physicalTime?: string } | string | undefined;
  if (typeof s === "string") return s.slice(0, 10);
  return civilDate(s?.civilTime) ?? (s?.physicalTime ? s.physicalTime.slice(0, 10) : null);
};

/** Smart scale readings: weight (kg) and body fat (%), the last of each day. Raw: importedReading in core checks them. */
export async function bodyReadings(token: string, fromIso: string): Promise<Array<{ date: string; weightKg: number | null; bodyFatPct: number | null }>> {
  const days = new Map<string, { date: string; weightKg: number | null; bodyFatPct: number | null }>();
  const at = (date: string) => days.get(date) ?? (days.set(date, { date, weightKg: null, bodyFatPct: null }), days.get(date)!);
  for (const p of await listAny(token, "weight", [`weight.sample_time.physical_time >= "${fromIso}"`, `weight.sampleTime.physicalTime >= "${fromIso}"`])) {
    const v = p.weight as Record<string, unknown> | undefined;
    const date = sampleDate(v);
    const grams = firstNumber(v, ["weightGrams", "weight_grams"]);
    const kg = Number.isFinite(grams) ? grams / 1000 : firstNumber(v, ["weightKilograms", "kilograms"]);
    if (date && Number.isFinite(kg)) at(date).weightKg = kg;
  }
  for (const p of await listAny(token, "body-fat", [`body_fat.sample_time.physical_time >= "${fromIso}"`, `bodyFat.sampleTime.physicalTime >= "${fromIso}"`])) {
    const v = p.bodyFat as Record<string, unknown> | undefined;
    const date = sampleDate(v);
    const pct = firstNumber(v, ["percentage", "bodyFatPercentage", "percent"]);
    if (date && Number.isFinite(pct)) at(date).bodyFatPct = pct;
  }
  return [...days.values()];
}
