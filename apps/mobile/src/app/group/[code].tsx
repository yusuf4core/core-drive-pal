import { parseGroupCode } from "@4core/core/groups";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

/** https://app.4corefuel.com/group/<code> and fourcore://group/<code>: opens Join a group with the code filled in. */
export default function GroupLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, loading } = useAuth();
  const found = parseGroupCode(String(code ?? ""));
  useEffect(() => {
    if (loading || !session || !found) return;
    // Once Squad is showing beneath it, so closing the sheet leaves somewhere to be.
    setTimeout(() => router.push({ pathname: "/squad/group/join", params: { code: found } }), 600);
  }, [loading, session, found]);
  return loading ? null : <Redirect href={session ? "/squad" : "/"} />;
}
