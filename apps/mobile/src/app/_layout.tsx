import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useProfile } from "@/data/queries";
import { AuthProvider, useAuth } from "@/lib/auth";
import { QueryProvider } from "@/lib/query";
import { ToastProvider, useAppFonts, useColours } from "@/ui";

void SplashScreen.preventAutoHideAsync();

function RootStack() {
  const c = useColours();
  const { session, loading } = useAuth();
  const profile = useProfile();
  const signedIn = session !== null;
  const needsUsername = signedIn && profile.data !== undefined && !profile.data.username;
  // Hold a loading cover until we know which group the member belongs in, so the wrong one never flashes.
  const booting = loading || (signedIn && profile.isPending);

  useEffect(() => {
    if (!booting) void SplashScreen.hideAsync();
  }, [booting]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={needsUsername}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !needsUsername}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="profile" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="reset-password" />
        </Stack.Protected>
        <Stack.Screen name="auth/callback" />
      </Stack>
      {booting ? (
        <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: c.bg }}>
          <ActivityIndicator color={c.accentText} />
        </View>
      ) : null}
    </>
  );
}

export default function RootLayout() {
  const fontsReady = useAppFonts();
  const c = useColours();
  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <QueryProvider>
        <AuthProvider>
          <ToastProvider>
            <StatusBar style="auto" />
            <RootStack />
          </ToastProvider>
        </AuthProvider>
      </QueryProvider>
    </GestureHandlerRootView>
  );
}
