import { t } from "@/lib/i18n";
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
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useReduceMotion } from "@/lib/motion";
import { ease, useColours } from "@/ui";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const MARK = launchMark();
// The native splash is the background alone (app.config.ts), so the first 4 on screen is the one the pen draws, in
// its final place: the 4 108pt wide, the hexagon centred on its ink.
const SCALE = 108 / 802;
const BOX = 210;
const VIEW = BOX / SCALE;
const VIEW_BOX = `${MARK.ink[0] - VIEW / 2} ${MARK.ink[1] - VIEW / 2} ${VIEW} ${VIEW}`;
// In the mark's units: the thin pen that traces the 4's outline, and the glow round the finished line.
const PEN = 14;
const GLOW = 100;

// Timings, 1.06 seconds in all: the pen traces the 4 from nothing and carries on as one line out to the hexagon and
// round (720 ms), a short glow (160 ms), then the cover fades onto the app (180 ms). The app loads underneath the
// whole time; if it is not ready yet, the finished mark waits.
const PEN_MS = 720;
const GLOW_MS = 160;
const FADE_MS = 180;
// A steady pen: quick to get going, easing into the close.
const PEN_EASE = Easing.bezier(0.4, 0, 0.2, 1);
const OUTLINE_SHARE = MARK.outline.length / MARK.total;
// The 4 fills, and its thin outline fades, over the first stretch of the full-width line.
const FILL_SHARE = 0.18;

/**
 * The launch hand-off: the native splash gives way to this cover, which draws the launch mark as one pen line. A
 * thin line traces the 4 from the foot of its upright, round and back; then, without lifting, a full-width line
 * runs up the upright, out past the tip to the hexagon, and round, closing where it joined. Nothing of the 4 shows
 * before the pen: no splash 4, no guide, no slide. With Reduce Motion the finished mark fades in instead.
 */
export function LaunchCover({ ready }: { ready: boolean }) {
  const c = useColours();
  // Our hook reads the setting asynchronously; Reanimated's reads it on the first frame, which the launch needs.
  const reduceMotion = useReduceMotion();
  const reducedAtLaunch = useReducedMotion();
  const still = reduceMotion || reducedAtLaunch;
  const [drawn, setDrawn] = useState(false);
  const [gone, setGone] = useState(false);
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
      // A fade is what Reduce Motion asks for, so it always runs (Reanimated would otherwise skip it).
      show.set(withTiming(1, { duration: 320, reduceMotion: ReduceMotion.Never }, done));
      return;
    }
    pen.set(
      withTiming(1, { duration: PEN_MS, easing: PEN_EASE }, (finished) => {
        if (finished) glow.set(withTiming(1, { duration: GLOW_MS, easing: ease.out }, done));
      }),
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
  // The 4 starts empty: its fill comes in only as the pen's full-width line sets off up the upright.
  const fillProps = useAnimatedProps(() => ({ fillOpacity: still ? 1 : filled(pen.get()) }));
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
  const markStyle = useAnimatedStyle(() => ({
    opacity: still ? show.get() : 1,
    transform: [{ scale: still ? 1 : 1 + (1 - fade.get()) * 0.06 }],
  }));

  if (gone) return null;
  return (
    <Animated.View
      onLayout={onLayout}
      pointerEvents={ready && drawn ? "none" : "auto"}
      accessible
      accessibilityLabel={t("screens:components.launchCover.n4coreLoading")}
      style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, alignItems: "center", justifyContent: "center" }, coverStyle]}
    >
      <Animated.View style={[{ width: BOX, height: BOX }, markStyle]}>
        <View style={StyleSheet.absoluteFill}>
          <Svg width={BOX} height={BOX} viewBox={VIEW_BOX}>
            <AnimatedPath d={FOUR_PATH} fill={c.accentText} animatedProps={fillProps} />
          </Svg>
        </View>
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
