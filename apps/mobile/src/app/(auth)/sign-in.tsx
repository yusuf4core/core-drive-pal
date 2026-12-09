import { Link, router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { AuthLayout } from "@/components/AuthLayout";
import { AUTH_REDIRECT_URL, authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button, space, Text, TextField, useToast } from "@/ui";

export default function SignInScreen() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    const { error } = await db.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) {
      setError(authMessage(error));
      setUnconfirmed(/email not confirmed/i.test(error.message));
    }
  };

  const resend = async () => {
    const address = email.trim().toLowerCase();
    const { error } = await db.auth.resend({ type: "signup", email: address, options: { emailRedirectTo: AUTH_REDIRECT_URL } });
    if (error) toast(authMessage(error), "error");
    else router.push({ pathname: "/confirm-email", params: { email: address } });
  };

  return (
    <AuthLayout title="Welcome back" intro="Sign in to 4Core.">
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={signIn} />
      {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
      <Button label="Sign in" onPress={signIn} loading={busy} disabled={!email || !password} />
      {unconfirmed ? <Button label="Send a code to confirm" variant="secondary" onPress={resend} /> : null}
      <View style={{ gap: space.md, alignItems: "center", marginTop: space.sm }}>
        <Link href="/forgot-password">
          <Text variant="label" tone="accent">Forgot password?</Text>
        </Link>
        <Text variant="label" tone="muted" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="link">
          New to 4Core? <Text variant="label" tone="accent">Get started</Text>
        </Text>
      </View>
    </AuthLayout>
  );
}
