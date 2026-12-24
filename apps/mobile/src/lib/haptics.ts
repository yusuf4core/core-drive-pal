import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { currentPrefs } from "./prefs";

// Haptics never block or fail a log: errors (such as the simulator, or haptics turned off) are ignored.
// Settings > Appearance can turn them off.
const on = () => Platform.OS !== "web" && currentPrefs().haptics;
const safe = (p: Promise<void>) => void p.catch(() => {});

export const haptic = {
  /** A light tap, for a quick log such as a glass of water. */
  tap: () => on() && safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Something was saved. */
  success: () => on() && safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Something was removed. */
  warning: () => on() && safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  selection: () => on() && safe(Haptics.selectionAsync()),
  /** A timed part changed (the intervals timer: go or rest). Firmer than a tap, so it is felt in a hand or pocket. */
  change: () => on() && safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
};
