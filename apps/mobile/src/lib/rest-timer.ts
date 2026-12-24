// The rest timer outside the app: a local notification when rest ends, so the phone buzzes in a pocket or with the
// app in the background. In the app the logger shows the countdown and buzzes itself, so the notification stays quiet
// while the app is active (restEndsInApp in core). One alert to come: a new rest replaces it (iPhone: the same
// identifier; Android: one per rest, the earlier ones cancelled first, restAlertId in core). On Android it has its own
// high-importance channel, and Android delivers it late (an inexact alarm), so
// for rests up to 2 minutes 45 seconds the rest countdown's short foreground service posts Rest over on time itself and
// takes this alert away (restOverDelivery in core, modules/session-notification). The alert stays as its backup.
import { t } from "@/lib/i18n";
import * as Notifications from "expo-notifications";
import { AppState, Platform } from "react-native";
import { endRest, showRest } from "./outside-app";
import { isRestAlertId, REST_ALERT_CHANNEL, REST_ALERT_ID, restAlertPlan, restAlertsToDismiss, restEndsInApp } from "@4core/core/outside-app";
import type { LiveWorkout } from "@4core/core/workout-session";

const REST_KIND = "rest-end";

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    // Rest alerts are for when the app is not active. Active, the logger has already buzzed.
    const show = n.request.content.data?.kind !== REST_KIND || !restEndsInApp(AppState.currentState);
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
  },
});

let channelReady: Promise<unknown> | null = null;
/**
 * The Rest over channel, made once per launch (Android keeps it; its name follows the language). No sound option: the
 * phone's default plays at high importance, and a sound named here must be a file bundled in the build.
 */
function restChannel(): Promise<unknown> {
  channelReady ??= Notifications.setNotificationChannelAsync(REST_ALERT_CHANNEL, {
    name: t("train:outsideApp.restChannelName"),
    description: t("train:outsideApp.restChannelDescription"),
    importance: Notifications.AndroidImportance.HIGH,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  }).catch(() => null);
  return channelReady;
}

// Schedules and cancels run one after another, in the order they were asked for, so a cancel for the rest just ended
// can never land after, and take away, the alert for the rest that follows.
let queue: Promise<void> = Promise.resolve();
const inTurn = (step: () => Promise<void>): Promise<void> => (queue = queue.then(step, step));

/** The identifiers scheduled and not yet dismissed: Android's rest service posts Rest over under them, with no data. */
const scheduledIds = new Set<string>([REST_ALERT_ID]);

/** Schedules the rest alert for endsAt, replacing any earlier one. `body` is its words (restAlertBody in core). */
export async function scheduleRestEnd(endsAt: number, body: string): Promise<void> {
  return inTurn(() => schedule(endsAt, body));
}

/** Cancels the rest alert still to come. One already showing stays (clearRestAlerts takes that). */
export async function cancelRestEnd(): Promise<void> {
  return inTurn(cancel);
}

async function schedule(endsAt: number, body: string): Promise<void> {
  const plan = restAlertPlan({ platform: Platform.OS, endsAt, now: Date.now() });
  if (!plan) return cancel();
  // Android: each rest has its own identifier, so the one still to come is cancelled here, in turn, and an earlier
  // Rest over already in the shade goes too: never more than one (restAlertsToDismiss in core).
  if (plan.identifier !== REST_ALERT_ID) {
    await cancel();
    await dismissShown(plan.identifier);
  }
  if (plan.channelId) await restChannel();
  scheduledIds.add(plan.identifier);
  await Notifications.scheduleNotificationAsync({
    identifier: plan.identifier,
    content: {
      title: t("screens:lib.restTimer.restOver"),
      body,
      sound: "default",
      data: { kind: REST_KIND },
      interruptionLevel: "timeSensitive",
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(plan.date), ...(plan.channelId ? { channelId: plan.channelId } : {}) },
  }).catch(() => undefined);
}

async function cancel(): Promise<void> {
  if (Platform.OS === "web") return;
  // Also any rest alert scheduled under another identifier by an earlier version of the app.
  const pending = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  const ids = new Set([REST_ALERT_ID, ...pending.filter((n) => n.content.data?.kind === REST_KIND || isRestAlertId(n.identifier)).map((n) => n.identifier)]);
  await Promise.all([...ids].map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
}

/**
 * The workout is over (finished, thrown away or ended on another phone): the alert still to come is cancelled, and a
 * Rest over already in the shade or on the lock screen goes too. Other notifications stay.
 */
export async function clearRestAlerts(): Promise<void> {
  await cancelRestEnd();
  await inTurn(() => dismissShown(null));
}

/**
 * Takes every Rest over out of the shade but keep's: each identifier scheduled and not yet dismissed (the rest service
 * posts under them too, with no data), and each rest alert showing, also one the service posted before 4Core restarted,
 * which expo names in its foreign form (restAlertsToDismiss and isRestAlertId in core).
 */
async function dismissShown(keep: string | null): Promise<void> {
  if (Platform.OS === "web") return;
  const shown = await Notifications.getPresentedNotificationsAsync().catch(() => []);
  const showing = shown.map((n) => n.request.identifier);
  const ours = shown.filter((n) => n.request.content.data?.kind === REST_KIND).map((n) => n.request.identifier);
  const ids = restAlertsToDismiss([...scheduledIds, ...ours], showing, keep);
  await Promise.all(ids.map((id) => Notifications.dismissNotificationAsync(id).catch(() => undefined)));
  // Cancelled (before this, in turn) and now dismissed: forgotten, so each rest dismisses a few, not every one since
  // launch. One the service posts later is still found in the shade by isRestAlertId.
  for (const id of ids) scheduledIds.delete(id);
}

/**
 * The rest countdown outside the app: the Android ongoing notification and the iPhone Live Activity
 * (lib/outside-app.ts). The logger calls these when a rest starts or changes, and when it ends.
 */
export const restActivity = {
  show: (w: LiveWorkout) => showRest(w),
  end: () => endRest(),
};
