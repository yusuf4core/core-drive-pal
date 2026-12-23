import { t } from "@/lib/i18n";
import { entryPortion } from "@4core/core/fuel";
import { fmtGrams, fmtInt } from "@4core/core/simple";
import type { LogEntry } from "@4core/core/log";
import { Pencil, Trash2 } from "lucide-react-native";
import { useRef, type ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { useFormat } from "@/lib/units";
import { fixed, radius, space, useColours, Text } from "@/ui";

/** readOnly: a day that can only be looked at (Fuel past day): no edit, no delete, no swipe, and an outline, not a filled row. */
/** noTime: added to its day after the day ended (Fuel past day), so its clock time says nothing about when it was had. */
type Props = { entry: LogEntry; onEdit: () => void; onDelete: () => void; readOnly?: boolean; noTime?: boolean };

/** A logged food. Tap to edit; swipe left for Edit and Delete. Screen readers get both as actions. */
export function FoodRow({ entry, onEdit, onDelete, readOnly = false, noTime = false }: Props) {
  const fmt = useFormat();
  const c = useColours();
  const ref = useRef<SwipeableMethods>(null);
  // At accessibility text sizes three columns squeeze the name into broken words, so the row stacks.
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const act = (fn: () => void) => () => {
    ref.current?.close();
    fn();
  };
  const actions = (progress: SharedValue<number>) => (
    <HiddenAtRest progress={progress}>
      <SwipeAction label={t("screens:fuel.foodRow.edit")} colour={c.accent} icon={<Pencil size={18} color={fixed.white} />} onPress={act(onEdit)} />
      <SwipeAction label={t("screens:fuel.foodRow.delete")} colour={c.dangerSolid} icon={<Trash2 size={18} color={fixed.white} />} onPress={act(onDelete)} />
    </HiddenAtRest>
  );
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
    <ReanimatedSwipeable ref={ref} renderRightActions={actions} overshootRight={false} rightThreshold={40} friction={1.6}>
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
    </ReanimatedSwipeable>
  );
}

/**
 * The swipe actions sit behind the row. At rest the row's rounded corners would let a sliver of red show at its
 * right edge, so the actions are only drawn once the row starts to move.
 */
function HiddenAtRest({ progress, children }: { progress: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: progress.value > 0.01 ? 1 : 0 }));
  return <Animated.View style={[{ flexDirection: "row", marginStart: space.sm, gap: space.xs }, style]}>{children}</Animated.View>;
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

function SwipeAction({ label, colour, icon, onPress }: { label: string; colour: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [{ width: 72, borderRadius: radius.inner, backgroundColor: colour, alignItems: "center", justifyContent: "center", gap: 2 }, pressed && { opacity: 0.8 }]}>
      {icon}
      <Text variant="caption" style={{ color: fixed.white, fontFamily: "Geist_600SemiBold" }}>{label}</Text>
    </Pressable>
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
