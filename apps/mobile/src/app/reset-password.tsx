import { PASSWORD_MIN_LENGTH } from "@4core/core/signup";
import { router } from "expo-router";
import { useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { useAuth } from "@/lib/auth";
import { authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button, TextField, useToast } from "@/ui";

export default function ResetPasswordScreen() {
  const toast = useToast();
  const { endRecovery } = useAuth();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (password.length < PASSWORD_MIN_LENGTH) return setError(`Use at least ${PASSWORD_MIN_LENGTH} characters.`);
    setBusy(true);
    const { error } = await db.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(authMessage(error));
    toast("Password updated.");
    endRecovery();
    router.replace("/");
  };

  return (
    <AuthLayout title="New password" intro="Choose a new password for 4Core." back={false}>
      <TextField label="New password" value={password} onChangeText={(t) => { setPassword(t); setError(null); }} error={error} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword" passwordRules="minlength: 8;" returnKeyType="go" onSubmitEditing={save} />
      <Button label="Save password" onPress={save} loading={busy} />
    </AuthLayout>
  );
}
