// The rest timer outside the app: a local notification when rest ends, so the phone buzzes in a pocket or with the
// app in the background. In the app the logger shows the countdown and plays a haptic itself, so the notification
// stays quiet while the app is open.
import { t } from "@/lib/i18n";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { endRest, showRest } from "./outside-app";
import type { LiveWorkout } from "@4core/core/workout-session";

const REST_KIND = "rest-end";
let scheduledId: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const rest = n.request.content.data?.kind === REST_KIND;
    // Rest alerts are for when the app is out of sight. In the app the logger has already buzzed.
    return { shouldShowBanner: !rest, shouldShowList: !rest, shouldPlaySound: !rest, shouldSetBadge: false };
  },
});

/** Schedules the rest alert for endsAt, replacing any earlier one. `body` is its words (restAlertBody in core). */
export async function scheduleRestEnd(endsAt: number, body: string): Promise<void> {
  await cancelRestEnd();
  if (Platform.OS === "web" || endsAt - Date.now() < 1000) return;
  try {
    scheduledId = await Notifications.scheduleNotificationAsync({
      content: {
        title: t("screens:lib.restTimer.restOver"),
        body,
        sound: "default",
        data: { kind: REST_KIND },
        interruptionLevel: "timeSensitive",
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(endsAt) },
    });
  } catch {
    scheduledId = null;
  }
}

export async function cancelRestEnd(): Promise<void> {
  const id = scheduledId;
  scheduledId = null;
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
}

/**
 * The workout is over (finished, thrown away or ended on another phone): the alert still to come is cancelled, and a
 * Rest over already in the shade or on the lock screen goes too. Other notifications stay.
 */
export async function clearRestAlerts(): Promise<void> {
  await cancelRestEnd();
  if (Platform.OS === "web") return;
  const shown = await Notifications.getPresentedNotificationsAsync().catch(() => []);
  await Promise.all(shown.filter((n) => n.request.content.data?.kind === REST_KIND).map((n) => Notifications.dismissNotificationAsync(n.request.identifier).catch(() => undefined)));
}

/**
 * The rest countdown outside the app: the Android ongoing notification and the iPhone Live Activity
 * (lib/outside-app.ts). The logger calls these when a rest starts or changes, and when it ends.
 */
export const restActivity = {
  show: (w: LiveWorkout) => showRest(w),
  end: () => endRest(),
};
