// Metrics: the member’s own figures from their device, phone or their own sleep log, as one card per area (Sleep,
// Recovery, Activity, Heart). Pure.
//
// - Every source becomes one daily summary per metric (date, metric, value, unit, source). When two sources report the
//   same metric on the same day, one wins: the member’s preferred order if they have one, else the order in
//   activity-sources.ts (logged by hand first, then Google Health, then Health Connect, then anything newer).
// - A day with no reading is a gap, never a zero. Averages count only the days with a reading.
// - Only metrics the member has a reading for in the last 30 days show. A new source (a new provider id) needs no change
//   here: it is ranked after the known ones and labelled as a connected app until it has its own name.
// - Words describe, they never judge: higher, lower or in line with the member’s own 30-day average. The only note
//   about training is the lighter version of today’s session, as the adaptive-training rules already offer.
// - Private to the member. It changes no ring, XP, streak or league.
import { connectionLine, PROVIDERS, readinessFromVitals, SLEEP_RANK, vitalsBaseline, type ConnectionStatus, type Provider } from "./activity-sources.ts";
import { LOW_RECOVERY } from "./adaptive-training.ts";
import { dayNumber } from "./days.ts";
import { formatDate, formatNumber, t } from "./i18n.ts";
import { formatEnergy, type EnergyUnit } from "./units.ts";

export type MetricId = "sleep" | "hrv" | "restingHr" | "steps" | "activeKcal";
export type AreaId = "sleep" | "recovery" | "activity" | "heart";
export type MetricUnit = "min" | "ms" | "bpm" | "steps" | "kcal";

/** The cards, in order, and the metrics each one holds (the first with readings is the card’s headline). */
export const AREA_ORDER: ReadonlyArray<AreaId> = ["sleep", "recovery", "activity", "heart"];
export const AREA_METRICS: Record<AreaId, ReadonlyArray<MetricId>> = {
  sleep: ["sleep"],
  recovery: ["hrv"],
  activity: ["steps", "activeKcal"],
  heart: ["restingHr"],
};
export const METRIC_UNIT: Record<MetricId, MetricUnit> = { sleep: "min", hrv: "ms", restingHr: "bpm", steps: "steps", activeKcal: "kcal" };

export type DailySummary = { date: string; metric: MetricId; value: number; unit: MetricUnit; source: string };

/** A night from sleep_logs: the date woken up, minutes asleep, and where it came from (“manual” is logged by you). */
export type SleepNight = { date: string; minutes: number | null; source: string };
/** A day from daily_health, one per source. */
export type HealthDay = { date: string; source: string; steps: number | null; restingHr: number | null; hrvMs: number | null; activeKcal: number | null };

/** The checks the database already makes: anything outside them is not a reading. */
const RANGE: Record<MetricId, [number, number]> = {
  sleep: [1, 1440],
  hrv: [1, 500],
  restingHr: [20, 220],
  steps: [1, 200_000],
  activeKcal: [1, 20_000],
};

function summary(date: string, metric: MetricId, raw: number | null | undefined, source: string): DailySummary[] {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return [];
  const [lo, hi] = RANGE[metric];
  if (raw < lo || raw > hi) return [];
  return [{ date, metric, value: raw, unit: METRIC_UNIT[metric], source }];
}

/** Every source as daily summaries. Empty and impossible values are left out, so they read as gaps. */
export function summariesFrom(input: { sleep: ReadonlyArray<SleepNight>; days: ReadonlyArray<HealthDay> }): DailySummary[] {
  return [
    ...input.sleep.flatMap((n) => summary(n.date, "sleep", n.minutes, n.source)),
    ...input.days.flatMap((d) => [
      ...summary(d.date, "steps", d.steps, d.source),
      ...summary(d.date, "activeKcal", d.activeKcal, d.source),
      ...summary(d.date, "restingHr", d.restingHr, d.source),
      ...summary(d.date, "hrv", d.hrvMs, d.source),
    ]),
  ];
}

/** Lower wins: the member’s preferred order first, then the app’s order, then any newer source by name. */
export function sourceOrder(source: string, preferred: ReadonlyArray<string> = []): number {
  const p = preferred.indexOf(source);
  if (p !== -1) return p;
  const known = (SLEEP_RANK as ReadonlyArray<string>).indexOf(source);
  return preferred.length + (known !== -1 ? known : SLEEP_RANK.length);
}

/** One summary per date and metric: the best source wins. Ties between unknown sources go by name, so it is stable. */
export function pickBest(summaries: ReadonlyArray<DailySummary>, preferred: ReadonlyArray<string> = []): DailySummary[] {
  const best = new Map<string, DailySummary>();
  for (const s of summaries) {
    const key = `${s.date}|${s.metric}`;
    const held = best.get(key);
    const better = !held || sourceOrder(s.source, preferred) < sourceOrder(held.source, preferred) || (sourceOrder(s.source, preferred) === sourceOrder(held.source, preferred) && s.source < held.source);
    if (better) best.set(key, s);
  }
  return [...best.values()].sort((a, b) => a.date.localeCompare(b.date) || a.metric.localeCompare(b.metric));
}

// ---------------------------------------------------------------- One metric

export const WINDOW_DAYS = 30;
export const WEEK_DAYS = 7;
/** Readings needed before a trend is shown: at least this many in the last 7 days and in the last 30. */
export const TREND_MIN_WEEK = 3;
export const TREND_MIN_MONTH = 7;
/** How far the 7-day average must move from the 30-day one to read as higher or lower. */
export const TREND_THRESHOLD: Record<MetricId, { abs?: number; rel?: number }> = {
  sleep: { abs: 15 },
  hrv: { rel: 0.05 },
  restingHr: { abs: 2 },
  steps: { rel: 0.1 },
  activeKcal: { rel: 0.1 },
};

/**
 * Figures that build up through the day. Until the day ends, today’s count is part of a day, so it is shown as “so far
 * today” and left out of the averages and the trend, which use whole days only (the days before today).
 */
export const PART_DAY_METRICS: ReadonlyArray<MetricId> = ["steps", "activeKcal"];
export const isPartDay = (metric: MetricId) => PART_DAY_METRICS.includes(metric);
/** Days to read: the 30 on the chart and one more, so a part-day metric still averages 30 whole days. */
export const READ_DAYS = WINDOW_DAYS + 1;

export type Trend = "up" | "down" | "steady";
export type DayPoint = { date: string; value: number | null };

export type MetricStats = {
  metric: MetricId;
  /** Today’s reading (for sleep, last night: the night is dated by the morning). */
  today: number | null;
  /** The newest reading in the window, with its source. */
  latest: { date: string; value: number; source: string } | null;
  avg7: number | null;
  avg30: number | null;
  count7: number;
  count30: number;
  /** Readings on the chart, today included. A card shows when this is above 0. */
  readings: number;
  trend: Trend | null;
  /** Each source that gave a winning reading in the window, best first. */
  sources: string[];
  /** One point a day, oldest first, today last. Null is a gap. */
  days: DayPoint[];
};

const shift = (date: string, days: number) => new Date((dayNumber(date) + days) * 86_400_000).toISOString().slice(0, 10);
const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function trendOf(metric: MetricId, avg7: number | null, avg30: number | null, count7: number, count30: number): Trend | null {
  if (avg7 === null || avg30 === null || count7 < TREND_MIN_WEEK || count30 < TREND_MIN_MONTH) return null;
  const { abs, rel } = TREND_THRESHOLD[metric];
  const limit = abs ?? (rel ?? 0) * avg30;
  const diff = avg7 - avg30;
  if (Math.abs(diff) < limit) return "steady";
  return diff > 0 ? "up" : "down";
}

/** A metric over the 30 days to today, from picked summaries (pickBest). */
export function metricStats(picked: ReadonlyArray<DailySummary>, metric: MetricId, today: string, preferred: ReadonlyArray<string> = []): MetricStats {
  const byDate = new Map(picked.filter((s) => s.metric === metric).map((s) => [s.date, s]));
  const days: DayPoint[] = Array.from({ length: WINDOW_DAYS }, (_, i) => {
    const date = shift(today, i - (WINDOW_DAYS - 1));
    return { date, value: byDate.get(date)?.value ?? null };
  });
  // Whole days only: a part-day metric’s averages end yesterday.
  const end = isPartDay(metric) ? shift(today, -1) : today;
  const values = (n: number) => Array.from({ length: n }, (_, i) => byDate.get(shift(end, -i))?.value).flatMap((v) => (v === undefined ? [] : [v]));
  const week = values(WEEK_DAYS);
  const month = values(WINDOW_DAYS);
  const avg7 = average(week);
  const avg30 = average(month);
  const newest = [...days].reverse().find((d) => d.value !== null);
  const inWindow = days.flatMap((d) => (byDate.has(d.date) ? [byDate.get(d.date)!.source] : []));
  return {
    metric,
    today: byDate.get(today)?.value ?? null,
    latest: newest ? { date: newest.date, value: newest.value!, source: byDate.get(newest.date)!.source } : null,
    avg7,
    avg30,
    count7: week.length,
    count30: month.length,
    readings: days.filter((d) => d.value !== null).length,
    trend: trendOf(metric, avg7, avg30, week.length, month.length),
    sources: [...new Set(inWindow)].sort((a, b) => sourceOrder(a, preferred) - sourceOrder(b, preferred) || a.localeCompare(b)),
    days,
  };
}

// ---------------------------------------------------------------- The screen

/**
 * Metrics an age may see. Under 18s see no calorie burn: a number to eat back or to chase is left out for them, as
 * Fuel leaves out weight-loss targets. Steps, sleep and heart figures stay.
 */
export function metricsFor(age: number): MetricId[] {
  const all: MetricId[] = ["sleep", "hrv", "steps", "activeKcal", "restingHr"];
  return age >= 18 ? all : all.filter((m) => m !== "activeKcal");
}

export type AreaCard = { area: AreaId; metrics: MetricStats[]; headline: MetricStats; note: string | null };
export type MetricsView =
  | { state: "cards"; cards: AreaCard[] }
  /** A device is connected but nothing has arrived yet. */
  | { state: "waiting"; cards: [] }
  /** Nothing connected and nothing logged. */
  | { state: "empty"; cards: [] };

/**
 * The note on the Recovery card. Only when last night’s resting heart rate and HRV put the member clearly below their
 * own usual (the same readiness the Recovery core uses), and then it only ever points to the lighter session. Never a
 * push to train harder, at any age.
 */
export function recoveryNote(picked: ReadonlyArray<DailySummary>, today: string): string | null {
  const value = (date: string, metric: MetricId) => picked.find((s) => s.date === date && s.metric === metric)?.value ?? null;
  const now = { restingHr: value(today, "restingHr"), hrvMs: value(today, "hrv") };
  if (now.restingHr === null && now.hrvMs === null) return null;
  const history = Array.from({ length: 28 }, (_, i) => shift(today, i - 28)).map((d) => ({ restingHr: value(d, "restingHr"), hrvMs: value(d, "hrv") }));
  const readiness = readinessFromVitals(now, vitalsBaseline(history));
  return readiness !== null && readiness < LOW_RECOVERY ? t("metrics:recovery.lighter") : null;
}

export function metricsView(input: { summaries: ReadonlyArray<DailySummary>; today: string; age: number; connected?: ReadonlyArray<string>; preferred?: ReadonlyArray<string> }): MetricsView {
  const preferred = input.preferred ?? [];
  const allowed = metricsFor(input.age);
  const picked = pickBest(input.summaries.filter((s) => allowed.includes(s.metric)), preferred);
  const cards: AreaCard[] = AREA_ORDER.flatMap((area) => {
    const metrics = AREA_METRICS[area].filter((m) => allowed.includes(m)).map((m) => metricStats(picked, m, input.today, preferred)).filter((s) => s.readings > 0);
    if (!metrics.length) return [];
    return [{ area, metrics, headline: metrics[0]!, note: area === "recovery" ? recoveryNote(picked, input.today) : null }];
  });
  if (cards.length) return { state: "cards", cards };
  return (input.connected ?? []).length ? { state: "waiting", cards: [] } : { state: "empty", cards: [] };
}

// ---------------------------------------------------------------- Words

export const areaName = (area: AreaId) => t(`metrics:area.${area}`);
export const metricName = (metric: MetricId) => t(`metrics:metric.${metric}`);
/** What a metric is, in plain words. Describes, never diagnoses. */
export const metricAbout = (metric: MetricId) => t(`metrics:about.${metric}`);

/** A value as read: 7 h 10 min (or 7 h on the hour), 52 ms, 58 bpm, 8,412 steps, 420 kcal (or kJ). */
export function formatMetric(metric: MetricId, value: number, energy: EnergyUnit = "kcal"): string {
  switch (metric) {
    case "sleep": {
      const total = Math.round(value);
      return total % 60 ? t("metrics:value.sleep", { hours: Math.floor(total / 60), minutes: total % 60 }) : t("metrics:value.sleepHours", { hours: total / 60 });
    }
    case "hrv":
      return t("metrics:value.ms", { value: formatNumber(Math.round(value)) });
    case "restingHr":
      return t("metrics:value.bpm", { value: formatNumber(Math.round(value)) });
    case "steps":
      return t("metrics:value.steps", { count: Math.round(value), value: formatNumber(Math.round(value)) });
    case "activeKcal":
      return formatEnergy(value, energy);
  }
}

/** Where a reading came from: “Logged by you”, “From Google Health”, or for a source not named yet, a connected app. */
export function sourceLabel(source: string): string {
  if (source === "manual") return t("metrics:source.manual");
  const provider = PROVIDERS.find((p) => p.id === source);
  return provider ? t("metrics:source.from", { name: provider.name }) : t("metrics:source.other");
}

const appName = (source: string) => PROVIDERS.find((p) => p.id === source)?.name ?? null;

export type SourceApp = { provider: string; status: ConnectionStatus | null; lastSyncedAt: string | null };

/** The apps behind a card whose connection was lost, so the card can offer Connected apps. */
export function lostSources(sources: ReadonlyArray<string>, apps: ReadonlyArray<SourceApp> = []): Provider[] {
  return apps.filter((a) => sources.includes(a.provider) && a.status === "needs_reconnect").map((a) => a.provider as Provider);
}

/**
 * Where the figures came from, as one line: “Logged by you”, “From Google Health”, “From Google Health and Health
 * Connect”, then the words Connected apps uses for the connection. A lost connection says so (“Connection lost.
 * Connect again.”), named when the card has more than one app. The sync time is the oldest among the apps still
 * connected, so one fresh app never makes the whole card read as fresh.
 */
export function sourceLine(sources: ReadonlyArray<string>, apps: ReadonlyArray<SourceApp> = [], now = Date.now()): string {
  const names = sources.filter((s) => s !== "manual").flatMap((s) => (appName(s) ? [appName(s)!] : []));
  const unnamed = sources.some((s) => s !== "manual" && appName(s) === null);
  const parts: string[] = [];
  if (sources.includes("manual")) parts.push(t("metrics:source.manual"));
  if (names.length === 2) parts.push(t("metrics:source.fromTwo", { a: names[0], b: names[1] }));
  else parts.push(...names.map((name) => t("metrics:source.from", { name })));
  if (unnamed) parts.push(t("metrics:source.other"));
  const shown = apps.filter((a) => sources.includes(a.provider));
  const synced = shown.filter((a) => a.status === "connected" && a.lastSyncedAt).map((a) => Date.parse(a.lastSyncedAt!)).filter(Number.isFinite);
  if (synced.length) parts.push(connectionLine("google_health", "connected", Math.min(...synced), now));
  const lost = lostSources(sources, apps);
  const many = names.length + (unnamed ? 1 : 0) > 1;
  for (const provider of lost) parts.push(many && appName(provider) ? t("metrics:source.lost", { name: appName(provider) }) : connectionLine(provider, "needs_reconnect", null, now));
  return parts.join(" · ");
}

/** The detail on the Connected apps row under a card with a lost app: “Connect Google Health again”. Null when none is lost. */
export function lostRowDetail(sources: ReadonlyArray<string>, apps: ReadonlyArray<SourceApp> = []): string | null {
  const names = lostSources(sources, apps).flatMap((p) => (appName(p) ? [appName(p)!] : []));
  if (!names.length) return null;
  return t("metrics:source.lostRow", { name: names.length === 2 ? t("metrics:source.andTwo", { a: names[0], b: names[1] }) : names[0] });
}

/**
 * The apps Metrics names on this phone: on Android, Google Health, and Health Connect once it is live. An iPhone names
 * none until Apple Health is built (the prompt then offers logging sleep only).
 */
export function metricsAppNames(opts: { android: boolean; healthConnect: boolean }): string[] {
  if (!opts.android) return [];
  return PROVIDERS.filter((p) => p.id === "google_health" || (p.id === "health_connect" && opts.healthConnect)).map((p) => p.name);
}

/** The Today row and empty screen name the apps there are to connect, never a watch. */
export function connectPrompt(key: "row.none" | "empty.body", names: ReadonlyArray<string>): string {
  if (names.length === 0) return t(key === "row.none" ? "metrics:row.noneNoApps" : "metrics:empty.bodyNoApps");
  const apps = names.length === 2 ? t("metrics:source.orTwo", { a: names[0], b: names[1] }) : (names[0] ?? "");
  return t(`metrics:${key}`, { apps });
}

const dateText = (date: string) => formatDate(new Date(`${date}T12:00:00Z`), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** The headline line: today’s value, or the newest one with its date. */
export function todayLine(s: MetricStats, energy: EnergyUnit = "kcal"): string {
  if (s.today !== null) return t(s.metric === "sleep" ? "metrics:line.lastNight" : isPartDay(s.metric) ? "metrics:line.soFarToday" : "metrics:line.today", { value: formatMetric(s.metric, s.today, energy) });
  if (s.latest) return t("metrics:line.latest", { value: formatMetric(s.metric, s.latest.value, energy), date: dateText(s.latest.date) });
  return t("metrics:line.none");
}

export function averageLine(s: MetricStats, days: 7 | 30, energy: EnergyUnit = "kcal"): string | null {
  const avg = days === 7 ? s.avg7 : s.avg30;
  if (avg === null) return null;
  return t(days === 7 ? "metrics:line.avg7" : "metrics:line.avg30", { value: formatMetric(s.metric, avg, energy), count: days === 7 ? s.count7 : s.count30 });
}

/** Higher, lower or in line with the member’s own 30-day average. Never good or bad. */
export function trendText(trend: Trend | null): string | null {
  return trend ? t(`metrics:trend.${trend}`) : null;
}

/** Whether a chart point is today’s part day: steps and energy still counting, so drawn hollow and read “so far”. */
export function isPartPoint(s: MetricStats, index: number): boolean {
  return isPartDay(s.metric) && index === s.days.length - 1;
}

/**
 * The day the chart chooses first: the newest whole day with a reading. For steps and energy that is not today, which
 * is still counting, unless today is the only reading. Sleep and heart figures are whole readings and keep today.
 */
export function defaultChartDay(s: MetricStats): number {
  let at = -1;
  s.days.forEach((d, i) => {
    if (d.value !== null && !isPartPoint(s, i)) at = i;
  });
  if (at >= 0) return at;
  return Math.max(0, s.days.length - 1);
}

/** For a screen reader on each chart point: “Mon 3 Mar: 7 h 10 min”, “Tue 4 Mar, so far: 3,240 steps” or “no reading”. */
export function pointLabel(s: MetricStats, index: number, energy: EnergyUnit = "kcal"): string {
  const p = s.days[index];
  if (!p) return "";
  const date = dateText(p.date);
  if (p.value === null) return t("metrics:chart.point", { date, value: t("metrics:chart.noReading") });
  const value = formatMetric(s.metric, p.value, energy);
  return t(isPartPoint(s, index) ? "metrics:chart.pointSoFar" : "metrics:chart.point", { date, value });
}

/** The whole chart in one sentence, for a screen reader, with the lowest and highest reading so the range is not only drawn. */
export function chartSummary(s: MetricStats, energy: EnergyUnit = "kcal"): string {
  // Today’s part day is left out: a morning’s steps are not the month’s lowest.
  const values = s.days.flatMap((d, i) => (d.value === null || isPartPoint(s, i) ? [] : [d.value]));
  const range = values.length > 1 ? t("metrics:chart.range", { low: formatMetric(s.metric, Math.min(...values), energy), high: formatMetric(s.metric, Math.max(...values), energy) }) : null;
  return [t("metrics:chart.summary", { metric: metricName(s.metric), count: s.count30 }), range, averageLine(s, 30, energy), trendText(s.trend)].filter(Boolean).join(". ");
}

// ---------------------------------------------------------------- The chart’s scale

/** Rounding for the chart’s top and bottom: whole hours of sleep, 1,000 steps, 100 kcal, whole beats and ms. */
const SCALE_STEP: Record<MetricId, number> = { sleep: 60, steps: 1000, activeKcal: 100, restingHr: 1, hrv: 1 };

/** The smallest span of a heart chart: 20 bpm of resting heart rate, 30 ms of HRV. */
export const MIN_SPAN: Partial<Record<MetricId, number>> = { restingHr: 20, hrv: 30 };

/**
 * The values at the bottom and top of the chart, rounded so they read well. Amounts (sleep, steps, energy) start at
 * zero, so a short night never looks like none. Heart figures zoom in on the member’s own range.
 */
export function chartScale(s: MetricStats): { min: number; max: number } {
  const values = [...s.days.flatMap((d) => (d.value === null ? [] : [d.value])), ...(s.avg30 !== null ? [s.avg30] : [])];
  const step = SCALE_STEP[s.metric];
  if (!values.length) return { min: 0, max: step };
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  if (s.metric === "sleep" || s.metric === "steps" || s.metric === "activeKcal") return { min: 0, max: Math.max(step, Math.ceil((hi * 1.05) / step) * step) };
  const pad = Math.max((hi - lo) * 0.15, 1);
  let min = Math.max(0, Math.floor((lo - pad) / step) * step);
  let max = Math.max(min + step, Math.ceil((hi + pad) / step) * step);
  // A steady member’s small wobble should not fill the chart: heart charts span at least this much, centred.
  const span = MIN_SPAN[s.metric] ?? 0;
  if (max - min < span) {
    min = Math.max(0, Math.floor((lo + hi) / 2 - span / 2));
    max = min + span;
  }
  return { min, max };
}

/** The first date on the chart, short: “22 Nov”. */
export const chartStartLabel = (s: MetricStats) => (s.days[0] ? formatDate(new Date(`${s.days[0].date}T12:00:00Z`), { day: "numeric", month: "short", timeZone: "UTC" }) : "");

/** Whether today’s dot is a part day with a reading, so the chart explains the open dot. */
export const showsPartDay = (s: MetricStats) => s.days.length > 0 && isPartPoint(s, s.days.length - 1) && s.days[s.days.length - 1]!.value !== null;

/**
 * What the Metrics screens show from the read and the sync: figures whenever there are any (a failed refresh keeps the
 * last ones, under the line that says so), the load error only when there is nothing to show, else the bones.
 */
export function metricsStatus(input: { pending: boolean; failed: boolean; hasData: boolean; syncFailed: boolean }): { show: "loading" | "error" | "figures"; syncFailed: boolean } {
  if (input.hasData) return { show: "figures", syncFailed: input.syncFailed };
  if (input.failed) return { show: "error", syncFailed: false };
  return { show: input.pending ? "loading" : "figures", syncFailed: !input.pending && input.syncFailed };
}

/**
 * A failed pull to refresh, kept as when each app had last synced at that moment. Compared by the server’s own times,
 * so the phone’s clock plays no part.
 */
export type SyncFailure = { synced: Readonly<Record<string, string | null>> };

/** The failure to keep when a pull to refresh fails, from the connected apps as they stood. */
export function syncFailureFrom(apps: ReadonlyArray<SourceApp> = []): SyncFailure {
  return { synced: Object.fromEntries(apps.map((a) => [a.provider, a.lastSyncedAt])) };
}

/**
 * Whether “Couldn’t sync just now” still holds: until any connected app has synced since the failure, whether from a
 * later pull or the sync when the app opens. Then the figures are fresh and the line goes.
 */
export function syncFailedStill(failure: SyncFailure | null, apps: ReadonlyArray<SourceApp> = []): boolean {
  if (!failure) return false;
  const syncedSince = apps.some((a) => {
    if (a.status !== "connected" || !a.lastSyncedAt) return false;
    const before = failure.synced[a.provider];
    if (!before) return true;
    const now = Date.parse(a.lastSyncedAt);
    const then = Date.parse(before);
    return Number.isFinite(now) && (!Number.isFinite(then) || now > then);
  });
  return !syncedSince;
}

/** Whether the chart has a day with no reading, so the note about gaps is worth showing. */
export const hasGaps = (s: MetricStats) => s.days.some((d) => d.value === null);
