// The finish summary's own celebration: Performance closing, and the XP counting up.
import { countUp } from "@4core/core/celebrations";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { CoreIcon } from "@/components/CoreIcon";
import { HexRing } from "@/components/HexRing";
import { setSummary } from "@/lib/celebrations";
import { haptic } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { fixed, palette } from "@/ui/tokens";

// The summary is black in light mode too.
const RING = { closed: palette.dark.core.performance, open: fixed.grey };

const COUNT_MS = 1100;
const RING_MS = 900;

/** The Performance ring closing, with a small bounce as it does. Open and grey when it did not close. */
export function PerformanceRing({ closes, share, label }: { closes: boolean; share: number; label: string }) {
  const still = useReduceMotion();
  const pop = useSharedValue(1);
  useEffect(() => {
    if (!closes || still) return;
    pop.value = withDelay(RING_MS, withSequence(withTiming(1.14, { duration: 130 }), withSpring(1, { damping: 8, stiffness: 160 })));
    const t = setTimeout(haptic.success, RING_MS);
    return () => clearTimeout(t);
  }, [closes, still, pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View style={style}>
      <View accessible accessibilityRole="image" accessibilityLabel={label}>
        <HexRing colour={closes ? RING.closed : RING.open} value={closes ? 100 : share * 100} size={84} stroke={6}>
          <CoreIcon core="performance" size={38} colour={closes ? RING.closed : RING.open} />
        </HexRing>
      </View>
    </Animated.View>
  );
}

/** The XP so far, counting up from 0 once it is known. Null while it is not. */
export function useCountUp(to: number | null): number | null {
  const still = useReduceMotion();
  const [t, setT] = useState(0);
  useEffect(() => {
    if (to === null || still) return;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const at = Math.min(1, (now - start) / COUNT_MS);
      setT(at);
      if (at < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, still]);
  return to === null ? null : still ? to : countUp(to, t);
}

/** Holds anything waiting to be celebrated until the summary has played, or the XP is too long coming. */
export function useSummaryPlays(xpKnown: boolean): void {
  useEffect(() => {
    setSummary("playing");
    const t = setTimeout(() => setSummary("done"), xpKnown ? 2000 : 6000);
    return () => clearTimeout(t);
  }, [xpKnown]);
  useEffect(() => () => setSummary("none"), []);
}
