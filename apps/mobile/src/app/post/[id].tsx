import { parseDeepLink } from "@4core/core/deep-links";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

/**
 * https://app.4corefuel.com/post/<id> and fourcore://post/<id> while the app is open: opens the post over Squad.
 * From closed, +native-intent keeps the link and the root layout opens it once the member reaches the tabs.
 */
export default function PostLink() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, loading } = useAuth();
  const link = parseDeepLink(`/post/${String(id ?? "")}`);
  const postId = link?.kind === "post" ? link.id : null;
  useEffect(() => {
    if (loading || !session || !postId) return;
    // Once Squad is showing beneath it, so going back leaves somewhere to be.
    setTimeout(() => router.push({ pathname: "/squad/post/[id]", params: { id: postId } }), 600);
  }, [loading, session, postId]);
  return loading ? null : <Redirect href={session ? "/squad" : "/"} />;
}
