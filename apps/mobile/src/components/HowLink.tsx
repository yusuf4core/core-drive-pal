import { HOW_TITLE, type HowTopic } from "@4core/core/how-worked-out";
import { router } from "expo-router";
import { CircleHelp } from "lucide-react-native";
import { Pressable } from "react-native";
import { space, Text, useColours } from "@/ui";

/** Opens the short sheet that explains a number on this screen. */
export function HowLink({ topic, centred = false }: { topic: HowTopic; centred?: boolean }) {
  const c = useColours();
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/how/[topic]", params: { topic } })}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", alignSelf: centred ? "center" : "flex-start", gap: space.xs, minHeight: 44, opacity: pressed ? 0.6 : 1 })}
    >
      <CircleHelp size={16} color={c.accentText} />
      <Text variant="label" tone="accent" style={{ flexShrink: 1 }}>{HOW_TITLE()}</Text>
    </Pressable>
  );
}
