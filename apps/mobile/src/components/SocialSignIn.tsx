import { t } from "@/lib/i18n";
import type { SocialProvider } from "@4core/core/social-sign-in";
import * as AppleAuthentication from "expo-apple-authentication";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { appleAvailable, googleAvailable } from "@/lib/social-sign-in";
import { brandMarks, radius, space, useColours, useScheme, Text } from "@/ui";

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

/** Continue with Google (and Apple, once switched on). Hidden when neither is set up. */
export function SocialSignIn({ onPress, disabled = false, divider = "after" }: { onPress: (provider: SocialProvider) => Promise<void>; disabled?: boolean; divider?: "before" | "after" }) {
  const c = useColours();
  const dark = useScheme() === "dark";
  const googleButton = brandMarks.google.button[dark ? "dark" : "light"];
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  if (!googleAvailable && !appleAvailable) return null;
  const run = async (p: SocialProvider) => {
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
  return (
    <View style={{ gap: space.md }}>
      {divider === "before" ? line : null}
      {appleAvailable ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={26}
          style={{ height: 52, opacity: disabled ? 0.45 : 1 }}
          onPress={() => (disabled || busy ? undefined : void run("apple"))}
        />
      ) : null}
      {googleAvailable ? (
        <Pressable
          onPress={() => void run("google")}
          disabled={disabled || busy !== null}
          accessibilityRole="button"
          accessibilityLabel={t("screens:components.socialSignIn.continueWithGoogle")}
          accessibilityState={{ disabled: disabled || busy !== null, busy: busy === "google" }}
          style={({ pressed }) => [
            { minHeight: 52, borderRadius: radius.pill, borderWidth: 1, borderColor: googleButton.border, backgroundColor: googleButton.fill, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: space.md, paddingHorizontal: space.xxl },
            pressed && { opacity: 0.8 },
            disabled && { opacity: 0.45 },
          ]}
        >
          {busy === "google" ? <ActivityIndicator color={googleButton.text} /> : (
            <>
              <GoogleMark />
              <Text variant="bodyStrong" style={{ color: googleButton.text }}>{t("screens:components.socialSignIn.continueWithGoogle")}</Text>
            </>
          )}
        </Pressable>
      ) : null}
      {divider === "after" ? line : null}
    </View>
  );
}
