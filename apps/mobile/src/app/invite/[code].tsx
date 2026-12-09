import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { useOnboarding } from "@/lib/onboarding";

/** fourcore://invite/<code>: keeps the invite with the onboarding answers and starts onboarding. */
export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { update, ready } = useOnboarding();

  useEffect(() => {
    if (ready && code) update({ inviteCode: String(code).slice(0, 64), step: 0 });
  }, [ready, code, update]);

  return ready ? <Redirect href="/" /> : null;
}
