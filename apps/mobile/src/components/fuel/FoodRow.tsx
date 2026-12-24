import { t } from "@/lib/i18n";
import { Pencil, Trash2 } from "lucide-react-native";
import { useRef, type ReactNode } from "react";
import { Pressable } from "react-native";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { fixed, radius, space, useColours, Text } from "@/ui";
import { FoodRowView, type FoodRowProps } from "./FoodRowView";

export { Tag, type FoodRowProps } from "./FoodRowView";

/**
 * A logged food. Tap to edit; swipe left for Edit and Delete. Screen readers get both as actions. The row itself is
 * FoodRowView; a read-only row (readOnly = false by default) has no swipe.
 */
export function FoodRow(props: FoodRowProps) {
  const { onEdit, onDelete, readOnly = false } = props;
  const c = useColours();
  const ref = useRef<SwipeableMethods>(null);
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
  if (readOnly) return <FoodRowView {...props} />;
  return (
    <ReanimatedSwipeable ref={ref} renderRightActions={actions} overshootRight={false} rightThreshold={40} friction={1.6}>
      <FoodRowView {...props} />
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

function SwipeAction({ label, colour, icon, onPress }: { label: string; colour: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [{ width: 72, borderRadius: radius.inner, backgroundColor: colour, alignItems: "center", justifyContent: "center", gap: 2 }, pressed && { opacity: 0.8 }]}>
      {icon}
      <Text variant="caption" style={{ color: fixed.white, fontFamily: "Geist_600SemiBold" }}>{label}</Text>
    </Pressable>
  );
}
