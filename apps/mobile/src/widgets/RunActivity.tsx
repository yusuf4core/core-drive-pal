// A run, walk or ride on the iPhone lock screen and in the Dynamic Island: time, distance and pace. iOS counts the
// clock up itself; the app updates distance and pace as fixes arrive (runOutside in packages/core/src/outside-app.ts).
// Never the route or where the member is. A 'widget' function runs on its own: everything it uses comes in props.
import { HStack, Image, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { accessibilityHidden, accessibilityLabel, font, frame, foregroundStyle, monospacedDigit, padding } from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";

export type RunActivityProps = {
  title: string;
  running: boolean;
  /** When the clock would have started had there been no pauses: now minus moving time, when this was sent. */
  clockFrom: number;
  time: string;
  status: string | null;
  distance: string;
  distanceUnit: string;
  /** Empty before there is a pace: it is then left out. */
  pace: string;
  paceUnit: string;
  /** The pace in words, for VoiceOver. */
  paceSpoken: string;
  /** “Open 4Core to carry on”: shown when the app has gone quiet (closed mid-run). */
  stopped: string;
  /** “Time”, “Distance” and “Pace”. */
  labels: { time: string; distance: string; pace: string };
  /** The dark accent: Live Activities sit on a dark panel, and the Dynamic Island is black. */
  accent: string;
};

const RunActivity = (props: RunActivityProps, env: LiveActivityEnvironment) => {
  "widget";
  // Stale means no word from the app for minutes (it was closed): the time stands still rather than count on.
  const stale = env.isStale === true;
  const counting = props.running && !stale;
  const status = stale ? props.stopped : props.status;
  const accent = props.accent;
  // Counting up: from clockFrom, to a day later, which no session reaches.
  const range = { lower: new Date(props.clockFrom), upper: new Date(props.clockFrom + 86_400_000) };
  const clock = (size: number) =>
    counting ? (
      <Text timerInterval={range} countsDown={false} modifiers={[font({ size, weight: "semibold" }), monospacedDigit()]} />
    ) : (
      <Text modifiers={[font({ size, weight: "semibold" }), monospacedDigit()]}>{props.time}</Text>
    );
  const muted = foregroundStyle({ type: "hierarchical", style: "secondary" });
  const stat = (label: string, value: string, unit: string, spoken?: string) => (
    <VStack alignment="leading" spacing={2}>
      <Text modifiers={[font({ size: 12 }), muted]}>{label}</Text>
      <HStack spacing={3}>
        <Text modifiers={[font({ size: 22, weight: "semibold" }), monospacedDigit(), ...(spoken ? [accessibilityLabel(spoken)] : [])]}>{value}</Text>
        <Text modifiers={[font({ size: 13 }), muted]}>{unit}</Text>
      </HStack>
    </VStack>
  );
  const icon = counting ? "figure.run" : "pause.circle.fill";
  // The icon says what the words beside it already say.
  const mark = <Image systemName={icon} color={accent} modifiers={[accessibilityHidden()]} />;
  return {
    banner: (
      <VStack alignment="leading" spacing={10} modifiers={[padding({ all: 16 })]}>
        <HStack>
          {mark}
          <Text modifiers={[font({ size: 15, weight: "semibold" })]}>{props.title}</Text>
          <Spacer />
          {status ? <Text modifiers={[font({ size: 13 }), muted]}>{status}</Text> : null}
        </HStack>
        <HStack alignment="bottom" spacing={20}>
          {/* A fixed width: a counting clock would otherwise stretch the column and push Distance and Pace away. */}
          <VStack alignment="leading" spacing={2} modifiers={[frame({ width: 92, alignment: "leading" })]}>
            <Text modifiers={[font({ size: 12 }), muted]}>{props.labels.time}</Text>
            {clock(22)}
          </VStack>
          {stat(props.labels.distance, props.distance, props.distanceUnit)}
          {props.pace ? stat(props.labels.pace, props.pace, props.paceUnit, props.paceSpoken) : null}
        </HStack>
      </VStack>
    ),
    compactLeading: mark,
    compactTrailing: <Text modifiers={[monospacedDigit(), foregroundStyle(accent)]}>{`${props.distance} ${props.distanceUnit}`}</Text>,
    minimal: <Image systemName={icon} color={accent} />,
    expandedLeading: (
      <VStack alignment="leading" modifiers={[padding({ leading: 8 })]}>
        <Text modifiers={[font({ size: 13 }), muted]}>{status ?? props.labels.time}</Text>
        {clock(24)}
      </VStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" modifiers={[padding({ trailing: 8 })]}>
        <Text modifiers={[font({ size: 13 }), muted]}>{props.labels.distance}</Text>
        <Text modifiers={[font({ size: 24, weight: "semibold" }), monospacedDigit()]}>{`${props.distance} ${props.distanceUnit}`}</Text>
      </VStack>
    ),
    expandedBottom: props.pace ? (
      <HStack spacing={6} modifiers={[padding({ horizontal: 8 })]}>
        <Text modifiers={[font({ size: 14 }), muted]}>{props.labels.pace}</Text>
        <Text modifiers={[font({ size: 14, weight: "semibold" }), monospacedDigit(), accessibilityLabel(props.paceSpoken)]}>{`${props.pace} ${props.paceUnit}`}</Text>
        <Spacer />
      </HStack>
    ) : undefined,
  };
};

export default createLiveActivity("RunActivity", RunActivity);
