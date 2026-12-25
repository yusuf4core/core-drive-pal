import { DOT } from "@4core/core/workout-session";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "./Text";

/** The gap between two parts: the middle dot with a space either side that never breaks. */
const GAP = `\u00a0${DOT}\u00a0`;

/**
 * A line of parts set apart with middle dots (“3 sets · 6 to 10 reps · Rest 2 min 30 s”) that wraps between whole
 * parts, never leaving a dot at the start or end of a line. Each part is its own wrapping item and carries the dot
 * before it; the row is pulled back by one dot's width and clipped, so the dot of whichever part starts a line (the
 * first included) falls outside and is not seen. A part longer than the line wraps inside itself. Read as one line,
 * the parts joined as they are written.
 */
export function DotLine({ parts, variant = "caption", tone = "muted" }: { parts: ReadonlyArray<string>; variant?: "caption" | "body" | "label"; tone?: "default" | "muted" | "accent" }) {
  // The dot's width at the member's text size, measured from the first one; the line is drawn unseen until then (one
  // frame), so no dot ever shows at a line start.
  const [dotWidth, setDotWidth] = useState(0);
  const spoken = parts.join(` ${DOT} `);
  if (parts.length <= 1) return <Text variant={variant} tone={tone}>{spoken}</Text>;
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={spoken} style={{ overflow: "hidden" }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginStart: -dotWidth, opacity: dotWidth > 0 ? 1 : 0 }}>
        {parts.map((part, i) => (
          <View key={i} style={{ flexDirection: "row", maxWidth: "100%" }}>
            <Text variant={variant} tone={tone} onLayout={i === 0 ? (e) => setDotWidth(e.nativeEvent.layout.width) : undefined}>{GAP}</Text>
            <Text variant={variant} tone={tone} style={{ flexShrink: 1 }}>{part}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
