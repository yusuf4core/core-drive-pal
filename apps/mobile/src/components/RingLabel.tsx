import { useWindowDimensions, View } from "react-native";
import { ringLabelSizes, type RingLine } from "@/lib/ring-label";
import { CountUp, formatCount, Text, useColours, type CountFormat } from "@/ui";
import { useBoldText } from "@/ui/system-settings";

export type RingLabelLine = RingLine & {
  tone?: "default" | "muted";
  /** Counts up to this number instead of showing `text`. `text` is still what is measured, so pass the final figure. */
  count?: { value: number; format: CountFormat };
};

/**
 * Words and numbers centred in a hexagon track, sized as one block so they stay inside the ring with clear space
 * at every text size (ringLabelSizes). The ring's own accessibility label speaks for it.
 */
export function RingLabel({ radius, stroke, lines }: { radius: number; stroke: number; lines: RingLabelLine[] }) {
  const c = useColours();
  const { fontScale } = useWindowDimensions();
  const bold = useBoldText();
  const sizes = ringLabelSizes(radius, stroke, lines.map((l) => (l.count ? { ...l, text: formatCount(l.count.value, l.count.format) } : l)), fontScale, bold);
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
      {lines.map((l, i) => {
        const size = sizes[i]!;
        return l.count ? (
          <CountUp key={i} value={l.count.value} format={l.count.format} variant={l.variant} tone={l.tone ?? "default"} allowFontScaling={false} style={{ ...size, color: l.tone === "muted" ? c.textMuted : c.text }} />
        ) : (
          <Text key={i} variant={l.variant} tone={l.tone ?? "default"} allowFontScaling={false} numberOfLines={1} style={size}>{l.text}</Text>
        );
      })}
    </View>
  );
}
