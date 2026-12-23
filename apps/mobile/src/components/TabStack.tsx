import { t } from "@/lib/i18n";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { router, Stack } from "expo-router";
import type { ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import { useGameState } from "@/data/queries";
import { fonts, space, useColours, useScheme } from "@/ui";
import { AvatarButton } from "./AvatarButton";
import { CoachButton } from "./CoachButton";
import { StreakBadge } from "./StreakBadge";

/**
 * The native stack inside each tab. On iOS the screen title is a large title that scrolls away with
 * the content and returns as a compact title in a glass bar (blur before iOS 26) that content
 * scrolls under. Android uses the standard native header.
 */
export function TabStack({ title, right, left }: { title: string; right?: () => ReactNode; /** The start of the tab's own header: the coach button when not given. */ left?: () => ReactNode }) {
  const c = useColours();
  const scheme = useScheme();
  const ios = Platform.OS === "ios";
  return (
    <Stack
      screenOptions={({ route }) => ({
        // The coach, at the start of the header on the tab itself (screens pushed on top keep their back button).
        ...(route.name === "index" ? { headerLeft: left ?? (() => <CoachButton />) } : {}),
        title,
        headerLargeTitleEnabled: ios,
        headerTransparent: ios,
        headerBlurEffect: ios && !isLiquidGlassAvailable() ? "systemChromeMaterial" : undefined,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerTintColor: c.text,
        headerStyle: ios ? undefined : { backgroundColor: c.bg },
        headerTitleStyle: { fontFamily: fonts.display, color: c.text },
        headerLargeTitleStyle: { fontFamily: fonts.display, color: c.text },
        headerRight: right ?? (() => <HeaderActions />),
        contentStyle: { backgroundColor: c.bg },
        // The app's theme, which may differ from the phone's: the bar's text must follow it.
        statusBarStyle: scheme === "dark" ? "light" : "dark",
        scrollEdgeEffects: { top: "soft", bottom: "soft" },
      })}
    />
  );
}

/**
 * Right side of every tab header: any extra items, then the streak and the avatar in one glass capsule (on iOS the
 * header item's own glass). The streak opens the streak sheet; the avatar opens Profile.
 */
export function HeaderActions({ children }: { children?: ReactNode }) {
  const game = useGameState();
  return <HeaderActionsView days={game.data?.streak_days ?? 0}>{children}</HeaderActionsView>;
}

/** HeaderActions as drawn, from given values: development previews pass made-up ones. */
export function HeaderActionsView({ days, initial, children }: { days: number; initial?: string; children?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      {children}
      <Pressable
        onPress={() => router.push("/streak")}
        accessibilityRole="button"
        accessibilityLabel={t("screens:components.tabStack.dayStreak", { days })}
        accessibilityHint={t("screens:components.tabStack.opensYourStreak")}
        hitSlop={4}
        style={({ pressed }) => [pressed && { opacity: 0.6 }]}
      >
        <StreakBadge days={days} bare />
      </Pressable>
      <AvatarButton {...(initial ? { initial } : {})} />
    </View>
  );
}
