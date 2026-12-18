// The rest timer outside the app: a local notification when rest ends, so the phone buzzes in a pocket or with the
// app in the background. In the app the logger shows the countdown and plays a haptic itself, so the notification
// stays quiet while the app is open.
import { t } from "@/lib/i18n";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { trackPrompt } from "./analytics";

const REST_KIND = "rest-end";
let scheduledId: string | null = null;
const ASKED_KEY = "fourcore-rest-alerts-asked";

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const rest = n.request.content.data?.kind === REST_KIND;
    // Rest alerts are for when the app is out of sight. In the app the logger has already buzzed.
    return { shouldShowBanner: !rest, shouldShowList: !rest, shouldPlaySound: !rest, shouldSetBadge: false };
  },
});

/**
 * Whether to ask for rest alerts now: only the first time a rest timer starts, never during onboarding, and never
 * again once asked. Declined is fine: the logger still shows the timer and buzzes in the app.
 */
export async function shouldAskForRestAlerts(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const [current, asked] = await Promise.all([Notifications.getPermissionsAsync(), AsyncStorage.getItem(ASKED_KEY)]);
  return current.status === "undetermined" && current.canAskAgain && asked === null;
}

/** Shows the system prompt for rest alerts, once. */
export async function askForRestAlerts(): Promise<boolean> {
  await AsyncStorage.setItem(ASKED_KEY, "1").catch(() => undefined);
  const next = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  trackPrompt("notifications", next.granted);
  return next.granted;
}

/** Records that the member chose Not now, so the question does not come back. */
export async function declineRestAlerts(): Promise<void> {
  await AsyncStorage.setItem(ASKED_KEY, "1").catch(() => undefined);
}

/** Schedules the rest alert for endsAt, replacing any earlier one. */
export async function scheduleRestEnd(endsAt: number, nextUp: string | null): Promise<void> {
  await cancelRestEnd();
  if (Platform.OS === "web" || endsAt - Date.now() < 1000) return;
  try {
    scheduledId = await Notifications.scheduleNotificationAsync({
      content: {
        title: t("screens:lib.restTimer.restOver"),
        body: nextUp ? t("screens:lib.restTimer.nextTapStartSetWhen", { nextUp }) : t("screens:lib.restTimer.timeForYourNextSet"),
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
 * The lock-screen Live Activity for the rest timer arrives in Step 11. The logger already calls these at the right
 * moments, so the Activity only needs to fill them in.
 */
export type RestActivityInfo = { workoutTitle: string; endsAt: number; nextUp: string | null };
export const restActivity = {
  start: (_info: RestActivityInfo) => undefined,
  update: (_info: RestActivityInfo) => undefined,
  end: () => undefined,
};
