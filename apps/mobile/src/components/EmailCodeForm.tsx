import { t } from "@/lib/i18n";
import { codeSentLine, isCompleteEmailCode, resendLabel, resendSecondsLeft } from "@4core/core/email-code";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { ErrorText, space, Text, useColours } from "@/ui";
import { CodeField } from "./CodeField";

type Props = {
  email: string;
  /** Checks the code. Resolves to an error message, or null once it is accepted. */
  onVerify: (code: string) => Promise<string | null>;
  /** Sends a new code. Resolves to an error message, or null once it is sent. */
  onResend: () => Promise<string | null>;
  /** When the last email went, for the resend wait. Null when not known. */
  sentAt: number | null;
  /** The line above the boxes, when “We sent a code to …” is not enough (which of two inboxes). */
  intro?: string;
};

/** "We sent a 6-digit code to …", the code boxes and Resend with a wait between emails. */
export function EmailCodeForm({ email, onVerify, onResend, sentAt: initialSentAt, intro }: Props) {
  const c = useColours();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [sentAt, setSentAt] = useState(initialSentAt);
  const [now, setNow] = useState(Date.now());
  const [note, setNote] = useState<string | null>(null);
  const wait = resendSecondsLeft(sentAt, now);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [wait]);

  const verify = useCallback(
    async (value: string) => {
      if (!isCompleteEmailCode(value) || checking) return;
      setChecking(true);
      setError(null);
      const problem = await onVerify(value);
      setChecking(false);
      if (problem) setError(problem);
    },
    [checking, onVerify],
  );

  const resend = async () => {
    if (wait > 0) return;
    setError(null);
    setNote(null);
    const problem = await onResend();
    if (problem) return setError(problem);
    setSentAt(Date.now());
    setNow(Date.now());
    setCode("");
    setNote(t("screens:components.emailCodeForm.newCodeSentCheckYour"));
  };

  return (
    <View style={{ gap: space.lg }}>
      <Text tone="muted">{intro ?? codeSentLine(email)}</Text>
      <CodeField
        value={code}
        onChange={(v) => {
          setCode(v);
          setError(null);
        }}
        onComplete={verify}
        error={!!error}
        editable={!checking}
      />
      <View style={{ minHeight: 24, alignItems: "center", justifyContent: "center" }}>
        {checking ? (
          <ActivityIndicator color={c.accentText} />
        ) : note && !error ? (
          <Text tone="muted" align="center" accessibilityLiveRegion="polite">{note}</Text>
        ) : null}
        {/* Always mounted, so its Android live region is there before a wrong code comes back. */}
        <ErrorText variant="body" style={{ textAlign: "center" }}>{checking ? null : error}</ErrorText>
      </View>
      <Pressable
        onPress={resend}
        disabled={wait > 0}
        accessibilityRole="button"
        accessibilityState={{ disabled: wait > 0 }}
        style={({ pressed }) => [{ minHeight: 44, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.6 }]}
      >
        <Text variant="bodyStrong" tone={wait > 0 ? "muted" : "accent"} align="center">{resendLabel(wait)}</Text>
      </Pressable>
    </View>
  );
}
