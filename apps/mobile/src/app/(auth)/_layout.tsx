import { Stack } from "expo-router";
import { useColours } from "@/ui";

export default function AuthStack() {
  const c = useColours();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="confirm-email" />
    </Stack>
  );
}

export { RouteErrorBoundary as ErrorBoundary } from "@/components/ErrorScreen";
