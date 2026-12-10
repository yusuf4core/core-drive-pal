import { Stack } from "expo-router";
import { useColours } from "@/ui";

// Which of these screens a member sees is decided in the root layout (nextSignedInStep).
export default function OnboardingStack() {
  const c = useColours();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
      <Stack.Screen name="username" />
      <Stack.Screen name="join" />
    </Stack>
  );
}

export { RouteErrorBoundary as ErrorBoundary } from "@/components/ErrorScreen";
