import { emailLinkType } from "@4core/core/email-code";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { AuthLayout } from "@/components/AuthLayout";
import { authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button, Text, useColours } from "@/ui";

/**
 * https://app.4corefuel.com/auth/confirm: the button in sign-up and password reset emails. With the
 * app installed, iOS opens it here as a universal link; otherwise the web page explains the code.
 */
export default function AuthConfirm() {
  const c = useColours();
  const params = useLocalSearchParams<{ token_hash?: string; type?: string }>();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    if (!params.token_hash) {
      setError("That link is missing its code. Enter the 6-digit code from the email instead.");
      return;
    }
    const type = emailLinkType(params.type);
    void db.auth.verifyOtp({ token_hash: params.token_hash, type }).then(({ error }) => {
      if (error) setError(authMessage(error));
      else router.replace(type === "recovery" ? "/reset-password" : "/");
    });
  }, [params.token_hash, params.type]);

  if (error) {
    return (
      <AuthLayout title="Link not working" back={false}>
        <Text tone="muted">{error}</Text>
        <Button label="Back to 4Core" onPress={() => router.replace("/")} />
      </AuthLayout>
    );
  }

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.bg }}>
      <ActivityIndicator color={c.accentText} />
    </View>
  );
}
