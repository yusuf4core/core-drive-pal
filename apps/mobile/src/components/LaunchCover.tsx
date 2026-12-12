import { FOUR_PATH, launchDrawing } from "@4core/core/launch-mark";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useReduceMotion } from "@/lib/motion";
import { ease, useColours } from "@/ui";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// The native splash draws the mark 108pt wide in the middle of the screen (FourMark's viewBox, 20 20 800 802), on
// the same background as the app (app.config.ts). The cover keeps the mark exactly there, so the hand-off from the
// splash shows no seam; the hexagon is centred on the mark's ink, a few points right of the screen's middle.
const SCALE = 108 / 802;
const MIDDLE = { x: 420, y: 421 };
const BOX = 200;
const VIEW = BOX / SCALE;
const VIEW_BOX = `${MIDDLE.x - VIEW / 2} ${MIDDLE.y - VIEW / 2} ${VIEW} ${VIEW}`;

const DRAWING = launchDrawing();
// In the mark's units (800 across): the pen's line, the hexagon's finished line, and the glow round it.
const PEN = 14;
const HEX_LINE = 34;
const GLOW = 90;
const HEX_PATH = `${DRAWING.hex.corners.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join("")}Z`;

// Timings, all inside 1.2 seconds: the splash's 4 dims to a guide (120 ms) as the pen traces it and carries on round
// the hexagon (760 ms), the 4 fills and the hexagon firms up with a short glow (180 ms), then the cover fades onto
// the app (200 ms). The app loads underneath the whole time; if it is not ready yet, the finished logo waits.
const GUIDE_MS = 120;
const PEN_MS = 760;
const SETTLE_MS = 180;
const FADE_MS = 200;
const GUIDE = 0.15;
// A steady pen: quick to get going, easing into the close.
const PEN_EASE = Easing.bezier(0.4, 0, 0.2, 1);

/**
 * The launch hand-off: the native splash gives way to this cover, which draws the 4Core mark like a pen, from the
 * top of the 4 down its diagonal and round, then carries the same line on round a hexagon, closing where it joined
 * the 4. With Reduce Motion the finished logo fades in instead, with no drawing.
 */
export function LaunchCover({ ready }: { ready: boolean }) {
  const c = useColours();
  const still = useReduceMotion();
  const [drawn, setDrawn] = useState(false);
  const [gone, setGone] = useState(false);
  const pen = useSharedValue(0);
  const fill = useSharedValue(1);
  const settle = useSharedValue(0);
  const fade = useSharedValue(1);

  const onLayout = () => {
    void SplashScreen.hideAsync();
    const done = (finished?: boolean) => {
      "worklet";
      if (finished) scheduleOnRN(setDrawn, true);
    };
    if (still) {
      settle.set(withTiming(1, { duration: FADE_MS, easing: ease.out }, done));
      return;
    }
    fill.set(
      withSequence(
        withTiming(GUIDE, { duration: GUIDE_MS, easing: ease.out }),
        withTiming(GUIDE, { duration: PEN_MS - GUIDE_MS }),
        withTiming(1, { duration: SETTLE_MS, easing: ease.out }),
      ),
    );
    pen.set(
      withTiming(1, { duration: PEN_MS, easing: PEN_EASE }, (finished) => {
        if (finished) settle.set(withTiming(1, { duration: SETTLE_MS, easing: ease.out }, done));
      }),
    );
  };

  useEffect(() => {
    if (!ready || !drawn) return;
    fade.set(
      withTiming(0, { duration: FADE_MS, easing: ease.out }, (finished) => {
        if (finished) scheduleOnRN(setGone, true);
      }),
    );
  }, [ready, drawn, fade]);

  const penProps = useAnimatedProps(() => ({
    strokeDashoffset: DRAWING.total * (1 - pen.get()),
    strokeOpacity: still ? 0 : 1,
  }));
  const fillProps = useAnimatedProps(() => ({ fillOpacity: fill.get() }));
  const hexProps = useAnimatedProps(() => ({ strokeOpacity: settle.get() }));
  // The glow swells and is gone within the settle: there and back, never a lingering halo.
  const glowProps = useAnimatedProps(() => ({ strokeOpacity: still ? 0 : Math.sin(Math.PI * settle.get()) * 0.35 }));
  const coverStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));
  // The logo opens a touch larger as the cover fades, so it reads as opening onto the app.
  const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : 1 + (1 - fade.get()) * 0.06 }] }));

  if (gone) return null;
  return (
    <Animated.View
      onLayout={onLayout}
      pointerEvents={ready && drawn ? "none" : "auto"}
      accessible
      accessibilityLabel="4Core, loading"
      style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, alignItems: "center", justifyContent: "center" }, coverStyle]}
    >
      <Animated.View style={[{ width: BOX, height: BOX }, logoStyle]}>
        <Svg width={BOX} height={BOX} viewBox={VIEW_BOX}>
          <AnimatedPath d={HEX_PATH} fill="none" stroke={c.accentText} strokeWidth={GLOW} strokeLinejoin="round" animatedProps={glowProps} />
          <AnimatedPath d={FOUR_PATH} fill={c.accentText} animatedProps={fillProps} />
          <AnimatedPath d={HEX_PATH} fill="none" stroke={c.accentText} strokeWidth={HEX_LINE} strokeLinejoin="round" animatedProps={hexProps} />
          <AnimatedPath
            d={DRAWING.path}
            fill="none"
            stroke={c.accentText}
            strokeWidth={PEN}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={[DRAWING.total, DRAWING.total]}
            animatedProps={penProps}
          />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}
