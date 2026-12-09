import { Stack } from "expo-router";
import { AuthProvider } from "@/lib/auth";
import { QueryProvider } from "@/lib/query";

export default function RootLayout() {
  return (
    <QueryProvider>
      <AuthProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </AuthProvider>
    </QueryProvider>
  );
}
