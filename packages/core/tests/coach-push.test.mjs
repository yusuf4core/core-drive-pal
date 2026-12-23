import { describe, expect, it } from "bun:test";
import {
  accountHasCoachPushes, COACH_SWITCHES_OFF, coachClock, coachPushDue, coachPushLink, coachPushSwitch, coachSwitchPatch, dayPart,
  DEFAULT_SESSION_TIME, readCoachSwitches, reminderTime, SESSION_TIME_CHOICES, SLOT_TIMES, streakAtRisk,
  COACH_ACTIVE_FROM, COACH_ACTIVE_UNTIL, coachPermissionNote, reminderInQuiet, streakInQuiet, usualReminder,
} from "../src/coach-push.ts";
import { notificationsOnCount } from "../src/notification-count.ts";
import { TRAINING_TIME_SLOTS } from "../src/onboarding.ts";
import { DEFAULT_NOTIFICATIONS } from "../src/preferences.ts";
import { countsTowardsCap, DAILY_PUSH_CAP, decidePush, isPushPath, pushLink, pushMaxAgeHours, pushSwitch } from "../src/push.ts";
import { coachPushText, queuedPushText } from "../src/push-text.ts";
import { PSEUDO_LANGUAGE } from "../src/i18n.ts";

const ALL_ON = { digest: true, session: true, streak: true, sessionTime: null };
/** A member on a training day at 08:00, every switch on, a 45-minute session not yet done, a 6-day streak kept yesterday. */
const facts = (over = {}) => ({
  minor: false,
  switches: ALL_ON,
  slot: "after-work",
  quietHours: true,
  quietStart: "22:00",
  quietEnd: "07:00",
  date: "2027-01-12",
  time: "08:00",
  hasPlan: true,
  session: { dayId: "bul-upper-a", minutes: 45 },
  sessionDone: false,
  live: false,
  streakDays: 6,
  securedOn: "2027-01-11",
  freezes: 0,
  // game-sync last ran yesterday, when the streak was kept.
  syncedOn: "2027-01-11",
  queued: [],
  ...over,
});

describe("the morning plan", () => {
  it("goes from 08:00 with today's session", () => {
    expect(coachPushDue(facts())).toEqual({ type: "digest", day: "2027-01-12", rest: false, dayId: "bul-upper-a", minutes: 45 });
    expect(coachPushDue(facts({ time: "07:59" }))).toBeNull();
    expect(coachPushDue(facts({ time: "10:59" }))?.type).toBe("digest");
    expect(coachPushDue(facts({ time: "11:00" }))).toBeNull();
  });

  it("says rest day when the plan has no session today", () => {
    expect(coachPushDue(facts({ session: null }))).toEqual({ type: "digest", day: "2027-01-12", rest: true });
  });

  it("needs a plan, and is not sent once today's session is done", () => {
    expect(coachPushDue(facts({ hasPlan: false, session: null }))).toBeNull();
    expect(coachPushDue(facts({ sessionDone: true }))).toBeNull();
  });

  it("goes once a day", () => {
    expect(coachPushDue(facts({ time: "08:15", queued: [{ type: "digest", time: "08:00" }] }))).toBeNull();
  });

  it("is left out when a workout reminder comes within two hours: only the reminder goes", () => {
    const early = { ...ALL_ON, sessionTime: "10:00" };
    expect(coachPushDue(facts({ switches: early, time: "08:00" }))).toBeNull();
    // Then at 10:00 the reminder goes, and nothing else that morning.
    expect(coachPushDue(facts({ switches: early, time: "10:00" }))?.type).toBe("session");
    expect(coachPushDue(facts({ switches: early, time: "10:15", queued: [{ type: "session", time: "10:00" }] }))).toBeNull();
    // A reminder more than two hours away leaves the plan alone.
    expect(coachPushDue(facts({ switches: { ...ALL_ON, sessionTime: "10:30" }, time: "08:15" }))?.type).toBe("digest");
    // With reminders off, the plan goes.
    expect(coachPushDue(facts({ switches: { ...early, session: false }, time: "08:00" }))?.type).toBe("digest");
  });

  it("leaves the length out for an under 18 when it is over 60 minutes", () => {
    expect(coachPushDue(facts({ minor: true, session: { dayId: "d", minutes: 75 } }))).toEqual({ type: "digest", day: "2027-01-12", rest: false, dayId: "d" });
    expect(coachPushDue(facts({ minor: true, session: { dayId: "d", minutes: 60 } }))).toMatchObject({ minutes: 60 });
    expect(coachPushDue(facts({ minor: false, session: { dayId: "d", minutes: 75 } }))).toMatchObject({ minutes: 75 });
  });
});

describe("workout reminders", () => {
  const at = (time, over = {}) => coachPushDue(facts({ time, ...over }));

  it("go at the usual time from onboarding, else 18:30, else the time the member picked", () => {
    expect(at("17:00")).toEqual({ type: "session", day: "2027-01-12", dayId: "bul-upper-a", minutes: 45 });
    expect(at("16:59", { switches: { ...ALL_ON, digest: false } })).toBeNull();
    expect(reminderTime({ sessionTime: null }, "morning")).toBe("07:30");
    expect(reminderTime({ sessionTime: null }, null)).toBe(DEFAULT_SESSION_TIME);
    expect(reminderTime({ sessionTime: "07:00" }, "evening")).toBe("07:00");
    expect(at("07:00", { switches: { ...ALL_ON, sessionTime: "07:00" } })?.type).toBe("session");
  });

  it("keep the slot times onboarding uses", () => {
    for (const s of TRAINING_TIME_SLOTS) expect(SLOT_TIMES[s.id]).toBe(s.time);
    expect(SESSION_TIME_CHOICES[0]).toBe("07:00");
    expect(SESSION_TIME_CHOICES.at(-1)).toBe("21:00");
  });

  it("may go up to two hours late, never after", () => {
    expect(at("18:59")?.type).toBe("session");
    expect(at("19:00")?.type).not.toBe("session");
  });

  it("never on a rest day, after the session is done, or during a live workout or GPS session", () => {
    expect(at("17:00", { session: null })).toBeNull();
    expect(at("17:00", { sessionDone: true })).toBeNull();
    expect(at("17:00", { live: true })).toBeNull();
  });

  it("never with the switch off", () => {
    expect(at("17:00", { switches: { ...ALL_ON, session: false } })).toBeNull();
  });

  it("never past midnight, even for a late time", () => {
    expect(at("23:30", { switches: { ...ALL_ON, sessionTime: "23:00" }, quietHours: false })?.type).toBe("session");
    expect(at("00:30", { switches: { ...ALL_ON, sessionTime: "23:00" }, quietHours: false })).toBeNull();
  });

  it("go once a day", () => {
    expect(at("17:30", { queued: [{ type: "session", time: "17:00" }] })).toBeNull();
  });
});

describe("streak at risk", () => {
  const evening = (over = {}) => coachPushDue(facts({ time: "19:00", sessionDone: true, ...over }));

  it("goes in the evening when the streak has not been kept today", () => {
    expect(evening()).toEqual({ type: "streak", day: "2027-01-12", streak: 6 });
    expect(evening({ time: "18:59" })).toBeNull();
    expect(evening({ time: "21:29" })?.type).toBe("streak");
    expect(evening({ time: "21:30" })).toBeNull();
  });

  it("never on day one, or for a streak of 1", () => {
    expect(evening({ streakDays: 0, securedOn: null })).toBeNull();
    expect(evening({ streakDays: 1 })).toBeNull();
    expect(evening({ streakDays: 2 })?.type).toBe("streak");
  });

  it("never when today is already kept, or the streak has already ended", () => {
    expect(evening({ securedOn: "2027-01-12" })).toBeNull();
    expect(evening({ securedOn: "2027-01-10" })).toBeNull();
    // A freeze still covers yesterday: the streak is going, and today keeps it.
    expect(evening({ securedOn: "2027-01-10", freezes: 1 })?.type).toBe("streak");
    expect(streakAtRisk({ securedOn: "2027-01-11", freezes: 0, date: "2027-01-12", syncedOn: "2027-01-11" })).toBe(true);
    expect(streakAtRisk({ securedOn: null, freezes: 3, date: "2027-01-12", syncedOn: "2027-01-11" })).toBe(false);
    // Kept on a later day than this one (just back from a journey): nothing at risk.
    expect(evening({ securedOn: "2027-01-13" })).toBeNull();
  });

  it("never during a live session, or with the switch off", () => {
    expect(evening({ live: true })).toBeNull();
    expect(evening({ switches: { ...ALL_ON, streak: false } })).toBeNull();
  });

  it("gives way to a workout reminder in the evening: one coach push per part of the day", () => {
    // Session at 18:30 not done: the reminder goes at 18:30, so at 19:00 streak at risk waits for nothing more.
    expect(coachPushDue(facts({ slot: "evening", time: "19:00" }))?.type).toBe("session");
    expect(coachPushDue(facts({ slot: "evening", time: "19:15", queued: [{ type: "session", time: "19:00" }] }))).toBeNull();
  });
});

describe("never nagging", () => {
  it("one per part of the day and two a day at most", () => {
    expect(dayPart("04:59")).toBe("night");
    expect(dayPart("05:00")).toBe("morning");
    expect(dayPart("12:00")).toBe("afternoon");
    expect(dayPart("17:00")).toBe("evening");
    // The plan in the morning, the reminder at 17:00: two. Streak at risk that evening: no more.
    const two = [{ type: "digest", time: "08:00" }, { type: "session", time: "17:00" }];
    expect(coachPushDue(facts({ time: "19:00", queued: two }))).toBeNull();
    // An afternoon reminder after a morning plan is fine; a second morning one is not.
    expect(coachPushDue(facts({ switches: { ...ALL_ON, sessionTime: "13:00" }, time: "13:00", queued: [{ type: "digest", time: "08:00" }] }))?.type).toBe("session");
    expect(coachPushDue(facts({ switches: { ...ALL_ON, sessionTime: "09:00" }, time: "11:00", queued: [{ type: "digest", time: "08:00" }] }))).toBeNull();
  });

  it("nothing at night or in quiet hours, across midnight too", () => {
    expect(coachPushDue(facts({ time: "02:00", quietHours: false, switches: { ...ALL_ON, sessionTime: "02:00" } }))).toBeNull();
    // Quiet from 20:00 to 09:00: no plan at 08:00, no streak push at 19:30... until quiet hours end at 09:00.
    const quiet = { quietStart: "20:00", quietEnd: "09:00" };
    expect(coachPushDue(facts({ ...quiet, time: "08:00" }))).toBeNull();
    expect(coachPushDue(facts({ ...quiet, time: "09:00" }))?.type).toBe("digest");
    expect(coachPushDue(facts({ ...quiet, time: "20:30", sessionDone: true }))).toBeNull();
    // Quiet hours off: the evening push goes at its time.
    expect(coachPushDue(facts({ quietHours: false, time: "21:00", sessionDone: true }))?.type).toBe("streak");
  });

  it("all off by default, and missing switches read as off", () => {
    expect(coachPushDue(facts({ switches: COACH_SWITCHES_OFF }))).toBeNull();
    expect(coachPushDue(facts({ switches: COACH_SWITCHES_OFF, time: "17:00" }))).toBeNull();
    expect(coachPushDue(facts({ switches: COACH_SWITCHES_OFF, time: "19:00", sessionDone: true }))).toBeNull();
    expect(readCoachSwitches(null)).toEqual(COACH_SWITCHES_OFF);
    expect(readCoachSwitches({ coach_digest: true, coach_session: false, coach_streak: true, coach_session_time: "17:00:00" })).toEqual({ digest: true, session: false, streak: true, sessionTime: "17:00" });
    expect(readCoachSwitches({ coach_session: "yes", coach_session_time: "25:00" })).toEqual(COACH_SWITCHES_OFF);
  });

  it("saves only the coach columns, so other switches are never touched", () => {
    expect(coachSwitchPatch({ session: true })).toEqual({ coach_session: true });
    expect(coachSwitchPatch({ sessionTime: "07:00" })).toEqual({ coach_session_time: "07:00" });
    expect(coachSwitchPatch({ sessionTime: null })).toEqual({ coach_session_time: null });
    expect(accountHasCoachPushes({ coach_session: false })).toBe(true);
    expect(accountHasCoachPushes({ session_reminders: true })).toBe(false);
    expect(accountHasCoachPushes(null)).toBe(false);
  });
});

describe("the member's own time zone and the clocks changing", () => {
  it("reads the time where the member is", () => {
    // 08:00 UTC in January: 08:00 in London, 19:00 in Sydney, 03:00 in New York.
    const at = Date.parse("2027-01-12T08:00:00Z");
    expect(coachClock(at, "Europe/London")).toEqual({ date: "2027-01-12", time: "08:00" });
    expect(coachClock(at, "Australia/Sydney")).toEqual({ date: "2027-01-12", time: "19:00" });
    expect(coachClock(at, "America/New_York")).toEqual({ date: "2027-01-12", time: "03:00" });
    expect(coachClock(at, "Not/A_Zone")).toEqual({ date: "2027-01-12", time: "08:00" });
  });

  it("keeps 08:00 local when the clocks go forward and back", () => {
    // 28 March 2027: BST starts. 08:00 local is 07:00 UTC.
    expect(coachClock(Date.parse("2027-03-28T07:00:00Z"), "Europe/London").time).toBe("08:00");
    expect(coachClock(Date.parse("2027-03-27T08:00:00Z"), "Europe/London").time).toBe("08:00");
    // 31 October 2027: back to GMT. 08:00 local is 08:00 UTC again.
    expect(coachClock(Date.parse("2027-10-31T08:00:00Z"), "Europe/London").time).toBe("08:00");
    const clock = coachClock(Date.parse("2027-03-28T07:00:00Z"), "Europe/London");
    expect(coachPushDue(facts({ ...clock }))?.type).toBe("digest");
  });
});

describe("at send time (push.ts)", () => {
  const NOON = new Date("2027-01-12T12:00:00Z");
  const item = (payload, createdAt = NOON.toISOString()) => ({ id: crypto.randomUUID(), userId: "u", kind: "coach", payload, createdAt });
  const to = (over = {}) => ({ minor: false, prefs: { ...DEFAULT_NOTIFICATIONS }, timeZone: "Europe/London", sentToday: 0, blocked: new Set(), hasDevice: true, coach: ALL_ON, ...over });
  const digest = { type: "digest", day: "2027-01-12", rest: true };

  it("sends with the switch on, and drops it when the member turned it off after it was queued", () => {
    expect(decidePush(item(digest), to(), NOON)).toEqual({ action: "send" });
    expect(decidePush(item(digest), to({ coach: { ...ALL_ON, digest: false } }), NOON)).toEqual({ action: "drop", reason: "switched-off" });
    expect(decidePush(item({ type: "streak", day: "2027-01-12", streak: 4 }), to({ coach: { ...ALL_ON, streak: false } }), NOON)).toEqual({ action: "drop", reason: "switched-off" });
    expect(decidePush(item(digest), to({ coach: undefined }), NOON)).toEqual({ action: "drop", reason: "switched-off" });
    expect(decidePush(item({ type: "other", day: "2027-01-12" }), to(), NOON)).toEqual({ action: "drop", reason: "switched-off" });
  });

  it("is not a social push: an under 18 with it on gets it, without turning on any social switch", () => {
    expect(decidePush(item(digest), to({ minor: true, prefs: { ...DEFAULT_NOTIFICATIONS, socialChosen: false } }), NOON)).toEqual({ action: "send" });
    expect(pushSwitch({ kind: "coach" })).toBeNull();
  });

  it("counts towards the daily cap of 10 and keeps to quiet hours", () => {
    expect(countsTowardsCap({ kind: "coach" })).toBe(true);
    expect(decidePush(item(digest), to({ sentToday: DAILY_PUSH_CAP }), NOON)).toEqual({ action: "drop", reason: "daily-cap" });
    // Queued just before the member moved quiet hours: held 8 hours is past its 2 hours, so dropped, never sent late.
    const late = new Date("2027-01-12T23:00:00Z");
    expect(pushMaxAgeHours({ kind: "coach", payload: digest })).toBe(2);
    expect(decidePush(item(digest, late.toISOString()), to(), late)).toEqual({ action: "drop", reason: "stale" });
  });

  it("opens Today, the session or + Log", () => {
    expect(pushLink({ kind: "coach", payload: digest })).toBe("/");
    expect(pushLink({ kind: "coach", payload: { type: "session", day: "d", dayId: "bul-upper-a" } })).toBe("/session/bul-upper-a");
    expect(pushLink({ kind: "coach", payload: { type: "session", day: "d", dayId: "../x?y" } })).toBe("/");
    expect(pushLink({ kind: "coach", payload: { type: "streak", day: "d", streak: 3 } })).toBe("/log");
    for (const path of ["/", "/session/bul-upper-a", "/session/own-3", "/log"]) expect(isPushPath(path)).toBe(true);
    expect(isPushPath("/session/../x")).toBe(false);
    expect(coachPushLink({})).toBe("/");
    expect(coachPushSwitch({ type: "session" })).toBeNull();
  });
});

describe("the words", () => {
  it("are short, plain and say the one thing", () => {
    expect(coachPushText({ type: "digest", rest: false, minutes: 45 }, "en-GB")).toEqual({ title: "Today’s plan", body: "A 45-minute session is on the plan." });
    expect(coachPushText({ type: "digest", rest: false }, "en-GB")).toEqual({ title: "Today’s plan", body: "A session is on the plan." });
    expect(coachPushText({ type: "digest", rest: true }, "en-GB")).toEqual({ title: "Today’s plan", body: "A rest day. Rest is part of the plan." });
    expect(coachPushText({ type: "session", dayId: "d", minutes: 30 }, "en-GB")).toEqual({ title: "Time to train", body: "Your 30-minute session is ready." });
    expect(coachPushText({ type: "session", dayId: "d" }, "en-GB")).toEqual({ title: "Time to train", body: "Today’s session is ready." });
    expect(coachPushText({ type: "streak", streak: 6 }, "en-GB")).toEqual({ title: "Keep your streak going", body: "Log a meal, a snack or a workout to keep your 6-day streak." });
    expect(queuedPushText("coach", { type: "streak", streak: 6 }, {}, "en-GB").title).toBe("Keep your streak going");
    expect(queuedPushText("comment", {}, { from: "Sam" }, "en-GB").body).toBe("Sam commented on your post.");
  });

  const every = [
    { type: "digest", rest: false, minutes: 45 }, { type: "digest", rest: false }, { type: "digest", rest: true },
    { type: "session", minutes: 30 }, { type: "session" }, { type: "streak", streak: 12 },
  ];

  it("no em dashes, no emoji, typographic quotes, nothing left untranslated", () => {
    for (const lang of ["en-GB", PSEUDO_LANGUAGE]) {
      for (const p of every) {
        const { title, body } = coachPushText(p, lang);
        for (const text of [title, body]) {
          expect(text).not.toMatch(/—|\p{Extended_Pictographic}|['"]|\{\{|coach\./u);
          expect(text.length).toBeGreaterThan(3);
        }
      }
    }
  });

  it("never guilt, never anything private or about the body, and nothing an under 18 should not see", () => {
    // An under 18 can get every one of these. None mentions weight, calories, the body, cutting or max lifts, names,
    // food or health figures, and none blames.
    const banned = /weight|kg|lb|calor|kcal|body|cut|max|1rm|bmi|fat|lose|losing|die|dying|fail|letting|lazy|miss(ed)? out|don’t break|protein|macro/i;
    for (const p of every) {
      const { title, body } = coachPushText(p, "en-GB");
      expect(`${title} ${body}`).not.toMatch(banned);
    }
    // A session over 60 minutes never reaches an under 18's words: the rule leaves the length out.
    const teen = coachPushDue(facts({ minor: true, session: { dayId: "d", minutes: 90 }, time: "17:00" }));
    expect(coachPushText(teen, "en-GB").body).toBe("Today’s session is ready.");
    const teenPlan = coachPushDue(facts({ minor: true, session: { dayId: "d", minutes: 90 } }));
    expect(coachPushText(teenPlan, "en-GB").body).not.toMatch(/\d/);
  });

  it("falls back to English (UK) for a language without the words", () => {
    expect(coachPushText({ type: "digest", rest: true }, "fr-FR").title).toBe("Today’s plan");
  });
});

describe("freezes, the cap and the active hours", () => {
  const evening = (over = {}) => coachPushDue(facts({ time: "19:05", sessionDone: true, ...over }));

  it("a freeze already used by a sync today still leaves the streak at risk", () => {
    // Kept 2 days ago; game-sync used the freeze for yesterday this morning, so none are left.
    expect(evening({ securedOn: "2027-01-10", freezes: 0, syncedOn: "2027-01-12" })?.type).toBe("streak");
    // Without a sync today, a gap with no freezes means the streak has ended.
    expect(evening({ securedOn: "2027-01-10", freezes: 0, syncedOn: "2027-01-11" })).toBeNull();
    // A sync today never brings back a streak of 1 or a day already kept.
    expect(evening({ streakDays: 1, securedOn: "2027-01-10", syncedOn: "2027-01-12" })).toBeNull();
    expect(evening({ securedOn: "2027-01-12", syncedOn: "2027-01-12" })).toBeNull();
    expect(streakAtRisk({ securedOn: "2027-01-05", freezes: 0, date: "2027-01-12", syncedOn: "2027-01-12" })).toBe(true);
  });

  it("a streak that has already ended stays ended, whatever else wrote the game row", () => {
    // A 6-day streak last kept 5 days ago, when game-sync last ran. The Monday league move updates the row today, but
    // it is not a sync, so syncedOn stays 5 days ago: no push.
    expect(evening({ streakDays: 6, securedOn: "2027-01-07", freezes: 0, syncedOn: "2027-01-07" })).toBeNull();
    expect(streakAtRisk({ securedOn: "2027-01-07", freezes: 0, date: "2027-01-12", syncedOn: "2027-01-07" })).toBe(false);
  });

  it("no streak push with no sync recorded (a row from before synced_at), until the next sync", () => {
    expect(evening({ syncedOn: null })).toBeNull();
    expect(streakAtRisk({ securedOn: "2027-01-11", freezes: 2, date: "2027-01-12", syncedOn: null })).toBe(false);
    expect(evening({ syncedOn: "2027-01-11" })?.type).toBe("streak");
  });

  it("2 a day holds on its own, with each part of the day free", () => {
    // A morning plan and an afternoon reminder: streak at risk in the evening would be a third, so none.
    const two = [{ type: "digest", time: "08:00" }, { type: "session", time: "13:00" }];
    expect(coachPushDue(facts({ time: "19:30", sessionDone: true, queued: two }))).toBeNull();
    expect(coachPushDue(facts({ time: "19:30", sessionDone: true, queued: two.slice(1) }))?.type).toBe("streak");
  });

  it("nothing is due outside 07:00 to 23:00, so the job may skip those members", () => {
    const quarter = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`);
    for (const time of quarter.filter((t) => t < COACH_ACTIVE_FROM || t >= COACH_ACTIVE_UNTIL)) {
      for (const sessionTime of [null, ...SESSION_TIME_CHOICES]) {
        for (const slot of [null, "morning", "after-work", "evening"]) {
          expect(coachPushDue(facts({ time, slot, quietHours: false, switches: { ...ALL_ON, sessionTime } }))).toBeNull();
        }
      }
    }
  });
});

describe("what the Notifications screen says", () => {
  const on = { digest: false, session: true, streak: false };
  it("says nothing can arrive while a switch is on and permission is off, and how to fix it", () => {
    expect(coachPermissionNote({ granted: false, canAskAgain: true }, on)).toBe("ask");
    expect(coachPermissionNote({ granted: false, canAskAgain: false }, on)).toBe("settings");
    expect(coachPermissionNote({ granted: true, canAskAgain: true }, on)).toBeNull();
    expect(coachPermissionNote(null, on)).toBeNull();
    expect(coachPermissionNote({ granted: false, canAskAgain: false }, { digest: false, session: false, streak: false })).toBeNull();
  });

  const quiet = (quietStart, quietEnd, quietHours = true) => ({ quietHours, quietStart, quietEnd });
  it("says when quiet hours mean a reminder never arrives, as the rule decides", () => {
    expect(reminderInQuiet("21:00", quiet("21:00", "07:00"))).toBe(true);
    expect(reminderInQuiet("21:00", quiet("22:00", "07:00"))).toBe(false);
    expect(reminderInQuiet("21:00", quiet("21:00", "07:00", false))).toBe(false);
    expect(reminderInQuiet("20:00", quiet("19:00", "07:00"))).toBe(true);
    // Quiet until 08:00: a 07:00 reminder still goes, late, at 08:00. Until 09:00, its 2 hours are gone.
    expect(reminderInQuiet("07:00", quiet("22:00", "08:00"))).toBe(false);
    expect(reminderInQuiet("07:00", quiet("22:00", "09:00"))).toBe(true);
    // Every choice against every quiet start: the line shows exactly when the rule never sends it.
    for (const sessionTime of SESSION_TIME_CHOICES) {
      for (const start of ["19:00", "20:00", "21:00", "22:00", "01:00"]) {
        for (const end of ["05:00", "07:00", "09:00", "10:00"]) {
          const q = quiet(start, end);
          const sends = Array.from({ length: 8 }, (_, i) => i * 15).some((m) => {
            const t = Number(sessionTime.slice(0, 2)) * 60 + m;
            const time = `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
            return coachPushDue(facts({ ...q, time, switches: { ...ALL_ON, digest: false, streak: false, sessionTime } }))?.type === "session";
          });
          expect(reminderInQuiet(sessionTime, q)).toBe(!sends);
        }
      }
    }
  });

  it("says when quiet hours cover all of streak at risk", () => {
    expect(streakInQuiet(quiet("19:00", "07:00"))).toBe(true);
    expect(streakInQuiet(quiet("20:00", "07:00"))).toBe(false);
    expect(streakInQuiet(quiet("22:00", "07:00"))).toBe(false);
    expect(streakInQuiet(quiet("19:00", "07:00", false))).toBe(false);
  });

  it("calls it the usual time only when the member gave one", () => {
    expect(usualReminder("after-work")).toEqual({ time: "17:00", fromAnswer: true });
    expect(usualReminder(null)).toEqual({ time: "18:30", fromAnswer: false });
    expect(usualReminder("someday")).toEqual({ time: "18:30", fromAnswer: false });
  });

  it("counts on Profile what the screen shows", () => {
    // Before the coach columns: the 8 default switches on (news and offers off).
    expect(notificationsOnCount(DEFAULT_NOTIFICATIONS, false, null)).toBe(8);
    // With them: the two replaced rows go, and the coach switches count.
    expect(notificationsOnCount(DEFAULT_NOTIFICATIONS, false, { digest: false, session: false, streak: false })).toBe(6);
    expect(notificationsOnCount(DEFAULT_NOTIFICATIONS, false, { digest: true, session: true, streak: false })).toBe(8);
    // An under 18: no social switches until chosen, never news and offers, even if on: water, league results, the plan.
    expect(notificationsOnCount({ ...DEFAULT_NOTIFICATIONS, newsOffers: true }, true, { digest: true, session: false, streak: false })).toBe(3);
    // Quiet hours are not a notification.
    expect(notificationsOnCount({ ...DEFAULT_NOTIFICATIONS, quietHours: false }, false, null)).toBe(8);
  });

  it("opens + Log, never the food search", () => {
    expect(isPushPath("/log/food")).toBe(false);
    expect(isPushPath("/log")).toBe(true);
  });

  it("keeps the plan and reminder words short enough for one line on most phones", () => {
    for (const p of [{ type: "session", minutes: 120 }, { type: "session" }, { type: "digest", rest: false, minutes: 120 }, { type: "digest", rest: true }]) {
      expect(coachPushText(p, "en-GB").body.length).toBeLessThanOrEqual(40);
    }
  });
});
