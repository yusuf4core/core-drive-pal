import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button, Text, TextField } from "@/ui";

// Password reset by code, so it works whichever device the email is opened on. A correct code signs
// the member in for recovery, and the root layout then opens only the new password screen.
export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const address = email.trim().toLowerCase();

  const sendCode = async (): Promise<string | null> => {
    const { error } = await db.auth.resetPasswordForEmail(address);
    return error ? authMessage(error) : null;
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    const problem = await sendCode();
    setBusy(false);
    if (problem) setError(problem);
    else setSentAt(Date.now());
  };

  if (sentAt !== null) {
    return (
      <AuthLayout title={t("screens:auth.forgotPassword.checkYourEmail")}>
        <EmailCodeForm
          email={address}
          sentAt={sentAt}
          onResend={sendCode}
          onVerify={async (token) => {
            const { error } = await db.auth.verifyOtp({ email: address, token, type: "recovery" });
            if (error) return authMessage(error);
            router.replace("/reset-password");
            return null;
          }}
        />
        <Text variant="caption" tone="muted">{t("screens:auth.forgotPassword.ifThereSNoAccount")}</Text>
        <Button label={t("screens:auth.forgotPassword.useADifferentEmail")} variant="ghost" onPress={() => setSentAt(null)} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t("screens:auth.forgotPassword.resetPassword")} intro={t("screens:auth.forgotPassword.weLlEmailYouA")}>
      <TextField label={t("screens:auth.forgotPassword.email")} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" autoCorrect={false} textContentType="emailAddress" returnKeyType="send" onSubmitEditing={send} />
      {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
      <Button label={t("screens:auth.forgotPassword.sendCode")} onPress={send} loading={busy} disabled={!address} />
    </AuthLayout>
  );
}
