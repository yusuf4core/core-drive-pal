// How a logged food is drawn, without the swipe: FoodRow (FoodRow.tsx) wraps it in the swipe for Edit and Delete. Apart
// so a development preview can draw the same row from made-up entries without the gesture library's swipe.
import { t } from "@/lib/i18n";
import { entryPortion } from "@4core/core/fuel";
import { fmtGrams } from "@4core/core/simple";
import type { LogEntry } from "@4core/core/log";
import { Pressable, useWindowDimensions, View } from "react-native";
import { useFormat } from "@/lib/units";
import { radius, space, useColours, Text } from "@/ui";

/** readOnly: a day that can only be looked at (Fuel past day): no edit, no delete, no swipe, and an outline, not a filled row. */
/** noTime: added to its day after the day ended (Fuel past day), so its clock time says nothing about when it was had. */
export type FoodRowProps = { entry: LogEntry; onEdit: () => void; onDelete: () => void; readOnly?: boolean; noTime?: boolean };

/** A logged food as it rests: tap to edit, and screen readers get Edit and Delete as actions. */
export function FoodRowView({ entry, onEdit, onDelete, readOnly = false, noTime = false }: FoodRowProps) {
  const fmt = useFormat();
  const c = useColours();
  // At accessibility text sizes three columns squeeze the name into broken words, so the row stacks.
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const portion = entryPortion(entry);
  const label = t("screens:fuel.foodRow.protein", { name: entry.name, portion, energy: fmt.energy(entry.nutrients.kcal), grams: fmtGrams(entry.nutrients.protein) });
  const content = (
    <>
      {stacked ? null : <Text variant="caption" tone="muted" style={{ width: 44, fontVariant: ["tabular-nums"] }}>{noTime ? "" : entry.time}</Text>}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={stacked ? undefined : 2}>{entry.name}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm }}>
          <Text variant="caption" tone="muted">{stacked && !noTime ? `${entry.time} · ${portion}` : portion}</Text>
          {entry.kind === "4core" ? <Tag label={t("screens:fuel.foodRow.n4core")} /> : null}
          {entry.pts > 0 ? <Text variant="caption" tone="accent">{t("screens:fuel.foodRow.pts", { pts: entry.pts })}</Text> : null}
        </View>
        {stacked ? <Macros entry={entry} row /> : null}
      </View>
      {stacked ? null : <Macros entry={entry} />}
    </>
  );
  if (readOnly) {
    return (
      <View accessible accessibilityLabel={label} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, paddingHorizontal: space.md, borderRadius: radius.inner, borderWidth: 1, borderColor: c.border }}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onEdit}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t("screens:fuel.foodRow.opensItToEdit")}
      accessibilityActions={[{ name: "edit", label: t("screens:fuel.foodRow.edit") }, { name: "delete", label: t("screens:fuel.foodRow.delete") }]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === "delete" ? onDelete() : onEdit())}
      style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, paddingHorizontal: space.md, borderRadius: radius.inner, backgroundColor: pressed ? c.pressed : c.surface2 }]}
    >
      {content}
    </Pressable>
  );
}

function Macros({ entry, row }: { entry: LogEntry; row?: boolean }) {
  const fmt = useFormat();
  if (fmt.hidden) return null;
  return (
    <View style={row ? { flexDirection: "row", flexWrap: "wrap", columnGap: space.md } : { alignItems: "flex-end" }}>
      <Text variant="data" style={{ fontSize: 14 }}>{fmt.energy(entry.nutrients.kcal)}</Text>
      <Text variant="data" tone="accent" style={{ fontSize: 14 }}>{fmtGrams(entry.nutrients.protein)} P</Text>
    </View>
  );
}

export function Tag({ label }: { label: string }) {
  const c = useColours();
  return (
    <View style={{ paddingHorizontal: space.sm, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: c.accentSoft }}>
      <Text variant="caption" tone="accent" style={{ fontFamily: "Geist_600SemiBold" }}>{label}</Text>
    </View>
  );
}
