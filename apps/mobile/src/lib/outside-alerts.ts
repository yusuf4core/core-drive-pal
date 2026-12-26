// Asking for notifications for the rest timer and GPS sessions outside the app: the Rest over alert, and on Android the
// ongoing rest and session notifications (lib/outside-app.ts). Asked at the moment each is first needed (the first rest,
// the first session), after a one-line primer, and only once whatever the answer. The rule is asksForOutsideAlerts in
// packages/core/src/outside-app.ts. Profile > Notifications says how to turn them on later. The workout or the session
// carries on whatever the member answers.
import { asksForOutsideAlerts, type OutsideNeed } from "@4core/core/outside-app";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Alert, Platform } from "react-native";
import { trackPrompt } from "./analytics";
import { t } from "@/lib/i18n";

// The key from when only the rest timer asked: a member asked then is not asked again for a run.
const ASKED_KEY = "fourcore-rest-alerts-asked";

/** Whether the rule says to ask now. Asks nothing. */
export async function shouldAskForOutsideAlerts(need: OutsideNeed): Promise<boolean> {
  const [p, asked] = await Promise.all([Notifications.getPermissionsAsync().catch(() => null), AsyncStorage.getItem(ASKED_KEY).catch(() => "unknown")]);
  const permission = p ? { status: p.status as "granted" | "denied" | "undetermined", granted: p.granted, canAskAgain: p.canAskAgain } : null;
  return asksForOutsideAlerts({ platform: Platform.OS, need, permission, askedBefore: asked !== null });
}

/**
 * Another primer is about to ask for notifications (a friend request, a notification switch): that counts as this
 * phone's one ask too, so a member who says no there is never asked again at the first rest or session. Android 13
 * and later still offers the prompt after one refusal, so without this it would ask twice.
 */
export async function markOutsideAlertsAsked(): Promise<void> {
  await AsyncStorage.setItem(ASKED_KEY, "1").catch(() => undefined);
}

let asking = false;

/**
 * The one-line primer, then the phone's own prompt, when the rule says to ask. Never waited on by the workout or the
 * session. `onGranted` runs once the phone allows notifications, to post what is showing now.
 */
export async function offerOutsideAlerts(need: OutsideNeed, words: { title: string; body: string }, onGranted: () => void): Promise<void> {
  if (asking) return;
  asking = true;
  try {
    if (!(await shouldAskForOutsideAlerts(need))) return;
    // Kept before anything shows, so the question never comes back, whatever the answer.
    await AsyncStorage.setItem(ASKED_KEY, "1").catch(() => undefined);
    const go = await new Promise<boolean>((resolve) =>
      Alert.alert(words.title, words.body, [
        { text: t("train:outsideApp.askNotNow"), style: "cancel", onPress: () => resolve(false) },
        { text: t("train:outsideApp.askAllow"), onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) }),
    );
    if (!go) return;
    const next = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    trackPrompt("notifications", next.granted);
    if (next.granted) onGranted();
  } catch {
    // Nothing to do: the timer and the session still show in the app.
  } finally {
    asking = false;
  }
}
