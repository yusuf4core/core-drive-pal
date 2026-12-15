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
      <AuthLayout title="Check your email">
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
        <Text variant="caption" tone="muted">If there’s no account for this email, no code is sent.</Text>
        <Button label="Use a different email" variant="ghost" onPress={() => setSentAt(null)} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Reset password" intro="We’ll email you a 6-digit code to choose a new one.">
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" autoCorrect={false} textContentType="emailAddress" returnKeyType="send" onSubmitEditing={send} />
      {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
      <Button label="Send code" onPress={send} loading={busy} disabled={!address} />
    </AuthLayout>
  );
}
