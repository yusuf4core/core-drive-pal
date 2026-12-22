// Development only: the Google and Apple sign-in buttons in every combination, to check light, dark, the smallest phone
// and the largest text without signing out and without switching Apple on. Open fourcore://dev/sign-in-buttons in a
// development build (add ?flow=web for Apple's drawn button, as on Android). Tapping does nothing: no sign-in starts.
import type { AppleFlow, SocialProvider } from "@4core/core/social-sign-in";
import { socialButtons } from "@4core/core/social-sign-in";
import { Redirect, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { SocialSignIn } from "@/components/SocialSignIn";
import { Screen, space, Text } from "@/ui";

const ids = { googleWebClientId: "preview", googleIosClientId: "preview" };

export default function SignInButtonsPreview() {
  const { flow } = useLocalSearchParams<{ flow?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  const platform = flow === "web" ? "android" : "ios";
  const appleFlow: AppleFlow = flow === "web" ? "web" : "native";
  const both = socialButtons({ platform, appleFlag: true, ...ids }).providers;
  const states: Array<{ title: string; providers: readonly SocialProvider[]; disabled?: boolean }> = [
    { title: "Apple and Google", providers: both },
    { title: "Apple only", providers: ["apple"] },
    { title: "Google only (as now, Apple off)", providers: socialButtons({ platform, appleFlag: false, ...ids }).providers },
    { title: "Neither: nothing shows", providers: [] },
    { title: "Both, before the box is ticked", providers: both, disabled: true },
  ];
  const nothing = async () => undefined;
  return (
    <Screen>
      {states.map((s) => (
        <View key={s.title} style={{ gap: space.md }}>
          <Text variant="caption" tone="muted">{s.title}</Text>
          <SocialSignIn onPress={nothing} disabled={s.disabled} preview={{ providers: s.providers, appleFlow }} />
        </View>
      ))}
    </Screen>
  );
}
