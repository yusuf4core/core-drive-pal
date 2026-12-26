// The exercise sheet's frame around its content (ExerciseSheetContent): as a form sheet, a close button over the top and
// the content scrolling under it; as the pushed exercise page, just the scrolling content under the page's own header.
import { sheetWords } from "@4core/core/exercise-sheet-view";
import { X } from "lucide-react-native";
import type { RefObject } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconButton, KeyboardScroll, space, useColours, type KeyboardScrollRef } from "@/ui";
import { ExerciseSheetContent, type ExerciseSheetContentProps } from "./ExerciseSheetContent";

export type ExerciseSheetViewProps = ExerciseSheetContentProps & {
  /** As a sheet: the close button over the top. Left out on the pushed page, which has its own back button. */
  onClose?: () => void;
  scrollRef?: RefObject<KeyboardScrollRef | null>;
};

export function ExerciseSheetView({ onClose, scrollRef, ...content }: ExerciseSheetViewProps) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: onClose ? c.surface : c.bg }}>
      {onClose ? (
        // collapsable={false}: a form sheet expects its header as one native view beside the scroll view (SheetScreen).
        <View collapsable={false} style={{ flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: space.xl, paddingTop: space.lg }}>
          <IconButton icon={<X size={20} color={c.text} />} label={sheetWords().close} size={36} onPress={onClose} />
        </View>
      ) : null}
      {/* react-native-screens stretches a form sheet's scroll view over the whole sheet when it finds one in its own
          layout path; inside its own view it keeps the space flex gives it. */}
      <View collapsable={false} style={{ flex: 1 }}>
        <KeyboardScroll
          ref={scrollRef}
          contentInsetAdjustmentBehavior={onClose ? "never" : "automatic"}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: onClose ? 0 : space.lg, paddingBottom: space.xxxl + insets.bottom, gap: space.xxl }}
        >
          <ExerciseSheetContent {...content} />
        </KeyboardScroll>
      </View>
    </View>
  );
}
