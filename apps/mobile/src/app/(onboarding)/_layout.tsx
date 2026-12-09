import { Stack } from "expo-router";
import { useProfile } from "@/data/queries";
import { useColours } from "@/ui";

export default function OnboardingStack() {
  const c = useColours();
  const { data: profile } = useProfile();
  const needsUsername = profile !== undefined && !profile.username;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
      <Stack.Protected guard={needsUsername}>
        <Stack.Screen name="username" />
      </Stack.Protected>
      <Stack.Screen name="join" />
    </Stack>
  );
}
