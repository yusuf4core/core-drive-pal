// One full-screen moment: a league result, a level, a streak or new badges.
import { t as tx } from "@/lib/i18n";
import { celebrationText, type Celebration } from "@4core/core/celebrations";
import { celebratedBadge } from "@4core/core/badge-list";
import { BADGES } from "@4core/core/game";
import { Compass, Dumbbell, Flame, Salad, Share2, Users } from "lucide-react-native";
import { useEffect, type ReactNode } from "react";
import { AccessibilityInfo, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { BRAND_CONFETTI, blankArt, CONFETTI, medalArt, medalColour, type Medal } from "@/components/league/art";
import { Badge, LeagueBadge } from "@/components/league/LeagueBadge";
import { playCelebration } from "@/lib/celebration-sound";
import { haptic } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { useUnits } from "@/lib/prefs";
import { Button, fixed, space, useColours, useScheme, Text } from "@/ui";
import { Confetti } from "./Confetti";
import { FlipBadge } from "./FlipBadge";

const badgeOf = (code: string) => BADGES.find((b) => b.id === code);
const FAMILY: Record<string, Medal> = { Consistency: "streak", Strength: "strength", Fuel: "fuel", Explorer: "explorer", Social: "social" };
const ICONS: Record<Exclude<Medal, "level">, typeof Flame> = { streak: Flame, strength: Dumbbell, fuel: Salad, explorer: Compass, social: Users };

const medalOf = (x: Celebration): Medal => (x.kind === "badges" ? (FAMILY[badgeOf(x.codes[0]!)?.family ?? ""] ?? "social") : x.kind === "streak" ? "streak" : "level");

/** A medal with a number or a picture on it. */
function MedalBadge({ x, size }: { x: Celebration; size: number }) {
  const medal = medalOf(x);
  const Icon = medal === "level" ? null : ICONS[medal];
  const number = x.kind === "level" ? x.level : x.kind === "streak" ? x.days : null;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View style={StyleSheet.absoluteFill}><Badge art={medalArt(medal)} size={size} sheen name={tx("screens:celebrate.celebrationScreen.medal", { medal })} /></View>
      {number !== null ? <Text allowFontScaling={false} style={{ fontFamily: "Saira_700Bold", fontSize: size * 0.28, lineHeight: size * 0.38, color: fixed.white }}>{number}</Text> : Icon ? <Icon size={size * 0.32} strokeWidth={2} color={fixed.white} /> : null}
    </View>
  );
}

type Props = { x: Celebration; onDone: () => void; onShare: () => void };

export function CelebrationScreen({ x, onDone, onShare }: Props) {
  const c = useColours();
  const scheme = useScheme();
  const still = useReduceMotion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // The done line in the member's weight unit, as on the Badges list (the volume badge in lb, for one).
  const unit = useUnits().weight;
  const look = celebrationText(x, (code) => celebratedBadge(code, unit));
  const size = Math.min(width * 0.56, height * 0.28, 240);
  const glow = look.tier ? CONFETTI[look.tier][0]! : medalColour(medalOf(x));
  const colours = look.tier ? CONFETTI[look.tier] : BRAND_CONFETTI;
  const flips = look.confetti;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${look.eyebrow}. ${look.title}. ${look.body}`);
    // A week that went down, or stayed put, is told quietly.
    if (!look.confetti) return;
    // As the badge lands.
    const t = setTimeout(() => {
      haptic.success();
      void playCelebration();
    }, still ? 100 : 800);
    return () => clearTimeout(t);
    // Once for each celebration.
  }, [x.id]);

  const badge: ReactNode = look.tier ? <LeagueBadge tier={look.tier} size={size} sheen /> : <MedalBadge x={x} size={size} />;
  const before: ReactNode = x.kind === "league" ? <LeagueBadge tier={x.result.tier} size={size} /> : <Badge art={blankArt()} size={size} name="blank" />;
  const enter = (delay: number) => (still ? {} : { entering: FadeInDown.delay(delay).duration(450) });
  const after = flips ? 900 : 150;
  return (
    <Animated.View {...(still ? {} : { entering: FadeIn.duration(250) })} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="34%" rx="95%" ry="52%">
            <Stop offset="0" stopColor={glow} stopOpacity={scheme === "dark" ? 0.4 : 0.5} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#glow)" />
      </Svg>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", gap: space.xxl, padding: space.xl, paddingTop: insets.top + space.xl }}>
        {flips ? <FlipBadge from={before} to={badge} size={size} still={still} /> : <Animated.View {...enter(0)}>{badge}</Animated.View>}
        <Animated.View {...enter(after)} style={{ alignItems: "center", gap: space.sm }}>
          <Text variant="label" tone="muted" align="center">{look.eyebrow}</Text>
          <Text variant="display" align="center" accessibilityRole="header">{look.title}</Text>
          {look.body ? <Text align="center" tone="muted">{look.body}</Text> : null}
        </Animated.View>
      </ScrollView>
      <View style={{ gap: space.md, paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.xl) }}>
        {x.kind === "league" ? <Button label={tx("screens:celebrate.celebrationScreen.share")} variant="secondary" icon={<Share2 size={18} color={c.text} />} onPress={onShare} /> : null}
        <Button label={tx("screens:celebrate.celebrationScreen.continue")} onPress={onDone} />
      </View>
      {look.confetti && !still ? <Confetti colours={colours} delay={750} /> : null}
    </Animated.View>
  );
}
