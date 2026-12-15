import { checkUsername, updateProfile } from "@4core/api";
import { checkUsernameRules } from "@4core/core/username";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { usePutOffUsername } from "@/data/getting-started";
import { queryKeys, useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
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
      toast("Could not save that. Check your connection.", "error");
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
        .then((r) => live && setCheck(r.available ? { state: "available" } : { state: "unavailable", reason: r.reason ?? "Try another." }))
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
      const taken = e instanceof Error && /duplicate|unique/i.test(e.message);
      setCheck(taken ? { state: "unavailable", reason: "That username is taken. Try another." } : { state: "failed" });
    } finally {
      setBusy(false);
    }
  };

  const hint = check.state === "checking" ? "Checking." : check.state === "available" ? "Available." : "Letters, numbers and underscores. 3 to 20 characters.";
  const error = check.state === "unavailable" ? check.reason : check.state === "failed" ? "Could not check that. Try again." : null;

  return (
    <AuthLayout title={profile?.first_name ? `Hi ${profile.first_name}` : "Pick a username"} intro="Pick a username. Your squad will see it." back={false}>
      <TextField label="Username" value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} autoComplete="username-new" textContentType="username" maxLength={20} hint={hint} error={error} returnKeyType="go" onSubmitEditing={() => check.state === "available" && !busy && void save()} />
      <Button label="Continue" onPress={save} loading={busy} disabled={check.state !== "available" || skipping} />
      <Button label="Skip for now" variant="secondary" onPress={skip} loading={skipping} disabled={busy} />
      <Button label="Sign out" variant="ghost" onPress={() => void db.auth.signOut()} />
    </AuthLayout>
  );
}
