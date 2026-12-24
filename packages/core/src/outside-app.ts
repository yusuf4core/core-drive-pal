// What the rest timer and a GPS session show outside the app: the Android ongoing notification and the iPhone Live
// Activity (lock screen and Dynamic Island). Only the session itself: never weights, food or anything about others.
// The app passes these words and numbers to the notification or the Activity, which count the clock down or up
// themselves, so nothing has to run every second with the screen locked.
import { averagePace, formatGpsDistance, formatGpsPace, gpsKind, movingSec, paceUnit, type GpsRun } from "./gps-run.ts";
import { t as tx } from "./i18n.ts";
import { focused, type LiveWorkout } from "./workout-session.ts";

/** Where a tap on the notification or the Activity goes. */
export const OUTSIDE_LINKS = { rest: "fourcore://logger", run: "fourcore://run" } as const;

export type RestOutside = {
  /** The workout's title, such as “Upper A”. */
  title: string;
  /** “Rest”, above the countdown. */
  label: string;
  /** “Next: Bench press, set 2 of 3”, or null when nothing is left to do. */
  next: string | null;
  startedAt: number;
  endsAt: number;
  url: string;
};

/**
 * The rest countdown and the set that comes after it. The logger moves its focus to the next set when one is ticked,
 * so the focused set is the next one. Null when no rest is running.
 */
export function restOutside(w: Pick<LiveWorkout, "title" | "rest" | "exercises" | "focus">): RestOutside | null {
  if (!w.rest) return null;
  return { title: w.title, label: tx("train:outsideApp.rest"), next: nextSetLine(w), startedAt: w.rest.startedAt, endsAt: w.rest.endsAt, url: OUTSIDE_LINKS.rest };
}

export function nextSetLine(w: Pick<LiveWorkout, "exercises" | "focus">): string | null {
  const { exercise, set } = focused(w as LiveWorkout);
  if (!exercise || !set || set.done) return null;
  if (set.setType === "warmup") return tx("train:outsideApp.nextWarmUp", { exercise: exercise.name });
  const working = exercise.sets.filter((s) => s.setType !== "warmup");
  return tx("train:outsideApp.nextSet", { exercise: exercise.name, n: working.indexOf(set) + 1, total: working.length });
}

export type RunOutside = {
  /** “Run”, or the plan day’s title. */
  title: string;
  /** Recording or paused: a paused clock stands still. */
  running: boolean;
  /** Moving time so far. With running, the clock counts up from now minus this. */
  movingMs: number;
  /** Moving time as text, for when the clock cannot count by itself (paused). */
  time: string;
  /** “2.31 km · 5:20 /km”, or “2.31 km” before there is a pace. */
  line: string;
  /** “Paused” or “Auto-paused”, else null. */
  status: string | null;
  distance: string;
  distanceUnit: string;
  /** “5:20”, or null before there is a pace: the pace is then left out rather than shown as --:--. */
  pace: string | null;
  paceUnit: string;
  /** “5 minutes 20 seconds per kilometre”, for VoiceOver. Empty before there is a pace. */
  paceSpoken: string;
  url: string;
  /** Paused by the member: location is off. Auto-paused is not paused: location stays on to notice moving again. */
  paused: boolean;
  /** The buttons on the Android notification, in order (runActions). */
  actions: RunAction[];
};

export type RunActionId = "pause" | "resume" | "finish";
export type RunAction = {
  id: RunActionId;
  /** “Pause”, “Resume” or “Finish”, as on the run screen. */
  label: string;
  /**
   * Null: done where the member is, without opening 4Core (Pause, which only stops location). Otherwise the link that
   * opens the run screen to do it there: Resume starts location, which Android allows only with 4Core in front, and
   * Finish asks “Finish?” and saves exactly as the run screen's own Finish does.
   */
  url: string | null;
};

/** The run screen's link for an action from the notification, such as “fourcore://run?action=finish”. */
export const runActionLink = (id: Exclude<RunActionId, "pause">): string => `${OUTSIDE_LINKS.run}?action=${id}`;

/** The action a run screen link asks for, or null for anything else (a plain open, or a value that is not ours). */
export function runActionFromLink(param: unknown): Exclude<RunActionId, "pause"> | null {
  const value = Array.isArray(param) ? param[0] : param;
  return value === "resume" || value === "finish" ? value : null;
}

/** Recording or auto-paused: Pause and Finish. Paused: Resume and Finish. The same as the run screen's own buttons. */
export function runActions(status: GpsRun["status"]): RunAction[] {
  const finish: RunAction = { id: "finish", label: tx("screens:run.index.finish2"), url: runActionLink("finish") };
  if (status === "paused") return [{ id: "resume", label: tx("screens:run.index.resume"), url: runActionLink("resume") }, finish];
  return [{ id: "pause", label: tx("screens:run.index.pause"), url: null }, finish];
}

/** A GPS session's time, distance and average pace. */
export function runOutside(r: GpsRun, now: number): RunOutside {
  const seconds = movingSec(r, now);
  const distance = formatGpsDistance(r.distanceM, r.unit);
  const paceSec = averagePace(r, now);
  const shown = formatGpsPace(paceSec);
  const hasPace = shown !== "--:--";
  const pace = hasPace ? shown : null;
  return {
    title: r.title || gpsKind(r.kind).label,
    running: r.status === "recording",
    movingMs: Math.round(seconds * 1000),
    time: clock(seconds),
    line: pace ? tx("train:outsideApp.runLine", { distance, unit: r.unit, pace, paceUnit: paceUnit(r.unit) }) : tx("train:outsideApp.runDistance", { distance, unit: r.unit }),
    status: r.status === "paused" ? tx("train:gpsRun.status.paused") : r.status === "auto-paused" ? tx("train:gpsRun.status.auto-paused") : null,
    distance,
    distanceUnit: r.unit,
    pace,
    paceUnit: paceUnit(r.unit),
    paceSpoken: pace ? spokenPace(paceSec, r.unit) : "",
    url: OUTSIDE_LINKS.run,
    paused: r.status === "paused",
    actions: runActions(r.status),
  };
}

/** “5 minutes 20 seconds per kilometre”, “6 minutes per mile”: whole seconds, plurals from the language file. */
export function spokenPace(sec: number, unit: GpsRun["unit"]): string {
  const total = Math.round(sec);
  const min = Math.floor(total / 60);
  const s = total % 60;
  const minutes = tx("train:outsideApp.minutes", { count: min });
  const time = s > 0 ? tx("train:outsideApp.minutesSeconds", { minutes, seconds: tx("train:outsideApp.seconds", { count: s }) }) : minutes;
  return tx(unit === "mi" ? "train:outsideApp.paceSpokenMi" : "train:outsideApp.paceSpokenKm", { time });
}

/**
 * Whether a GPS session kept on the phone may show outside the app (lock screen, Dynamic Island, notification shade).
 * Its owner's, once the app knows who is signed in. Before that, only a session still recording: one left by a member
 * who signed out is always paused, so it never shows to the next member while the app works out who they are.
 */
export function runShowsFor(owner: string | null, member: string | null | undefined, status: GpsRun["status"]): boolean {
  if (member === undefined) return status !== "paused";
  return member !== null && owner === member;
}

// ---------------------------------------------------------------- Asking to show it

/** The phone's notification permission, as expo-notifications reads it. */
export type AlertPermission = { status: "granted" | "denied" | "undetermined"; granted: boolean; canAskAgain: boolean };
/** What needs it: the rest timer, or a GPS session. */
export type OutsideNeed = "rest" | "run";

/**
 * Whether to show the one-line primer, then the phone's own prompt, at the first rest or the first GPS session.
 * - Android 13 and later reports a permission never asked as "denied" with canAskAgain, where iPhone says
 *   "undetermined": both are asked. Waiting for "undetermined" meant an Android phone was never asked, so nothing
 *   showed outside the app.
 * - Asked once already by 4Core, for either need: never again, whatever the answer. Profile > Notifications has the way
 *   to turn them on (notificationsOffNote).
 * - Refused for good (no canAskAgain): never. Only the phone's Settings can turn them on.
 * - A run on iPhone: its Live Activity needs no notification permission, so a run never asks there.
 * Whatever the answer, the workout or the session carries on.
 */
export function asksForOutsideAlerts(input: { platform: string; need: OutsideNeed; permission: AlertPermission | null; askedBefore: boolean }): boolean {
  const { platform, need, permission, askedBefore } = input;
  if (platform !== "ios" && platform !== "android") return false;
  if (platform === "ios" && need === "run") return false;
  if (!permission || permission.granted || askedBefore) return false;
  return permission.canAskAgain;
}

/**
 * Profile > Notifications, while the phone has notifications off for 4Core: "ask" (the phone can still ask: the primer
 * and its prompt, on the member's tap), "settings" (only the phone's Settings can turn them on), or null (allowed, or
 * not known yet). Shown whatever the switches say: the rest timer and runs use notifications too.
 */
export function notificationsOffNote(permission: Pick<AlertPermission, "granted" | "canAskAgain"> | null): "ask" | "settings" | null {
  if (!permission || permission.granted) return null;
  return permission.canAskAgain ? "ask" : "settings";
}

/** The line under that row: what is missing on this phone. An iPhone run shows without notifications. */
export const notificationsOffLine = (platform: string): string =>
  tx(platform === "android" ? "notifications:phoneOff.detailAndroid" : "notifications:phoneOff.detailIos");

/**
 * Profile's Notifications row: how many switches are on, or, while the phone has notifications off for 4Core, that
 * they are off on this phone. Counting switches that cannot deliver read as if everything worked.
 */
export function notificationsRowValue(onCount: number, permission: Pick<AlertPermission, "granted" | "canAskAgain"> | null): string {
  return notificationsOffNote(permission) ? tx("notifications:phoneOff.rowValue") : tx("screens:app.profile.on", { notificationsOn: onCount });
}

// ---------------------------------------------------------------- Rest over

/** The one end-of-rest alert: a new rest replaces the one still to come, so Rest over never shows twice. */
export const REST_ALERT_ID = "rest-end";
/** Its Android channel: high importance, so it sounds and shows over the screen, named so a member can find it. */
export const REST_ALERT_CHANNEL = "rest-over";

export type RestAlertPlan = { identifier: string; date: number; channelId: string | null };

/**
 * The Rest over alert to schedule for a rest ending at endsAt, or null: none on the web, and none with under a second
 * left (the logger is already there). Android gets its own channel; iPhone has none.
 *
 * On Android the alert is an AlarmManager alarm. Without the exact alarm permission (none in the manifest, and
 * Android 14 denies it by default) Android treats it as inexact and may deliver it later than endsAt. The app's own
 * timers pause in the background, so the on-time Rest over comes from a short foreground service instead
 * (restOverDelivery); this alarm stays as its backup.
 */
export function restAlertPlan(input: { platform: string; endsAt: number; now: number }): RestAlertPlan | null {
  const { platform, endsAt, now } = input;
  if (platform !== "ios" && platform !== "android") return null;
  if (endsAt - now < 1000) return null;
  return { identifier: REST_ALERT_ID, date: endsAt, channelId: platform === "android" ? REST_ALERT_CHANNEL : null };
}

/**
 * Android posts Rest over itself, on time, from a short foreground service (modules/session-notification) that shows
 * the rest countdown. Android stops such a service 3 minutes after it starts. It needs no permission and no Play
 * declaration, which a longer-running kind would.
 */
export const REST_SERVICE_LIMIT_MS = 3 * 60_000;
/** Room before that limit, so the service has posted Rest over and stopped well before Android would stop it. */
export const REST_SERVICE_MARGIN_MS = 15_000;
/** The longest rest the service may carry, counted from now: 2 minutes 45 seconds. */
export const REST_SERVICE_MAX_MS = REST_SERVICE_LIMIT_MS - REST_SERVICE_MARGIN_MS;

export type RestOverDelivery = {
  /** Android: the service posts Rest over at zero and takes the alarm away, so it is told once and on time. */
  service: boolean;
  /**
   * The scheduled alert (restAlertPlan). Always kept: on iPhone it is the alert; on Android it is the backup for
   * rests longer than the service may run and for a service Android stopped, and late (inexact) when it is used.
   */
  alarm: RestAlertPlan | null;
};

/**
 * How Rest over reaches a member who is not in the app, for a rest ending at endsAt and asked about now (the app is
 * in front: a rest starts or changes only there, and Android lets the service start only then).
 * - Android, with 1 second to 2 minutes 45 seconds left: the service, with the alarm as its backup.
 * - Android, with more left: the alarm alone, which may be late. +15 s that takes a rest past the limit ends the
 *   service the same way.
 * - iPhone: the alarm alone, which iOS delivers on time.
 * - Web, or under a second left: nothing (the logger is already there).
 */
export function restOverDelivery(input: { platform: string; endsAt: number; now: number }): RestOverDelivery {
  const alarm = restAlertPlan(input);
  const left = input.endsAt - input.now;
  return { service: alarm !== null && input.platform === "android" && left <= REST_SERVICE_MAX_MS, alarm };
}

/**
 * Whether the service, at the end of rest, posts Rest over: only when the app is not in front. In front, the logger
 * buzzes instead (restEndsInApp). Either way it takes the alarm away, so Rest over is never told twice.
 */
export const restServicePosts = (appInFront: boolean): boolean => !appInFront;

/**
 * Whether the end of rest is the app's to tell: only while the app is active (in front, the logger buzzes). Then the
 * alert is cancelled if still to come, and hidden if it arrives. In any other state (iPhone "inactive" with Control
 * Centre down, "background") the alert is left to arrive and shows, so the member is told exactly once.
 */
export const restEndsInApp = (appState: string | null | undefined): boolean => appState === "active";

/** “4:05” or “1:02:09”. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Distance and pace change every fix, so a running session posts them at most this often. */
export const RUN_OUTSIDE_EVERY_MS = 20_000;
/** Even with nothing new to show, a running session posts this often, so the iPhone Activity is never marked stale. */
export const RUN_OUTSIDE_RENEW_MS = 60_000;
/** With no post for this long (the app was closed), the iPhone Activity stops its clock and shows the last time. */
export const RUN_OUTSIDE_STALE_MS = 3 * 60_000;

/**
 * Whether a run's notification or Activity needs a new post. The clock counts by itself, so:
 * - a change of recording, paused or title posts at once;
 * - new distance or pace posts at most every 20 s (3 a minute);
 * - a running session posts each minute anyway, to keep the iPhone Activity fresh.
 */
export function runOutsideChanged(before: RunOutside | null, after: RunOutside, postedAt: number, now: number): boolean {
  if (!before) return true;
  if (before.running !== after.running || before.status !== after.status || before.title !== after.title) return true;
  const since = now - postedAt;
  if ((before.distance !== after.distance || before.pace !== after.pace) && since >= RUN_OUTSIDE_EVERY_MS) return true;
  return after.running && since >= RUN_OUTSIDE_RENEW_MS;
}
