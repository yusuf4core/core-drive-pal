import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Stack } from "expo-router";
import type { ReactNode } from "react";
import { Platform, View } from "react-native";
import { fonts, space, useColours } from "@/ui";
import { AvatarButton } from "./AvatarButton";

/**
 * The native stack inside each tab. On iOS the screen title is a large title that scrolls away with
 * the content and returns as a compact title in a glass bar (blur before iOS 26) that content
 * scrolls under. Android uses the standard native header.
 */
export function TabStack({ title, right }: { title: string; right?: () => ReactNode }) {
  const c = useColours();
  const ios = Platform.OS === "ios";
  return (
    <Stack
      screenOptions={{
        title,
        headerLargeTitleEnabled: ios,
        headerTransparent: ios,
        headerBlurEffect: ios && !isLiquidGlassAvailable() ? "systemChromeMaterial" : undefined,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerTintColor: c.accentText,
        headerStyle: ios ? undefined : { backgroundColor: c.bg },
        headerTitleStyle: { fontFamily: fonts.display, color: c.text },
        headerLargeTitleStyle: { fontFamily: fonts.display, color: c.text },
        headerRight: right ?? (() => <AvatarButton />),
        contentStyle: { backgroundColor: c.bg },
        scrollEdgeEffects: { top: "soft", bottom: "soft" },
      }}
    />
  );
}

/** Right side of a tab header: any extra items, then the avatar. */
export function HeaderActions({ children }: { children?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      {children}
      <AvatarButton />
    </View>
  );
}
