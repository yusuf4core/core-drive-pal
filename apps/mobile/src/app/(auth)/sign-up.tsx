import { validateSignUp, type SignUpField } from "@4core/core/signup";
import { router } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { DateOfBirthField } from "@/components/DateOfBirthField";
import { AUTH_REDIRECT_URL, authMessage } from "@/lib/auth-errors";
import { db } from "@/lib/supabase";
import { Button, EmptyState, Text, TextField, useColours } from "@/ui";

type Step = "form" | "under-age" | "check-email";

export default function SignUpScreen() {
  const c = useColours();
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [dob, setDob] = useState({ day: "", month: "", year: "" });
  const [errors, setErrors] = useState<Partial<Record<SignUpField, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<Step>("form");

  const submit = async () => {
    const verdict = validateSignUp({ firstName, email, password, dateOfBirth: dob });
    if (!verdict.ok) {
      setErrors(verdict.errors);
      if (verdict.underAge) setStep("under-age");
      return;
    }
    setErrors({});
    setServerError(null);
    setBusy(true);
    const { value } = verdict;
    const { error } = await db.auth.signUp({
      email: value.email,
      password: value.password,
      options: { emailRedirectTo: AUTH_REDIRECT_URL, data: { first_name: value.firstName, date_of_birth: value.dateOfBirth } },
    });
    setBusy(false);
    if (error) setServerError(authMessage(error));
    else setStep("check-email");
  };

  if (step === "under-age") {
    return (
      <AuthLayout title="Not just yet">
        <Text>4Core is for ages 16 and up.</Text>
        <Text tone="muted">We would love to have you when you turn 16. We have not saved anything you entered.</Text>
        <Button label="Back to sign in" variant="secondary" onPress={() => router.replace("/sign-in")} />
      </AuthLayout>
    );
  }

  if (step === "check-email") {
    return (
      <AuthLayout title="Check your email" back={false}>
        <EmptyState
          icon={<MailCheck size={44} color={c.accentText} />}
          title="One more step"
          body={`We sent a link to ${email.trim().toLowerCase()}. Open it on this phone to confirm your account.`}
          action={{ label: "Back to sign in", onPress: () => router.replace("/sign-in") }}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Join 4Core" intro="Fuel, train and compete with your squad.">
      <TextField label="First name" value={firstName} onChangeText={setFirstName} error={errors.firstName} autoComplete="given-name" textContentType="givenName" />
      <TextField label="Email" value={email} onChangeText={setEmail} error={errors.email} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
      <TextField label="Password" value={password} onChangeText={setPassword} error={errors.password} hint="At least 8 characters." secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      <DateOfBirthField value={dob} onChange={setDob} error={errors.dateOfBirth} />
      {serverError ? <Text tone="danger" accessibilityRole="alert">{serverError}</Text> : null}
      <Button label="Create account" onPress={submit} loading={busy} />
    </AuthLayout>
  );
}
