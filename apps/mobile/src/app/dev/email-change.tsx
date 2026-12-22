// Development only: the two code steps of changing email, with made-up addresses, to check the words, light and dark
// and every text size without changing an email. Open in a development build: fourcore://dev/email-change?step=new-code
// (or old-code). Typing a code does nothing.
import { emailChangeCodeAddress, emailChangeCodeLine } from "@4core/core/email-change";
import { Redirect, useLocalSearchParams } from "expo-router";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { t } from "@/lib/i18n";
import { Header, Screen } from "@/ui";

const sample = { current: "sam@example.com", newEmail: "sam.new@example.com" };

export default function EmailChangePreview() {
  const { step: asked } = useLocalSearchParams<{ step?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  const step = asked === "old-code" ? "old-code" : "new-code";
  return (
    <Screen header={<Header title={t("screens:settings.email.email")} />}>
      <EmailCodeForm
        key={step}
        email={emailChangeCodeAddress(step, sample)}
        intro={emailChangeCodeLine(step, sample)}
        sentAt={Date.now()}
        onVerify={async () => null}
        onResend={async () => null}
      />
    </Screen>
  );
}
