import { describe, expect, it } from "bun:test";
import { HOME_WIDGET_URL, homeWidget, homeWidgetChanged, homeWidgetForDay, homeWidgetNeedsRedraw, homeWidgetTimeline, localDayKey, signedOutHomeWidget } from "../src/home-widget.ts";

const cores = { energy: 62.4, performance: 100, hydration: 130, recovery: -5 };
const at = { day: "2026-12-22" };
const w8 = (o) => homeWidget({ ...at, ...o });

describe("home widget", () => {
  it("shows the 4 Cores as whole percentages from 0 to 100, in order", () => {
    const w = w8({ cores, streakDays: 12 });
    expect(w.cores.map((c) => [c.id, c.label, c.pct, c.text])).toEqual([
      ["energy", "Energy", 62, "62%"],
      ["performance", "Performance", 100, "100%"],
      ["hydration", "Hydration", 100, "100%"],
      ["recovery", "Recovery", 0, "0%"],
    ]);
    expect(w.title).toBe("Today");
    expect(w.day).toBe("2026-12-22");
    expect(w.url).toBe(HOME_WIDGET_URL);
  });

  it("words the streak", () => {
    expect(w8({ cores, streakDays: 1 }).streakLine).toBe("1-day streak");
    expect(w8({ cores, streakDays: 12 }).streakLine).toBe("12-day streak");
    expect(w8({ cores, streakDays: 0 }).streakLine).toBe("No streak yet");
  });

  it("never shows a negative or broken streak", () => {
    for (const bad of [-3, Number.NaN, Number.NEGATIVE_INFINITY]) {
      const w = w8({ cores, streakDays: bad });
      expect(w.streakDays).toBe(0);
      expect(w.streakLine).toBe("No streak yet");
    }
    expect(w8({ cores, streakDays: 2.7 }).streakDays).toBe(2);
  });

  it("says the whole widget to a screen reader", () => {
    expect(w8({ cores, streakDays: 12 }).spoken).toBe("4 Cores. Energy 62%, Performance 100%, Hydration 100%, Recovery 0%. 12-day streak.");
    expect(signedOutHomeWidget().spoken).toBe("4Core. Sign in to see today’s 4\u00a0Cores");
  });

  it("carries the next day's Cores, all at 0, for a widget drawn after midnight without the app", () => {
    const w = w8({ cores, streakDays: 5 });
    expect(w.newDayCores.map((c) => [c.id, c.label, c.pct, c.text])).toEqual([
      ["energy", "Energy", 0, "0%"],
      ["performance", "Performance", 0, "0%"],
      ["hydration", "Hydration", 0, "0%"],
      ["recovery", "Recovery", 0, "0%"],
    ]);
    expect(w.newDaySpoken).toBe("4 Cores. Energy 0%, Performance 0%, Hydration 0%, Recovery 0%. 5-day streak.");
  });

  it("shows the figures on their own day, and the Cores at 0 on any later day, keeping the streak and “Today”", () => {
    const w = w8({ cores, streakDays: 5 });
    expect(homeWidgetForDay(w, "2026-12-22")).toBe(w);
    for (const later of ["2026-12-23", "2027-01-04"]) {
      const next = homeWidgetForDay(w, later);
      expect(next.cores.every((c) => c.pct === 0)).toBe(true);
      expect(next.spoken).toBe(w.newDaySpoken);
      expect(next.streakLine).toBe("5-day streak");
      expect(next.title).toBe("Today");
    }
    const out = signedOutHomeWidget();
    expect(homeWidgetForDay(out, "2026-12-23")).toBe(out);
  });

  it("writes the local date as the app does", () => {
    expect(localDayKey(new Date(2026, 11, 22, 23, 59))).toBe("2026-12-22");
    expect(localDayKey(new Date(2027, 0, 4, 0, 0))).toBe("2027-01-04");
  });

  it("counts Cores still loading as 0", () => {
    expect(w8({ cores: null, streakDays: 3 }).cores.every((c) => c.pct === 0)).toBe(true);
    expect(w8({ cores: { ...cores, energy: Number.NaN }, streakDays: 3 }).cores[0].pct).toBe(0);
  });

  it("carries only the Cores and the streak: nothing anyone looking at a home screen should see", () => {
    const w = w8({ cores, streakDays: 4 });
    expect(Object.keys(w).sort()).toEqual(["cores", "day", "message", "newDayCores", "newDaySpoken", "signedIn", "spoken", "streakDays", "streakLine", "title", "url"]);
    for (const c of [...w.cores, ...w.newDayCores]) expect(Object.keys(c).sort()).toEqual(["id", "label", "pct", "text"]);
    expect(w.message).toBe("");
    expect(JSON.stringify(w)).not.toMatch(/kcal|kg|lb|weight|body|protein/i);
    // Nothing null: the iPhone's App Group storage cannot hold it.
    expect(JSON.stringify(w)).not.toContain("null");
  });

  it("shows no numbers when signed out", () => {
    const w = signedOutHomeWidget();
    expect(w.signedIn).toBe(false);
    expect(w.cores.every((c) => c.pct === 0)).toBe(true);
    expect(w.streakLine).toBe("");
    expect(w.message).toBe("Sign in to see today’s 4\u00a0Cores");
  });

  it("clears the Cores when the next day starts, keeping the streak", () => {
    const w = w8({ cores, streakDays: 5 });
    const [now, midnight] = homeWidgetTimeline(w, 1_000, 5_000);
    expect(now.date.getTime()).toBe(1_000);
    expect(now.props).toBe(w);
    expect(midnight.date.getTime()).toBe(5_000);
    expect(midnight.props.cores.map((c) => [c.pct, c.text])).toEqual([[0, "0%"], [0, "0%"], [0, "0%"], [0, "0%"]]);
    expect(midnight.props.spoken).toBe("4 Cores. Energy 0%, Performance 0%, Hydration 0%, Recovery 0%. 5-day streak.");
    expect(midnight.props.streakLine).toBe("5-day streak");
    expect(w.cores[0].pct).toBe(62);
  });

  it("has one entry when signed out or the day start is not ahead", () => {
    expect(homeWidgetTimeline(signedOutHomeWidget(), 1_000, 5_000)).toHaveLength(1);
    expect(homeWidgetTimeline(w8({ cores, streakDays: 1 }), 5_000, 5_000)).toHaveLength(1);
  });

  it("redraws only when something shown changes", () => {
    const a = w8({ cores, streakDays: 5 });
    expect(homeWidgetChanged(null, a)).toBe(true);
    expect(homeWidgetChanged(a, w8({ cores: { ...cores, energy: 62.2 }, streakDays: 5 }))).toBe(false);
    expect(homeWidgetChanged(a, w8({ cores: { ...cores, energy: 70 }, streakDays: 5 }))).toBe(true);
    expect(homeWidgetChanged(a, w8({ cores, streakDays: 6 }))).toBe(true);
    expect(homeWidgetChanged(a, signedOutHomeWidget())).toBe(true);
    // The morning after, with the same figures as last night: the iPhone timeline cleared them, so it redraws.
    expect(homeWidgetChanged(a, w8({ cores, streakDays: 5, day: "2026-12-23" }))).toBe(true);
  });

  it("never breaks “4 Cores” across two lines on the signed-out widget", () => {
    expect(signedOutHomeWidget().message).toMatch(/4 Cores$/);
    expect(signedOutHomeWidget().message).not.toMatch(/4 Cores/);
  });
});

describe("home widget redraws", () => {
  const a = w8({ cores, streakDays: 5 });
  const same = w8({ cores, streakDays: 5 });
  const base = { last: a, lastScheme: "dark", next: same, scheme: "dark" };

  it("always redraws for new figures, on both phones", () => {
    for (const platform of ["ios", "android"]) {
      expect(homeWidgetNeedsRedraw({ ...base, platform, next: w8({ cores, streakDays: 6 }) })).toBe(true);
      expect(homeWidgetNeedsRedraw({ ...base, platform, last: null, lastScheme: null })).toBe(true);
    }
  });

  it("on Android, redraws when the phone switches between light and dark, with the same figures", () => {
    expect(homeWidgetNeedsRedraw({ ...base, platform: "android", scheme: "light" })).toBe(true);
    expect(homeWidgetNeedsRedraw({ ...base, platform: "android" })).toBe(false);
  });

  it("on Android, redraws whenever the app comes to the front, which mends a launcher's stale drawing", () => {
    expect(homeWidgetNeedsRedraw({ ...base, platform: "android", cameToFront: true })).toBe(true);
    expect(homeWidgetNeedsRedraw({ ...base, platform: "android", last: signedOutHomeWidget(), next: signedOutHomeWidget(), cameToFront: true })).toBe(true);
  });

  it("on iPhone, which follows light and dark itself and budgets reloads, redraws only for new figures", () => {
    expect(homeWidgetNeedsRedraw({ ...base, platform: "ios", scheme: "light" })).toBe(false);
    expect(homeWidgetNeedsRedraw({ ...base, platform: "ios", cameToFront: true })).toBe(false);
  });
});
