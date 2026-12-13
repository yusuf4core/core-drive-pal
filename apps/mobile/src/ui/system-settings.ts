// The phone's accessibility settings that change how the app draws, kept up to date while it is open: Bold Text,
// Increase Contrast (iOS calls it Darker System Colors), and whether VoiceOver or TalkBack is on.
import { useSyncExternalStore } from "react";
import { AccessibilityInfo, Platform } from "react-native";

type Setting = { value: boolean; listeners: Set<() => void> };

type BooleanEvent = "boldTextChanged" | "darkerSystemColorsChanged" | "highTextContrastChanged" | "screenReaderChanged";

function watch(read: () => Promise<boolean>, event: BooleanEvent): Setting {
  const setting: Setting = { value: false, listeners: new Set() };
  const set = (next: boolean) => {
    if (next === setting.value) return;
    setting.value = next;
    for (const l of setting.listeners) l();
  };
  void read().then(set).catch(() => undefined);
  AccessibilityInfo.addEventListener(event, set);
  return setting;
}

const ios = Platform.OS === "ios";
const bold = watch(() => (ios ? AccessibilityInfo.isBoldTextEnabled() : Promise.resolve(false)), "boldTextChanged");
const contrast = watch(
  () => (ios ? AccessibilityInfo.isDarkerSystemColorsEnabled() : AccessibilityInfo.isHighTextContrastEnabled()),
  ios ? "darkerSystemColorsChanged" : "highTextContrastChanged",
);
const reader = watch(() => AccessibilityInfo.isScreenReaderEnabled(), "screenReaderChanged");

const use = (s: Setting) =>
  useSyncExternalStore(
    (l) => {
      s.listeners.add(l);
      return () => s.listeners.delete(l);
    },
    () => s.value,
  );

export const useBoldText = (): boolean => use(bold);
export const useIncreaseContrast = (): boolean => use(contrast);
export const useScreenReader = (): boolean => use(reader);
