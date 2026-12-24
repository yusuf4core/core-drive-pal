import { t as tx } from "@/lib/i18n";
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
  // Raised on every Save, so the same error is said again.
  const [attempt, setAttempt] = useState(0);

  const save = async () => {
    setAttempt((n) => n + 1);
    if (password.length < PASSWORD_MIN_LENGTH) return setError(tx("errors:password.atLeast", { count: PASSWORD_MIN_LENGTH }));
    setBusy(true);
    const { error } = await db.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(authMessage(error));
    toast(tx("screens:app.resetPassword.passwordUpdated"));
    endRecovery();
    router.replace("/");
  };

  return (
    <AuthLayout title={tx("screens:app.resetPassword.newPassword")} intro={tx("screens:app.resetPassword.chooseANewPasswordFor")} back={false}>
      <TextField label={tx("screens:app.resetPassword.newPassword")} value={password} onChangeText={(t) => { setPassword(t); setError(null); }} error={error} attempt={attempt} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword" passwordRules="minlength: 8;" returnKeyType="go" onSubmitEditing={save} />
      <Button label={tx("screens:app.resetPassword.savePassword")} onPress={save} loading={busy} />
    </AuthLayout>
  );
}
