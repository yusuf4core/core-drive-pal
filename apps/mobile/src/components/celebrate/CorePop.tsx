// A core closing: its ring finishes and the XP pops up. Small, at the top, and gone on its own.
import { corePopText, type CorePop as Pop } from "@4core/core/celebrations";
import { useEffect } from "react";
import { AccessibilityInfo, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CoreIcon } from "@/components/CoreIcon";
import { HexRing } from "@/components/HexRing";
import { haptic } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { radius, space, Text, useColours } from "@/ui";

const SHOWN_MS = 2400;

export function CorePop({ pop, onDone }: { pop: Pop; onDone: () => void }) {
  const c = useColours();
  const still = useReduceMotion();
  const insets = useSafeAreaInsets();
  const text = corePopText(pop);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${text}. ${pop.xp} XP.`);
    haptic.tap();
    const t = setTimeout(onDone, SHOWN_MS);
    return () => clearTimeout(t);
    // Once for each pop: its parent is drawn again as other things change.
  }, [pop.id]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: insets.top + space.xs, left: space.lg, right: space.lg, alignItems: "center" }}>
      <Animated.View
        {...(still ? {} : { entering: FadeInUp.duration(260), exiting: FadeOutUp.duration(200) })}
        style={{ flexDirection: "row", alignItems: "center", gap: space.md, maxWidth: "100%", paddingVertical: space.sm, paddingLeft: space.sm, paddingRight: space.xl, borderRadius: radius.pill, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, boxShadow: "0 6px 20px rgba(0,0,0,0.18)" }}
      >
        <HexRing colour={pop.core === "all" ? c.accentText : c.core[pop.core]} value={100} start={70} size={44} stroke={6}>
          {pop.core === "all" ? <Text allowFontScaling={false} variant="bodyStrong">4</Text> : <CoreIcon core={pop.core} size={20} />}
        </HexRing>
        <Text variant="label" style={{ flexShrink: 1 }} maxFontSizeMultiplier={1.5}>{text}</Text>
        <Text variant="data" tone="accent" maxFontSizeMultiplier={1.5}>+{pop.xp} XP</Text>
      </Animated.View>
    </View>
  );
}
