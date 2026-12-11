// How sets per muscle are counted. The words live in packages/core beside the rule.
import { SETS_EXPLAINED } from "@4core/core/muscle-map";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { space, Text } from "@/ui";

export default function SetsExplained() {
  return (
    <SheetScreen title="How this is worked out">
      {SETS_EXPLAINED.map((x) => (
        <View key={x.title} style={{ gap: space.xs }}>
          <Text variant="subheading">{x.title}</Text>
          <Text tone="muted">{x.body}</Text>
        </View>
      ))}
    </SheetScreen>
  );
}
