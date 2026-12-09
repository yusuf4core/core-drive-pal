import { inviteByCode } from "@4core/core/onboarding";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useProfile } from "@/data/queries";
import { AuthProvider, useAuth } from "@/lib/auth";
import { OnboardingProvider, useOnboarding } from "@/lib/onboarding";
import { QueryProvider } from "@/lib/query";
import { useSaveOnboarding } from "@/lib/use-save-onboarding";
import { Button, space, Text, ToastProvider, useAppFonts, useColours } from "@/ui";

void SplashScreen.preventAutoHideAsync();

function RootStack() {
  const c = useColours();
  const { session, loading, recovering } = useAuth();
  const profile = useProfile();
  const onboarding = useOnboarding();
  const save = useSaveOnboarding(session);
  const signedIn = session !== null;
  const needsUsername = signedIn && profile.data !== undefined && !profile.data.username;
  // After the username step, a member who came from an invite is offered the group.
  const invite = signedIn && !needsUsername && !save.saving ? inviteByCode(onboarding.pendingInvite) : null;
  const inOnboarding = needsUsername || invite !== null;
  // Hold a loading cover until we know which group the member belongs in, so the wrong one never flashes.
  const booting = loading || !onboarding.ready || (signedIn && profile.isPending);

  useEffect(() => {
    if (!booting) void SplashScreen.hideAsync();
  }, [booting]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && inOnboarding && !recovering}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !inOnboarding && !recovering}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="profile" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="reset-password" />
        </Stack.Protected>
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="auth/confirm" />
        <Stack.Screen name="invite/[code]" />
      </Stack>
      {booting || save.saving || save.failed ? (
        <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", gap: space.lg, padding: space.xxl, backgroundColor: c.bg }}>
          {save.failed ? (
            <>
              <Text variant="heading" align="center">Could not save your plan</Text>
              <Text tone="muted" align="center">Check your connection. Your answers are still on this phone.</Text>
              <Button label="Try again" onPress={save.retry} />
            </>
          ) : (
            <>
              <ActivityIndicator color={c.accentText} />
              {save.saving ? <Text tone="muted">Saving your plan</Text> : null}
            </>
          )}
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
          <OnboardingProvider>
            <ToastProvider>
              <StatusBar style="auto" />
              <RootStack />
            </ToastProvider>
          </OnboardingProvider>
        </AuthProvider>
      </QueryProvider>
    </GestureHandlerRootView>
  );
}
