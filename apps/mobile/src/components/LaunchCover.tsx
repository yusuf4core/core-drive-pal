import { BAND, FOUR_PATH, launchMark } from "@4core/core/launch-mark";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useReduceMotion } from "@/lib/motion";
import { ease, useColours } from "@/ui";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const MARK = launchMark();
// The native splash draws the 4 108pt wide, its box in the middle of the screen (app.config.ts). The cover keeps
// that size. The finished mark centres the hexagon on the 4's ink instead, so the 4 first slides a few points into
// place (from its box centre to its ink centre).
const SCALE = 108 / 802;
const BOX = 210;
const VIEW = BOX / SCALE;
const VIEW_BOX = `${MARK.ink[0] - VIEW / 2} ${MARK.ink[1] - VIEW / 2} ${VIEW} ${VIEW}`;
const SLIDE = { x: (MARK.ink[0] - MARK.box[0]) * SCALE, y: (MARK.ink[1] - MARK.box[1]) * SCALE };
// In the mark's units: the thin pen that traces the 4's outline, and the glow round the finished line.
const PEN = 14;
const GLOW = 100;

// Timings, 1.18 seconds in all: the splash's 4 slides into place and dims to a guide (120 ms), the pen traces it
// and carries on as one line out to the hexagon and round (720 ms), a short glow (160 ms), then the cover fades onto
// the app (180 ms). The app loads underneath the whole time; if it is not ready yet, the finished mark waits.
const GUIDE_MS = 120;
const PEN_MS = 720;
const GLOW_MS = 160;
const FADE_MS = 180;
const GUIDE = 0.15;
// A steady pen: quick to get going, easing into the close.
const PEN_EASE = Easing.bezier(0.4, 0, 0.2, 1);
const OUTLINE_SHARE = MARK.outline.length / MARK.total;
// The 4 fills, and its thin outline fades, over the first stretch of the full-width line.
const FILL_SHARE = 0.18;

/**
 * The launch hand-off: the native splash gives way to this cover, which draws the launch mark as one pen line. A
 * thin line traces the 4 from the foot of its upright, round and back; then, without lifting, a full-width line
 * runs up the upright, out past the tip to the hexagon, and round, closing where it joined. With Reduce Motion the
 * splash's 4 fades out and the finished mark fades in instead, with no drawing and no movement.
 */
export function LaunchCover({ ready }: { ready: boolean }) {
  const c = useColours();
  // Our hook reads the setting asynchronously; Reanimated's reads it on the first frame, which the launch needs.
  const reduceMotion = useReduceMotion();
  const reducedAtLaunch = useReducedMotion();
  const still = reduceMotion || reducedAtLaunch;
  const [drawn, setDrawn] = useState(false);
  const [gone, setGone] = useState(false);
  const intro = useSharedValue(0);
  const pen = useSharedValue(still ? 1 : 0);
  const glow = useSharedValue(0);
  const show = useSharedValue(still ? 0 : 1);
  const fade = useSharedValue(1);

  const onLayout = () => {
    void SplashScreen.hideAsync();
    const done = (finished?: boolean) => {
      "worklet";
      if (finished) scheduleOnRN(setDrawn, true);
    };
    if (still) {
      // Fades are what Reduce Motion asks for, so these two always run (Reanimated would otherwise skip them).
      // The splash's 4 fades out, then the finished mark fades in (the 4 sits a few points apart in each, so a
      // cross-fade would show it twice). After a beat, so the first frames are on screen.
      show.set(withDelay(100, withTiming(1, { duration: 320, reduceMotion: ReduceMotion.Never }, done), ReduceMotion.Never));
      return;
    }
    intro.set(withTiming(1, { duration: GUIDE_MS, easing: ease.out }));
    pen.set(
      withDelay(
        GUIDE_MS,
        withTiming(1, { duration: PEN_MS, easing: PEN_EASE }, (finished) => {
          if (finished) glow.set(withTiming(1, { duration: GLOW_MS, easing: ease.out }, done));
        }),
      ),
    );
  };

  useEffect(() => {
    if (!ready || !drawn) return;
    fade.set(
      withTiming(0, { duration: FADE_MS, easing: ease.out, reduceMotion: ReduceMotion.Never }, (finished) => {
        if (finished) scheduleOnRN(setGone, true);
      }),
    );
  }, [ready, drawn, fade]);

  // How far the 4 has filled: 0 while the outline is traced, 1 once the line is a little way up the upright.
  // Each animated prop reads pen itself, so Reanimated sees it change.
  const filled = (progress: number) => {
    "worklet";
    return Math.min(1, Math.max(0, (progress - OUTLINE_SHARE) / FILL_SHARE));
  };
  const slideStyle = useAnimatedStyle(() => {
    const left = still ? 0 : 1 - intro.get();
    return { transform: [{ translateX: SLIDE.x * left }, { translateY: SLIDE.y * left }] };
  });
  const fillProps = useAnimatedProps(() => {
    const base = 1 - (1 - GUIDE) * intro.get();
    return { fillOpacity: still ? 1 : base + (1 - base) * filled(pen.get()) };
  });
  const outlineProps = useAnimatedProps(() => ({
    strokeDashoffset: MARK.outline.length * (1 - Math.min(1, pen.get() / OUTLINE_SHARE)),
    strokeOpacity: still ? 0 : 1 - filled(pen.get()),
  }));
  const lineProps = useAnimatedProps(() => ({
    strokeDashoffset: MARK.line.length * (1 - Math.min(1, Math.max(0, (pen.get() - OUTLINE_SHARE) / (1 - OUTLINE_SHARE)))),
  }));
  // The glow swells and is gone within its 160 ms: there and back, never a lingering halo.
  const glowProps = useAnimatedProps(() => ({ strokeOpacity: Math.sin(Math.PI * glow.get()) * 0.3 }));
  const coverStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));
  // The mark opens a touch larger as the cover fades, so it reads as opening onto the app.
  const splashStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - 2 * show.get()),
    transform: [{ translateX: SLIDE.x }, { translateY: SLIDE.y }],
  }));
  const markStyle = useAnimatedStyle(() => ({
    opacity: still ? Math.max(0, 2 * show.get() - 1) : 1,
    transform: [{ scale: still ? 1 : 1 + (1 - fade.get()) * 0.06 }],
  }));

  if (gone) return null;
  return (
    <Animated.View
      onLayout={onLayout}
      pointerEvents={ready && drawn ? "none" : "auto"}
      accessible
      accessibilityLabel="4Core, loading"
      style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, alignItems: "center", justifyContent: "center" }, coverStyle]}
    >
      {still ? (
        <Animated.View style={[{ position: "absolute", width: BOX, height: BOX }, splashStyle]}>
          <Svg width={BOX} height={BOX} viewBox={VIEW_BOX}>
            <Path d={FOUR_PATH} fill={c.accentText} />
          </Svg>
        </Animated.View>
      ) : null}
      <Animated.View style={[{ width: BOX, height: BOX }, markStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, slideStyle]}>
          <Svg width={BOX} height={BOX} viewBox={VIEW_BOX}>
            <AnimatedPath d={FOUR_PATH} fill={c.accentText} animatedProps={fillProps} />
          </Svg>
        </Animated.View>
        <View style={StyleSheet.absoluteFill}>
          <Svg width={BOX} height={BOX} viewBox={VIEW_BOX}>
            <AnimatedPath d={MARK.line.path} fill="none" stroke={c.accentText} strokeWidth={GLOW} strokeLinejoin="round" animatedProps={glowProps} />
            <AnimatedPath
              d={MARK.outline.path}
              fill="none"
              stroke={c.accentText}
              strokeWidth={PEN}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={[MARK.outline.length, MARK.outline.length]}
              animatedProps={outlineProps}
            />
            <AnimatedPath
              d={MARK.line.path}
              fill="none"
              stroke={c.accentText}
              strokeWidth={BAND}
              strokeLinejoin="miter"
              strokeMiterlimit={4}
              strokeDasharray={[MARK.line.length, MARK.line.length]}
              animatedProps={lineProps}
            />
          </Svg>
        </View>
      </Animated.View>
    </Animated.View>
  );
}
