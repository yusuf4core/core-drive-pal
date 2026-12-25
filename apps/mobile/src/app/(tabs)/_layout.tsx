import { t } from "@/lib/i18n";
import { LOG_BUTTON, LOG_BUTTON_LIFT, logButtonListBottom } from "@4core/core/display";
import { router, usePathname } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { I18nManager, Platform, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LogHex } from "@/components/CoreIcon";
import { crumbTabPress } from "@/lib/breadcrumbs";
import { useDisplay } from "@/lib/display";
import { PressableScale, useColours, useScheme } from "@/ui";
import { haptic } from "@/lib/haptics";
import { LogButtonRoom } from "@/ui/log-button-room";
import { useCustomExerciseSync } from "@/data/library";
import { useUnreadBadge } from "@/data/chats";
import { fuelTabTap, plusLogHref } from "@/lib/fuel-day";
import { FEATURES } from "@/lib/features";
import { useOnePress } from "@/lib/use-one-push";

type Icon = { outline: ImageSourcePropType; light: ImageSourcePropType; dark: ImageSourcePropType };

// Drawn by scripts/draw-icons.ts. Inactive icons are templates the tab bar tints; selected icons keep their own
// colours (a purple hexagon, white glyph), with a lighter purple for dark mode. Android uses the same files.
const ICONS: Record<"today" | "fuel" | "train" | "squad", Icon> = {
  today: { outline: require("../../../assets/icons/png/today.png"), light: require("../../../assets/icons/png/today-selected-light.png"), dark: require("../../../assets/icons/png/today-selected-dark.png") },
  fuel: { outline: require("../../../assets/icons/png/fuel.png"), light: require("../../../assets/icons/png/fuel-selected-light.png"), dark: require("../../../assets/icons/png/fuel-selected-dark.png") },
  train: { outline: require("../../../assets/icons/png/train.png"), light: require("../../../assets/icons/png/train-selected-light.png"), dark: require("../../../assets/icons/png/train-selected-dark.png") },
  squad: { outline: require("../../../assets/icons/png/squad.png"), light: require("../../../assets/icons/png/squad-selected-light.png"), dark: require("../../../assets/icons/png/squad-selected-dark.png") },
};
const RENDERING = { default: "template", selected: "original" } as const;

export default function TabsLayout() {
  const c = useColours();
  const scheme = useScheme();
  // The member's own exercises join the library, swap and add once signed in.
  useCustomExerciseSync();
  // Unread messages in chats that are not muted, live while the app is open.
  const unread = useUnreadBadge();
  const src = (icon: Icon) => ({ default: icon.outline, selected: icon[scheme] });
  // The window's safe area, here outside the tabs: each tab's own safe area also counts the tab bar.
  const insets = useSafeAreaInsets();
  const { logButtonSide } = useDisplay();
  const room = { bottom: logButtonListBottom(insets.bottom, Platform.OS === "android" ? "android" : "ios"), side: logButtonSide };

  return (
    <LogButtonRoom.Provider value={room}>
      {/* Keyed by theme: the glass bar keeps its old light or dark look when only the app's theme changes. */}
      <NativeTabs key={scheme} tintColor={c.accentText} minimizeBehavior="never" screenListeners={FEATURES.fuelPastDay ? pastDayTabListeners : ({ route }) => ({ tabPress: () => crumbTabPress(route.name) })}>
        <NativeTabs.Trigger name="(today)">
          <NativeTabs.Trigger.Icon src={src(ICONS.today)} renderingMode={RENDERING} />
          <NativeTabs.Trigger.Label>{t("screens:tabs.layout.today")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="fuel">
          <NativeTabs.Trigger.Icon src={src(ICONS.fuel)} renderingMode={RENDERING} />
          <NativeTabs.Trigger.Label>{t("screens:tabs.layout.fuel")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="train">
          <NativeTabs.Trigger.Icon src={src(ICONS.train)} renderingMode={RENDERING} />
          <NativeTabs.Trigger.Label>{t("screens:tabs.layout.train")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="squad">
          <NativeTabs.Trigger.Icon src={src(ICONS.squad)} renderingMode={RENDERING} />
          <NativeTabs.Trigger.Label>{t("screens:tabs.layout.squad")}</NativeTabs.Trigger.Label>
          {unread ? <NativeTabs.Trigger.Badge>{unread}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
      </NativeTabs>
      {/* Fuel past day: + Log says when it was opened from Fuel. With the feature off, exactly main's button. */}
      {FEATURES.fuelPastDay ? <PastDayLogButton /> : <LogButton onPress={() => router.push("/log")} />}
    </LogButtonRoom.Provider>
  );
}

/**
 * Tab taps with Fuel past day on: main's breadcrumb, and a second tap on Fuel (it was already in front) while it shows
 * an earlier day goes back to today (fuelTabTap). Off, the tabs use main's listener as it was.
 */
const pastDayTabListeners = ({ route, navigation }: { route: { name: string }; navigation: { isFocused: () => boolean } }) => ({
  tabPress: () => {
    crumbTabPress(route.name);
    if (route.name === "fuel") fuelTabTap(navigation.isFocused());
  },
});

/** + Log with Fuel past day on: reads the path only here, so the tabs layout does no more work than main with it off. */
function PastDayLogButton() {
  const pathname = usePathname();
  return <LogButton onPress={() => router.push(plusLogHref(pathname))} />;
}

// Native Tabs only separates the search tab, which carries a system Search title. So + Log is its own button
// that floats just above the bar, on the side the member picked in Display: a brand purple hexagon with a
// white plus.
function LogButton({ onPress }: { onPress: () => void }) {
  // Only while the tabs are in front, once per push: a tap during a screen sliding in over them opens nothing here.
  const once = useOnePress();
  const insets = useSafeAreaInsets();
  const c = useColours();
  const dark = useScheme() === "dark";
  const { logButtonSide } = useDisplay();
  // The member picks a physical side, so it stays there in a right-to-left language, where start is the right.
  const left = (logButtonSide === "left") !== I18nManager.isRTL;
  const bottom = insets.bottom + LOG_BUTTON_LIFT[Platform.OS === "android" ? "android" : "ios"];
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: "flex-end", alignItems: left ? "flex-start" : "flex-end" }]}>
      <PressableScale
        onPress={() => once(onPress)}
        onPressIn={haptic.tap}
        accessibilityRole="button"
        accessibilityLabel={t("screens:tabs.layout.log")}
        accessibilityHint={t("screens:tabs.layout.logFoodWaterSleepOr")}
        hitSlop={8}
        scale={0.92}
        style={[styles.button, { marginBottom: bottom }, left ? { marginStart: LOG_BUTTON.edge } : { marginEnd: LOG_BUTTON.edge }]}
      >
        <LogHex size={LOG_BUTTON.height} colour={c.accent} lift={dark ? { kind: "glow", colour: c.accentText } : { kind: "shadow" }} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { width: LOG_BUTTON.width, height: LOG_BUTTON.height },
});
