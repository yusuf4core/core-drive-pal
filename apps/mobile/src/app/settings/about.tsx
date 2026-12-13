// About: version and build, what's new, terms, privacy, open-source licences.
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Linking } from "react-native";
import { PRIVACY_URL, TERMS_URL, appBuild, appVersion } from "@/lib/support";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours } from "@/ui";

export default function AboutScreen() {
  const c = useColours();
  const version = appVersion();
  const build = appBuild();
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
      <Text variant="caption" tone="muted" align="center" style={{ paddingHorizontal: space.xs }}>4Core is made by 4Core Nutrition Ltd in Cambridge, UK.</Text>
    </Screen>
  );
}
