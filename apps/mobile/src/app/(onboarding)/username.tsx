import { t as tx } from "@/lib/i18n";
import { checkUsername, isUniqueViolation, updateProfile } from "@4core/api";
import { checkUsernameRules } from "@4core/core/username";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { usePutOffUsername } from "@/data/getting-started";
import { queryKeys, useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { forgetThisPhone } from "@/lib/push";
import { db } from "@/lib/supabase";
import { Button, TextField, useToast } from "@/ui";

type Check = { state: "idle" | "checking" } | { state: "available" } | { state: "unavailable"; reason: string } | { state: "failed" };

export default function UsernameScreen() {
  const queryClient = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  const { data: profile } = useProfile();
  const [name, setName] = useState("");
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const putOff = usePutOffUsername();
  // Not needed for the account: Skip puts “Pick a username” on Getting started, and the root layout moves on.
  // Stays busy after saving: the root layout then moves on to Today, which can take a moment.
  const [skipping, setSkipping] = useState(false);
  const skip = () => {
    setSkipping(true);
    putOff().catch(() => {
      setSkipping(false);
      toast(tx("errors:onboarding.username.couldNotSaveThatCheck"), "error");
    });
  };

  // Format rules run on the phone straight away; the server confirms it is free after a short pause.
  useEffect(() => {
    const candidate = name.trim();
    if (!candidate) return setCheck({ state: "idle" });
    const local = checkUsernameRules(candidate);
    if (!local.ok) return setCheck({ state: "unavailable", reason: local.reason });
    setCheck({ state: "checking" });
    let live = true;
    const t = setTimeout(() => {
      checkUsername(db, candidate)
        .then((r) => live && setCheck(r.available ? { state: "available" } : { state: "unavailable", reason: r.reason ?? tx("screens:onboarding.username.tryAnother") }))
        .catch(() => live && setCheck({ state: "failed" }));
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [name]);

  const save = async () => {
    setBusy(true);
    try {
      const saved = await updateProfile(db, { username: name.trim() });
      queryClient.setQueryData(queryKeys.profile(uid), saved);
    } catch (e) {
      setCheck(isUniqueViolation(e) ? { state: "unavailable", reason: tx("screens:onboarding.username.thatUsernameIsTakenTry") } : { state: "failed" });
    } finally {
      setBusy(false);
    }
  };

  const hint = check.state === "checking" ? tx("screens:squadCoachAccess.checking") : check.state === "available" ? tx("screens:squadCoachAccess.available") : tx("screens:onboarding.username.lettersNumbersAndUnderscores3");
  const error = check.state === "unavailable" ? check.reason : check.state === "failed" ? tx("screens:onboarding.username.couldNotCheckThatTry") : null;

  return (
    <AuthLayout title={profile?.first_name ? tx("screens:onboarding.username.hi", { first_name: profile.first_name }) : tx("screens:onboarding.username.pickAUsername")} intro={tx("screens:onboarding.username.pickAUsernameYourSquad")} back={false}>
      <TextField label={tx("screens:onboarding.username.username")} value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} autoComplete="username-new" textContentType="username" maxLength={20} hint={hint} error={error} returnKeyType="go" onSubmitEditing={() => check.state === "available" && !busy && void save()} />
      <Button label={tx("screens:onboarding.username.continue")} onPress={save} loading={busy} disabled={check.state !== "available" || skipping} />
      <Button label={tx("screens:onboarding.username.skipForNow")} variant="secondary" onPress={skip} loading={skipping} disabled={busy} />
      <Button label={tx("screens:onboarding.username.signOut")} variant="ghost" onPress={() => void forgetThisPhone().then(() => db.auth.signOut())} />
    </AuthLayout>
  );
}
