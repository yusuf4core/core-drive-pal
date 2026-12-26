// The exercise sheet's frame around its content (ExerciseSheetContent): as a form sheet, a header with Close (and, over a
// running workout, the rest left) and the content scrolling under it; as the pushed exercise page, just the scrolling
// content under the page's own header.
import { sheetWords } from "@4core/core/exercise-sheet-view";
import { X } from "lucide-react-native";
import { useState, type RefObject } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconButton, KeyboardScroll, space, Text, touch, useColours, type KeyboardScrollRef } from "@/ui";
import { ExerciseSheetContent, type ExerciseSheetContentProps } from "./ExerciseSheetContent";

export type ExerciseSheetViewProps = Omit<ExerciseSheetContentProps, "scrollToY"> & {
  /** As a sheet: the close button over the top. Left out on the pushed page, which has its own back button. */
  onClose?: () => void;
  /** Over a running workout: the rest left, as the rest bar reads it ("Rest 01:12", then "Rest over"). */
  restLine?: { text: string; spoken: string } | null;
  scrollRef?: RefObject<KeyboardScrollRef | null>;
};

export function ExerciseSheetView({ onClose, restLine, scrollRef, ...content }: ExerciseSheetViewProps) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  // Once the content has moved up under the header, a hairline marks the header's edge (as a scrolled navigation bar
  // does), so nothing reads as a clipped sliver under Close.
  const [scrolled, setScrolled] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: onClose ? c.surface : c.bg }}>
      {onClose ? (
        // collapsable={false}: a form sheet expects its header as one native view beside the scroll view (SheetScreen).
        <View
          collapsable={false}
          style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.sm, backgroundColor: c.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: scrolled ? c.border : "transparent" }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            {restLine ? <Text variant="label" tone="muted" accessibilityRole="timer" accessibilityLabel={restLine.spoken} style={{ fontVariant: ["tabular-nums"] }}>{restLine.text}</Text> : null}
          </View>
          <IconButton icon={<X size={20} color={c.text} />} label={sheetWords().close} size={touch} onPress={onClose} />
        </View>
      ) : null}
      {/* react-native-screens stretches a form sheet's scroll view over the whole sheet when it finds one in its own
          layout path; inside its own view it keeps the space flex gives it. */}
      <View collapsable={false} style={{ flex: 1 }}>
        <KeyboardScroll
          ref={scrollRef}
          contentInsetAdjustmentBehavior={onClose ? "never" : "automatic"}
          style={{ flex: 1 }}
          onScroll={onClose ? (e) => setScrolled(e.nativeEvent.contentOffset.y > 1) : undefined}
          scrollEventThrottle={64}
          contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: onClose ? space.sm : space.lg, paddingBottom: space.xxxl + insets.bottom, gap: space.xxl }}
        >
          <ExerciseSheetContent {...content} scrollToY={(y) => scrollRef?.current?.scrollTo({ y: Math.max(0, y - space.sm), animated: true })} />
        </KeyboardScroll>
      </View>
    </View>
  );
}
