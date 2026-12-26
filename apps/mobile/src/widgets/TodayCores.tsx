// The iPhone home-screen widget: today's 4 Cores and the streak, small and medium. What it shows comes from
// homeWidget in packages/core/src/home-widget.ts, and only that: never weight, body metrics, food or messages, because
// anyone can see a home screen. A tap opens Today. A 'widget' function runs on its own: everything it uses, colours
// included, comes in through props. Android draws the same from TodayCoresAndroid.tsx.
import { Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { accessibilityElement, accessibilityHidden, accessibilityLabel, containerBackground, font, foregroundStyle, frame, gaugeStyle, lineLimit, minimumScaleFactor, monospacedDigit, padding, renderingMode, resizable, tint, widgetURL } from "@expo/ui/swift-ui/modifiers";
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

export type TodayCoresProps = HomeWidgetData & {
  colours: { light: WidgetColours; dark: WidgetColours };
  /**
   * The app's streak flame as a PNG the widget can read, and whether it is the filled one (lib/widget-flame.ts). Left
   * out when there is none: never null, which the iPhone cannot store (lib/home-widget-send.ts).
   */
  flame?: { uri: string; filled: boolean };
};

const TodayCores = (props: TodayCoresProps, env: WidgetEnvironment) => {
  "widget";
  const c = env.colorScheme === "dark" ? props.colours.dark : props.colours.light;
  const small = env.widgetFamily === "systemSmall";
  // Medium: the number sits over the ring (a Gauge's own value label is not drawn in a widget), the name under it.
  const ring = (core: HomeWidgetCore) => (
    <ZStack>
      <Gauge value={core.pct / 100} modifiers={[gaugeStyle("circularCapacity"), tint(c.core[core.id])]} />
      <Text modifiers={[font({ size: 13, weight: "semibold" }), monospacedDigit(), foregroundStyle(c.text), lineLimit(1), minimumScaleFactor(0.85)]}>{core.text}</Text>
    </ZStack>
  );
  // Small: one row per Core, its full name and a large number, so it reads without colour or a legend (a tinted home
  // screen draws everything in one tint). No colour mark: “Performance” needs the room on the smallest phones. Four
  // rings would leave room only for letters.
  const row = (core: HomeWidgetCore) => (
    <HStack spacing={4}>
      <Text modifiers={[font({ size: 13, weight: "medium" }), foregroundStyle(c.text), lineLimit(1), minimumScaleFactor(0.85)]}>{core.label}</Text>
      <Spacer minLength={0} />
      <Text modifiers={[font({ size: 15, weight: "semibold" }), monospacedDigit(), foregroundStyle(c.text), lineLimit(1)]}>{core.text}</Text>
    </HStack>
  );
  // The app's own lucide flame (STREAK_FLAME_PATH in core), drawn as a template so it takes the colour, and the tint on
  // a tinted home screen: filled in Energy with a streak, a muted outline with none. Nothing to read: the sentence below
  // says it all.
  const flame = props.flame ? (
    <Image
      uiImage={props.flame.uri}
      color={props.flame.filled ? c.streak : c.muted}
      modifiers={[resizable(), renderingMode("template"), frame({ width: small ? 14 : 16, height: small ? 14 : 16 }), accessibilityHidden(true)]}
    />
  ) : null;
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
    return (
      <VStack alignment="leading" spacing={4} modifiers={root}>
        {props.cores.map((core) => (
          <VStack key={core.id}>{row(core)}</VStack>
        ))}
        <Spacer />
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
        {/* 4 pt between flame and words, as on the small widget and the app's streak badge. */}
        <HStack spacing={4}>
          {flame}
          <Text modifiers={[font({ size: 13, weight: "medium" }), foregroundStyle(c.muted), lineLimit(1)]}>{props.streakLine}</Text>
        </HStack>
      </HStack>
      <HStack spacing={0}>
        {props.cores.map((core, i) => (
          <HStack key={core.id} spacing={0}>
            {i > 0 ? <Spacer /> : null}
            <VStack spacing={4} modifiers={[padding({ horizontal: 2 })]}>
              {ring(core)}
              <Text modifiers={[font({ size: 12 }), foregroundStyle(c.muted), lineLimit(1), minimumScaleFactor(0.85)]}>{core.label}</Text>
            </VStack>
          </HStack>
        ))}
      </HStack>
    </VStack>
  );
};

export default createWidget("TodayCores", TodayCores);
