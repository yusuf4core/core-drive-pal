import { describe, expect, it } from "bun:test";
import { HOME_WIDGET_URL, homeWidget, homeWidgetChanged, homeWidgetTimeline, signedOutHomeWidget } from "../src/home-widget.ts";

const cores = { energy: 62.4, performance: 100, hydration: 130, recovery: -5 };

describe("home widget", () => {
  it("shows the 4 Cores as whole percentages from 0 to 100, in order", () => {
    const w = homeWidget({ cores, streakDays: 12 });
    expect(w.cores.map((c) => [c.id, c.label, c.pct])).toEqual([
      ["energy", "Energy", 62],
      ["performance", "Performance", 100],
      ["hydration", "Hydration", 100],
      ["recovery", "Recovery", 0],
    ]);
    expect(w.title).toBe("Today");
    expect(w.url).toBe(HOME_WIDGET_URL);
  });

  it("words the streak", () => {
    expect(homeWidget({ cores, streakDays: 1 }).streakLine).toBe("1 day streak");
    expect(homeWidget({ cores, streakDays: 12 }).streakLine).toBe("12 day streak");
    expect(homeWidget({ cores, streakDays: 0 }).streakLine).toBe("No streak yet");
  });

  it("counts Cores still loading as 0", () => {
    expect(homeWidget({ cores: null, streakDays: 3 }).cores.every((c) => c.pct === 0)).toBe(true);
    expect(homeWidget({ cores: { ...cores, energy: Number.NaN }, streakDays: 3 }).cores[0].pct).toBe(0);
  });

  it("carries only the Cores and the streak: nothing anyone looking at a home screen should see", () => {
    const w = homeWidget({ cores, streakDays: 4 });
    expect(Object.keys(w).sort()).toEqual(["cores", "message", "signedIn", "streakDays", "streakLine", "title", "url"]);
    for (const c of w.cores) expect(Object.keys(c).sort()).toEqual(["id", "label", "pct"]);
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
    expect(w.message).toBe("Sign in to see today’s 4 Cores");
  });

  it("clears the Cores when the next day starts, keeping the streak", () => {
    const w = homeWidget({ cores, streakDays: 5 });
    const [now, midnight] = homeWidgetTimeline(w, 1_000, 5_000);
    expect(now.date.getTime()).toBe(1_000);
    expect(now.props).toBe(w);
    expect(midnight.date.getTime()).toBe(5_000);
    expect(midnight.props.cores.map((c) => c.pct)).toEqual([0, 0, 0, 0]);
    expect(midnight.props.streakLine).toBe("5 day streak");
    expect(w.cores[0].pct).toBe(62);
  });

  it("has one entry when signed out or the day start is not ahead", () => {
    expect(homeWidgetTimeline(signedOutHomeWidget(), 1_000, 5_000)).toHaveLength(1);
    expect(homeWidgetTimeline(homeWidget({ cores, streakDays: 1 }), 5_000, 5_000)).toHaveLength(1);
  });

  it("redraws only when something shown changes", () => {
    const a = homeWidget({ cores, streakDays: 5 });
    expect(homeWidgetChanged(null, a)).toBe(true);
    expect(homeWidgetChanged(a, homeWidget({ cores: { ...cores, energy: 62.2 }, streakDays: 5 }))).toBe(false);
    expect(homeWidgetChanged(a, homeWidget({ cores: { ...cores, energy: 70 }, streakDays: 5 }))).toBe(true);
    expect(homeWidgetChanged(a, homeWidget({ cores, streakDays: 6 }))).toBe(true);
    expect(homeWidgetChanged(a, signedOutHomeWidget())).toBe(true);
  });
});
