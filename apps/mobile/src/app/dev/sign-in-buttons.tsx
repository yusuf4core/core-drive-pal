// Development only: the Google and Apple sign-in buttons in every combination, to check light, dark, the smallest phone
// and the largest text without signing out and without switching Apple on. Open fourcore://dev/sign-in-buttons in a
// development build (add ?flow=web for Apple's drawn button, as on Android). It draws SocialButtons from made-up state,
// so tapping does nothing and no sign-in module is reached. On iPhone the real screen shows Apple's own button, which
// only a build with Apple on can draw; here Apple is the drawn button on both.
//
// Deleting an Apple account, without deleting anything: add ?show=confirm (the alert before Apple's sheet), and for
// the "delete anyway" alert ?show=cancelled (Apple's sheet closed), ?show=apple-failed or ?show=other-apple-id, with
// &flow=web for Android's words. The alert's words and buttons are drawn as a still card, in the order the alert lists them.
import type { AppleFlow, SocialProvider } from "@4core/core/social-sign-in";
import { deleteAnywayWords, socialButtons } from "@4core/core/social-sign-in";
import { Redirect, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { SocialButtons } from "@/components/SocialButtons";
import { t } from "@/lib/i18n";
import { Card, Screen, space, Text } from "@/ui";

const ids = { googleWebClientId: "preview", googleIosClientId: "preview", appleServicesId: "preview" };

/** The alert's words, as the account screen raises them, for the given ?show. Null for none. */
function alertWords(show: string | undefined, android: boolean): { title: string; body: string; buttons: string[] } | null {
  const cancel = t("screens:settings.account.cancel");
  if (show === "confirm") {
    return {
      title: t("screens:settings.account.deleteYourAccount"),
      body: `${t("screens:settings.account.thisDeletesYourWorkoutsFood")}\n\n${t("screens:settings.account.appleConfirmsNext")}`,
      buttons: [t("screens:settings.account.exportMyDataFirst"), cancel, t("screens:settings.account.delete")],
    };
  }
  if (show === "cancelled" || show === "apple-failed" || show === "other-apple-id") {
    const words = deleteAnywayWords(show === "apple-failed" ? "error" : show, android ? "android" : "ios");
    return { ...words, buttons: [t("screens:settings.account.tryAgainWithApple"), cancel, t("screens:settings.account.deleteAnyway")] };
  }
  return null;
}

export default function SignInButtonsPreview() {
  const { flow, show } = useLocalSearchParams<{ flow?: string; show?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  const android = flow === "web";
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
  const alert = alertWords(show, android);
  return (
    <Screen>
      {alert ? (
        <Card>
          <View style={{ gap: space.md }}>
            <Text variant="bodyStrong">{alert.title}</Text>
            <Text>{alert.body}</Text>
            {alert.buttons.map((b) => <Text key={b} variant="caption" tone="muted">{b}</Text>)}
          </View>
        </Card>
      ) : null}
      {states.map((s) => (
        <View key={s.title} style={{ gap: space.md }}>
          <Text variant="caption" tone="muted">{s.title}</Text>
          <SocialButtons onPress={nothing} disabled={s.disabled} disabledHint={t("screens:onboarding.steps.tickTheFirstBoxTo")} providers={s.providers} appleFlow={appleFlow} />
        </View>
      ))}
    </Screen>
  );
}
