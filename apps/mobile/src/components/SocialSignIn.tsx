// The sign-in part of Continue with Apple and Google: the phone's own buttons and Apple's native button. The drawing is
// SocialButtons, which development previews use directly.
import type { SocialProvider } from "@4core/core/social-sign-in";
import { requireOptionalNativeModule } from "expo";
import * as AppleAuthentication from "expo-apple-authentication";
import { appleFlow, socialProviders } from "@/lib/social-sign-in";
import { SOCIAL_BUTTON_HEIGHT, SocialButtons, type AppleNativeButton } from "./SocialButtons";

/** Whether this build has Apple's native button. A development build made before the package was added has not. */
const appleNative = requireOptionalNativeModule("ExpoAppleAuthentication") !== null;

const appleButton: AppleNativeButton = ({ dark, onPress }) => (
  <AppleAuthentication.AppleAuthenticationButton
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
    buttonStyle={dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
    cornerRadius={SOCIAL_BUTTON_HEIGHT / 2}
    style={{ height: SOCIAL_BUTTON_HEIGHT }}
    onPress={onPress}
  />
);

type Props = {
  onPress: (provider: SocialProvider) => Promise<void>;
  disabled?: boolean;
  divider?: "before" | "after";
  /** Why the buttons are off, read by VoiceOver and TalkBack while `disabled` (the consent box on the account step). */
  disabledHint?: string;
};

/** Continue with Apple and Google, in the order core gives (Apple first on iPhone). Hidden when neither is set up. */
export function SocialSignIn(props: Props) {
  return <SocialButtons {...props} providers={socialProviders} appleFlow={appleFlow} appleNative={appleNative ? appleButton : undefined} />;
}
