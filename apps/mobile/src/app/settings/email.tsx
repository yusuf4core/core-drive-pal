// Change email, with codes and nothing to click. A code goes to the new address and, when Supabase's Secure email
// change is on, another to the current address. The email changes only once every code is in, so after each code the
// account is read again, and “Email changed” shows only when it has (afterEmailChangeCode in core).
import { t as tx } from "@/lib/i18n";
import { verifyEmailChangeCode } from "@4core/api";
import { afterEmailChangeCode, afterEmailChangeResend, emailChangeCodeAddress, emailChangeCodeLine } from "@4core/core/email-change";
import { router } from "expo-router";
import { useState } from "react";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { useAuth } from "@/lib/auth";
import { authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button, ChevronLeft, Header, IconButton, Screen, space, Text, TextField, useColours, useToast } from "@/ui";

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export default function EmailScreen() {
  const c = useColours();
  const toast = useToast();
  const signedInAs = useAuth().session?.user.email ?? "";
  // The address before the change, kept: the session's email changes once the change is done.
  const [current] = useState(signedInAs);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"enter" | "new-code" | "old-code">("enter");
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
    if (problem) return setError(problem);
    setStep("new-code");
  };
  const verify = (codeStep: "new-code" | "old-code") => async (code: string): Promise<string | null> => {
    try {
      const { emailNow } = await verifyEmailChangeCode(db, emailChangeCodeAddress(codeStep, { current, newEmail: next }), code);
      const after = afterEmailChangeCode({ step: codeStep, emailNow, newEmail: next });
      if (after === "old-code") {
        setStep("old-code");
        return null;
      }
      if (after === "not-changed") return tx("screens:settings.email.notChangedYet");
      toast(tx("screens:settings.email.emailChanged"));
      router.back();
      return null;
    } catch (e) {
      return authMessage(e instanceof Error ? e : null);
    }
  };
  // New codes go to every address, so both must be entered again.
  const resend = async (): Promise<string | null> => {
    const problem = await send();
    if (!problem) setStep(afterEmailChangeResend());
    return problem;
  };

  return (
    <Screen header={<Header title={tx("screens:settings.email.email")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={tx("screens:settings.email.back")} onPress={() => router.back()} />} />}>
      {step === "enter" ? (
        <>
          <Text tone="muted">{tx("screens:settings.email.now", { current })}</Text>
          <TextField label={tx("screens:settings.email.newEmail")} value={email} onChangeText={(t) => { setEmail(t); setError(null); }} error={error} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" returnKeyType="send" onSubmitEditing={() => void start()} />
          <Button label={tx("screens:settings.email.sendCode")} onPress={() => void start()} loading={busy} disabled={!email.trim()} />
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{tx("screens:settings.email.weSendA6Digit")}</Text>
        </>
      ) : (
        // Keyed by step: the old address's code starts with empty boxes.
        <EmailCodeForm
          key={step}
          email={emailChangeCodeAddress(step, { current, newEmail: next })}
          intro={emailChangeCodeLine(step, { current, newEmail: next })}
          sentAt={sentAt}
          onVerify={verify(step)}
          onResend={resend}
        />
      )}
    </Screen>
  );
}
