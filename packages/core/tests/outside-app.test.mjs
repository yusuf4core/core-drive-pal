import { describe, expect, it } from "bun:test";
import { addFix, pauseRun, startRun } from "../src/gps-run.ts";
import { asksForOutsideAlerts, clock, nextSetLine, notificationsOffLine, notificationsOffNote, notificationsRowValue, OUTSIDE_LINKS, REST_ALERT_CHANNEL, REST_ALERT_ID, restAlertPlan, restEndsInApp, restOutside, RUN_OUTSIDE_EVERY_MS, RUN_OUTSIDE_RENEW_MS, RUN_OUTSIDE_STALE_MS, runOutside, runOutsideChanged, runShowsFor, spokenPace } from "../src/outside-app.ts";
import { tick } from "../src/gps-run.ts";

const set = (id, setType = "working", done = false) => ({ id, setType, done, reps: 8, weightKg: 60 });
const workout = (focus, rest = { afterSetId: "a1", startedAt: 1000, endsAt: 91_000, totalSec: 90 }) => ({
  title: "Upper A",
  rest,
  focus,
  exercises: [
    { name: "Bench press", sets: [set("w", "warmup", true), set("a1", "working", true), set("a2"), set("a3")] },
    { name: "Row", sets: [set("b1"), set("b2")] },
  ],
});

describe("rest outside the app", () => {
  it("shows the countdown's end and the next working set, counted without warm-ups", () => {
    const r = restOutside(workout({ exIdx: 0, setIdx: 2 }));
    expect(r).toEqual({ title: "Upper A", label: "Rest", next: "Next: Bench press, set 2 of 3", startedAt: 1000, endsAt: 91_000, url: OUTSIDE_LINKS.rest });
  });

  it("names a warm-up set as one", () => {
    const w = workout({ exIdx: 0, setIdx: 0 });
    w.exercises[0].sets[0].done = false;
    expect(nextSetLine(w)).toBe("Next: Bench press, warm-up set");
  });

  it("moves on to the next exercise", () => {
    expect(nextSetLine(workout({ exIdx: 1, setIdx: 0 }))).toBe("Next: Row, set 1 of 2");
  });

  it("has no next line when the focused set is already done", () => {
    expect(nextSetLine(workout({ exIdx: 0, setIdx: 1 }))).toBeNull();
  });

  it("is nothing without a rest running", () => {
    expect(restOutside(workout({ exIdx: 0, setIdx: 2 }, null))).toBeNull();
  });

  it("never carries weights or reps", () => {
    const text = JSON.stringify(restOutside(workout({ exIdx: 0, setIdx: 2 })));
    expect(text).not.toContain("60");
    expect(text).not.toMatch(/kg|lb|reps/);
  });
});

const fix = (t, metresNorth) => ({ lat: 51.5 + metresNorth / 111_195, lng: -0.12, t, accuracy: 5, altitude: null });

describe("a run outside the app", () => {
  it("starts with the distance alone, before there is a pace", () => {
    const o = runOutside(startRun({ id: "r", kind: "run", unit: "km", now: 0 }), 0);
    expect(o).toMatchObject({ title: "Run", running: true, movingMs: 0, time: "0:00", line: "0.00 km", status: null, url: OUTSIDE_LINKS.run });
  });

  it("shows time, distance and average pace", () => {
    let r = startRun({ id: "r", kind: "run", unit: "km", now: 0 });
    for (let i = 1; i <= 100; i++) r = addFix(r, fix(i * 3000, i * 10));
    const o = runOutside(r, 300_000);
    expect(o.running).toBe(true);
    expect(o.time).toBe("5:00");
    expect(o.distance).toBe("0.99");
    expect(o.line).toBe(`0.99 km · ${o.pace} /km`);
    expect(o.pace).toMatch(/^\d+:\d\d$/);
  });

  it("stands the clock still and says so when paused", () => {
    const r = pauseRun(startRun({ id: "r", kind: "walk", unit: "mi", now: 0 }), 65_000);
    const o = runOutside(r, 200_000);
    expect(o).toMatchObject({ title: "Walk", running: false, movingMs: 65_000, time: "1:05", status: "Paused", line: "0.00 mi" });
  });

  it("leaves the pace out until there is one, and says it in words for VoiceOver", () => {
    const o = runOutside(startRun({ id: "r", kind: "run", unit: "km", now: 0 }), 1000);
    expect(o.pace).toBe(null);
    expect(o.paceSpoken).toBe("");
    expect(spokenPace(320, "km")).toBe("5 minutes 20 seconds per kilometre");
    expect(spokenPace(301, "km")).toBe("5 minutes 1 second per kilometre");
    expect(spokenPace(61, "mi")).toBe("1 minute 1 second per mile");
    // Rounds to the whole second first, so 7:59.6 is said as 8 minutes, with no “0 seconds”.
    expect(spokenPace(479.6, "mi")).toBe("8 minutes per mile");
    expect(spokenPace(60, "km")).toBe("1 minute per kilometre");
  });

  it("gives the spoken pace whenever there is a pace", () => {
    let r = startRun({ id: "r", kind: "run", unit: "km", now: 0 });
    for (let i = 1; i <= 120; i++) r = addFix(r, { lat: 51.5 + i * 0.00003, lng: -0.12, t: i * 1000, accuracy: 5, altitude: null });
    const o = runOutside(r, 120_000);
    expect(o.pace).not.toBe(null);
    expect(o.paceSpoken).toMatch(/^\d+ minutes?( \d+ seconds?)? per kilometre$/);
  });

  it("shows a kept session only to its owner, and never a paused one before the member is known", () => {
    expect(runShowsFor("a", "a", "paused")).toBe(true);
    expect(runShowsFor("a", "b", "recording")).toBe(false);
    expect(runShowsFor("a", null, "recording")).toBe(false);
    expect(runShowsFor(null, "b", "recording")).toBe(false);
    expect(runShowsFor("a", undefined, "paused")).toBe(false);
    expect(runShowsFor("a", undefined, "recording")).toBe(true);
  });

  it("posts a status change, or a pace change after 20 s, on its own", () => {
    const r = startRun({ id: "r", kind: "run", unit: "km", now: 0 });
    const a = { ...runOutside(r, 0), pace: "5:20" };
    expect(runOutsideChanged(a, { ...a, status: "Auto-paused" }, 0, 1000)).toBe(true);
    expect(runOutsideChanged(a, { ...a, pace: "5:21" }, 0, RUN_OUTSIDE_EVERY_MS - 1)).toBe(false);
    expect(runOutsideChanged(a, { ...a, pace: "5:21" }, 0, RUN_OUTSIDE_EVERY_MS)).toBe(true);
  });

  it("renews well inside the iPhone's stale time", () => {
    expect(RUN_OUTSIDE_STALE_MS).toBe(180_000);
    expect(RUN_OUTSIDE_RENEW_MS * 2).toBeLessThan(RUN_OUTSIDE_STALE_MS);
  });

  it("posts a pause, a resume or a new title at once", () => {
    const r = startRun({ id: "r", kind: "run", unit: "km", now: 0 });
    const a = runOutside(r, 1000);
    expect(runOutsideChanged(null, a, 0, 1000)).toBe(true);
    expect(runOutsideChanged(a, runOutside(r, 5000), 1000, 5000)).toBe(false);
    expect(runOutsideChanged(a, runOutside(pauseRun(r, 2000), 3000), 1000, 3000)).toBe(true);
    expect(runOutsideChanged(a, { ...a, title: "Easy run" }, 1000, 1500)).toBe(true);
  });

  it("posts new distance at most every 20 seconds, and renews a quiet run each minute", () => {
    const r = startRun({ id: "r", kind: "run", unit: "km", now: 0 });
    const a = runOutside(r, 0);
    const moved = { ...a, distance: "0.05" };
    expect(runOutsideChanged(a, moved, 0, RUN_OUTSIDE_EVERY_MS - 1)).toBe(false);
    expect(runOutsideChanged(a, moved, 0, RUN_OUTSIDE_EVERY_MS)).toBe(true);
    expect(runOutsideChanged(a, a, 0, 59_000)).toBe(false);
    expect(runOutsideChanged(a, a, 0, 60_000)).toBe(true);
    const paused = runOutside(pauseRun(r, 1000), 1000);
    expect(runOutsideChanged(paused, paused, 0, 10 * 60_000)).toBe(false);
  });

  it("posts no more than 3 times a minute on a steady run", () => {
    // 10 minutes at 3 m/s, a fix every 2 s and the run screen's 1 s tick: what the review simulated.
    let r = startRun({ id: "r", kind: "run", unit: "km", now: 0 });
    let shown = null;
    let postedAt = 0;
    const posts = [];
    for (let now = 1000; now <= 600_000; now += 1000) {
      if (now % 2000 === 0) r = addFix(r, { lat: 51.5 + (3 * (now / 1000)) / 111_320, lng: -0.1, t: now, accuracy: 5 });
      r = tick(r, now);
      const o = runOutside(r, now);
      if (runOutsideChanged(shown, o, postedAt, now)) {
        shown = o;
        postedAt = now;
        posts.push(now);
      }
    }
    expect(r.status).toBe("recording");
    for (let m = 0; m < 10; m++) expect(posts.filter((t) => t > m * 60_000 && t <= (m + 1) * 60_000).length).toBeLessThanOrEqual(3);
    expect(posts.length).toBeLessThanOrEqual(31);
    expect(posts.length).toBeGreaterThanOrEqual(25);
  });
});

describe("clock", () => {
  it("reads minutes, or hours past an hour", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(245)).toBe("4:05");
    expect(clock(3729)).toBe("1:02:09");
    expect(clock(-5)).toBe("0:00");
  });
});

describe("asking to show the rest timer and runs outside the app", () => {
  // What expo-notifications reports in each state.
  const ANDROID_FIRST = { status: "denied", granted: false, canAskAgain: true }; // Android 13+, never asked
  const ANDROID_REFUSED_ONCE = { status: "denied", granted: false, canAskAgain: true };
  const ANDROID_REFUSED_FOR_GOOD = { status: "denied", granted: false, canAskAgain: false };
  const IOS_UNDETERMINED = { status: "undetermined", granted: false, canAskAgain: true };
  const IOS_REFUSED = { status: "denied", granted: false, canAskAgain: false };
  const GRANTED = { status: "granted", granted: true, canAskAgain: true };
  const ask = (platform, need, permission, askedBefore = false) => asksForOutsideAlerts({ platform, need, permission, askedBefore });

  for (const need of ["rest", "run"]) {
    it(`Android, never asked: asks at the first ${need} (reported as denied, not undetermined)`, () => {
      expect(ask("android", need, ANDROID_FIRST)).toBe(true);
    });
    it(`Android, refused once by 4Core's prompt: never asks again at a ${need}`, () => {
      expect(ask("android", need, ANDROID_REFUSED_ONCE, true)).toBe(false);
    });
    it(`Android, refused for good: never asks at a ${need}`, () => {
      expect(ask("android", need, ANDROID_REFUSED_FOR_GOOD)).toBe(false);
      expect(ask("android", need, ANDROID_REFUSED_FOR_GOOD, true)).toBe(false);
    });
    it(`granted: nothing to ask at a ${need}`, () => {
      expect(ask("android", need, GRANTED)).toBe(false);
      expect(ask("ios", need, GRANTED)).toBe(false);
    });
    it(`not read yet, or not a phone: never asks at a ${need}`, () => {
      expect(ask("android", need, null)).toBe(false);
      expect(ask("web", need, IOS_UNDETERMINED)).toBe(false);
    });
  }

  it("iPhone, undetermined: asks at the first rest, for the Rest over alert", () => {
    expect(ask("ios", "rest", IOS_UNDETERMINED)).toBe(true);
    expect(ask("ios", "rest", IOS_UNDETERMINED, true)).toBe(false);
    expect(ask("ios", "rest", IOS_REFUSED)).toBe(false);
  });

  it("iPhone: a run never asks, as its Live Activity needs no notification permission", () => {
    expect(ask("ios", "run", IOS_UNDETERMINED)).toBe(false);
  });

  it("one ask covers both: a member asked at a rest is not asked again at their first run", () => {
    expect(ask("android", "run", ANDROID_FIRST, true)).toBe(false);
  });

  it("Profile > Notifications says how to turn them on while the phone has them off", () => {
    expect(notificationsOffNote(ANDROID_FIRST)).toBe("ask");
    expect(notificationsOffNote(IOS_UNDETERMINED)).toBe("ask");
    expect(notificationsOffNote(ANDROID_REFUSED_FOR_GOOD)).toBe("settings");
    expect(notificationsOffNote(IOS_REFUSED)).toBe("settings");
    expect(notificationsOffNote(GRANTED)).toBeNull();
    expect(notificationsOffNote(null)).toBeNull();
  });

  it("says what is missing on each phone: on iPhone a run still shows, so only the rest alert is named", () => {
    expect(notificationsOffLine("android")).toBe("Notifications are off for 4Core, so none of these arrive, and the rest timer and your runs don’t show outside the app.");
    expect(notificationsOffLine("ios")).toBe("Notifications are off for 4Core, so none of these arrive, and you won’t hear when rest is up.");
  });

  it("Profile's row says notifications are off on this phone rather than counting switches that cannot deliver", () => {
    expect(notificationsRowValue(6, ANDROID_FIRST)).toBe("Off on this phone");
    expect(notificationsRowValue(6, ANDROID_REFUSED_FOR_GOOD)).toBe("Off on this phone");
    expect(notificationsRowValue(6, IOS_REFUSED)).toBe("Off on this phone");
    expect(notificationsRowValue(6, GRANTED)).toBe("6 on");
    // Not read yet: the count, as before.
    expect(notificationsRowValue(0, null)).toBe("0 on");
  });
});

describe("Rest over", () => {
  it("is one alert on iPhone: every rest schedules the same identifier, so a new one replaces the last", () => {
    const a = restAlertPlan({ platform: "ios", endsAt: 151_000, now: 1000 });
    const b = restAlertPlan({ platform: "ios", endsAt: 166_000, now: 2000 });
    expect(a).toEqual({ identifier: REST_ALERT_ID, date: 151_000, channelId: null });
    expect(b.identifier).toBe(a.identifier);
  });

  it("has one identifier per rest on Android, so the rest service can take away its own rest's alert and never the next", () => {
    const a = restAlertPlan({ platform: "android", endsAt: 151_000, now: 1000 });
    const b = restAlertPlan({ platform: "android", endsAt: 166_000, now: 2000 });
    expect(a).toEqual({ identifier: "rest-end-151000", date: 151_000, channelId: REST_ALERT_CHANNEL });
    expect(b.identifier).toBe("rest-end-166000");
  });

  it("goes on its own Android channel; iPhone has none", () => {
    expect(restAlertPlan({ platform: "android", endsAt: 91_000, now: 0 }).channelId).toBe("rest-over");
    expect(restAlertPlan({ platform: "ios", endsAt: 91_000, now: 0 }).channelId).toBeNull();
  });

  it("is nothing with under a second left, or on the web", () => {
    expect(restAlertPlan({ platform: "android", endsAt: 1500, now: 1000 })).toBeNull();
    expect(restAlertPlan({ platform: "ios", endsAt: 1000, now: 2000 })).toBeNull();
    expect(restAlertPlan({ platform: "web", endsAt: 91_000, now: 0 })).toBeNull();
  });

  it("is the app's to tell only while the app is active: away, the alert is left to arrive and shows", () => {
    expect(restEndsInApp("active")).toBe(true);
    // Android reports an app on the home screen or behind the lock screen as background; the alert must still come.
    expect(restEndsInApp("background")).toBe(false);
    // iPhone with Control Centre or the app switcher over the app: no buzz from the logger, so the banner shows.
    expect(restEndsInApp("inactive")).toBe(false);
    expect(restEndsInApp("unknown")).toBe(false);
  });
});
