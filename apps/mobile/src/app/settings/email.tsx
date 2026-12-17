// Change email: a 6-digit code goes to the new address, and the change is made once it's entered.
import { t as tx } from "@/lib/i18n";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { useAuth } from "@/lib/auth";
import { authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button, Header, IconButton, Screen, Text, TextField, space, useColours, useToast } from "@/ui";

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export default function EmailScreen() {
  const c = useColours();
  const toast = useToast();
  const current = useAuth().session?.user.email ?? "";
  const [email, setEmail] = useState("");
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = email.trim().toLowerCase();

  const send = async (): Promise<string | null> => {
    const { error } = await db.auth.updateUser({ email: next });
    if (error) return authMessage(error);
    setSentAt(Date.now());
    return null;
  };
  const start = async () => {
    if (!looksLikeEmail(next)) return setError(tx("errors:settings.email.enterAnEmail"));
    if (next === current.toLowerCase()) return setError(tx("errors:settings.email.alreadyYourEmail"));
    setBusy(true);
    const problem = await send();
    setBusy(false);
    if (problem) setError(problem);
  };
  const verify = async (code: string): Promise<string | null> => {
    const { error } = await db.auth.verifyOtp({ email: next, token: code, type: "email_change" });
    if (error) return authMessage(error);
    toast(tx("screens:settings.email.emailChanged"));
    router.back();
    return null;
  };

  return (
    <Screen header={<Header title={tx("screens:settings.email.email")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={tx("screens:settings.email.back")} onPress={() => router.back()} />} />}>
      {sentAt === null ? (
        <>
          <Text tone="muted">{tx("screens:settings.email.now", { current })}</Text>
          <TextField label={tx("screens:settings.email.newEmail")} value={email} onChangeText={(t) => { setEmail(t); setError(null); }} error={error} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" returnKeyType="send" onSubmitEditing={() => void start()} />
          <Button label={tx("screens:settings.email.sendCode")} onPress={() => void start()} loading={busy} disabled={!email.trim()} />
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{tx("screens:settings.email.weSendA6Digit")}</Text>
        </>
      ) : (
        <EmailCodeForm email={next} sentAt={sentAt} onVerify={verify} onResend={send} />
      )}
    </Screen>
  );
}
