// Getting started, the drawing: the card with its items, drawn only from its props. GettingStartedCard gives it the
// member's items and what each control does; the dev preview gives it made-up items and controls that save nothing.
import { t } from "@/lib/i18n";
import type { GettingStartedItem } from "@4core/core/getting-started";
import { Droplet, X } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Button, Card, ChevronRight, space, Text, useColours } from "@/ui";

/** `clearance` (the brief layout on Today) keeps every row's end clear of the floating + button, so it never covers an X. */
export function GettingStartedList({ items, clearance = null, waterBusy, onClose, onWater, onOpen }: {
  items: GettingStartedItem[];
  clearance?: { paddingStart: number; paddingEnd: number } | null;
  waterBusy: boolean;
  onClose: (ids: GettingStartedItem["id"][]) => void;
  onWater: () => void;
  onOpen: (item: GettingStartedItem) => void;
}) {
  const c = useColours();
  const rowInset = clearance ?? { paddingStart: 0, paddingEnd: 0 };
  return (
    <Card style={{ gap: space.sm, padding: space.lg }}>
      <View style={[{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.xs }, clearance && { paddingStart: space.xs + clearance.paddingStart, paddingEnd: space.xs + clearance.paddingEnd }]}>
        <Text variant="heading" style={{ flex: 1 }}>{t("screens:today.gettingStartedCard.gettingStarted")}</Text>
        <Pressable onPress={() => onClose(items.map((i) => i.id))} accessibilityRole="button" accessibilityLabel={t("screens:today.gettingStartedCard.closeGettingStarted")} hitSlop={10} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
          <X size={20} color={c.textMuted} />
        </Pressable>
      </View>
      <Text tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:today.gettingStartedCard.finishSettingUpWhenYou")}</Text>
      {items.map((item) =>
        item.id === "water" ? (
          <View key={item.id} style={{ gap: space.sm, paddingVertical: space.sm, paddingHorizontal: space.xs }}>
            <View style={[{ flexDirection: "row", alignItems: "center", gap: space.md }, rowInset]}>
              <Droplet size={18} color={c.accentText} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{item.label}</Text>
                <Text variant="caption" tone="muted">{item.value}</Text>
              </View>
              <DismissButton label={item.label} onPress={() => onClose([item.id])} />
            </View>
            <Button label={t("screens:today.gettingStartedCard.logAGlassOfWater")} variant="secondary" loading={waterBusy} disabled={waterBusy} onPress={onWater} />
          </View>
        ) : (
          <View key={item.id} style={[{ flexDirection: "row", alignItems: "center", gap: space.xs }, rowInset]}>
            <Pressable
              onPress={() => onOpen(item)}
              accessibilityRole="button"
              accessibilityLabel={`${item.label}: ${item.value}`}
              style={({ pressed }) => [{ flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.xs, minHeight: 48 }, pressed && { opacity: 0.6 }]}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accentMark }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{item.label}</Text>
                <Text variant="caption" tone="muted">{item.value}</Text>
              </View>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>
            <DismissButton label={item.label} onPress={() => onClose([item.id])} />
          </View>
        ),
      )}
    </Card>
  );
}

function DismissButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t("screens:today.gettingStartedCard.dismiss", { label })} hitSlop={6} style={{ width: 36, height: 44, alignItems: "center", justifyContent: "center" }}>
      <X size={16} color={c.textMuted} />
    </Pressable>
  );
}
