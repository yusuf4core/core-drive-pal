// Coach pushes: the coach speaking to the member once or twice a day, with no sender. Three of them, each off until the
// member turns it on in Notifications:
//
// - Morning plan (digest): from 08:00, what the coach wants today in one line: the session, or a rest day.
// - Workout reminder (session): at the time the member trains, on a day the plan has a session not yet done or started.
// - Streak at risk (streak): in the evening, when a streak of 2 days or more has not been kept today, with the one
//   easiest things that keep it (a meal, a snack or a workout, each of which secures the day: game-replay.ts).
//
// So the coach never nags: at most one of these in each part of the day (morning, afternoon, evening), at most 2 a
// day, none at night, none in quiet hours, none during a live workout or GPS session. A digest due within two hours of
// a workout reminder is left out, so the member gets only the reminder.
//
// The database queues them (private.queue_coach_pushes, every 15 minutes from pg_cron) with the same rule in SQL:
// packages/api/tests/coach-push.ts checks the two agree over a grid of members and moments. push-send then decides and
// sends as for every push (push.ts decidePush: the switch again, quiet hours, the daily cap of 10). The words are
// push-text.ts coachPushText.
//
// Pure. Imports use explicit .ts paths so Deno can bundle it.
import { wallClock } from "./time-zones.ts";

export type CoachPushType = "digest" | "session" | "streak";
export const COACH_PUSH_TYPES: readonly CoachPushType[] = ["digest", "session", "streak"];

/** The member's coach push switches (notification_settings coach_*). sessionTime: the reminder time they picked, or null for their usual time. */
export type CoachSwitches = { digest: boolean; session: boolean; streak: boolean; sessionTime: string | null };

/** Every one off until the member turns it on: the phone asks for permission only then. */
export const COACH_SWITCHES_OFF: CoachSwitches = { digest: false, session: false, streak: false, sessionTime: null };

/** The notification_settings column of each switch. */
export const COACH_COLUMNS: Record<CoachPushType, string> = { digest: "coach_digest", session: "coach_session", streak: "coach_streak" };
export const COACH_TIME_COLUMN = "coach_session_time";

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const hm = (v: unknown): string | null => (typeof v === "string" && HM.test(v.slice(0, 5)) ? v.slice(0, 5) : null);

/** The switches from a notification_settings row as read (a time column reads as "17:00:00"). Missing: off. */
export function readCoachSwitches(row: Record<string, unknown> | null | undefined): CoachSwitches {
  const r = row ?? {};
  return { digest: r[COACH_COLUMNS.digest] === true, session: r[COACH_COLUMNS.session] === true, streak: r[COACH_COLUMNS.streak] === true, sessionTime: hm(r[COACH_TIME_COLUMN]) };
}

/** Whether the account has the coach columns yet (the migration may not be live): until then the rows are not shown. */
export const accountHasCoachPushes = (row: Record<string, unknown> | null | undefined): boolean => !!row && COACH_COLUMNS.session in row;

/** The columns to save for one change, so a save never carries a column the account may not have. */
export type CoachSwitchColumns = { coach_digest?: boolean; coach_session?: boolean; coach_streak?: boolean; coach_session_time?: string | null };
export function coachSwitchPatch(change: Partial<CoachSwitches>): CoachSwitchColumns {
  const out: CoachSwitchColumns = {};
  if (typeof change.digest === "boolean") out.coach_digest = change.digest;
  if (typeof change.session === "boolean") out.coach_session = change.session;
  if (typeof change.streak === "boolean") out.coach_streak = change.streak;
  if (change.sessionTime !== undefined) out.coach_session_time = change.sessionTime === null ? null : hm(change.sessionTime);
  return out;
}

/** When the morning plan may go: from 08:00 until 11:00, in case a run of the job was missed. */
export const DIGEST_FROM = "08:00";
export const DIGEST_UNTIL = "11:00";
/** A workout reminder may go from its time until two hours after it (never past midnight). */
export const SESSION_WINDOW_MIN = 120;
/** Streak at risk: from 19:00 until 21:30. */
export const STREAK_FROM = "19:00";
export const STREAK_UNTIL = "21:30";
/** A morning plan due within this many minutes before a workout reminder is left out: only the reminder goes. */
export const DIGEST_GAP_MIN = 120;
/** At most this many coach pushes in a member's day. */
export const COACH_DAILY_MAX = 2;
/** The smallest streak worth a push: never on day one. */
export const STREAK_MIN_DAYS = 2;
/** Under 18s never see a session over this many minutes, so the words leave the length out. */
export const MINOR_SESSION_MAX_MIN = 60;

/**
 * The usual time for each answer to "When do you usually train?" (onboarding.ts TRAINING_TIME_SLOTS, which a test
 * keeps in step: that file cannot be bundled for the edge functions).
 */
export const SLOT_TIMES: Record<string, string> = { morning: "07:30", "after-work": "17:00", evening: "18:30" };
/** With no answer, the reminder comes at 18:30, as onboarding's own default. */
export const DEFAULT_SESSION_TIME = "18:30";

/** Times a member may pick for the workout reminder, on the hour from 07:00 (when quiet hours end by default) to 21:00. */
export const SESSION_TIME_CHOICES: readonly string[] = Array.from({ length: 15 }, (_, i) => `${String(i + 7).padStart(2, "0")}:00`);

/** When the workout reminder comes: the time picked, else the usual time from onboarding, else 18:30. */
export function reminderTime(switches: Pick<CoachSwitches, "sessionTime">, slot: string | null | undefined): string {
  return switches.sessionTime ?? (slot ? SLOT_TIMES[slot] : undefined) ?? DEFAULT_SESSION_TIME;
}

export type DayPart = "night" | "morning" | "afternoon" | "evening";
/** Morning 05:00 to 12:00, afternoon to 17:00, evening to midnight. Nothing is sent at night. */
export function dayPart(time: string): DayPart {
  if (time < "05:00") return "night";
  if (time < "12:00") return "morning";
  if (time < "17:00") return "afternoon";
  return "evening";
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const inQuiet = (now: string, start: string, end: string) => (start === end ? false : start < end ? now >= start && now < end : now >= start || now < end);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);

/** The member's local date and time (HH:MM). An unknown time zone falls back to UK time, as push.ts does. */
export function coachClock(nowMs: number, timeZone: string): { date: string; time: string } {
  let c: ReturnType<typeof wallClock>;
  try {
    c = wallClock(nowMs, timeZone);
  } catch {
    c = wallClock(nowMs, "Europe/London");
  }
  return { date: c.date, time: `${String(c.hour).padStart(2, "0")}:${String(c.minute).padStart(2, "0")}` };
}

/** What the rule needs to know about one member at one moment. The database gathers the same (private.coach_push_facts). */
export type CoachFacts = {
  minor: boolean;
  switches: CoachSwitches;
  /** The answer to "When do you usually train?" (settings.training_time_slot), or null. */
  slot: string | null;
  quietHours: boolean;
  quietStart: string;
  quietEnd: string;
  /** Local date and time now, in the member's time zone. */
  date: string;
  time: string;
  /** Whether the member has an active plan. With none, there is no plan to tell them about. */
  hasPlan: boolean;
  /** Today's session, exactly as Today and Train show it (coach-session.ts coachTodaySession), or null. */
  session: { dayId: string; minutes: number } | null;
  /** A workout finished today. */
  sessionDone: boolean;
  /** A live workout, or a GPS session the phone says is running. */
  live: boolean;
  streakDays: number;
  /** The last day the streak was kept (game_state.streak_last_secured_on). */
  securedOn: string | null;
  freezes: number;
  /**
   * The member's local date when game-sync last ran for them (game_state.synced_at, which only game-sync writes: never
   * updated_at, which any update of the row moves, such as the Monday league move). A sync settles every day before
   * it, using up a freeze for a missed day or ending the streak, so a streak of 2 or more after a sync today is still
   * going whatever the freezes left. Null when no sync has been recorded (none since synced_at was added): the streak
   * is not trusted, so no streak push until the next sync.
   */
  syncedOn: string | null;
  /** Coach pushes already queued today, with the local time each was queued. */
  queued: ReadonlyArray<{ type: CoachPushType; time: string }>;
};

/** What a coach push carries (notification_queue.payload). day: the member's local date, so each goes once a day. */
export type CoachPush =
  | { type: "digest"; day: string; rest: boolean; dayId?: string; minutes?: number }
  | { type: "session"; day: string; dayId: string; minutes?: number }
  | { type: "streak"; day: string; streak: number };

/** A session's length for the words: left out when unknown, and for an under 18 when over 60 minutes. */
function sessionMinutes(f: Pick<CoachFacts, "minor" | "session">): { minutes?: number } {
  const m = f.session?.minutes ?? 0;
  if (m < 5 || m > 240 || (f.minor && m > MINOR_SESSION_MAX_MIN)) return {};
  return { minutes: Math.round(m) };
}

/**
 * Whether the streak is at risk today: still going (kept yesterday, freezes left to cover the days between, or a
 * game-sync today that has already settled them) and not yet kept today (or on a later day, as a member just back
 * from a journey may have). Never with no sync recorded.
 */
export function streakAtRisk(f: Pick<CoachFacts, "securedOn" | "freezes" | "date" | "syncedOn">): boolean {
  if (!f.securedOn || !f.syncedOn) return false;
  const gap = daysBetween(f.securedOn, f.date);
  if (gap < 1) return false;
  return gap <= 1 + Math.max(0, f.freezes) || f.syncedOn === f.date;
}

/**
 * The coach push to queue for a member now, or null. Checked in this order: a live session, quiet hours and night;
 * the day's limits (2 a day, one per part of the day); then the workout reminder, streak at risk and the morning plan,
 * in that order, each in its own window and only once a day.
 */
export function coachPushDue(f: CoachFacts): CoachPush | null {
  if (f.live) return null;
  if (f.quietHours && inQuiet(f.time, f.quietStart, f.quietEnd)) return null;
  const part = dayPart(f.time);
  if (part === "night") return null;
  if (f.queued.length >= COACH_DAILY_MAX) return null;
  if (f.queued.some((q) => dayPart(q.time) === part)) return null;
  const done = (type: CoachPushType) => f.queued.some((q) => q.type === type);
  const now = minutes(f.time);

  const at = minutes(reminderTime(f.switches, f.slot));
  const reminderDue = f.switches.session && f.session !== null && !f.sessionDone && !done("session");
  if (reminderDue && now >= at && now < Math.min(at + SESSION_WINDOW_MIN, 24 * 60)) {
    return { type: "session", day: f.date, dayId: f.session!.dayId, ...sessionMinutes(f) };
  }

  if (f.switches.streak && !done("streak") && f.time >= STREAK_FROM && f.time < STREAK_UNTIL && f.streakDays >= STREAK_MIN_DAYS && streakAtRisk(f)) {
    return { type: "streak", day: f.date, streak: f.streakDays };
  }

  if (f.switches.digest && f.hasPlan && !done("digest") && !f.sessionDone && f.time >= DIGEST_FROM && f.time < DIGEST_UNTIL) {
    // A workout reminder coming within two hours says it better: only that one goes.
    if (reminderDue && at > now && at - now <= DIGEST_GAP_MIN) return null;
    return f.session ? { type: "digest", day: f.date, rest: false, dayId: f.session.dayId, ...sessionMinutes(f) } : { type: "digest", day: f.date, rest: true };
  }
  return null;
}

/** Whether a queued payload is a coach push. */
export function isCoachPush(payload: Record<string, unknown>): payload is CoachPush {
  return (COACH_PUSH_TYPES as readonly unknown[]).includes(payload["type"]) && typeof payload["day"] === "string";
}

/** The switch a queued coach push needs, or null for a payload that is not one (dropped as switched off). */
export function coachPushSwitch(payload: Record<string, unknown>): CoachPushType | null {
  return isCoachPush(payload) ? payload.type : null;
}

/**
 * Where a tap opens: the morning plan opens Today, the reminder the session, streak at risk + Log (food, water and a
 * session one tap away, never straight into a food search with calories on every row).
 */
export function coachPushLink(payload: Record<string, unknown>): string {
  const type = payload["type"];
  const dayId = payload["dayId"];
  if (type === "session" && typeof dayId === "string" && /^[\w-]{1,80}$/.test(dayId)) return `/session/${dayId}`;
  if (type === "streak") return "/log";
  return "/";
}

/** A coach push is worth sending for 2 hours: held past that by quiet hours changed after it was queued, it is dropped. */
export const COACH_PUSH_MAX_AGE_HOURS = 2;

/**
 * The only local hours a coach push can be due (the earliest reminder time to the latest end of a reminder's window).
 * The job skips members outside them before gathering any facts, so idle runs cost little; coachPushDue is null
 * outside them anyway (a test checks).
 */
export const COACH_ACTIVE_FROM = "07:00";
export const COACH_ACTIVE_UNTIL = "23:00";

/** The earlier Notifications rows these replace (preferences.ts NOTIFICATION_TYPES ids), once the account has the columns. */
export const COACH_REPLACES: readonly string[] = ["workoutReminders", "streakAtRisk"];

// What the Notifications screen says about the coach rows.

/** The phone's push permission as the app reads it, or null when unknown (not read yet, or not a phone). */
export type PushPermission = { granted: boolean; canAskAgain: boolean } | null;

/**
 * Whether a coach switch is on while nothing can arrive, and what the member can do about it: "ask" (the phone has not
 * said no for good: the primer and the phone's prompt again, on their tap) or "settings" (only the phone's Settings can
 * turn it on). Null: nothing to say (no switch on, permission allowed or not known).
 */
export function coachPermissionNote(permission: PushPermission, switches: Pick<CoachSwitches, "digest" | "session" | "streak">): "ask" | "settings" | null {
  if (!permission || permission.granted) return null;
  if (!switches.digest && !switches.session && !switches.streak) return null;
  return permission.canAskAgain ? "ask" : "settings";
}

export type QuietHoursSetting = { quietHours: boolean; quietStart: string; quietEnd: string };

/** Whether quiet hours cover every run of the job (each quarter hour) from `from` for `length` minutes, never past midnight. */
function windowInQuiet(from: number, length: number, q: QuietHoursSetting): boolean {
  if (!q.quietHours) return false;
  const until = Math.min(from + length, 24 * 60);
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  for (let m = from; m < until; m += 15) if (!inQuiet(hhmm(m), q.quietStart, q.quietEnd)) return false;
  return true;
}

/** The workout reminder can never arrive: its whole window (its time to 2 hours after) is inside quiet hours. */
export const reminderInQuiet = (time: string, q: QuietHoursSetting): boolean => windowInQuiet(minutes(time), SESSION_WINDOW_MIN, q);

/** Streak at risk can never arrive: quiet hours cover all of 19:00 to 21:30. */
export const streakInQuiet = (q: QuietHoursSetting): boolean => windowInQuiet(minutes(STREAK_FROM), minutes(STREAK_UNTIL) - minutes(STREAK_FROM), q);

/**
 * The usual reminder time and whether it is the member's own answer to "When do you usually train?". With no answer
 * the screen shows only the time, never “Usual time”, as the member never gave one.
 */
export function usualReminder(slot: string | null | undefined): { time: string; fromAnswer: boolean } {
  const own = slot ? SLOT_TIMES[slot] : undefined;
  return own ? { time: own, fromAnswer: true } : { time: DEFAULT_SESSION_TIME, fromAnswer: false };
}
