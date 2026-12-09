import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { AuthLayout } from "@/components/AuthLayout";
import { authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button, Text, useColours } from "@/ui";

/** Supabase puts errors in the URL fragment, which route params do not include. */
function fragmentError(url: string | null): string | null {
  const hash = url?.split("#")[1];
  if (!hash) return null;
  return new URLSearchParams(hash).get("error_description");
}

/** fourcore://auth/callback: the link in confirmation and password reset emails. */
export default function AuthCallback() {
  const c = useColours();
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const url = Linking.useLinkingURL();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    const linkError = params.error_description ?? fragmentError(url);
    if (linkError) {
      handled.current = true;
      setError(authMessage({ message: linkError }));
      return;
    }
    if (!params.code) return;
    handled.current = true;
    void db.auth.exchangeCodeForSession(params.code).then(({ data, error }) => {
      if (error) setError(authMessage(error));
      // auth-js returns redirectType at runtime ("recovery" for reset links) but leaves it out of the type.
      else router.replace((data as { redirectType?: string | null }).redirectType === "recovery" ? "/reset-password" : "/");
    });
  }, [params.code, params.error_description, url]);

  if (error) {
    return (
      <AuthLayout title="Link not working" back={false}>
        <Text tone="muted">{error}</Text>
        <Button label="Back to sign in" onPress={() => router.replace("/")} />
      </AuthLayout>
    );
  }

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.bg }}>
      <ActivityIndicator color={c.accentText} />
    </View>
  );
}
