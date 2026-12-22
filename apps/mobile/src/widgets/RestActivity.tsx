// The rest timer on the iPhone lock screen and in the Dynamic Island. iOS counts the clock down itself, so the app
// only starts it, changes it when the rest changes, and ends it. What it shows comes from restOutside in
// packages/core/src/outside-app.ts. A 'widget' function runs on its own: everything it uses comes in through props.
import { HStack, Image, ProgressView, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { accessibilityHidden, accessibilityLabel, font, frame, foregroundStyle, labelsHidden, monospacedDigit, padding, tint } from "@expo/ui/swift-ui/modifiers";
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
  // The timer icon says what “Rest” beside it already says; the checkmark alone says Rest over.
  const timer = <Image systemName="timer" color={accent} modifiers={[accessibilityHidden()]} />;
  const done = <Image systemName="checkmark" color={accent} modifiers={[accessibilityLabel(props.over)]} />;
  return {
    banner: (
      <VStack alignment="leading" spacing={8} modifiers={[padding({ all: 16 })]}>
        <HStack>
          {timer}
          <Text modifiers={[font({ size: 15, weight: "semibold" })]}>{props.title}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 13 }), foregroundStyle({ type: "hierarchical", style: "secondary" })]}>{props.label}</Text>
        </HStack>
        {clock(40)}
        {over ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint(accent), labelsHidden()]} />}
        {props.next ? <Text modifiers={[font({ size: 15 })]}>{props.next}</Text> : null}
      </VStack>
    ),
    compactLeading: timer,
    compactTrailing: over ? done : <Text timerInterval={range} countsDown modifiers={[monospacedDigit(), foregroundStyle(accent), frame({ width: 48, alignment: "trailing" })]} />,
    minimal: <Image systemName="timer" color={accent} />,
    expandedLeading: (
      <VStack alignment="leading" modifiers={[padding({ leading: 8 })]}>
        <Text modifiers={[font({ size: 13 }), foregroundStyle({ type: "hierarchical", style: "secondary" })]}>{props.label}</Text>
        <Text modifiers={[font({ size: 15, weight: "semibold" })]}>{props.title}</Text>
      </VStack>
    ),
    // Over, “Rest over” is too long for the corner: a checkmark there, and the words below at a size that fits.
    expandedTrailing: over ? done : clock(28),
    expandedBottom: (
      <VStack alignment="leading" spacing={6} modifiers={[padding({ horizontal: 8 })]}>
        {over ? <Text modifiers={[font({ size: 17, weight: "semibold" })]}>{props.over}</Text> : null}
        {over ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint(accent), labelsHidden()]} />}
        {props.next ? <Text modifiers={[font({ size: 14 })]}>{props.next}</Text> : null}
      </VStack>
    ),
  };
};

export default createLiveActivity("RestActivity", RestActivity);
