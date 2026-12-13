// About: version and build, what's new, terms, privacy, open-source licences, and signing out.
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Alert, Linking } from "react-native";
import { signOutOfProviders } from "@/lib/social-sign-in";
import { PRIVACY_URL, TERMS_URL, appBuild, appVersion } from "@/lib/support";
import { db } from "@/lib/supabase";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

export default function AboutScreen() {
  const c = useColours();
  const toast = useToast();
  const version = appVersion();
  const build = appBuild();
  const signOut = () =>
    Alert.alert("Sign out of 4Core?", "Your data stays in your account. Sign in again to pick up where you left off.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await signOutOfProviders();
          const { error } = await db.auth.signOut();
          if (error) toast("Could not sign out. Try again.", "error");
        },
      },
    ]);
  return (
    <Screen header={<Header title="About" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup>
        <ListRow label="Version" value={version ? `${version}${build ? ` (${build})` : ""}` : "Unknown"} accessibilityLabel={`Version ${version ?? "unknown"}${build ? `, build ${build}` : ""}`} />
        <ListRow label="What’s new" onPress={() => router.push("/settings/whats-new")} />
      </ListGroup>
      <ListGroup>
        <ListRow label="Terms of use" onPress={() => void Linking.openURL(TERMS_URL)} />
        <ListRow label="Privacy policy" onPress={() => void Linking.openURL(PRIVACY_URL)} />
        <ListRow label="Open-source licences" detail="The code 4Core is built with" onPress={() => router.push("/settings/licences")} />
      </ListGroup>
      <ListGroup>
        <ListRow label="Sign out" destructive onPress={signOut} />
      </ListGroup>
      <Text variant="caption" tone="muted" align="center" style={{ paddingHorizontal: space.xs }}>4Core is made by 4Core Nutrition Ltd in Cambridge, UK.</Text>
    </Screen>
  );
}
