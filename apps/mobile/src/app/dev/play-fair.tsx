// Development only: the Play fair pledge as members see it, to check light, dark and the largest text size without an
// account that is due it. Open fourcore://dev/play-fair in a development build; “I promise” goes back, saving nothing.
import { Redirect, router, Stack } from "expo-router";
import { PlayFairSheet } from "@/components/PlayFair";

export default function PlayFairPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <PlayFairSheet onPromise={() => router.back()} />
    </>
  );
}
