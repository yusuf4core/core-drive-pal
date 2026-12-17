// A core closing: its ring finishes and the XP pops up. Small, at the top, and gone on its own. Closing all four is the
// full moment: the same pop, a success haptic and a burst of confetti in the four core colours.
import { t as tx } from "@/lib/i18n";
import { corePopText, type CorePop as Pop } from "@4core/core/celebrations";
import { useEffect } from "react";
import { AccessibilityInfo, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CoreIcon } from "@/components/CoreIcon";
import { HexRing } from "@/components/HexRing";
import { Confetti } from "./Confetti";
import { haptic } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { radius, space, Text, useColours } from "@/ui";

const SHOWN_MS = 2400;
/** Long enough for the confetti to fall. */
const ALL_SHOWN_MS = 3200;

export function CorePop({ pop, onDone }: { pop: Pop; onDone: () => void }) {
  const c = useColours();
  const still = useReduceMotion();
  const insets = useSafeAreaInsets();
  const text = corePopText(pop);
  const all = pop.core === "all";
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(tx("screens:celebrate.corePop.xp", { text, xp: pop.xp }));
    if (all) haptic.success();
    else haptic.tap();
    const t = setTimeout(onDone, all ? ALL_SHOWN_MS : SHOWN_MS);
    return () => clearTimeout(t);
    // Once for each pop: its parent is drawn again as other things change.
  }, [pop.id]);
  return (
    <>
      {all && !still ? (
        <Confetti
          colours={[c.core.energy, c.core.performance, c.core.hydration, c.core.recovery]}
        />
      ) : null}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: insets.top + space.xs,
          left: space.lg,
          right: space.lg,
          alignItems: "center",
        }}
      >
        <Animated.View
          {...(still ? {} : { entering: FadeInUp.duration(260), exiting: FadeOutUp.duration(200) })}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: space.md,
            maxWidth: "100%",
            paddingVertical: space.sm,
            paddingLeft: space.sm,
            paddingRight: space.xl,
            borderRadius: radius.pill,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
            boxShadow: tx("screens:celebrate.corePop.n06px20pxRgba0"),
          }}
        >
          <HexRing
            colour={pop.core === "all" ? c.accentText : c.core[pop.core]}
            value={100}
            start={70}
            size={44}
            stroke={6}
          >
            {pop.core === "all" ? (
              <Text allowFontScaling={false} variant="bodyStrong">
                4
              </Text>
            ) : (
              <CoreIcon core={pop.core} size={20} />
            )}
          </HexRing>
          <Text variant="label" style={{ flexShrink: 1 }} maxFontSizeMultiplier={1.5}>
            {text}
          </Text>
          <Text variant="data" tone="accent" maxFontSizeMultiplier={1.5}>
            {tx("screens:celebrate.corePop.xp2", { xp: pop.xp })}</Text>
        </Animated.View>
      </View>
    </>
  );
}
