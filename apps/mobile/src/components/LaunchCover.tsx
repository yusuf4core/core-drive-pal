import { hexPath, hexPerimeter } from "@4core/core/hex";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useReduceMotion } from "@/lib/motion";
import { duration, ease, useColours } from "@/ui";
import { FourMark } from "./FourMark";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// The native splash draws the mark 108pt wide in the middle of the screen, on the same background as the app
// (app.config.ts). This cover starts as that exact picture, so hiding the splash under it shows no seam.
const MARK = 108;
const BOX = 200;
const HEX_RADIUS = 86;
const HEX_STROKE = 5;
const DRAW_MS = 450;

/**
 * The launch hand-off: the native splash gives way to this cover, which draws a hexagon round the 4Core mark and,
 * once the app knows where to go, fades out over the first screen. Under a second when the app is ready, and never
 * a white flash: the cover and the splash share the dark background. With Reduce Motion the hexagon is already
 * there and the cover only fades.
 */
export function LaunchCover({ ready }: { ready: boolean }) {
  const c = useColours();
  const still = useReduceMotion();
  const [drawn, setDrawn] = useState(false);
  const [gone, setGone] = useState(false);
  const draw = useSharedValue(0);
  const fade = useSharedValue(1);
  const perimeter = hexPerimeter(HEX_RADIUS);

  const onLayout = () => {
    void SplashScreen.hideAsync();
    if (still) {
      draw.set(1);
      setDrawn(true);
      return;
    }
    draw.set(
      withTiming(1, { duration: DRAW_MS, easing: ease.inOut }, (finished) => {
        if (finished) scheduleOnRN(setDrawn, true);
      }),
    );
  };

  useEffect(() => {
    if (!ready || !drawn) return;
    fade.set(
      withTiming(0, { duration: duration.item, easing: ease.out }, (finished) => {
        if (finished) scheduleOnRN(setGone, true);
      }),
    );
  }, [ready, drawn, fade]);

  const hexProps = useAnimatedProps(() => ({ strokeDashoffset: perimeter * (1 - draw.get()) }));
  // The mark settles a touch larger as it fades, so the cover reads as opening onto the app, not just vanishing.
  const coverStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));
  const markStyle = useAnimatedStyle(() => ({
    transform: [{ scale: still ? 1 : 1 + (1 - fade.get()) * 0.06 }],
  }));

  if (gone) return null;
  return (
    <Animated.View
      onLayout={onLayout}
      pointerEvents={ready && drawn ? "none" : "auto"}
      accessible
      accessibilityLabel="4Core, loading"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: c.bg, alignItems: "center", justifyContent: "center" },
        coverStyle,
      ]}
    >
      <Animated.View
        style={[
          { width: BOX, height: BOX, alignItems: "center", justifyContent: "center" },
          markStyle,
        ]}
      >
        <Svg width={BOX} height={BOX} style={StyleSheet.absoluteFill}>
          <AnimatedPath
            d={hexPath(HEX_RADIUS, BOX / 2, BOX / 2)}
            fill="none"
            stroke={c.accentText}
            strokeWidth={HEX_STROKE}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={[perimeter, perimeter]}
            animatedProps={hexProps}
          />
        </Svg>
        <View>
          <FourMark size={MARK} color={c.accentText} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}
