import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

// Haptics never block or fail a log: errors (such as the simulator, or haptics turned off) are ignored.
const safe = (p: Promise<void>) => void p.catch(() => {});

export const haptic = {
  /** A light tap, for a quick log such as a glass of water. */
  tap: () => Platform.OS !== "web" && safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Something was saved. */
  success: () => Platform.OS !== "web" && safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Something was removed. */
  warning: () => Platform.OS !== "web" && safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  selection: () => Platform.OS !== "web" && safe(Haptics.selectionAsync()),
};
