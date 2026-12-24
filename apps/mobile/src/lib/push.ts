// Push notifications on the phone: asking for permission (only when the member turns a notification on or accepts a
// friend request, after a one-line primer), keeping this phone's Expo push token on the account, forgetting it on
// sign-out, and opening the right screen when a push is tapped. What may be sent, and when, is decided on the server
// (packages/core/src/push.ts, run by the push-send edge function).
import { registerDevice, sendTestPush, togetherSessionOpen, unregisterDevice } from "@4core/api";
import type { PushPermission } from "@4core/core/coach-push";
import { isPushPath, primerKey, type PushAskReason } from "@4core/core/push";
import type { NotificationType } from "@4core/core/preferences";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Alert, AppState, Platform } from "react-native";
import { trackPrompt } from "./analytics";
import { crumb } from "./breadcrumbs";
import { t } from "./i18n";
import { markOutsideAlertsAsked } from "./outside-alerts";
import { pushTokenGate } from "./push-token-gate";
import { openSquadPush } from "./squad-section";
import { appVersion } from "./support";
import { db } from "./supabase";

const TOKEN_KEY = "fourcore-push-token";
const native = Platform.OS === "ios" || Platform.OS === "android";

/** Android shows pushes in a channel. Made once; the push-send function names it. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", { name: t("notifications:push.channel"), importance: Notifications.AndroidImportance.HIGH }).catch(() => undefined);
}

/** The Expo push token for this phone, or null (simulator without push, no project id, no permission). */
async function currentToken(): Promise<string | null> {
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  if (!native || !projectId) return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (error) {
    crumb("push:token-failed", { message: error instanceof Error ? error.message : String(error) });
    return null;
  }
}

/** Saves this phone's token on the signed-in account, replacing the one it had before if it changed. */
export async function registerThisPhone(token?: string): Promise<void> {
  if (!native) return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  await ensureChannel();
  const now = token ?? (await currentToken());
  if (!now) return;
  const before = await AsyncStorage.getItem(TOKEN_KEY);
  await registerDevice(db, now, Platform.OS as "ios" | "android", appVersion(), before && before !== now ? before : null);
  await AsyncStorage.setItem(TOKEN_KEY, now);
}

/** Sign-out: this phone stops getting the member's pushes. Before the session goes, while the call is still theirs. */
export async function forgetThisPhone(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token) return;
  await unregisterDevice(db, token).catch(() => undefined);
  await AsyncStorage.removeItem(TOKEN_KEY);
}

/** The phone's own state, for the account going: the server removes its rows with the account. */
export async function clearThisPhone(): Promise<void> {
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => undefined);
}

/**
 * Asks for permission to send pushes, the first time it matters: a one-line primer, then the phone's own prompt. Does
 * nothing once allowed (beyond making sure the token is saved) or once the phone will not ask again.
 */
export async function askForPush(reason: PushAskReason = "friends", type?: NotificationType): Promise<boolean> {
  if (!native) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    void registerThisPhone().catch(() => undefined);
    return true;
  }
  if (!current.canAskAgain) return false;
  // This phone's one ask, for the rest timer and sessions too: whatever the answer, they never ask again.
  await markOutsideAlertsAsked();
  const go = await new Promise<boolean>((resolve) =>
    Alert.alert(t("notifications:primer.title"), t(primerKey(reason, type)), [
      { text: t("notifications:primer.notNow"), style: "cancel", onPress: () => resolve(false) },
      { text: t("notifications:primer.allow"), onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
  if (!go) return false;
  const next = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  trackPrompt("notifications", next.granted);
  if (next.granted) await registerThisPhone().catch(() => undefined);
  return next.granted;
}

/** Development builds: asks for permission if needed, saves the token, then queues a test push to yourself. */
export async function sendMeATestPush(): Promise<boolean> {
  if (!(await askForPush())) return false;
  try {
    await registerThisPhone();
    await sendTestPush(db);
    return true;
  } catch {
    return false;
  }
}

/**
 * askForPush for a coach push switch (Morning plan, Workout reminders, Streak at risk): the same one-line primer and
 * the phone's own prompt, with a line about the coach rather than friends.
 */
export async function askForCoachPush(): Promise<boolean> {
  if (!native) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    void registerThisPhone().catch(() => undefined);
    return true;
  }
  if (!current.canAskAgain) return false;
  // This phone's one ask, for the rest timer and sessions too: whatever the answer, they never ask again.
  await markOutsideAlertsAsked();
  const go = await new Promise<boolean>((resolve) =>
    Alert.alert(t("notifications:primer.title"), t("notifications:coach.primer"), [
      { text: t("notifications:primer.notNow"), style: "cancel", onPress: () => resolve(false) },
      { text: t("notifications:primer.allow"), onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
  if (!go) return false;
  const next = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  trackPrompt("notifications", next.granted);
  if (next.granted) await registerThisPhone().catch(() => undefined);
  return next.granted;
}

/**
 * A coach push's screen (the session, or + Log): both are root screens, so they open straight over whichever tab is
 * showing, in one move, and closing them leaves the member there.
 */
const isCoachScreen = (path: string) => path.startsWith("/session/") || path === "/log";

/**
 * The phone's push permission, read now, again whenever the screen comes back into focus, and when the app comes
 * back from the phone's Settings. Null until read, or off a phone.
 */
export function usePushPermission(): { permission: PushPermission; recheck: () => void } {
  const [permission, setPermission] = useState<PushPermission>(null);
  const read = useCallback(() => {
    if (!native) return;
    void Notifications.getPermissionsAsync().then((p) => setPermission({ granted: p.granted, canAskAgain: p.canAskAgain })).catch(() => undefined);
  }, []);
  useFocusEffect(read);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") read();
    });
    return () => sub.remove();
  }, [read]);
  return { permission, recheck: read };
}

// A tapped push waits here until the member is on the tabs (the launch checks come first), then opens once.
let pending: string | null = null;
const listeners = new Set<() => void>();
const setPending = (path: string | null) => {
  pending = path;
  for (const l of listeners) l();
};
const usePending = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => pending);

function tapped(response: Notifications.NotificationResponse | null) {
  const url = response?.notification.request.content.data?.["url"];
  if (!isPushPath(url)) return;
  crumb("push:tap", { path: url.split("?")[0] });
  setPending(url);
}

/** Opens a train together push: the session if it is still on, else the Train together screen with a note. */
export async function openTogether(path: string): Promise<void> {
  const query = new URLSearchParams(path.split("?")[1] ?? "");
  const session = query.get("session");
  const open = session ? await togetherSessionOpen(db, session).catch(() => true) : true;
  if (!open) return router.push({ pathname: "/together", params: { ended: "1" } });
  if (path.startsWith("/together/join")) return router.push({ pathname: "/together/join", params: { code: query.get("code") ?? "" } });
  router.push("/together");
}

/**
 * The root layout's part: keeps the token current while signed in, and opens tapped pushes once the member is on the
 * tabs. A push that opened the app from closed is picked up too.
 */
export function usePush(signedIn: boolean, onTabs: boolean): void {
  useEffect(() => {
    if (!signedIn || !native) return;
    void registerThisPhone().catch(() => undefined);
    // Asking for the token fires this listener again, so only a device token not seen before registers.
    const isNew = pushTokenGate();
    const changed = Notifications.addPushTokenListener((token) => {
      if (isNew(String(token.data))) void registerThisPhone().catch(() => undefined);
    });
    return () => changed.remove();
  }, [signedIn]);

  useEffect(() => {
    if (!native) return;
    void Notifications.getLastNotificationResponseAsync().then((r) => {
      tapped(r);
      void Notifications.clearLastNotificationResponseAsync?.().catch(() => undefined);
    }).catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(tapped);
    return () => sub.remove();
  }, []);

  const path = usePending();
  useEffect(() => {
    if (!path || !onTabs || !signedIn) return;
    setPending(null);
    if (path.startsWith("/together")) {
      void openTogether(path);
      return;
    }
    if (isCoachScreen(path)) {
      router.push(path as never);
      return;
    }
    // A Squad section asked for directly, only behind its flag (lib/squad-section.ts). With the flag off it does nothing.
    if (openSquadPush(path)) return;
    const [pathname, query] = path.split("?");
    const params = Object.fromEntries(new URLSearchParams(query ?? ""));
    if (pathname === "/" || pathname === "/squad") {
      router.navigate({ pathname: pathname === "/" ? "/" : "/squad", params });
      return;
    }
    // The weekly recap and Wrapped open over the tabs; closing them goes back to where the member was.
    if (pathname === "/recap" || pathname === "/wrapped") {
      router.push(pathname);
      return;
    }
    // Squad beneath it, so closing the screen leaves somewhere to be.
    router.navigate("/squad");
    setTimeout(() => router.push(path as never), 400);
  }, [path, onTabs, signedIn]);
}
