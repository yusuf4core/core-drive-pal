import { router, useLocalSearchParams } from "expo-router";
import { AuthLayout } from "@/components/AuthLayout";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { AUTH_REDIRECT_URL, authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button } from "@/ui";

/** For a member who signed up but never confirmed: sign-in sends a fresh code and opens this. */
export default function ConfirmEmailScreen() {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  return (
    <AuthLayout title="Confirm your email">
      <EmailCodeForm
        email={email}
        sentAt={Date.now()}
        onResend={async () => {
          const { error } = await db.auth.resend({ type: "signup", email, options: { emailRedirectTo: AUTH_REDIRECT_URL } });
          return error ? authMessage(error) : null;
        }}
        onVerify={async (token) => {
          const { error } = await db.auth.verifyOtp({ email, token, type: "signup" });
          return error ? authMessage(error) : null;
        }}
      />
      <Button label="Back to sign in" variant="ghost" onPress={() => router.back()} />
    </AuthLayout>
  );
}
