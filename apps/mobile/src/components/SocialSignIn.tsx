import { t } from "@/lib/i18n";
import type { AppleFlow, SocialProvider } from "@4core/core/social-sign-in";
import { requireOptionalNativeModule } from "expo";
import * as AppleAuthentication from "expo-apple-authentication";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { appleFlow as phoneAppleFlow, socialProviders } from "@/lib/social-sign-in";
import { brandMarks, radius, space, useColours, useScheme, Text } from "@/ui";

/** Both buttons are this tall, so Apple's and Google's match. */
const BUTTON_HEIGHT = 52;

/** Whether this build has Apple's native button. A development build made before the package was added has not. */
const appleNative = requireOptionalNativeModule("ExpoAppleAuthentication") !== null;

/** Google’s own four-colour G, as its sign-in branding asks. */
function GoogleMark({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path fill={brandMarks.google.red} d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill={brandMarks.google.blue} d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill={brandMarks.google.yellow} d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill={brandMarks.google.green} d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

/** Apple’s logo, for the button drawn where Apple’s own is not available (Android). */
function AppleMark({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <Svg width={size * 0.814} height={size} viewBox="0 0 814 1000" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path
        fill={color}
        d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z"
      />
    </Svg>
  );
}

type Props = {
  onPress: (provider: SocialProvider) => Promise<void>;
  disabled?: boolean;
  divider?: "before" | "after";
  /** Why the buttons are off, read by VoiceOver and TalkBack while `disabled` (the consent box on the account step). */
  disabledHint?: string;
  /** Development previews only: which buttons, in which order, and how Apple draws. The phone's own otherwise. */
  preview?: { providers: readonly SocialProvider[]; appleFlow: AppleFlow | null };
};

/** Continue with Apple and Google, in the order core gives (Apple first on iPhone). Hidden when neither is set up. */
export function SocialSignIn({ onPress, disabled = false, divider = "after", disabledHint, preview }: Props) {
  const c = useColours();
  const dark = useScheme() === "dark";
  const googleButton = brandMarks.google.button[dark ? "dark" : "light"];
  const appleButton = brandMarks.apple.button[dark ? "dark" : "light"];
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const providers = preview?.providers ?? socialProviders;
  const appleFlow = preview ? preview.appleFlow : phoneAppleFlow;
  if (providers.length === 0) return null;
  const off = disabled || busy !== null;
  const hint = disabled && disabledHint ? { accessibilityHint: disabledHint } : {};
  const run = async (p: SocialProvider) => {
    if (off) return;
    setBusy(p);
    try {
      await onPress(p);
    } finally {
      setBusy(null);
    }
  };
  const line = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      <View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
      <Text variant="caption" tone="muted">{t("screens:components.socialSignIn.or")}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
    </View>
  );
  // A pill the same size as Apple's own button: the drawn Apple button on Android, and Google everywhere.
  const pill = (p: SocialProvider, label: string, colours: { fill: string; text: string; border?: string }, mark: React.ReactNode) => (
    <Pressable
      key={p}
      onPress={() => void run(p)}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy: busy === p }}
      {...hint}
      style={({ pressed }) => [
        { minHeight: BUTTON_HEIGHT, borderRadius: radius.pill, borderWidth: colours.border ? 1 : 0, borderColor: colours.border, backgroundColor: colours.fill, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: space.md, paddingHorizontal: space.xxl },
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.45 },
      ]}
    >
      {busy === p ? <ActivityIndicator color={colours.text} /> : (
        <>
          {mark}
          {/* At the largest text sizes the label wraps to two balanced lines and the mark keeps its padding. */}
          <Text variant="bodyStrong" maxFontSizeMultiplier={1.6} style={{ color: colours.text, flexShrink: 1, textAlign: "center" }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
  const button = (p: SocialProvider) => {
    if (p === "google") return pill("google", t("screens:components.socialSignIn.continueWithGoogle"), googleButton, <GoogleMark />);
    const label = t("screens:components.socialSignIn.continueWithApple");
    // iPhone: Apple's own button, which Apple draws, labels and sizes text for. White on dark, black on light. The
    // wrapper is the one accessibility element, so VoiceOver says when it is dimmed and why; Apple's view inside is
    // hidden from it, and taps reach it only while it is on.
    if (appleFlow === "native" && appleNative) {
      return (
        <View
          key="apple"
          pointerEvents={off ? "none" : "auto"}
          style={{ opacity: disabled ? 0.45 : 1 }}
          accessible
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: off, busy: busy === "apple" }}
          {...hint}
          onAccessibilityTap={() => void run("apple")}
        >
          <AppleAuthentication.AppleAuthenticationButton
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={BUTTON_HEIGHT / 2}
            style={{ height: BUTTON_HEIGHT }}
            onPress={() => void run("apple")}
          />
        </View>
      );
    }
    return pill("apple", label, appleButton, <AppleMark color={appleButton.text} />);
  };
  return (
    <View style={{ gap: space.md }}>
      {divider === "before" ? line : null}
      {providers.map(button)}
      {divider === "after" ? line : null}
    </View>
  );
}
