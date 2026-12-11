import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";

const TURN_MS = 850;

/** One badge turning over to show another, then settling. With `still`, the new one is simply there. */
export function FlipBadge({ from, to, size, still, delay = 350 }: { from: ReactNode; to: ReactNode; size: number; still: boolean; delay?: number }) {
  const turn = useSharedValue(still ? 1 : 0);
  const grow = useSharedValue(still ? 1 : 0.7);
  useEffect(() => {
    if (still) {
      turn.value = 1;
      grow.value = 1;
      return;
    }
    grow.value = withSequence(withTiming(0.9, { duration: delay }), withDelay(TURN_MS * 0.45, withSpring(1, { damping: 9, stiffness: 130 })));
    turn.value = withDelay(delay, withTiming(1, { duration: TURN_MS, easing: Easing.inOut(Easing.cubic) }));
  }, [still, turn, grow, delay]);
  // Two half turns: the old face to its edge, then the new one from its edge, so neither is ever seen from behind.
  const front = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 1 : 0, transform: [{ perspective: 800 }, { rotateY: `${turn.value * 180}deg` }, { scale: grow.value }] }));
  const back = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 0 : 1, transform: [{ perspective: 800 }, { rotateY: `${turn.value * 180 - 180}deg` }, { scale: grow.value }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, front]}>{from}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, back]}>{to}</Animated.View>
    </View>
  );
}
