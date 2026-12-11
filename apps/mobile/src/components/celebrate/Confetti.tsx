import { useEffect } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";

const PIECES = 64;
const FALL_MS = 3000;

/** The same scatter every time, so a piece never jumps when the screen draws again. */
const chance = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function Piece({ i, t, colour, width, height }: { i: number; t: SharedValue<number>; colour: string; width: number; height: number }) {
  // Up and out from behind the badge, then down past the foot of the screen.
  const angle = -Math.PI / 2 + (chance(i, 1) - 0.5) * 2.5;
  const speed = 0.55 + chance(i, 2) * 0.75;
  const dx = Math.cos(angle) * speed * width * 0.75;
  const rise = Math.sin(angle) * speed * height * 0.5;
  const fall = height * (0.95 + chance(i, 3) * 0.4);
  const turns = (chance(i, 4) - 0.5) * 1600;
  const flips = 400 + chance(i, 5) * 1400;
  const size = 7 + chance(i, 6) * 6;
  const style = useAnimatedStyle(() => {
    const k = t.value;
    return {
      opacity: k <= 0 ? 0 : k > 0.82 ? Math.max(0, (1 - k) / 0.18) : 1,
      transform: [{ translateX: dx * (1 - (1 - k) ** 2) }, { translateY: rise * k * 1.8 + fall * k * k }, { rotate: `${turns * k}deg` }, { rotateX: `${flips * k}deg` }],
    };
  });
  return <Animated.View style={[{ position: "absolute", left: width / 2 - size / 2, top: height * 0.32, width: size, height: i % 3 ? size * 0.55 : size, borderRadius: i % 3 ? 2 : size / 2, backgroundColor: colour }, style]} />;
}

/** One burst of confetti. Not drawn at all with Reduce Motion on: whoever shows it checks. */
export function Confetti({ colours, delay = 0 }: { colours: readonly string[]; delay?: number }) {
  const { width, height } = useWindowDimensions();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: FALL_MS, easing: Easing.out(Easing.quad) }));
  }, [t, delay]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: PIECES }, (_, i) => <Piece key={i} i={i} t={t} colour={colours[i % colours.length]!} width={width} height={height} />)}
    </View>
  );
}
