import type { ReactNode } from "react";
import type { ViewStyle } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  Keyframe,
  LayoutAnimationConfig,
  LinearTransition,
} from "react-native-reanimated";
import { useReduceMotion } from "@/lib/motion";
import { duration, ease } from "./motion";

// A row arriving rises 8pt as it fades in, a row leaving fades out a little faster, and the rows around it close up.
const enter = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 8 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: ease.out },
}).duration(duration.item);
const exit = FadeOut.duration(duration.small);
const reflow = LinearTransition.duration(duration.item).easing(ease.inOut);
// With Reduce Motion: a cross-fade, and the rows jump into place.
const enterStill = FadeIn.duration(duration.small);
const exitStill = FadeOut.duration(duration.small);

/** One row of a short, non-virtualised list (a set, a drink, a meal item) that animates as it is added or removed. */
export function ListItem({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const still = useReduceMotion();
  return (
    <Animated.View
      entering={still ? enterStill : enter}
      exiting={still ? exitStill : exit}
      layout={still ? undefined : reflow}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/** Wrap a list so its rows appear at once when the screen opens, and only rows added later animate in. */
export function ListItems({ children }: { children: ReactNode }) {
  return <LayoutAnimationConfig skipEntering>{children}</LayoutAnimationConfig>;
}

/** For a virtualised list (FlatList): the rows close up smoothly when one is added or removed. */
export const listReflow = reflow;
