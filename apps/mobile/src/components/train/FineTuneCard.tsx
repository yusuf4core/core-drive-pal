// Fine-tune your plan, on Train: what onboarding left for later. Each row opens the Fine-tune screen. Closing the card
// hides it here; Settings > Training still has it.
import type { FineTune } from "@4core/core/onboarding-flow";
import { router } from "expo-router";
import { ChevronRight, SlidersHorizontal, X } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Card, space, Text, useColours } from "@/ui";

export function FineTuneCard({ tune, onClose }: { tune: FineTune; onClose: () => void }) {
  const c = useColours();
  return (
    <Card style={{ gap: space.sm, padding: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.xs }}>
        <SlidersHorizontal size={20} color={c.accentText} />
        <Text variant="heading" style={{ flex: 1 }}>Fine-tune your plan</Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close Fine-tune your plan" hitSlop={10} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
          <X size={20} color={c.textMuted} />
        </Pressable>
      </View>
      <Text tone="muted" style={{ paddingHorizontal: space.xs }}>A few answers we left for later. Each one rebuilds your plan.</Text>
      {tune.items.map((item) => (
        <Pressable
          key={item.id}
          onPress={() => router.push("/plan/fine-tune")}
          accessibilityRole="button"
          accessibilityLabel={`${item.label}: ${item.value}${item.open ? ". To do" : ""}`}
          style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.xs, minHeight: 48 }, pressed && { opacity: 0.6 }]}
        >
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.open ? c.accent : c.borderStrong }} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong">{item.label}</Text>
            <Text variant="caption" tone="muted">{item.value}</Text>
          </View>
          <ChevronRight size={18} color={c.textMuted} />
        </Pressable>
      ))}
    </Card>
  );
}
