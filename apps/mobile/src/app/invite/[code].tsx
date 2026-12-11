import { parseFriendCode } from "@4core/core/squad";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { useOnboarding } from "@/lib/onboarding";

/**
 * fourcore://invite/<code>. A member goes straight to adding that friend. Anyone new keeps the invite with their
 * onboarding answers, and is offered the friend once they have an account.
 */
export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { update, ready } = useOnboarding();
  const { session, loading } = useAuth();
  const go = ready && !loading;

  useEffect(() => {
    if (!go || !code) return;
    if (!session) return update({ inviteCode: String(code).slice(0, 64), step: 0 });
    const friend = parseFriendCode(String(code));
    // Once Squad is showing beneath it, so closing the sheet leaves somewhere to be.
    if (friend) setTimeout(() => router.push({ pathname: "/squad/add", params: { code: friend } }), 600);
  }, [go, session, code, update]);

  return go ? <Redirect href={session ? "/squad" : "/"} /> : null;
}
