import { t } from "@/lib/i18n";
import { leagueTierName, type LeagueTier } from "@4core/core/game";
import { hexPath } from "@4core/core/hex";
import { useEffect, useMemo } from "react";
import { View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { FOUR_PATH } from "@/components/FourMark";
import { useReduceMotion } from "@/lib/motion";
import { leagueArt, type Art } from "./art";
import { fixed } from "@/ui/tokens";

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** A badge's shapes, inside any SVG. `name` keeps its gradients apart from others in the same one. */
export function BadgeArt({ art, name }: { art: Art; name: string }) {
  return (
    <>
      <Defs>
        {art.gradients.map((g) => (
          <LinearGradient key={g.id} id={`${name}-${g.id}`} gradientUnits="userSpaceOnUse" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>
            {g.stops.map(([offset, colour]) => <Stop key={offset} offset={offset} stopColor={colour} />)}
          </LinearGradient>
        ))}
      </Defs>
      {art.shapes.map((s, i) => (
        <Path
          key={i}
          d={s.d}
          fill={s.paint ? `url(#${name}-${s.paint})` : (s.fill ?? "none")}
          opacity={s.opacity ?? 1}
          {...(s.stroke ? { stroke: s.stroke, strokeWidth: s.width ?? 1, strokeLinejoin: "round" as const } : {})}
          {...(s.transform ? { transform: s.transform } : {})}
        />
      ))}
    </>
  );
}

const SWEEP_MS = 1300;
const REST_MS = 3200;

/** A band of light that crosses the badge now and then. In an SVG of its own, so the badge is not drawn again. */
function Sheen({ size, name }: { size: number; name: string }) {
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withRepeat(withSequence(withDelay(900, withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.quad) })), withDelay(REST_MS, withTiming(0, { duration: 0 }))), -1);
    return () => cancelAnimation(x);
  }, [x]);
  const band = useAnimatedProps(() => ({ x: -50 + x.value * 170 }));
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
      <Defs>
        <ClipPath id={`${name}-hex`}><Path d={hexPath(47, 50)} /></ClipPath>
        <LinearGradient id={`${name}-band`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={fixed.white} stopOpacity={0} />
          <Stop offset="0.5" stopColor={fixed.white} stopOpacity={0.5} />
          <Stop offset="1" stopColor={fixed.white} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <G clipPath={`url(#${name}-hex)`}>
        <G transform="rotate(22 50 50)"><AnimatedRect y={-40} width={30} height={180} fill={`url(#${name}-band)`} animatedProps={band} /></G>
      </G>
    </Svg>
  );
}

/** Any badge: its art, and a sheen when it is the main thing on screen. With Reduce Motion on it stays still. */
export function Badge({ art, size, sheen = false, label, name = "badge" }: { art: Art; size: number; sheen?: boolean; label?: string | undefined; name?: string }) {
  const still = useReduceMotion();
  return (
    // With a label it is an image; without one the name is beside it, so the art is hidden rather than read as nothing.
    <View
      accessible={Boolean(label)}
      accessibilityRole={label ? "image" : undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? "yes" : "no-hide-descendants"}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100"><BadgeArt art={art} name={name} /></Svg>
      {sheen && !still ? <Sheen size={size} name={t("screens:league.leagueBadge.sheen", { name })} /> : null}
    </View>
  );
}

type Props = { tier: LeagueTier; size: number; sheen?: boolean; /** Read out. Leave it off where the league's name is beside it. */ label?: string };

/** A league's hexagon badge. */
export function LeagueBadge({ tier, size, sheen = false, label }: Props) {
  const art = useMemo(() => leagueArt(tier, FOUR_PATH), [tier]);
  return <Badge art={art} size={size} sheen={sheen} label={label} name={t("screens:league.leagueBadge.league", { tier: leagueTierName(tier) })} />;
}
