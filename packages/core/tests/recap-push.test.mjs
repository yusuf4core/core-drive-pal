import { describe, expect, it } from "bun:test";
import { accountColumns, accountHasSwitch, DEFAULT_NOTIFICATIONS, NEWER_NOTIFICATION_COLUMNS, NOTIFICATION_TYPES, notificationSettingsToSave, prefsFromAccount, prefsToNotificationSettings, defaultPrefs } from "../src/preferences.ts";
import { decidePush, isPushPath, primerKey, pushLink, pushMaxAgeHours, pushSwitch, QUEUE_KINDS, SOCIAL_TYPES, switchOn, chooseSwitch } from "../src/push.ts";
import { pushText } from "../src/push-text.ts";
import { isRecapPush, RECAP_PUSH_DAYS, RECAP_PUSH_HOUR, recapPushDays, recapPushesDue, recapPushWorthIt, savedWeekSetting } from "../src/recap-push.ts";
import { recapWeek, weeklyRecap } from "../src/recap.ts";
import { monthRange, wrappedStats, wrappedStory } from "../src/wrapped.ts";
import { importedEntry } from "../src/activity-sources.ts";
import { addDays, weekdayOfDate } from "../src/goal-phases.ts";
import { LANGUAGES, translate } from "../src/i18n.ts";

const set = (weightKg, reps) => ({ weightKg, reps, done: true, setType: "working", rpe: 7 });
const lift = (date) => ({ id: `w-${date}`, date, week: 1, programmeId: "p", dayId: "d", title: "Upper A", durationMin: 45, volumeKg: 0, prs: [], exercises: [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(60, 8)] }] });
const xp = (event_on, type = "meal_logged") => ({ event_on, xp: 10, type });
const cores = (day, pct) => ({ day, energy_pct: pct, performance_pct: pct, hydration_pct: pct, recovery_pct: pct });
const strava = (date, importedFrom = "Strava") => ({
  ...importedEntry({ source: "Strava", externalId: `s-${date}`, kind: "run", startedAt: Date.parse(`${date}T07:00:00Z`), durationSec: 1800, distanceKm: 6, avgHr: 0, maxHr: 0, calories: 300, steps: 0, elevationGainM: null, title: null }, { id: `strava-${date}`, date, week: 1 }),
  importedFrom,
});
const ADULT = { firstName: "Jake", age: 30 };

// UK wall-clock times. January is GMT, June is BST (UTC+1).
const uk = (date, hm, offset = "+00:00") => Date.parse(`${date}T${hm}:00${offset}`);

describe("when a recap push may be queued", () => {
  it("goes on Monday from 09:00 UK time, for the week named by that Monday", () => {
    expect(weekdayOfDate("2027-01-04")).toBe(1);
    expect(recapPushesDue(uk("2027-01-04", "08:59"))).toEqual([]);
    expect(recapPushesDue(uk("2027-01-04", "09:00"))).toEqual([{ type: "week", period: "2027-01-04" }]);
    expect(recapPushesDue(uk("2027-01-04", "23:59"))).toEqual([{ type: "week", period: "2027-01-04" }]);
  });

  it("catches up on the next day, all day, in case the hourly job missed Monday", () => {
    expect(RECAP_PUSH_DAYS).toBe(2);
    expect(recapPushesDue(uk("2027-01-05", "00:10"))).toEqual([{ type: "week", period: "2027-01-04" }]);
    expect(recapPushesDue(uk("2027-01-05", "23:10"))).toEqual([{ type: "week", period: "2027-01-04" }]);
    expect(recapPushesDue(uk("2027-01-06", "10:00"))).toEqual([]);
    expect(recapPushesDue(uk("2027-01-03", "10:00"))).toEqual([]);
  });

  it("goes on the 1st for last month (Wrapped), with the 2nd to catch up", () => {
    expect(recapPushesDue(uk("2027-01-01", "08:00"))).toEqual([]);
    expect(recapPushesDue(uk("2027-01-01", "09:00"))).toEqual([{ type: "month", period: "2026-12" }]);
    expect(recapPushesDue(uk("2027-01-02", "03:00"))).toEqual([{ type: "month", period: "2026-12" }]);
    expect(recapPushesDue(uk("2027-01-03", "12:00"))).toEqual([]);
  });

  it("queues both when the 1st is a Monday", () => {
    expect(recapPushesDue(uk("2027-02-01", "10:00"))).toEqual([{ type: "week", period: "2027-02-01" }, { type: "month", period: "2027-01" }]);
  });

  it("goes by the UK date and hour in summer time too", () => {
    expect(recapPushesDue(uk("2027-06-07", "08:30", "+01:00"))).toEqual([]);
    expect(recapPushesDue(uk("2027-06-07", "09:30", "+01:00"))).toEqual([{ type: "week", period: "2027-06-07" }]);
    // 23:30 UTC on Sunday is already Monday 00:30 in London: not yet 09:00.
    expect(recapPushesDue(Date.parse("2027-06-06T23:30:00Z"))).toEqual([]);
    expect(RECAP_PUSH_HOUR).toBe(9);
  });
});

describe("which days a recap push looks at", () => {
  it("reads the week setting the account holds, or nothing when it holds none", () => {
    expect(savedWeekSetting(null)).toBeNull();
    expect(savedWeekSetting({ weight: "kg" })).toBeNull();
    expect(savedWeekSetting({ weekStart: "tuesday" })).toBeNull();
    expect(savedWeekSetting({ weekStart: "sunday" })).toEqual({ weekStart: "sunday" });
    expect(savedWeekSetting({ weekStart: "monday", weekStartSince: "2026-12-20" })).toEqual({ weekStart: "monday", weekStartSince: "2026-12-20" });
    expect(savedWeekSetting({ weekStart: "monday", weekStartSince: "soon" })).toEqual({ weekStart: "monday" });
  });

  it("is the week the recap screen shows on Monday, for either start", () => {
    const push = { type: "week", period: "2027-01-04" };
    expect(recapPushDays(push, { weekStart: "monday" })).toEqual({ from: "2026-12-28", to: "2027-01-03" });
    expect(recapPushDays(push, { weekStart: "sunday" })).toEqual({ from: "2026-12-27", to: "2027-01-02" });
    for (const setting of [{ weekStart: "monday" }, { weekStart: "sunday" }, { weekStart: "monday", weekStartSince: "2027-01-03" }, { weekStart: "sunday", weekStartSince: "2026-12-30" }]) {
      // Monday, and the catch-up Tuesday or a tap a day later: the screen still shows the same week.
      expect(recapPushDays(push, setting)).toEqual(recapWeek("2027-01-04", setting));
      expect(recapPushDays(push, setting)).toEqual(recapWeek("2027-01-05", setting));
      expect(recapPushDays(push, setting)).toEqual(recapWeek("2027-01-06", setting));
    }
  });

  it("with no saved setting, looks only at the days both starts show", () => {
    const push = { type: "week", period: "2027-01-04" };
    const days = recapPushDays(push, null);
    expect(days).toEqual({ from: "2026-12-28", to: "2027-01-02" });
    for (const weekStart of ["monday", "sunday"]) {
      const shown = recapWeek("2027-01-04", { weekStart });
      expect(days.from >= shown.from && days.to <= shown.to).toBe(true);
    }
  });

  it("is last month for Wrapped", () => {
    expect(recapPushDays({ type: "month", period: "2026-12" }, null)).toEqual(monthRange("2026-12"));
    expect(recapPushDays({ type: "month", period: "2027-02" }, { weekStart: "sunday" })).toEqual({ from: "2027-02-01", to: "2027-02-28" });
  });
});

describe("who gets a recap push", () => {
  const WEEK = { from: "2026-12-28", to: "2027-01-03" };
  const input = (over) => ({ ...WEEK, workouts: [], earlier: [], xp: [], cores: [], ...over });

  it("nobody with nothing in the period", () => {
    expect(recapPushWorthIt(input({}))).toBe(false);
    // Rows outside the period do not count.
    expect(recapPushWorthIt(input({ workouts: [lift("2027-01-04")], xp: [xp("2026-12-27")] }))).toBe(false);
  });

  it("a member with a finished workout, or anything that earned XP", () => {
    expect(recapPushWorthIt(input({ workouts: [lift("2026-12-30")] }))).toBe(true);
    expect(recapPushWorthIt(input({ xp: [xp("2027-01-03")] }))).toBe(true);
    expect(recapPushWorthIt(input({ xp: [xp("2026-12-29", "core_closed")] }))).toBe(true);
  });

  it("never because of Strava alone, in any case or spacing", () => {
    for (const from of ["Strava", "strava", " STRAVA "]) expect(recapPushWorthIt(input({ workouts: [strava("2026-12-30", from)] }))).toBe(false);
    // The Strava-only week still shows on the member's own screen: the push just does not send them there.
    expect(weeklyRecap({ ...input({ workouts: [strava("2026-12-30")] }), who: ADULT, streakDays: 0 }).level).not.toBe("empty");
    // Strava next to something of their own: the push is for the rest, the same as without the Strava run.
    expect(recapPushWorthIt(input({ workouts: [strava("2026-12-30"), lift("2026-12-31")] }))).toBe(true);
  });

  it("never from a saved ring alone, which Strava may have closed", () => {
    expect(recapPushWorthIt(input({ cores: [cores("2026-12-30", 100)] }))).toBe(false);
  });

  it("never sends anyone to an empty recap or Wrapped", () => {
    const cases = [
      input({ workouts: [lift("2026-12-30")] }),
      input({ xp: [xp("2027-01-03")] }),
      input({ workouts: [strava("2026-12-29"), lift("2027-01-02")], xp: [xp("2027-01-02")] }),
      input({ cores: [cores("2026-12-30", 100)], xp: [xp("2026-12-30", "core_closed")] }),
    ];
    for (const c of cases) {
      expect(recapPushWorthIt(c)).toBe(true);
      expect(weeklyRecap({ ...c, who: ADULT, streakDays: 0 }).level).not.toBe("empty");
    }
    const month = { workouts: [lift("2026-12-10")], earlier: [], xp: [], cores: [], foods: [] };
    expect(recapPushWorthIt({ ...month, ...monthRange("2026-12") })).toBe(true);
    expect(wrappedStory(wrappedStats({ ...month, month: "2026-12" }), ADULT).level).not.toBe("empty");
  });
});

describe("the recap push's switch", () => {
  it("is its own switch, off until the member turns it on", () => {
    expect(QUEUE_KINDS).toContain("recap");
    expect(pushSwitch({ kind: "recap" })).toBe("recaps");
    expect(DEFAULT_NOTIFICATIONS.recaps).toBe(false);
    expect(defaultPrefs("GB").notifications.recaps).toBe(false);
    expect(NOTIFICATION_TYPES.map((x) => x.id)).toContain("recaps");
  });

  it("is saved on the account in notification_settings.recaps, and read back", () => {
    const on = { ...DEFAULT_NOTIFICATIONS, recaps: true };
    expect(prefsToNotificationSettings(on).recaps).toBe(true);
    const d = defaultPrefs("GB");
    expect(prefsFromAccount(null, { recaps: true }, d).notifications.recaps).toBe(true);
    // An account from before the switch has no column value: it stays off.
    expect(prefsFromAccount(null, {}, d).notifications.recaps).toBe(false);
  });

  it("is not social, messaging or an offer: an under 18 has it once they turn it on, like an adult", () => {
    expect(SOCIAL_TYPES).not.toContain("recaps");
    const prefs = { ...DEFAULT_NOTIFICATIONS, recaps: true };
    expect(switchOn("recaps", prefs, true)).toBe(true);
    expect(switchOn("recaps", DEFAULT_NOTIFICATIONS, true)).toBe(false);
    // Turning it on leaves their social switches as they were.
    expect(chooseSwitch(DEFAULT_NOTIFICATIONS, "recaps", true, true)).toEqual({ recaps: true });
  });
});

describe("sending a recap push", () => {
  const NOON = new Date("2027-01-04T12:00:00Z");
  const item = (payload = { type: "week", period: "2027-01-04" }) => ({ id: "r", userId: "u", kind: "recap", payload, createdAt: NOON.toISOString() });
  const to = (over = {}) => ({ minor: false, prefs: { ...DEFAULT_NOTIFICATIONS, recaps: true }, timeZone: "Europe/London", sentToday: 0, blocked: new Set(), hasDevice: true, ...over });

  it("goes when the switch is on, adult or under 18", () => {
    expect(decidePush(item(), to(), NOON)).toEqual({ action: "send" });
    expect(decidePush(item(), to({ minor: true }), NOON)).toEqual({ action: "send" });
  });

  it("is dropped with the switch off", () => {
    expect(decidePush(item(), to({ prefs: DEFAULT_NOTIFICATIONS }), NOON)).toEqual({ action: "drop", reason: "switched-off" });
    expect(decidePush(item(), to({ minor: true, prefs: DEFAULT_NOTIFICATIONS }), NOON)).toEqual({ action: "drop", reason: "switched-off" });
  });

  it("waits for quiet hours to end and counts towards the daily cap of 10", () => {
    const quiet = to({ prefs: { ...DEFAULT_NOTIFICATIONS, recaps: true, quietStart: "11:00", quietEnd: "14:00" } });
    expect(decidePush(item(), quiet, NOON)).toEqual({ action: "hold", until: "2027-01-04T14:00:00.000Z" });
    expect(decidePush(item(), to({ sentToday: 10 }), NOON)).toEqual({ action: "drop", reason: "daily-cap" });
    expect(decidePush(item(), to({ sentToday: 9 }), NOON)).toEqual({ action: "send" });
    expect(pushMaxAgeHours(item())).toBe(24);
  });

  it("opens the weekly recap or Wrapped, which the app lets a push open", () => {
    expect(pushLink(item())).toBe("/recap");
    expect(pushLink(item({ type: "month", period: "2026-12" }))).toBe("/wrapped");
    expect(isPushPath("/recap")).toBe(true);
    expect(isPushPath("/wrapped")).toBe(true);
    expect(isPushPath("/recap?week=2027-01-04")).toBe(false);
    expect(isRecapPush({ type: "week", period: "2027-01-04" })).toBe(true);
    expect(isRecapPush({ type: "year", period: "2026" })).toBe(false);
  });
});

describe("the recap push's words", () => {
  // Anything a payload could carry: none of it may reach the words.
  const loaded = { type: "week", period: "2027-01-04", sessions: 5, cores: 12, weight: 82.5, kcal: 2400, steps: 10432, from: "u2", name: "Sam" };

  it("are fixed: the week and Wrapped", () => {
    expect(pushText("recap", { type: "week", period: "2027-01-04" }, {}, "en-GB")).toEqual({ title: "Your weekly recap is ready", body: "See how last week went." });
    expect(pushText("recap", { type: "month", period: "2026-12" }, {}, "en-GB")).toEqual({ title: "Your Wrapped is ready", body: "See how last month went." });
  });

  it("never carry a number, a name or anything from the period, in any language", () => {
    for (const { code } of LANGUAGES)
      for (const payload of [loaded, { ...loaded, type: "month", period: "2026-12" }, {}]) {
        const p = pushText("recap", payload, { from: "Sam", group: "Cambridge Lifters" }, code);
        for (const line of [p.title, p.body]) {
          expect(line).not.toMatch(/\d/);
          expect(line).not.toMatch(/Sam|Cambridge|Strava|kg|kcal|lb|step|weigh|calor/i);
          expect(line).not.toMatch(/push\.|\{\{|["'—]/);
        }
      }
  });

  it("take the date out of the period and still say nothing new", () => {
    for (let d = 0; d < 14; d++) {
      const week = pushText("recap", { type: "week", period: addDays("2027-01-04", d * 7) }, {}, "en-GB");
      expect(week).toEqual(pushText("recap", { type: "week", period: "2027-01-04" }, {}, "en-GB"));
    }
  });
});

describe("saving switches to an account that may not have the recaps column yet", () => {
  const ORIGINAL = ["challenges", "friend_requests", "fuel", "league_results", "likes_comments", "offers", "quiet_hours_enabled", "quiet_hours_end", "quiet_hours_start", "session_reminders", "social_chosen", "squad_messages", "streak_at_risk"];
  const oldRow = Object.fromEntries([...ORIGINAL, "id", "user_id", "created_at"].map((c) => [c, null]));
  const newRow = { ...oldRow, recaps: false };

  it("never sends a newer column the account has not shown, and always sends every other switch", () => {
    const n = { ...DEFAULT_NOTIFICATIONS, recaps: true, newsOffers: false, quietHours: false };
    for (const columns of [null, [], accountColumns(oldRow)]) {
      const out = notificationSettingsToSave(n, columns);
      expect("recaps" in out).toBe(false);
      expect(Object.keys(out).sort()).toEqual(ORIGINAL);
      expect(out.offers).toBe(false);
      expect(out.quiet_hours_enabled).toBe(false);
    }
    expect(notificationSettingsToSave(n, accountColumns(newRow))).toEqual(prefsToNotificationSettings(n));
  });

  it("sends, unseen, only columns the oldest server has", () => {
    // A new switch column must be listed in NEWER_NOTIFICATION_COLUMNS, or this fails.
    expect(Object.keys(notificationSettingsToSave(DEFAULT_NOTIFICATIONS, null)).sort()).toEqual(ORIGINAL);
    expect(Object.values(NEWER_NOTIFICATION_COLUMNS)).toEqual(["recaps"]);
  });

  it("shows the switch only once the account has its column; the original switches always", () => {
    expect(accountHasSwitch("recaps", null)).toBe(false);
    expect(accountHasSwitch("recaps", accountColumns(oldRow))).toBe(false);
    expect(accountHasSwitch("recaps", accountColumns(newRow))).toBe(true);
    for (const { id } of NOTIFICATION_TYPES) if (id !== "recaps") expect(accountHasSwitch(id, null)).toBe(true);
  });

  it("sits with the personal switches, after Streak at risk, before the social ones", () => {
    const ids = NOTIFICATION_TYPES.map((x) => x.id);
    expect(ids.indexOf("recaps")).toBe(ids.indexOf("streakAtRisk") + 1);
    for (const s of SOCIAL_TYPES) expect(ids.indexOf(s)).toBeGreaterThan(ids.indexOf("recaps"));
  });
});

describe("the permission primer's line", () => {
  it("speaks of friends only where that is true", () => {
    expect(primerKey("friends")).toBe("notifications:primer.body");
    for (const s of SOCIAL_TYPES) expect(primerKey("settings", s)).toBe("notifications:primer.body");
    for (const s of ["recaps", "workoutReminders", "water", "streakAtRisk", "leagueResults"]) expect(primerKey("settings", s)).toBe("notifications:primer.bodySettings");
    expect(translate("en-GB", "notifications:primer.body")).toBe("So we can tell you when friends message you or challenge you.");
    expect(translate("en-GB", "notifications:primer.bodySettings")).toBe("So 4Core can send the notifications you turn on. You can change them any time.");
  });
});
