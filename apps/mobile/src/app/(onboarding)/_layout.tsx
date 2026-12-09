import { Stack } from "expo-router";
import { useColours } from "@/ui";

export default function OnboardingStack() {
  const c = useColours();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />;
}
