import { Stack } from "expo-router";
import { useColours } from "@/ui";

export default function AuthStack() {
  const c = useColours();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />;
}
