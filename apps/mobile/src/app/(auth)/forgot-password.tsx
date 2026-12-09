import { router } from "expo-router";
import { useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { AUTH_REDIRECT_URL, authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button, Text, TextField } from "@/ui";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setError(null);
    const { error } = await db.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: AUTH_REDIRECT_URL });
    setBusy(false);
    if (error) setError(authMessage(error));
    else setSent(true);
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email" intro={`If ${email.trim().toLowerCase()} has an account, we sent a link to reset your password. Open it on this phone.`}>
        <Button label="Back to sign in" variant="secondary" onPress={() => router.replace("/sign-in")} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Reset password" intro="We will email you a link to choose a new one.">
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" onSubmitEditing={send} />
      {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
      <Button label="Send link" onPress={send} loading={busy} disabled={!email.trim()} />
    </AuthLayout>
  );
}
