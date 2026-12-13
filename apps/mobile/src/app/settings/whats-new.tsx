import { WHATS_NEW, releaseDate } from "@4core/core/whats-new";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { View } from "react-native";
import { Card, Header, IconButton, Screen, Text, space, useColours } from "@/ui";

export default function WhatsNewScreen() {
  const c = useColours();
  return (
    <Screen header={<Header title="What’s new" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      {WHATS_NEW.map((r) => (
        <Card key={r.version} style={{ gap: space.sm, padding: space.lg }}>
          <Text variant="heading" accessibilityRole="header">{`Version ${r.version}`}</Text>
          <Text variant="caption" tone="muted">{releaseDate(r.date)}</Text>
          <View style={{ gap: space.xs }}>
            {r.lines.map((l) => <Text key={l}>{l}</Text>)}
          </View>
        </Card>
      ))}
    </Screen>
  );
}
