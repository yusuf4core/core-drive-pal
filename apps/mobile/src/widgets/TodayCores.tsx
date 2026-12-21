// The iPhone home-screen widget: today's 4 Cores and the streak, small and medium. What it shows comes from
// homeWidget in packages/core/src/home-widget.ts, and only that: never weight, body metrics, food or messages, because
// anyone can see a home screen. A tap opens Today. A 'widget' function runs on its own: everything it uses, colours
// included, comes in through props. Android draws the same from TodayCoresAndroid.tsx.
import { Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, gaugeStyle, lineLimit, minimumScaleFactor, monospacedDigit, padding, tint, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { HomeWidgetData } from "@4core/core/home-widget";

export type WidgetColours = {
  bg: string;
  text: string;
  muted: string;
  streak: string;
  core: { energy: string; performance: string; hydration: string; recovery: string };
  /** The same, faint, behind each ring (Android draws its own track; iOS ignores these). */
  track: { energy: string; performance: string; hydration: string; recovery: string };
};

export type TodayCoresProps = HomeWidgetData & { colours: { light: WidgetColours; dark: WidgetColours } };

const TodayCores = (props: TodayCoresProps, env: WidgetEnvironment) => {
  "widget";
  const c = env.colorScheme === "dark" ? props.colours.dark : props.colours.light;
  const small = env.widgetFamily === "systemSmall";
  const ring = (id: "energy" | "performance" | "hydration" | "recovery", pct: number) => (
    // The number sits over the ring: a Gauge's own value label is not drawn in a widget.
    <ZStack>
      <Gauge value={pct / 100} modifiers={[gaugeStyle("circularCapacity"), tint(c.core[id])]} />
      <Text modifiers={[font({ size: 14, weight: "semibold" }), monospacedDigit(), foregroundStyle(c.text)]}>{`${pct}`}</Text>
    </ZStack>
  );
  const flame = <Image systemName="flame.fill" color={props.streakDays > 0 ? c.streak : c.muted} size={small ? 12 : 14} />;
  const root = [containerBackground(c.bg, "widget"), widgetURL(props.url)];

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
          {a ? ring(a.id, a.pct) : null}
          {b ? ring(b.id, b.pct) : null}
        </HStack>
        <HStack spacing={8}>
          {d ? ring(d.id, d.pct) : null}
          {e ? ring(e.id, e.pct) : null}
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
              {ring(core.id, core.pct)}
              <Text modifiers={[font({ size: 11 }), foregroundStyle(c.muted), lineLimit(1), minimumScaleFactor(0.7)]}>{core.label}</Text>
            </VStack>
          </HStack>
        ))}
      </HStack>
    </VStack>
  );
};

export default createWidget("TodayCores", TodayCores);
