import { t } from "@/lib/i18n";
import { Trans } from "react-i18next";
import { Link, router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { socialSignInMessage, type SocialProvider } from "@4core/core/social-sign-in";
import { AuthLayout } from "@/components/AuthLayout";
import { SocialSignIn } from "@/components/SocialSignIn";
import { authMessage } from "@/lib/auth-errors";
import { useOnboarding } from "@/lib/onboarding";
import { continueWith } from "@/lib/social-sign-in";
import { db } from "@/lib/supabase";
import { Button, ErrorText, space, Text, TextField, useToast, useFieldChain } from "@/ui";

export default function SignInScreen() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const { update } = useOnboarding();

  // An existing account signs in, a password one with the same email included. A new one is kept and finishes onboarding.
  const social = async (provider: SocialProvider) => {
    setError(null);
    const r = await continueWith(provider);
    if (r.kind === "error") setError(r.message);
    else if (r.kind === "done" && r.step === "finish-profile") {
      // Kept and signed in: onboarding, from the date of birth, finishes the profile.
      toast(socialSignInMessage(r.step, provider) ?? "");
      update({ step: 1 });
      router.replace("/");
    }
  };

  const signIn = async () => {
    setBusy(true);
    setError(null);
    const { error } = await db.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) {
      setError(authMessage(error));
      setUnconfirmed(/email not confirmed/i.test(error.message));
    }
  };

  const resend = async () => {
    const address = email.trim().toLowerCase();
    const { error } = await db.auth.resend({ type: "signup", email: address });
    if (error) toast(authMessage(error), "error");
    else router.push({ pathname: "/confirm-email", params: { email: address } });
  };

  // Email, then password; Return on the password signs in.
  const field = useFieldChain(2, () => void signIn());
  return (
    <AuthLayout title={t("screens:auth.signIn.welcomeBack")} intro={t("screens:auth.signIn.signInTo4core")}>
      <SocialSignIn onPress={social} />
      <TextField label={t("screens:auth.signIn.email")} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" autoCorrect={false} textContentType="emailAddress" {...field(0)} />
      <TextField label={t("screens:auth.signIn.password")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" textContentType="password" {...field(1)} />
      {/* Cleared on every Sign in, so a wrong password is said each time it comes back. */}
      <ErrorText variant="body">{error}</ErrorText>
      <Button label={t("screens:auth.signIn.signIn")} onPress={signIn} loading={busy} disabled={!email || !password} />
      {unconfirmed ? <Button label={t("screens:auth.signIn.sendACodeToConfirm")} variant="secondary" onPress={resend} /> : null}
      <View style={{ gap: space.md, alignItems: "center", marginTop: space.sm }}>
        <Link href="/forgot-password">
          <Text variant="label" tone="accent">{t("screens:auth.signIn.forgotPassword")}</Text>
        </Link>
        <Text variant="label" tone="muted" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="link">
          <Trans i18nKey="screens:auth.signIn.newTo4coreGetStarted" components={{ link: <Text variant="label" tone="accent" /> }} />
        </Text>
      </View>
    </AuthLayout>
  );
}
