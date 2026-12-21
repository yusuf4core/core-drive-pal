// The rest timer on the iPhone lock screen and in the Dynamic Island. iOS counts the clock down itself, so the app
// only starts it, changes it when the rest changes, and ends it. What it shows comes from restOutside in
// packages/core/src/outside-app.ts. A 'widget' function runs on its own: everything it uses comes in through props.
import { HStack, Image, ProgressView, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { font, foregroundStyle, labelsHidden, monospacedDigit, padding, tint } from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";

export type RestActivityProps = {
  title: string;
  label: string;
  next: string | null;
  /** Shown once the countdown has run out and the app has not caught up yet. */
  over: string;
  startedAt: number;
  endsAt: number;
  /** The dark accent: Live Activities sit on a dark panel, and the Dynamic Island is black. */
  accent: string;
};

const RestActivity = (props: RestActivityProps, env: LiveActivityEnvironment) => {
  "widget";
  const accent = props.accent;
  const range = { lower: new Date(props.startedAt), upper: new Date(props.endsAt) };
  const over = env.isStale === true;
  const clock = (size: number) =>
    over ? (
      <Text modifiers={[font({ size, weight: "semibold" })]}>{props.over}</Text>
    ) : (
      <Text timerInterval={range} countsDown modifiers={[font({ size, weight: "semibold" }), monospacedDigit()]} />
    );
  return {
    banner: (
      <VStack alignment="leading" spacing={8} modifiers={[padding({ all: 16 })]}>
        <HStack>
          <Image systemName="timer" color={accent} />
          <Text modifiers={[font({ size: 15, weight: "semibold" })]}>{props.title}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 13 }), foregroundStyle({ type: "hierarchical", style: "secondary" })]}>{props.label}</Text>
        </HStack>
        {clock(40)}
        {over ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint(accent), labelsHidden()]} />}
        {props.next ? <Text modifiers={[font({ size: 15 })]}>{props.next}</Text> : null}
      </VStack>
    ),
    compactLeading: <Image systemName="timer" color={accent} />,
    compactTrailing: over ? <Image systemName="checkmark" color={accent} /> : <Text timerInterval={range} countsDown modifiers={[monospacedDigit(), foregroundStyle(accent)]} />,
    minimal: <Image systemName="timer" color={accent} />,
    expandedLeading: (
      <VStack alignment="leading" modifiers={[padding({ leading: 8 })]}>
        <Text modifiers={[font({ size: 13 }), foregroundStyle({ type: "hierarchical", style: "secondary" })]}>{props.label}</Text>
        <Text modifiers={[font({ size: 15, weight: "semibold" })]}>{props.title}</Text>
      </VStack>
    ),
    expandedTrailing: clock(28),
    expandedBottom: (
      <VStack alignment="leading" spacing={6} modifiers={[padding({ horizontal: 8 })]}>
        {over ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint(accent), labelsHidden()]} />}
        {props.next ? <Text modifiers={[font({ size: 14 })]}>{props.next}</Text> : null}
      </VStack>
    ),
  };
};

export default createLiveActivity("RestActivity", RestActivity);
