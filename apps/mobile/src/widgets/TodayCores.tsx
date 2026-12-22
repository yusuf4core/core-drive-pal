// The iPhone home-screen widget: today's 4 Cores and the streak, small and medium. What it shows comes from
// homeWidget in packages/core/src/home-widget.ts, and only that: never weight, body metrics, food or messages, because
// anyone can see a home screen. A tap opens Today. A 'widget' function runs on its own: everything it uses, colours
// included, comes in through props. Android draws the same from TodayCoresAndroid.tsx.
import { Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { accessibilityElement, accessibilityLabel, containerBackground, font, foregroundStyle, gaugeStyle, lineLimit, minimumScaleFactor, monospacedDigit, padding, tint, widgetURL } from "@expo/ui/swift-ui/modifiers";
import type { HomeWidgetCore } from "@4core/core/home-widget";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { HomeWidgetData } from "@4core/core/home-widget";

export type WidgetColours = {
  bg: string;
  text: string;
  muted: string;
  streak: string;
  /** The streak's words where the flame colour would be too faint to read as text (Android). */
  streakText: string;
  core: { energy: string; performance: string; hydration: string; recovery: string };
  /** The same, faint, behind each ring (Android draws its own track; iOS ignores these). */
  track: { energy: string; performance: string; hydration: string; recovery: string };
};

export type TodayCoresProps = HomeWidgetData & { colours: { light: WidgetColours; dark: WidgetColours } };

const TodayCores = (props: TodayCoresProps, env: WidgetEnvironment) => {
  "widget";
  const c = env.colorScheme === "dark" ? props.colours.dark : props.colours.light;
  const small = env.widgetFamily === "systemSmall";
  // The number sits over the ring: a Gauge's own value label is not drawn in a widget. On the small widget the Core's
  // letter sits above it, so the rings read apart without colour (a tinted home screen draws all four in one tint).
  const ring = (core: HomeWidgetCore) => (
    <ZStack>
      <Gauge value={core.pct / 100} modifiers={[gaugeStyle("circularCapacity"), tint(c.core[core.id])]} />
      <VStack spacing={0}>
        {small ? <Text modifiers={[font({ size: 9, weight: "bold" }), foregroundStyle(c.muted)]}>{core.short}</Text> : null}
        <Text modifiers={[font({ size: small ? 11 : 12, weight: "semibold" }), monospacedDigit(), foregroundStyle(c.text), lineLimit(1), minimumScaleFactor(0.6)]}>{core.text}</Text>
      </VStack>
    </ZStack>
  );
  const flame = <Image systemName="flame.fill" color={props.streakDays > 0 ? c.streak : c.muted} size={small ? 12 : 14} />;
  // VoiceOver reads the widget as one sentence: the Cores with their names, then the streak.
  const root = [containerBackground(c.bg, "widget"), widgetURL(props.url), accessibilityElement("ignore"), accessibilityLabel(props.spoken)];

  if (!props.signedIn) {
    return (
      <HStack modifiers={root}>
        <VStack alignment="leading" spacing={6}>
          <Text modifiers={[font({ size: 15, weight: "semibold" }), foregroundStyle(c.text)]}>{props.title}</Text>
          <Text modifiers={[font({ size: 13 }), foregroundStyle(c.muted), lineLimit(3), minimumScaleFactor(0.8)]}>{props.message}</Text>
          <Spacer />
        </VStack>
        <Spacer />
      </HStack>
    );
  }

  if (small) {
    const [a, b, d, e] = props.cores;
    return (
      <VStack spacing={6} modifiers={root}>
        <HStack spacing={8}>
          {a ? ring(a) : null}
          {b ? ring(b) : null}
        </HStack>
        <HStack spacing={8}>
          {d ? ring(d) : null}
          {e ? ring(e) : null}
        </HStack>
        <HStack spacing={4}>
          {flame}
          <Text modifiers={[font({ size: 12, weight: "medium" }), foregroundStyle(c.muted), lineLimit(1), minimumScaleFactor(0.7)]}>{props.streakLine}</Text>
        </HStack>
      </VStack>
    );
  }

  return (
    <VStack spacing={10} modifiers={root}>
      <HStack>
        <Text modifiers={[font({ size: 15, weight: "semibold" }), foregroundStyle(c.text)]}>{props.title}</Text>
        <Spacer />
        {flame}
        <Text modifiers={[font({ size: 13, weight: "medium" }), foregroundStyle(c.muted), lineLimit(1)]}>{props.streakLine}</Text>
      </HStack>
      <HStack spacing={0}>
        {props.cores.map((core, i) => (
          <HStack key={core.id} spacing={0}>
            {i > 0 ? <Spacer /> : null}
            <VStack spacing={4} modifiers={[padding({ horizontal: 2 })]}>
              {ring(core)}
              <Text modifiers={[font({ size: 11 }), foregroundStyle(c.muted), lineLimit(1), minimumScaleFactor(0.7)]}>{core.label}</Text>
            </VStack>
          </HStack>
        ))}
      </HStack>
    </VStack>
  );
};

export default createWidget("TodayCores", TodayCores);
