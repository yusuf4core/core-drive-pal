import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  AREA_ORDER, averageLine, chartScale, connectPrompt, lostRowDetail, MIN_SPAN, metricsStatus, syncFailedStill, syncFailureFrom, showsPartDay, defaultChartDay, isPartPoint, lostSources, metricsAppNames, chartStartLabel, chartSummary, hasGaps, sourceLine, formatMetric, metricStats, metricsFor, metricsView, pickBest, pointLabel, recoveryNote,
  sourceLabel, sourceOrder, summariesFrom, todayLine, trendOf, trendText, WINDOW_DAYS,
} from "../src/metrics.ts";
import { RESOURCES } from "../src/language-files.ts";
import { NAMESPACES } from "../src/i18n.ts";

const TODAY = "2026-12-21";
const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);
const day = (n, source, f = {}) => ({ date: back(n), source, steps: null, restingHr: null, hrvMs: null, activeKcal: null, ...f });

describe("metrics: daily summaries", () => {
  test("every source becomes one summary per metric, with its unit", () => {
    const s = summariesFrom({ sleep: [{ date: back(0), minutes: 430, source: "manual" }], days: [day(0, "google_health", { steps: 8000, restingHr: 58, hrvMs: 52.5, activeKcal: 410 })] });
    expect(s).toEqual([
      { date: back(0), metric: "sleep", value: 430, unit: "min", source: "manual" },
      { date: back(0), metric: "steps", value: 8000, unit: "steps", source: "google_health" },
      { date: back(0), metric: "activeKcal", value: 410, unit: "kcal", source: "google_health" },
      { date: back(0), metric: "restingHr", value: 58, unit: "bpm", source: "google_health" },
      { date: back(0), metric: "hrv", value: 52.5, unit: "ms", source: "google_health" },
    ]);
  });

  test("missing, zero and impossible values are gaps, never zeros", () => {
    const s = summariesFrom({ sleep: [{ date: back(0), minutes: 0, source: "manual" }, { date: back(1), minutes: null, source: "manual" }], days: [day(0, "health_connect", { steps: 0, restingHr: 300, hrvMs: Number.NaN })] });
    expect(s).toEqual([]);
  });
});

describe("metrics: which source wins", () => {
  const both = summariesFrom({ sleep: [], days: [day(0, "health_connect", { steps: 9000 }), day(0, "google_health", { steps: 8000 })] });

  test("by default the app’s order: logged by you, Google Health, Health Connect", () => {
    expect(pickBest(both).map((s) => s.source)).toEqual(["google_health"]);
    expect(sourceOrder("manual")).toBeLessThan(sourceOrder("google_health"));
    expect(sourceOrder("google_health")).toBeLessThan(sourceOrder("health_connect"));
  });

  test("the member’s preferred source wins when set", () => {
    expect(pickBest(both, ["health_connect"]).map((s) => s.value)).toEqual([9000]);
  });

  test("a new source appears without a code change, after the known ones", () => {
    const s = summariesFrom({ sleep: [], days: [day(0, "oura", { restingHr: 55 }), day(1, "oura", { restingHr: 54 }), day(1, "health_connect", { restingHr: 60 })] });
    const picked = pickBest(s);
    expect(picked.map((p) => `${p.date}:${p.source}`)).toEqual([`${back(1)}:health_connect`, `${back(0)}:oura`]);
    expect(sourceLabel("oura")).toBe("From a connected app");
  });

  test("one source line: logged by you, app names joined, and when the apps last synced", () => {
    const now = Date.parse("2026-12-21T12:00:00Z");
    expect(sourceLine(["manual"])).toBe("Logged by you");
    expect(sourceLine(["google_health", "health_connect"])).toBe("From Google Health and Health Connect");
    expect(sourceLine(["manual", "oura"])).toBe("Logged by you · From a connected app");
    const apps = [{ provider: "google_health", status: "connected", lastSyncedAt: "2026-12-21T10:00:00Z" }, { provider: "health_connect", status: "connected", lastSyncedAt: null }, { provider: "strava", status: "connected", lastSyncedAt: "2026-12-21T11:59:00Z" }];
    expect(sourceLine(["google_health"], apps, now)).toBe("From Google Health · Synced 2 h ago");
    // Logged by hand only: no sync time, even with apps connected.
    expect(sourceLine(["manual"], apps, now)).toBe("Logged by you");
  });

  test("source labels", () => {
    expect(sourceLabel("manual")).toBe("Logged by you");
    expect(sourceLabel("google_health")).toBe("From Google Health");
    expect(sourceLabel("health_connect")).toBe("From Health Connect");
  });
});

describe("metrics: one metric over 30 days", () => {
  const nights = (minutesFor) => summariesFrom({ sleep: Array.from({ length: WINDOW_DAYS }, (_, i) => ({ date: back(i), minutes: minutesFor(i), source: "manual" })), days: [] });

  test("30 daily points, oldest first, today last, with gaps as null", () => {
    const s = metricStats(pickBest(nights((i) => (i % 3 === 0 ? null : 420))), "sleep", TODAY);
    expect(s.days).toHaveLength(30);
    expect(s.days.at(-1)).toEqual({ date: TODAY, value: null });
    expect(s.days[0].date).toBe(back(29));
    expect(s.today).toBeNull();
    expect(s.latest).toEqual({ date: back(1), value: 420, source: "manual" });
  });

  test("averages count only days with a reading", () => {
    const s = metricStats(pickBest(nights((i) => (i < 7 ? (i % 2 ? 480 : null) : 400))), "sleep", TODAY);
    expect(s.count7).toBe(3);
    expect(s.avg7).toBe(480);
    expect(s.count30).toBe(26);
    expect(s.avg30).toBeCloseTo((3 * 480 + 23 * 400) / 26, 5);
  });

  test("trend: higher, lower or steady against the 30-day average, with a threshold", () => {
    expect(metricStats(pickBest(nights((i) => (i < 7 ? 480 : 400))), "sleep", TODAY).trend).toBe("up");
    expect(metricStats(pickBest(nights((i) => (i < 7 ? 360 : 440))), "sleep", TODAY).trend).toBe("down");
    expect(metricStats(pickBest(nights((i) => (i < 7 ? 425 : 420))), "sleep", TODAY).trend).toBe("steady");
    expect(trendOf("steps", 10500, 10000, 7, 30)).toBe("steady");
    expect(trendOf("steps", 11500, 10000, 7, 30)).toBe("up");
    expect(trendOf("restingHr", 61, 58, 7, 30)).toBe("up");
  });

  test("the thresholds: sleep 15 min, resting heart rate 2 bpm, HRV 5%, steps and energy 10%", () => {
    expect(trendOf("sleep", 414.9, 400, 7, 30)).toBe("steady");
    expect(trendOf("sleep", 415, 400, 7, 30)).toBe("up");
    expect(trendOf("sleep", 385, 400, 7, 30)).toBe("down");
    expect(trendOf("restingHr", 59.9, 58, 7, 30)).toBe("steady");
    expect(trendOf("restingHr", 60, 58, 7, 30)).toBe("up");
    expect(trendOf("hrv", 62.9, 60, 7, 30)).toBe("steady");
    expect(trendOf("hrv", 63, 60, 7, 30)).toBe("up");
    expect(trendOf("hrv", 57, 60, 7, 30)).toBe("down");
    expect(trendOf("steps", 10999, 10000, 7, 30)).toBe("steady");
    expect(trendOf("steps", 11000, 10000, 7, 30)).toBe("up");
    expect(trendOf("activeKcal", 359, 400, 7, 30)).toBe("down");
  });

  test("steps and energy: today is part of a day, so averages and trend use whole days only", () => {
    // 10,000 steps every day, and 900 so far this morning.
    const days = Array.from({ length: 31 }, (_, i) => day(i, "google_health", { steps: i === 0 ? 900 : 10000, activeKcal: i === 0 ? 50 : 500 }));
    const picked = pickBest(summariesFrom({ sleep: [], days }));
    const steps = metricStats(picked, "steps", TODAY);
    expect(steps.today).toBe(900);
    expect(steps.avg7).toBe(10000);
    expect(steps.avg30).toBe(10000);
    expect(steps.count7).toBe(7);
    expect(steps.count30).toBe(30);
    expect(steps.trend).toBe("steady");
    expect(steps.days.at(-1)).toEqual({ date: TODAY, value: 900 });
    expect(todayLine(steps)).toBe("So far today: 900 steps");
    expect(metricStats(picked, "activeKcal", TODAY).avg7).toBe(500);
    // Only today so far still shows the card, with no averages yet.
    const onlyToday = metricsView({ summaries: summariesFrom({ sleep: [], days: [day(0, "google_health", { steps: 900 })] }), today: TODAY, age: 30 });
    expect(onlyToday.cards.map((c) => c.area)).toEqual(["activity"]);
    expect(onlyToday.cards[0].headline.avg7).toBeNull();
  });

  test("complete readings (sleep, heart) count today", () => {
    const picked = pickBest(summariesFrom({ sleep: [], days: Array.from({ length: 7 }, (_, i) => day(i, "google_health", { restingHr: i === 0 ? 70 : 56 })) }));
    expect(metricStats(picked, "restingHr", TODAY).avg7).toBe(58);
  });

  test("no trend without enough readings", () => {
    expect(trendOf("sleep", 480, 400, 2, 20)).toBeNull();
    expect(trendOf("sleep", 480, 400, 5, 6)).toBeNull();
  });

  test("sources lists each source that won a day, best first", () => {
    const s = summariesFrom({ sleep: [{ date: back(0), minutes: 400, source: "health_connect" }, { date: back(1), minutes: 410, source: "manual" }], days: [] });
    expect(metricStats(pickBest(s), "sleep", TODAY).sources).toEqual(["manual", "health_connect"]);
  });
});

describe("metrics: the cards", () => {
  const full = summariesFrom({
    sleep: [{ date: TODAY, minutes: 430, source: "manual" }],
    days: [day(0, "google_health", { steps: 8000, restingHr: 58, hrvMs: 50, activeKcal: 400 })],
  });

  test("one card per area with readings, in order", () => {
    const v = metricsView({ summaries: full, today: TODAY, age: 30 });
    expect(v.state).toBe("cards");
    expect(v.cards.map((c) => c.area)).toEqual(AREA_ORDER);
    expect(v.cards.find((c) => c.area === "activity").metrics.map((m) => m.metric)).toEqual(["steps", "activeKcal"]);
  });

  test("only areas the member has a source for", () => {
    const v = metricsView({ summaries: summariesFrom({ sleep: [{ date: back(2), minutes: 400, source: "manual" }], days: [] }), today: TODAY, age: 30 });
    expect(v.cards.map((c) => c.area)).toEqual(["sleep"]);
  });

  test("readings older than 30 days do not make a card", () => {
    const v = metricsView({ summaries: summariesFrom({ sleep: [{ date: back(30), minutes: 400, source: "manual" }], days: [] }), today: TODAY, age: 30 });
    expect(v.state).toBe("empty");
  });

  test("empty with nothing connected, waiting when connected but nothing has arrived", () => {
    expect(metricsView({ summaries: [], today: TODAY, age: 30 }).state).toBe("empty");
    expect(metricsView({ summaries: [], today: TODAY, age: 30, connected: ["google_health"] }).state).toBe("waiting");
  });

  test("under 18s see no calorie burn; the rest stays", () => {
    expect(metricsFor(16)).not.toContain("activeKcal");
    expect(metricsFor(18)).toContain("activeKcal");
    const v = metricsView({ summaries: full, today: TODAY, age: 16 });
    expect(v.cards.find((c) => c.area === "activity").metrics.map((m) => m.metric)).toEqual(["steps"]);
    const onlyKcal = summariesFrom({ sleep: [], days: [day(0, "google_health", { activeKcal: 400 })] });
    expect(metricsView({ summaries: onlyKcal, today: TODAY, age: 16 }).state).toBe("empty");
  });
});

describe("metrics: the Recovery note", () => {
  const history = (todayHr, todayHrv) =>
    pickBest(summariesFrom({ sleep: [], days: [...Array.from({ length: 14 }, (_, i) => day(i + 1, "google_health", { restingHr: 55, hrvMs: 60 })), day(0, "google_health", { restingHr: todayHr, hrvMs: todayHrv })] }));

  test("only below the member’s usual, and only ever the lighter session", () => {
    const note = recoveryNote(history(62, 40), TODAY);
    expect(note).toContain("lighter");
    expect(note).not.toMatch(/harder|push|more/i);
  });

  test("no note at or above usual, without a baseline, or without a reading today", () => {
    expect(recoveryNote(history(55, 60), TODAY)).toBeNull();
    expect(recoveryNote(history(48, 90), TODAY)).toBeNull();
    expect(recoveryNote(pickBest(summariesFrom({ sleep: [], days: [day(0, "google_health", { restingHr: 70, hrvMs: 20 })] })), TODAY)).toBeNull();
    expect(recoveryNote(pickBest(summariesFrom({ sleep: [], days: [day(1, "google_health", { restingHr: 70 })] })), TODAY)).toBeNull();
  });

  test("the same note for under 18s: it can only suggest lighter", () => {
    const summaries = summariesFrom({ sleep: [], days: [...Array.from({ length: 14 }, (_, i) => day(i + 1, "google_health", { restingHr: 55, hrvMs: 60 })), day(0, "google_health", { restingHr: 62, hrvMs: 40 })] });
    expect(metricsView({ summaries, today: TODAY, age: 16 }).cards.find((c) => c.area === "recovery").note).toContain("lighter");
  });
});

describe("metrics: words", () => {
  test("values in their units", () => {
    expect(formatMetric("sleep", 430)).toBe("7 h 10 min");
    expect(formatMetric("hrv", 52.4)).toBe("52 ms");
    expect(formatMetric("restingHr", 58)).toBe("58 bpm");
    expect(formatMetric("steps", 8412)).toBe("8,412 steps");
    expect(formatMetric("steps", 1)).toBe("1 step");
    expect(formatMetric("activeKcal", 400)).toBe("400 kcal");
    expect(formatMetric("activeKcal", 400, "kj")).toBe("1,674 kJ");
  });

  test("today, last night, or the latest with its date", () => {
    const s = (today, latest) => ({ metric: "sleep", today, latest, avg7: null, avg30: null, count7: 0, count30: 0, trend: null, sources: [], days: [] });
    expect(todayLine(s(430, { date: TODAY, value: 430, source: "manual" }))).toBe("Last night: 7 h 10 min");
    expect(todayLine({ ...s(8000, null), metric: "steps" })).toBe("So far today: 8,000 steps");
    expect(todayLine({ ...s(58, null), metric: "restingHr" })).toBe("Today: 58 bpm");
    expect(todayLine(s(null, { date: "2026-12-19", value: 400, source: "manual" }))).toBe("Latest: 6 h 40 min on Sat 19 Dec");
    expect(todayLine(s(null, null))).toBe("No readings in the last 30 days");
  });

  test("averages and trends describe, never judge", () => {
    const st = { metric: "sleep", today: null, latest: null, avg7: 430, avg30: 400, count7: 5, count30: 20, trend: "up", sources: [], days: [] };
    expect(averageLine(st, 7)).toBe("7-day average: 7 h 10 min (5 days with a reading)");
    expect(averageLine(st, 30)).toBe("30-day average: 6 h 40 min (20 days with a reading)");
    expect(trendText("up")).toBe("Last 7 days: above your 30-day average");
    expect(trendText("steady")).toBe("Last 7 days: in line with your 30-day average");
    expect(chartSummary(st)).toContain("Time asleep, last 30 days, 20 days with a reading");
    const gap = { ...st, days: [{ date: "2026-12-19", value: null }] };
    expect(pointLabel(gap, 0)).toBe("Sat 19 Dec: no reading");
  });

  test("sleep on the hour reads without minutes", () => {
    expect(formatMetric("sleep", 420)).toBe("7 h");
    expect(formatMetric("sleep", 0)).toBe("0 h");
  });

  test("the chart’s scale: rounded, amounts from zero, heart figures zoomed in", () => {
    const stats = (metric, values, avg30 = null) => ({ metric, today: null, latest: null, avg7: null, avg30, count7: 0, count30: 0, readings: 0, trend: null, sources: [], days: values.map((value, i) => ({ date: back(values.length - 1 - i), value })) });
    expect(chartScale(stats("sleep", [400, null, 470], 430))).toEqual({ min: 0, max: 540 });
    expect(chartScale(stats("steps", [8000, 10400]))).toEqual({ min: 0, max: 11000 });
    expect(chartScale(stats("restingHr", [55, 63], 57))).toEqual({ min: 49, max: 69 });
    // A steady member: a 2 bpm wobble sits in a 20 bpm chart, centred, not across the whole height.
    expect(chartScale(stats("restingHr", [56, 58, 57], 57))).toEqual({ min: 47, max: 67 });
    expect(chartScale(stats("hrv", [60, 62], 61))).toEqual({ min: 46, max: 76 });
    // A wide range keeps its own scale.
    const wide = chartScale(stats("restingHr", [45, 80], 60));
    expect(wide.max - wide.min).toBeGreaterThan(MIN_SPAN.restingHr);
    expect(wide.min).toBeLessThanOrEqual(45);
    expect(wide.max).toBeGreaterThanOrEqual(80);
    expect(chartScale(stats("hrv", [])).max).toBeGreaterThan(0);
    expect(chartStartLabel(stats("sleep", [400, 410]))).toBe("20 Dec");
    expect(hasGaps(stats("sleep", [400, null]))).toBe(true);
    expect(hasGaps(stats("sleep", [400, 410]))).toBe(false);
  });

  test("the language file is registered and makes no health claims", () => {
    expect(NAMESPACES).toContain("metrics");
    const text = JSON.stringify(RESOURCES["en-GB"].metrics);
    for (const word of [/ideal/i, /healthy/i, /good for/i, /bad/i, /poor/i, /diagnos/i, /—/, /forever/i]) expect(text).not.toMatch(word);
  });

  test("the chart’s screen reader summary gives the lowest and highest reading", () => {
    const st = { metric: "sleep", today: null, latest: null, avg7: null, avg30: null, count7: 0, count30: 2, readings: 2, trend: null, sources: [], days: [{ date: back(1), value: 400 }, { date: back(0), value: 485 }] };
    expect(chartSummary(st)).toContain("Lowest 6 h 40 min, highest 8 h 5 min");
    expect(chartSummary({ ...st, days: [{ date: back(0), value: 400 }] })).not.toContain("Lowest");
    // Today’s part day is not the lowest: at 9 am, 3,240 steps is a morning, not a low.
    const steps = { ...st, metric: "steps", days: [{ date: back(2), value: 9000 }, { date: back(1), value: 10200 }, { date: back(0), value: 3240 }] };
    expect(chartSummary(steps)).toContain("Lowest 9,000 steps, highest 10,200 steps");
    expect(chartSummary(steps)).not.toContain("3,240");
  });
});

describe("metrics: today’s part day on the chart", () => {
  const stats = (metric, values) => ({ metric, today: values.at(-1), latest: null, avg7: null, avg30: null, count7: 0, count30: 0, readings: 0, trend: null, sources: [], days: values.map((value, i) => ({ date: back(values.length - 1 - i), value })) });

  test("steps and energy: today is a part day, read “so far”", () => {
    const st = stats("steps", [9000, 10200, 3240]);
    expect(isPartPoint(st, 2)).toBe(true);
    expect(isPartPoint(st, 1)).toBe(false);
    expect(pointLabel(st, 2)).toBe("Mon 21 Dec, so far: 3,240 steps");
    expect(pointLabel(st, 1)).toBe("Sun 20 Dec: 10,200 steps");
    expect(pointLabel(stats("activeKcal", [400, 140]), 1)).toBe("Mon 21 Dec, so far: 140 kcal");
  });

  test("steps and energy: the chart starts on the last whole day, not today", () => {
    expect(defaultChartDay(stats("steps", [9000, 10200, 3240]))).toBe(1);
    expect(defaultChartDay(stats("activeKcal", [400, null, 140]))).toBe(0);
    // Today is the only reading: it is chosen, and still read “so far”.
    expect(defaultChartDay(stats("steps", [null, null, 3240]))).toBe(2);
  });

  test("the open dot is explained only when today is a part day with a reading", () => {
    expect(showsPartDay(stats("steps", [9000, 3240]))).toBe(true);
    expect(showsPartDay(stats("steps", [9000, null]))).toBe(false);
    expect(showsPartDay(stats("sleep", [400, 410]))).toBe(false);
  });

  test("sleep and heart figures are whole readings and keep today", () => {
    for (const metric of ["sleep", "restingHr", "hrv"]) {
      const st = stats(metric, [50, 52, 49]);
      expect(isPartPoint(st, 2)).toBe(false);
      expect(defaultChartDay(st)).toBe(2);
    }
    expect(pointLabel(stats("restingHr", [58, 61]), 1)).toBe("Mon 21 Dec: 61 bpm");
    // A gap today: the newest reading is chosen.
    expect(defaultChartDay(stats("sleep", [400, 410, null]))).toBe(1);
  });
});

describe("metrics: the connection behind a card", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  const gh = (status, lastSyncedAt) => ({ provider: "google_health", status, lastSyncedAt });
  const hc = (status, lastSyncedAt) => ({ provider: "health_connect", status, lastSyncedAt });

  test("a lost connection says so, never a sync time", () => {
    const apps = [gh("needs_reconnect", "2026-12-17T12:00:00Z")];
    expect(sourceLine(["google_health"], apps, now)).toBe("From Google Health · Connection lost. Connect again.");
    expect(lostSources(["google_health"], apps)).toEqual(["google_health"]);
    expect(lostSources(["manual"], apps)).toEqual([]);
    expect(lostRowDetail(["google_health"], apps)).toBe("Connect Google Health again");
    expect(lostRowDetail(["manual"], apps)).toBeNull();
  });

  test("two apps, one lost: the lost one is named, the time is the one still connected", () => {
    const apps = [gh("connected", "2026-12-21T11:59:00Z"), hc("needs_reconnect", "2026-12-18T12:00:00Z")];
    expect(sourceLine(["google_health", "health_connect"], apps, now)).toBe("From Google Health and Health Connect · Synced just now · Health Connect: connection lost. Connect again.");
  });

  test("two apps connected: the oldest sync, so one fresh app never makes the card fresh", () => {
    const apps = [gh("connected", "2026-12-21T11:59:00Z"), hc("connected", "2026-12-20T10:00:00Z")];
    expect(sourceLine(["google_health", "health_connect"], apps, now)).toBe("From Google Health and Health Connect · Synced yesterday");
  });

  test("a switched-off app adds nothing", () => {
    expect(sourceLine(["google_health"], [gh("off", "2026-12-21T11:00:00Z")], now)).toBe("From Google Health");
  });
});

describe("metrics: what to connect", () => {
  test("names only the apps there are to connect, never a watch", () => {
    // An iPhone names no app until Apple Health is built: never Google Health.
    expect(metricsAppNames({ android: false, healthConnect: true })).toEqual([]);
    expect(metricsAppNames({ android: false, healthConnect: false })).toEqual([]);
    expect(connectPrompt("row.none", [])).toBe("Log your sleep");
    expect(connectPrompt("empty.body", [])).toBe("Log your sleep in 4Core to see it here.");
    expect(metricsAppNames({ android: true, healthConnect: false })).toEqual(["Google Health"]);
    expect(metricsAppNames({ android: true, healthConnect: true })).toEqual(["Google Health", "Health Connect"]);
    expect(connectPrompt("row.none", ["Google Health"])).toBe("Connect Google Health or log your sleep");
    expect(connectPrompt("empty.body", ["Google Health"])).toBe("Connect Google Health to see your sleep, heart rate and steps here. You can also log your sleep in 4Core.");
    expect(connectPrompt("row.none", ["Google Health", "Health Connect"])).toBe("Connect Google Health or Health Connect or log your sleep");
  });

  test("the words never name a watch, or Health Connect while it is not live", () => {
    const text = JSON.stringify(RESOURCES["en-GB"].metrics);
    expect(text).not.toMatch(/watch/i);
    expect(text).not.toMatch(/Health Connect/i);
  });
});

describe("metrics: what the screen shows", () => {
  test("figures stay after a failed refresh, under the line that says so", () => {
    expect(metricsStatus({ pending: false, failed: true, hasData: true, syncFailed: true })).toEqual({ show: "figures", syncFailed: true });
    expect(metricsStatus({ pending: false, failed: false, hasData: true, syncFailed: false })).toEqual({ show: "figures", syncFailed: false });
  });

  test("the load error only when there is nothing to show, and no sync line over it", () => {
    expect(metricsStatus({ pending: false, failed: true, hasData: false, syncFailed: true })).toEqual({ show: "error", syncFailed: false });
  });

  test("bones while the first read runs", () => {
    expect(metricsStatus({ pending: true, failed: false, hasData: false, syncFailed: false })).toEqual({ show: "loading", syncFailed: false });
  });
});

describe("metrics: “Couldn’t sync just now” goes once a sync works", () => {
  const app = (provider, lastSyncedAt, status = "connected") => ({ provider, status, lastSyncedAt });
  const before = [app("google_health", "2026-12-21T08:00:00Z"), app("strava", "2026-12-21T07:00:00Z")];

  test("no failure, no line", () => {
    expect(syncFailedStill(null, before)).toBe(false);
  });

  test("it stays while nothing has synced since the failed pull", () => {
    const failure = syncFailureFrom(before);
    expect(syncFailedStill(failure, before)).toBe(true);
    expect(syncFailedStill(failure, [app("google_health", "2026-12-21T08:00:00Z")])).toBe(true);
  });

  test("it goes when the sync on open (or a later pull) brings any app up to date", () => {
    const failure = syncFailureFrom(before);
    expect(syncFailedStill(failure, [app("google_health", "2026-12-21T09:30:00Z"), before[1]])).toBe(false);
    expect(syncFailedStill(failure, [before[0], app("strava", "2026-12-21T09:30:00Z")])).toBe(false);
  });

  test("an app that had never synced counts once it syncs; a lost or older one does not", () => {
    const failure = syncFailureFrom([app("google_health", null)]);
    expect(syncFailedStill(failure, [app("google_health", "2026-12-21T09:30:00Z")])).toBe(false);
    expect(syncFailedStill(failure, [app("google_health", null)])).toBe(true);
    const later = syncFailureFrom(before);
    expect(syncFailedStill(later, [app("google_health", "2026-12-21T09:30:00Z", "needs_reconnect"), before[1]])).toBe(true);
    expect(syncFailedStill(later, [app("google_health", "2026-12-20T09:30:00Z"), before[1]])).toBe(true);
  });

  test("a pull that moved one app on and then failed keeps the line, when the failure is taken after the pull", () => {
    // The server synced Google Health to 09:00, then the phone's Health Connect import threw.
    const before = [app("google_health", "2026-12-21T08:00:00Z"), app("health_connect", "2026-12-21T08:00:00Z")];
    const afterPull = [app("google_health", "2026-12-21T09:00:00Z"), app("health_connect", "2026-12-21T08:00:00Z")];
    // Taken before the pull (the mistake), the same list would clear the line though Health Connect still fails.
    expect(syncFailedStill(syncFailureFrom(before), afterPull)).toBe(false);
    // Taken after it, as the app does, the line stays until something syncs again.
    const failure = syncFailureFrom(afterPull);
    expect(syncFailedStill(failure, afterPull)).toBe(true);
    expect(syncFailedStill(failure, [afterPull[0], app("health_connect", "2026-12-21T10:00:00Z")])).toBe(false);
  });

  test("metricsStatus then shows the figures without the line", () => {
    const failure = syncFailureFrom(before);
    const synced = [app("google_health", "2026-12-21T09:30:00Z"), before[1]];
    expect(metricsStatus({ pending: false, failed: false, hasData: true, syncFailed: syncFailedStill(failure, synced) })).toEqual({ show: "figures", syncFailed: false });
  });
});

describe("metrics: the line at the top is true", () => {
  test("it never says the readings leave the cores alone, while core feeds sleep and heart readings into Recovery", () => {
    const fuel = readFileSync(new URL("../src/fuel.ts", import.meta.url), "utf8");
    const line = RESOURCES["en-GB"].metrics.onlyYou;
    const feedsRecovery = /sleepHours:\s*input\.sleep/.test(fuel) && /input\.watchReadiness/.test(fuel);
    expect(feedsRecovery).toBe(true);
    expect(line).not.toMatch(/never change/i);
    expect(line).toContain("Recovery core");
  });

  test("it says steps count in challenges while game-sync reads daily steps for them", () => {
    const sync = readFileSync(new URL("../../../supabase/functions/_shared/game-sync.ts", import.meta.url), "utf8");
    // If game-sync stops reading daily steps, or reads them another way, this fails, so someone looks at the line again.
    const readsSteps = /"daily_health",\s*"day, steps"/.test(sync);
    expect(readsSteps).toBe(true);
    expect(RESOURCES["en-GB"].metrics.onlyYou).toMatch(/Steps count in steps challenges/);
  });
});
