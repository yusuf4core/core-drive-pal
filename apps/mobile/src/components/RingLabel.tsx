import { useWindowDimensions, View } from "react-native";
import { hexLineRoom } from "@4core/core/hex";
import { RING_PADDING, ringLabelSizes, type RingLine } from "@/lib/ring-label";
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
  // A counting figure is drawn in a box as wide as its line's room in the ring (hexLineRoom in core), digits centred:
  // its field would otherwise keep the width of an earlier, narrower figure and cut the last digit off.
  const room = hexLineRoom(radius, stroke, RING_PADDING, sizes.map((s) => ({ height: s.lineHeight })));
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
      {lines.map((l, i) => {
        const size = sizes[i]!;
        return l.count ? (
          <CountUp key={i} value={l.count.value} format={l.count.format} variant={l.variant} tone={l.tone ?? "default"} allowFontScaling={false} style={{ ...size, ...(room[i] ? { width: room[i], textAlign: "center" } : {}), color: l.tone === "muted" ? c.textMuted : c.text }} />
        ) : (
          <Text key={i} variant={l.variant} tone={l.tone ?? "default"} allowFontScaling={false} numberOfLines={1} style={size}>{l.text}</Text>
        );
      })}
    </View>
  );
}
