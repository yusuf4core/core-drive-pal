// The rest timer and a GPS session outside the app: an ongoing notification on Android
// (modules/session-notification) and a Live Activity on iPhone (src/widgets). What they show comes from
// packages/core/src/outside-app.ts; both count the clock themselves, so this posts only when the words change.
// Removed when the rest or the session ends, and anything left from a closed app is cleared on the next launch.
import { t } from "@/lib/i18n";
import { REST_ALERT_CHANNEL, restAlertId, restOutside, restOverDelivery, RUN_OUTSIDE_STALE_MS, runOutside, runOutsideChanged, type RunOutside } from "@4core/core/outside-app";
import { randomUUID } from "expo-crypto";
import { restAlertBody } from "@4core/core/rest-announcements";
import type { GpsRun } from "@4core/core/gps-run";
import { focused, type LiveWorkout } from "@4core/core/workout-session";
import { Platform } from "react-native";
import { SessionNotification } from "../../modules/session-notification";
import { palette } from "@/ui/tokens";
import type { LiveActivity, LiveActivityFactory } from "expo-widgets";
import type { RestActivityProps } from "@/widgets/RestActivity";
import type { RunActivityProps } from "@/widgets/RunActivity";

const GPS_TASK = "fourcore-gps-session";
// iOS draws Live Activities on a dark panel and the Dynamic Island is always black, so the dark accent reads in both.
const accent = palette.dark.accentText;
const channel = () => ({ channelName: t("train:outsideApp.channelName"), channelDescription: t("train:outsideApp.channelDescription") });

/** The Live Activity types, on iPhone builds that have them. Never loaded on Android. */
function activities(): { rest: LiveActivityFactory<RestActivityProps>; run: LiveActivityFactory<RunActivityProps> } | null {
  if (Platform.OS !== "ios") return null;
  try {
    return { rest: require("@/widgets/RestActivity").default, run: require("@/widgets/RunActivity").default };
  } catch {
    // A build from before expo-widgets was added.
    return null;
  }
}

/** Ends every Activity of a type but the one kept. Quiet when iOS says no. */
function endAll<T extends object>(factory: LiveActivityFactory<T>, keep: LiveActivity<T> | null = null) {
  for (const a of safe(() => factory.getInstances()) ?? []) if (!keep || a.getId() !== keep.getId()) void a.end("immediate").catch(() => undefined);
}
function safe<T>(f: () => T): T | null {
  try {
    return f();
  } catch {
    return null;
  }
}

// Nothing of a signed-out member shows outside the app (session-sign-out.ts hides it; signing in shows it again).
let hidden = false;
export function hideOutside(): void {
  hidden = true;
  endRest();
  endRun();
}
export function showOutside(): void {
  hidden = false;
}

// ---------------------------------------------------------------- Rest

let rest: LiveActivity<RestActivityProps> | null = null;

/** Shows the rest countdown and the next set, or changes the one showing (-15 s, +15 s, a new rest). */
export function showRest(w: LiveWorkout): void {
  if (hidden) return;
  const o = restOutside(w);
  if (!o) return endRest();
  if (Platform.OS === "android") {
    // Rest over on time: from 1 second to 2 minutes 45 seconds left, a short foreground service shows the countdown and
    // posts Rest over at zero, taking this rest's scheduled alert away (restOverDelivery, restServiceStep and
    // restAlertId in core: the same identifier lib/rest-timer.ts schedules). Longer, the alert alone.
    const { service } = restOverDelivery({ platform: Platform.OS, endsAt: o.endsAt, now: Date.now() });
    const ex = focused(w).exercise;
    safe(() =>
      SessionNotification?.showRest({
        title: o.title,
        label: o.label,
        next: o.next,
        endsAt: o.endsAt,
        url: o.url,
        ...channel(),
        colour: palette.light.accent,
        service,
        overTitle: t("screens:lib.restTimer.restOver"),
        overBody: restAlertBody(ex ? { name: ex.name, exerciseId: ex.exerciseId } : null),
        overId: restAlertId(Platform.OS, o.endsAt),
        overChannelId: REST_ALERT_CHANNEL,
        overChannelName: t("train:outsideApp.restChannelName"),
        overChannelDescription: t("train:outsideApp.restChannelDescription"),
      }),
    );
    return;
  }
  const kinds = activities();
  if (!kinds) return;
  const props: RestActivityProps = { title: o.title, label: o.label, next: o.next, over: t("train:outsideApp.restOver"), startedAt: o.startedAt, endsAt: o.endsAt, accent };
  // Stale from the end of rest: the Activity then says Rest over, even with the app asleep.
  const stale = new Date(o.endsAt);
  if (rest) {
    void rest.update(props, stale).catch(() => {
      rest = safe(() => kinds.rest.start(props, o.url, stale));
    });
  } else {
    rest = safe(() => kinds.rest.start(props, o.url, stale));
    endAll(kinds.rest, rest);
  }
}

/** Takes the rest timer away: rest is over, skipped, or the workout ended. Also clears one left by a closed app. */
export function endRest(): void {
  if (Platform.OS === "android") {
    safe(() => SessionNotification?.clearRest());
    return;
  }
  const kinds = activities();
  rest = null;
  if (kinds) endAll(kinds.rest);
}

// ---------------------------------------------------------------- Runs, walks and rides

let run: LiveActivity<RunActivityProps> | null = null;
let shown: RunOutside | null = null;

let token: string | null = null;
/**
 * This launch's token for the run notification's buttons (runLinkAction in core). Made once per launch and kept in
 * memory only, so a link from anywhere else, or from before 4Core started again, only opens the run screen.
 */
export function runLinkToken(): string {
  token ??= safe(() => randomUUID()) ?? "";
  return token;
}
let postedAt = 0;

/**
 * Shows a GPS session, or its changes. Cheap to call on every fix and tick: a pause or resume posts at once, new
 * distance and pace at most every 20 s (runOutsideChanged in core). With force, posts whatever changed.
 */
export function syncRun(r: GpsRun | null, now = Date.now(), force = false): void {
  if (!r) return endRun();
  if (hidden) return;
  const o = runOutside(r, now, Platform.OS === "android" ? runLinkToken() : "");
  if (!force && !runOutsideChanged(shown, o, postedAt, now)) return;
  shown = o;
  postedAt = now;
  if (Platform.OS === "android") {
    safe(() =>
      SessionNotification?.showRun({
        title: o.title,
        running: o.running,
        paused: o.paused,
        movingMs: o.movingMs,
        time: o.time,
        line: o.line,
        status: o.status,
        url: o.url,
        colour: palette.light.accent,
        actions: o.actions,
        taskName: GPS_TASK,
        ...channel(),
      }),
    );
    return;
  }
  const kinds = activities();
  if (!kinds) return;
  const props: RunActivityProps = {
    title: o.title,
    running: o.running,
    clockFrom: now - o.movingMs,
    time: o.time,
    status: o.status,
    distance: o.distance,
    distanceUnit: o.distanceUnit,
    // Live Activity props hold no null: an empty pace means none yet.
    pace: o.pace ?? "",
    paceUnit: o.paceUnit,
    paceSpoken: o.paceSpoken,
    stopped: t("train:outsideApp.runStopped"),
    labels: { time: t("train:outsideApp.time"), distance: t("train:outsideApp.distance"), pace: t("train:outsideApp.pace") },
    accent,
  };
  // Stale when the app has been quiet for 3 minutes (closed mid-run): the clock then stops instead of counting on.
  const stale = new Date(now + RUN_OUTSIDE_STALE_MS);
  if (run) void run.update(props, stale).catch(() => undefined);
  else {
    run = safe(() => kinds.run.start(props, o.url, stale));
    endAll(kinds.run, run);
  }
}

/**
 * Pause from the Android run notification, done by the recorder exactly as the run screen's Pause. Resume and Finish
 * open the run screen instead (runActions in core). While this listens, the module offers Pause in place; otherwise
 * the button opens the run screen with this launch's token. Returns the unsubscribe.
 */
export function onRunNotificationPause(pause: () => void): () => void {
  const native = SessionNotification;
  if (Platform.OS !== "android" || !native) return () => undefined;
  const sub = safe(() => native.addListener("onRunAction", (e) => e.action === "pause" && pause()));
  return () => sub?.remove();
}

/**
 * Posts the session again after location starts or stops. On Android the location service has its own notification,
 * which ours takes over while recording: it goes when the service stops (pause) and comes a moment after it starts
 * (begin, resume). Posting now and twice more after puts the session back in one notification either way.
 */
export function refreshRun(current: () => GpsRun | null): void {
  if (Platform.OS !== "android") return;
  for (const delay of [0, 1500, 5000]) {
    setTimeout(() => {
      const r = current();
      if (r) syncRun(r, Date.now(), true);
    }, delay);
  }
}

/** Takes the session away: finished, thrown away, or left from a closed app. */
export function endRun(): void {
  shown = null;
  postedAt = 0;
  if (Platform.OS === "android") {
    safe(() => SessionNotification?.clearRun());
    return;
  }
  const kinds = activities();
  run = null;
  if (kinds) endAll(kinds.run);
}
