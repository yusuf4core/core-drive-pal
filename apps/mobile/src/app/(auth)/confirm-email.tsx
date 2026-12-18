import { t } from "@/lib/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { AuthLayout } from "@/components/AuthLayout";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button } from "@/ui";

/** For a member who signed up but never confirmed: sign-in sends a fresh code and opens this. */
export default function ConfirmEmailScreen() {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  return (
    <AuthLayout title={t("screens:auth.confirmEmail.confirmYourEmail")}>
      <EmailCodeForm
        email={email}
        sentAt={Date.now()}
        onResend={async () => {
          const { error } = await db.auth.resend({ type: "signup", email });
          return error ? authMessage(error) : null;
        }}
        onVerify={async (token) => {
          const { error } = await db.auth.verifyOtp({ email, token, type: "signup" });
          return error ? authMessage(error) : null;
        }}
      />
      <Button label={t("screens:auth.confirmEmail.backToSignIn")} variant="ghost" onPress={() => router.back()} />
    </AuthLayout>
  );
}
