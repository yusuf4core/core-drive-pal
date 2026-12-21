import { describe, expect, test } from "bun:test";
import {
  AREA_ORDER, averageLine, chartSummary, formatMetric, metricStats, metricsFor, metricsView, pickBest, pointLabel, recoveryNote,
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
    expect(todayLine({ ...s(8000, null), metric: "steps" })).toBe("Today: 8,000 steps");
    expect(todayLine(s(null, { date: "2026-12-19", value: 400, source: "manual" }))).toBe("Latest: 6 h 40 min on Sat 19 Dec");
    expect(todayLine(s(null, null))).toBe("No readings in the last 30 days");
  });

  test("averages and trends describe, never judge", () => {
    const st = { metric: "sleep", today: null, latest: null, avg7: 430, avg30: 400, count7: 5, count30: 20, trend: "up", sources: [], days: [] };
    expect(averageLine(st, 7)).toBe("7-day average: 7 h 10 min (5 days with a reading)");
    expect(averageLine(st, 30)).toBe("30-day average: 6 h 40 min (20 days with a reading)");
    expect(trendText("up")).toBe("This week is higher than your 30-day average");
    expect(chartSummary(st)).toContain("Time asleep, last 30 days, 20 days with a reading");
    expect(pointLabel({ date: "2026-12-19", value: null }, "sleep")).toBe("Sat 19 Dec: no reading");
  });

  test("the language file is registered and makes no health claims", () => {
    expect(NAMESPACES).toContain("metrics");
    const text = JSON.stringify(RESOURCES["en-GB"].metrics);
    for (const word of [/ideal/i, /healthy/i, /good for/i, /bad/i, /poor/i, /diagnos/i, /—/, /forever/i]) expect(text).not.toMatch(word);
  });
});
