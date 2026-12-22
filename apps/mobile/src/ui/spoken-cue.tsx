import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";
import { Text } from "./Text";

// A spoken cue for screen readers at a moment that matters (the rest timer's start, skip, 10 seconds and end), never
// on every tick of a clock. One way per platform, never both, or it is read twice:
// - iOS: VoiceOver is told to say it, queued after what it is reading, so it never cuts the member off.
// - Android: announceForAccessibility is deprecated from Android 16, so one small polite live region, kept mounted,
//   whose text changes only when there is something to say.
// To fold into ui/announce.ts once that lands (PR #99): it is the queued, moment-only sibling of useAnnounce.

/** A line to say. `id` changes each time, so the same words can be said again. */
export type Cue = { text: string; id: number };

/** How long the Android region keeps a line before it empties, so swiping onto it later finds nothing stale. */
const CLEAR_AFTER_MS = 5000;

export function SpokenCue({ cue }: { cue: Cue | null }) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!cue) return;
    if (Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibilityWithOptions(cue.text, { queue: true });
      return;
    }
    setText(cue.text);
    const t = setTimeout(() => setText(""), CLEAR_AFTER_MS);
    return () => clearTimeout(t);
  }, [cue]);
  if (Platform.OS !== "android") return null;
  // Out of sight but on screen: TalkBack only reads live regions it can see, so it is 1 pt with clear text, never display none or opacity 0.
  return (
    <View accessibilityLiveRegion="polite" pointerEvents="none" style={{ position: "absolute", top: 0, start: 0, width: 1, height: 1, overflow: "hidden" }}>
      <Text style={{ color: "transparent" }}>{text}</Text>
    </View>
  );
}
