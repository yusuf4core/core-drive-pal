// Development only: the Today title with a fixed time and name, in the same native large title as Today, to check
// the long-name fallback in light, dark and at every text size without an account. Open in a development build:
// fourcore://dev/greeting?name=Alexandria&hour=13 (defaults: Alexandria at 13:00).
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";
import { GreetingTitle } from "@/components/today/GreetingTitle";
import { fonts, Screen, Text, useColours } from "@/ui";

export default function GreetingPreview() {
  const c = useColours();
  const params = useLocalSearchParams<{ name?: string; hour?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  const name = params.name ?? "Alexandria";
  const hour = Number(params.hour ?? 13);
  const now = new Date(2026, 11, 17, Number.isFinite(hour) ? hour : 13, 0);
  const ios = Platform.OS === "ios";
  return (
    <Screen nativeHeader>
      <Stack.Screen
        options={{
          headerShown: true,
          headerLargeTitleEnabled: ios,
          headerTransparent: ios,
          headerShadowVisible: false,
          headerLargeTitleShadowVisible: false,
          headerTintColor: c.text,
          headerBackButtonDisplayMode: "minimal",
          headerTitleStyle: { fontFamily: fonts.display, color: c.text },
          headerLargeTitleStyle: { fontFamily: fonts.display, color: c.text },
          contentStyle: { backgroundColor: c.bg },
        }}
      />
      <GreetingTitle firstName={name} now={now} />
      <Text variant="label" tone="muted">Preview: {name}, {String(now.getHours()).padStart(2, "0")}:00</Text>
    </Screen>
  );
}
