// The coach function's kind reply when a member's words suggest they may be struggling (eating, or self-harm), on
// Describe a meal and Describe a workout: its message exactly as sent, then where to find help, as the coach screen
// shows a support reply (the same lists, title and links). Nothing of our own is added to the words, and nothing is
// behind a tap. Read with readDescribeReply in core.
import { CRISIS_HELP, EATING_HELP } from "@4core/core/coach";
import type { DescribeSupport } from "@4core/core/ai-logging";
import { spokenLine } from "@4core/core/spoken-text";
import { Linking, Pressable, View } from "react-native";
import { t } from "@/lib/i18n";
import { Text } from "@/ui/Text";
import { useColours } from "@/ui/theme";
import { radius, space } from "@/ui/tokens";

export function SupportReply({ support }: { support: DescribeSupport }) {
  const c = useColours();
  const list = support.kind === "eating" ? EATING_HELP : CRISIS_HELP;
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: space.md }}>
      {support.message ? <Text>{support.message}</Text> : null}
      <View style={{ gap: space.sm, padding: space.md, borderRadius: radius.inner, borderWidth: 1, borderColor: c.borderStrong }}>
        <Text variant="bodyStrong" accessibilityRole="header">{t("coach:help.title")}</Text>
        {list.map((h) => (
          <Pressable key={h.name} onPress={() => void Linking.openURL(h.url).catch(() => undefined)} accessibilityRole="link" accessibilityLabel={spokenLine(h.name, h.how)} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text variant="label" style={{ color: c.accentText }}>{h.name}</Text>
            <Text variant="caption" tone="muted">{h.how}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
