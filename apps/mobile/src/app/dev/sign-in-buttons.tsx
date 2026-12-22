// Development only: the Google and Apple sign-in buttons in every combination, to check light, dark, the smallest phone
// and the largest text without signing out and without switching Apple on. Open fourcore://dev/sign-in-buttons in a
// development build (add ?flow=web for Apple's drawn button, as on Android). Tapping does nothing: no sign-in starts.
//
// Deleting an Apple account, without deleting anything: add ?show=confirm (the alert before Apple's sheet),
// ?show=cancelled (after closing Apple's sheet) or ?show=apple-failed (Apple failed: delete anyway), with &flow=web for
// Android's words. The buttons in these alerts do nothing.
import type { AppleFlow, SocialProvider } from "@4core/core/social-sign-in";
import { socialButtons } from "@4core/core/social-sign-in";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { Alert, View } from "react-native";
import { SocialSignIn } from "@/components/SocialSignIn";
import { t } from "@/lib/i18n";
import { Screen, space, Text, useToast } from "@/ui";

const ids = { googleWebClientId: "preview", googleIosClientId: "preview", appleServicesId: "preview" };

export default function SignInButtonsPreview() {
  const { flow, show } = useLocalSearchParams<{ flow?: string; show?: string }>();
  const toast = useToast();
  const android = flow === "web";
  useEffect(() => {
    if (!__DEV__) return;
    const cancel = { text: t("screens:settings.account.cancel"), style: "cancel" as const };
    if (show === "confirm") {
      Alert.alert(t("screens:settings.account.deleteYourAccount"), `${t("screens:settings.account.thisDeletesYourWorkoutsFood")}\n\n${t("screens:settings.account.appleConfirmsNext")}`, [
        { text: t("screens:settings.account.exportMyDataFirst") },
        cancel,
        { text: t("screens:settings.account.delete"), style: "destructive" },
      ]);
    } else if (show === "cancelled") {
      toast(t("screens:settings.account.notDeletedConfirmWithApple"), "error");
    } else if (show === "apple-failed") {
      Alert.alert(t("screens:settings.account.appleDidNotConfirm"), t(android ? "screens:settings.account.deleteAnywayAndroid" : "screens:settings.account.deleteAnywayIos"), [cancel, { text: t("screens:settings.account.deleteAnyway"), style: "destructive" }]);
    }
  }, [show, android, toast]);
  if (!__DEV__) return <Redirect href="/" />;
  const platform = android ? "android" : "ios";
  const appleFlow: AppleFlow = android ? "web" : "native";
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
          <SocialSignIn onPress={nothing} disabled={s.disabled} disabledHint={t("screens:onboarding.steps.tickTheFirstBoxTo")} preview={{ providers: s.providers, appleFlow }} />
        </View>
      ))}
    </Screen>
  );
}
