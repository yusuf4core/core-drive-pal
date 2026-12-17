// Change or set a password: a 6-digit code to their email proves it's them, then the new password is saved.
import { t as tx } from "@/lib/i18n";
import { PASSWORD_MIN_LENGTH } from "@4core/core/signup";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { useAuth } from "@/lib/auth";
import { authMessage } from "@/lib/auth-errors";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { Button, Header, IconButton, Screen, Text, TextField, space, useColours, useToast } from "@/ui";

export default function PasswordScreen() {
  const c = useColours();
  const toast = useToast();
  const email = useAuth().session?.user.email ?? "";
  const [password, setPassword] = useState("");
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (): Promise<string | null> => {
    const { error } = await db.auth.reauthenticate();
    if (error) return authMessage(error);
    setSentAt(Date.now());
    return null;
  };
  const start = async () => {
    if (password.length < PASSWORD_MIN_LENGTH) return setError(tx("errors:password.atLeast", { count: PASSWORD_MIN_LENGTH }));
    setBusy(true);
    const problem = await send();
    setBusy(false);
    if (problem) setError(problem);
  };
  const verify = async (code: string): Promise<string | null> => {
    const { error } = await db.auth.updateUser({ password, nonce: code });
    if (error) return authMessage(error);
    haptic.success();
    toast(tx("screens:settings.password.passwordSaved"));
    router.back();
    return null;
  };

  return (
    <Screen header={<Header title={tx("screens:settings.password.password")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={tx("screens:settings.password.back")} onPress={() => router.back()} />} />}>
      {sentAt === null ? (
        <>
          <TextField label={tx("screens:settings.password.newPassword")} value={password} onChangeText={(t) => { setPassword(t); setError(null); }} error={error} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword" passwordRules="minlength: 8;" returnKeyType="go" onSubmitEditing={() => void start()} />
          <Button label={tx("screens:settings.password.continue")} onPress={() => void start()} loading={busy} disabled={!password} />
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{tx("screens:settings.password.weSendA6Digit")}</Text>
        </>
      ) : (
        <EmailCodeForm email={email} sentAt={sentAt} onVerify={verify} onResend={send} />
      )}
    </Screen>
  );
}
